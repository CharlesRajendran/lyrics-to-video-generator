# Audio-to-Video Creator (Desktop)

*   **Author:** charlesrajendran
*   **Status:** Draft
*   **Date:** 2026-12-19

--------------------------------------------------------------------------------

## Overview

Audio-to-Video Creator is a zero-server, cross-platform desktop application built for people who only know how to use social media and want to publish audio recordings (self-sung songs, audiobooks, or voice notes in any language) as calm or ASMR-style videos on YouTube. Instead of forcing creators to learn multi-track video editors or obtain developer API keys, the application pairs an uploaded audio track with verified copyright-safe ambient visuals, automatically matches and loops or crossfades those visuals to the exact audio length, offers a minimal single-track timeline for optional trim and volume tweaks, and exports a YouTube-ready video locally on the user's computer.

## The Problem

Creators who only produce audio—such as home singers, spoken-word narrators, and amateur audiobook readers working in English, Tamil, Swedish, or other languages—cannot upload raw audio files directly to YouTube. Today they rely on full video editing tools (such as Premiere Pro, After Effects, CapCut, or QuickTime workarounds) to pair audio with background video, loop short clips without awkward jump cuts, mute clip noise, and configure export settings. Those tools have steep learning curves, paid tiers, or complex multi-track interfaces that cause non-technical users to abandon the workflow.

At the same time, running a hosted cloud video service or embedding shared stock-video and AI API keys inside a free app introduces ongoing server bills, rate-limit failures, and key-extraction risks. Asking non-technical users to register for developer API keys creates an immediate onboarding wall, while bundling heavy local speech-to-text or video-generation models fails on consumer laptops and produces copyright or quality failures on YouTube.

**Proposed Solution:** Ship a local-first Electron desktop application powered by an isolated LGPL-only FFmpeg subprocess. When a user drops an audio file, the app immediately builds a playable calm video draft using bundled offline CC0 starter loops or a compact (<5 MB) curated index of verified CC0/Public Domain clips downloaded on demand, browsable through a statically localized mood and scene picker (with no local ML required in v1). Users can switch between repeating one clip with a smooth self-crossfade loop or combining multiple clips with crossfade transitions, optionally trim the start/end or adjust global volume non-destructively on a single-track timeline, and export using three plain-English YouTube presets with predictable file-size estimates. All visual and AI discovery sits behind clean provider interfaces so optional bring-your-own-key (BYOK) providers and downloadable local models can be added in v2 without reworking the v1 core.

## Goals

*   **Zero-Config First Draft:** Dropping any common consumer audio file (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, or extracting audio from `.mp4`/`.mov`) produces a playable, 16:9 YouTube-ready video preview matched to the audio duration with no API keys, no account sign-in, and no manual timeline assembly.
*   **Zero Ongoing Developer Cost:** The v1 application runs entirely locally on the user's computer with no hosted backend server, no developer-paid API proxies, and no mandatory third-party API keys.
*   **Copyright-Safe Default Visuals:** Every built-in and indexed default visual asset carries verified `CC0` / Public Domain licensing metadata so non-technical creators do not encounter YouTube Content ID claims or copyright strikes from default visuals.
*   **Audio Fidelity & Non-Destructive Editing:** Source audio files on disk are never modified. Unedited, MP4-compatible audio tracks (`AAC`/`MP3`) pass through untouched via stream copy (`-c:a copy`); edited or incompatible tracks undergo at most one high-quality encode (`256 kbps AAC-LC, 48 kHz`) with peak limiting.
*   **Simple Single-Track Controls:** Provide a clear visual audio waveform, live preview, start/end audio trimming, global volume control (0%–200%), undo/redo, single-clip smooth repeat, and multi-clip crossfade ordering—with stock clip background audio muted by default and video length automatically refitted when audio is trimmed.
*   **Predictable YouTube Export & Safety Guardrails:** Offer three plain-English YouTube presets (*Smaller File 720p*, *Standard YouTube 1080p*, *High Detail 4K*) using constrained target bitrates so pre-export file-size estimates stay within ~10% of actual output size, backed by pre-export free disk-space checks (>= 2.5x estimated output), non-blocking warnings for tracks over 15 minutes, non-ASCII filename safety, and one-click redacted diagnostic log export.
*   **Bounded Local Footprint & Native-Language Browsing:** Keep the base desktop installer under 250 MB, cap total local disk usage (runtime, bundled starter loops, and LRU clip cache) inside a 4 GB budget, and localize UI and mood/scene labels via static JSON files (starting with English, Tamil, and Swedish).

## Non-Goals

*   **Mobile Applications:** iOS and Android builds are out of scope for v1.
*   **Hosted Backend & Monetization:** No hosted servers, centralized API proxies, user accounts, cloud storage, or paid subscription tiers.
*   **BYOK AI & Stock-Video Providers (Deferred to v2):** Connecting personal Gemini, Claude, OpenAI, Pexels, or Pixabay API keys is out of scope for v1 implementation, though v1 defines clean provider interfaces (`VisualDiscoveryProvider`, `MetadataEnrichmentProvider`) so v2 can add them cleanly.
*   **Local ML Models (Deferred to v2):** Local text-to-video generation is permanently out of scope for consumer laptops; optional post-install Apache-2.0 local translation or speech-to-text packs are deferred to v2.
*   **Multi-Track NLE & Mid-Clip Audio Surgery:** Multiple video/audio layers, keyframing, color grading, mid-clip audio splitting/deletion (ripple vs. silence gaps), and AI chat-prompted timeline editing are out of scope for v1.
*   **Remotion Rendering:** Browser-frame screenshot rendering via Remotion is excluded due to CPU/RAM overhead and commercial licensing constraints.
*   **Paid Desktop Code Signing in Initial Release:** Initial v1 builds target open-source distribution without paid Apple notarization or Windows signing certificates; plain-English launch guidance is provided until public distribution funding exists.

## Open Questions

None open for v1. Previously open architecture questions were resolved by author decision:

*   **Electron preview codec policy:** Use the standard prebuilt Electron binary for direct H.264/AAC preview playback, normalizing only unsupported formats via the LGPL FFmpeg sidecar.
*   **Curated CC0 catalog updates:** Ship the curated CC0 visual catalog as a static build-time bundle updated strictly through app releases (no remote manifest fetching in v1).

## Critical User Journeys (CUJs)

### CUJ 1: First-Time Audio-to-Video Creation (Instant Draft & Export)

*   **Given**: A non-technical creator has installed the desktop app on macOS, Windows, or Linux with zero API keys configured, and has a 5-minute self-sung Tamil song saved from their phone as an `.m4a` file with a Unicode filename.
*   **When**: The user selects Tamil in the language switcher, drops the `.m4a` file onto the workspace, leaves the auto-selected calm visual loop as-is (or clicks another mood card such as "Night Drive" or "Rain"), previews playback, and clicks **Export** using the default **Standard YouTube (1080p)** preset.
*   **Then**:
    *   The app displays the audio waveform and a live 16:9 preview within a few seconds without modifying the original `.m4a` file on disk.
    *   The chosen clip repeats smoothly via a self-crossfaded loop unit for the full 5-minute duration with its original clip audio muted.
    *   Before export starts, the app shows the estimated file size (in MB) and verifies at least 2.5x free disk space.
    *   Export completes with a cancellable progress bar, stream-copies the unedited AAC audio untouched (`-c:a copy`), writes a YouTube-ready `.mp4` (`yuv420p`, `faststart`), and shows a **Reveal in Finder / Explorer** button.

### CUJ 2: Multi-Clip Visual Assembly & Local Media Import

