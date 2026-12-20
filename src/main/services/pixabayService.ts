import { safeStorage } from 'electron';
import Store from 'electron-store';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync
} from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type {
  PixabayKeyStatus,
  PixabayVideoHit,
  VisualAsset
} from '../../shared/types/models';
import type { FfmpegRunner } from './ffmpegRunner';
import { isDemuxerBlocked, parseFrameRate, type MediaIngestService } from './mediaIngestService';
import type { MediaProtocolService } from './mediaProtocol';

const PIXABAY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours per Pixabay API Terms
const MIN_SEARCH_INTERVAL_MS = 700;

interface SecretStoreSchema {
  pixabayApiKeyEncrypted?: string;
}

interface RawPixabayVariant {
  url?: string;
  width?: number;
  height?: number;
  thumbnail?: string;
}

interface RawPixabayHit {
  id?: number;
  tags?: string;
  duration?: number;
  user?: string;
  pageURL?: string;
  videos?: {
    large?: RawPixabayVariant;
    medium?: RawPixabayVariant;
    small?: RawPixabayVariant;
    tiny?: RawPixabayVariant;
  };
}

interface RawPixabayResponse {
  totalHits?: number;
  hits?: RawPixabayHit[];
}

export function normalizePixabayHits(raw: RawPixabayResponse): {
  totalHits: number;
  hits: PixabayVideoHit[];
} {
  const hits: PixabayVideoHit[] = [];
  for (const item of raw.hits ?? []) {
    if (!item.id || !item.videos) continue;
    const chosen = item.videos.large?.url
      ? item.videos.large
      : item.videos.medium?.url
        ? item.videos.medium
        : item.videos.small;
    if (!chosen?.url || !chosen.width || !chosen.height) continue;

    const thumb =
      item.videos.medium?.thumbnail ||
      item.videos.small?.thumbnail ||
      item.videos.tiny?.thumbnail ||
      chosen.thumbnail;
    if (!thumb) continue;

    const previewUrl =
      item.videos.tiny?.url || item.videos.small?.url || item.videos.medium?.url || chosen.url;

    hits.push({
      id: item.id,
      tags: item.tags ?? '',
      duration: Math.max(1, Number(item.duration ?? 8)),
      thumbnailUrl: thumb,
      previewUrl,
      videoUrl: chosen.url,
      width: chosen.width,
      height: chosen.height,
      user: item.user ?? 'Pixabay',
      pageUrl: item.pageURL ?? 'https://pixabay.com/'
    });
  }
  return {
    totalHits: Number(raw.totalHits ?? hits.length),
    hits
  };
}

export class PixabayService {
  private readonly secretsStore: Store<SecretStoreSchema>;
  private readonly cacheDir: string;
  private lastSearchMs = 0;

  constructor(
    private readonly runner: FfmpegRunner,
    private readonly mediaProtocol: MediaProtocolService,
    private readonly ingestService: MediaIngestService,
    scratchRoot: string
  ) {
    this.secretsStore = new Store<SecretStoreSchema>({ name: 'secrets' });
    this.cacheDir = join(scratchRoot, 'pixabay-cache');
    mkdirSync(this.cacheDir, { recursive: true });
  }

  sweepExpiredCache(nowMs = Date.now()): void {
    if (!existsSync(this.cacheDir)) return;
    for (const file of readdirSync(this.cacheDir)) {
      const fullPath = join(this.cacheDir, file);
      try {
        const st = statSync(fullPath);
        if (file.endsWith('.part') || nowMs - st.mtimeMs > PIXABAY_CACHE_TTL_MS) {
          rmSync(fullPath, { force: true });
        }
      } catch {
        // Ignore locked/missing files
      }
    }
  }

  getKeyStatus(): PixabayKeyStatus {
    const encryptionAvailable = safeStorage.isEncryptionAvailable();
    const stored = this.secretsStore.get('pixabayApiKeyEncrypted');
    return {
      configured: Boolean(stored && stored.length > 0),
      encryptionAvailable
    };
  }

