import { useEffect, useMemo, useRef } from 'react';
import { useProjectStore } from '../store/projectStore';

export function VideoPreview() {
  const ir = useProjectStore((s) => s.ir);
  const starterLoops = useProjectStore((s) => s.starterLoops);
  const localVisuals = useProjectStore((s) => s.localVisuals);
  const playbackTimeSec = useProjectStore((s) => s.playbackTimeSec);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeEntry = useMemo(() => {
    if (!ir || ir.visual.clips.length === 0) return null;
    const all = [...starterLoops, ...localVisuals];
    const ordered = [...ir.visual.clips]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((c) => {
        const asset = all.find((a) => a.id === c.assetId);
        if (!asset) return null;
        const trimStartSec = c.trimStartSec ?? 0;
        const trimEndSec = Math.min(asset.durationSec, c.trimEndSec ?? asset.durationSec);
        const speed = c.speed ?? 1.0;
        const effectiveDurationSec = Math.max(0.5, (trimEndSec - trimStartSec) / speed);
        return { asset, trimStartSec, trimEndSec, speed, effectiveDurationSec };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (ordered.length === 0) return null;
    if (ir.visual.mode === 'single-loop' || ordered.length === 1) {
      return ordered[0];
    }

    const totalCycle = ordered.reduce((sum, item) => sum + item.effectiveDurationSec, 0);
    let cursor = Math.max(0, playbackTimeSec - ir.audio.trimStartSec) % Math.max(0.5, totalCycle);
    for (const item of ordered) {
      if (cursor < item.effectiveDurationSec) return item;
      cursor -= item.effectiveDurationSec;
    }
    return ordered[0];
  }, [ir, starterLoops, localVisuals, playbackTimeSec]);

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

  return (
    <div className="panel">
      <div className={`preview-stage ${isPortraitPreset ? 'preview-stage-portrait' : ''}`}>
        {activeEntry.asset.mediaType === 'image' ? (
          <img className="preview-media" src={mediaUrl} alt={activeEntry.asset.titleKey} />
        ) : (
          <video
            ref={videoRef}
            className="preview-media"
            src={mediaUrl}
            muted
            loop
            playsInline
          />
        )}
      </div>
    </div>
  );
}