*   **Given**: A creator has imported a 5-minute spoken audiobook recording (`.wav`) and wants visual variety instead of a single repeating clip.
*   **When**: The user browses the localized mood gallery, selects 3 curated CC0 clips (downloaded on demand into the local LRU cache with SHA-256 verification) plus 1 personal landscape photo or video from their computer, switches assembly mode to **Flow through multiple scenes**, and clicks **Export**.
*   **Then**:
    *   Each selected clip is probed via `ffprobe` and normalized sequentially to uniform 16:9 resolution, 30 fps CFR, and `yuv420p` (with any still image given a gentle pan/zoom clip render).
    *   The clips are sequenced with smooth crossfades covering the exact audio duration, live preview reflects the chosen clip order and transitions, and the incompatible `.wav` input is transparently encoded once to `256 kbps AAC-LC (48 kHz)` inside the exported `.mp4`.

### CUJ 3: Non-Destructive Start/End Trim & Global Volume Adjustment

*   **Given**: A creator imports an `.mp3` voice recording that has 8 seconds of dead air at the beginning and quiet audio levels.
*   **When**: The user drags the start-trim handle on the single-track waveform timeline to remove the first 8 seconds, increases the global volume slider to 135%, tests undo/redo, previews the result, and clicks **Export**.
*   **Then**:
    *   The original `.mp3` file on disk remains byte-for-byte unchanged.
    *   The video track automatically refits its total duration to match the trimmed audio length.
    *   Because edits were applied, the export pipeline bypasses stream copy and performs a single-pass `256 kbps AAC-LC` audio encode from the original file with trim, gain, and peak limiting applied so the louder audio does not clip.

### CUJ 4: Offline Operation, Long Audio Warning & Failure Recovery

*   **Given**: A creator either has no internet connection or drops a 30-minute audiobook file onto the app (or cancels/encounters a hardware encoder error during export).
*   **When**: The user browses visuals offline, or imports the 30-minute file and initiates export.
*   **Then**:
    *   Offline mode clearly separates **Built-in (works offline)** starter loops and **Import your own video/photo** from **Online library (requires internet)** so the user never hits an empty dead-end screen.
    *   Importing audio longer than 15 minutes displays a non-blocking notice with estimated export duration and required scratch disk space before export starts.
    *   If a hardware encoder fails, the app automatically falls back to its royalty-free software encoder and logs the fallback; if the user cancels or export fails, all FFmpeg child processes and temporary scratch files are cleaned up cleanly, and the user can click **Export Diagnostic Bundle** to save a redacted `.zip` for troubleshooting.

## Technical Plan (Architecture)

### High-Level Architecture

The application runs as a standard **Electron** desktop app (TypeScript + React) split strictly into a sandboxed Renderer UI process and a privileged Node.js Main process that owns file-system I/O, network downloads, persistent state, and all **LGPL-only FFmpeg / FFprobe** child processes.

```text
+-------------------------------------------------------------------------+
|                    Electron Renderer Process (Sandboxed)                |
|  [Audio Dropzone] -> [Localized Mood & Clip Picker (i18n JSON)]         |
|  [Dual-Deck A/B Preview Player (<video>/<audio> driven by Timeline IR)] |
|  [Single-Track Timeline (wavesurfer.js + Trim + Volume + Undo/Redo)]    |
|  [Export Panel (3 Presets, MB Estimate, Progress, Diagnostics)]         |
+------------------------------------+------------------------------------+
                                     | Typed Preload IPC Bridge (contextBridge)
+------------------------------------v------------------------------------+
|                     Electron Main Process (Node.js)                     |
|                                                                         |
|  +-----------------------+    +--------------------------------------+  |
|  | MediaIngestService    |    | CatalogAndCacheService               |  |
|  | - ffprobe allowlist   |    | - Bundled static CC0 JSON (<5 MB)    |  |
|  | - FFmpeg peak array   |    | - Bundled offline starter loops      |  |
|  | - ebur128 scan        |    | - Main-process HTTPS downloader      |  |
|  | - Preview proxy (if   |    | - SHA-256 verify + atomic rename     |  |
|  |   format unsupported) |    | - LRU cache eviction (<= 1.5 GB)     |  |
|  +-----------+-----------+    +------------------+-------------------+  |
|              |                                   |                      |
|              |       +---------------------------v-------------------+  |
|              |       | Provider Interfaces (v2 Extension Seams)      |  |
|              |       | - VisualDiscoveryProvider (v1: Bundled, Local)|  |
|              |       | - MetadataEnrichmentProvider (v2: BYOK/ML)    |  |
|              |       +-----------------------------------------------+  |
|              v                                                          |
|  +-----------------------+    +--------------------------------------+  |
|  | ExportEngine          |    | PersistenceAndDiagnosticsService     |  |
|  | - Startup HW probe    |    | - Versioned JSON settings/project    |  |
|  | - Stage 1: Normalize  |    |   (schema_version + .bak migrate)    |  |
|  | - Stage 2: Loop unit  |    | - Redacted JSONL ring-buffer logs    |  |
|  |   or chunked xfade    |    | - Startup orphan temp/PID cleanup    |  |
|  | - Audio copy/AAC path |    | - Diagnostic .zip bundle exporter    |  |
|  +-----------+-----------+    +--------------------------------------+  |
+--------------|----------------------------------------------------------+
               v
   [LGPL-only FFmpeg / FFprobe Sidecar Binaries (-protocol_whitelist file,pipe)]
```

### Process Boundaries & Security Isolation

*   **Renderer Sandbox:** The BrowserWindow runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. All filesystem reads, downloads, and subprocess invocations flow through a narrow, validated `preload` IPC API.
*   **Local Media Streaming to Preview:** The Main process registers a privileged custom scheme (`app-media://`) via Electron's built-in `protocol.handle()` API (opening zero localhost TCP ports) that validates every requested path against an active allowlist (active project files, bundled starter loops, and cached clips) and forwards allowed requests to `net.fetch(pathToFileURL(filePath).toString())` so Chromium handles HTTP `Range` seeking natively across macOS, Windows, and Linux.
*   **Main-Process Network Only:** All HTTPS downloads for on-demand curated CC0 clips run inside the Main process with descriptive `User-Agent` headers, timeouts, and retry backoff—never from Renderer `fetch()`.

### Core Data Contracts

#### 1. `VisualAsset` (Catalog & Local Media Schema)
Every visual clip or still image carries immutable provenance and license metadata from v1 so YouTube copyright safety is enforced structurally:

```typescript
interface VisualAsset {
  id: string;
  titleKey: string;              // Static i18n key or local filename
  moods: MoodId[];               // e.g. ['calm-asmr', 'night-drive']
  mediaType: 'video' | 'image';
  source: 'bundled' | 'curated-remote' | 'local';
  licenseType: 'CC0' | 'PublicDomain' | 'UserOwned';
  attributionText: string;       // Empty for CC0/UserOwned; populated if ever needed
  remoteUrl?: string;            // HTTPS URL for curated-remote assets
  sha256: string;                // Verified before caching remote clips
  localPath?: string;            // Resolved file path once bundled/cached/imported
  durationSec: number;           // Video length (or default 8s hold for still images)
  width: number;
  height: number;
  fps: number;
}
```

#### 2. `ProjectTimelineIR` (Canonical Non-Destructive Edit List)
Both the live Renderer preview and the FFmpeg export pipeline read the same declarative JSON structure. The source audio file on disk is never modified.