  saveKey(apiKey: string): PixabayKeyStatus {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      throw Object.assign(new Error('API key cannot be empty'), { code: 'INVALID_INPUT' });
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw Object.assign(new Error('OS keychain encryption unavailable'), { code: 'INVALID_INPUT' });
    }
    const encrypted = safeStorage.encryptString(trimmed).toString('base64');
    this.secretsStore.set('pixabayApiKeyEncrypted', encrypted);
    return this.getKeyStatus();
  }

  clearKey(): PixabayKeyStatus {
    this.secretsStore.delete('pixabayApiKeyEncrypted');
    return this.getKeyStatus();
  }

  private getDecryptedKey(): string {
    const stored = this.secretsStore.get('pixabayApiKeyEncrypted');
    if (!stored) {
      throw Object.assign(new Error('Pixabay API key is not configured'), {
        code: 'PIXABAY_KEY_MISSING'
      });
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw Object.assign(new Error('OS keychain encryption unavailable'), {
        code: 'PIXABAY_KEY_MISSING'
      });
    }
    try {
      return safeStorage.decryptString(Buffer.from(stored, 'base64'));
    } catch {
      throw Object.assign(new Error('Could not decrypt stored Pixabay API key'), {
        code: 'PIXABAY_AUTH_FAILED'
      });
    }
  }

  async searchVideos(
    query: string,
    page = 1,
    perPage = 12
  ): Promise<{ totalHits: number; hits: PixabayVideoHit[] }> {
    const apiKey = this.getDecryptedKey();
    const now = Date.now();
    const waitMs = MIN_SEARCH_INTERVAL_MS - (now - this.lastSearchMs);
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    this.lastSearchMs = Date.now();

    const url = new URL('https://pixabay.com/api/videos/');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', query.trim() || 'calm nature');
    url.searchParams.set('safesearch', 'true');
    url.searchParams.set('page', String(Math.max(1, page)));
    url.searchParams.set('per_page', String(Math.min(24, Math.max(3, perPage))));

    let response: Response;
    try {
      response = await fetch(url.toString(), {
        headers: { 'User-Agent': 'AudioToVideoCreator/0.1.0' }
      });
    } catch {
      throw Object.assign(new Error('Network error contacting Pixabay'), { code: 'NETWORK_ERROR' });
    }

    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw Object.assign(new Error(`Pixabay rejected API key (${response.status})`), {
        code: 'PIXABAY_AUTH_FAILED'
      });
    }
    if (response.status === 429) {
      throw Object.assign(new Error('Pixabay rate limit exceeded'), {
        code: 'PIXABAY_RATE_LIMITED'
      });
    }
    if (!response.ok) {
      throw Object.assign(new Error(`Pixabay API error (${response.status})`), {
        code: 'NETWORK_ERROR'
      });
    }

    const raw = (await response.json()) as RawPixabayResponse;
    return normalizePixabayHits(raw);
  }

  async downloadHit(hit: PixabayVideoHit): Promise<VisualAsset> {
    mkdirSync(this.cacheDir, { recursive: true });
    const targetPath = join(this.cacheDir, `pixabay-${hit.id}.mp4`);

    // Reuse cached file only if < 24 hours old (Pixabay API Terms)
    let needsDownload = true;
    if (existsSync(targetPath)) {
      const ageMs = Date.now() - statSync(targetPath).mtimeMs;
      if (ageMs <= PIXABAY_CACHE_TTL_MS) {
        needsDownload = false;
      } else {
        rmSync(targetPath, { force: true });
      }
    }

    if (needsDownload) {
      const partPath = `${targetPath}.part`;
      let response: Response;
      try {
        response = await fetch(hit.videoUrl, {
          headers: { 'User-Agent': 'AudioToVideoCreator/0.1.0' }
        });
      } catch {
        throw Object.assign(new Error('Network error downloading Pixabay clip'), {
          code: 'NETWORK_ERROR'
        });
      }
      if (!response.ok || !response.body) {
        throw Object.assign(new Error(`Download failed (${response.status})`), {
          code: 'NETWORK_ERROR'
        });
      }

      try {
        await pipeline(
          Readable.fromWeb(response.body as import('node:stream/web').ReadableStream),
          createWriteStream(partPath)
        );
        renameSync(partPath, targetPath);
      } catch (err) {
        rmSync(partPath, { force: true });
        throw err;
      }
    }

    const probe = await this.runner.runFfprobeJson<{
      format?: { format_name?: string; duration?: string };
      streams?: Array<{
        codec_type?: string;
        width?: number;
        height?: number;
        avg_frame_rate?: string;
        r_frame_rate?: string;
        duration?: string;
      }>;
    }>(targetPath);

    if (isDemuxerBlocked(probe.format?.format_name)) {
      rmSync(targetPath, { force: true });
      throw Object.assign(new Error('Unsupported downloaded container'), {
        code: 'UNSUPPORTED_FORMAT'
      });
    }
    const videoStream = probe.streams?.find((s) => s.codec_type === 'video');
    if (!videoStream?.width || !videoStream?.height) {
      rmSync(targetPath, { force: true });
      throw Object.assign(new Error('Downloaded file contains no video stream'), {
        code: 'UNSUPPORTED_FORMAT'
      });
    }

    const durationSec = Number(probe.format?.duration ?? videoStream.duration ?? hit.duration) || hit.duration;
    const width = videoStream.width;
    const height = videoStream.height;
    const fps = parseFrameRate(videoStream.avg_frame_rate ?? videoStream.r_frame_rate);
    const id = `pixabay-${hit.id}`;

    const asset: VisualAsset = {
      id,
      titleKey: hit.tags.split(',')[0]?.trim() || `Pixabay #${hit.id}`,
      moods: ['calm-asmr'],
      mediaType: 'video',
      source: 'pixabay',
      licenseType: 'Pixabay',
      localPath: targetPath,
      durationSec,
      width,
      height,
      fps,
      isPortrait: height > width,
      isLowRes: Math.min(width, height) < 720
    };

    this.mediaProtocol.registerAsset(id, targetPath);
    this.ingestService.registerExternalVisual(asset);
    return asset;
  }
}
