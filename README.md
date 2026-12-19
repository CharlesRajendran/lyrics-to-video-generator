# Audio-to-Video Creator (Desktop)

Offline-first, zero-server Electron desktop app that turns audio recordings (songs, audiobooks, voice memos in any language) into calm/ASMR YouTube videos.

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

Place six verified `CC0` 1080p 30 fps `yuv420p` H.264 loops (`~8–10 MB` each, `<= 60 MB` total) in `resources/starter-loops/`:

- `calm-asmr.mp4`
- `night-drive.mp4`
- `rain-cozy.mp4`
- `nature-drone.mp4`
- `ocean-ambient.mp4`
- `fireplace-warm.mp4`

## Launching Unsigned Builds (macOS 15 Sequoia & Windows 11)

- **macOS 15 Sequoia:** After dragging the app to Applications and attempting to open it, open **System Settings → Privacy & Security**, scroll to **Security**, and click **Open Anyway**.
- **Windows 11:** On the Windows SmartScreen prompt, click **More info** and then **Run anyway**.

## Design & Review Documentation

- Finalized design specification: [docs/designs/audio_to_video_creator.md](docs/designs/audio_to_video_creator.md)