```typescript
interface ProjectTimelineIR {
  schemaVersion: 1;
  projectId: string;
  audio: {
    sourcePath: string;          // Original read-only file path
    previewPath: string;         // sourcePath if Chromium-native, else temp preview audio
    codec: string;               // Probed via ffprobe (e.g. 'aac', 'mp3', 'pcm_s16le')
    bitrateKbps: number;         // Probed source bitrate for size estimation
    durationSec: number;
    trimStartSec: number;        // 0 <= trimStartSec < trimEndSec <= durationSec
    trimEndSec: number;
    volumePercent: number;       // 0 to 200 (100 = unity gain)
    peaksPath: string;           // Cached <50 KB JSON peaks array for wavesurfer.js
    loudnessLufs?: number;       // Read-only ebur128 advisory scan
  };
  visual: {
    mode: 'single-loop' | 'multi-flow';
    moodId: MoodId;
    crossfadeSec: number;        // Derived from mood (default 1.5s)
    clips: Array<{
      assetId: string;
      orderIndex: number;
    }>;
  };
  exportPresetId: 'youtube-720p' | 'youtube-1080p' | 'youtube-4k';
}
```

#### 3. Mood Taxonomy & Static Localization
Instead of shipping multi-gigabyte local translation or speech-to-text models in v1, the app externalizes all UI labels and six curated mood categories into lightweight static JSON locale files (`locales/en.json`, `locales/ta.json`, `locales/sv.json`, ~100 KB total):

| `MoodId` | Default Crossfade | Default Still Pan/Zoom | Target Visual Themes |
| --- | --- | --- | --- |
| `calm-asmr` | `1.5s` | Slow zoom-in (`1.0x -> 1.06x`) | Soft ambient textures, slow nature |
| `night-drive` | `1.5s` | Slow pan | Highway lights, rainy windshield, dusk roads |
| `rain-cozy` | `2.0s` | Slow zoom-in | Window rain, misty trees, warm indoor light |
| `nature-drone` | `1.5s` | Slow pan | Aerial forests, mountains, lakes, clouds |
| `ocean-ambient` | `2.0s` | Slow zoom-in | Rolling waves, shoreline, calm horizons |
| `fireplace-warm` | `1.5s` | Subtle zoom | Hearth flames, candlelight, cozy ambience |

#### 4. v2 Extension Seams (Interfaces Only in v1)
To keep v1 focused while allowing v2 BYOK (Pexels, Pixabay, Gemini, OpenAI, Claude) and optional post-install Apache-2.0 local ML packs to plug in cleanly:

```typescript
interface VisualDiscoveryProvider {
  readonly id: string;
  readonly requiresNetwork: boolean;
  readonly requiresApiKey: boolean;
  listByMood(moodId: MoodId): Promise<VisualAsset[]>;
  search?(query: string, moodId?: MoodId): Promise<VisualAsset[]>;
}

interface MetadataEnrichmentProvider {
  readonly id: string;
  readonly supportsNativeAudio: boolean;
  suggestMoodAndQueries(input: {
    audioSamplePath?: string;    // Downsampled mono 16 kHz <= 15 MB in v2
    userText?: string;
  }): Promise<{ moodId: MoodId; englishKeywords: string[] }>;
}
```

In v1, only `BundledCatalogProvider` (offline starter loops + bundled curated CC0 index) and `LocalFileProvider` (user-imported local video/photo) implement `VisualDiscoveryProvider`. `MetadataEnrichmentProvider` is defined as a contract only and has no active v1 implementation.

### Media Ingest, Preview & Timeline Pipeline

