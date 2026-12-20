# Audio-to-Video Creator (Desktop)

*   **Author:** charlesrajendran
*   **Status:** Proposed
*   **Date:** 2026-12-19

--------------------------------------------------------------------------------

## Overview

Audio-to-Video Creator is a zero-server, cross-platform desktop application for non-technical creators unfamiliar with video editing software who want to publish audio recordings (self-sung songs, audiobooks, or voice notes in any language) as calm or ASMR-style videos on YouTube.

Users drop an audio file into the app to generate an initial 16:9 YouTube-ready draft paired with bundled offline `CC0` ambient loops or their own local videos and photos. They can repeat a single clip smoothly or cycle through up to six clips with crossfade transitions, optionally trim the start/end or adjust global volume on a single-track waveform timeline, and export locally on their computer with no API keys or hosted servers.

## The Problem

Creators who only produce audio—such as home singers, spoken-word narrators, and amateur audiobook readers working in English, Tamil, Swedish, or other languages—cannot upload raw audio files directly to YouTube. Today they rely on full non-linear editors (NLEs) such as Premiere Pro, After Effects, CapCut, or QuickTime workarounds to pair audio with background video, loop short clips without jump cuts, mute clip noise, and configure export settings. Those tools have steep learning curves, paid tiers, or complex multi-track interfaces that cause non-technical users to abandon the workflow.

Running a hosted cloud video service or embedding shared stock-video and AI API keys inside a free app introduces ongoing server bills, rate-limit failures, and key-extraction risks. Asking non-technical users to create developer API keys creates an immediate onboarding barrier, while bundling heavy local speech-to-text or video-generation models fails on consumer laptops.

**Proposed Solution:** Ship a local-first Electron desktop application powered by an isolated LGPL-only FFmpeg subprocess. When a user drops an audio file, the app immediately builds a playable calm video draft using six bundled offline `CC0` starter loops (browsable through statically localized mood labels in English, Tamil, and Swedish with no local ML) or user-imported local videos and photos. Users can switch between repeating one clip or cycling through multiple clips with smooth crossfades, optionally trim the start/end or adjust global volume non-destructively on a single-track timeline, and export using two plain-language YouTube presets (720p and 1080p) with predictable file-size estimates.

## Goals

*   **Zero-Config Initial Draft:** Dropping any supported audio file (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, or extracting audio from `.mp4`/`.mov`) produces a playable 16:9 preview matched to the audio duration within `<= 2 seconds` (for a 5-minute track) with no API keys, no account sign-in, and no manual timeline assembly.
*   **Zero Ongoing Developer Cost:** The v1 application runs entirely locally with no hosted backend server, no developer-paid API proxies, and no mandatory third-party API keys.
*   **Copyright-Safe Default Visuals:** All six bundled default visual loops carry verified `CC0` licensing metadata, reducing copyright-claim risk and removing attribution requirements for default visuals.
*   **Audio Fidelity & Non-Destructive Editing:** Source audio files on disk are never modified. Unedited, MP4-compatible audio tracks (`AAC`/`MP3`) pass through untouched via stream copy; edited or incompatible tracks undergo at most one high-quality encode (`256 kbps AAC-LC, 48 kHz`) with peak limiting when gain exceeds 100%.
*   **Simple Single-Track Controls:** Provide an audio waveform, single-element live preview, start/end audio trimming (`>= 1.0s` remaining duration), global volume control (`0%–200%`), undo/redo, single-clip smooth repeat, and multi-clip crossfade ordering (up to 6 unique clips)—with video clip audio muted by default and video length automatically refitted when audio is trimmed.
*   **Predictable YouTube Export & Safety Guardrails:** Offer two plain-language YouTube presets (*Smaller File 720p* and *Standard YouTube 1080p*) using constrained target bitrates so pre-export file-size estimates stay within `+/- 15%` of actual output size, backed by pre-export free disk-space checks (`>= 2.5x` estimated output), non-blocking warnings above 15 minutes (hard cap 60 minutes), non-ASCII filename safety, and a one-click **Open Logs Folder** support action.
*   **Bounded Install Footprint & Native-Language Browsing:** Keep the base desktop installer under `250 MB` (including the 6 bundled offline starter loops `<= 60 MB`) and localize all UI and mood labels via static JSON files (English, Tamil, and Swedish).

## Non-Goals

*   **Mobile Applications:** iOS and Android builds are out of scope for v1.
*   **Hosted Backend & Remote Media Catalogs:** No hosted servers, centralized API proxies, user accounts, cloud storage, paid tiers, or on-demand remote stock-video downloading/LRU caching in v1 (deferred to v2 once an updatable manifest and hosting strategy exist).
*   **BYOK AI & Stock-Video Providers:** Connecting personal Gemini, Claude, OpenAI, Pexels, or Pixabay API keys is deferred to v2.
*   **Local ML Models:** Local text-to-video generation is permanently out of scope for consumer laptops; optional post-install Apache-2.0 local translation or speech-to-text packs are deferred to v2.
*   **4K Upscaling Preset:** `youtube-4k` is excluded from v1 because bundled starter loops are 1080p; 4K export is deferred until native 4K visual sources exist.
*   **Multi-Track NLE & Mid-Clip Audio Surgery:** Multiple video/audio layers, keyframing, color grading, mid-clip audio splitting/deletion, and AI chat-prompted timeline editing are out of scope for v1.
*   **Remotion Rendering:** Browser-frame screenshot rendering via Remotion is excluded due to CPU/RAM overhead and commercial licensing constraints.
*   **Paid Desktop Code Signing in Initial Release:** Initial v1 builds target open-source distribution without paid Apple notarization or Windows signing certificates; the project provides plain-language launch instructions for unsigned builds.

## Open Questions

None open for v1. Prior architectural choices resolved:

*   **Electron preview codec policy:** Use the standard prebuilt Electron binary for direct H.264/AAC preview playback, generating temporary preview proxies only for Chromium-unsupported local formats (such as HEVC `.mov` videos).
*   **Offline-first v1 visuals:** Ship six bundled offline `CC0` starter loops (`<= 60 MB` total) plus local user video/photo import; defer remote catalogs and caching to v2.

## Critical User Journeys (CUJs)

### CUJ 1: First-Time Audio-to-Video Creation (Initial Draft & Export)

*   **Given:** A non-technical creator has installed the desktop app on macOS, Windows, or Linux with zero API keys configured, and has a 5-minute self-sung Tamil song saved from their phone as an `.m4a` file with a Unicode filename.
*   **When:** The user selects Tamil in the language switcher, drops the `.m4a` file onto the workspace, leaves the auto-selected calm loop as-is (or clicks another mood card such as "Night Drive" or "Rain"), previews playback, and clicks **Export** using the default **Standard YouTube (1080p)** preset.
*   **Then:**
    *   The app displays the audio waveform and a live 16:9 preview within `<= 2 seconds` without modifying the original `.m4a` file on disk.
    *   The chosen clip repeats smoothly via a self-crossfaded loop unit for the full 5-minute duration with its original clip audio muted.
    *   Before export starts, the app displays the estimated file size (in decimal MB) and verifies at least `2.5x` free disk space.
    *   Export completes with a cancellable progress bar, stream-copies the unedited AAC audio untouched, writes a YouTube-ready `.mp4` playable in QuickTime and Windows media players, and shows a **Reveal in Finder / Explorer** button.

### CUJ 2: Multi-Clip Visual Assembly & Local Media Import

*   **Given:** A creator has imported a 5-minute spoken audiobook recording (`.wav`) and wants visual variety instead of a single repeating clip.
*   **When:** The user selects 2 bundled `CC0` starter loops plus 1 personal landscape photo or video from their computer (up to 6 unique clips), switches assembly mode to **Flow through multiple scenes**, and clicks **Export**.
*   **Then:**
    *   Any non-compliant local video is normalized to 16:9 constant frame rate (CFR, 30 fps) and any still image receives its mood's pan/zoom motion preset (`1.0x -> 1.06x` zoom or slow pan), while compliant 1080p starter loops skip redundant Stage 1 re-encoding.
    *   The clips are compiled into a single cyclic crossfaded loop unit (including a smooth wrap from the last clip back to the first) tiled to cover the exact audio duration (`+/- 100 ms`), and the `.wav` audio is automatically encoded once to `256 kbps AAC-LC (48 kHz)`.

