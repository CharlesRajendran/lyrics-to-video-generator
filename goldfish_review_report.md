# Goldfish Annotated Review Report

**Status:** resolved
**Target:** `docs/designs/audio_to_video_creator.md` (`1-622`)

## Prioritized Findings & AI Suggestions

### 1. Cut Unhosted Static Remote CC0 Catalog + 1.5 GB LRU Cache from v1 [`egm-zoom-out`, `egm-design`, `egm-comprehension`] - Severity: Blocker
*   **Affected Scope:** [Lines 48-76](docs/designs/audio_to_video_creator.md#L48-L76), [Lines 160-177](docs/designs/audio_to_video_creator.md#L160-L177), [Lines 353-357](docs/designs/audio_to_video_creator.md#L353-L357), [Lines 452-466](docs/designs/audio_to_video_creator.md#L452-L466), [Lines 524-526](docs/designs/audio_to_video_creator.md#L524-L526)
*   **Discrepancy Description:** Hardcoding third-party HTTPS URLs + pinned `sha256` hashes in a static build-time catalog without remote manifest updates or named zero-cost hosting permanently breaks clip downloads on upstream URL rot while requiring an HTTPS downloader, mirror fallbacks, SHA-256 verification, atomic `.part` caching, and pinned LRU eviction in v1.
*   **Rationale:** v1 already ships 6 bundled offline starter loops (`<= 60 MB`) and local video/photo import. Deferring remote catalogs and LRU caching to v2 removes an unhosted, fragile subsystem.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid critique across three independent reviewers. Removing `cc0-catalog.json`, `validate-catalog.mjs`, and the 1.5 GB LRU cache cuts major v1 complexity while keeping offline starter loops + local media import intact.
*   ***Proposed Edit:***
    *   Location: Overview, Goals, Non-Goals, CUJ 2, Technical Plan (`VisualAsset`, `CatalogAndCacheService`), Storage Budget, and Detailed Implementation Plan (`validate-catalog.mjs`, `cc0-catalog.json`, `catalogAndCacheService.ts`)
    *   Change: Scope v1 visuals strictly to the 6 named bundled offline CC0 starter loops (`resources/starter-loops/<mood>.mp4`, `<= 60 MB`) and user-imported local videos/photos; move remote CC0 catalog + LRU cache to `## Future Improvements` (v2).

---

### 2. Redesign `multi-flow` Seam Cuts, Stage 1 Double Encoding, and `single-loop` Keyframe Parity [`egm-design`, `egm-inventive-catalyst`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 258-305](docs/designs/audio_to_video_creator.md#L258-L305), [Lines 528-534](docs/designs/audio_to_video_creator.md#L528-L534), [Line 595](docs/designs/audio_to_video_creator.md#L595)
*   **Discrepancy Description:** Joining 6-clip `xfade` batches via `concat -c:v copy` leaves hard jump cuts at batch seams; `concat -c:v copy -t T` cuts on keyframe boundaries (violating `+/- 100 ms` duration parity) and corrupts tails if B-frames/open-GOPs are present; Stage 1 omits its intermediate codec and unconditionally double-encodes compliant 1080p starter loops; Stage 2 `xfade` needs `settb=AVTB` and `setpts=PTS-STARTPTS` inside Stage 2.
*   **Rationale:** Directly breaks CUJ 2 smooth transitions, CUJ 1 duration parity, and video quality.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Every sub-point is technically verified. Capping v1 `multi-flow` to a single cyclic loop unit of up to `K <= 6` unique clips wrapped once (`C_K -> C_1`), encoding loop units with closed-GOP zero-B-frame (`-bf 0`) flags, rendering an exact-length final tail segment for `T % loopDuration` before `concat -c:v copy`, skipping Stage 1 for compliant 1080p/30fps starter loops, fusing Stage 1+2 for `single-loop`, and applying `settb=AVTB` + `setpts=PTS-STARTPTS` in Stage 2 resolves all four bugs cleanly.
*   ***Proposed Edit:***
    *   Location: Technical Plan (*Export Pipeline*) and Detailed Implementation Plan (`exportEngine.ts`, `exportGraph.test.ts`)
    *   Change: Replace 6-clip batching with cyclic loop-unit tiling (`K <= 6`), mandate `-bf 0` closed-GOP loop units + exact remainder tail render, add Stage 1 compliance fast-path + fused `single-loop` pass + explicit intra-frame Stage 1 intermediate spec for non-compliant clips, and place `settb=AVTB`/`setpts=PTS-STARTPTS` in Stage 2.

---

### 3. Cut `youtube-4k` from v1 and Fix LGPL Software Fallback (`libvpx-vp9` QuickTime/Speed/Bitrate Blocker) [`egm-design`, `egm-zoom-out`] - Severity: Blocker
*   **Affected Scope:** [Lines 25](docs/designs/audio_to_video_creator.md#L25), [Lines 242-281](docs/designs/audio_to_video_creator.md#L242-L281), [Lines 364-370](docs/designs/audio_to_video_creator.md#L364-L370), [Lines 514-534](docs/designs/audio_to_video_creator.md#L514-L534)
*   **Discrepancy Description:** `youtube-4k` upscales 1080p starter loops with no quality gain while inflating scratch space to ~10.6 GB and failing on 4K-limited GPUs/CPUs. Meanwhile, `libvpx-vp9 -deadline good -cpu-used 4` in `.mp4` fails playback in macOS QuickTime and default Windows players, misses `<= 2.5x real-time` on 4-core CPUs, and misses target bitrate by 30–50%+.
*   **Rationale:** Non-technical users who double-click their exported `.mp4` after **Reveal in Finder / Explorer** will see a black screen or broken file.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Cutting `youtube-4k` (shipping 720p and 1080p in v1) and making runtime-fetched Cisco `libopenh264` the primary LGPL software fallback (producing standard H.264-in-MP4 playable in QuickTime and Windows) with `libvpx-vp9` (`-deadline realtime -cpu-used 6`, with a QuickTime compatibility notice) only as an offline last resort resolves playback, speed, and scratch limits.
*   ***Proposed Edit:***
    *   Location: Goals, CUJs, Technical Plan (*Encoder Probing & Export Presets*), NFRs, and `presets.ts`/`encoderProbe.ts`/`exportEngine.ts`
    *   Change: Limit v1 presets to `youtube-720p` and `youtube-1080p`; update software fallback chain to Cisco `libopenh264` (H.264 MP4) with offline `libvpx-vp9` fallback notice, and reconcile 5-minute MB estimates with the `* 1.03` formula (`~145 MB` for 720p, `~242 MB` for 1080p at 256 kbps audio, decimal MB).

---

### 4. Add Dedicated `## Risks & Mitigations` Section and Reconcile Storage Budget vs. Long Audio [`egm-design`, `egm-structural`, `egm-comprehension`] - Severity: Blocker
*   **Affected Scope:** [Lines 1-412](docs/designs/audio_to_video_creator.md#L1-L412), [Lines 84-92](docs/designs/audio_to_video_creator.md#L84-L92), [Lines 371-379](docs/designs/audio_to_video_creator.md#L371-L379)
*   **Discrepancy Description:** `feature-spec-standard.md` requires a dedicated `## Risks & Mitigations` section. Separately, capping temporary render scratch at `<= 2.25 GB` inside a 4.0 GB table contradicts CUJ 4's 30-minute audio `2.5x` disk check (`3.62 GB` at 1080p).
*   **Rationale:** Consolidates operational risks (unsigned macOS Sequoia / Windows SmartScreen onboarding, GPU driver hangs, long-audio scratch, YouTube Content ID false claims) and removes an internal budget contradiction.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Direct standard compliance fix and budget clarification.
*   ***Proposed Edit:***
    *   Location: Add top-level `## Risks & Mitigations` before `## Non-Functional Requirements`; update Storage Budget table
    *   Change: Add `## Risks & Mitigations` with explicit mitigations for unsigned installers (macOS Sequoia / Windows 11 instructions + SignPath/Apple signing as public-release gate), GPU hangs, long-audio disk space, and copyright claims. Separate static app install footprint (`<= 250 MB` total) from transient user-dependent render scratch (`>= 2.5 * estimatedBytes` pre-flight check, with a hard v1 cap of 60 minutes).

---

### 5. Remove Unlinked `"Rejected by author:"` Attributions in Alternatives & Open Questions [`egm-structural`, `egm-design`] - Severity: Blocker
*   **Affected Scope:** [Line 43](docs/designs/audio_to_video_creator.md#L43), [Lines 299-353](docs/designs/audio_to_video_creator.md#L299-L353)
*   **Discrepancy Description:** `feature-spec-standard.md` forbids attributing rejections to an author/maintainer without linking an issue, discussion, or PR.
*   **Rationale:** Alternatives A, B, C, G, and J use `Rejected by author:` without links.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Direct standard compliance fix; the underlying technical/scope rationales are already written right after the prefix.
*   ***Proposed Edit:***
    *   Location: `## Open Questions` and `## Alternatives Considered` (Alternatives A, B, C, G, J)
    *   Change: Remove unlinked `Rejected by author:` / `author decision:` prefixes and state the concrete technical, licensing, or scope trade-offs directly.

---

### 6. Define Missing Domain Schemas, All IPC Request/Response Contracts & Save-File Dialog Channel [`egm-implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [Lines 480-490](docs/designs/audio_to_video_creator.md#L480-L490) (`src/shared/types/models.ts`, `src/shared/types/ipc.ts`)
*   **Discrepancy Description:** `AppSettings`, `ExportProgressEvent`, `EncoderCapability`, `AudioIngestResult`, `IpcError`, and all IPC channel signatures lack field definitions; no save-file dialog channel exists for choosing the `.mp4` output path, and IPC error transport is unspecified.
*   **Rationale:** An implementer cannot build `preload/index.ts`, `registerHandlers.ts`, or Renderer callers without inventing these contracts.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Essential for zero-decision implementation readiness.
*   ***Proposed Edit:***
    *   Location: `src/shared/types/models.ts` and `src/shared/types/ipc.ts` entries in Detailed Implementation Plan
    *   Change: Define exact TypeScript interfaces for all five schemas, the discriminated union `IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }`, and the exact request/response signature for every active v1 IPC channel (adding `shell:saveFileDialog` and dropping removed catalog/session/zip channels).

---

### 7. Pin LGPL FFmpeg Upstream Sources & Fix `${os}` vs. `process.platform` Naming Mismatch [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 439-450](docs/designs/audio_to_video_creator.md#L439-L450) (`electron-builder.yml`, `scripts/fetch-lgpl-ffmpeg.mjs`)
*   **Discrepancy Description:** No upstream LGPL FFmpeg binary source is named (especially macOS arm64/x64, where Homebrew/evermeet ship GPLv3), and `electron-builder.yml` uses `${os}` (`mac`/`win`/`linux`) while `fetch-lgpl-ffmpeg.mjs` uses `<platform>` (`darwin`/`win32`/`linux`).
*   **Rationale:** Blocks Milestone M1 binary fetching and breaks packaging/runtime lookup on macOS and Windows.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid blocker. Pinning BtbN LGPL builds for Windows/Linux x64, a documented GitHub Actions LGPL CI build artifact for macOS arm64/x64, normalizing directory names to `mac`/`win`/`linux` with an explicit `process.platform` map, and adding `--enable-nonfree` / `--enable-version3` to the `ffmpeg -buildconf` denylist unblocks M1 completely.
*   ***Proposed Edit:***
    *   Location: `electron-builder.yml` and `scripts/fetch-lgpl-ffmpeg.mjs` entries
    *   Change: Specify BtbN `FFmpeg-Builds` LGPL releases (win/linux x64), CI-built LGPL macOS arm64/x64 release archive, unified `resources/ffmpeg/{mac,win,linux}-{arm64,x64}/` layout, and expanded `--enable-gpl`/`--enable-nonfree`/`--enable-version3` denylist.

---

### 8. Add `src/renderer/index.html`, Styling/Ambient Types & Electron v32+ `webUtils.getPathForFile` [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 435-437](docs/designs/audio_to_video_creator.md#L435-L437), [Lines 544-558](docs/designs/audio_to_video_creator.md#L544-L558)
*   **Discrepancy Description:** `src/renderer/index.html` (required by `electron-vite`), `src/preload/index.d.ts`, and stylesheet files are missing from Target Files; Electron v32+ removed `File.path`, so drag-and-drop in a sandboxed Renderer requires `webUtils.getPathForFile(file)` exposed in `preload/index.ts`.
*   **Rationale:** The app will not bundle or support drag-and-drop without these files and preload API.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Concrete runtime and build requirement.
*   ***Proposed Edit:***
    *   Location: Target Files (`src/preload/` and `src/renderer/`)
    *   Change: Add `src/renderer/index.html`, `src/preload/index.d.ts`, `src/renderer/styles/global.css` (plain CSS Modules), and expose `getPathForFile(file: File): string` via `webUtils.getPathForFile` in `src/preload/index.ts`.

---

### 9. Simplify Preview to Single `<video>`/`<img>`, Add Web Audio `GainNode` & Local HEVC Proxy [`egm-zoom-out`, `egm-design`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 75-83](docs/designs/audio_to_video_creator.md#L75-L83), [Lines 214-244](docs/designs/audio_to_video_creator.md#L214-L244), [Lines 558-568](docs/designs/audio_to_video_creator.md#L558-L568)
*   **Discrepancy Description:** Dual-deck A/B `<video>` crossfading is over-engineered for v1; HTML5 `<audio>.volume` clamps at `1.0` (blocking `101%–200%` preview); still images and iPhone HEVC `.mov` local videos lack preview handling on Windows/Linux.
*   **Rationale:** Single-element preview avoids dual-deck sync bugs while Web Audio `GainNode` + limiter and local HEVC proxy make preview actually work for CUJ 2 and CUJ 3.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Cuts unnecessary dual-deck complexity while fixing two real preview bugs.
*   ***Proposed Edit:***
    *   Location: Technical Plan (*Preview*) and `DualDeckPreview.tsx` -> `VideoPreview.tsx`, `TimelineBar.tsx`, `mediaIngestService.ts`
    *   Change: Rename `DualDeckPreview.tsx` to `VideoPreview.tsx` (single muted `<video>` or `<img>` switching at clip boundaries; FFmpeg renders crossfades/`zoompan` on export); route `<audio>` through Web Audio `GainNode` + `DynamicsCompressorNode` for `0%–200%` preview; generate a lightweight H.264/VP8 preview proxy when a user imports a Chromium-unsupported local video codec (e.g., HEVC `.mov`).

---

### 10. Reuse `electron-log`, `electron-store`, and `zundo`; Drop Speculative `providers.ts` & `ebur128` [`egm-zoom-out`, `egm-comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 177-244](docs/designs/audio_to_video_creator.md#L177-L244), [Lines 400-401](docs/designs/audio_to_video_creator.md#L400-L401), [Lines 474-559](docs/designs/audio_to_video_creator.md#L474-L559)
*   **Discrepancy Description:** Custom rotating JSONL logger + future-token redactor + `archiver` zip bundler, custom `schemaVersion` `.bak` migration + `session.json` (which lacked local `assetId -> localPath` persistence), custom 50-step undo stack, speculative `providers.ts`, `ebur128` loudness scan, and stray `.amr`/`.wma`/`.3gp`/`.mkv` mentions add bloat and contradictions.
*   **Rationale:** Replacing bespoke subsystems with established libraries and cutting dead v2 contracts keeps v1 minimal and cohesive.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid YAGNI and reuse improvements across Stages 5–8.
*   ***Proposed Edit:***
    *   Location: Technical Plan, NFRs, and Target Files (`package.json`, `providers.ts`, `persistenceService.ts`, `diagnosticsService.ts`, `projectStore.ts`, `mediaIngestService.ts`, `AudioDropzone.tsx`)
    *   Change: Adopt `electron-log` + "Open Logs Folder" (drop `archiver` & custom zip bundler), `electron-store` for v1 settings (defer `session.json` auto-restore & schema migrations to v2), and `zundo` middleware; remove `src/shared/types/providers.ts` and `ebur128` scanning; lock accepted audio strictly to `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus `.mp4`/`.mov` audio extraction.

---

### 11. Harden `app-media://`, FFmpeg Demuxers, Audio Stream-Copy, VAAPI Flags, Windows Cancel & Export Lock [`egm-design`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** [Lines 128-132](docs/designs/audio_to_video_creator.md#L128-L132), [Lines 232-278](docs/designs/audio_to_video_creator.md#L232-L278), [Lines 498-534](docs/designs/audio_to_video_creator.md#L498-L534)
*   **Discrepancy Description:** `app-media://` needs opaque asset IDs (`app-media://asset/<id>`), `{ standard: true, secure: true, supportFetchAPI: true, stream: true }`, and `Range` header forwarding; FFmpeg needs explicit demuxer allowlist (blocking `hls`/`concat`/`rtp`/`sdp`), ingest timeouts, explicit `-map 0:v:0 -map 1:a:0 -dn -sn`, conditional `-bsf:a aac_adtstoasc`, per-preset encoder probing + Linux `h264_vaapi` `-vaapi_device`/`format=nv12,hwupload`, `out_time_us` stall watchdog, Windows `'q'` + `taskkill /T /F` cancellation, and timeline lock during active export.
*   **Rationale:** Fixes real security, cross-platform correctness, and runtime hang failure modes.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Every item prevents a concrete production failure on macOS, Windows, or Linux.
*   ***Proposed Edit:***
    *   Location: Technical Plan (*Process Boundaries*, *Export Pipeline*) and Detailed Implementation Plan (`index.ts`, `mediaProtocol.ts`, `ffmpegRunner.ts`, `encoderProbe.ts`, `mediaIngestService.ts`, `exportEngine.ts`)
    *   Change: Incorporate opaque `app-media://asset/<id>` routing with `stream: true` and `Range` forwarding, demuxer allowlist + timeouts, explicit `-map` and `-bsf:a aac_adtstoasc`, per-preset encoder probe + VAAPI CLI table + stall watchdog, Windows `'q'`/`taskkill` cancel, and active-export mutation lock.

---

### 12. Fix Heading Hierarchy, Technical Plan Weeds, Style Calibration, Dependencies, Milestones & Verification Plan [`egm-structural`, `egm-style`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:** Document-wide ([Lines 11-622](docs/designs/audio_to_video_creator.md#L11-L622))
*   **Discrepancy Description:** `### Future Improvements` is nested under `## Non-Functional Requirements`; Technical Plan embeds low-level FFmpeg CLI weeds; copyright/timing/Whisper claims are uncalibrated; localized strings are labeled "plain-English" instead of "plain-language" + error codes; `package.json` misses `@playwright/test`, `@vitest/coverage-v8`, `@vitejs/plugin-react`, `@types/*`, and ESLint plugins; `resources/starter-loops/` lacks 6 exact filenames; no `scripts/check-installer-size.mjs` exists; M1–M3 lack file mappings and gate commands; unit test list omits several Main services under the `>= 85%` coverage target; minor arithmetic/symbol/formatting inconsistencies remain (`L`/`T`, `D=1.5s`, `schema_version` -> `schemaVersion`, `trimEndSec - trimStartSec >= 1.0`, `zoompan` `s`/`fps`/`d`, pure graph-builder exports, `fs.promises.statfs()`, `NLE`/`CFR` expansions).
*   **Rationale:** Resolves all remaining structural, style, and implementation-readiness gaps in one coherent pass.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Straightforward cleanup that aligns every section and makes the plan immediately buildable.
*   ***Proposed Edit:***
    *   Location: Document-wide (`audio_to_video_creator.md`)
    *   Change: Promote `## Future Improvements` to H2, move low-level FFmpeg CLI strings from Technical Plan into Detailed Implementation, calibrate copyright/timing/Whisper wording, replace "plain-English" with "plain-language" + structured error codes, enumerate the 6 `resources/starter-loops/<mood>.mp4` files, add missing devDependencies and `scripts/check-installer-size.mjs`, map numbered files + commands to M1–M3, add unit test entries for all Main services + runtime `lavfi` fixture generation, and apply all formatting/symbol/arithmetic fixes.
