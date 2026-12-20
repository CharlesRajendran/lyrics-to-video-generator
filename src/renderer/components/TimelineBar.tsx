import { useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin, { type Region } from 'wavesurfer.js/dist/plugins/regions.esm.js';
import { useStore } from 'zustand';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';
import { VideoTimelineTrack } from './VideoTimelineTrack';

export function TimelineBar() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const isExporting = useProjectStore((s) => s.isExporting);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const setTrim = useProjectStore((s) => s.setTrim);
  const setVolumePercent = useProjectStore((s) => s.setVolumePercent);
  const setPlayback = useProjectStore((s) => s.setPlayback);
  const registerPlaybackController = useProjectStore((s) => s.registerPlaybackController);

  const pastCount = useStore(useProjectStore.temporal, (s) => s.pastStates.length);
  const futureCount = useStore(useProjectStore.temporal, (s) => s.futureStates.length);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const waveSurferRef = useRef<WaveSurfer | null>(null);
  const trimRegionRef = useRef<Region | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const previewAssetId = ir?.audio.previewAssetId ?? null;
  const durationSec = ir?.audio.durationSec ?? 0;
  const trimStartSec = ir?.audio.trimStartSec ?? 0;
  const trimEndSec = ir?.audio.trimEndSec ?? 0;

  useEffect(() => {
    if (!containerRef.current || !previewAssetId || !ir) return;

    const audioEl = document.createElement('audio');
    audioEl.crossOrigin = 'anonymous';
    audioEl.src = `app-media://asset/${encodeURIComponent(previewAssetId)}`;

    const audioCtx = new AudioContext();
    const source = audioCtx.createMediaElementSource(audioEl);
    const gainNode = audioCtx.createGain();
    const limiter = audioCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.0;
    limiter.ratio.value = 20;
    gainNode.gain.value = ir.audio.volumePercent / 100;

    source.connect(gainNode);
    gainNode.connect(limiter);
    limiter.connect(audioCtx.destination);

    audioCtxRef.current = audioCtx;
    gainNodeRef.current = gainNode;

    const regions = RegionsPlugin.create();
    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#4b5563',
      progressColor: '#3b82f6',
      height: 72,
      media: audioEl,
      peaks: [ir.audio.peaks],
      duration: ir.audio.durationSec,
      plugins: [regions]
    });

    ws.on('ready', () => {
      regions.clearRegions();
      const region = regions.addRegion({
        start: ir.audio.trimStartSec,
        end: ir.audio.trimEndSec,
        color: 'rgba(59, 130, 246, 0.2)',
        drag: false,
        resize: true
      });
      trimRegionRef.current = region;
    });

    regions.on('region-updated', (region) => {
      const current = useProjectStore.getState().ir;
      if (
        current &&
        (Math.abs(region.start - current.audio.trimStartSec) > 0.02 ||
          Math.abs(region.end - current.audio.trimEndSec) > 0.02)
      ) {
        setTrim(region.start, region.end);
      }
    });

    ws.on('timeupdate', (currentTime) => {
      setPlayback(currentTime, ws.isPlaying());
    });
    ws.on('play', () => {
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      setPlayback(ws.getCurrentTime(), true);
    });
    ws.on('pause', () => setPlayback(ws.getCurrentTime(), false));
    ws.on('finish', () => setPlayback(0, false));

    waveSurferRef.current = ws;
    registerPlaybackController({
      togglePlay: () => {
        void ws.playPause();
      },
      seekTo: (timeSec) => {
        ws.setTime(timeSec);
      }
    });

    return () => {
      registerPlaybackController(null);
      ws.destroy();
      void audioCtx.close();
      waveSurferRef.current = null;
      trimRegionRef.current = null;
      gainNodeRef.current = null;
      audioCtxRef.current = null;
    };
    // Re-initialize WaveSurfer only when a new audio asset is imported
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewAssetId, durationSec]);

  useEffect(() => {
    if (gainNodeRef.current && ir) {
      gainNodeRef.current.gain.value = ir.audio.volumePercent / 100;
    }
  }, [ir]);

  // Keep the blue WaveSurfer trim highlight synced when Undo/Redo changes trim bounds
  useEffect(() => {
    const region = trimRegionRef.current;
    if (!region) return;
    if (
      Math.abs(region.start - trimStartSec) > 0.02 ||
      Math.abs(region.end - trimEndSec) > 0.02
    ) {
      region.setOptions({ start: trimStartSec, end: trimEndSec });
    }
  }, [trimStartSec, trimEndSec]);

  if (!ir) return null;

  return (
    <div className="panel">
      <VideoTimelineTrack />
      <div className="track-label" style={{ marginBottom: 6 }}>
        Audio Track
      </div>
      <div ref={containerRef} />

      <div className="timeline-controls">
        <button
          type="button"
          className="btn"
          disabled={isExporting}
          onClick={() => void waveSurferRef.current?.playPause()}
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>
            {translate(locale, 'timeline.volume')}: {ir.audio.volumePercent}%
          </span>
          <input
            type="range"
            min={0}
            max={200}
            value={ir.audio.volumePercent}
            disabled={isExporting}
            onChange={(e) => setVolumePercent(Number(e.target.value))}
          />
        </label>

        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
          {translate(locale, 'timeline.trim')}: {ir.audio.trimStartSec.toFixed(1)}s –{' '}
          {ir.audio.trimEndSec.toFixed(1)}s
        </span>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={isExporting || pastCount === 0}
          onClick={() => useProjectStore.temporal.getState().undo()}
        >
          {translate(locale, 'timeline.undo')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isExporting || futureCount === 0}
          onClick={() => useProjectStore.temporal.getState().redo()}
        >
          {translate(locale, 'timeline.redo')}
        </button>
      </div>
    </div>
  );
}