### CUJ 3: Non-Destructive Start/End Trim & Global Volume Adjustment

*   **Given:** A creator imports an `.mp3` voice recording that has 8 seconds of dead air at the beginning and quiet audio levels.
*   **When:** The user drags the start-trim handle on the single-track waveform timeline to remove the first 8 seconds, increases the global volume slider to `135%`, tests undo/redo, previews the louder result, and clicks **Export**.
*   **Then:**
    *   The original `.mp3` file on disk remains byte-for-byte unchanged.
    *   Live preview accurately plays at `135%` gain via Web Audio gain routing with dynamic limiting, and the video track automatically refits to the trimmed audio length.
    *   Export bypasses stream copy and performs a single-pass `256 kbps AAC-LC` audio encode from the original file with trim, gain, and peak limiting applied.

### CUJ 4A: Offline Operation & Long-Audio Guardrails

*   **Given:** A creator has no internet connection and imports a 30-minute audiobook file.
*   **When:** The user selects a bundled mood loop and opens the Export drawer.
*   **Then:**
    *   All six bundled starter loops and local file import work without internet access.
    *   Because duration exceeds 15 minutes (and stays within the 60-minute v1 cap), a non-blocking notice displays estimated export size and required free scratch disk space (`>= 2.5x` estimated output) before export starts.

### CUJ 4B: Encoder Fallback, Cancellation & Diagnostics

*   **Given:** A creator starts an export on a machine where the hardware encoder fails mid-job, or clicks **Cancel** mid-export.
*   **When:** The hardware encoder exits non-zero or stalls, or the user cancels.
*   **Then:**
    *   On hardware-encoder failure or stall, the app preserves any completed Stage 1 normalized clips, automatically retries Stage 2 with the LGPL software fallback encoder, and logs the fallback.
    *   On user cancel or unrecoverable failure, all FFmpeg child processes terminate and temporary scratch files are removed, and the user can click **Open Logs Folder** to share diagnostic logs.

## Technical Plan (Architecture)

### High-Level Architecture

The application runs as a standard **Electron** desktop app (TypeScript + React) split into a sandboxed Renderer UI process and a Node.js Main process that owns filesystem I/O, settings persistence (`electron-store`), logging (`electron-log`), and all **LGPL-only FFmpeg / FFprobe** child processes.

```text
+-------------------------------------------------------------------------+
|                    Electron Renderer Process (Sandboxed)                |
|  [Audio Dropzone] -> [Localized Mood & Local Media Picker (i18n JSON)]  |
|  [Single-Element 16:9 Video/Image Preview (VideoPreview)]               |
|  [Single-Track Timeline (wavesurfer.js + Web Audio Gain + Trim + zundo)]|
|  [Export Drawer (720p / 1080p Presets, MB Estimate, Progress, Logs)]    |
+------------------------------------+------------------------------------+
                                     | Typed Preload IPC Bridge (contextBridge)
+------------------------------------v------------------------------------+
|                     Electron Main Process (Node.js)                     |
|                                                                         |
|  +-----------------------+    +--------------------------------------+  |
|  | MediaIngestService    |    | MediaProtocolService                 |  |
|  | - ffprobe allowlist   |    | - Privileged app-media:// scheme     |  |
|  | - FFmpeg peak array   |    | - Opaque assetId -> filePath map     |  |
|  | - Preview proxy for   |    | - Range header forwarding (net.fetch)|  |
|  |   HEVC/unsupported    |    +--------------------------------------+  |
|  +-----------+-----------+                                              |
|              v                                                          |
|  +-----------------------+    +--------------------------------------+  |
|  | ExportEngine          |    | Settings & Logs                      |  |
|  | - Per-preset HW probe |    | - electron-store (settings.json)     |  |
|  | - Stage 1 fast-path   |    | - electron-log (rotating file logs)  |  |
|  | - Stage 2 cyclic loop |    | - Startup orphan scratch sweeper     |  |
|  |   + exact tail concat |    +--------------------------------------+  |
|  | - Audio copy/AAC path |                                              |
|  +-----------+-----------+                                              |
+--------------|----------------------------------------------------------+
               v
     [LGPL-only FFmpeg / FFprobe Sidecar Binaries (Isolated Subprocess)]
```

### Process Boundaries & Security Isolation

*   **Renderer Sandbox:** The `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Drag-and-drop resolves local file paths via Electron's `webUtils.getPathForFile(file)` exposed in Preload (since `File.path` was removed in Electron v32+).
*   **Opaque Local Media Protocol (`app-media://`):** The Main process registers `app-media://` as a privileged streaming scheme (`standard`, `secure`, `supportFetchAPI`, `stream`) and resolves requests strictly by opaque ID (`app-media://asset/<assetId>`) against an in-memory map maintained by Main (preventing path traversal, Windows drive-letter URL bugs, and leaking local paths to the Renderer). Allowed requests forward `Range` headers to `net.fetch(pathToFileURL(filePath))` so Chromium handles byte-range scrubbing natively across OSes.
*   **Untrusted Media Hardening:** Every imported audio, video, or image file is validated by `ffprobe` against an explicit container/demuxer/stream allowlist (blocking playlist and reference demuxers such as `hls`, `concat`, `rtp`, and `sdp`) under per-job timeouts, and every FFmpeg invocation restricts protocols to local files and pipes.

### Core Data Contracts

#### 1. `VisualAsset` (Bundled Starter Loops & Local Media)

```typescript
interface VisualAsset {
  id: string;
  titleKey: string;              // Static i18n key for bundled loops, or filename for local
  moods: MoodId[];               // Applicable moods
  mediaType: 'video' | 'image';
  source: 'bundled' | 'local';
  licenseType: 'CC0' | 'UserOwned';
  localPath: string;             // Main-process resolved path (never exposed directly in app-media URL)
  durationSec: number;           // Video length, or 8s default hold for still images
  width: number;
  height: number;
  fps: number;
  isPortrait: boolean;           // Triggers UI crop advisory badge if height > width
  isLowRes: boolean;             // Triggers UI advisory badge if min(width, height) < 720
}
```

#### 2. `ProjectTimelineIR` (Canonical Non-Destructive Edit List)

```typescript
interface ProjectTimelineIR {
  schemaVersion: 1;
  projectId: string;
  audio: {
    sourcePath: string;          // Original read-only file path
    previewAssetId: string;      // Opaque app-media:// ID for playback
    codec: string;               // Probed via ffprobe (e.g., 'aac', 'mp3', 'pcm_s16le')
    bitrateKbps: number;         // Probed bitrate for size estimation
    durationSec: number;         // 1.0 <= durationSec <= 3600.0
    trimStartSec: number;        // 0 <= trimStartSec; trimEndSec - trimStartSec >= 1.0
    trimEndSec: number;          // trimEndSec <= durationSec
    volumePercent: number;       // 0 to 200 (100 = unity gain)
    peaks: number[];             // Normalized peak array computed off UI thread
  };
  visual: {
    mode: 'single-loop' | 'multi-flow';
    moodId: MoodId;
    crossfadeSec: number;        // Derived from mood (default 1.5s)
    clips: Array<{
      assetId: string;           // Up to 6 unique clips in multi-flow
      orderIndex: number;
    }>;
  };
  exportPresetId: 'youtube-720p' | 'youtube-1080p';
}
```

#### 3. Mood Taxonomy & Static Localization

All UI strings, error messages, and six curated mood categories live in static JSON locale files (`en.json`, `ta.json`, `sv.json`, `~100 KB` total):

| `MoodId` | Default Crossfade | Default Still Pan/Zoom | Target Visual Themes |
| --- | --- | --- | --- |
| `calm-asmr` | `1.5s` | Slow zoom-in (`1.0x -> 1.06x`) | Soft ambient textures, slow nature |
| `night-drive` | `1.5s` | Slow pan | Highway lights, rainy windshield, dusk roads |
| `rain-cozy` | `2.0s` | Slow zoom-in | Window rain, misty trees, warm indoor light |
| `nature-drone` | `1.5s` | Slow pan | Aerial forests, mountains, lakes, clouds |
| `ocean-ambient` | `2.0s` | Slow zoom-in | Rolling waves, shoreline, calm horizons |
| `fireplace-warm` | `1.5s` | Subtle zoom | Hearth flames, candlelight, cozy ambience |