1.  **Audio Import & Format Support:**
    *   Accepts `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus video files (`.mp4`, `.mov`) from which the audio stream is extracted without altering the original file.
    *   Runs `ffprobe -v error -print_format json -show_format -show_streams` with strict allowlist validation (must contain >= 1 audio stream, duration >= 1 second, max stream count cap).
    *   Emits a non-blocking advisory notice if duration exceeds `900s` (15 minutes), showing estimated render time and required scratch disk space.
    *   Generates waveform peaks off the UI thread by streaming downsampled mono PCM (`ffmpeg -i <src> -ac 1 -ar 8000 -f f32le pipe:1`) in the Main process and computing ~2,000 normalized min/max peak buckets saved as a <50 KB JSON file for `wavesurfer.js` (never calling `AudioContext.decodeAudioData()`, which crashes renderer memory on long audiobooks).
    *   Runs a quick read-only `ebur128` loudness check to flag severe clipping or very quiet audio (`< -24 LUFS`) without altering the track.
    *   For Chromium-native audio (`.mp3`, `.m4a`/AAC, `.wav`, `.ogg`/Opus, `.flac`), preview plays directly from `sourcePath`. For non-native inputs (`.amr`, `.wma`, `.3gp`, or `.mov` audio extraction), FFmpeg writes a temporary AAC preview file to the job scratch directory while retaining `sourcePath` untouched.
2.  **Instant Draft & Dual-Deck Preview:**
    *   Immediately after audio import, the app selects a default offline bundled CC0 loop matching the active mood (`calm-asmr` default) and opens the live 16:9 preview so the user sees a working draft within seconds.
    *   Live preview uses two stacked HTML5 `<video>` elements (`Deck A` and `Deck B`, always muted) synchronized to the `wavesurfer.js` audio clock (`requestAnimationFrame` loop). As playback approaches `crossfadeSec` before a clip boundary (or loop seam), the inactive deck pre-seeks and fades CSS opacity (`0 -> 1`) to mirror the FFmpeg `xfade` transition.
    *   All timeline state mutations (start/end trim handles, global volume 0%–200%, visual selection, assembly mode switch) push snapshots onto an in-memory Undo/Redo stack (`max 50 steps`) and update `ProjectTimelineIR`. Changing trim bounds automatically updates the effective target duration so visual looping/sequencing stays locked to the audio track.

### Deterministic Two-Stage FFmpeg Export Pipeline

The `ExportEngine` invokes the bundled **LGPL-only FFmpeg** binary directly via Node `child_process.spawn` (no `ffmpeg-static`, no archived `fluent-ffmpeg`). Every invocation passes `-protocol_whitelist file,pipe` to block playlist SSRF from untrusted local or remote files, caps CPU threads to `max(1, os.cpus().length - 1)`, and writes complex filtergraphs to UTF-8 temp files via `-filter_complex_script` so Unicode paths (Tamil, Swedish, spaces) never fail Windows CLI escaping.

#### Encoder Probing & Fallback Chain
At app startup, `ExportEngine` caches the first working video encoder by running a 1-frame synthetic `nullsrc` test encode:

1.  **Primary (OS Hardware H.264 — MP4):**
    *   macOS: `h264_videotoolbox`
    *   Windows: `h264_mf` (with `h264_nvenc` / `h264_qsv` / `h264_amf` fallback)
    *   Linux: `h264_vaapi` / `h264_nvenc`
2.  **Software Fallback (Royalty-Free LGPL — MP4):**
    *   `libvpx-vp9` (`-deadline good -cpu-used 4 -row-mt 1`) muxed into `.mp4` (`vp09` is natively supported by YouTube and LGPL FFmpeg without GPL `libx264`).

#### Export Presets & File-Size Estimation
All presets use constrained target bitrate (`-b:v`, `-maxrate`, `-bufsize`), 30 fps CFR, `yuv420p`, and `-movflags +faststart` so pre-export file-size estimation is deterministic within ~10%:

| Preset ID | UI Label | Resolution & FPS | Video Target (`-b:v` / `-maxrate` / `-bufsize`) | Est. Size (5 min) |
| --- | --- | --- | --- | --- |
| `youtube-720p` | Smaller File / Fast Upload (720p) | `1280x720`, 30 fps | `3500k` / `4200k` / `7000k` | ~141 MB |
| `youtube-1080p` | Standard YouTube (1080p) | `1920x1080`, 30 fps | `6000k` / `7200k` / `12000k` | ~234 MB |
| `youtube-4k` | High Detail (4K) | `3840x2160`, 30 fps | `18000k` / `21600k` / `36000k` | ~684 MB |

Formula:
`estimatedBytes = ((videoBitrateKbps + effectiveAudioBitrateKbps) * 1000 / 8) * trimmedDurationSec * 1.03`
where `effectiveAudioBitrateKbps` is the probed source bitrate if audio stream-copy applies, or `256` if AAC re-encoding applies.

#### Stage 1: Sequential Clip Normalization
Each unique selected asset is normalized one at a time (preventing multi-4K decoder OOM on 8 GB laptops):
*   **Video clips:** Center-crop and scale to target 16:9 (`scale=W:H:force_original_aspect_ratio=increase,crop=W:H`), force `fps=30`, `format=yuv420p`, `setsar=1`, `settb=AVTB`, strip source audio (`-an`). Warn user in the UI if a local video's source resolution is below 720p before upscaling.
*   **Still images:** Render an 8-second 30 fps clip using FFmpeg `zoompan` matched to the active mood's pan/zoom curve.

#### Stage 2: Video Assembly & Audio Branching
Let `T = trimEndSec - trimStartSec` be the exact target duration and `D = crossfadeSec` (default `1.5s`):

*   **Single-Clip Repeat (`single-loop`):**
    *   If normalized clip length `L >= 2 * D + 1s` (at least `4s` for `1.5s` crossfade): split the normalized clip into tail (`[L - D, L]`) and body (`[0, L - D]`), overlap tail onto head with `xfade=transition=fade:duration=D:offset=0` to build one smooth self-crossfaded loop unit of length `L - D`. Tile that unit `ceil(T / (L - D))` times via FFmpeg's `concat` demuxer with `-c:v copy` and trim to exact length `T` (`-t T`), avoiding full 5-minute frame-by-frame re-encoding.
    *   If a user imports a very short local clip (`L < 2 * D + 1s`): apply a brief `0.3s` fade-in/fade-out loop unit before tiling so `xfade` never errors.
*   **Multi-Clip Flow (`multi-flow`):**
    *   Repeat the ordered normalized clip sequence until total overlapping length covers `T + (N - 1) * D`.
    *   Process `xfade` transitions in bounded chunks of at most `6` clips per FFmpeg run (writing each batch to scratch disk) to cap memory usage, then join batches with the `concat` demuxer (`-c:v copy`) and trim to exact length `T`.
*   **Audio Export Branching:**
    *   **Lossless Passthrough:** If `trimStartSec === 0`, `trimEndSec === durationSec`, `volumePercent === 100`, and `audio.codec` is `aac` or `mp3` -> pass `-c:a copy`.
    *   **Single-Pass Encode:** Otherwise, decode directly from `audio.sourcePath` once, apply `atrim=start=...:end=...,asetpts=PTS-STARTPTS,volume=<gain>` plus `alimiter=limit=0.98` whenever `volumePercent > 100`, and encode with `-c:a aac -b:a 256k -ar 48000`.
*   **Pre-Flight, Progress & Cancellation:**
    *   Verify free disk space in both the scratch directory and output destination is at least `2.5 * estimatedBytes` before starting.
    *   Parse `-progress pipe:1 -nostats -loglevel warning` (`out_time_us`) to report accurate percentage progress to the Renderer.
    *   Track all active FFmpeg PIDs in a Main-process registry. On cancel or app quit, send `SIGTERM` (escalating to `SIGKILL` after 3 seconds) and delete the job scratch folder.

## Alternatives Considered

### Alternative A: Hosted Backend Server with Centralized Stock & AI API Keys

*   **Pros**: Removes local compute and storage constraints, supports mobile devices cleanly, hides developer API keys from users, and enables server-side video rendering.
*   **Cons**: Requires recurring cloud compute, storage, bandwidth, and third-party API billing, plus user accounts, abuse protection, and privacy compliance for uploaded personal audio.
*   **Reason for Rejection**: Rejected by author: v1 requires strictly zero hosted infrastructure and zero ongoing developer API cost.

### Alternative B: Mobile Application (iOS / Android) in v1

*   **Pros**: Directly matches where many social-media creators record voice memos and songs.
*   **Cons**: Mobile OS sandboxes restrict long-running local FFmpeg background encoding, enforce strict RAM/thermal caps on 5-minute 1080p/4K renders, and exclude Electron/Node desktop tooling without paying for a backend server.
*   **Reason for Rejection**: Rejected by author: desktop-first execution avoids mobile runtime and memory constraints under the zero-server requirement.

### Alternative C: Full Multi-Track NLE & AI Chat Sidebar in v1

*   **Pros**: Matches professional editing tools (multiple video/audio layers, mid-clip surgery, prompt-driven timeline editing) for experienced creators.
*   **Cons**: Overwhelms the primary non-technical social-media audience, multiplies timeline sync and preview/export edge cases, and delays shipping the core audio-to-video workflow.
*   **Reason for Rejection**: Rejected by author: v1 focuses on a minimal single-track timeline (start/end trim and global volume) with mid-clip deletion and chat-prompted editing deferred to later versions.

### Alternative D: Offline Open-Source Text-to-Video Generation Models

*   **Pros**: Generates custom visuals without API keys or external stock-video hosts.
*   **Cons**: Current open-source models (such as Wan, LTX-Video, and CogVideoX) require 10–30+ GB of model weights and 8–24+ GB of dedicated GPU VRAM to generate only a few seconds of video slowly, exceeding consumer laptop hardware and the 4 GB local footprint cap.
*   **Reason for Rejection**: Rejected on technical grounds: infeasible on consumer CPU-only laptops and incompatible with the 4 GB storage budget.

### Alternative E: Remotion for Desktop Video Rendering

*   **Pros**: Renders React/CSS scenes directly with browser-based preview parity.
*   **Cons**: Captures 9,000+ frames for a 5-minute 1080p video via headless Chromium screenshots (high CPU/RAM usage and long render times), still requires FFmpeg underneath, bloats the desktop bundle, and carries commercial per-render licensing fees for teams of 4 or more people.
*   **Reason for Rejection**: Rejected on technical and licensing grounds: native LGPL FFmpeg handles cropping, looping, crossfades, and pan/zoom stills faster with lower memory usage and no commercial render-metering fees.

### Alternative F: Tauri Desktop Shell (instead of Electron)

*   **Pros**: Smaller base application binary (~15–30 MB shell before FFmpeg) and lower idle memory than Electron.
*   **Cons**: Relies on OS-provided WebViews (`WKWebView`, `WebView2`, `WebKitGTK`) that have fragmented H.264/AAC/WebM codec support (especially Linux `WebKitGTK`) and macOS `WKWebView` byte-range seeking issues over custom protocols, plus adds a second language stack (Rust + TypeScript) and mandatory preview-proxy transcoding.
*   **Reason for Rejection**: Rejected on technical grounds: Electron provides a single TypeScript stack and uniform Chromium preview decoding across macOS, Windows, and Linux while staying within the `< 250 MB` base installer budget.

### Alternative G: Non-Proprietary Electron `libffmpeg` with WebM Preview Proxies

*   **Pros**: Removes proprietary H.264/AAC decoding from the bundled Chromium binary.
*   **Cons**: Forces the LGPL FFmpeg sidecar to transcode imported H.264 stock clips and `.m4a` audio into temporary WebM/Opus preview proxies before playback, adding wait time on CPU-only laptops and consuming extra cache disk space.
*   **Reason for Rejection**: Rejected by author: standard prebuilt Electron binaries were chosen for immediate H.264/AAC preview playback, with codec patent review deferred until commercial scale.

### Alternative H: Local Speech-to-Text (`whisper.cpp`) and `NLLB-200` Translation as Mandatory v1 Defaults

*   **Pros**: Attempts automatic lyric/speech understanding and arbitrary free-text translation offline without user API keys.
*   **Cons**: Small Whisper models have high error rates on self-sung vocals and lower-resource languages such as Tamil; larger models require 1.5–3+ GB of disk and 2–4 GB of RAM and run slower than real time on CPU laptops. `whisper-large-v3-turbo` is unreliable for speech-to-English translation, and `NLLB-200` model weights are licensed `CC-BY-NC 4.0` (non-commercial). Literal lyric transcripts also map poorly to calm/ASMR background scenes.
*   **Reason for Rejection**: Rejected on technical, UX, and licensing grounds: replaced in v1 with statically localized mood/scene JSON files (~100 KB); optional Apache-2.0 local ML packs are deferred to v2.

### Alternative I: Live Uncurated Search Against Internet Archive & Wikimedia Commons

*   **Pros**: Keyless access to a large volume of public media without maintaining a curated list.
*   **Cons**: Returns noisy metadata, archival newsreels, broken/legacy codecs (`.ogv`, interlaced 4:3), slow or failing downloads, and mixed licenses (`CC-BY-NC`, `CC-BY-SA`, unverified uploads) that expose non-technical creators to YouTube Content ID claims and copyright strikes.
*   **Reason for Rejection**: Rejected on UX and legal grounds: replaced in v1 with a curated static index of verified `CC0` / Public Domain clips downloaded on demand with SHA-256 verification.

### Alternative J: Optional Read-Only Remote GitHub JSON Refresh for the CC0 Catalog

*   **Pros**: Allows replacing broken upstream URLs or adding curated CC0 clips between app releases with zero server cost.
*   **Cons**: Adds remote JSON fetch handling, schema-compatibility validation, host-allowlist pinning, and potential startup/network failure states.
*   **Reason for Rejection**: Rejected by author: v1 ships strictly with a static build-time CC0 catalog updated through app releases to keep the client simpler and avoid remote manifest management.

### Alternative K: Bundling `ffmpeg-static` (GPLv3) and `fluent-ffmpeg` (npm)

*   **Pros**: Fast initial npm setup with `libx264` software encoding included out of the box.
*   **Cons**: `ffmpeg-static` bundles GPLv3 binaries compiled with `libx264`/`libx265`, creating GPL license obligations for the entire application, and `fluent-ffmpeg` was officially archived/deprecated in May 2025.
*   **Reason for Rejection**: Rejected on licensing and maintenance grounds: replaced with verified LGPL-only FFmpeg binaries (using OS hardware H.264 encoders + LGPL `libvpx-vp9` fallback) invoked via a thin native `child_process.spawn` wrapper.

### Alternative L: Zero-Backend Static Web App (WebCodecs)

*   **Pros**: Zero installer friction and avoids macOS Gatekeeper ($99/yr notarization) and Windows SmartScreen signing costs.
*   **Cons**: Browser memory limits, inconsistent cross-browser WebCodecs H.264/AAC encoding support, lack of native FFmpeg format coverage (`.amr`, `.wma`, `.mkv`, `.flac` edge cases), and no reliable multi-gigabyte local clip caching.
*   **Reason for Rejection**: Rejected for v1 in favor of Electron + native LGPL FFmpeg for predictable 5-minute 1080p/4K rendering and broad consumer audio format support; remains a future option if desktop code-signing barriers block public adoption.

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Security & Privacy
*   **Local-Only Audio Processing:** User audio files never leave the local machine in v1. No analytics, crash pings, or telemetry servers exist.
*   **Untrusted Media Hardening:** Every user-imported or downloaded clip passes `ffprobe` allowlist validation (container/codec/stream limits) and runs under FFmpeg `-protocol_whitelist file,pipe` to prevent playlist SSRF or local-file exfiltration.
*   **Download Integrity:** Every remote clip in the bundled CC0 catalog includes an HTTPS URL and pinned `sha256` hash; downloaded files are written to a `.part` temp file, verified against `sha256`, and atomically renamed into the cache only on match.

### Performance, Memory & Storage Budget
*   **Baseline Hardware Target:** Consumer laptop with 4-core CPU, 8 GB RAM, integrated graphics (or CPU-only fallback), macOS 13+, Windows 10/11 (x64), or Ubuntu 22.04+ (x64).
*   **Latency Targets:**
    *   Cold app startup: <= 4 seconds.
    *   Audio import + waveform peak extraction (5-minute file): <= 2 seconds.
    *   Live dual-deck preview: >= 30 fps without audio drift (> 80 ms).
    *   5-minute 1080p export: <= 1.0x real-time (<= 5 min) with hardware encoding; single-clip repeat tiling <= 45 seconds after loop-unit synthesis; software fallback <= 2.5x real-time.
*   **Explicit 4 GB Local Footprint Budget:**

| Component | Maximum Budget | Notes |
| --- | --- | --- |
| Base Electron app + LGPL FFmpeg/FFprobe | `<= 180 MB` | Core runtime and media sidecars |
| Bundled offline CC0 starter loops (6 moods) | `<= 60 MB` | 6 short 8–10s 1080p loops (~8–10 MB each); combined installer stays `< 250 MB` |
| Curated CC0 index + static i18n JSON (`en`, `ta`, `sv`) | `< 5 MB` | Baked into app package |
| On-demand downloaded CC0 clip cache (LRU) | `<= 1.5 GB` | Automatic LRU eviction by last-used timestamp |
| Temporary render scratch headroom | `<= 2.25 GB` | Pre-checked before export; swept on finish/cancel/startup |
| **Total Managed Local Footprint** | **`<= 4.0 GB`** | Enforced via cache eviction and startup orphan cleanup |

### Licensing & Distribution
*   **FFmpeg Compliance:** Bundle verified LGPL-only FFmpeg/FFprobe binaries (compiled without `--enable-gpl`, excluding `libx264`/`libx265`) with bundled LGPL license text, build configuration flags, and source-offer notice.
*   **Dependencies:** Reuse `wavesurfer.js` (BSD-3-Clause) and standard Electron prebuilt binaries (with documented note that scaling to commercial distribution later requires reviewing Chromium's H.264/AAC patent licensing or switching to the non-proprietary `libffmpeg` build).
*   **Asset Licensing:** Bundled and indexed default clips are strictly `CC0` / `PublicDomain`; export UI includes a brief plain-language reminder that creators remain responsible for rights to their own uploaded audio.

### Observability, Persistence & Rollback
*   **Schema Versioning:** App settings (`settings.json`) and optional last-session auto-save (`session.json`) include `schemaVersion: 1`. Upgrades write a `.bak` backup before migrating; if an older binary encounters a higher `schemaVersion`, it warns the user and resets/opens read-only instead of crashing.
*   **Local Structured Logs & Diagnostics:** Main process writes rotating JSON-lines logs (5 files x 5 MB) tagged by `jobId`, automatically redacting user home paths and any future API keys. On failure (or via Help menu), users can click **Export Diagnostic Bundle** to generate a redacted `.zip` containing logs, OS/CPU/RAM/disk/encoder probe results, and the last sanitized FFmpeg command and stderr tail.
*   **Release Rollback:** Versioned standalone installers are published on GitHub Releases without forced destructive auto-updates, allowing users to downgrade cleanly to a prior version if a regression occurs.

### Future Improvements

*   **Optional BYOK Connections (v2):** Implement `VisualDiscoveryProvider` and `MetadataEnrichmentProvider` adapters for Pexels, Pixabay, Gemini, OpenAI, and Claude behind an optional "Connections / Extras" panel using Electron `safeStorage` (OS keychain), Main-process HTTP proxying, downsampled mono 16 kHz audio uploads (keeping OpenAI <= 25 MB and Gemini inline <= 20 MB), SHA-256 response caching to avoid repeat charges, per-upload consent toggles, and automatic Pexels/CC-BY YouTube attribution credits.
*   **Optional Downloadable Local ML Packs (v2):** Allow post-install downloads of Apache-2.0/MIT multilingual search-translation models (`MADLAD-400`, `OPUS-MT`, or quantized small GGUF models via `llama.cpp`) or `silero-vad`-gated `whisper.cpp` packs for spoken audiobooks, with SHA-256 verification and separate disk-budget disclosure.
*   **Mid-Clip Audio Splitting & Deletion (v2):** Add explicit time-range deletion with selectable ripple-delete (re-fitting video length) or silence-gap semantics and 10–20 ms splice micro-crossfades.
*   **Procedural Ambient Visuals & AI Timeline Chat (v2+):** Add lightweight WebGL/canvas ambient background generators (rain, bokeh, clouds) and prompt-driven timeline editing once the core v1 export workflow is validated.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

All v1 implementation work targets the greenfield repository at the project root using **Node.js 22 LTS**, **TypeScript 5.x (`strict: true`)**, **Electron (standard prebuilt binary)**, **React 19**, **Vite (`electron-vite`)**, **`electron-builder`**, **`wavesurfer.js` (BSD-3-Clause)**, **Zustand**, **Zod**, **Vitest**, and **Playwright**. No production code is generated in this design document; every file to create and its exact responsibility is enumerated below.

### Milestone Build Order (v1)
*   **M1 (Vertical Slice):** Root tooling, LGPL FFmpeg fetcher/verifier, shared contracts, `ffmpegRunner`, `encoderProbe`, `mediaProtocol`, `mediaIngestService`, single-loop `exportEngine`, minimal React dropzone + preview + export.
*   **M2 (Timeline & Multi-Clip Assembly):** `wavesurfer.js` `TimelineBar` (trim/volume/undo-redo), `DualDeckPreview` crossfade parity, Stage 1 clip normalization + still `zoompan`, Stage 2 6-clip batched `xfade`, audio stream-copy vs. AAC branching.
*   **M3 (Curated Catalog, Localization & Packaging):** `cc0-catalog.json` + 6 bundled offline starter loops, `catalogAndCacheService` (SHA-256 + LRU eviction), `en`/`ta`/`sv` static locales, `persistenceService`, `diagnosticsService`, full integration/E2E test suites, and cross-platform `electron-builder` packaging.

---

### Target Files to Create/Modify

#### Root Configuration, Build & Licensing

##### 1. `package.json` (Create)
*   **Type / Scope**: Node/Electron Project Manifest
*   **Proposed Changes**: Define scripts (`dev`, `build`, `typecheck`, `lint`, `test`, `test:integration`, `test:e2e`, `fetch:ffmpeg`, `validate:catalog`, `package:mac`, `package:win`, `package:linux`) and pin runtime (`react`, `react-dom`, `wavesurfer.js`, `zustand`, `zod`, `archiver`) and build/test dependencies (`electron`, `electron-vite`, `electron-builder`, `typescript`, `vitest`, `playwright`, `eslint`). Exclude `ffmpeg-static` and `fluent-ffmpeg`.

##### 2. `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json` (Create)
*   **Type / Scope**: TypeScript Compiler Configuration
*   **Proposed Changes**: Configure `strict: true` project references separating Main/Preload (`node` types), Renderer (`dom` types), and `src/shared/` contracts so Node APIs cannot be imported into Renderer code.

##### 3. `electron.vite.config.ts` (Create)
*   **Type / Scope**: Desktop Bundler Configuration
*   **Proposed Changes**: Configure Main (`src/main/index.ts`), Preload (`src/preload/index.ts`), and Renderer (`src/renderer/main.tsx`) build entries and externalize native Node/Electron modules.

##### 4. `electron-builder.yml` (Create)
*   **Type / Scope**: Cross-Platform Packaging Configuration
*   **Proposed Changes**: Configure `asar: true` builds for macOS (`.dmg` arm64/x64), Windows (NSIS `.exe` x64), and Linux (`.AppImage` x64). Map `resources/ffmpeg/${os}-${arch}/`, `resources/catalog/`, `resources/starter-loops/`, and `resources/licenses/` into `extraResources`. Enforce a build verification check keeping the base installer below `250 MB`.

##### 5. `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts` (Create)
*   **Type / Scope**: Static Analysis & Test Runner Configuration
*   **Proposed Changes**: Configure TypeScript/React ESLint rules (forbidding raw `ipcRenderer` in `src/renderer/`), Vitest unit/integration suites with coverage thresholds, and Playwright Electron E2E test execution.

##### 6. `scripts/fetch-lgpl-ffmpeg.mjs` (Create)
*   **Type / Scope**: Build-Time Media Binary Verification Script
*   **Proposed Changes**: Download pinned LGPL-only FFmpeg/FFprobe binaries per OS/architecture into `resources/ffmpeg/<platform>-<arch>/`, verify SHA-256 checksums, execute `ffmpeg -buildconf` to fail the build if `--enable-gpl`, `libx264`, or `libx265` appear, and write build flags plus LGPL notice to `resources/licenses/FFMPEG-LGPL.txt`.

##### 7. `scripts/validate-catalog.mjs` (Create)
*   **Type / Scope**: Build-Time Catalog Validation Script
*   **Proposed Changes**: Validate `resources/catalog/cc0-catalog.json` against the shared `VisualAsset` Zod schema. Fail CI if any entry lacks `licenseType` in `['CC0', 'PublicDomain']`, omits a pinned `sha256`, uses a non-HTTPS URL, has duration `< 4s`, or resolution `< 1280x720`.

##### 8. `README.md`, `LICENSE`, `resources/licenses/THIRD-PARTY-NOTICES.md` (Create)
*   **Type / Scope**: Documentation & Legal Notices
*   **Proposed Changes**: Document setup, build/test commands, plain-English launch guidance for unsigned macOS/Windows installers, LGPL FFmpeg source-offer notice, and BSD-3-Clause `wavesurfer.js` attribution.

---

#### Static Resources & Locales

##### 9. `resources/catalog/cc0-catalog.json` (Create)
*   **Type / Scope**: Bundled Curated Visual Index (`< 5 MB`)
*   **Proposed Changes**: Static JSON manifest listing verified `CC0` / `PublicDomain` calm and ASMR clips across all six moods (`calm-asmr`, `night-drive`, `rain-cozy`, `nature-drone`, `ocean-ambient`, `fireplace-warm`), each with `id`, `titleKey`, `moods`, `remoteUrl`, `sha256`, `durationSec`, `width`, `height`, `fps`, and `licenseType`.

##### 10. `resources/starter-loops/` (Create — 6 CC0 1080p Starter Loops, `<= 60 MB` total)
*   **Type / Scope**: Bundled Offline Default Media Assets
*   **Proposed Changes**: Store one verified `CC0` 1080p 30 fps H.264 ambient loop (8–10 seconds, ~8–10 MB each) per mood so every mood works immediately offline on first launch while keeping the combined base installer under `250 MB`.

##### 11. `src/shared/locales/en.json`, `src/shared/locales/ta.json`, `src/shared/locales/sv.json` (Create)
*   **Type / Scope**: Static Localization Bundles (`~100 KB` total)
*   **Proposed Changes**: Provide English, Tamil, and Swedish UI strings, mood/scene labels, preset names, offline/long-audio notices, and plain-English error messages with zero ML runtime overhead.

---

#### Shared Contracts & Pure Logic (`src/shared/`)

##### 12. `src/shared/types/models.ts` (Create)
*   **Type / Scope**: Domain Types & Zod Schemas
*   **Proposed Changes**: Define `MoodId`, `VisualAsset`, `ProjectTimelineIR` (`schemaVersion: 1`), `AppSettings` (`schemaVersion: 1`), `ExportPresetId`, `ExportProgressEvent`, `EncoderCapability`, `AudioIngestResult`, and structured `IpcError` schemas used across Main and Renderer.

##### 13. `src/shared/types/providers.ts` (Create)
*   **Type / Scope**: v2 Extension Seam Contracts
*   **Proposed Changes**: Define `VisualDiscoveryProvider` and `MetadataEnrichmentProvider` TypeScript interfaces so v2 BYOK and optional local ML adapters plug in without modifying timeline or export code.

##### 14. `src/shared/types/ipc.ts` (Create)
*   **Type / Scope**: Typed IPC Channel Registry
*   **Proposed Changes**: Declare exact channel names and request/response types (`media:importAudio`, `media:importLocalVisual`, `catalog:listByMood`, `catalog:ensureCached`, `export:estimate`, `export:start`, `export:cancel`, `export:progress`, `diagnostics:exportBundle`, `settings:load`, `settings:save`, `session:load`, `session:save`, `shell:openFileDialog`, `shell:revealInFolder`).

##### 15. `src/shared/constants/presets.ts` (Create)
*   **Type / Scope**: Export Presets, Mood Tables & Budget Constants
*   **Proposed Changes**: Define the three constrained-bitrate YouTube presets (`youtube-720p`, `youtube-1080p`, `youtube-4k`), `MOOD_CONFIGS` (crossfade and pan/zoom defaults), budget caps (`MAX_CACHE_BYTES = 1.5 GB`, `LONG_AUDIO_WARN_SEC = 900`, `DISK_HEADROOM_MULTIPLIER = 2.5`), and pure functions `estimateExportBytes(ir)` and `canStreamCopyAudio(ir)`.

---

#### Electron Main Process (`src/main/`)

##### 16. `src/main/index.ts` (Create)
*   **Type / Scope**: Application Entrypoint & Lifecycle Manager
*   **Proposed Changes**: Enforce single-instance lock, register the privileged `app-media://` scheme before app ready, create the sandboxed `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), run startup orphan scratch cleanup and `encoderProbe`, wire `mediaProtocol`, register IPC handlers, and terminate all active FFmpeg child PIDs cleanly on `before-quit`.

