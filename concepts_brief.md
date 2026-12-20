# Audio-to-Video Creator (Desktop)

* **Author:** charles-ascentic
* **Date:** 2026-12-19

## Overview

Audio-to-Video Creator is a zero-server, cross-platform desktop application for non-technical creators who only use social media and do not know video editing tools such as Premiere, After Effects, or CapCut. These users record or collect audio files—such as self-sung songs, audiobooks, or voice notes in any language (for example, English, Tamil, or Swedish)—and want to turn roughly 5-minute tracks into calm or ASMR-style videos (such as long drives, drone footage, or ambient nature scenes) ready to upload to YouTube.

The core promise is a zero-cost, low-friction workflow: drop an audio file, pick a mood or visual style, get matched visuals automatically cropped, looped, or crossfaded to the exact length of the audio, make optional basic edits on a simple single-track timeline, and export a YouTube-ready video. The application runs locally on the user's computer with no hosted backend and no developer-paid API keys. An optional bring-your-own-key (BYOK) path lets more technical users connect personal AI or stock-video provider keys on a per-upload basis without exposing beginners to setup friction.

## Analysis

### Goldfish Reviewer Status

| Reviewer Lens | Status |
| --- | --- |
| `egm-design` (Hostile Design Critic) | completed |
| `egm-codebase-details` (Technical & Library Auditor) | completed |
| `egm-zoom-out` (Skeptical Architect / YAGNI) | completed |
| `egm-comprehension` (Naive Reader / UX) | completed |
| `egm-implementation-readiness` (Tech Lead) | completed |
| `egm-structural` (Document Architect) | completed |
| `egm-inventive-catalyst` (TRIZ / Contradictions) | completed |

---

### Core Contradictions & Inventive Resolutions

#### 1. Zero Server + Zero User API Keys + Bounded Local Size vs. Reliable Calm/ASMR Visuals
* **Contradiction:** Relying on live keyless search against Internet Archive or Wikimedia Commons returns noisy metadata, vintage archival footage, inconsistent aspect ratios, broken codecs (`.ogv`, legacy `.avi`), rate limits, and mixed copyright licenses. Conversely, bundling gigabytes of stock videos inside the installer exceeds platform installer limits (2 GB cap on Windows NSIS and GitHub Releases) and repeats identical clips across users, risking YouTube "Reused Content" issues.
* **Inventive Resolution (Preliminary Action + Lazy Caching + Beforehand Cushioning):**
  * Ship a compact (<5 MB) build-time curated index of verified CC0 / Public Domain calm and ASMR clips tagged with mood, aspect ratio, resolution, loop quality, and license metadata.
  * Treat remote clips as on-demand cached downloads (fetched only when previewed or selected, managed under an LRU cache cap) rather than bundling gigabytes upfront.
  * Pair the curated catalog with a small set of bundled offline starter loops, optional local user media import ("Use my own video or photo"), and lightweight animated stills (slow pan/zoom) or procedural backgrounds so offline usage or upstream link failures still produce usable visuals.
* **Secondary Trade-offs:** Remote public-domain URLs rot over time and need periodic link verification ahead of releases. On-demand caching requires disk quota checks and clear "Built-in (offline)" vs. "Online library" labels.
* **Ideal Final Result:** Visual selection works immediately offline against a curated local index of copyright-safe calm scenes, downloading only chosen clips on demand with zero server compute, zero API keys, and zero off-mood search results.