### Media Ingest, Preview & Timeline Pipeline

1.  **Audio & Local Visual Import:**
    *   Accepts `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus `.mp4`/`.mov` for audio extraction (enforcing `1s <= duration <= 60 min`).
    *   Streams mono PCM in the Main process to compute a compact waveform peak array (`< 50 KB`) for `wavesurfer.js` without calling `AudioContext.decodeAudioData()`.
    *   Accepts local `.mp4`, `.mov`, `.webm`, `.jpg`, `.jpeg`, `.png`, and `.webp` visual files. If an imported local video uses a codec unsupported by Chromium preview (such as iPhone HEVC/H.265 `.mov` on Windows/Linux), Main generates a lightweight H.264/VP8 preview proxy in scratch storage while exporting from the untouched source file.
2.  **Single-Element Preview & Web Audio Gain:**
    *   On audio import, the app auto-selects the bundled starter loop for the active mood (`calm-asmr` default) and opens a live 16:9 preview within `<= 2 seconds`.
    *   Preview uses a single muted `<video>` (or `<img>`) element synced to the `wavesurfer.js` playback clock, switching cleanly at clip boundaries while FFmpeg renders smooth crossfades and still-image motion on export.
    *   To support `0%–200%` volume preview (HTML5 `<audio>.volume` clamps at `1.0`), `TimelineBar` routes the `<audio>` element through a Web Audio `MediaElementAudioSourceNode` -> `GainNode` -> `DynamicsCompressorNode` chain.
    *   Timeline edits (trim handles, volume, visual selection, mode toggle) are managed in Zustand with `zundo` undo/redo middleware and locked while an export is active.

### Two-Stage FFmpeg Export Architecture

`ExportEngine` invokes the bundled **LGPL-only FFmpeg** binary via a thin native `child_process.spawn` wrapper. Exact CLI flags, filtergraphs, and encoder tables are specified in the Detailed Implementation Plan.

#### Encoder Selection & Software Fallback
*   **Primary (OS Hardware H.264 — MP4):** Lazily probed per target preset resolution before Stage 1 (`h264_videotoolbox` on macOS; `h264_mf`/`h264_nvenc`/`h264_qsv`/`h264_amf` on Windows; `h264_vaapi`/`h264_nvenc` on Linux).
*   **Software Fallback 1 (Universal H.264 — MP4):** Runtime-fetched Cisco `libopenh264` binary (BSD/LGPL, patent-covered by Cisco, playable in macOS QuickTime and default Windows players).
*   **Offline Software Last Resort:** LGPL `libvpx-vp9` fast realtime profile in `.mp4`, displaying a non-blocking notice that QuickTime playback and file-size estimates may vary.

#### Export Presets & File-Size Estimation
Both v1 presets use constrained target bitrates at 30 fps CFR (`yuv420p`, `faststart`):

| Preset ID | UI Label | Resolution & FPS | Video Target (`-b:v` / `-maxrate` / `-bufsize`) | Est. Size (5 min, 256 kbps audio, decimal MB) |
| --- | --- | --- | --- | --- |
| `youtube-720p` | Smaller File / Fast Upload (720p) | `1280x720`, 30 fps | `3500k` / `4200k` / `7000k` | `~145 MB` |
| `youtube-1080p` | Standard YouTube (1080p) | `1920x1080`, 30 fps | `6000k` / `7200k` / `12000k` | `~242 MB` |

Formula:
`estimatedBytes = ((videoBitrateKbps + effectiveAudioBitrateKbps) * 1000 / 8) * trimmedDurationSec * 1.03`
(where `effectiveAudioBitrateKbps` is the probed source bitrate when audio stream-copy applies, or `256` when AAC re-encoding applies).

#### Stage 1 & Stage 2 Assembly Strategy
*   **Stage 1 (Compliance Fast-Path & Sequential Normalization):** Compliant 1080p/30fps `yuv420p` starter loops skip Stage 1 re-encoding. For `single-loop`, Stage 1 normalization fuses into Stage 2 in a single pass. For `multi-flow` with non-compliant local videos or still images, each unique asset is normalized sequentially into a high-bitrate intra-frame intermediate (avoiding double lossy degradation and multi-4K OOM).
*   **Stage 2 (Cyclic Loop Unit + Exact Remainder Tail):**
    *   Both `single-loop` (`K = 1`) and `multi-flow` (`2 <= K <= 6` unique clips) synthesize a single periodic **cyclic loop unit** (crossfading `C_1 -> ... -> C_K` and wrapping `C_K`'s tail onto `C_1`'s head once) encoded with closed-GOP, zero-B-frame settings into a transport-friendly intermediate.
    *   To guarantee `+/- 100 ms` duration parity regardless of keyframe interval, `ExportEngine` tiles full loop units via `concat` stream copy and appends one exact-length rendered tail segment covering `T % loopUnitDuration` (eliminating mid-GOP keyframe overshoot and batch-boundary jump cuts).
*   **Audio Export Branching:** When zero edits exist and the source codec is MP4-compatible (`aac` or `mp3`), export uses stream copy (with ADTS-to-ASC bitstream filtering for raw `.aac` and explicit stream mapping stripping embedded cover art). Otherwise, export decodes the untouched original once, applies trim, gain, and peak limiting (when volume > 100%), and encodes `256 kbps AAC-LC (48 kHz)`.
*   **Pre-Flight, Stall Watchdog & Cancellation:** Verifies free disk space `>= 2.5 * estimatedBytes` on scratch and destination volumes before starting, monitors FFmpeg progress output with a 30-second stall watchdog (killing hung GPU drivers and retrying Stage 2 with software fallback while preserving Stage 1 outputs), and supports graceful cancellation across macOS, Linux, and Windows.

## Alternatives Considered

### Alternative A: Hosted Backend Server with Centralized Stock & AI API Keys

*   **Pros:** Removes local compute and storage constraints, supports mobile devices, hides developer API keys from users, and enables server-side video rendering.
*   **Cons:** Requires recurring cloud compute, storage, bandwidth, and third-party API billing, plus user accounts, abuse protection, and privacy compliance for uploaded personal audio.
*   **Reason for Rejection:** Incompatible with the v1 zero-server, zero-ongoing-developer-cost requirement.

### Alternative B: Mobile Application (iOS / Android) in v1

*   **Pros:** Directly matches where many social-media creators record voice memos and songs.
*   **Cons:** Mobile OS sandboxes restrict long-running local FFmpeg background encoding, enforce strict RAM/thermal caps on 5-minute 1080p renders, and exclude Electron/Node desktop tooling without a backend server.
*   **Reason for Rejection:** Desktop-first execution avoids mobile runtime and memory limits under the zero-server requirement.

### Alternative C: Full Multi-Track NLE & AI Chat Sidebar in v1

*   **Pros:** Matches professional editing tools (multiple video/audio layers, mid-clip surgery, prompt-driven timeline editing) for experienced creators.
*   **Cons:** Overwhelms non-technical users, multiplies timeline sync and preview/export edge cases, and delays shipping the core audio-to-video workflow.
*   **Reason for Rejection:** Scoped out of v1 in favor of a single-track timeline (start/end trim and global volume); mid-clip deletion and chat-prompted editing are deferred to later versions.

### Alternative D: Offline Open-Source Text-to-Video Generation Models

*   **Pros:** Generates custom visuals without API keys or external stock-video hosts.
*   **Cons:** Current open-source models (such as Wan, LTX-Video, and CogVideoX) require 10–30+ GB of weights and 8–24+ GB of dedicated GPU VRAM to generate a few seconds of video slowly, exceeding consumer laptop hardware.
*   **Reason for Rejection:** Rejected on technical grounds: infeasible on consumer CPU-only laptops.

### Alternative E: Remotion for Desktop Video Rendering

*   **Pros:** Renders React/CSS scenes directly with browser-based preview parity.
*   **Cons:** Captures 9,000+ frames for a 5-minute 1080p video via headless Chromium screenshots (high CPU/RAM usage and long render times), still requires FFmpeg underneath, bloats the desktop bundle, and carries commercial per-render licensing fees for teams of 4 or more people.
*   **Reason for Rejection:** Rejected on technical and licensing grounds: native LGPL FFmpeg handles cropping, looping, crossfades, and pan/zoom stills faster with lower memory usage and no commercial render fees.

### Alternative F: Tauri Desktop Shell (instead of Electron)

*   **Pros:** Smaller base application binary and lower idle memory than Electron.
*   **Cons:** Relies on OS-provided WebViews (`WKWebView`, `WebView2`, `WebKitGTK`) that have fragmented H.264/AAC/WebM codec support (especially Linux `WebKitGTK`) and macOS `WKWebView` byte-range seeking issues over custom protocols, plus adds a second language stack (Rust + TypeScript).
*   **Reason for Rejection:** Rejected on technical grounds: Electron provides a single TypeScript stack and uniform Chromium preview decoding across macOS, Windows, and Linux within the `< 250 MB` base installer budget.

### Alternative G: Non-Proprietary Electron `libffmpeg` with WebM Preview Proxies

*   **Pros:** Removes proprietary H.264/AAC decoding from the bundled Chromium binary.
*   **Cons:** Forces FFmpeg to transcode standard H.264 starter loops and `.m4a` audio into temporary WebM/Opus preview proxies on import, adding wait time on CPU-only laptops and extra scratch storage.
*   **Reason for Rejection:** Standard prebuilt Electron binaries provide immediate H.264/AAC preview playback; codec patent review is deferred until commercial scale.

### Alternative H: Local Speech-to-Text (`whisper.cpp`) and `NLLB-200` Translation as Mandatory v1 Defaults

*   **Pros:** Attempts automatic lyric/speech understanding and arbitrary free-text translation offline without user API keys.
*   **Cons:** On the baseline 4-core CPU / 8 GB RAM laptop, small Whisper models struggle with self-sung vocals and lower-resource languages such as Tamil, while larger models require 1.5–3+ GB of disk and 2–4 GB of RAM and run slower than real time. `NLLB-200` model weights are licensed `CC-BY-NC 4.0` (non-commercial), and literal lyric transcripts map poorly to calm/ASMR scenes.
*   **Reason for Rejection:** Rejected on technical, UX, and licensing grounds: replaced in v1 with statically localized mood/scene JSON files (`~100 KB`); optional Apache-2.0 local ML packs are deferred to v2.

### Alternative I: Live Uncurated Search or Static Build-Time Remote CC0 Catalog in v1

*   **Pros:** Offers more clips than bundled starter loops without paying for a hosted search API.
*   **Cons:** Uncurated Internet Archive / Wikimedia Commons search returns noisy metadata, broken codecs (`.ogv`), and mixed licenses (`CC-BY-NC`, `CC-BY-SA`, unverified uploads) risking YouTube Content ID claims. A static build-time remote catalog with pinned URLs/hashes breaks on upstream link rot without a remote manifest updater and adds HTTPS download/cache/eviction complexity to v1.
*   **Reason for Rejection:** Rejected for v1 on reliability, legal, and scope grounds: v1 ships 6 bundled offline `CC0` starter loops plus local file import, deferring remote catalogs to v2 with an updatable manifest and hosting plan.

### Alternative J: Bundling `ffmpeg-static` (GPLv3) and `fluent-ffmpeg` (npm)

*   **Pros:** Fast initial npm setup with `libx264` software encoding included out of the box.
*   **Cons:** `ffmpeg-static` bundles GPLv3 binaries compiled with `libx264`/`libx265`, creating GPL license obligations for the entire application, and `fluent-ffmpeg` was officially archived/deprecated in May 2025.
*   **Reason for Rejection:** Rejected on licensing and maintenance grounds: replaced with verified LGPL-only FFmpeg binaries invoked via a thin native `child_process.spawn` wrapper.

### Alternative K: Zero-Backend Static Web App (WebCodecs)

*   **Pros:** Zero installer friction and avoids macOS Gatekeeper ($99/yr notarization) and Windows SmartScreen signing costs.
*   **Cons:** Browser memory limits, inconsistent cross-browser WebCodecs H.264/AAC encoding support, and no native FFmpeg coverage for consumer formats (`.flac`, `.ogg`, `.wav` edge cases).
*   **Reason for Rejection:** Rejected for v1 in favor of Electron + native LGPL FFmpeg for predictable 5-minute 1080p rendering and broad audio format support.

## Risks & Mitigations

| Risk / Limit | Impact | Mitigation |
| --- | --- | --- |
| **Unsigned Desktop Installers (macOS 15 Sequoia / Windows SmartScreen)** | macOS Sequoia removed right-click -> Open for unsigned apps, and Windows SmartScreen warns users—blocking non-technical creators. | Document step-by-step macOS Privacy & Security and Windows SmartScreen instructions in `README.md`; treat OSS signing (e.g., SignPath Foundation for Windows, Apple Developer notarization for macOS) as a gate before broad public release. |
| **Hardware Encoder Driver Bugs or Mid-Export Hangs** | Integrated GPUs (Windows `h264_mf`, Linux `h264_vaapi`) can pass minimal probes and fail or hang during real renders. | Probe lazily per preset resolution, preserve completed Stage 1 outputs on Stage 2 failure, monitor progress with a 30-second stall watchdog, and retry automatically with Cisco `libopenh264` (or offline `libvpx-vp9`). |
| **Long-Audio Disk Exhaustion (15–60 min Audiobooks)** | A 60-minute 1080p export produces `~2.9 GB` output and needs `~7.25 GB` free space. | Enforce a 60-minute v1 hard cap, warn above 15 minutes, verify `>= 2.5 * estimatedBytes` free space on both scratch and destination volumes via `fs.promises.statfs()` before starting, and sweep orphan scratch directories on startup. |
| **YouTube Content ID False Claims & User Audio Rights** | Even `CC0` footage can occasionally receive false Content ID claims, and creators may upload copyrighted music/audiobooks. | Restrict bundled defaults strictly to verified `CC0` clips to minimize claim risk, and display a plain-language reminder in the Export drawer that creators remain responsible for rights to their uploaded audio. |
| **Portrait Local Media Cropping & Linux Non-Latin Fonts** | Center-cropping 9:16 phone videos to 16:9 can cut off subjects; minimal Linux installs may lack Tamil fonts. | Display a non-blocking portrait crop warning badge on portrait imports, and bundle `Noto Sans Tamil` in the Renderer assets so Tamil UI labels render reliably on all OSes. |

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Security & Privacy

*   **Local-Only Processing:** User audio and visual files never leave the local machine in v1 (except optional one-time download of Cisco's official `libopenh264` binary only if hardware H.264 encoding is unavailable). No telemetry or analytics servers exist.
*   **Media & Protocol Hardening:** Every imported file passes `ffprobe` demuxer/codec/stream allowlist checks (`<= 8` streams, `30s` probe timeout) and FFmpeg `-protocol_whitelist file,pipe`. Local media preview uses opaque `app-media://asset/<assetId>` tokens mapped in Main.

