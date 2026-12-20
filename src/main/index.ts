import { app, BrowserWindow, protocol } from 'electron';
import log from 'electron-log/main';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { registerIpcHandlers } from './ipc/registerHandlers';
import { EncoderProbeService } from './services/encoderProbe';
import { ExportEngine } from './services/exportEngine';
import { FfmpegRunner, resolveFfmpegBinaries } from './services/ffmpegRunner';
import { MediaIngestService } from './services/mediaIngestService';
import { APP_MEDIA_SCHEME, MediaProtocolService } from './services/mediaProtocol';
import { PixabayService } from './services/pixabayService';
import { SettingsService } from './services/settingsService';

log.initialize();

// Must run before app.whenReady() so Chromium supports streaming Range requests over app-media://
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_MEDIA_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true
    }
  }
]);

let mainWindow: BrowserWindow | null = null;
let ffmpegRunner: FfmpegRunner | null = null;

function sweepOrphanScratch(scratchRoot: string): void {
  if (!existsSync(scratchRoot)) return;
  for (const entry of readdirSync(scratchRoot)) {
    if (entry.startsWith('job-') || entry === 'preview') {
      try {
        rmSync(join(scratchRoot, entry), { recursive: true, force: true });
      } catch {
        // Ignore locked entries on startup
      }
    }
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 960,
    minHeight: 680,
    title: 'Audio-to-Video Creator',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const resourcesRoot = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources');
    const scratchRoot = join(app.getPath('userData'), 'scratch');
    mkdirSync(scratchRoot, { recursive: true });
    sweepOrphanScratch(scratchRoot);

    const binaries = resolveFfmpegBinaries(resourcesRoot);
    ffmpegRunner = new FfmpegRunner(binaries);
    const mediaProtocol = new MediaProtocolService();
    mediaProtocol.installProtocolHandler();

    const encoderProbe = new EncoderProbeService(ffmpegRunner);
    const ingestService = new MediaIngestService(
      ffmpegRunner,
      mediaProtocol,
      resourcesRoot,
      scratchRoot
    );
    const pixabayService = new PixabayService(
      ffmpegRunner,
      mediaProtocol,
      ingestService,
      scratchRoot
    );
    pixabayService.sweepExpiredCache();
    const exportEngine = new ExportEngine(ffmpegRunner, encoderProbe, ingestService, scratchRoot);
    const settingsService = new SettingsService();

    registerIpcHandlers({
      getMainWindow: () => mainWindow,
      ingestService,
      pixabayService,
      exportEngine,
      settingsService
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    ffmpegRunner?.killAll();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
