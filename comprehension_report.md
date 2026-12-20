# Comprehension Report — Stage 6 (Comprehension Test)

**Target:** `docs/designs/audio_to_video_creator.md` (`FeatureRange: 1..412`, `DetailedRange: 413..622`)

### What this proposes

This document proposes **Audio-to-Video Creator**, a local-first, cross-platform desktop application built with Electron, React, TypeScript, and bundled LGPL-only FFmpeg/FFprobe binaries. It lets non-technical users drop an audio file (or extract audio from `.mp4`/`.mov`), immediately preview a 16:9 YouTube-ready video paired with bundled offline CC0 starter loops or on-demand verified CC0 clips from a static catalog (browsed via statically localized mood labels in English, Tamil, and Swedish), and optionally import local photos or videos. Users can choose between smoothly looping a single clip or crossfading multiple clips, perform non-destructive start/end trimming and global volume adjustments on a single-track waveform timeline, and export locally using three constrained-bitrate YouTube presets (720p, 1080p, 4K) with OS hardware H.264 encoding (falling back to software `libvpx-vp9`), lossless audio stream-copy when unedited, and pre-export file-size and disk-space checks. All visual discovery and future AI enrichment sit behind TypeScript provider interfaces so optional BYOK APIs and downloadable local ML packs can be added in v2 without reworking the v1 core.

### How the existing system works, per this document

Per this document, there is no existing application codebase—v1 targets a greenfield repository built from scratch. Today, non-technical audio creators who want to upload recordings to YouTube rely on full video editors (such as Premiere Pro, After Effects, CapCut, or QuickTime workarounds) to manually pair audio with background video, loop short clips without jump cuts, mute clip noise, and configure export settings.

---

### Findings

1. **Severity**: Major
   **Affected Scope**: Technical Plan — Stage 2: Video Assembly & Audio Branching (`multi-flow`), lines 76, 298–299, 533
   **Discrepancy Description & Rationale**: Two comprehension and logic gaps appear in the `multi-flow` assembly specification:
   - Lines 299 and 533 state that `xfade` transitions are processed in bounded chunks of at most 6 clips written to scratch disk, and those batches are then joined using the `concat` demuxer with `-c:v copy`. Joining independently rendered batches with `-c:v copy` creates a hard cut between clip 6 and clip 7 (and every subsequent batch boundary), which contradicts CUJ 2 ("sequenced with smooth crossfades covering the exact audio duration", line 76) unless an unstated overlap or seam-stitching step is performed between batches.
   - Line 298 states: "Repeat the ordered normalized clip sequence until total overlapping length covers `T + (N - 1) * D`." Here `N` is never defined (unlike `T` and `D` on line 290), and the formula conflates un-overlapped duration with overlapping duration: if `N` clips overlap by `D` at each of the `N - 1` transitions, the *sum of raw clip durations* must cover `T + (N - 1) * D` so that the resulting *overlapping* length covers `T`.

2. **Severity**: Major
   **Affected Scope**: Goals, Core Data Contracts (`VisualAsset`), Alternatives I & J, and Build Scripts (`scripts/fetch-lgpl-ffmpeg.mjs`, `resources/catalog/cc0-catalog.json`), lines 21–22, 171, 363, 369, 459, 473
   **Discrepancy Description & Rationale**: The design mandates "Zero Ongoing Developer Cost" and "no hosted backend server" (lines 22, 34) and rejects remote catalog refresh (Alternative J, line 369), yet `cc0-catalog.json` downloads `curated-remote` clips over HTTPS from pinned `remoteUrl` entries (lines 171, 473). The document never explains *where* those curated CC0 video files are hosted (e.g., third-party public archives, GitHub Releases, or another zero-cost host) or how a developer sources and populates `cc0-catalog.json` and `resources/starter-loops/`. Similarly, `scripts/fetch-lgpl-ffmpeg.mjs` (line 459) does not specify which upstream distribution provides the pinned LGPL-only macOS/Windows/Linux FFmpeg builds. A fresh contributor cannot execute or verify the build and catalog workflow without these unstated prerequisites.

