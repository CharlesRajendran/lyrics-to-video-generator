import { temporal } from 'zundo';
import { create } from 'zustand';
import type {
  AudioIngestResult,
  EncoderCapability,
  ExportPresetId,
  ExportProgressEvent,
  LocaleCode,
  MoodId,
  ProjectTimelineIR,
  VisualAsset
} from '../../shared/types/models';
import {
  MAX_MULTI_FLOW_CLIPS,
  MIN_TRIM_DURATION_SEC,
  MOOD_CONFIGS
} from '../../shared/constants/presets';

interface EditableState {
  ir: ProjectTimelineIR | null;
}

export interface PlaybackController {
  togglePlay: () => void;
  seekTo: (timeSec: number) => void;
}

interface ProjectStoreState extends EditableState {
  locale: LocaleCode;
  starterLoops: VisualAsset[];
  localVisuals: VisualAsset[];
  isLongAudioWarning: boolean;
  isExporting: boolean;
  exportProgress: ExportProgressEvent | null;
  lastExportPath: string | null;
  lastEncoderUsed: EncoderCapability | null;
  errorKey: string | null;
  playbackTimeSec: number;
  isPlaying: boolean;
  playbackController: PlaybackController | null;

  setLocale: (locale: LocaleCode) => void;
  setStarterLoops: (loops: VisualAsset[]) => void;
  addLocalVisual: (asset: VisualAsset) => void;
  removeClipFromSequence: (assetId: string) => void;
  setAudioDraft: (audio: AudioIngestResult, defaultMoodId?: MoodId, defaultPresetId?: ExportPresetId) => void;
  setMood: (moodId: MoodId) => void;
  setVisualMode: (mode: 'single-loop' | 'multi-flow') => void;
  toggleClipSelection: (assetId: string) => void;
  updateClipTiming: (
    clipIndex: number,
    patch: { trimStartSec?: number; trimEndSec?: number; speed?: number }
  ) => void;
  splitClipAt: (clipIndex: number, splitOffsetSec?: number) => void;
  reorderClips: (fromIndex: number, toIndex: number) => void;
  removeClipAt: (clipIndex: number) => void;
  setTrim: (trimStartSec: number, trimEndSec: number) => void;
  setVolumePercent: (volumePercent: number) => void;
  setExportPreset: (presetId: ExportPresetId) => void;
  setExporting: (isExporting: boolean) => void;
  setExportProgress: (progress: ExportProgressEvent | null) => void;
  setExportResult: (outputPath: string | null, encoder: EncoderCapability | null) => void;
  setErrorKey: (key: string | null) => void;
  setPlayback: (timeSec: number, isPlaying: boolean) => void;
  registerPlaybackController: (controller: PlaybackController | null) => void;
  togglePlayback: () => void;
  seekPlayback: (timeSec: number) => void;
}