##### 17. `src/main/ipc/registerHandlers.ts` (Create)
*   **Type / Scope**: IPC Router & Validation Boundary
*   **Proposed Changes**: Bind every channel in `src/shared/types/ipc.ts`, validate incoming payloads with Zod, assign a `jobId` per operation, log start/completion/failure via `diagnosticsService`, and translate internal exceptions into actionable plain-English `IpcError` payloads.

##### 18. `src/main/services/mediaProtocol.ts` (Create)
*   **Type / Scope**: Custom Protocol Local Media Handler
*   **Proposed Changes**: Register the privileged `app-media://` custom scheme via `protocol.handle()` (zero localhost TCP ports) with a strict file-path allowlist (active project source/preview files, bundled starter loops, and cached CC0 clips), forwarding validated requests to `net.fetch(pathToFileURL(filePath).toString())` so Chromium handles HTTP `Range` scrubbing natively across OSes.

##### 19. `src/main/services/ffmpegRunner.ts` (Create)
*   **Type / Scope**: Native FFmpeg / FFprobe Subprocess Wrapper
*   **Proposed Changes**: Spawn bundled LGPL `ffmpeg` and `ffprobe` via `child_process.spawn`. Enforce `-protocol_whitelist file,pipe`, cap `-threads` to `max(1, cpuCount - 1)`, write filtergraphs to UTF-8 `-filter_complex_script` temp files (preventing Unicode path escaping bugs), parse `-progress pipe:1`, track active PIDs for `SIGTERM` -> 3s -> `SIGKILL` cancellation, and capture sanitized args + last 200 stderr lines for diagnostics.

