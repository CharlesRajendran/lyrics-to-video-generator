import { describe, expect, it } from 'vitest';
import { getCandidateEncoders } from '../../src/main/services/encoderProbe';
import {
  buildAudioArgs,
  buildCyclicLoopFilter,
  buildNormalizeArgs,
  buildStillZoompanArgs,
  isClipPresetCompliant
} from '../../src/main/services/exportEngine';
import type { ProjectTimelineIR, VisualAsset } from '../../src/shared/types/models';

const mockProfile = getCandidateEncoders('darwin')[0];

function makeIr(overrides?: Partial<ProjectTimelineIR['audio']>): ProjectTimelineIR {
  return {
    schemaVersion: 1,
    projectId: 'proj-1',
    audio: {
      sourcePath: '/Users/test/தமிழ்_பாடல்.m4a',
      previewAssetId: 'audio-1',
      codec: 'aac',
      bitrateKbps: 192,
      durationSec: 120,
      trimStartSec: 0,
      trimEndSec: 120,
      volumePercent: 100,
      peaks: [0.2, 0.6],
      ...overrides
    },
    visual: {
      mode: 'single-loop',
      moodId: 'calm-asmr',
      crossfadeSec: 1.5,
      clips: [{ assetId: 'starter-calm-asmr', orderIndex: 0 }]
    },
    exportPresetId: 'youtube-1080p'
  };
}

describe('exportEngine pure graph builders', () => {
  it('builds single-loop self-crossfade filter when L >= 2D + 1s (D = 1.5s => L >= 4s)', () => {
    const res = buildCyclicLoopFilter([8.0], 1.5);
    expect(res.loopUnitDurationSec).toBeCloseTo(6.5, 2);
    expect(res.filterComplex).toContain('settb=AVTB,setpts=PTS-STARTPTS');
    expect(res.filterComplex).toContain('xfade=transition=fade:duration=1.500:offset=0');
  });

  it('uses fade-in/out fallback for short clips (L < 2D + 1s with D = 1.5s)', () => {
    const res = buildCyclicLoopFilter([3.0], 1.5);
    expect(res.loopUnitDurationSec).toBe(3.0);
    expect(res.filterComplex).toContain('fade=t=in');
    expect(res.filterComplex).toContain('fade=t=out');
    expect(res.filterComplex).not.toContain('xfade');
  });

  it('builds cyclic multi-flow filter wrapping last clip tail onto first clip head', () => {
    const res = buildCyclicLoopFilter([8.0, 8.0, 8.0], 1.5);
    expect(res.filterComplex).toContain('[ctail][c0]xfade=transition=fade:duration=1.500:offset=0[acc0]');
    expect(res.filterComplex).toContain('settb=AVTB,setpts=PTS-STARTPTS');
    expect(res.loopUnitDurationSec).toBeCloseTo(19.5, 2);
  });

  it('builds closed-GOP zero-B-frame normalize and still zoompan args with explicit s/fps/d', () => {
    const norm = buildNormalizeArgs('/tmp/in.mov', '/tmp/out.mp4', 1920, 1080, mockProfile);
    expect(norm).toContain('-g');
    expect(norm).toContain('1');
    expect(norm).toContain('-bf');
    expect(norm).toContain('0');
    expect(norm).toContain('-an');

    const still = buildStillZoompanArgs('/tmp/photo.jpg', '/tmp/out.mp4', 1920, 1080, 'zoom-in', mockProfile);
    const vfArg = still[still.indexOf('-vf') + 1];
    expect(vfArg).toContain('s=1920x1080:fps=30');
    expect(vfArg).toContain('d=240');

    const timed = buildNormalizeArgs('/tmp/in.mp4', '/tmp/out.mp4', 1280, 720, mockProfile, {
      trimStartSec: 1.5,
      trimEndSec: 6.5,
      speed: 2.0
    });
    const timedVf = timed[timed.indexOf('-vf') + 1];
    expect(timedVf).toContain('trim=start=1.500:end=6.500');
    expect(timedVf).toContain('setpts=(PTS-STARTPTS)/2.000');
  });

  it('adds aac_adtstoasc for raw .aac stream-copy and alimiter for volume > 100%', () => {
    const aacRaw = buildAudioArgs(makeIr({ sourcePath: '/tmp/voice.aac', codec: 'aac' }));
    expect(aacRaw).toEqual(['-c:a', 'copy', '-bsf:a', 'aac_adtstoasc']);

    const loud = buildAudioArgs(makeIr({ volumePercent: 140, trimStartSec: 2, trimEndSec: 60 }));
    expect(loud).toContain('-c:a');
    expect(loud).toContain('aac');
    const af = loud[loud.indexOf('-af') + 1];
    expect(af).toContain('atrim=start=2.000:end=60.000');
    expect(af).toContain('volume=1.4');
    expect(af).toContain('alimiter=limit=0.98');
  });

  it('detects compliant 1080p 30fps bundled starter loops for Stage 1 fast-path', () => {
    const bundled1080: VisualAsset = {
      id: 'starter-calm-asmr',
      titleKey: 'mood.calmAsmr',
      moods: ['calm-asmr'],
      mediaType: 'video',
      source: 'bundled',
      licenseType: 'CC0',
      localPath: '/app/starter-loops/calm-asmr.mp4',
      durationSec: 8,
      width: 1920,
      height: 1080,
      fps: 30,
      isPortrait: false,
      isLowRes: false
    };
    expect(isClipPresetCompliant(bundled1080, 1920, 1080)).toBe(true);
    expect(isClipPresetCompliant(bundled1080, 1280, 720)).toBe(false);
  });
});
