import { dialog, ipcMain, shell, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import { dirname } from 'node:path';
import { z } from 'zod';
import { IPC_CHANNELS } from '../../shared/types/ipc';
import {
  AppSettingsSchema,
  IpcErrorCodeSchema,
  PixabayVideoHitSchema,
  ProjectTimelineIRSchema,
  type IpcErrorCode,
  type IpcResult
} from '../../shared/types/models';
import type { ExportEngine } from '../services/exportEngine';
import type { MediaIngestService } from '../services/mediaIngestService';
import type { PixabayService } from '../services/pixabayService';
import type { SettingsService } from '../services/settingsService';

const FilePathReqSchema = z.object({ filePath: z.string().min(1) });
const EstimateReqSchema = z.object({
  ir: ProjectTimelineIRSchema,
  outputDir: z.string().min(1)
});
const ExportStartReqSchema = z.object({
  ir: ProjectTimelineIRSchema,
  outputPath: z.string().min(1)
});
const ExportCancelReqSchema = z.object({ jobId: z.string().min(1) });
const OpenDialogReqSchema = z.object({ kind: z.enum(['audio', 'visual']) });
const SaveDialogReqSchema = z.object({ defaultFileName: z.string().min(1) });
const PixabaySaveKeySchema = z.object({ apiKey: z.string().min(1) });
const PixabaySearchSchema = z.object({
  query: z.string().max(120),
  page: z.number().int().min(1).optional(),
  perPage: z.number().int().min(3).max(24).optional()
});
const PixabayDownloadSchema = z.object({ hit: PixabayVideoHitSchema });

function toIpcError(err: unknown): IpcResult<never> {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? (err as { code?: unknown }).code
      : undefined;
  const parsedCode = IpcErrorCodeSchema.safeParse(rawCode);
  const code: IpcErrorCode = parsedCode.success ? parsedCode.data : 'FFMPEG_FAILED';
  log.error('[IPC Error]', code, err instanceof Error ? err.message : String(err));
  return {
    ok: false,
    error: {
      code,
      i18nKey: `error.${code}`
    }
  };
}

export interface HandlerDeps {
  getMainWindow: () => BrowserWindow | null;
  ingestService: MediaIngestService;
  pixabayService: PixabayService;
  exportEngine: ExportEngine;
  settingsService: SettingsService;
}

export function registerIpcHandlers(deps: HandlerDeps): void {
  ipcMain.handle(IPC_CHANNELS.MEDIA_LIST_STARTER_LOOPS, async () => {
    try {
      const loops = await deps.ingestService.listStarterLoops();
      return { ok: true, data: loops } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PIXABAY_GET_KEY_STATUS, async () => {
    try {
      return { ok: true, data: deps.pixabayService.getKeyStatus() } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PIXABAY_SAVE_KEY, async (_event, rawReq) => {
    try {
      const { apiKey } = PixabaySaveKeySchema.parse(rawReq);
      return { ok: true, data: deps.pixabayService.saveKey(apiKey) } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PIXABAY_CLEAR_KEY, async () => {
    try {
      return { ok: true, data: deps.pixabayService.clearKey() } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PIXABAY_SEARCH, async (_event, rawReq) => {
    try {
      const { query, page, perPage } = PixabaySearchSchema.parse(rawReq);
      const data = await deps.pixabayService.searchVideos(query, page, perPage);
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.PIXABAY_DOWNLOAD, async (_event, rawReq) => {
    try {
      const { hit } = PixabayDownloadSchema.parse(rawReq);
      const data = await deps.pixabayService.downloadHit(hit);
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_IMPORT_AUDIO, async (_event, rawReq) => {
    try {
      const { filePath } = FilePathReqSchema.parse(rawReq);
      const data = await deps.ingestService.importAudio(filePath);
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_IMPORT_LOCAL_VISUAL, async (_event, rawReq) => {
    try {
      const { filePath } = FilePathReqSchema.parse(rawReq);
      const data = await deps.ingestService.importLocalVisual(filePath);
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_ESTIMATE, async (_event, rawReq) => {
    try {
      const { ir, outputDir } = EstimateReqSchema.parse(rawReq);
      const data = await deps.exportEngine.estimateDiskCheck(ir, outputDir);
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_START, async (_event, rawReq) => {
    try {
      const { ir, outputPath } = ExportStartReqSchema.parse(rawReq);
      log.info('[Export] Starting export', { preset: ir.exportPresetId, mode: ir.visual.mode });
      const data = await deps.exportEngine.runExport(ir, outputPath, (progress) => {
        const win = deps.getMainWindow();
        if (win && !win.isDestroyed()) {
          win.webContents.send(IPC_CHANNELS.EXPORT_PROGRESS, progress);
        }
      });
      log.info('[Export] Completed', { jobId: data.jobId, encoder: data.encoderUsed.encoder });
      return { ok: true, data } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_CANCEL, async (_event, rawReq) => {
    try {
      const { jobId } = ExportCancelReqSchema.parse(rawReq);
      const cancelled = deps.exportEngine.cancel(jobId);
      return { ok: true, data: { cancelled } } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_LOAD, async () => {
    try {
      return { ok: true, data: deps.settingsService.load() } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE, async (_event, rawReq) => {
    try {
      const validated = AppSettingsSchema.parse(rawReq);
      return { ok: true, data: deps.settingsService.save(validated) } as const;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return { ok: false, error: { code: 'INVALID_INPUT', i18nKey: 'error.INVALID_INPUT' } };
      }
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_FILE_DIALOG, async (_event, rawReq) => {
    try {
      const { kind } = OpenDialogReqSchema.parse(rawReq);
      const win = deps.getMainWindow();
      const filters =
        kind === 'audio'
          ? [
              {
                name: 'Audio Files',
                extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'flac', 'mp4', 'mov']
              }
            ]
          : [
              {
                name: 'Video & Image Files',
                extensions: ['mp4', 'mov', 'webm', 'jpg', 'jpeg', 'png', 'webp']
              }
            ];

      const dialogOpts: Electron.OpenDialogOptions = {
        properties: ['openFile'],
        filters
      };
      const result = win
        ? await dialog.showOpenDialog(win, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts);
      return {
        ok: true,
        data: { filePath: result.canceled ? null : (result.filePaths[0] ?? null) }
      } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_SAVE_FILE_DIALOG, async (_event, rawReq) => {
    try {
      const { defaultFileName } = SaveDialogReqSchema.parse(rawReq);
      const win = deps.getMainWindow();
      const saveOpts: Electron.SaveDialogOptions = {
        defaultPath: defaultFileName,
        filters: [{ name: 'MP4 Video', extensions: ['mp4'] }]
      };
      const result = win
        ? await dialog.showSaveDialog(win, saveOpts)
        : await dialog.showSaveDialog(saveOpts);
      return {
        ok: true,
        data: { filePath: result.canceled ? null : (result.filePath ?? null) }
      } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_REVEAL_IN_FOLDER, async (_event, rawReq) => {
    try {
      const { filePath } = FilePathReqSchema.parse(rawReq);
      shell.showItemInFolder(filePath);
      return { ok: true, data: { revealed: true } } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });

  ipcMain.handle(IPC_CHANNELS.SHELL_OPEN_LOGS_FOLDER, async () => {
    try {
      const logFile = log.transports.file.getFile();
      const logDir = dirname(logFile.path);
      await shell.openPath(logDir);
      return { ok: true, data: { opened: true } } as const;
    } catch (err) {
      return toIpcError(err);
    }
  });
}
