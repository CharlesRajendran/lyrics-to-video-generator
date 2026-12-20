import { describe, expect, it } from 'vitest';
import {
  canStreamCopyAudio,
  DISK_HEADROOM_MULTIPLIER,
  estimateExportBytes,
  EXPORT_PRESETS,
  LONG_AUDIO_WARN_SEC,
  MAX_AUDIO_DURATION_SEC,
  MAX_MULTI_FLOW_CLIPS,
  MIN_TRIM_DURATION_SEC
} from '../../src/shared/constants/presets';
import { ProjectTimelineIRSchema, type ProjectTimelineIR } from '../../src/shared/types/models';

function makeIr(overrides?: Partial<ProjectTimelineIR>): ProjectTimelineIR {
  return {
    schemaVersion: 1,
    projectId: 'proj-1',
    audio: {
      sourcePath: '/tmp/song.m4a',
      previewAssetId: 'audio-1',
      codec: 'aac',
      bitrateKbps: 256,
      durationSec: 300,
      trimStartSec: 0,
      trimEndSec: 300,
      volumePercent: 100,
      peaks: [0.1, 0.5, 0.8]
    },
    visual: {
      mode: 'single-loop',
      moodId: 'calm-asmr',
      crossfadeSec: 1.5,
      clips: [{ assetId: 'starter-calm-asmr', orderIndex: 0 }]
    },
    exportPresetId: 'youtube-1080p',
    ...overrides
  };
}

describe('presets & audio branching', () => {
  it('enforces budget and guardrail constants', () => {
    expect(MIN_TRIM_DURATION_SEC).toBe(1.0);
    expect(LONG_AUDIO_WARN_SEC).toBe(900);
    expect(MAX_AUDIO_DURATION_SEC).toBe(3600);
    expect(MAX_MULTI_FLOW_CLIPS).toBe(12);
    expect(DISK_HEADROOM_MULTIPLIER).toBe(2.5);
  });

  it('estimates 5-minute 720p, 1080p, and 9:16 Shorts portrait sizes with 1.03 overhead multiplier', () => {
    const ir720 = makeIr({ exportPresetId: 'youtube-720p' });
    const ir1080 = makeIr({ exportPresetId: 'youtube-1080p' });
    const irShorts = makeIr({ exportPresetId: 'youtube-shorts-1080p' });

    const mb720 = estimateExportBytes(ir720) / 1_000_000;
    const mb1080 = estimateExportBytes(ir1080) / 1_000_000;
    const mbShorts = estimateExportBytes(irShorts) / 1_000_000;

    expect(mb720).toBeCloseTo(145.08, 1);
    expect(mb1080).toBeCloseTo(241.64, 1);
    expect(mbShorts).toBeCloseTo(241.64, 1);
    expect(EXPORT_PRESETS['youtube-shorts-1080p'].width).toBe(1080);
    expect(EXPORT_PRESETS['youtube-shorts-1080p'].height).toBe(1920);
  });

  it('allows stream copy only for unedited AAC at 100% volume (re-encodes MP3 for QuickTime compatibility)', () => {
    expect(canStreamCopyAudio(makeIr())).toBe(true);

    const mp3Ir = makeIr();
    mp3Ir.audio.codec = 'mp3';
    expect(canStreamCopyAudio(mp3Ir)).toBe(false);

    const wavIr = makeIr();
    wavIr.audio.codec = 'pcm_s16le';
    expect(canStreamCopyAudio(wavIr)).toBe(false);

    const trimmedIr = makeIr();
    trimmedIr.audio.trimStartSec = 5;
    expect(canStreamCopyAudio(trimmedIr)).toBe(false);

    const louderIr = makeIr();
    louderIr.audio.volumePercent = 135;
    expect(canStreamCopyAudio(louderIr)).toBe(false);
  });

  it('rejects trimmed audio shorter than 1.0 second in Zod schema', () => {
    const badIr = makeIr();
    badIr.audio.trimStartSec = 10;
    badIr.audio.trimEndSec = 10.5;
    expect(ProjectTimelineIRSchema.safeParse(badIr).success).toBe(false);
  });
});