### Performance, Memory & Storage Budget

*   **Baseline Hardware Target:** Consumer laptop with 4-core CPU, 8 GB RAM, integrated graphics (or CPU-only fallback), macOS 13+, Windows 10/11 (x64), or Ubuntu 22.04+ (x64).
*   **Latency Targets:**
    *   Cold app startup: `<= 4 seconds`.
    *   Audio import + waveform peak extraction (5-minute file): `<= 2 seconds`.
    *   5-minute 1080p export: `<= 1.0x` real-time with hardware encoding; single-clip repeat tiling `<= 45 seconds` after loop-unit synthesis; `libopenh264` software fallback `<= 2.5x` real-time.
*   **Static App Install Footprint vs. Transient Render Scratch:**

| Component | Maximum Budget | Notes |
| --- | --- | --- |
| Base Electron app + LGPL FFmpeg/FFprobe | `<= 180 MB` | Core runtime and media sidecars |
| Bundled offline `CC0` starter loops (6 moods) | `<= 60 MB` | 6 short 8–10s 1080p loops (`~8–10 MB` each) |
| Static i18n JSON (`en`, `ta`, `sv`) + Tamil webfont | `< 2 MB` | Baked into app package |
| **Total Base Installer Footprint** | **`< 250 MB`** | Enforced by `scripts/check-installer-size.mjs` |
| Transient Render Scratch (User-Dependent) | `>= 2.5 * estimatedBytes` | Checked per export via `fs.promises.statfs()`; swept on finish/cancel/startup |

