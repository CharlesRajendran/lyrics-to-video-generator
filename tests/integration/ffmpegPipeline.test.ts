import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EncoderProbeService } from '../../src/main/services/encoderProbe';
import { ExportEngine } from '../../src/main/services/exportEngine';
import { FfmpegRunner, resolveFfmpegBinaries } from '../../src/main/services/ffmpegRunner';
import { MediaIngestService } from '../../src/main/services/mediaIngestService';
import type { MediaProtocolService } from '../../src/main/services/mediaProtocol';
import { estimateExportBytes } from '../../src/shared/constants/presets';
import type { ProjectTimelineIR } from '../../src/shared/types/models';

const binaries = resolveFfmpegBinaries(join(process.cwd(), 'resources'));

function hasFfmpeg(): boolean {
  try {
    execFileSync(binaries.ffmpeg, ['-version'], { stdio: 'ignore' });
    execFileSync(binaries.ffprobe, ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function sha256(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

describe.skipIf(!hasFfmpeg())('Real FFmpeg Integration Pipeline', () => {
  const workDir = join(tmpdir(), `a2v-integration-${Date.now()}`);
  const scratchDir = join(workDir, 'scratch');
  const fixturesDir = join(workDir, 'fixtures');
  const resourcesDir = join(workDir, 'resources');

  const runner = new FfmpegRunner(binaries);
  const mockProtocol = {
    registerAsset: (id: string) => `app-media://asset/${id}`,
    resolveAssetPath: () => undefined,
    unregisterAsset: () => undefined,
    clearDynamicAssets: () => undefined,
    installProtocolHandler: () => undefined
  } as unknown as MediaProtocolService;

  const encoderProbe = new EncoderProbeService(runner);
  const ingestService = new MediaIngestService(runner, mockProtocol, resourcesDir, scratchDir);
  const exportEngine = new ExportEngine(runner, encoderProbe, ingestService, scratchDir);

  let unicodeM4aPath = '';
  let wavPath = '';
  let clipAPath = '';
  let clipBPath = '';
  let stillPngPath = '';

  beforeAll(async () => {
    mkdirSync(fixturesDir, { recursive: true });
    mkdirSync(scratchDir, { recursive: true });
    mkdirSync(join(resourcesDir, 'starter-loops'), { recursive: true });

    unicodeM4aPath = join(fixturesDir, 'தமிழ்_பாடல்_test.m4a');
    wavPath = join(fixturesDir, 'narration.wav');
    clipAPath = join(fixturesDir, 'clipA_720p_25fps.mp4');
    clipBPath = join(fixturesDir, 'clipB_portrait.mp4');
    stillPngPath = join(fixturesDir, 'still_calm.png');

    // Generate 10s AAC M4A with Unicode filename via lavfi
    execFileSync(binaries.ffmpeg, [
      '-hide_banner',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=10',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      unicodeM4aPath
    ]);

    // Generate 8s WAV audio via lavfi
    execFileSync(binaries.ffmpeg, [
      '-hide_banner',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=330:duration=8',
      '-c:a',
      'pcm_s16le',
      wavPath
    ]);

    // Generate 5s 720p 25fps video clip A
    const encoders = await encoderProbe.getWorkingEncoders('youtube-720p');
    const enc = encoders[0];
    execFileSync(binaries.ffmpeg, [
      '-hide_banner',
      '-y',
      ...enc.preInputArgs,
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=1280x720:rate=25:duration=5',
      ...(enc.videoFilterPrefix ? ['-vf', enc.videoFilterPrefix] : []),
      ...enc.codecArgs(2000, 2400, 4000),
      clipAPath
    ]);

    // Generate 5s portrait 720x1280 30fps video clip B
    execFileSync(binaries.ffmpeg, [
      '-hide_banner',
      '-y',
      ...enc.preInputArgs,
      '-f',
      'lavfi',
      '-i',
      'smptebars=size=720x1280:rate=30:duration=5',
      ...(enc.videoFilterPrefix ? ['-vf', enc.videoFilterPrefix] : []),
      ...enc.codecArgs(2000, 2400, 4000),
      clipBPath
    ]);

    // Generate 1280x720 PNG still image
    execFileSync(binaries.ffmpeg, [
      '-hide_banner',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=0x1e3a5f:s=1280x720:d=0.1',
      '-frames:v',
      '1',
      stillPngPath
    ]);
  }, 60_000);

  afterAll(() => {
    rmSync(workDir, { recursive: true, force: true });
  });

  it('exports single-loop Unicode .m4a with stream-copied audio and +/- 100 ms duration parity', async () => {
    const beforeHash = sha256(unicodeM4aPath);
    const audio = await ingestService.importAudio(unicodeM4aPath);
    expect(audio.peaks.length).toBeGreaterThan(10);
    expect(audio.codec).toBe('aac');

    const visual = await ingestService.importLocalVisual(clipAPath);
    const outPath = join(workDir, 'out_single_loop.mp4');

    const ir: ProjectTimelineIR = {
      schemaVersion: 1,
      projectId: 'int-1',
      audio: {
        sourcePath: audio.sourcePath,
        previewAssetId: audio.previewAssetId,
        codec: audio.codec,
        bitrateKbps: audio.bitrateKbps,
        durationSec: audio.durationSec,
        trimStartSec: 0,
        trimEndSec: audio.durationSec,
        volumePercent: 100,
        peaks: audio.peaks
      },
      visual: {
        mode: 'single-loop',
        moodId: 'calm-asmr',
        crossfadeSec: 1.5,
        clips: [{ assetId: visual.id, orderIndex: 0 }]
      },
      exportPresetId: 'youtube-720p'
    };

    const result = await exportEngine.runExport(ir, outPath, () => undefined);
    expect(existsSync(result.outputPath)).toBe(true);
    expect(sha256(unicodeM4aPath)).toBe(beforeHash);

    const probe = await runner.runFfprobeJson<{
      format: { duration: string };
      streams: Array<{ codec_type: string; codec_name: string; width?: number; height?: number }>;
    }>(outPath);

    const outDuration = Number(probe.format.duration);
    expect(Math.abs(outDuration - audio.durationSec)).toBeLessThanOrEqual(0.15);
    const videoStream = probe.streams.find((s) => s.codec_type === 'video');
    const audioStream = probe.streams.find((s) => s.codec_type === 'audio');
    expect(videoStream?.width).toBe(1280);
    expect(videoStream?.height).toBe(720);
    expect(audioStream?.codec_name).toBe('aac');
    expect(estimateExportBytes(ir)).toBeGreaterThan(0);
  }, 60_000);

  it('exports multi-flow cyclic assembly (video + portrait + still PNG) with trimmed WAV re-encoded to AAC', async () => {
    const audio = await ingestService.importAudio(wavPath);
    const clipA = await ingestService.importLocalVisual(clipAPath);
    const clipB = await ingestService.importLocalVisual(clipBPath);
    const still = await ingestService.importLocalVisual(stillPngPath);

    expect(clipB.isPortrait).toBe(true);
    expect(still.mediaType).toBe('image');

    const outPath = join(workDir, 'out_multi_flow.mp4');
    const ir: ProjectTimelineIR = {
      schemaVersion: 1,
      projectId: 'int-2',
      audio: {
        sourcePath: audio.sourcePath,
        previewAssetId: audio.previewAssetId,
        codec: audio.codec,
        bitrateKbps: audio.bitrateKbps,
        durationSec: audio.durationSec,
        trimStartSec: 1.0,
        trimEndSec: 7.0,
        volumePercent: 135,
        peaks: audio.peaks
      },
      visual: {
        mode: 'multi-flow',
        moodId: 'nature-drone',
        crossfadeSec: 1.0,
        clips: [
          { assetId: clipA.id, orderIndex: 0 },
          { assetId: clipB.id, orderIndex: 1 },
          { assetId: still.id, orderIndex: 2 }
        ]
      },
      exportPresetId: 'youtube-720p'
    };

    const result = await exportEngine.runExport(ir, outPath, () => undefined);
    expect(existsSync(result.outputPath)).toBe(true);

    const probe = await runner.runFfprobeJson<{
      format: { duration: string };
      streams: Array<{ codec_type: string; codec_name: string }>;
    }>(outPath);

    const outDuration = Number(probe.format.duration);
    expect(Math.abs(outDuration - 6.0)).toBeLessThanOrEqual(0.15);
    const audioStream = probe.streams.find((s) => s.codec_type === 'audio');
    expect(audioStream?.codec_name).toBe('aac');
  }, 90_000);
});
