import { beforeEach, describe, expect, it } from 'vitest';
import { useProjectStore } from '../../src/renderer/store/projectStore';
import { buildTiledVideoSegments } from '../../src/renderer/utils/videoTimeline';

describe('projectStore undo/redo', () => {
  beforeEach(() => {
    useProjectStore.getState().setAudioDraft({
      sourcePath: '/tmp/song.m4a',
      previewAssetId: 'audio-1',
      codec: 'aac',
      bitrateKbps: 192,
      durationSec: 60,
      peaks: [0.2, 0.5],
      isLongAudioWarning: false
    });
  });

  it('does not pollute undo history on playback ticks and cleanly undoes/redoes edits', () => {
    expect(useProjectStore.temporal.getState().pastStates.length).toBe(0);

    // Simulate 20 playback ticks
    for (let i = 1; i <= 20; i++) {
      useProjectStore.getState().setPlayback(i * 0.5, true);
    }
    expect(useProjectStore.temporal.getState().pastStates.length).toBe(0);

    // Apply trim and volume edits
    useProjectStore.getState().setTrim(5, 55);
    useProjectStore.getState().setVolumePercent(140);
    expect(useProjectStore.temporal.getState().pastStates.length).toBe(2);
    expect(useProjectStore.getState().ir?.audio.volumePercent).toBe(140);
    expect(useProjectStore.getState().ir?.audio.trimStartSec).toBe(5);

    // Undo volume
    useProjectStore.temporal.getState().undo();
    expect(useProjectStore.getState().ir?.audio.volumePercent).toBe(100);
    expect(useProjectStore.getState().ir?.audio.trimStartSec).toBe(5);

    // Undo trim
    useProjectStore.temporal.getState().undo();
    expect(useProjectStore.getState().ir?.audio.trimStartSec).toBe(0);
    expect(useProjectStore.getState().ir?.audio.trimEndSec).toBe(60);

    // Redo trim
    useProjectStore.temporal.getState().redo();
    expect(useProjectStore.getState().ir?.audio.trimStartSec).toBe(5);
    expect(useProjectStore.getState().ir?.audio.trimEndSec).toBe(55);
  });

  it('supports video clip speed, trim, split, reorder, and delete with undo', () => {
    useProjectStore.getState().setStarterLoops([
      {
        id: 'starter-calm-asmr',
        titleKey: 'mood.calmAsmr',
        moods: ['calm-asmr'],
        mediaType: 'video',
        source: 'bundled',
        licenseType: 'CC0',
        localPath: '/tmp/calm.mp4',
        durationSec: 8,
        width: 1920,
        height: 1080,
        fps: 30,
        isPortrait: false,
        isLowRes: false
      }
    ]);
    useProjectStore.getState().setAudioDraft({
      sourcePath: '/tmp/song.m4a',
      previewAssetId: 'audio-1',
      codec: 'aac',
      bitrateKbps: 192,
      durationSec: 60,
      peaks: [0.2, 0.5],
      isLongAudioWarning: false
    });

    // Change speed and split clip into 2 halves
    useProjectStore.getState().updateClipTiming(0, { speed: 2.0 });
    expect(useProjectStore.getState().ir?.visual.clips[0].speed).toBe(2.0);

    useProjectStore.getState().splitClipAt(0);
    expect(useProjectStore.getState().ir?.visual.clips).toHaveLength(2);
    expect(useProjectStore.getState().ir?.visual.clips[0].trimEndSec).toBe(4);
    expect(useProjectStore.getState().ir?.visual.clips[1].trimStartSec).toBe(4);

    // Reorder and delete
    useProjectStore.getState().reorderClips(0, 1);
    expect(useProjectStore.getState().ir?.visual.clips[0].trimStartSec).toBe(4);

    useProjectStore.getState().removeClipAt(0);
    expect(useProjectStore.getState().ir?.visual.clips).toHaveLength(1);

    // Undo delete restores 2 clips
    useProjectStore.temporal.getState().undo();
    expect(useProjectStore.getState().ir?.visual.clips).toHaveLength(2);
  });
});

describe('buildTiledVideoSegments', () => {
  it('repeats clips with the same name to match exact audio duration', () => {
    const result = buildTiledVideoSegments(
      [
        { id: 'c1', label: 'Ocean Waves', effectiveDur: 10, speed: 1 },
        { id: 'c2', label: 'Forest Rain', effectiveDur: 8, speed: 1 }
      ],
      30
    );

    expect(result.segments).toHaveLength(4);
    expect(result.repeatCount).toBe(2);
    expect(result.hiddenClipsCount).toBe(0);
    expect(result.segments.map((s) => [s.label, s.isRepeat, s.durationSec, s.isCropped])).toEqual([
      ['Ocean Waves', false, 10, false],
      ['Forest Rain', false, 8, false],
      ['Ocean Waves', true, 10, false],
      ['Forest Rain', true, 2, true]
    ]);
  });

  it('crops at audio end and reports clips past audio end', () => {
    const result = buildTiledVideoSegments(
      [
        { id: 'c1', label: 'Clip A', effectiveDur: 10, speed: 1 },
        { id: 'c2', label: 'Clip B', effectiveDur: 10, speed: 1 }
      ],
      7
    );

    expect(result.segments).toHaveLength(1);
    expect(result.segments[0].durationSec).toBe(7);
    expect(result.segments[0].isCropped).toBe(true);
    expect(result.hiddenClipsCount).toBe(1);
  });
});