##### 20. `src/main/services/encoderProbe.ts` (Create)
*   **Type / Scope**: Startup Hardware Encoder Detector
*   **Proposed Changes**: Run a fast 1-frame `nullsrc` test encode on startup across OS candidates (`h264_videotoolbox` on macOS; `h264_mf`, `h264_nvenc`, `h264_qsv`, `h264_amf` on Windows; `h264_vaapi`, `h264_nvenc` on Linux), falling back to LGPL `libvpx-vp9` in `.mp4`. Cache the ordered encoder list for runtime fallback during export.

##### 21. `src/main/services/mediaIngestService.ts` (Create)
*   **Type / Scope**: Audio & Local Media Importer
*   **Proposed Changes**: Probe imported audio (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, or `.mp4`/`.mov` extraction) and local video/image files via `ffprobe` allowlist validation. Stream mono 8 kHz PCM from FFmpeg to compute ~2,000 normalized peak buckets (`< 50 KB` JSON) off the UI thread, run read-only `ebur128` loudness scanning, and generate a temporary preview audio file only when the input codec is not natively playable by Chromium—leaving the source file untouched.

##### 22. `src/main/services/catalogAndCacheService.ts` (Create)
*   **Type / Scope**: Curated CC0 Catalog & LRU Download Cache
*   **Proposed Changes**: Implement `VisualDiscoveryProvider` for bundled starter loops, `cc0-catalog.json`, and local user media. Download selected `curated-remote` clips from the Main process over HTTPS with a descriptive `User-Agent` and exponential backoff into `.part` temp files, verify `sha256` before atomic rename, validate via `ffprobe`, and evict least-recently-used cached clips whenever disk usage exceeds `1.5 GB`.