### Licensing & Distribution

*   **FFmpeg Compliance:** Bundle verified LGPL-only FFmpeg/FFprobe binaries (compiled without `--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `libx264`, or `libx265`) with bundled LGPL license text, build configuration flags, and source-offer notice.
*   **Dependencies:** Reuse `wavesurfer.js` (BSD-3-Clause), `electron-log` (MIT), `electron-store` (MIT), `zundo` (MIT), and standard Electron prebuilt binaries (noting commercial-scale H.264/AAC patent review before large commercial distribution).

### Observability, Persistence & Rollback

*   **Settings & Logs:** Persist user locale and last preset via `electron-store` (`settings.json`). Write rotating file logs via `electron-log` with a one-click **Open Logs Folder** button in the UI/Help menu.
*   **Release Rollback:** Publish versioned standalone installers on GitHub Releases without forced auto-updates so users can downgrade to a prior release if a regression occurs.

## Future Improvements

*   **Curated Remote CC0 Catalog & LRU Cache (v2):** Add an updatable, hosted CC0 visual catalog with pinned mirror URLs, SHA-256 verification, and a pinned LRU cache once a zero-cost hosting and manifest-update pipeline is established.
*   **Optional BYOK Connections (v2):** Add provider adapters for Pexels, Pixabay, Gemini, OpenAI, and Claude behind an optional "Connections / Extras" panel:
    *   Store keys in Electron `safeStorage` (OS keychain) and proxy all HTTP requests through Main.
    *   Downsample audio to mono 16 kHz (`<= 15 MB`) before AI upload, cache AI responses by audio SHA-256, require per-upload consent, and export Pexels/CC-BY YouTube attribution credits.
*   **Optional Downloadable Local ML Packs (v2):** Support post-install downloads of Apache-2.0/MIT multilingual search-translation models (`MADLAD-400`, `OPUS-MT`, or quantized `llama.cpp` models) or `silero-vad`-gated `whisper.cpp` packs for spoken audiobooks.
*   **4K Preset, Mid-Clip Audio Deletion & Session Restore (v2):** Add `youtube-4k` once native 4K visual sources exist, add time-range audio deletion (ripple vs. silence gap) with 10–20 ms splice crossfades, and add saved project files / `session.json` auto-restore.
*   **Procedural Ambient Visuals & AI Timeline Chat (v2+):** Add lightweight WebGL ambient background generators and prompt-driven timeline editing once v1 is validated.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

All v1 implementation work targets the project root using **Node.js 22 LTS**, **TypeScript 5.x (`strict: true`)**, **Electron 35+ (standard prebuilt binary)**, **React 19**, **Vite (`electron-vite`)**, **`electron-builder`**, **`wavesurfer.js` (BSD-3-Clause)**, **Zustand + `zundo`**, **Zod**, **`electron-log`**, **`electron-store`**, **Vitest**, and **Playwright**.

### Milestone Build Order & Verification Gates (v1)

*   **M1 (Vertical Slice — Files 1–7, 9–14, 16–20, 22–26, 28, 32–33):** Project scaffolding, LGPL FFmpeg fetcher/verifier, shared contracts & IPC types, `mediaProtocol`, `ffmpegRunner`, `encoderProbe`, `mediaIngestService`, `single-loop` `exportEngine`, minimal React dropzone + `VideoPreview` + `ExportDrawer`. Phased IPC registration in `registerHandlers.ts` registers M1 channels first.
    *   *Gate:* `npm run fetch:ffmpeg && npm run typecheck && npm run build && npm run test`
*   **M2 (Timeline & Multi-Clip Cyclic Assembly — Files 15, 21, 27, 29–31, 34–35):** `wavesurfer.js` `TimelineBar` (trim + Web Audio `GainNode` `0%–200%` + `zundo` undo/redo), Stage 1 compliance fast-path + intra-frame normalization + still `zoompan`, Stage 2 cyclic `multi-flow` (`K <= 6`) + exact remainder tail concat, audio stream-copy/AAC branching, and real-FFmpeg integration tests.
    *   *Gate:* `npm run typecheck && npm run lint && npm run test && npm run test:integration`
*   **M3 (6 Starter Loops, Localization & Packaging — Files 8, 9–10 full assets, 36–37):** All 6 bundled `CC0` starter loops (`<= 60 MB`), `en`/`ta`/`sv` static locales + `Noto Sans Tamil`, Playwright E2E suite for CUJ 1–4B, and cross-platform `electron-builder` packaging with `< 250 MB` size gate.
    *   *Gate:* `npm run test:e2e && npm run package:mac` (and `win`/`linux` in CI) + `node scripts/check-installer-size.mjs`

---

### Target Files to Create

#### Root Configuration, Build & Licensing

##### 1. `package.json` (Create)
*   **Type / Scope:** Node/Electron Project Manifest
*   **Proposed Changes:** Define scripts (`dev`, `build`, `typecheck`, `lint`, `test`, `test:integration`, `test:e2e`, `fetch:ffmpeg`, `check:installer`, `package:mac`, `package:win`, `package:linux`). Pin runtime dependencies (`react`, `react-dom`, `wavesurfer.js`, `zustand`, `zundo`, `zod`, `electron-log`, `electron-store`) and devDependencies (`electron`, `electron-vite`, `electron-builder`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@vitest/coverage-v8`, `@playwright/test`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `@types/node`, `@types/react`, `@types/react-dom`). Exclude `ffmpeg-static` and `fluent-ffmpeg`.

##### 2. `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json` (Create)
*   **Type / Scope:** TypeScript Compiler Configuration
*   **Proposed Changes:** Configure `strict: true` project references isolating Main/Preload (`node` types) from Renderer (`dom` types + `src/preload/index.d.ts`) and `src/shared/` contracts.

##### 3. `electron.vite.config.ts` (Create)
*   **Type / Scope:** Desktop Bundler Configuration
*   **Proposed Changes:** Configure Main (`src/main/index.ts`), Preload (`src/preload/index.ts`), and Renderer (`src/renderer/index.html` with `@vitejs/plugin-react`) build entries and externalize native Node/Electron modules.

##### 4. `electron-builder.yml` (Create)
*   **Type / Scope:** Cross-Platform Packaging Configuration
*   **Proposed Changes:** Configure `asar: true` builds for macOS (`.dmg` arm64/x64), Windows (NSIS `.exe` x64), and Linux (`.AppImage` x64). Map `resources/ffmpeg/${os}-${arch}/` (`mac`, `win`, `linux`), `resources/starter-loops/`, and `resources/licenses/` into `extraResources`. Wire `afterAllArtifactBuild` to `scripts/check-installer-size.mjs`.

##### 5. `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts` (Create)
*   **Type / Scope:** Static Analysis & Test Runner Configuration
*   **Proposed Changes:** Configure TypeScript/React ESLint rules (forbidding `ipcRenderer` in `src/renderer/`), Vitest (`@vitest/coverage-v8`, `>= 85%` branch coverage threshold across `src/shared/` and `src/main/services/`), and `@playwright/test` Electron E2E configuration.

##### 6. `scripts/fetch-lgpl-ffmpeg.mjs` (Create)
*   **Type / Scope:** Build-Time LGPL FFmpeg Fetcher & License Verifier
*   **Proposed Changes:** Download pinned LGPL-only `ffmpeg` and `ffprobe` archives into unified `resources/ffmpeg/{mac,win,linux}-{arm64,x64}/` directories (mapping Node `process.platform`: `darwin -> mac`, `win32 -> win`, `linux -> linux`). Pin upstream sources: **BtbN `FFmpeg-Builds` LGPL releases** for `win-x64` and `linux-x64`, and the project's **GitHub Actions CI LGPL build artifact** (published to GitHub Releases) for `mac-arm64` and `mac-x64`. Verify pinned SHA-256 checksums, execute `ffmpeg -buildconf` and fail the build if any of `--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `libx264`, or `libx265` appear, and write build flags plus LGPL notice to `resources/licenses/FFMPEG-LGPL.txt`.