#### 2. Multilingual Audio & Search Understanding vs. Small Footprint and Consumer Laptop Speed
* **Contradiction:** Running local multilingual speech recognition (Whisper `medium` or `large-v3`) plus translation or summarization within a 4 GB budget fails on consumer CPU-only laptops: models consume 1.5–3 GB of disk and 2–4 GB of RAM, run slower than real time on CPU, and produce high error rates on self-sung vocals and lower-resource languages such as Tamil. Additionally, `whisper-large-v3-turbo` is unreliable for speech-to-English translation, `NLLB-200` weights carry a non-commercial `CC-BY-NC 4.0` license, and literal lyric transcripts rarely map to good calm/ASMR footage.
* **Inventive Resolution (Extraction + Inversion + Segmentation):**
  * Decouple v1 default visual discovery from speech-to-text. Keep audio handling language-agnostic for media processing, and use fast local acoustic analysis (tempo, loudness envelope, silence boundaries via FFmpeg/DSP in under a second) to guide clip pacing and transition timing.
  * Invert multilingual search: provide a visual mood and scene gallery (e.g., Rain, Night Drive, Ocean, Forest, Fireplace) whose labels are localized via static JSON translation files (~100 KB, zero ML overhead), so speakers of Tamil, Swedish, or English can browse natively on any laptop.
  * If free-text multilingual search or local transcription is added later, ship it as an optional, post-install downloadable model pack using an Apache-2.0 / MIT model (such as a quantized `llama.cpp` small multilingual model or `MADLAD-400` / `OPUS-MT`, never `NLLB-200`), or reserve audio-content understanding strictly for opt-in BYOK mode.
* **Secondary Trade-offs:** Without ASR or BYOK AI, the app cannot automatically infer specific lyrical nouns (such as "midnight train") from audio alone; users pick or search their visual theme manually.
* **Ideal Final Result:** The app runs fast on low-end laptops with zero mandatory ML downloads, supports creators in any language through a localized visual mood picker and fast acoustic pacing, and keeps heavy AI models strictly opt-in.

#### 3. Untouched Original Audio vs. Timeline Editing (Delete, Trim, Volume)
* **Contradiction:** Preserving original audio bit-for-bit (`-c:a copy`) fails when users upload formats incompatible with YouTube MP4 containers (such as uncompressed PCM `.wav`, `.flac`, `.ogg`, or phone `.3gp`/`.amr`) and is mathematically impossible whenever a user trims, deletes a segment, or adjusts volume.
* **Inventive Resolution (Non-Destructive EDL + Dynamic Export Branching):**
  * Treat the imported audio file as strictly read-only on disk and represent all timeline edits in a separate non-destructive Edit Decision List (EDL) JSON structure.
  * Branch at export time: use lossless stream copy (`-c:a copy`) when zero timeline edits exist and the source codec is MP4-compatible (AAC/MP3); otherwise run a single-pass transparent encode directly from the original file (e.g., 256–320 kbps AAC-LC at 48 kHz, with 10–20 ms micro-crossfades at cut boundaries to prevent clicks and peak limiting when gain exceeds 100%).
  * Extract lightweight waveform peaks (<50 KB) via a streaming FFmpeg subprocess on import instead of `AudioContext.decodeAudioData()`, preventing out-of-memory crashes on long recordings.
* **Secondary Trade-offs:** Maintaining two export audio paths (stream copy vs. filtergraph encode) requires automated A/V sync parity tests.
* **Ideal Final Result:** Source audio files are never altered on disk; unedited compatible tracks pass through unchanged, and edited tracks undergo at most one high-quality render pass.

#### 4. Fast 5-Minute Crossfaded Video Export vs. Live Preview Parity (FFmpeg vs. Remotion)
* **Contradiction:** Remotion gives browser-native preview parity, but it captures 9,000+ frames via headless Chromium, runs very slowly on consumer laptops, adds heavy runtime bloat, and enforces commercial rendering fees for teams of 4+ people. Conversely, chaining 20–40 raw clips into a single FFmpeg `xfade` filtergraph causes timebase mismatch errors and out-of-memory crashes on 8 GB laptops, while naive looping produces visible jump cuts and FFmpeg's `reverse` filter buffers gigabytes of uncompressed frames in RAM.
* **Inventive Resolution (Shared Timeline IR + Segmented Render + Self-Crossfaded Loop Unit):**
  * Drop Remotion for v1 and commit to native FFmpeg invoked as an isolated subprocess.
  * Define a minimal JSON Timeline Intermediate Representation (IR) that drives both a lightweight dual-deck (`A`/`B`) HTML5 `<video>` + Web Audio preview and the deterministic FFmpeg export pipeline.
  * Pre-normalize each selected clip sequentially to a uniform frame rate (e.g., 30 fps CFR), target resolution (16:9), `yuv420p`, `setsar=1`, and uniform timebase (`settb=AVTB`), stripping background audio from stock clips by default.
  * For single-clip repeat, synthesize one self-crossfaded loop unit (overlapping tail onto head) and tile it across the full audio length using FFmpeg's `concat` demuxer with stream copy (`-c copy`), cutting 5-minute render times sharply. For multi-clip sequences, batch `xfade` operations in small chunks (5–8 clips) and concatenate losslessly.
