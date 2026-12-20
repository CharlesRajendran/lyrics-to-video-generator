import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import type { AudioIngestResult, MoodId, VisualAsset } from '../../shared/types/models';
import {
  LONG_AUDIO_WARN_SEC,
  MAX_AUDIO_DURATION_SEC,
  MIN_TRIM_DURATION_SEC,
  MOOD_CONFIGS
} from '../../shared/constants/presets';
import type { FfmpegRunner } from './ffmpegRunner';
import type { MediaProtocolService } from './mediaProtocol';

const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.flac',
  '.mp4',
  '.mov'
]);

const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.webm']);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const BLOCKED_DEMUXERS = new Set(['hls', 'applehttp', 'concat', 'rtp', 'rtsp', 'sdp']);
const CHROMIUM_NATIVE_VIDEO_CODECS = new Set(['h264', 'vp8', 'vp9', 'av1']);
const MAX_STREAM_COUNT = 8;

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  duration?: string;
  bit_rate?: string;
}

interface FfprobeOutput {
  format?: {
    format_name?: string;
    duration?: string;
    bit_rate?: string;
  };
  streams?: FfprobeStream[];
}

export function parseFrameRate(raw?: string): number {
  if (!raw || raw === '0/0') return 30;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Number((num / den).toFixed(3));
    }
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

export function isDemuxerBlocked(formatName?: string): boolean {
  if (!formatName) return true;
  return formatName
    .toLowerCase()
    .split(',')
    .some((part) => BLOCKED_DEMUXERS.has(part.trim()));
}

export class MediaIngestService {
  private readonly starterLoops = new Map<string, VisualAsset>();
  private readonly localVisuals = new Map<string, VisualAsset>();

  constructor(
    private readonly runner: FfmpegRunner,
    private readonly mediaProtocol: MediaProtocolService,
    private readonly resourcesRoot: string,
    private readonly scratchRoot: string
  ) {}

  async listStarterLoops(): Promise<VisualAsset[]> {
    if (this.starterLoops.size > 0) {
      return Array.from(this.starterLoops.values());
    }

    const loopsDir = join(this.resourcesRoot, 'starter-loops');
    const results: VisualAsset[] = [];

    for (const moodId of Object.keys(MOOD_CONFIGS) as MoodId[]) {
      const cfg = MOOD_CONFIGS[moodId];
      const filePath = join(loopsDir, cfg.starterLoopFile);
      if (!existsSync(filePath)) continue;

      let durationSec = 8;
      let width = 1920;
      let height = 1080;
      let fps = 30;

      try {
        const probe = await this.runner.runFfprobeJson<FfprobeOutput>(filePath);
        const videoStream = probe.streams?.find((s) => s.codec_type === 'video');
        durationSec = Number(probe.format?.duration ?? videoStream?.duration ?? 8) || 8;
        width = videoStream?.width ?? 1920;
        height = videoStream?.height ?? 1080;
        fps = parseFrameRate(videoStream?.avg_frame_rate ?? videoStream?.r_frame_rate);
      } catch {
        // Fall back to curated 1080p starter loop defaults
      }

      const id = `starter-${moodId}`;
      const asset: VisualAsset = {
        id,
        titleKey: cfg.labelKey,
        moods: [moodId],
        mediaType: 'video',
        source: 'bundled',
        licenseType: 'CC0',
        localPath: filePath,
        durationSec,
        width,
        height,
        fps,
        isPortrait: height > width,
        isLowRes: Math.min(width, height) < 720
      };
      this.mediaProtocol.registerAsset(id, filePath);
      this.starterLoops.set(id, asset);
      results.push(asset);
    }

    return results;
  }

  getVisualAssetById(assetId: string): VisualAsset | undefined {
    return this.starterLoops.get(assetId) ?? this.localVisuals.get(assetId);
  }

  registerExternalVisual(asset: VisualAsset): void {
    this.localVisuals.set(asset.id, asset);
  }

  async importAudio(filePath: string): Promise<AudioIngestResult> {
    if (!existsSync(filePath)) {
      throw Object.assign(new Error('File not found'), { code: 'FILE_NOT_FOUND' });
    }
    const ext = extname(filePath).toLowerCase();
    if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
      throw Object.assign(new Error('Unsupported audio format'), { code: 'UNSUPPORTED_FORMAT' });
    }

    const probe = await this.runner.runFfprobeJson<FfprobeOutput>(filePath);
    if (isDemuxerBlocked(probe.format?.format_name)) {
      throw Object.assign(new Error('Blocked container demuxer'), { code: 'UNSUPPORTED_FORMAT' });
    }
    const streams = probe.streams ?? [];
    if (streams.length === 0 || streams.length > MAX_STREAM_COUNT) {
      throw Object.assign(new Error('Invalid stream count'), { code: 'UNSUPPORTED_FORMAT' });
    }
    const audioStream = streams.find((s) => s.codec_type === 'audio');
    if (!audioStream) {
      throw Object.assign(new Error('No audio stream found'), { code: 'UNSUPPORTED_FORMAT' });
    }

    const durationSec = Number(probe.format?.duration ?? audioStream.duration ?? 0);
    if (
      !Number.isFinite(durationSec) ||
      durationSec < MIN_TRIM_DURATION_SEC ||
      durationSec > MAX_AUDIO_DURATION_SEC
    ) {
      throw Object.assign(new Error('Audio duration out of range'), {
        code: 'DURATION_OUT_OF_RANGE'
      });
    }

    const codec = (audioStream.codec_name || 'unknown').toLowerCase();
    const rawBitrate = Number(audioStream.bit_rate ?? probe.format?.bit_rate ?? 0);
    const bitrateKbps = Number.isFinite(rawBitrate) && rawBitrate > 0 ? Math.round(rawBitrate / 1000) : 256;

    const peaks = await this.runner.extractMonoPeaks(filePath, 2000);

    // For video containers (.mp4/.mov), extract a lightweight preview .m4a so <audio> plays cleanly
    let previewPath = filePath;
    if (ext === '.mp4' || ext === '.mov') {
      const previewDir = join(this.scratchRoot, 'preview');
      mkdirSync(previewDir, { recursive: true });
      const extractedPath = join(previewDir, `audio-${randomUUID()}.m4a`);
      const res = await this.runner.runFfmpeg({
        jobId: `preview-audio-${randomUUID()}`,
        args: ['-i', filePath, '-vn', '-c:a', 'aac', '-b:a', '192k', extractedPath]
      });
      if (res.exitCode === 0) {
        previewPath = extractedPath;
      }
    }

    const previewAssetId = `audio-${randomUUID()}`;
    this.mediaProtocol.registerAsset(previewAssetId, previewPath);

    return {
      sourcePath: filePath,
      previewAssetId,
      codec,
      bitrateKbps,
      durationSec,
      peaks,
      isLongAudioWarning: durationSec > LONG_AUDIO_WARN_SEC
    };
  }

  async importLocalVisual(filePath: string): Promise<VisualAsset> {
    if (!existsSync(filePath)) {
      throw Object.assign(new Error('File not found'), { code: 'FILE_NOT_FOUND' });
    }
    const ext = extname(filePath).toLowerCase();
    const isImage = ALLOWED_IMAGE_EXTENSIONS.has(ext);
    const isVideo = ALLOWED_VIDEO_EXTENSIONS.has(ext);
    if (!isImage && !isVideo) {
      throw Object.assign(new Error('Unsupported visual format'), { code: 'UNSUPPORTED_FORMAT' });
    }

    const probe = await this.runner.runFfprobeJson<FfprobeOutput>(filePath);
    if (isDemuxerBlocked(probe.format?.format_name)) {
      throw Object.assign(new Error('Blocked container demuxer'), { code: 'UNSUPPORTED_FORMAT' });
    }
    const streams = probe.streams ?? [];
    if (streams.length === 0 || streams.length > MAX_STREAM_COUNT) {
      throw Object.assign(new Error('Invalid stream count'), { code: 'UNSUPPORTED_FORMAT' });
    }
    const videoStream = streams.find((s) => s.codec_type === 'video');
    if (!videoStream || !videoStream.width || !videoStream.height) {
      throw Object.assign(new Error('No visual stream found'), { code: 'UNSUPPORTED_FORMAT' });
    }

    const width = videoStream.width;
    const height = videoStream.height;
    const durationSec = isImage
      ? 8
      : Number(probe.format?.duration ?? videoStream.duration ?? 0);
    if (!isImage && (!Number.isFinite(durationSec) || durationSec < 0.5)) {
      throw Object.assign(new Error('Invalid video duration'), { code: 'UNSUPPORTED_FORMAT' });
    }
    const fps = isImage ? 30 : parseFrameRate(videoStream.avg_frame_rate ?? videoStream.r_frame_rate);
    const videoCodec = (videoStream.codec_name || '').toLowerCase();

    let previewPath = filePath;
    if (isVideo && !CHROMIUM_NATIVE_VIDEO_CODECS.has(videoCodec)) {
      // Generate lightweight 720p preview proxy (e.g. for iPhone HEVC .mov on Windows/Linux)
      const previewDir = join(this.scratchRoot, 'preview');
      mkdirSync(previewDir, { recursive: true });
      const proxyPath = join(previewDir, `video-${randomUUID()}.webm`);
      const res = await this.runner.runFfmpeg({
        jobId: `preview-video-${randomUUID()}`,
        args: [
          '-i',
          filePath,
          '-an',
          '-vf',
          'scale=1280:720:force_original_aspect_ratio=decrease',
          '-c:v',
          'libvpx',
          '-deadline',
          'realtime',
          '-cpu-used',
          '6',
          proxyPath
        ]
      });
      if (res.exitCode === 0) {
        previewPath = proxyPath;
      }
    }

    const id = `local-${randomUUID()}`;
    const asset: VisualAsset = {
      id,
      titleKey: basename(filePath),
      moods: ['calm-asmr'],
      mediaType: isImage ? 'image' : 'video',
      source: 'local',
      licenseType: 'UserOwned',
      localPath: filePath,
      durationSec,
      width,
      height,
      fps,
      isPortrait: height > width,
      isLowRes: Math.min(width, height) < 720
    };

    this.mediaProtocol.registerAsset(id, previewPath);
    this.localVisuals.set(id, asset);
    return asset;
  }
}
