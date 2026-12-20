import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MAX_MULTI_FLOW_CLIPS } from '../../shared/constants/presets';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';
import { buildTiledVideoSegments } from '../utils/videoTimeline';

type DragMode = 'speed' | 'trim';

export function VideoTimelineTrack() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const starterLoops = useProjectStore((s) => s.starterLoops);
  const localVisuals = useProjectStore((s) => s.localVisuals);
  const isExporting = useProjectStore((s) => s.isExporting);
  const playbackTimeSec = useProjectStore((s) => s.playbackTimeSec);
  const updateClipTiming = useProjectStore((s) => s.updateClipTiming);
  const splitClipAt = useProjectStore((s) => s.splitClipAt);
  const reorderClips = useProjectStore((s) => s.reorderClips);
  const removeClipAt = useProjectStore((s) => s.removeClipAt);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [dragMode, setDragMode] = useState<DragMode>('speed');
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const activeTrackRef = useRef<HTMLDivElement | null>(null);

  if (!ir || ir.visual.clips.length === 0) return null;

  const allAssets = [...starterLoops, ...localVisuals];
  const clips = ir.visual.clips;
  const safeSelectedIdx = Math.min(selectedIdx, clips.length - 1);

  const audioDurationSec = Math.max(0.5, ir.audio.durationSec);
  const audioTrimStart = Math.max(0, ir.audio.trimStartSec);
  const audioTrimEnd = Math.min(audioDurationSec, ir.audio.trimEndSec);
  const audioActiveDur = Math.max(0.5, audioTrimEnd - audioTrimStart);

  const resolvedClips = clips.map((clip, idx) => {
    const asset = allAssets.find((a) => a.id === clip.assetId);
    const maxDur = asset?.durationSec ?? clip.trimEndSec ?? 8;
    const trimStart = clip.trimStartSec ?? 0;
    const trimEnd = Math.min(maxDur, clip.trimEndSec ?? maxDur);
    const speed = clip.speed ?? 1.0;
    const effectiveDur = Math.max(0.5, (trimEnd - trimStart) / speed);
    const label = asset
      ? asset.source === 'bundled'
        ? translate(locale, asset.titleKey)
        : asset.titleKey
      : clip.assetId;
    return {
      id: clip.clipId ?? `${clip.assetId}-${idx}`,
      clip,
      asset,
      maxDur,
      trimStart,
      trimEnd,
      speed,
      effectiveDur,
      label
    };
  });

  const { segments, repeatCount, hiddenClipsCount } = buildTiledVideoSegments(
    resolvedClips.map((c) => ({
      id: c.id,
      label: c.label,
      effectiveDur: c.effectiveDur,
      speed: c.speed
    })),
    audioActiveDur
  );

  const selected = resolvedClips[safeSelectedIdx];
  const leftOffsetPct = (audioTrimStart / audioDurationSec) * 100;
  const activeWidthPct = (audioActiveDur / audioDurationSec) * 100;
  const playheadPct = Math.max(0, Math.min(100, (playbackTimeSec / audioDurationSec) * 100));

  const beginHandleDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    idx: number,
    edge: 'left' | 'right'
  ): void => {
    e.stopPropagation();
    if (isExporting) return;
    setSelectedIdx(idx);

    const item = resolvedClips[idx];
    const startX = e.clientX;
    const activeTrackWidth = Math.max(160, activeTrackRef.current?.clientWidth ?? 500);
    const pxPerSec = Math.max(6, activeTrackWidth / audioActiveDur);

    const onMove = (moveEvt: PointerEvent): void => {
      const dx = moveEvt.clientX - startX;
      const deltaSec = dx / pxPerSec;

      if (dragMode === 'speed' && edge === 'right') {
        const sourceSpan = Math.max(0.5, item.trimEnd - item.trimStart);
        const targetEffectiveDur = Math.max(
          sourceSpan / 3.0,
          Math.min(sourceSpan / 0.5, item.effectiveDur + deltaSec)
        );
        const nextSpeed = Number((sourceSpan / targetEffectiveDur).toFixed(2));
        updateClipTiming(idx, { speed: nextSpeed });
      } else if (edge === 'left') {
        const nextStart = Math.max(
          0,
          Math.min(item.trimEnd - 0.5, item.trimStart + deltaSec * item.speed)
        );
        updateClipTiming(idx, { trimStartSec: Number(nextStart.toFixed(2)) });
      } else {
        const nextEnd = Math.min(
          item.maxDur,
          Math.max(item.trimStart + 0.5, item.trimEnd + deltaSec * item.speed)
        );
        updateClipTiming(idx, { trimEndSec: Number(nextEnd.toFixed(2)) });
      }
    };

    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="video-timeline">
      <div className="video-timeline-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="track-label">Video Track</span>
          <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
            {audioActiveDur.toFixed(1)}s matched to audio
            {repeatCount > 0 ? ` · ${repeatCount} repeat${repeatCount === 1 ? '' : 's'}` : ''}
            {hiddenClipsCount > 0
              ? ` · ${hiddenClipsCount} clip${hiddenClipsCount === 1 ? '' : 's'} past audio end`
              : ''}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>Drag edge:</span>
          <button
            type="button"
            className={`chip ${dragMode === 'speed' ? 'chip-active' : ''}`}
            onClick={() => setDragMode('speed')}
          >
            Stretch / Speed
          </button>
          <button
            type="button"
            className={`chip ${dragMode === 'trim' ? 'chip-active' : ''}`}
            onClick={() => setDragMode('trim')}
          >
            Trim
          </button>
        </div>
      </div>

      <div className="video-track-lane">
        <div
          ref={activeTrackRef}
          className="video-track-active-span"
          style={{
            marginLeft: `${leftOffsetPct}%`,
            width: `${activeWidthPct}%`
          }}
        >
          {segments.map((seg) => {
            if (seg.isOverflowSummary) {
              return (
                <div
                  key={seg.key}
                  className="video-clip-block video-clip-repeat video-clip-overflow"
                  style={{ flex: `${seg.durationSec} 0 0%` }}
                  title={`${seg.label} (${seg.startSec.toFixed(1)}s–${seg.endSec.toFixed(1)}s)`}
                >
                  <div className="clip-block-body">
                    <span className="clip-block-title">{seg.label}</span>
                  </div>
                </div>
              );
            }

            const isPrimary = !seg.isRepeat;
            const isSelectedClip = seg.clipIndex === safeSelectedIdx;
            const blockClasses = [
              'video-clip-block',
              seg.isRepeat ? 'video-clip-repeat' : '',
              isPrimary && isSelectedClip ? 'selected' : '',
              seg.isRepeat && isSelectedClip ? 'selected-repeat' : ''
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={seg.key}
                className={blockClasses}
                style={{ flex: `${seg.durationSec} 0 0%` }}
                draggable={isPrimary && !isExporting}
                onClick={() => setSelectedIdx(seg.clipIndex)}
                onDragStart={() => {
                  if (isPrimary) setDraggedIdx(seg.clipIndex);
                }}
                onDragOver={(e) => {
                  if (isPrimary) e.preventDefault();
                }}
                onDrop={() => {
                  if (isPrimary && draggedIdx !== null && draggedIdx !== seg.clipIndex) {
                    reorderClips(draggedIdx, seg.clipIndex);
                    setSelectedIdx(seg.clipIndex);
                  }
                  setDraggedIdx(null);
                }}
                onDragEnd={() => setDraggedIdx(null)}
                title={
                  seg.isRepeat
                    ? `${seg.label} (Repeat #${seg.loopIndex} · ${seg.startSec.toFixed(1)}s–${seg.endSec.toFixed(1)}s) — click to select clip`
                    : `${seg.label} (${seg.startSec.toFixed(1)}s–${seg.endSec.toFixed(1)}s · ${seg.speed.toFixed(1)}x) — drag block to reorder, drag edges to trim/speed`
                }
              >
                {isPrimary && dragMode === 'trim' && (
                  <div
                    className="clip-handle clip-handle-left"
                    onPointerDown={(e) => beginHandleDrag(e, seg.clipIndex, 'left')}
                    title="Drag to trim start"
                  />
                )}
                <div className="clip-block-body">
                  <span className="clip-block-title">
                    {seg.isRepeat ? `↻ ${seg.label}` : seg.label}
                  </span>
                  <span className="clip-block-meta">
                    {seg.durationSec.toFixed(1)}s
                    {seg.isRepeat
                      ? seg.isCropped
                        ? ' · repeat (cut)'
                        : ' · repeat'
                      : ` · ${seg.speed.toFixed(1)}x`}
                  </span>
                </div>
                {isPrimary && (
                  <div
                    className="clip-handle clip-handle-right"
                    onPointerDown={(e) => beginHandleDrag(e, seg.clipIndex, 'right')}
                    title={
                      dragMode === 'speed'
                        ? 'Drag left (faster) or right (slower)'
                        : 'Drag to trim end'
                    }
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="video-playhead" style={{ left: `${playheadPct}%` }} />
      </div>

      {selected && (
        <div className="clip-inspector">
          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
            #{safeSelectedIdx + 1} {selected.label}
          </span>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
            <span>Speed: {selected.speed.toFixed(1)}x</span>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={selected.speed}
              disabled={isExporting}
              onChange={(e) => updateClipTiming(safeSelectedIdx, { speed: Number(e.target.value) })}
            />
          </label>

          {selected.speed !== 1.0 && (
            <button
              type="button"
              className="chip"
              disabled={isExporting}
              onClick={() => updateClipTiming(safeSelectedIdx, { speed: 1.0 })}
            >
              Reset 1x
            </button>
          )}

          <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
            Cut: {selected.trimStart.toFixed(1)}s–{selected.trimEnd.toFixed(1)}s
          </span>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '4px 9px', fontSize: '0.78rem' }}
            disabled={
              isExporting ||
              clips.length >= MAX_MULTI_FLOW_CLIPS ||
              selected.trimEnd - selected.trimStart < 1.0
            }
            onClick={() => splitClipAt(safeSelectedIdx)}
          >
            Split / Cut
          </button>

          {clips.length > 1 && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 9px', fontSize: '0.78rem', color: '#f87171' }}
              disabled={isExporting}
              onClick={() => {
                removeClipAt(safeSelectedIdx);
                setSelectedIdx(Math.max(0, safeSelectedIdx - 1));
              }}
            >
              Delete Clip
            </button>
          )}
        </div>
      )}
    </div>
  );
}
