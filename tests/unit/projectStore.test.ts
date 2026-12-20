import { beforeEach, describe, expect, it } from 'vitest';
import { useProjectStore } from '../../src/renderer/store/projectStore';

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
});