export const useProjectStore = create<ProjectStoreState>()(
  temporal(
    (set, get) => ({
      ir: null,
      locale: 'en',
      starterLoops: [],
      localVisuals: [],
      isLongAudioWarning: false,
      isExporting: false,
      exportProgress: null,
      lastExportPath: null,
      lastEncoderUsed: null,
      errorKey: null,
      playbackTimeSec: 0,
      isPlaying: false,
      playbackController: null,

      setLocale: (locale) => set({ locale }),
      setStarterLoops: (starterLoops) => set({ starterLoops }),
      addLocalVisual: (asset) =>
        set((state) => {
          const alreadyListed = state.localVisuals.some((v) => v.id === asset.id);
          const nextLocal = alreadyListed ? state.localVisuals : [...state.localVisuals, asset];
          if (!state.ir) return { localVisuals: nextLocal };

          const existingClips = state.ir.visual.clips;
          if (existingClips.some((c) => c.assetId === asset.id)) {
            return { localVisuals: nextLocal };
          }
          if (existingClips.length >= MAX_MULTI_FLOW_CLIPS) {
            return { localVisuals: nextLocal };
          }

          // If adding a 2nd clip, automatically switch to multi-flow so previous clips are kept
          const nextClips = [
            ...existingClips,
            {
              clipId: `clip-${Date.now()}-${existingClips.length}`,
              assetId: asset.id,
              orderIndex: existingClips.length,
              trimStartSec: 0,
              trimEndSec: asset.durationSec,
              speed: 1.0
            }
          ];
          const nextMode = nextClips.length > 1 ? 'multi-flow' : state.ir.visual.mode;
          return {
            localVisuals: nextLocal,
            ir: { ...state.ir, visual: { ...state.ir.visual, mode: nextMode, clips: nextClips } }
          };
        }),

      removeClipFromSequence: (assetId) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const remaining = state.ir.visual.clips
            .filter((c) => c.assetId !== assetId)
            .map((c, idx) => ({ ...c, orderIndex: idx }));
          if (remaining.length === 0) return state;
          return {
            ir: {
              ...state.ir,
              visual: {
                ...state.ir.visual,
                mode: remaining.length === 1 ? 'single-loop' : state.ir.visual.mode,
                clips: remaining
              }
            }
          };
        }),

      setAudioDraft: (audio, defaultMoodId = 'calm-asmr', defaultPresetId = 'youtube-1080p') => {
        const state = get();
        const preferredStarter =
          state.starterLoops.find((l) => l.moods.includes(defaultMoodId)) ??
          state.starterLoops[0] ??
          state.localVisuals[0];
        const initialClips = preferredStarter
          ? [
              {
                clipId: `clip-${Date.now()}-0`,
                assetId: preferredStarter.id,
                orderIndex: 0,
                trimStartSec: 0,
                trimEndSec: preferredStarter.durationSec,
                speed: 1.0
              }
            ]
          : [];

        set({
          isLongAudioWarning: audio.isLongAudioWarning,
          errorKey: null,
          lastExportPath: null,
          lastEncoderUsed: null,
          playbackTimeSec: 0,
          isPlaying: false,
          ir: {
            schemaVersion: 1,
            projectId: `proj-${Date.now()}`,
            audio: {
              sourcePath: audio.sourcePath,
              previewAssetId: audio.previewAssetId,
              codec: audio.codec,
              bitrateKbps: audio.bitrateKbps,
              durationSec: audio.durationSec,
              trimStartSec: 0,
              trimEndSec: audio.durationSec,
              volumePercent: 100,
              peaks: audio.peaks
            },
            visual: {
              mode: 'single-loop',
              moodId: defaultMoodId,
              crossfadeSec: MOOD_CONFIGS[defaultMoodId].defaultCrossfadeSec,
              clips: initialClips
            },
            exportPresetId: defaultPresetId
          }
        });
        useProjectStore.temporal.getState().clear();
      },

      setMood: (moodId) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const matchingStarter = state.starterLoops.find((l) => l.moods.includes(moodId));
          const clips = matchingStarter
            ? [
                {
                  clipId: `clip-${Date.now()}-0`,
                  assetId: matchingStarter.id,
                  orderIndex: 0,
                  trimStartSec: 0,
                  trimEndSec: matchingStarter.durationSec,
                  speed: 1.0
                }
              ]
            : state.ir.visual.clips;
          return {
            ir: {
              ...state.ir,
              visual: {
                ...state.ir.visual,
                moodId,
                crossfadeSec: MOOD_CONFIGS[moodId].defaultCrossfadeSec,
                clips: state.ir.visual.mode === 'single-loop' ? clips : state.ir.visual.clips
              }
            }
          };
        }),

      setVisualMode: (mode) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const clips =
            mode === 'single-loop'
              ? state.ir.visual.clips.slice(0, 1)
              : state.ir.visual.clips.slice(0, MAX_MULTI_FLOW_CLIPS);
          return { ir: { ...state.ir, visual: { ...state.ir.visual, mode, clips } } };
        }),

      toggleClipSelection: (assetId) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const asset =
            state.starterLoops.find((a) => a.id === assetId) ??
            state.localVisuals.find((a) => a.id === assetId);
          const dur = asset?.durationSec ?? 8;
          if (state.ir.visual.mode === 'single-loop') {
            return {
              ir: {
                ...state.ir,
                visual: {
                  ...state.ir.visual,
                  clips: [
                    {
                      clipId: `clip-${Date.now()}-0`,
                      assetId,
                      orderIndex: 0,
                      trimStartSec: 0,
                      trimEndSec: dur,
                      speed: 1.0
                    }
                  ]
                }
              }
            };
          }
          const exists = state.ir.visual.clips.some((c) => c.assetId === assetId);
          let nextClips = exists
            ? state.ir.visual.clips.filter((c) => c.assetId !== assetId)
            : state.ir.visual.clips.length < MAX_MULTI_FLOW_CLIPS
              ? [
                  ...state.ir.visual.clips,
                  {
                    clipId: `clip-${Date.now()}-${state.ir.visual.clips.length}`,
                    assetId,
                    orderIndex: state.ir.visual.clips.length,
                    trimStartSec: 0,
                    trimEndSec: dur,
                    speed: 1.0
                  }
                ]
              : state.ir.visual.clips;
          if (nextClips.length === 0) {
            nextClips = [
              {
                clipId: `clip-${Date.now()}-0`,
                assetId,
                orderIndex: 0,
                trimStartSec: 0,
                trimEndSec: dur,
                speed: 1.0
              }
            ];
          } else {
            nextClips = nextClips.map((c, idx) => ({ ...c, orderIndex: idx }));
          }
          return { ir: { ...state.ir, visual: { ...state.ir.visual, clips: nextClips } } };
        }),

      updateClipTiming: (clipIndex, patch) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const target = state.ir.visual.clips[clipIndex];
          if (!target) return state;
          const asset =
            state.starterLoops.find((a) => a.id === target.assetId) ??
            state.localVisuals.find((a) => a.id === target.assetId);
          const maxDur = asset?.durationSec ?? target.trimEndSec ?? 8;
          const nextStart = Math.max(
            0,
            Math.min(patch.trimStartSec ?? target.trimStartSec ?? 0, maxDur - 0.5)
          );
          const nextEnd = Math.min(
            maxDur,
            Math.max(patch.trimEndSec ?? target.trimEndSec ?? maxDur, nextStart + 0.5)
          );
          const nextSpeed = Number(
            Math.max(0.5, Math.min(3.0, patch.speed ?? target.speed ?? 1.0)).toFixed(2)
          );

          const nextClips = state.ir.visual.clips.map((c, idx) =>
            idx === clipIndex
              ? { ...c, trimStartSec: nextStart, trimEndSec: nextEnd, speed: nextSpeed }
              : c
          );
          return { ir: { ...state.ir, visual: { ...state.ir.visual, clips: nextClips } } };
        }),

      splitClipAt: (clipIndex, splitOffsetSec) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          if (state.ir.visual.clips.length >= MAX_MULTI_FLOW_CLIPS) return state;
          const target = state.ir.visual.clips[clipIndex];
          if (!target) return state;
          const asset =
            state.starterLoops.find((a) => a.id === target.assetId) ??
            state.localVisuals.find((a) => a.id === target.assetId);
          const start = target.trimStartSec ?? 0;
          const end = target.trimEndSec ?? asset?.durationSec ?? 8;
          const span = end - start;
          if (span < 1.0) return state;

          const splitPoint =
            splitOffsetSec !== undefined &&
            splitOffsetSec > start + 0.4 &&
            splitOffsetSec < end - 0.4
              ? splitOffsetSec
              : Number((start + span / 2).toFixed(2));

          const firstHalf = {
            ...target,
            clipId: target.clipId ?? `clip-${Date.now()}-a`,
            trimStartSec: start,
            trimEndSec: splitPoint
          };
          const secondHalf = {
            ...target,
            clipId: `clip-${Date.now()}-b`,
            trimStartSec: splitPoint,
            trimEndSec: end
          };

          const nextClips = [
            ...state.ir.visual.clips.slice(0, clipIndex),
            firstHalf,
            secondHalf,
            ...state.ir.visual.clips.slice(clipIndex + 1)
          ].map((c, idx) => ({ ...c, orderIndex: idx }));

          return {
            ir: {
              ...state.ir,
              visual: { ...state.ir.visual, mode: 'multi-flow', clips: nextClips }
            }
          };
        }),

      reorderClips: (fromIndex, toIndex) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const clips = [...state.ir.visual.clips];
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= clips.length ||
            toIndex >= clips.length ||
            fromIndex === toIndex
          ) {
            return state;
          }
          const [moved] = clips.splice(fromIndex, 1);
          clips.splice(toIndex, 0, moved);
          const reindexed = clips.map((c, idx) => ({ ...c, orderIndex: idx }));
          return { ir: { ...state.ir, visual: { ...state.ir.visual, clips: reindexed } } };
        }),

      removeClipAt: (clipIndex) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          if (state.ir.visual.clips.length <= 1) return state;
          const remaining = state.ir.visual.clips
            .filter((_, idx) => idx !== clipIndex)
            .map((c, idx) => ({ ...c, orderIndex: idx }));
          return {
            ir: {
              ...state.ir,
              visual: {
                ...state.ir.visual,
                mode: remaining.length === 1 ? 'single-loop' : state.ir.visual.mode,
                clips: remaining
              }
            }
          };
        }),

      setTrim: (trimStartSec, trimEndSec) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const clampedStart = Math.max(0, Math.min(trimStartSec, state.ir.audio.durationSec - MIN_TRIM_DURATION_SEC));
          const clampedEnd = Math.min(
            state.ir.audio.durationSec,
            Math.max(trimEndSec, clampedStart + MIN_TRIM_DURATION_SEC)
          );
          return {
            ir: {
              ...state.ir,
              audio: { ...state.ir.audio, trimStartSec: clampedStart, trimEndSec: clampedEnd }
            }
          };
        }),

      setVolumePercent: (volumePercent) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          const clamped = Math.max(0, Math.min(200, Math.round(volumePercent)));
          return { ir: { ...state.ir, audio: { ...state.ir.audio, volumePercent: clamped } } };
        }),

      setExportPreset: (exportPresetId) =>
        set((state) => {
          if (!state.ir || state.isExporting) return state;
          return { ir: { ...state.ir, exportPresetId } };
        }),

      setExporting: (isExporting) => set({ isExporting }),
      setExportProgress: (exportProgress) => set({ exportProgress }),
      setExportResult: (lastExportPath, lastEncoderUsed) =>
        set({ lastExportPath, lastEncoderUsed }),
      setErrorKey: (errorKey) => set({ errorKey }),
      setPlayback: (playbackTimeSec, isPlaying) => set({ playbackTimeSec, isPlaying }),
      registerPlaybackController: (playbackController) => set({ playbackController }),
      togglePlayback: () => {
        const state = get();
        if (state.isExporting) return;
        state.playbackController?.togglePlay();
      },
      seekPlayback: (timeSec) => {
        const state = get();
        if (!state.ir) return;
        const clamped = Math.max(0, Math.min(state.ir.audio.durationSec, timeSec));
        state.playbackController?.seekTo(clamped);
        set({ playbackTimeSec: clamped });
      }
    }),
    {
      partialize: (state) => ({ ir: state.ir }),
      equality: (pastState, currentState) => pastState.ir === currentState.ir,
      limit: 50
    }
  )
);
