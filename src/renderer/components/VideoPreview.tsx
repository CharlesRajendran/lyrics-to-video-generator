import { useEffect, useMemo, useRef } from 'react';
import { useProjectStore } from '../store/projectStore';

export function VideoPreview() {
  const ir = useProjectStore((s) => s.ir);
  const starterLoops = useProjectStore((s) => s.starterLoops);
  const localVisuals = useProjectStore((s) => s.localVisuals);
  const playbackTimeSec = useProjectStore((s) => s.playbackTimeSec);
  const isPlaying = useProjectStore((s) => s.isPlaying);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeAsset = useMemo(() => {
    if (!ir || ir.visual.clips.length === 0) return null;
    const all = [...starterLoops, ...localVisuals];
    const ordered = [...ir.visual.clips]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((c) => all.find((a) => a.id === c.assetId))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    if (ordered.length === 0) return null;
    if (ir.visual.mode === 'single-loop' || ordered.length === 1) {
      return ordered[0];
    }

    const totalCycle = ordered.reduce((sum, item) => sum + Math.max(1, item.durationSec), 0);
    let cursor = Math.max(0, playbackTimeSec - ir.audio.trimStartSec) % Math.max(1, totalCycle);
    for (const item of ordered) {
      if (cursor < item.durationSec) return item;
      cursor -= item.durationSec;
    }
    return ordered[0];
  }, [ir, starterLoops, localVisuals, playbackTimeSec]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !activeAsset || activeAsset.mediaType !== 'video') return;
    if (isPlaying) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  }, [isPlaying, activeAsset]);

  const isPortraitPreset = ir?.exportPresetId === 'youtube-shorts-1080p';

  if (!activeAsset) {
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

  const mediaUrl = `app-media://asset/${encodeURIComponent(activeAsset.id)}`;

  return (
    <div className="panel">
      <div className={`preview-stage ${isPortraitPreset ? 'preview-stage-portrait' : ''}`}>
        {activeAsset.mediaType === 'image' ? (
          <img className="preview-media" src={mediaUrl} alt={activeAsset.titleKey} />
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
