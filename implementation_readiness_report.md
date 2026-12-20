# Goldfish Review Report — Stage 9 (Implementation Readiness Test)

**Target:** `docs/designs/audio_to_video_creator.md` (`DetailedRange: 413-622`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

## Severity Summary

*   **Blocker:** 5
*   **Major:** 10
*   **Nit:** 9

---

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

#### 1. Missing Domain Schemas, IPC Request/Response Contracts, and Save-File Dialog Channel — Severity: Blocker
*   **Reviewer Lens:** `egm-implementation-readiness`
*   **Affected Scope:** Items 12 & 14 (`src/shared/types/models.ts`, `src/shared/types/ipc.ts`), lines `480-490` (cross-ref `148-206`)
*   **Discrepancy Description:** Five domain schemas (`AppSettings`, `ExportProgressEvent`, `EncoderCapability`, `AudioIngestResult`, `IpcError`) and all 15 IPC channel signatures have no field definitions or request/response types. There is no save-file dialog channel for selecting output `.mp4` or `.zip` paths, and the IPC error transport convention (`{ ok, data } | { ok, error }` vs. rejected promises) is unspecified.
*   **Rationale & Recommendation:** Define exact TypeScript interfaces / Zod schemas for all five missing models, every IPC channel's request/response payload (including a save-dialog channel), and the IPC error transport convention.

#### 2. Unspecified Upstream Source for LGPL-Only FFmpeg/FFprobe Binaries (Especially macOS) — Severity: Blocker
*   **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
*   **Affected Scope:** Item 6 (`scripts/fetch-lgpl-ffmpeg.mjs`), lines `448-450`
*   **Discrepancy Description:** The plan requires downloading pinned LGPL-only `ffmpeg` and `ffprobe` binaries for macOS (`arm64`/`x64`), Windows (`x64`), and Linux (`x64`), but names no upstream release source or CI build pipeline. BtbN publishes Windows/Linux LGPL builds, whereas common macOS hosts (Homebrew, `evermeet.cx`) ship GPLv3.
*   **Rationale & Recommendation:** Specify the exact upstream binary distribution URLs (or CI build/release mirror pipeline) and pin-manifest structure for every target platform, and add `--enable-nonfree` and `--enable-version3` to the `ffmpeg -buildconf` denylist.

#### 3. Platform Directory Naming Mismatch (`${os}` vs. `process.platform`) — Severity: Blocker
*   **Reviewer Lens:** `egm-codebase-details`
*   **Affected Scope:** Item 4 (`electron-builder.yml`, lines `439-441`), Item 6 (`scripts/fetch-lgpl-ffmpeg.mjs`, lines `448-450`)
*   **Discrepancy Description:** `electron-builder.yml` maps `resources/ffmpeg/${os}-${arch}/` (`mac`, `win`, `linux`), while `fetch-lgpl-ffmpeg.mjs` writes `resources/ffmpeg/<platform>-<arch>/` (which in Node `process.platform` is `darwin`, `win32`, `linux`). Packaging or runtime lookup will fail on macOS and Windows.
*   **Rationale & Recommendation:** Standardize both files on one naming scheme (e.g., `mac`/`win`/`linux` with an explicit `process.platform` mapping table).

#### 4. Missing `src/renderer/index.html` and Missing `webUtils.getPathForFile` for Electron v32+ Drag-and-Drop — Severity: Blocker
*   **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
*   **Affected Scope:** `electron.vite.config.ts` (`435-437`), `src/preload/index.ts` (`544-546`), `AudioDropzone.tsx` (`556-558`)
*   **Discrepancy Description:** `electron-vite` requires `src/renderer/index.html` (omitted from Target Files). Furthermore, Electron v32+ removed `File.path` on dropped `File` objects; in a `sandbox: true` Renderer, `AudioDropzone.tsx` cannot obtain local file paths unless `src/preload/index.ts` exposes Electron's `webUtils.getPathForFile(file)`.
*   **Rationale & Recommendation:** Add `src/renderer/index.html`, `src/preload/index.d.ts` (typing `window.creatorApi`), and styling files to Target Files, and expose `getPathForFile(file: File): string` in `src/preload/index.ts`.

#### 5. Underspecified FFmpeg Export Mechanics (Stage 1 Format, Batch Seams, Keyframe Trim Parity, Per-Encoder Flags) — Severity: Blocker
*   **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
*   **Affected Scope:** Items 20 & 23 (`encoderProbe.ts`, `exportEngine.ts`), lines `516-518`, `528-534`, `595` (cross-ref `240-281`)
*   **Discrepancy Description:**
    *   Stage 1 omits its intermediate container/codec/quality parameters.
    *   `multi-flow` 6-clip batches joined with `concat -c:v copy` leave hard jump cuts between clip 6 and clip 7.
    *   `single-loop` `concat -c:v copy -t T` cuts on keyframe boundaries, risking duration overshoot beyond the `+/- 100 ms` assertion (line 595).
    *   Hardware encoders (especially Linux `h264_vaapi` needing `-vaapi_device` and `format=nv12,hwupload`) and Stage 2 `xfade` (`settb=AVTB` and `setpts=PTS-STARTPTS` must run in Stage 2, not only Stage 1) lack exact CLI flag tables.
*   **Rationale & Recommendation:** Specify Stage 1 intermediate codec (or fuse Stage 1+2), replace naive batch concat with a cyclic loop unit (`K <= 6`) or overlap bridge, render an exact-length trimmed final tail segment for `T % (L - D)` before `concat -c:v copy`, and include the exact per-encoder flag table and Stage 2 `settb`/`setpts` rules.

---

### Majors

#### 6. Missing Required Build, Type, Lint, and Test Dependencies in `package.json` — Severity: Major
*   **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
*   **Affected Scope:** Item 1 (`package.json`, lines `428-430`), Items 5 & 38 (`444-446`, `610-618`)
*   **Discrepancy Description:** `package.json` omits `@playwright/test`, `@vitest/coverage-v8`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`, `@types/node`, `@types/archiver`, `@eslint/js`, `typescript-eslint`, and `eslint-plugin-react-hooks`, which are required for the listed build, typecheck, lint, coverage, and E2E scripts.
*   **Rationale & Recommendation:** Add all required devDependencies and ambient type files (`src/preload/index.d.ts`) to Target Files.

#### 7. `app-media://` Missing `stream: true`, `Range` Header Forwarding, and Opaque Asset IDs — Severity: Major
*   **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
*   **Affected Scope:** Item 16 (`src/main/index.ts`, line `498`), Item 18 (`src/main/services/mediaProtocol.ts`, lines `506-510`)
*   **Discrepancy Description:** `protocol.registerSchemesAsPrivileged` must declare `{ standard: true, secure: true, supportFetchAPI: true, stream: true }`, and `net.fetch()` must forward `request.headers` (including `Range`) or scrubbing breaks. Passing raw file paths also breaks on Windows drive letters (`C:`).
*   **Rationale & Recommendation:** Mandate opaque URLs (`app-media://asset/<assetId>`) resolved via an in-memory map in Main, explicit privilege flags including `stream: true`, and `Range` header forwarding.

#### 8. Live Preview `0%–200%` Volume Unsupported by HTML5 `<audio>` Without Web Audio `GainNode` — Severity: Major
*   **Reviewer Lens:** `egm-codebase-details`
*   **Affected Scope:** Item 32 (`TimelineBar.tsx`, lines `565-567`)
*   **Discrepancy Description:** `wavesurfer.js` with cached peaks plays through HTML5 `<audio>`, whose `.volume` clamps at `1.0` (100%), making `101%–200%` preview impossible.
*   **Rationale & Recommendation:** Route `<audio>` through Web Audio `MediaElementAudioSourceNode` -> `GainNode` -> `DynamicsCompressorNode` (or cap v1 volume at `0%–100%`).

#### 9. Unspecified Starter-Loop Filenames and Media Provisioning Workflow — Severity: Major
*   **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
*   **Affected Scope:** Items 9 & 10 (`resources/catalog/cc0-catalog.json`, `resources/starter-loops/`, lines `464-470`)
*   **Discrepancy Description:** `resources/starter-loops/` is listed as a directory rather than 6 explicit filenames, and no source or seeding workflow is specified for obtaining the 6 CC0 starter loops and `cc0-catalog.json` entries to pass `validate:catalog`.
*   **Rationale & Recommendation:** Enumerate all 6 exact starter-loop filenames (e.g., `resources/starter-loops/calm-asmr.mp4`, etc.) and document the exact asset provenance or defer `cc0-catalog.json` per Stage 8.

#### 10. Underspecified Ingest Allowlists, `userData` Layout, and Session Recovery Rules — Severity: Major
*   **Reviewer Lens:** `egm-implementation-readiness`
*   **Affected Scope:** Items 21, 22 & 24 (`mediaIngestService.ts`, `catalogAndCacheService.ts`, `persistenceService.ts`, lines `520-526`, `536-538`)
*   **Discrepancy Description:** Exact `ffprobe` container/codec allowlist, max stream count, allowed local image/video extensions, `app.getPath('userData')` subdirectory layout, `cache-index.json` schema, and session auto-save/missing-file recovery behavior are unspecified.
*   **Rationale & Recommendation:** Document exact allowlists, `userData` directory paths, and recovery rules (or drop `session.json` and LRU cache per Stage 8).

#### 11. Milestone Build Order Lacks File Mapping and Phased Verification Gates — Severity: Major
*   **Reviewer Lens:** `egm-implementation-readiness`
*   **Affected Scope:** Milestone Build Order (`417-420`), Item 17 (`registerHandlers.ts`, line `502`)
*   **Discrepancy Description:** M1–M3 do not map numbered target files to milestones or specify how `registerHandlers.ts` compiles in M1/M2 before M3 services exist.
*   **Rationale & Recommendation:** Map file numbers to M1/M2/M3, specify phased IPC registration per milestone, and list exact verification commands per milestone.

#### 12. Verification Coverage Gate Mismatch & Missing E2E Online-Mocking / Fixture Strategy — Severity: Major
*   **Reviewer Lens:** `egm-implementation-readiness`
*   **Affected Scope:** Items 34–38 & Verification Plan (`586-618`)
*   **Discrepancy Description:** `>= 85%` branch coverage across `src/shared/` and `src/main/services/` cannot pass with only 3 unit test files (6 Main services have no unit tests listed). Also unspecified whether integration fixtures are generated at runtime via FFmpeg `lavfi` and how Main-process HTTPS downloads are mocked in E2E tests.
*   **Rationale & Recommendation:** Add unit test files for the remaining Main services (or narrow coverage scope to tested modules), mandate runtime `lavfi` fixture generation, and specify the E2E HTTP mock seam (or drop remote catalog in v1).

#### 13. Installer Size & License Verification Has No Script (`electron-builder.yml` Cannot Enforce It) — Severity: Major
*   **Reviewer Lens:** `egm-style`, `egm-implementation-readiness`
*   **Affected Scope:** Item 4 (`electron-builder.yml`, line `442`), Verification Plan (`617`)
*   **Discrepancy Description:** Static YAML cannot enforce `< 250 MB` artifact size or `FFMPEG-LGPL.txt` presence, and no verification script is listed in Target Files.
*   **Rationale & Recommendation:** Add `scripts/check-installer-size.mjs` (or an `afterAllArtifactBuild` hook) to Target Files.

#### 14. Localized UI Strings Incorrectly Labeled "Plain-English" — Severity: Major
*   **Reviewer Lens:** `egm-style`
*   **Affected Scope:** Lines `474`, `502`, `542`, `550`, `554`, `566`
*   **Discrepancy Description:** Entries specify "plain-English" for Tamil/Swedish localized strings, badges, presets, and `IpcError` payloads.
*   **Rationale & Recommendation:** Use "plain-language" or "localized, non-technical" and specify that `registerHandlers.ts` returns structured error codes/i18n keys rendered by the UI locale.

#### 15. Formula Symbol & Test Consistency Gaps (`L`/`T`, 4 GB Constant, `< 4s` Assumption) — Severity: Major
*   **Reviewer Lens:** `egm-style`
*   **Affected Scope:** Items 15, 23, 34, 35 (`490`, `528`, `574`, `578`)
*   **Discrepancy Description:** Item 23 uses `L` and `T` without defining them in DetailedRange; `presets.test.ts` tests a 4 GB constant not listed in `presets.ts`; `exportGraph.test.ts` hardcodes `< 4s` without stating `D = 1.5s`.
*   **Rationale & Recommendation:** Define `L` and `T` inline, align constants between `presets.ts` and `presets.test.ts`, and express `< 4s` with `D = 1.5s`.

---

### Nits

#### 16. Still-Image `zoompan` Defaults (`1280x720`, `25 fps`) — Severity: Nit
*   **Reviewer Lens:** `egm-codebase-details`
*   **Affected Scope:** Item 23 (`exportEngine.ts`, lines `272`, `528`)
*   **Discrepancy Description:** FFmpeg `zoompan` defaults to `720p` and `25 fps`.
*   **Rationale & Recommendation:** Explicitly specify pre-crop/scale to 16:9 and `s=${W}x${H}:fps=30:d=240`.

#### 17. Export Pure Graph-Builder Functions for Unit Testing — Severity: Nit
*   **Reviewer Lens:** `egm-codebase-details`
*   **Affected Scope:** Items 23 & 35 (`exportEngine.ts`, `exportGraph.test.ts`)
*   **Discrepancy Description:** `exportGraph.test.ts` tests CLI/filtergraph generation directly, so `exportEngine.ts` should explicitly export pure builder functions (`buildNormalizeArgs`, `buildSingleLoopFilter`, `buildAudioArgs`).

#### 18. Name Node 22's Built-in `fs.promises.statfs()` for Free Disk Check — Severity: Nit
*   **Reviewer Lens:** `egm-codebase-details`
*   **Affected Scope:** Item 23 (`exportEngine.ts`, line `527`)
*   **Discrepancy Description:** Naming `fs.promises.statfs()` prevents adding an unlisted third-party package.

#### 19. Clarify `estimateExportBytes()` vs. `export:estimate` IPC Split — Severity: Nit
*   **Reviewer Lens:** `egm-implementation-readiness`
*   **Affected Scope:** Items 14, 15, 33 (`ipc.ts`, `presets.ts`, `ExportDrawer.tsx`)
*   **Discrepancy Description:** Both synchronous `estimateExportBytes()` and IPC `export:estimate` exist without distinguishing roles (sync UI MB display vs. main-process free-disk pre-check).

#### 20. Copy-Editing Tightening in Detailed Implementation Plan — Severity: Nit
*   **Reviewer Lens:** `egm-style`
*   **Affected Scope:** Lines `415`, `424`, `446`, `470`, `474`, `486`, `498`, `502`, `514`, `518`, `522`, `542`, `554`, `558`, `562`, `586`
*   **Discrepancy Description:** Rename heading to `### Target Files to Create`, drop meta-commentary on line 415, state `>= 85%` threshold in item 5, specify preview audio codec in item 21 and backoff parameters in item 22, and remove vague/filler words ("cleanly", "fast", "clearly", "simple", "instant-draft", "small").
