export interface TimelineClipInput {
  id: string;
  label: string;
  effectiveDur: number;
  speed: number;
}

export interface TiledVideoSegment {
  key: string;
  clipIndex: number;
  loopIndex: number;
  isRepeat: boolean;
  isCropped: boolean;
  isOverflowSummary: boolean;
  label: string;
  speed: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface TiledVideoTimeline {
  segments: TiledVideoSegment[];
  repeatCount: number;
  hiddenClipsCount: number;
}

export function buildTiledVideoSegments(
  clips: TimelineClipInput[],
  targetDurationSec: number,
  maxTiles = 100
): TiledVideoTimeline {
  if (clips.length === 0 || targetDurationSec <= 0) {
    return { segments: [], repeatCount: 0, hiddenClipsCount: 0 };
  }

  const segments: TiledVideoSegment[] = [];
  const totalCycle = clips.reduce((sum, c) => sum + Math.max(0.1, c.effectiveDur), 0);
  const avgClipDur = Math.max(0.1, totalCycle / clips.length);

  let cursor = 0;
  let loopIndex = 0;
  let repeatCount = 0;
  const shownPrimary = new Set<number>();

  while (cursor < targetDurationSec - 0.01) {
    let overflowed = false;
    for (let clipIndex = 0; clipIndex < clips.length; clipIndex++) {
      if (cursor >= targetDurationSec - 0.01) break;

      if (segments.length >= maxTiles) {
        const remaining = targetDurationSec - cursor;
        const estRemaining = Math.max(1, Math.ceil(remaining / avgClipDur));
        segments.push({
          key: `overflow-${loopIndex}-${clipIndex}`,
          clipIndex: -1,
          loopIndex,
          isRepeat: true,
          isCropped: false,
          isOverflowSummary: true,
          label: `+${estRemaining} repeats`,
          speed: 1,
          startSec: cursor,
          endSec: targetDurationSec,
          durationSec: remaining
        });
        repeatCount += estRemaining;
        cursor = targetDurationSec;
        overflowed = true;
        break;
      }

      const item = clips[clipIndex];
      const dur = Math.max(0.1, item.effectiveDur);
      const endSec = Math.min(targetDurationSec, cursor + dur);
      const segDur = endSec - cursor;
      const isRepeat = loopIndex > 0;
      const isCropped = segDur < dur - 0.05;

      if (!isRepeat) {
        shownPrimary.add(clipIndex);
      } else {
        repeatCount += 1;
      }

      segments.push({
        key: `${item.id}-l${loopIndex}-c${clipIndex}`,
        clipIndex,
        loopIndex,
        isRepeat,
        isCropped,
        isOverflowSummary: false,
        label: item.label,
        speed: item.speed,
        startSec: cursor,
        endSec,
        durationSec: segDur
      });

      cursor = endSec;
    }
    if (overflowed) break;
    loopIndex += 1;
  }

  const hiddenClipsCount = Math.max(0, clips.length - shownPrimary.size);
  return { segments, repeatCount, hiddenClipsCount };
}
