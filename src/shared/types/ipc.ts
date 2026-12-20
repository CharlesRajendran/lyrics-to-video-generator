import type {
  AppSettings,
  AudioIngestResult,
  EncoderCapability,
  ExportProgressEvent,
  IpcResult,
  PixabayKeyStatus,
  PixabayVideoHit,
  ProjectTimelineIR,
  VisualAsset
} from './models';

export const IPC_CHANNELS = {
  MEDIA_IMPORT_AUDIO: 'media:importAudio',
  MEDIA_IMPORT_LOCAL_VISUAL: 'media:importLocalVisual',
  MEDIA_LIST_STARTER_LOOPS: 'media:listStarterLoops',
  PIXABAY_GET_KEY_STATUS: 'pixabay:getKeyStatus',
  PIXABAY_SAVE_KEY: 'pixabay:saveKey',
  PIXABAY_CLEAR_KEY: 'pixabay:clearKey',
  PIXABAY_SEARCH: 'pixabay:search',
  PIXABAY_DOWNLOAD: 'pixabay:download',
  EXPORT_ESTIMATE: 'export:estimate',
  EXPORT_START: 'export:start',
  EXPORT_CANCEL: 'export:cancel',
  EXPORT_PROGRESS: 'export:progress',
  SETTINGS_LOAD: 'settings:load',
  SETTINGS_SAVE: 'settings:save',
  SHELL_OPEN_FILE_DIALOG: 'shell:openFileDialog',
  SHELL_SAVE_FILE_DIALOG: 'shell:saveFileDialog',
  SHELL_REVEAL_IN_FOLDER: 'shell:revealInFolder',
  SHELL_OPEN_LOGS_FOLDER: 'shell:openLogsFolder'
} as const;

export interface ExportEstimateData {
  estimatedBytes: number;
  freeScratchBytes: number;
  freeOutputBytes: number;
  hasEnoughSpace: boolean;
}

export interface ExportStartData {
  jobId: string;
  outputPath: string;
  encoderUsed: EncoderCapability;
}

export interface CreatorApi {
  getPathForFile(file: File): string;
  importAudio(req: { filePath: string }): Promise<IpcResult<AudioIngestResult>>;
  importLocalVisual(req: { filePath: string }): Promise<IpcResult<VisualAsset>>;
  listStarterLoops(): Promise<IpcResult<VisualAsset[]>>;
  getPixabayKeyStatus(): Promise<IpcResult<PixabayKeyStatus>>;
  savePixabayKey(req: { apiKey: string }): Promise<IpcResult<PixabayKeyStatus>>;
  clearPixabayKey(): Promise<IpcResult<PixabayKeyStatus>>;
  searchPixabay(req: {
    query: string;
    page?: number;
    perPage?: number;
  }): Promise<IpcResult<{ totalHits: number; hits: PixabayVideoHit[] }>>;
  downloadPixabayVideo(req: { hit: PixabayVideoHit }): Promise<IpcResult<VisualAsset>>;
  estimateExport(req: {
    ir: ProjectTimelineIR;
    outputDir: string;
  }): Promise<IpcResult<ExportEstimateData>>;
  startExport(req: {
    ir: ProjectTimelineIR;
    outputPath: string;
  }): Promise<IpcResult<ExportStartData>>;
  cancelExport(req: { jobId: string }): Promise<IpcResult<{ cancelled: boolean }>>;
  onExportProgress(listener: (event: ExportProgressEvent) => void): () => void;
  loadSettings(): Promise<IpcResult<AppSettings>>;
  saveSettings(req: AppSettings): Promise<IpcResult<AppSettings>>;
  openFileDialog(req: {
    kind: 'audio' | 'visual';
  }): Promise<IpcResult<{ filePath: string | null }>>;
  saveFileDialog(req: {
    defaultFileName: string;
  }): Promise<IpcResult<{ filePath: string | null }>>;
  revealInFolder(req: { filePath: string }): Promise<IpcResult<{ revealed: boolean }>>;
  openLogsFolder(): Promise<IpcResult<{ opened: boolean }>>;
}
