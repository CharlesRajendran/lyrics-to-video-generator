import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import type {
  EncoderCapability,
  ExportProgressEvent,
  ProjectTimelineIR,
  VisualAsset
} from '../../shared/types/models';
import {
  canStreamCopyAudio,
  DISK_HEADROOM_MULTIPLIER,
  estimateExportBytes,
  EXPORT_PRESETS,
  MOOD_CONFIGS
} from '../../shared/constants/presets';
import type { EncoderProbeService, EncoderProfile } from './encoderProbe';
import { removeDirectoryWithRetry, type FfmpegRunner } from './ffmpegRunner';
import type { MediaIngestService } from './mediaIngestService';

export function isClipPresetCompliant(asset: VisualAsset, targetWidth: number, targetHeight: number): boolean {
  return (
    asset.mediaType === 'video' &&
    asset.source === 'bundled' &&
    asset.width === targetWidth &&
    asset.height === targetHeight &&
    Math.abs(asset.fps - 30) <= 0.1
  );
}

export interface ClipTimingOptions {
  trimStartSec?: number;
  trimEndSec?: number;
  speed?: number;
}

export function buildNormalizeArgs(
  inputPath: string,
  outputPath: string,
  width: number,
  height: number,
  profile: EncoderProfile,
  timing?: ClipTimingOptions
): string[] {
  const speed = timing?.speed && timing.speed > 0 ? timing.speed : 1.0;
  const trimParts: string[] = [];
  if (
    timing &&
    ((timing.trimStartSec !== undefined && timing.trimStartSec > 0.001) ||
      timing.trimEndSec !== undefined)
  ) {
    const start = (timing.trimStartSec ?? 0).toFixed(3);
    const endPart = timing.trimEndSec !== undefined ? `:end=${timing.trimEndSec.toFixed(3)}` : '';
    trimParts.push(`trim=start=${start}${endPart}`);
  }
  if (trimParts.length > 0 || Math.abs(speed - 1.0) > 0.005) {
    trimParts.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(3)}`);
  }

  const prefix = trimParts.length > 0 ? `${trimParts.join(',')},` : '';
  const baseFilter = `${prefix}scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=30,format=yuv420p,setsar=1`;
  const vf = profile.videoFilterPrefix ? `${baseFilter},${profile.videoFilterPrefix}` : baseFilter;
  return [
    '-i',
    inputPath,
    '-an',
    '-vf',
    vf,
    '-g',
    '1',
    '-bf',
    '0',
    ...profile.codecArgs(12000, 14000, 24000),
    outputPath
  ];
}

export function buildStillZoompanArgs(
  inputPath: string,
  outputPath: string,
  width: number,
  height: number,
  motion: 'zoom-in' | 'slow-pan' | 'subtle-zoom',
  profile: EncoderProfile
): string[] {
  const zoomExpr =
    motion === 'subtle-zoom'
      ? "min(zoom+0.00015,1.04)"
      : motion === 'slow-pan'
        ? '1.06'
        : 'min(zoom+0.00025,1.06)';
  const xExpr =
    motion === 'slow-pan'
      ? '(iw-iw/zoom)*on/240'
      : 'iw/2-(iw/zoom/2)';
  const yExpr = 'ih/2-(ih/zoom/2)';

  const baseFilter =
    `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},` +
    `zoompan=z='${zoomExpr}':x='${xExpr}':y='${yExpr}':d=240:s=${width}x${height}:fps=30,format=yuv420p,setsar=1`;
  const vf = profile.videoFilterPrefix ? `${baseFilter},${profile.videoFilterPrefix}` : baseFilter;

  return [
    '-loop',
    '1',
    '-i',
    inputPath,
    '-an',
    '-t',
    '8',
    '-vf',
    vf,
    '-g',
    '1',
    '-bf',
    '0',
    ...profile.codecArgs(12000, 14000, 24000),
    outputPath
  ];
}

export interface CyclicLoopFilterResult {
  filterComplex: string;
  outputLabel: string;
  loopUnitDurationSec: number;
}

/**
 * Builds Stage 2 filtergraph for a single periodic cyclic loop unit:
 * - K = 1: self-crossfades tail [L-D, L] onto head [0, L-D] when L >= 2D + 1s (else 0.3s fade-in/out).
 * - 2 <= K <= 6: crossfades C_1 -> ... -> C_K and wraps C_K's tail onto C_1's head once.
 * Applies settb=AVTB and setpts=PTS-STARTPTS inside Stage 2 on every input.
 */
export function buildCyclicLoopFilter(
  clipDurationsSec: number[],
  crossfadeSec: number,
  normalizeFilter?: string,
  videoFilterPrefix?: string
): CyclicLoopFilterResult {
  const K = clipDurationsSec.length;
  const D = Math.max(0, crossfadeSec);
  const lines: string[] = [];
  const norm = normalizeFilter ? `${normalizeFilter},` : '';
  const hwSuffix = videoFilterPrefix ? `,${videoFilterPrefix}` : '';

  if (K === 1) {
    const L = clipDurationsSec[0];
    if (D > 0 && L >= 2 * D + 1.0) {
      const bodyLen = Number((L - D).toFixed(3));
      lines.push(`[0:v]${norm}settb=AVTB,setpts=PTS-STARTPTS,split=2[vbody][vtail]`);
      lines.push(`[vbody]trim=start=0:end=${bodyLen},setpts=PTS-STARTPTS[b0]`);
      lines.push(`[vtail]trim=start=${bodyLen}:end=${L.toFixed(3)},setpts=PTS-STARTPTS[t0]`);
      lines.push(
        `[t0][b0]xfade=transition=fade:duration=${D.toFixed(3)}:offset=0${hwSuffix}[vout]`
      );
      return {
        filterComplex: lines.join(';\n'),
        outputLabel: '[vout]',
        loopUnitDurationSec: bodyLen
      };
    }

    const fadeDur = Number(Math.min(0.3, L / 4).toFixed(3));
    const fadeOutStart = Number(Math.max(0, L - fadeDur).toFixed(3));
    lines.push(
      `[0:v]${norm}settb=AVTB,setpts=PTS-STARTPTS,fade=t=in:st=0:d=${fadeDur},fade=t=out:st=${fadeOutStart}:d=${fadeDur}${hwSuffix}[vout]`
    );
    return {
      filterComplex: lines.join(';\n'),
      outputLabel: '[vout]',
      loopUnitDurationSec: L
    };
  }

  // Multi-clip cyclic loop unit (2 <= K <= 6)
  const effectiveD = Math.min(
    D,
    ...clipDurationsSec.map((len) => Math.max(0.25, (len - 1.0) / 2))
  );

  for (let i = 0; i < K; i++) {
    lines.push(`[${i}:v]${norm}settb=AVTB,setpts=PTS-STARTPTS[c${i}]`);
  }

  // Split last clip's tail to wrap smoothly onto clip 0's head
  const lastLen = clipDurationsSec[K - 1];
  const lastBodyLen = Number((lastLen - effectiveD).toFixed(3));
  lines.push(`[c${K - 1}]split=2[clast_body][clast_tail]`);
  lines.push(`[clast_body]trim=start=0:end=${lastBodyLen},setpts=PTS-STARTPTS[cb${K - 1}]`);
  lines.push(
    `[clast_tail]trim=start=${lastBodyLen}:end=${lastLen.toFixed(3)},setpts=PTS-STARTPTS[ctail]`
  );

  // Wrap tail onto clip 0 head
  lines.push(
    `[ctail][c0]xfade=transition=fade:duration=${effectiveD.toFixed(3)}:offset=0[acc0]`
  );

  let currentDur = clipDurationsSec[0];
  let prevLabel = '[acc0]';

  for (let i = 1; i < K; i++) {
    const nextLabel = i === K - 1 ? `[cb${K - 1}]` : `[c${i}]`;
    const offset = Number(Math.max(0, currentDur - effectiveD).toFixed(3));
    const isFinal = i === K - 1;
    const outLabel = isFinal ? '[vout]' : `[acc${i}]`;
    const suffix = isFinal ? hwSuffix : '';
    lines.push(
      `${prevLabel}${nextLabel}xfade=transition=fade:duration=${effectiveD.toFixed(3)}:offset=${offset}${suffix}${outLabel}`
    );
    const addedDur = isFinal ? lastBodyLen : clipDurationsSec[i];
    currentDur = offset + addedDur;
    prevLabel = outLabel;
  }

  return {
    filterComplex: lines.join(';\n'),
    outputLabel: '[vout]',
    loopUnitDurationSec: Number(currentDur.toFixed(3))
  };
}

export function buildAudioArgs(ir: ProjectTimelineIR): string[] {
  if (canStreamCopyAudio(ir)) {
    const args = ['-c:a', 'copy'];
    if (extname(ir.audio.sourcePath).toLowerCase() === '.aac') {
      args.push('-bsf:a', 'aac_adtstoasc');
    }
    return args;
  }

  const gain = Number((ir.audio.volumePercent / 100).toFixed(4));
  const filters = [
    `atrim=start=${ir.audio.trimStartSec.toFixed(3)}:end=${ir.audio.trimEndSec.toFixed(3)}`,
    'asetpts=PTS-STARTPTS',
    `volume=${gain}`
  ];
  if (ir.audio.volumePercent > 100) {
    filters.push('alimiter=limit=0.98');
  }

  return ['-af', filters.join(','), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000'];
}

export class ExportEngine {
  private activeJobId: string | null = null;

  constructor(
    private readonly runner: FfmpegRunner,
    private readonly encoderProbe: EncoderProbeService,
    private readonly ingestService: MediaIngestService,
    private readonly scratchRoot: string
  ) {}

  isExporting(): boolean {
    return this.activeJobId !== null;
  }

  cancel(jobId: string): boolean {
    if (this.activeJobId !== jobId) return false;
    return this.runner.cancelJob(jobId);
  }

  async estimateDiskCheck(
    ir: ProjectTimelineIR,
    outputDir: string
  ): Promise<{
    estimatedBytes: number;
    freeScratchBytes: number;
    freeOutputBytes: number;
    hasEnoughSpace: boolean;
  }> {
    mkdirSync(this.scratchRoot, { recursive: true });
    const estimatedBytes = estimateExportBytes(ir);
    const requiredBytes = Math.ceil(estimatedBytes * DISK_HEADROOM_MULTIPLIER);

    const scratchStats = await statfs(this.scratchRoot);
    const freeScratchBytes = Number(scratchStats.bavail) * Number(scratchStats.bsize);

    const resolvedOutDir = existsSync(outputDir) ? outputDir : this.scratchRoot;
    const outStats = await statfs(resolvedOutDir);
    const freeOutputBytes = Number(outStats.bavail) * Number(outStats.bsize);

    return {
      estimatedBytes,
      freeScratchBytes,
      freeOutputBytes,
      hasEnoughSpace: freeScratchBytes >= requiredBytes && freeOutputBytes >= requiredBytes
    };
  }

  async runExport(
    ir: ProjectTimelineIR,
    outputPath: string,
    onProgress: (event: ExportProgressEvent) => void
  ): Promise<{ jobId: string; outputPath: string; encoderUsed: EncoderCapability }> {
    if (this.activeJobId) {
      throw Object.assign(new Error('An export is already in progress'), { code: 'INVALID_INPUT' });
    }
    if (!existsSync(ir.audio.sourcePath)) {
      throw Object.assign(new Error('Source audio file not found'), { code: 'FILE_NOT_FOUND' });
    }

    const diskCheck = await this.estimateDiskCheck(ir, dirname(outputPath));
    if (!diskCheck.hasEnoughSpace) {
      throw Object.assign(new Error('Insufficient free disk space'), {
        code: 'INSUFFICIENT_DISK_SPACE'
      });
    }

    const encoders = await this.encoderProbe.getWorkingEncoders(ir.exportPresetId);
    if (encoders.length === 0) {
      throw Object.assign(new Error('No working LGPL video encoder found'), {
        code: 'FFMPEG_FAILED'
      });
    }

    const jobId = `job-${randomUUID()}`;
    this.activeJobId = jobId;
    const jobScratchDir = join(this.scratchRoot, jobId);
    mkdirSync(jobScratchDir, { recursive: true });

    const preset = EXPORT_PRESETS[ir.exportPresetId];
    const moodCfg = MOOD_CONFIGS[ir.visual.moodId];
    const targetDurationSec = Number((ir.audio.trimEndSec - ir.audio.trimStartSec).toFixed(3));

    try {
      const orderedEntries = [...ir.visual.clips]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((clipSpec) => {
          const asset = this.ingestService.getVisualAssetById(clipSpec.assetId);
          if (!asset) return null;
          const trimStartSec = Math.max(0, clipSpec.trimStartSec ?? 0);
          const trimEndSec = Math.min(asset.durationSec, clipSpec.trimEndSec ?? asset.durationSec);
          const speed = Math.max(0.25, Math.min(4.0, clipSpec.speed ?? 1.0));
          const hasTimingEdit =
            trimStartSec > 0.01 ||
            Math.abs(trimEndSec - asset.durationSec) > 0.05 ||
            Math.abs(speed - 1.0) > 0.005;
          const effectiveDurationSec = Number(
            Math.max(0.5, (trimEndSec - trimStartSec) / speed).toFixed(3)
          );
          return { asset, trimStartSec, trimEndSec, speed, hasTimingEdit, effectiveDurationSec };
        })
        .filter((e): e is NonNullable<typeof e> => Boolean(e));

      if (orderedEntries.length === 0) {
        throw Object.assign(new Error('No visual clips selected'), { code: 'INVALID_INPUT' });
      }

      const activeEntries =
        ir.visual.mode === 'single-loop' ? [orderedEntries[0]] : orderedEntries.slice(0, 12);

      // Stage 1: Compliance fast-path or sequential normalization (preserved across Stage 2 fallback retries)
      const stage1Paths: string[] = [];
      const stage1Durations: number[] = [];
      const fuseSingleLoop =
        activeEntries.length === 1 &&
        activeEntries[0].asset.mediaType === 'video' &&
        !activeEntries[0].hasTimingEdit;

      if (fuseSingleLoop) {
        stage1Paths.push(activeEntries[0].asset.localPath);
        stage1Durations.push(activeEntries[0].effectiveDurationSec);
      } else {
        const primaryProfile = encoders[0];
        for (let i = 0; i < activeEntries.length; i++) {
          const entry = activeEntries[i];
          const clip = entry.asset;
          onProgress({
            jobId,
            stage: 'normalize',
            percent: Math.round((i / activeEntries.length) * 25),
            outTimeSec: 0,
            etaSec: null
          });

          if (!entry.hasTimingEdit && isClipPresetCompliant(clip, preset.width, preset.height)) {
            stage1Paths.push(clip.localPath);
            stage1Durations.push(entry.effectiveDurationSec);
            continue;
          }

          const normOut = join(jobScratchDir, `norm_${i}.mp4`);
          const args =
            clip.mediaType === 'image'
              ? buildStillZoompanArgs(
                  clip.localPath,
                  normOut,
                  preset.width,
                  preset.height,
                  moodCfg.stillMotion,
                  primaryProfile
                )
              : buildNormalizeArgs(
                  clip.localPath,
                  normOut,
                  preset.width,
                  preset.height,
                  primaryProfile,
                  entry.hasTimingEdit
                    ? {
                        trimStartSec: entry.trimStartSec,
                        trimEndSec: entry.trimEndSec,
                        speed: entry.speed
                      }
                    : undefined
                );

          const normRes = await this.runner.runFfmpeg({
            jobId,
            args: [...primaryProfile.preInputArgs, ...args]
          });
          if (normRes.cancelled) {
            throw Object.assign(new Error('Export cancelled'), { code: 'CANCELLED' });
          }
          if (normRes.exitCode !== 0) {
            throw Object.assign(
              new Error(`Stage 1 normalization failed: ${normRes.stderrTail.slice(-5).join(' ')}`),
              {
                code: 'FFMPEG_FAILED'
              }
            );
          }
          stage1Paths.push(normOut);
          stage1Durations.push(clip.mediaType === 'image' ? 8 : entry.effectiveDurationSec);
        }
      }

      // Stage 2: Cyclic loop unit synthesis + exact tail + muxing (with automatic software fallback retry)
      let lastError = 'Unknown export error';
      for (let encIdx = 0; encIdx < encoders.length; encIdx++) {
        const profile = encoders[encIdx];
        if (encIdx > 0) {
          onProgress({ jobId, stage: 'fallback', percent: 25, outTimeSec: 0, etaSec: null });
        }

        const normalizeExpr = fuseSingleLoop
          ? `scale=${preset.width}:${preset.height}:force_original_aspect_ratio=increase,crop=${preset.width}:${preset.height},fps=30,format=yuv420p,setsar=1`
          : undefined;

        const loopGraph = buildCyclicLoopFilter(
          stage1Durations,
          ir.visual.crossfadeSec,
          normalizeExpr,
          profile.videoFilterPrefix
        );

        const loopUnitPath = join(jobScratchDir, `loop_unit_${encIdx}.ts`);
        const loopInputs = stage1Paths.flatMap((p) => ['-i', p]);
        const loopRes = await this.runner.runFfmpeg({
          jobId,
          args: [
            ...profile.preInputArgs,
            ...loopInputs,
            '-map',
            loopGraph.outputLabel,
            '-an',
            ...profile.codecArgs(preset.videoBitrateKbps, preset.maxrateKbps, preset.bufsizeKbps),
            '-f',
            'mpegts',
            loopUnitPath
          ],
          filterComplexScript: {
            content: loopGraph.filterComplex,
            scratchDir: jobScratchDir,
            fileName: `loop_filter_${encIdx}.txt`
          },
          onProgress: (sample) => {
            const pct = Math.min(
              70,
              25 + Math.round((sample.outTimeSec / Math.max(1, loopGraph.loopUnitDurationSec)) * 45)
            );
            onProgress({ jobId, stage: 'assemble', percent: pct, outTimeSec: sample.outTimeSec, etaSec: null });
          }
        });

        if (loopRes.cancelled) {
          throw Object.assign(new Error('Export cancelled'), { code: 'CANCELLED' });
        }
        if (loopRes.exitCode !== 0 || loopRes.stalled) {
          lastError = loopRes.stalled
            ? `Encoder ${profile.capability.encoder} stalled`
            : loopRes.stderrTail.slice(-5).join(' ');
          continue;
        }

        // Tile full loop units + render exact remainder tail segment so final duration stays within +/- 100 ms
        const fullCopies = Math.floor(targetDurationSec / loopGraph.loopUnitDurationSec);
        const remainderSec = Number(
          (targetDurationSec - fullCopies * loopGraph.loopUnitDurationSec).toFixed(3)
        );

        const concatLines: string[] = [];
        for (let c = 0; c < fullCopies; c++) {
          concatLines.push(`file '${loopUnitPath.replace(/'/g, "'\\''")}'`);
        }

        if (remainderSec >= 0.04) {
          const tailPath = join(jobScratchDir, `loop_tail_${encIdx}.ts`);
          const tailRes = await this.runner.runFfmpeg({
            jobId,
            args: [
              ...profile.preInputArgs,
              '-i',
              loopUnitPath,
              '-t',
              remainderSec.toFixed(3),
              '-an',
              ...(profile.videoFilterPrefix ? ['-vf', profile.videoFilterPrefix] : []),
              ...profile.codecArgs(preset.videoBitrateKbps, preset.maxrateKbps, preset.bufsizeKbps),
              '-f',
              'mpegts',
              tailPath
            ]
          });
          if (tailRes.cancelled) {
            throw Object.assign(new Error('Export cancelled'), { code: 'CANCELLED' });
          }
          if (tailRes.exitCode !== 0 || tailRes.stalled) {
            lastError = tailRes.stderrTail.slice(-5).join(' ');
            continue;
          }
          concatLines.push(`file '${tailPath.replace(/'/g, "'\\''")}'`);
        }

        const concatListPath = join(jobScratchDir, `concat_${encIdx}.txt`);
        writeFileSync(concatListPath, `${concatLines.join('\n')}\n`, 'utf8');

        const audioArgs = buildAudioArgs(ir);
        const muxRes = await this.runner.runFfmpeg({
          jobId,
          args: [
            '-f',
            'concat',
            '-safe',
            '0',
            '-i',
            concatListPath,
            '-i',
            ir.audio.sourcePath,
            '-map',
            '0:v:0',
            '-map',
            '1:a:0',
            '-dn',
            '-sn',
            '-c:v',
            'copy',
            ...audioArgs,
            '-t',
            targetDurationSec.toFixed(3),
            '-avoid_negative_ts',
            'make_zero',
            '-movflags',
            '+faststart',
            outputPath
          ],
          onProgress: (sample) => {
            const pct = Math.min(
              99,
              70 + Math.round((sample.outTimeSec / Math.max(1, targetDurationSec)) * 29)
            );
            onProgress({ jobId, stage: 'mux', percent: pct, outTimeSec: sample.outTimeSec, etaSec: null });
          }
        });

        if (muxRes.cancelled) {
          throw Object.assign(new Error('Export cancelled'), { code: 'CANCELLED' });
        }
        if (muxRes.exitCode === 0 && !muxRes.stalled) {
          onProgress({
            jobId,
            stage: 'mux',
            percent: 100,
            outTimeSec: targetDurationSec,
            etaSec: 0
          });
          return { jobId, outputPath, encoderUsed: profile.capability };
        }
        lastError = muxRes.stderrTail.slice(-5).join(' ');
      }

      throw Object.assign(new Error(`All encoders failed: ${lastError}`), {
        code: 'FFMPEG_FAILED'
      });
    } finally {
      this.activeJobId = null;
      await removeDirectoryWithRetry(jobScratchDir);
    }
  }
}