##### 23. `src/main/services/exportEngine.ts` (Create)
*   **Type / Scope**: Two-Stage Deterministic Video Export Service
*   **Proposed Changes**:
    *   Check free disk space on both scratch and destination paths (`>= 2.5 * estimatedBytes`) before spawning FFmpeg.
    *   **Stage 1 (Sequential Normalization):** Normalize each unique clip one at a time to target preset 16:9 resolution (center-crop + scale), `fps=30`, `yuv420p`, `setsar=1`, `settb=AVTB`, `-an` (or 8-second `zoompan` clip for still images).
    *   **Stage 2 (Assembly & Audio Mux):** For `single-loop`, build one self-crossfaded loop unit (tail overlapped onto head by `D = crossfadeSec`, or `0.3s` fade-in/out fallback if `L < 2D + 1s`) and tile with `concat` `-c:v copy` trimmed to `T`. For `multi-flow`, process `xfade` in batches of at most `6` clips via `-filter_complex_script`, then concatenate losslessly. Apply audio branching (`-c:a copy` if unedited and `aac`/`mp3`, else single-pass `atrim` + `volume` + `alimiter` -> `aac -b:a 256k -ar 48000`) and `-movflags +faststart`.
    *   If the primary hardware encoder exits non-zero, log the failure and retry automatically with the `libvpx-vp9` software fallback.

##### 24. `src/main/services/persistenceService.ts` (Create)
*   **Type / Scope**: Versioned Settings, Session Auto-Save & Temp Sweeper
*   **Proposed Changes**: Read/write `settings.json` and `session.json` (`schemaVersion: 1`) using atomic temp-file rename and `.bak` backup-before-migrate. If a file has `schemaVersion > 1`, return a non-crashing warning state rather than overwriting it. Sweep orphaned `job-*` temp folders on app launch.

##### 25. `src/main/services/diagnosticsService.ts` (Create)
*   **Type / Scope**: Local Observability & Support Bundle Exporter
*   **Proposed Changes**: Maintain rotating JSON-lines logs (`5 x 5 MB`) with `jobId` correlation and regex redaction for home paths and future API tokens. Implement `exportDiagnosticBundle(outputZipPath)` packaging redacted logs, OS/CPU/RAM/disk/encoder probe metadata, and the last failed FFmpeg command/stderr tail.

---