* **Secondary Trade-offs:** Dual preview (WebView) and export (FFmpeg) engines can show subtle timing or color-space differences and need parity calibration tests. Self-crossfade looping requires source clips longer than twice the crossfade duration (for example, >= 6 seconds).
* **Ideal Final Result:** Creators preview smooth crossfades interactively without lag, and 5-minute YouTube videos export reliably on 8 GB laptops without memory spikes.

#### 5. Non-Technical Simplicity vs. Timeline Controls, BYOK Keys, and Export Options
* **Contradiction:** Showing an empty NLE timeline, raw encoding parameters (codec, CRF, bitrate), and per-upload API key prompts recreates the complexity that makes beginners quit CapCut or Premiere.
* **Inventive Resolution (Inverted Instant-Draft Flow + Progressive Disclosure):**
  * Invert the flow from "configure then build" to "drop audio -> instant playable calm draft." On audio import, automatically pair a default calm visual matched to the track length and open a live preview.
  * Keep the single-track timeline (preview, trim/cut, volume, undo/redo) directly below the preview as an optional refinement area with clear reassurance that the original audio file is untouched.
  * Remove BYOK completely from onboarding and from the upload flow unless a user actively configures a key under an optional "Connections / Extras" panel. Replace technical codec presets with 2–3 goal-based YouTube targets ("Standard YouTube 1080p", "Smaller File 720p", "High Detail 4K") showing estimated file size and render time.
* **Secondary Trade-offs:** Auto-populating a draft requires fast one-click visual swapping so users do not feel locked into the default choice.
* **Ideal Final Result:** Dropping an audio file produces a playable, export-ready calm YouTube video in seconds with zero configuration; timeline edits, BYOK connections, and export tuning stay out of the way until needed.

---

### Consolidated Technical, Legal & Operational Risks to Resolve Before Drafting

1. **Persona Split & BYOK Scope (Blocker):** Supporting 5 external BYOK providers (Gemini, Claude, OpenAI, Pexels, Pixabay) in v1 multiplies error handling, API drift, and onboarding confusion for a primary audience that does not use developer APIs. Critically, **Claude does not accept native audio input**, **OpenAI Whisper caps audio uploads at 25 MB** (a 5-minute stereo WAV is ~52 MB and must be downsampled to mono 16 kHz before upload), and **Gemini inline audio caps at 20 MB** (requiring Files API upload and cleanup). All BYOK requests must run through the desktop backend process (to avoid WebView CORS blocks), store keys in the OS keychain (`safeStorage` / `keyring`), cache AI responses locally by audio SHA-256 to prevent duplicate charges on retries, and obey Pexels attribution and Pixabay 24-hour cache limits.
2. **FFmpeg GPL/LGPL & Codec Patent Compliance (Blocker):** `ffmpeg-static` on npm bundles GPLv3 binaries with `libx264`/`libx265`. Shipping it inside a non-GPL desktop app violates the GPL. Either ship an **LGPL-only FFmpeg build** prioritizing OS hardware encoders (`h264_videotoolbox` on macOS, `h264_mf` on Windows, `h264_vaapi`/`h264_nvenc` on Linux) with royalty-free YouTube-native software fallbacks (`libsvtav1`/`libvpx-vp9` or runtime-fetched Cisco `libopenh264`), or distribute the app under GPL-compatible terms with full source-offer compliance. Do not use `fluent-ffmpeg` (archived May 2025); write a small native subprocess wrapper instead.
3. **Desktop Runtime, Preview Codecs & Code-Signing Tax (Blocker):**
   * **Tauri** produces smaller installers, but OS WebViews fragment video codec support (Linux `WebKitGTK` lacks H.264/AAC plugins; macOS `WKWebView` rejects `.ogv` and breaks seeking over custom `asset://` protocols unless served via an embedded localhost HTTP `206 Partial Content` server + FFmpeg preview proxy transcoding).
   * **Electron** provides uniform Chromium playback and a single TypeScript stack (~150–250 MB shell), though shipping Electron's proprietary-codec `libffmpeg` carries H.264/AAC patent considerations (non-proprietary `libffmpeg` supports WebM/VP9/Opus/AV1).
   * **Distribution cost vs. zero-cost constraint:** Unsigned desktop installers trigger macOS Gatekeeper ($99/yr Apple Developer Program for notarization) and Windows SmartScreen warnings that block non-technical users. A zero-backend static web app using WebCodecs is worth weighing if avoiding desktop signing fees is a hard requirement.