##### 7. `scripts/check-installer-size.mjs` (Create)
*   **Type / Scope:** Build Verification Hook (`afterAllArtifactBuild`)
*   **Proposed Changes:** Inspect every built installer artifact and fail packaging if any base installer exceeds `250 MB` (`262,144,000` bytes) or if `resources/licenses/FFMPEG-LGPL.txt` is missing from unpacked resources.

##### 8. `README.md`, `LICENSE`, `resources/licenses/THIRD-PARTY-NOTICES.md` (Create)
*   **Type / Scope:** Documentation & Legal Notices
*   **Proposed Changes:** Document setup, build/test commands, step-by-step launch instructions for unsigned macOS 15 Sequoia and Windows 11 installers, LGPL FFmpeg source-offer notice, and third-party license notices (`wavesurfer.js`, `electron-log`, `electron-store`, `zundo`, `Noto Sans Tamil`).

---

#### Static Resources & Locales

##### 9. Bundled Offline CC0 Starter Loops (Create — 6 Exact Files, `<= 60 MB` Total)
*   `resources/starter-loops/calm-asmr.mp4`
*   `resources/starter-loops/night-drive.mp4`
*   `resources/starter-loops/rain-cozy.mp4`
*   `resources/starter-loops/nature-drone.mp4`
*   `resources/starter-loops/ocean-ambient.mp4`
*   `resources/starter-loops/fireplace-warm.mp4`
*   **Type / Scope:** Bundled Offline Default Media Assets
*   **Proposed Changes:** Six verified `CC0` 1080p 30 fps `yuv420p` H.264 ambient loops (8–10 seconds, `~8–10 MB` each, audio stripped) so every mood works offline on first launch while keeping the combined base installer under `250 MB`.

##### 10. `src/shared/locales/en.json`, `src/shared/locales/ta.json`, `src/shared/locales/sv.json` & `src/renderer/assets/fonts/NotoSansTamil-Regular.woff2` (Create)
*   **Type / Scope:** Static Localization Bundles & Non-Latin Font (`< 2 MB` total)
*   **Proposed Changes:** Provide English, Tamil, and Swedish UI strings, mood labels, preset names, non-technical error code messages, and bundled `Noto Sans Tamil` webfont coverage for Linux/cross-OS rendering.

---

#### Shared Contracts & Pure Logic (`src/shared/`)

##### 11. `src/shared/types/models.ts` (Create)
*   **Type / Scope:** Domain Types & Zod Schemas
*   **Proposed Changes:** Define Zod schemas and TypeScript interfaces for `MoodId`, `VisualAsset`, `ProjectTimelineIR`, plus all five remaining domain models:

```typescript
type LocaleCode = 'en' | 'ta' | 'sv';
type ExportPresetId = 'youtube-720p' | 'youtube-1080p';

interface AppSettings {
  schemaVersion: 1;
  locale: LocaleCode;
  defaultPresetId: ExportPresetId;
  defaultMoodId: MoodId;
}

interface AudioIngestResult {
  sourcePath: string;
  previewAssetId: string;
  codec: string;
  bitrateKbps: number;
  durationSec: number;
  peaks: number[];
  isLongAudioWarning: boolean;   // durationSec > 900
}

interface EncoderCapability {
  encoder: string;               // e.g. 'h264_videotoolbox', 'libopenh264', 'libvpx-vp9'
  isHardware: boolean;
  requiresQuickTimeNotice: boolean;
}

interface ExportProgressEvent {
  jobId: string;
  stage: 'normalize' | 'assemble' | 'mux' | 'fallback';
  percent: number;               // 0..100
  outTimeSec: number;
  etaSec: number | null;
}

interface IpcError {
  code:
    | 'INVALID_INPUT'
    | 'UNSUPPORTED_FORMAT'
    | 'DURATION_OUT_OF_RANGE'
    | 'INSUFFICIENT_DISK_SPACE'
    | 'FFMPEG_FAILED'
    | 'CANCELLED'
    | 'FILE_NOT_FOUND';
  i18nKey: string;               // Rendered in active locale by Renderer
  details?: Record<string, string | number>;
}

type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError };
```

##### 12. `src/shared/types/ipc.ts` (Create)
*   **Type / Scope:** Exhaustive Typed IPC Channel Contracts
*   **Proposed Changes:** Declare all v1 IPC channels using `IpcResult<T>` transport (never throwing untyped raw errors across IPC):
    *   `media:importAudio`: `(req: { filePath: string }) => Promise<IpcResult<AudioIngestResult>>`
    *   `media:importLocalVisual`: `(req: { filePath: string }) => Promise<IpcResult<VisualAsset>>`
    *   `media:listStarterLoops`: `() => Promise<IpcResult<VisualAsset[]>>`
    *   `export:estimate`: `(req: { ir: ProjectTimelineIR; outputDir: string }) => Promise<IpcResult<{ estimatedBytes: number; freeScratchBytes: number; freeOutputBytes: number; hasEnoughSpace: boolean }>>`
    *   `export:start`: `(req: { ir: ProjectTimelineIR; outputPath: string }) => Promise<IpcResult<{ jobId: string; outputPath: string; encoderUsed: EncoderCapability }>>`
    *   `export:cancel`: `(req: { jobId: string }) => Promise<IpcResult<{ cancelled: boolean }>>`
    *   `export:progress`: main-to-renderer event pushing `ExportProgressEvent`
    *   `settings:load`: `() => Promise<IpcResult<AppSettings>>`
    *   `settings:save`: `(req: AppSettings) => Promise<IpcResult<AppSettings>>`
    *   `shell:openFileDialog`: `(req: { kind: 'audio' | 'visual' }) => Promise<IpcResult<{ filePath: string | null }>>`
    *   `shell:saveFileDialog`: `(req: { defaultFileName: string }) => Promise<IpcResult<{ filePath: string | null }>>`
    *   `shell:revealInFolder`: `(req: { filePath: string }) => Promise<IpcResult<{ revealed: boolean }>>`
    *   `shell:openLogsFolder`: `() => Promise<IpcResult<{ opened: boolean }>>`

##### 13. `src/shared/constants/presets.ts` (Create)
*   **Type / Scope:** Export Presets, Mood Tables & Budget Constants
*   **Proposed Changes:** Define `youtube-720p` (`1280x720`, `3500k`/`4200k`/`7000k`) and `youtube-1080p` (`1920x1080`, `6000k`/`7200k`/`12000k`), `MOOD_CONFIGS`, `MIN_TRIM_DURATION_SEC = 1.0`, `LONG_AUDIO_WARN_SEC = 900`, `MAX_AUDIO_DURATION_SEC = 3600`, `MAX_MULTI_FLOW_CLIPS = 6`, `DISK_HEADROOM_MULTIPLIER = 2.5`, and pure functions `estimateExportBytes(ir)` and `canStreamCopyAudio(ir)`.

---

#### Electron Main Process (`src/main/`)

##### 14. `src/main/index.ts` (Create)
*   **Type / Scope:** Application Entrypoint & Lifecycle Manager
*   **Proposed Changes:** Enforce single-instance lock, call `protocol.registerSchemesAsPrivileged([{ scheme: 'app-media', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])` before `app.whenReady()`, create the sandboxed `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), sweep orphaned `job-*` scratch folders under `app.getPath('userData')/scratch/`, wire `mediaProtocol` and `registerHandlers`, and terminate active FFmpeg processes via `ffmpegRunner.killAll()` on `before-quit`.

##### 15. `src/main/ipc/registerHandlers.ts` (Create)
*   **Type / Scope:** IPC Router & Validation Boundary
*   **Proposed Changes:** Bind all channels in `src/shared/types/ipc.ts` (phased across M1–M3), validate inputs with Zod, log job start/end via `electron-log`, and return structured `IpcResult<T>` payloads with localized `i18nKey` error codes.

##### 16. `src/main/services/mediaProtocol.ts` (Create)
*   **Type / Scope:** Opaque Custom Protocol Media Handler
*   **Proposed Changes:** Maintain an in-memory `Map<string, string>` (`assetId -> absoluteFilePath`) populated only for bundled starter loops, active imported audio/preview proxies, and active imported local visuals. Register `protocol.handle('app-media', ...)` parsing `app-media://asset/<assetId>` and forwarding `request.headers` (including `Range`) into `net.fetch(pathToFileURL(filePath).toString(), { headers: request.headers })`.