3. **Severity**: Major
   **Affected Scope**: Core Data Contracts (`ProjectTimelineIR`), `persistenceService.ts`, and `App.tsx`, lines 163–177, 184–208, 538, 548
   **Discrepancy Description & Rationale**: `ProjectTimelineIR.visual.clips` stores only `{ assetId, orderIndex }` (lines 202–205) and does not include `localPath` or embedded `VisualAsset` metadata. While bundled and catalog `assetId` values can be resolved from `cc0-catalog.json` or `resources/starter-loops/`, the document never explains where user-imported local media (`source: 'local'`) is registered or whether `session.json` persists the `assetId -> localPath` mapping so `DualDeckPreview`, `ExportEngine`, and `mediaProtocol`'s path allowlist can resolve local photos/videos—especially after restoring a saved session on launch (lines 538, 548).

4. **Severity**: Major
   **Affected Scope**: Core Data Contracts (v2 Extension Seams) vs. `catalogAndCacheService.ts`, lines 215–231, 526
   **Discrepancy Description & Rationale**: Line 231 states that v1 implements `VisualDiscoveryProvider` via two separate providers: `BundledCatalogProvider` (offline starter loops + curated CC0 index) and `LocalFileProvider` (local user media). In contrast, the Detailed Implementation Plan (line 526) puts all three sources into a single `catalogAndCacheService.ts` and omits `BundledCatalogProvider` and `LocalFileProvider` entirely. Furthermore, `VisualDiscoveryProvider` defines a provider-level `readonly requiresNetwork: boolean` property (line 217), which conflicts with a combined provider that serves both offline starter loops (`requiresNetwork: false`) and online `curated-remote` clips (`requiresNetwork: true`).

5. **Severity**: Major
   **Affected Scope**: Audio Format Support across Goals, Media Ingest, Alternative L, and `mediaIngestService.ts`, lines 20, 237, 242, 381, 521
   **Discrepancy Description & Rationale**: Goals (line 20), Media Ingest item 1 (line 237), and `mediaIngestService.ts` (line 521) define the accepted input formats as `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus `.mp4`/`.mov`. However, line 242 mentions generating temporary AAC preview files for `.amr`, `.wma`, and `.3gp`, and Alternative L (line 381) cites `.amr`, `.wma`, and `.mkv` as supported formats. A reader implementing the `ffprobe` allowlist cannot tell whether `.amr`, `.wma`, `.3gp`, and `.mkv` are supposed to be accepted or rejected in v1.

6. **Severity**: Nit
   **Affected Scope**: Export Presets & File-Size Estimation vs. Integration Tests & Verification Plan, lines 25, 271–281, 595, 616
   **Discrepancy Description & Rationale**: The estimation formula on line 280 multiplies by `1.03` (`((videoBitrateKbps + effectiveAudioBitrateKbps) * 1000 / 8) * trimmedDurationSec * 1.03`), but the table directly above it (lines 275–277) lists 5-minute estimates of ~141 MB, ~234 MB, and ~684 MB—which match the formula *without* the `1.03` factor (assuming 256 kbps audio and decimal MB; with `1.03`, the values are ~145 MB, ~242 MB, and ~705 MB). In addition, Goals (line 25) and Architecture (line 271) specify `~10%` estimate accuracy, whereas `ffmpegPipeline.test.ts` (line 595) and the Verification Plan (line 616) assert `+/- 15%`.

7. **Severity**: Nit
   **Affected Scope**: CUJ 4, Pre-Flight Disk Check, and 4 GB Local Footprint Budget, lines 85–91, 304, 401–402
   **Discrepancy Description & Rationale**: The 4 GB footprint table caps temporary render scratch headroom at `<= 2.25 GB` (line 401), while CUJ 4 (line 85) supports 30-minute audio files and pre-flight checks require `2.5x` estimated output size (line 304)—which for a 30-minute 1080p export (~1.4 GB) requires ~3.5 GB of free disk space. The document does not clarify whether `2.25 GB` is a typical-use target (e.g., 5-minute 1080p) or a hard cap enforced by the app.

8. **Severity**: Nit
   **Affected Scope**: Non-Goals, CUJ 2, Export Presets, and Alternative C (`NLE`, `CFR`), lines 36, 75, 271, 326
   **Discrepancy Description & Rationale**: Video-editing acronyms `NLE` (Non-Linear Editor, lines 36, 326) and `CFR` (Constant Frame Rate, lines 75, 271) are used without being expanded on first occurrence. Expanding them inline would make the document more accessible to general software engineers without prior video-engineering context.