4. **YouTube Copyright Safety & Untrusted Media Hardening (Blocker):** Keyless sources (Internet Archive, Wikimedia Commons) mix CC0, CC-BY, CC-BY-SA, CC-BY-NC, and unverified uploads. Every `VisualAsset` must store immutable `source`, `license_type`, and `attribution_text` fields; keyless discovery must enforce a strict CC0/Public Domain allowlist (or generate a one-click copyable YouTube `credits.txt` for CC-BY). All external media must be probed with `ffprobe` (format/codec/resolution allowlist) and processed with FFmpeg `-protocol_whitelist file,pipe` to block playlist SSRF and decompression bombs.
5. **Timeline State Machine & Export File-Size Precision (Major):**
   * Mid-clip audio deletion vs. start/end trimming must have explicit rules (silence gap vs. ripple delete, automatic video re-fit to audio duration, muted stock video audio by default, support for common mobile formats `.m4a`, `.ogg`, `.opus`, `.mp3`, `.wav`, and audio extraction from `.mp4`/`.mov`).
   * Pass FFmpeg filtergraphs via UTF-8 `-filter_complex_script` files (and sanitize temp paths) so non-ASCII Tamil/Swedish filenames do not fail on Windows.
   * Pre-export file-size estimation is inaccurate under CRF encoding (high-motion rain/water vs. static scenes vary 5–10x). Use constrained target-bitrate encoding (`-b:v` + `-maxrate`/`-bufsize`) for deterministic MB estimates, or display an explicit estimated size range for CRF presets.
   * Enforce a clear duration guardrail (for example, warning above 15 minutes with estimated render time and required free scratch disk space >= 2.5x output size).
6. **Zero-Backend Observability, Schema Versioning & Footprint Budget (Major):**
   * With no hosted server, debugging crashes requires local structured JSON-lines ring-buffer logs (redacting all API keys), FFmpeg `-progress pipe:1` parsing, startup orphan-temp and subprocess cleanup, and a one-click "Export Diagnostic Bundle" zip for user bug reports.
   * Keep the base installer under 250 MB and allocate the 4 GB cap across base runtime, optional downloaded media/model packs (SHA-256 verified, atomic rename), and scratch disk space. Add `schema_version` to all persisted settings/project files with backup-before-migrate rules.
   * Reuse **`wavesurfer.js`** (BSD-3-Clause) for timeline waveforms rather than building canvas rendering from scratch.

---

## Goals vs. Non-Goals

### In-Scope Goals (Proposed v1 Core MVP)
* Cross-platform desktop app (single chosen shell: Electron or Tauri) with zero hosted backend and zero ongoing developer API spend.
* Language-agnostic audio import supporting common consumer and phone formats (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus audio extraction from `.mp4`/`.mov`) targeting ~5-minute tracks (with upfront warnings for longer audiobooks).
* Zero-key default visual discovery using a localized mood/scene picker, a curated CC0/Public Domain ambient catalog with lazy on-demand caching, small offline starter loops, and local user video/image import.
* Single-clip smooth repeat (self-crossfaded loop) and multi-clip assembly with automatic 16:9 cropping, frame-rate normalization, and crossfade transitions matched to audio length via native FFmpeg.
* Simple single-track video + single-track audio timeline with live preview, waveform display (extracted via FFmpeg peaks), non-destructive basic edits (select, trim/delete with defined ripple/gap behavior, volume adjustment, undo/redo), and automatic untouched audio passthrough when unedited and container-compatible.
* Goal-based YouTube export presets with file-size estimation, disk-space pre-checks, cancellable progress, attribution text export (if CC-BY assets are enabled), and local diagnostic bundle export.

