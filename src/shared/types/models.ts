import { z } from 'zod';

export const MoodIdSchema = z.enum([
  'calm-asmr',
  'night-drive',
  'rain-cozy',
  'nature-drone',
  'ocean-ambient',
  'fireplace-warm',
  'drifting-clouds',
  'forest-waterfall',
  'starry-night',
  'cozy-coffee'
]);
export type MoodId = z.infer<typeof MoodIdSchema>;

export const LocaleCodeSchema = z.enum(['en', 'ta', 'sv']);
export type LocaleCode = z.infer<typeof LocaleCodeSchema>;

export const ExportPresetIdSchema = z.enum([
  'youtube-720p',
  'youtube-1080p',
  'youtube-shorts-1080p'
]);
export type ExportPresetId = z.infer<typeof ExportPresetIdSchema>;

export const VisualAssetSchema = z.object({
  id: z.string().min(1),
  titleKey: z.string().min(1),
  moods: z.array(MoodIdSchema).min(1),
  mediaType: z.enum(['video', 'image']),
  source: z.enum(['bundled', 'local', 'pixabay']),
  licenseType: z.enum(['CC0', 'UserOwned', 'Pixabay']),
  localPath: z.string().min(1),
  durationSec: z.number().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().positive(),
  isPortrait: z.boolean(),
  isLowRes: z.boolean()
});
export type VisualAsset = z.infer<typeof VisualAssetSchema>;

export const TimelineClipSchema = z.object({
  clipId: z.string().min(1).optional(),
  assetId: z.string().min(1),
  orderIndex: z.number().int().min(0),
  trimStartSec: z.number().min(0).optional(),
  trimEndSec: z.number().positive().optional(),
  speed: z.number().min(0.25).max(4.0).optional()
});
export type TimelineClip = z.infer<typeof TimelineClipSchema>;

export const ProjectTimelineIRSchema = z
  .object({
    schemaVersion: z.literal(1),
    projectId: z.string().min(1),
    audio: z.object({
      sourcePath: z.string().min(1),
      previewAssetId: z.string().min(1),
      codec: z.string().min(1),
      bitrateKbps: z.number().nonnegative(),
      durationSec: z.number().min(1).max(3600),
      trimStartSec: z.number().min(0),
      trimEndSec: z.number().positive(),
      volumePercent: z.number().min(0).max(200),
      peaks: z.array(z.number())
    }),
    visual: z.object({
      mode: z.enum(['single-loop', 'multi-flow']),
      moodId: MoodIdSchema,
      crossfadeSec: z.number().min(0).max(5),
      clips: z.array(TimelineClipSchema).min(1).max(12)
    }),
    exportPresetId: ExportPresetIdSchema
  })
  .refine((ir) => ir.audio.trimEndSec <= ir.audio.durationSec + 0.05, {
    message: 'trimEndSec must not exceed durationSec'
  })
  .refine((ir) => ir.audio.trimEndSec - ir.audio.trimStartSec >= 1.0, {
    message: 'Trimmed audio duration must be at least 1.0 second'
  });
export type ProjectTimelineIR = z.infer<typeof ProjectTimelineIRSchema>;

export const AppSettingsSchema = z.object({
  schemaVersion: z.literal(1),
  locale: LocaleCodeSchema,
  defaultPresetId: ExportPresetIdSchema,
  defaultMoodId: MoodIdSchema
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const AudioIngestResultSchema = z.object({
  sourcePath: z.string().min(1),
  previewAssetId: z.string().min(1),
  codec: z.string().min(1),
  bitrateKbps: z.number().nonnegative(),
  durationSec: z.number().min(1).max(3600),
  peaks: z.array(z.number()),
  isLongAudioWarning: z.boolean()
});
export type AudioIngestResult = z.infer<typeof AudioIngestResultSchema>;

export const EncoderCapabilitySchema = z.object({
  encoder: z.string().min(1),
  isHardware: z.boolean(),
  requiresQuickTimeNotice: z.boolean()
});
export type EncoderCapability = z.infer<typeof EncoderCapabilitySchema>;

export const ExportProgressEventSchema = z.object({
  jobId: z.string().min(1),
  stage: z.enum(['normalize', 'assemble', 'mux', 'fallback']),
  percent: z.number().min(0).max(100),
  outTimeSec: z.number().min(0),
  etaSec: z.number().nullable()
});
export type ExportProgressEvent = z.infer<typeof ExportProgressEventSchema>;

export const PixabayVideoHitSchema = z.object({
  id: z.number().int().positive(),
  tags: z.string(),
  duration: z.number().positive(),
  thumbnailUrl: z.string().url(),
  previewUrl: z.string().url(),
  videoUrl: z.string().url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  user: z.string(),
  pageUrl: z.string().url()
});
export type PixabayVideoHit = z.infer<typeof PixabayVideoHitSchema>;

export const PixabayKeyStatusSchema = z.object({
  configured: z.boolean(),
  encryptionAvailable: z.boolean()
});
export type PixabayKeyStatus = z.infer<typeof PixabayKeyStatusSchema>;

export const IpcErrorCodeSchema = z.enum([
  'INVALID_INPUT',
  'UNSUPPORTED_FORMAT',
  'DURATION_OUT_OF_RANGE',
  'INSUFFICIENT_DISK_SPACE',
  'FFMPEG_FAILED',
  'CANCELLED',
  'FILE_NOT_FOUND',
  'PIXABAY_KEY_MISSING',
  'PIXABAY_AUTH_FAILED',
  'PIXABAY_RATE_LIMITED',
  'NETWORK_ERROR'
]);
export type IpcErrorCode = z.infer<typeof IpcErrorCodeSchema>;

export const IpcErrorSchema = z.object({
  code: IpcErrorCodeSchema,
  i18nKey: z.string().min(1),
  details: z.record(z.union([z.string(), z.number()])).optional()
});
export type IpcError = z.infer<typeof IpcErrorSchema>;

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError };
