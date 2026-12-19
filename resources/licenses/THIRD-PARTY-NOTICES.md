# Third-Party Licenses & Notices

This application bundles or depends on the following open-source software and media assets:

## FFmpeg & FFprobe (LGPL v2.1+)
- Release builds bundle FFmpeg and FFprobe compiled strictly under LGPL v2.1+ (without `--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `libx264`, or `libx265`).
- Exact build configuration and LGPL source offer are written to `resources/licenses/FFMPEG-LGPL.txt` by `npm run fetch:ffmpeg`.
- Upstream source: https://ffmpeg.org/download.html

## Core Runtime Libraries
- **Electron** — MIT License (https://github.com/electron/electron)
- **React & React DOM** — MIT License (https://github.com/facebook/react)
- **wavesurfer.js** — BSD-3-Clause License (https://github.com/katspaugh/wavesurfer.js)
- **zustand** — MIT License (https://github.com/pmndrs/zustand)
- **zundo** — MIT License (https://github.com/charkour/zundo)
- **zod** — MIT License (https://github.com/colinhacks/zod)
- **electron-log** — MIT License (https://github.com/megahertz/electron-log)
- **electron-store** — MIT License (https://github.com/sindresorhus/electron-store)

## Bundled Ambient Starter Loops
- All six bundled starter loops under `resources/starter-loops/` are licensed under **CC0 1.0 Universal (Public Domain Dedication)**.