### Planned v2 Extensions (Interface-Ready, Deferred from v1 unless explicitly pulled in)
* Optional BYOK connections behind a settings panel (stock providers such as Pexels/Pixabay and AI providers such as Gemini/OpenAI/Claude behind capability-specific adapters, with OS keychain storage, downsampled audio upload, response caching, and opt-in consent).
* Optional post-install downloadable local ML packs (Apache-2.0 multilingual search translation or gated `whisper.cpp` + `silero-vad` transcription for spoken audiobooks).
* Procedural / WebGL ambient visual generators and animated still image packs.
* AI chat sidebar and prompt-driven timeline editing.

### Out-of-Scope Non-Goals
* Mobile applications (iOS / Android).
* Hosted backend servers, centralized API proxies, user accounts, or paid subscription infrastructure.
* Local open-source text-to-video generation models.
* Full multi-track non-linear video editing (multiple video/audio layers, keyframing, color grading, complex compositing).
* Remotion-based Chromium video rendering.

---

## Alternatives Weighed

| Alternative | Disposition | Reason |
| --- | --- | --- |
| Hosted backend server with centralized stock/AI API keys | Rejected by author | Author requires strictly zero hosted infrastructure and zero ongoing developer API cost for v1. |
| Mobile app (iOS / Android) in v1 | Rejected by author | Deferred to focus on desktop where local FFmpeg execution and storage are practical. |
| Full multi-track NLE with AI chat sidebar in v1 | Rejected by author | Too complex for a social-media-only audience; deferred to later phases in favor of a simple single-track timeline. |
| Offline open-source text-to-video models (Wan, LTX-Video, CogVideoX) | Rejected on technical grounds | Requires 10–30+ GB of weights and 8–24+ GB dedicated GPU VRAM; unusable on typical consumer laptops and exceeds the 4 GB budget. |
| Remotion for desktop video rendering | Rejected on technical & licensing grounds | Requires headless Chromium frame-by-frame capture (slow, high RAM for 5-minute 1080p video), still requires FFmpeg underneath, and introduces commercial render fees for teams of 4+. |
| Local `NLLB-200` for multilingual translation | Rejected on licensing grounds | Model weights are licensed `CC-BY-NC 4.0` (non-commercial); incompatible with potential future commercial distribution. |
| Local `whisper.cpp` ASR as mandatory v1 default | Rejected on technical/UX grounds | Small models have very high error rates on self-sung songs and languages like Tamil; larger models consume 1.5–3+ GB and run slowly on CPU-only laptops while rarely producing good ambient visual queries. |
| Live uncurated Internet Archive / Wikimedia Commons search as primary default | Rejected on UX & legal grounds | High risk of empty/off-mood results, broken codecs (`.ogv`), slow downloads/outages, and mixed licenses (`CC-BY-NC`, `CC-BY-SA`, unverified uploads) that trigger YouTube Content ID claims. |
| `ffmpeg-static` (npm) & `fluent-ffmpeg` (npm) | Rejected on licensing & maintenance grounds | `ffmpeg-static` bundles GPLv3 binaries (`libx264`); `fluent-ffmpeg` was officially archived/deprecated in May 2025. |
| Zero-backend static Web App (WebCodecs) instead of Desktop App | Open alternative to weigh | Eliminates macOS/Windows code-signing costs ($99–$300/yr) and installer friction, at the trade-off of browser memory/codec limits and no native FFmpeg fallback. |

---

## Key Decisions & Staging for Next Steps

The following six decisions are locked in based on the Goldfish review consensus and carried forward into `/egm-draft`:

