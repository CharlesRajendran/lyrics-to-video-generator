import { useEffect, useMemo, useRef, useState } from 'react';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';
import { buildTiledVideoSegments } from '../utils/videoTimeline';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function VideoPreview() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const starterLoops = useProjectStore((s) => s.starterLoops);
  const localVisuals = useProjectStore((s) => s.localVisuals);
  const playbackTimeSec = useProjectStore((s) => s.playbackTimeSec);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const isExporting = useProjectStore((s) => s.isExporting);
  const togglePlayback = useProjectStore((s) => s.togglePlayback);
  const seekPlayback = useProjectStore((s) => s.seekPlayback);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFullscreenChange = (): void => {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const orderedEntries = useMemo(() => {
    if (!ir || ir.visual.clips.length === 0) return [];
    const all = [...starterLoops, ...localVisuals];
    return [...ir.visual.clips]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((c, idx) => {
        const asset = all.find((a) => a.id === c.assetId);
        if (!asset) return null;
        const trimStartSec = c.trimStartSec ?? 0;
        const trimEndSec = Math.min(asset.durationSec, c.trimEndSec ?? asset.durationSec);
        const speed = c.speed ?? 1.0;
        const effectiveDurationSec = Math.max(0.5, (trimEndSec - trimStartSec) / speed);
        const label =
          asset.source === 'bundled' ? translate(locale, asset.titleKey) : asset.titleKey;
        return {
          id: c.clipId ?? `${c.assetId}-${idx}`,
          asset,
          label,
          trimStartSec,
          trimEndSec,
          speed,
          effectiveDurationSec
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [ir, starterLoops, localVisuals, locale]);

  const audioTrimStart = ir?.audio.trimStartSec ?? 0;
  const audioActiveDur = ir ? Math.max(0.5, ir.audio.trimEndSec - ir.audio.trimStartSec) : 0;

  const playableSegments = useMemo(() => {
    if (orderedEntries.length === 0 || audioActiveDur <= 0) return [];
    const { segments } = buildTiledVideoSegments(
      orderedEntries.map((e) => ({
        id: e.id,
        label: e.label,
        effectiveDur: e.effectiveDurationSec,
        speed: e.speed
      })),
      audioActiveDur
    );
    return segments.filter((s) => !s.isOverflowSummary && s.clipIndex >= 0);
  }, [orderedEntries, audioActiveDur]);

  const activeSegmentIndex = useMemo(() => {
    if (playableSegments.length === 0) return 0;
    const relTime = Math.max(0, playbackTimeSec - audioTrimStart);
    const idx = playableSegments.findIndex((s) => relTime >= s.startSec && relTime < s.endSec);
    if (idx >= 0) return idx;
    return relTime >= audioActiveDur ? playableSegments.length - 1 : 0;
  }, [playableSegments, playbackTimeSec, audioTrimStart, audioActiveDur]);

  const activeSegment = playableSegments[activeSegmentIndex] ?? null;
  const activeEntry = activeSegment
    ? orderedEntries[activeSegment.clipIndex] ?? orderedEntries[0] ?? null
    : orderedEntries[0] ?? null;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !activeEntry || activeEntry.asset.mediaType !== 'video') return;

    el.playbackRate = activeEntry.speed;

    const enforceBounds = (): void => {
      if (el.currentTime < activeEntry.trimStartSec || el.currentTime >= activeEntry.trimEndSec) {
        el.currentTime = activeEntry.trimStartSec;
      }
    };
    enforceBounds();
    el.addEventListener('timeupdate', enforceBounds);

    if (isPlaying) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }

    return () => {
      el.removeEventListener('timeupdate', enforceBounds);
    };
  }, [isPlaying, activeEntry]);

  const toggleFullscreen = async (): Promise<void> => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection if user cancelled
    }
  };

  const navigateSegment = (delta: -1 | 1): void => {
    if (playableSegments.length <= 1 || isExporting) return;
    const nextIdx = Math.max(0, Math.min(playableSegments.length - 1, activeSegmentIndex + delta));
    const target = playableSegments[nextIdx];
    if (target) {
      seekPlayback(audioTrimStart + target.startSec);
    }
  };

  const isPortraitPreset = ir?.exportPresetId === 'youtube-shorts-1080p';

  if (!activeEntry) {
    return (
      <div className="panel">
        <div className={`preview-stage ${isPortraitPreset ? 'preview-stage-portrait' : ''}`}>
          <span style={{ color: 'var(--muted)' }}>
            {isPortraitPreset ? '9:16 Portrait Preview' : '16:9 Preview'}
          </span>
        </div>
      </div>
    );
  }

  const mediaUrl = `app-media://asset/${encodeURIComponent(activeEntry.asset.id)}`;
  const canGoPrev = playableSegments.length > 1 && activeSegmentIndex > 0;
  const canGoNext = playableSegments.length > 1 && activeSegmentIndex < playableSegments.length - 1;

  return (
    <div className="panel">
      <div
        ref={stageRef}
        className={`preview-stage ${isPortraitPreset && !isFullscreen ? 'preview-stage-portrait' : ''} ${isFullscreen ? 'preview-stage-fullscreen' : ''}`}
        onClick={() => togglePlayback()}
        onDoubleClick={() => void toggleFullscreen()}
        title="Click to play/pause, double-click for fullscreen"
      >
        {activeEntry.asset.mediaType === 'image' ? (
          <img
            className={`preview-media ${isFullscreen && isPortraitPreset ? 'preview-media-contain' : ''}`}
            src={mediaUrl}
            alt={activeEntry.label}
          />
        ) : (
          <video
            ref={videoRef}
            className={`preview-media ${isFullscreen && isPortraitPreset ? 'preview-media-contain' : ''}`}
            src={mediaUrl}
            muted
            loop
            playsInline
          />
        )}

        {!isPlaying && (
          <div className="preview-center-play" aria-hidden="true">
            ▶
          </div>
        )}

        <div
          className="preview-controls"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <div className="preview-controls-group">
            <button
              type="button"
              className="preview-ctrl-btn"
              disabled={!canGoPrev || isExporting}
              onClick={() => navigateSegment(-1)}
              title="Previous video clip"
            >
              ⏮
            </button>
            <button
              type="button"
              className="preview-ctrl-btn"
              disabled={isExporting}
              onClick={() => togglePlayback()}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? '⏸' : '▶'}
            </button>
            <button
              type="button"
              className="preview-ctrl-btn"
              disabled={!canGoNext || isExporting}
              onClick={() => navigateSegment(1)}
              title="Next video clip"
            >
              ⏭
            </button>
          </div>

          <div className="preview-controls-meta">
            <span className="preview-clip-name">
              {playableSegments.length > 0
                ? `${activeSegmentIndex + 1}/${playableSegments.length} · `
                : ''}
              {activeEntry.label}
            </span>
            {ir && (
              <span className="preview-clock">
                {formatClock(playbackTimeSec)} / {formatClock(ir.audio.durationSec)}
              </span>
            )}
          </div>

          <button
            type="button"
            className="preview-ctrl-btn"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
          >
            {isFullscreen ? '⤡' : '⛶'}
          </button>
        </div>
      </div>
    </div>
  );
}