#### Preload Bridge (`src/preload/`)

##### 26. `src/preload/index.ts` (Create)
*   **Type / Scope**: Sandboxed IPC Preload Script
*   **Proposed Changes**: Expose a frozen `window.creatorApi` object via `contextBridge.exposeInMainWorld` wrapping strictly the typed IPC channels from `src/shared/types/ipc.ts` (including unsubscribe handles for `export:progress` events).

---

#### Renderer UI (`src/renderer/`)

##### 27. `src/renderer/main.tsx` & `src/renderer/App.tsx` (Create)
*   **Type / Scope**: Root React Application & Layout Shell
*   **Proposed Changes**: Initialize static i18n context (`en`/`ta`/`sv` switcher), restore last session if valid, render the single-screen instant-draft workspace (dropzone -> preview + mood gallery -> single-track timeline -> export drawer), and display plain-English error banners with a one-click **Export Diagnostic Bundle** button.

##### 28. `src/renderer/store/projectStore.ts` (Create)
*   **Type / Scope**: Client State & Undo/Redo Store (Zustand)
*   **Proposed Changes**: Manage `ProjectTimelineIR`, a 50-step Undo/Redo history stack for trim/volume/visual edits, active download states, and export progress state. Automatically recalculate effective visual duration whenever `trimStartSec` or `trimEndSec` changes.

##### 29. `src/renderer/components/AudioDropzone.tsx` (Create)
*   **Type / Scope**: Audio Import Component
*   **Proposed Changes**: Drag-and-drop and file-picker intake for consumer audio and `.mp4`/`.mov` files, plain-English reassurance that the original file is never modified, non-blocking warning banner when duration exceeds 15 minutes, and non-intrusive loudness/clipping advisory badge from `ebur128`.

##### 30. `src/renderer/components/MoodAndVisualPicker.tsx` (Create)
*   **Type / Scope**: Visual Discovery & Assembly Controls
*   **Proposed Changes**: Display localized mood cards across the six moods, separated clearly into **Built-in (works offline)**, **Online library (requires internet)**, and **Import your own video/photo**. Show plain-English asset badges ("Video", "Moving Photo"), a low-resolution warning badge if a local video is below 720p, a toggle between **Repeat one scene smoothly** (`single-loop`) and **Flow through multiple scenes** (`multi-flow`), and a simple ordered clip strip.

##### 31. `src/renderer/components/DualDeckPreview.tsx` (Create)
*   **Type / Scope**: Real-Time 16:9 Composited Video Preview
*   **Proposed Changes**: Render two stacked, muted HTML5 `<video>` elements (`Deck A` and `Deck B`, plus `<img>` pan/zoom CSS animation for local still photos) synchronized to the audio playback clock via `requestAnimationFrame`. Pre-seek the standby deck before clip/loop boundaries and apply CSS opacity crossfade matching `crossfadeSec` with exact 16:9 `object-fit: cover` framing.

##### 32. `src/renderer/components/TimelineBar.tsx` (Create)
*   **Type / Scope**: Single-Track Audio Waveform & Basic Controls
*   **Proposed Changes**: Mount `wavesurfer.js` with the Regions plugin fed directly by the cached `< 50 KB` FFmpeg peaks JSON (zero renderer PCM decoding). Provide start/end trim handles, play/pause/scrub controls, global volume slider (`0%–200%`), and Undo/Redo buttons.

##### 33. `src/renderer/components/ExportDrawer.tsx` (Create)
*   **Type / Scope**: Goal-Based Export Panel
*   **Proposed Changes**: Present the three plain-English YouTube presets (`720p`, `1080p`, `4K`) showing live estimated MB from `estimateExportBytes()`, display audio copyright reminder copy, show cancellable progress bar during render, and render a **Reveal in Finder / Explorer** button upon completion.

---

#### Automated Test Suites (`tests/`)

##### 34. `tests/unit/presets.test.ts` (Create)
*   **Type / Scope**: Unit Tests (Vitest)
*   **Proposed Changes**: Verify `estimateExportBytes()` accuracy across presets and durations, `canStreamCopyAudio()` branching rules (codec compatibility + edit state), and 4 GB storage cap constants.

##### 35. `tests/unit/exportGraph.test.ts` (Create)
*   **Type / Scope**: Unit Tests (Vitest)
*   **Proposed Changes**: Verify FFmpeg argument and `-filter_complex_script` generation for `-protocol_whitelist file,pipe`, Unicode paths (Tamil/Swedish/spaces), single-loop normal (`>= 4s`) and short-clip (`< 4s`) fallback math, 6-clip chunked `xfade` batching, and `atrim`/`volume`/`alimiter` audio filter chains.

##### 36. `tests/unit/catalogAndPersistence.test.ts` (Create)
*   **Type / Scope**: Unit Tests (Vitest)
*   **Proposed Changes**: Verify SHA-256 verification failure rejection, atomic `.part` rename, LRU eviction above `1.5 GB`, `schemaVersion` `.bak` migration, newer-schema non-crashing warning, and diagnostic log redaction.

##### 37. `tests/integration/ffmpegPipeline.test.ts` (Create)
*   **Type / Scope**: Integration Tests (Vitest + Real LGPL FFmpeg)
*   **Proposed Changes**: Execute real LGPL FFmpeg subprocesses on small synthetic test fixtures (`.mp3`, `.wav`, `.m4a`, Unicode filename, mixed-FPS/aspect-ratio clips, still image). Assert: `ffmpeg -buildconf` contains zero GPL encoders; output duration matches trimmed audio within `+/- 100 ms`; unedited AAC/MP3 uses stream copy while edited/WAV encodes `256 kbps AAC-LC`; actual exported size stays within `+/- 15%` of `estimateExportBytes()`; mid-export cancellation terminates the child PID and deletes scratch files.

##### 38. `tests/e2e/cujs.spec.ts` (Create)
*   **Type / Scope**: End-to-End Desktop Tests (Playwright Electron)
*   **Proposed Changes**: Automate CUJ 1 through CUJ 4 in a real Electron window: Tamil locale switch + Unicode `.m4a` instant draft, `<video>`/`<audio>` `app-media://` byte-range seeking check, and export; multi-clip + local photo assembly; trim + volume + undo/redo verifying the original audio file hash is unchanged on disk; offline mode fallback, >15-minute duration warning, and diagnostic `.zip` bundle creation.

---

### Verification Plan

*   **LGPL Binary & Catalog Gate**: `npm run fetch:ffmpeg` (verifies SHA-256 and zero GPL flags in `ffmpeg -buildconf`) and `npm run validate:catalog` (validates `cc0-catalog.json` schema and CC0/PublicDomain allowlist).
*   **Type Check & Build**: `npm run typecheck` (`tsc --noEmit` across node/web projects) and `npm run build` (`electron-vite build`).
*   **Static Analysis & Linting**: `npm run lint` (`eslint .` with zero warnings).
*   **Unit Tests & Coverage**: `npm run test` (`vitest run --coverage`), requiring `>= 85%` branch coverage across `src/shared/` and `src/main/services/`.
*   **Real-FFmpeg Integration Tests**: `npm run test:integration` verifying duration parity (`+/- 100 ms`), audio stream-copy vs. AAC branching, file-size estimate accuracy (`+/- 15%`), Unicode paths, and cancel/cleanup behavior.
*   **End-to-End Desktop Tests**: `npm run test:e2e` (Playwright Electron) verifying CUJ 1–4 across offline and online-mocked conditions.
*   **Packaging & Size Gate**: `npm run package:mac` / `package:win` / `package:linux` verifying the base installer stays `< 250 MB` and includes `resources/licenses/FFMPEG-LGPL.txt`.

--------------------------------------------------------------------------------

*Drafted with EGM*