##### 17. `src/main/services/ffmpegRunner.ts` (Create)
*   **Type / Scope:** Native FFmpeg / FFprobe Subprocess Wrapper
*   **Proposed Changes:** Resolve bundled binaries from `resources/ffmpeg/{mac,win,linux}-{arm64,x64}/` via `child_process.spawn`. Enforce `-protocol_whitelist file,pipe`, cap `-threads` to `max(1, os.cpus().length - 1)`, write complex filtergraphs to UTF-8 `-filter_complex_script` temp files, parse `-progress pipe:1 -nostats -loglevel warning` with a `30s` `out_time_us` stall watchdog, and implement cross-platform cancellation (macOS/Linux: `SIGTERM` -> 3s -> `SIGKILL`; Windows: write `'q\n'` to `stdin` -> 3s -> `taskkill /PID <pid> /T /F` with retry backoff on scratch folder removal).

##### 18. `src/main/services/encoderProbe.ts` (Create)
*   **Type / Scope:** Lazy Per-Preset Encoder Detector & Flag Table
*   **Proposed Changes:** Lazily probe and cache working encoders per preset resolution (`1280x720`, `1920x1080`) using a 1-frame `nullsrc` encode with a `5s` per-encoder timeout and exact per-encoder CLI tables:
    *   macOS: `h264_videotoolbox` (`-pix_fmt yuv420p -b:v ... -maxrate ... -bufsize ...`)
    *   Windows: `h264_mf`, `h264_nvenc`, `h264_qsv`, `h264_amf` (`-pix_fmt yuv420p`)
    *   Linux: `h264_vaapi` (`-vaapi_device /dev/dri/renderD128 -vf format=nv12,hwupload`), `h264_nvenc`
    *   Software Fallback 1: Cisco `libopenh264` (fetched on demand into `userData/codecs/` with SHA-256 verification if no HW encoder passes)
    *   Offline Software Last Resort: `libvpx-vp9` (`-deadline realtime -cpu-used 6 -row-mt 1`, flagging `requiresQuickTimeNotice: true`).

##### 19. `src/main/services/mediaIngestService.ts` (Create)
*   **Type / Scope:** Audio, Starter-Loop & Local Visual Importer
*   **Proposed Changes:**
    *   Load the 6 bundled starter loops from `resources/starter-loops/` and register their opaque `assetId`s in `mediaProtocol`.
    *   Validate imported audio (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, or `.mp4`/`.mov` audio extraction) and local visuals (`.mp4`, `.mov`, `.webm`, `.jpg`, `.jpeg`, `.png`, `.webp`) via `ffprobe` (`30s` timeout, `<= 8` streams, explicit demuxer allowlist excluding `hls`, `concat`, `rtp`, `sdp`; audio duration `1.0s <= d <= 3600s`).
    *   Stream mono 8 kHz PCM (`-ac 1 -ar 8000 -f f32le pipe:1`) in Main to compute ~2,000 normalized waveform peaks (`< 50 KB`).
    *   For `.mp4`/`.mov` audio extraction, write a temporary preview `.m4a` into `userData/scratch/preview/`; for Chromium-unsupported local video codecs (e.g., HEVC `.mov` on Windows/Linux), write a lightweight 720p H.264/VP8 preview proxy into `userData/scratch/preview/`, leaving source files untouched.

##### 20. `src/main/services/exportEngine.ts` (Create)
*   **Type / Scope:** Two-Stage Deterministic Video Export Service
*   **Proposed Changes:** Export pure graph-builder functions (`buildNormalizeArgs`, `buildCyclicLoopFilter`, `buildTailTrimArgs`, `buildAudioArgs`) for unit testing alongside the `runExport()` orchestrator:
    *   Enforce an active-export lock (rejecting concurrent exports) and check free disk space (`>= 2.5 * estimatedBytes`) on both `userData/scratch/` and `path.dirname(outputPath)` using Node 22's built-in `fs.promises.statfs()`.
    *   **Stage 1 (Compliance Fast-Path & Sequential Normalization):** Skip re-encoding if `ffprobe` confirms a clip already matches target `W x H`, 30 fps CFR, `yuv420p`, `sar=1`. For `single-loop`, fuse normalization directly into Stage 2. For non-compliant `multi-flow` clips, normalize sequentially (`scale=W:H:force_original_aspect_ratio=increase,crop=W:H,fps=30,format=yuv420p,setsar=1`) to an intra-only intermediate (`-g 1`) or render 8-second still clips with pre-crop/scale + `zoompan=s=${W}x${H}:fps=30:d=240`.
    *   **Stage 2 (Cyclic Loop Unit + Exact Tail + Audio Branch):** Let `T = trimEndSec - trimStartSec` (target duration), `D = crossfadeSec`, and `L` = normalized clip duration:
        *   Apply `settb=AVTB` and `setpts=PTS-STARTPTS` inside Stage 2 on all decoded inputs.
        *   Synthesize one cyclic loop unit (`K = 1` self-crossfaded tail-to-head when `L >= 2D + 1s`, or `0.3s` fade-in/out fallback when `L < 2D + 1s`; `2 <= K <= 6` sequential `xfade` with `C_K -> C_1` wrap) encoded with closed-GOP zero-B-frame (`-bf 0`) flags into a `.ts` intermediate.
        *   Tile `floor(T / loopUnitDuration)` copies via `concat` demuxer (`-c:v copy`) plus one exact-length rendered remainder clip for `T % loopUnitDuration` so total duration matches `T` within `+/- 100 ms`.
        *   Audio branch: if `canStreamCopyAudio(ir)` is true, pass `-map 0:v:0 -map 1:a:0 -dn -sn -c:a copy` (adding `-bsf:a aac_adtstoasc` for raw ADTS `.aac`); otherwise decode `sourcePath` once with `atrim`, `asetpts=PTS-STARTPTS`, `volume`, and `alimiter=limit=0.98` (when `volumePercent > 100`) -> `-c:a aac -b:a 256k -ar 48000` and `-movflags +faststart`.
        *   If the hardware encoder exits non-zero or triggers the `30s` stall watchdog, keep valid Stage 1 outputs and retry Stage 2 with the software fallback encoder.

##### 21. `src/main/services/settingsService.ts` (Create)
*   **Type / Scope:** App Settings Wrapper (`electron-store`)
*   **Proposed Changes:** Wrap `electron-store` validated by the `AppSettings` Zod schema (`userData/settings.json`) and expose `loadSettings()` / `saveSettings()`.

---

#### Preload Bridge (`src/preload/`)

##### 22. `src/preload/index.ts` & `src/preload/index.d.ts` (Create)
*   **Type / Scope:** Sandboxed IPC Preload Bridge & Ambient Window Types
*   **Proposed Changes:** Expose a frozen `window.creatorApi` via `contextBridge.exposeInMainWorld` wrapping strictly the channels in `src/shared/types/ipc.ts` plus `getPathForFile(file: File): string` delegating to Electron's `webUtils.getPathForFile(file)`. Declare global `Window.creatorApi` in `src/preload/index.d.ts`.

---

#### Renderer UI (`src/renderer/`)

##### 23. `src/renderer/index.html` (Create)
*   **Type / Scope:** Electron-Vite Renderer HTML Entrypoint
*   **Proposed Changes:** Root HTML document with strict Content-Security-Policy (`default-src 'self'; media-src 'self' app-media:; img-src 'self' app-media: data:; style-src 'self' 'unsafe-inline'`) mounting `#root` and loading `src/renderer/main.tsx`.

##### 24. `src/renderer/main.tsx`, `src/renderer/App.tsx` & `src/renderer/styles/global.css` (Create)
*   **Type / Scope:** Root React Application, i18n Context & CSS Modules Base
*   **Proposed Changes:** Initialize static i18n provider (`en`/`ta`/`sv` switcher, loading bundled `Noto Sans Tamil`), render the single-screen auto-populated draft workspace (dropzone -> preview + mood/local media picker -> single-track timeline -> export drawer), lock timeline edits during active export, and display localized error banners with a one-click **Open Logs Folder** button.