1. **v1 Scope — Zero-Key Default First, BYOK & Local ML in v2:** v1 ships strictly with the zero-key default path: a compact (<5 MB) curated index of verified CC0 / Public Domain calm and ASMR clips downloaded on demand, a small pack of bundled offline starter loops, a statically localized visual mood/scene gallery (~100 KB), and local user video/image import. Visual and metadata discovery sit behind provider-agnostic interfaces (`VisualDiscoveryProvider` / `MetadataEnrichmentProvider`) so optional BYOK connections (Pexels, Pixabay, Gemini, OpenAI, Claude) and optional post-install Apache-2.0 local ML packs plug into v2 without reworking v1.
2. **Desktop Shell — Electron (v1):** v1 uses **Electron** (TypeScript + React) to guarantee uniform Chromium media preview across macOS, Windows, and Linux without building Tauri's embedded localhost HTTP range-streaming server and per-OS WebView codec workarounds. Unsigned open-source installers are accepted for initial testing with plain-language launch instructions; paid macOS notarization / Windows code signing (or evaluating a static WebCodecs web build) is deferred until broad public distribution.
3. **Rendering & FFmpeg Licensing — LGPL-Only FFmpeg Subprocess:** Remotion is dropped. v1 bundles a verified **LGPL-only FFmpeg** binary invoked strictly as an isolated child process via a thin native subprocess wrapper (no `ffmpeg-static`, no archived `fluent-ffmpeg`). Exports probe and prefer OS hardware H.264 encoders (`h264_videotoolbox`, `h264_mf`, `h264_vaapi`/`h264_nvenc`) with royalty-free YouTube-native software fallback (`libvpx-vp9` / `libsvtav1` or runtime-fetched Cisco `libopenh264`), accompanied by full LGPL notices.
4. **v1 Timeline & Audio Edit Semantics:** Single video track + single audio track using `wavesurfer.js` (BSD-3-Clause) fed by streaming FFmpeg peak arrays (never `AudioContext.decodeAudioData()`). v1 audio editing is scoped to **non-destructive start/end trim + global track volume (0%–200% with peak limiting) + undo/redo**, with mid-clip range deletion deferred to v2. Stock clip audio is muted by default and the video track automatically refits to trimmed audio length. Export uses lossless `-c:a copy` when zero edits exist and the source codec is MP4-compatible (AAC/MP3), and single-pass 256 kbps AAC-LC (48 kHz) directly from the untouched original file otherwise.
5. **Export Presets, File-Size Estimator & Safety Guardrails:** Three plain-English YouTube presets (*Smaller File 720p*, *Standard YouTube 1080p*, *High Detail 4K* at 30 fps, `yuv420p`, `-movflags +faststart`) using constrained target bitrate (`-b:v` + `-maxrate`/`-bufsize`) so pre-export MB estimates stay deterministic within ~10%. Includes a non-blocking warning above 15 minutes of audio, pre-export free disk check (>= 2.5x estimated output size), UTF-8 `-filter_complex_script` handling for non-ASCII paths, FFmpeg `-protocol_whitelist file,pipe` hardening, local redacted ring-buffer logs, orphan subprocess/temp cleanup, and one-click "Export Diagnostic Bundle".
6. **UI Localization & 4 GB Local Footprint Budget:** Externalize UI labels and mood/scene categories into static JSON i18n bundles (starting with English, Tamil, and Swedish mood labels) requiring zero local ML. Allocate the 4 GB cap explicitly: base Electron app + LGPL FFmpeg <= 250 MB (base installer <250 MB), bundled offline CC0 starter loops <= 250 MB, LRU on-demand clip cache <= 1.5 GB, and remaining headroom reserved for temporary render scratch space. All persisted settings and project files include `schema_version` with backup-before-migrate handling.

### Risk-First Milestone Staging (for `/egm-draft`)
* **M1 (Vertical Slice):** Electron shell + LGPL FFmpeg sidecar + audio import (common consumer/phone formats + streaming FFmpeg peak extraction) + 1 bundled CC0 ambient loop + single-clip self-crossfade export to YouTube MP4.
* **M2 (Timeline & Multi-Clip Assembly):** `wavesurfer.js` single-track timeline + dual-deck preview parity + sequential clip normalization and chunked `xfade` + non-destructive trim/volume EDL + audio stream-copy/re-encode branching.
* **M3 (Curated Discovery & Packaging):** Compact curated CC0 ambient index + localized mood/scene gallery + lazy on-demand cache with LRU eviction and SHA-256 verification + local user clip/photo import + goal-based export presets + diagnostic bundle export + OS packaging.
* **M4 (v2 Extensions):** Optional BYOK provider plugins (OS keychain, main-process HTTP proxy, downsampled audio upload, SHA-256 response cache, attribution output), mid-clip range deletion, and optional post-install Apache-2.0 local ML packs.
