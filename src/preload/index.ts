import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { IPC_CHANNELS, type CreatorApi } from '../shared/types/ipc';
import type { ExportProgressEvent } from '../shared/types/models';

const api: CreatorApi = {
  getPathForFile(file: File): string {
    return webUtils.getPathForFile(file);
  },
  importAudio(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.MEDIA_IMPORT_AUDIO, req);
  },
  importLocalVisual(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.MEDIA_IMPORT_LOCAL_VISUAL, req);
  },
  listStarterLoops() {
    return ipcRenderer.invoke(IPC_CHANNELS.MEDIA_LIST_STARTER_LOOPS);
  },
  getPixabayKeyStatus() {
    return ipcRenderer.invoke(IPC_CHANNELS.PIXABAY_GET_KEY_STATUS);
  },
  savePixabayKey(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.PIXABAY_SAVE_KEY, req);
  },
  clearPixabayKey() {
    return ipcRenderer.invoke(IPC_CHANNELS.PIXABAY_CLEAR_KEY);
  },
  searchPixabay(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.PIXABAY_SEARCH, req);
  },
  downloadPixabayVideo(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.PIXABAY_DOWNLOAD, req);
  },
  estimateExport(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_ESTIMATE, req);
  },
  startExport(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_START, req);
  },
  cancelExport(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_CANCEL, req);
  },
  onExportProgress(listener) {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: ExportProgressEvent): void => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.EXPORT_PROGRESS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.EXPORT_PROGRESS, wrapped);
    };
  },
  loadSettings() {
    return ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_LOAD);
  },
  saveSettings(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE, req);
  },
  openFileDialog(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_FILE_DIALOG, req);
  },
  saveFileDialog(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.SHELL_SAVE_FILE_DIALOG, req);
  },
  revealInFolder(req) {
    return ipcRenderer.invoke(IPC_CHANNELS.SHELL_REVEAL_IN_FOLDER, req);
  },
  openLogsFolder() {
    return ipcRenderer.invoke(IPC_CHANNELS.SHELL_OPEN_LOGS_FOLDER);
  }
};

contextBridge.exposeInMainWorld('creatorApi', Object.freeze(api));