##### 25. `src/renderer/store/projectStore.ts` (Create)
*   **Type / Scope:** Client State & Undo/Redo Store (Zustand + `zundo`)
*   **Proposed Changes:** Manage `ProjectTimelineIR`, `zundo` undo/redo history middleware, active export state (`isExporting`, `progress`), and helper actions enforcing `trimEndSec - trimStartSec >= 1.0` and `clips.length <= 6`.

##### 26. `src/renderer/components/AudioDropzone.tsx` (Create)
*   **Type / Scope:** Audio Import Component
*   **Proposed Changes:** Drag-and-drop (using `window.creatorApi.getPathForFile`) and file-picker intake for supported audio and `.mp4`/`.mov` files, localized non-destructive reassurance copy, and non-blocking warning banner when duration exceeds 15 minutes.

##### 27. `src/renderer/components/MoodAndVisualPicker.tsx` (Create)
*   **Type / Scope:** Bundled Mood & Local Media Picker
*   **Proposed Changes:** Display localized mood cards for the six bundled offline `CC0` starter loops plus **Import your own video/photo**, localized asset badges ("Video", "Moving Photo"), low-resolution (`< 720p`) and portrait crop advisory badges, a toggle between **Repeat one scene** (`single-loop`) and **Flow through multiple scenes** (`multi-flow`, up to 6 clips), and an ordered clip strip.

##### 28. `src/renderer/components/VideoPreview.tsx` (Create)
*   **Type / Scope:** Single-Element 16:9 Preview Player
*   **Proposed Changes:** Render a single muted `<video>` (or `<img>` for still photos) using `app-media://asset/<assetId>` URLs with 16:9 `object-fit: cover` framing, synchronized to the audio playback clock and switching at clip boundaries (with crossfades and still motion rendered by FFmpeg on export).

##### 29. `src/renderer/components/TimelineBar.tsx` (Create)
*   **Type / Scope:** Single-Track Waveform & Basic Controls
*   **Proposed Changes:** Mount `wavesurfer.js` with Regions plugin fed by `audio.peaks` (zero renderer PCM decoding), route `<audio>` through Web Audio `MediaElementAudioSourceNode` -> `GainNode` -> `DynamicsCompressorNode` for `0%–200%` gain preview, and provide start/end trim handles (`>= 1.0s` minimum span), play/pause/scrub controls, volume slider, and Undo/Redo buttons.

##### 30. `src/renderer/components/ExportDrawer.tsx` (Create)
*   **Type / Scope:** Goal-Based Export Panel
*   **Proposed Changes:** Present the two localized YouTube presets (`720p`, `1080p`) showing synchronous MB estimates from `estimateExportBytes()` and main-process free-disk pre-checks via `export:estimate`, pick output path via `shell:saveFileDialog`, show localized audio copyright reminder copy, show cancellable progress bar during render, display any `requiresQuickTimeNotice` advisory, and render **Reveal in Finder / Explorer** on completion.

---

#### Automated Test Suites (`tests/`)

##### 31. `tests/unit/presets.test.ts` (Create)
*   **Type / Scope:** Unit Tests (Vitest)
*   **Proposed Changes:** Verify `estimateExportBytes()` (including `* 1.03` decimal MB values), `canStreamCopyAudio()` branching rules, and `MIN_TRIM_DURATION_SEC` / `MAX_AUDIO_DURATION_SEC` / `MAX_MULTI_FLOW_CLIPS` / `DISK_HEADROOM_MULTIPLIER` constants.

##### 32. `tests/unit/exportGraph.test.ts` (Create)
*   **Type / Scope:** Unit Tests (Vitest)
*   **Proposed Changes:** Test exported pure graph-builder functions from `exportEngine.ts`: `-protocol_whitelist file,pipe`, UTF-8 `-filter_complex_script` Unicode paths (Tamil/Swedish/spaces), `single-loop` (`L >= 2D + 1s` with `D = 1.5s` -> `>= 4s`, and short-clip `< 4s` fallback), cyclic `multi-flow` (`K <= 6`), exact remainder tail math, `zoompan` `s`/`fps`/`d`, `-bf 0`, Stage 2 `settb=AVTB`/`setpts=PTS-STARTPTS`, `-map` + `-bsf:a aac_adtstoasc`, and `atrim`/`volume`/`alimiter`.

##### 33. `tests/unit/mainServices.test.ts` (Create)
*   **Type / Scope:** Unit Tests for Main Services (Vitest)
*   **Proposed Changes:** Unit-test `mediaProtocol.ts` (opaque ID lookup, unmapped ID 403/404 rejection, `Range` header forwarding), `ffmpegRunner.ts` (progress parsing, `30s` stall watchdog, Windows `'q'`/`taskkill` vs. POSIX `SIGTERM`/`SIGKILL`), `encoderProbe.ts` (per-preset cache, VAAPI flags, fallback ordering), `mediaIngestService.ts` (demuxer denylist, `> 8` streams rejection, `> 60 min` rejection, HEVC proxy trigger), `exportEngine.ts` (concurrent export lock, `statfs` disk-space failure, Stage 2 software retry preserving Stage 1), and `settingsService.ts`.

##### 34. `tests/integration/ffmpegPipeline.test.ts` (Create)
*   **Type / Scope:** Integration Tests (Vitest + Real LGPL FFmpeg)
*   **Proposed Changes:** Generate synthetic test fixtures at test runtime via FFmpeg `lavfi` (10s `.mp3`, `.wav`, `.m4a`, ADTS `.aac`, Unicode filename, mixed-FPS/aspect-ratio clips, still PNG — no committed test binaries). Assert: `ffmpeg -buildconf` contains zero GPL/nonfree flags; output duration matches trimmed audio within `+/- 100 ms` for both `single-loop` and `multi-flow`; unedited AAC/MP3 stream-copies while edited/WAV encodes `256 kbps AAC-LC`; actual exported size stays within `+/- 15%` of `estimateExportBytes()`; mid-export cancellation terminates the child PID and removes scratch files.

##### 35. `tests/e2e/cujs.spec.ts` (Create)
*   **Type / Scope:** End-to-End Desktop Tests (`@playwright/test` Electron)
*   **Proposed Changes:** Automate CUJ 1 through CUJ 4B in a real Electron window: Tamil locale switch + Unicode `.m4a` initial draft, `<video>`/`<audio>` `app-media://` byte-range seeking check, and export; multi-clip + local photo cyclic assembly; trim + `135%` volume + undo/redo verifying original audio SHA-256 unchanged on disk; offline operation, `> 15 min` warning, and **Open Logs Folder** verification.

---

### Verification Plan

*   **LGPL Binary Gate:** `npm run fetch:ffmpeg` (verifies SHA-256 and zero `--enable-gpl`/`--enable-nonfree`/`--enable-version3`/`libx264`/`libx265` flags in `ffmpeg -buildconf`).
*   **Type Check & Build:** `npm run typecheck` (`tsc --noEmit` across node/web projects) and `npm run build` (`electron-vite build`).
*   **Static Analysis & Linting:** `npm run lint` (`eslint .` with zero warnings).
*   **Unit Tests & Coverage:** `npm run test` (`vitest run --coverage`), requiring `>= 85%` branch coverage across `src/shared/` and `src/main/services/`.
*   **Real-FFmpeg Integration Tests:** `npm run test:integration` verifying duration parity (`+/- 100 ms`), audio stream-copy vs. AAC branching, file-size estimate accuracy (`+/- 15%`), Unicode paths, and cancel/cleanup behavior using runtime `lavfi` fixtures.
*   **End-to-End Desktop Tests:** `npm run test:e2e` (`@playwright/test` Electron) verifying CUJ 1–4B including `app-media://` byte-range seeking.
*   **Packaging & Size Gate:** `npm run package:mac` / `package:win` / `package:linux` invoking `scripts/check-installer-size.mjs` to verify every base installer stays `< 250 MB` and includes `resources/licenses/FFMPEG-LGPL.txt`.

--------------------------------------------------------------------------------

*Drafted with EGM*
