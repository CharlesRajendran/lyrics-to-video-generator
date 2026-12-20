# Audio-to-Video Creator (Desktop)

Offline-first, zero-server Electron desktop app that turns audio recordings (songs, audiobooks, voice memos in any language) into calm/ASMR YouTube and Shorts videos.

![Audio-to-Video Creator](docs/assets/app-preview.jpg)

## Development Setup

```bash
npm install
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run dev
```

## LGPL FFmpeg & FFprobe Setup

Place verified LGPL-only `ffmpeg` and `ffprobe` binaries in:

- macOS Apple Silicon: `resources/ffmpeg/mac-arm64/`
- macOS Intel: `resources/ffmpeg/mac-x64/`
- Windows x64: `resources/ffmpeg/win-x64/`
- Linux x64: `resources/ffmpeg/linux-x64/`

Then run:

```bash
npm run fetch:ffmpeg
```

This verifies that `ffmpeg -buildconf` contains zero GPL/non-free flags (`--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `libx264`, `libx265`) and writes `resources/licenses/FFMPEG-LGPL.txt`.

For local development only, you can also set `FFMPEG_PATH` and `FFPROBE_PATH` or have `ffmpeg`/`ffprobe` on your `PATH`.

## Bundled Starter Loops

Ten short 1080p 30 fps `yuv420p` H.264 stock video loops (Pixabay Content License) are bundled in `resources/starter-loops/`:

- `calm-asmr.mp4`, `night-drive.mp4`, `rain-cozy.mp4`, `nature-drone.mp4`, `ocean-ambient.mp4`, `fireplace-warm.mp4`, `drifting-clouds.mp4`, `forest-waterfall.mp4`, `starry-night.mp4`, `cozy-coffee.mp4`

To refresh them locally with your own Pixabay API key:

```bash
PIXABAY_API_KEY=your_key node scripts/fetch-starter-loops.mjs
```

## Launching Unsigned Builds (macOS 15 Sequoia & Windows 11)

- **macOS 15 Sequoia:** After dragging the app to Applications and attempting to open it, open **System Settings → Privacy & Security**, scroll to **Security**, and click **Open Anyway**.
- **Windows 11:** On the Windows SmartScreen prompt, click **More info** and then **Run anyway**.

## Design & Review Documentation

- Finalized design specification: [docs/designs/audio_to_video_creator.md](docs/designs/audio_to_video_creator.md)
