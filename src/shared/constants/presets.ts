import type { ExportPresetId, MoodId, ProjectTimelineIR } from '../types/models';

export const MIN_TRIM_DURATION_SEC = 1.0;
export const LONG_AUDIO_WARN_SEC = 900; // 15 minutes
export const MAX_AUDIO_DURATION_SEC = 3600; // 60 minutes
export const MAX_MULTI_FLOW_CLIPS = 12;
export const DISK_HEADROOM_MULTIPLIER = 2.5;
export const CONTAINER_OVERHEAD_MULTIPLIER = 1.03;
export const REENCODE_AUDIO_BITRATE_KBPS = 256;

export interface ExportPresetConfig {
  id: ExportPresetId;
  labelKey: string;
  width: number;
  height: number;
  fps: number;
  videoBitrateKbps: number;
  maxrateKbps: number;
  bufsizeKbps: number;
}

export const EXPORT_PRESETS: Record<ExportPresetId, ExportPresetConfig> = {
  'youtube-720p': {
    id: 'youtube-720p',
    labelKey: 'export.preset.720p',
    width: 1280,
    height: 720,
    fps: 30,
    videoBitrateKbps: 3500,
    maxrateKbps: 4200,
    bufsizeKbps: 7000
  },
  'youtube-1080p': {
    id: 'youtube-1080p',
    labelKey: 'export.preset.1080p',
    width: 1920,
    height: 1080,
    fps: 30,
    videoBitrateKbps: 6000,
    maxrateKbps: 7200,
    bufsizeKbps: 12000
  },
  'youtube-shorts-1080p': {
    id: 'youtube-shorts-1080p',
    labelKey: 'export.preset.shorts1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    videoBitrateKbps: 6000,
    maxrateKbps: 7200,
    bufsizeKbps: 12000
  }
};

export interface MoodConfig {
  id: MoodId;
  labelKey: string;
  starterLoopFile: string;
  defaultCrossfadeSec: number;
  stillMotion: 'zoom-in' | 'slow-pan' | 'subtle-zoom';
}

export const MOOD_CONFIGS: Record<MoodId, MoodConfig> = {
  'calm-asmr': {
    id: 'calm-asmr',
    labelKey: 'mood.calmAsmr',
    starterLoopFile: 'calm-asmr.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'zoom-in'
  },
  'night-drive': {
    id: 'night-drive',
    labelKey: 'mood.nightDrive',
    starterLoopFile: 'night-drive.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'slow-pan'
  },
  'rain-cozy': {
    id: 'rain-cozy',
    labelKey: 'mood.rainCozy',
    starterLoopFile: 'rain-cozy.mp4',
    defaultCrossfadeSec: 2.0,
    stillMotion: 'zoom-in'
  },
  'nature-drone': {
    id: 'nature-drone',
    labelKey: 'mood.natureDrone',
    starterLoopFile: 'nature-drone.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'slow-pan'
  },
  'ocean-ambient': {
    id: 'ocean-ambient',
    labelKey: 'mood.oceanAmbient',
    starterLoopFile: 'ocean-ambient.mp4',
    defaultCrossfadeSec: 2.0,
    stillMotion: 'zoom-in'
  },
  'fireplace-warm': {
    id: 'fireplace-warm',
    labelKey: 'mood.fireplaceWarm',
    starterLoopFile: 'fireplace-warm.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'subtle-zoom'
  },
  'drifting-clouds': {
    id: 'drifting-clouds',
    labelKey: 'mood.driftingClouds',
    starterLoopFile: 'drifting-clouds.mp4',
    defaultCrossfadeSec: 2.0,
    stillMotion: 'slow-pan'
  },
  'forest-waterfall': {
    id: 'forest-waterfall',
    labelKey: 'mood.forestWaterfall',
    starterLoopFile: 'forest-waterfall.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'zoom-in'
  },
  'starry-night': {
    id: 'starry-night',
    labelKey: 'mood.starryNight',
    starterLoopFile: 'starry-night.mp4',
    defaultCrossfadeSec: 2.0,
    stillMotion: 'subtle-zoom'
  },
  'cozy-coffee': {
    id: 'cozy-coffee',
    labelKey: 'mood.cozyCoffee',
    starterLoopFile: 'cozy-coffee.mp4',
    defaultCrossfadeSec: 1.5,
    stillMotion: 'subtle-zoom'
  }
};

// Only native AAC is universally playable in MP4 (QuickTime plays MP3-in-MP4 silently)
const STREAM_COPY_CODECS = new Set(['aac']);

export function canStreamCopyAudio(ir: ProjectTimelineIR): boolean {
  const uneditedTrim =
    ir.audio.trimStartSec <= 0.001 &&
    Math.abs(ir.audio.trimEndSec - ir.audio.durationSec) <= 0.05;
  const unityVolume = Math.abs(ir.audio.volumePercent - 100) <= 0.001;
  const compatibleCodec = STREAM_COPY_CODECS.has(ir.audio.codec.toLowerCase());
  return uneditedTrim && unityVolume && compatibleCodec;
}

export function estimateExportBytes(ir: ProjectTimelineIR): number {
  const preset = EXPORT_PRESETS[ir.exportPresetId];
  const trimmedDurationSec = Math.max(
    MIN_TRIM_DURATION_SEC,
    ir.audio.trimEndSec - ir.audio.trimStartSec
  );
  const effectiveAudioKbps =
    canStreamCopyAudio(ir) && ir.audio.bitrateKbps > 0
      ? ir.audio.bitrateKbps
      : REENCODE_AUDIO_BITRATE_KBPS;

  const totalKbps = preset.videoBitrateKbps + effectiveAudioKbps;
  return Math.round(
    ((totalKbps * 1000) / 8) * trimmedDurationSec * CONTAINER_OVERHEAD_MULTIPLIER
  );
}
