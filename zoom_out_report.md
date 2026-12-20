# Goldfish Review Report — Stage 5 (Initial Zoom Out Review)

**Target:** `docs/designs/audio_to_video_creator.md` (`1-622`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

## Severity Summary

*   **Blocker:** 0
*   **Major:** 9
*   **Nit:** 5

---

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Multi-Clip Flow Re-Encodes Repeating Sequences and Creates Batch Seam Cuts — Severity: Major
*   **Reviewer Lens:** `egm-inventive-catalyst`
*   **Affected Scope:** Technical Plan — *Stage 2: Video Assembly & Audio Branching* (`275-278`); Detailed Implementation Plan — `exportEngine.ts` (`520-523`); Non-Functional Requirements (`387`, `398`)
*   **Discrepancy Description:** `single-loop` avoids 5-minute frame-by-frame encoding by tiling one self-crossfaded loop unit via `concat -c:v copy`, whereas `multi-flow` repeats the clip list to cover the full duration `T` and runs 6-clip `xfade` batches across every repetition. On a 5–30 minute track with 3–4 clips, this re-encodes the entire duration, inflates scratch disk usage, and leaves hard jump cuts at every 6-clip batch boundary.
*   **Rationale & Recommendation:** Treat any ordered sequence of `K` unique clips `[C_1, ..., C_K]` as a single periodic cyclic loop unit (crossfading `C_1 -> ... -> C_K` and wrapping `C_K`'s tail onto `C_1`'s head once) and tile that unit with `concat -c:v copy`. If `K > 6`, encode only the `D`-second crossfade overlap segments and stream-copy the non-overlapping middle bodies. Note the secondary trade-off: requires strict closed-GOP / keyframe alignment at frame 0 and matching codec headers across segments.

### 2. Unconditional Two-Pass Lossy Video Encoding in Stage 1 + Stage 2 — Severity: Major
*   **Reviewer Lens:** `egm-inventive-catalyst`
*   **Affected Scope:** Technical Plan — *Stage 1 & Stage 2* (`262-278`); Static Resources (`460-462`); `exportEngine.ts` (`517-523`)
*   **Discrepancy Description:** Every selected clip is encoded to disk in Stage 1 and then decoded and re-encoded again in Stage 2 during `xfade` synthesis—causing generational quality loss, doubled encode time, and extra scratch I/O even for `single-loop` (only one decoder) and bundled starter loops already pre-encoded at 1080p 30 fps H.264.
*   **Rationale & Recommendation:** Add an `ffprobe` compliance fast-path skipping Stage 1 when an asset already matches target resolution, 30 fps CFR, `yuv420p`, and `sar=1`, and fuse Stage 1 normalization + Stage 2 loop-unit synthesis into one FFmpeg pass for `single-loop` (zero multi-4K OOM risk).

### 3. Late Hardware-Encoder Failure Discovery and Full-Job Fallback Penalty — Severity: Major
*   **Reviewer Lens:** `egm-inventive-catalyst`
*   **Affected Scope:** Technical Plan — *Encoder Probing & Fallback Chain* (`240-250`); NFRs (`387`); `encoderProbe.ts` (`503-505`); `exportEngine.ts` (`524`)
*   **Discrepancy Description:** Startup probing runs a minimal 1-frame `nullsrc` encode, while hardware encoders often fail only at 4K dimensions or with VBV flags (`-maxrate`/`-bufsize`). Catching failure only on non-zero exit discards completed Stage 1 work and silently falls back to `libvpx-vp9`, which can exceed `<= 2.5x real-time` at 4K on a 4-core CPU.
*   **Rationale & Recommendation:** Lazily probe the selected hardware encoder with the actual preset's resolution and VBV flags before Stage 1 begins, preserve verified Stage 1 outputs so Stage 2 retries do not restart from scratch, and display a non-blocking render-time notice on software fallback.

### 4. Speculative v2 Extension Seams Violate YAGNI — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan — *4. v2 Extension Seams* (`208-228`); Detailed Implementation Plan — `src/shared/types/providers.ts` (`474-476`)
*   **Discrepancy Description:** `MetadataEnrichmentProvider` has zero v1 implementations and bakes in speculative v2 fields (`supportsNativeAudio`, `audioSamplePath` 16 kHz / 15 MB, `englishKeywords`). `VisualDiscoveryProvider` includes `requiresApiKey` and `search?()` despite API keys and search being v1 Non-Goals.
*   **Rationale & Recommendation:** Remove `MetadataEnrichmentProvider` and `src/shared/types/providers.ts` from v1; call v1 catalog and local-file functions directly and introduce provider interfaces when a second implementation actually arrives in v2.

### 5. Static Build-Time Remote Catalog + 1.5 GB LRU Cache Is Over-Engineered and Fragile — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Open Questions (`38`); `VisualAsset` (`144-159`); Alternative J (`353-357`); `cc0-catalog.json` (`456-458`); `catalogAndCacheService.ts` (`524-526`)
*   **Discrepancy Description:** Hardcoding third-party HTTPS URLs with pinned `sha256` hashes inside a static build-time catalog while rejecting remote manifest refresh means any upstream URL change or re-encode permanently breaks downloads for shipped builds—while forcing v1 to build an HTTPS downloader, retry backoff, `.part` atomic rename, SHA-256 verification, and 1.5 GB LRU cache.
*   **Rationale & Recommendation:** Since v1 already bundles 6 offline starter loops and local video/photo import, consider deferring the remote catalog + LRU cache to v2 (or pairing it with controlled hosting and an updatable manifest).

### 6. Custom Dual-Deck A/B Crossfading Preview Engine Is Over-Engineered for v1 — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan (`241-243`); `DualDeckPreview.tsx` (`567-569`)
*   **Discrepancy Description:** Synchronizing two stacked `<video>` elements (`Deck A`/`Deck B`) plus CSS `<img>` pan/zoom to `wavesurfer.js` via `requestAnimationFrame`, pre-seeking standby decks, and holding `< 80 ms` A/V sync parity with FFmpeg `xfade` is complex and prone to Chromium seeking glitches.
*   **Rationale & Recommendation:** Use a single `<video>` element in v1 preview (looping or switching cleanly at clip boundaries) and let FFmpeg handle smooth crossfade rendering on export.

### 7. Custom Rotating Logger, Token Redactor, and Zip Diagnostic Bundler Reinvent Existing Tools — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** NFRs (`401`); `package.json` (`434`); `diagnosticsService.ts` (`537-539`); `App.tsx` (`550`)
*   **Discrepancy Description:** Building custom rotating JSONL logs (`5 x 5 MB`), per-IPC `jobId` correlation, regex redaction for "future API tokens" (v1 has no API keys), and an `archiver`-based `.zip` bundler is excessive for a local-only v1 desktop app.
*   **Rationale & Recommendation:** Reuse `electron-log` and expose a simple "Open Logs Folder" action instead of maintaining custom log rotation, redaction, and zip bundling.

### 8. Read-Only `ebur128` Loudness Scan on Every Import Violates YAGNI and Risks Import Latency — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** `ProjectTimelineIR` (`177`); Technical Plan (`237`); `mediaIngestService.ts` (`520-522`); `AudioDropzone.tsx` (`559`)
*   **Discrepancy Description:** Running a full-file FFmpeg `ebur128` scan on every audio import solely to show an advisory badge competes with the `<= 2 seconds` import latency target and surfaces technical LUFS concepts to non-technical users.
*   **Rationale & Recommendation:** Drop `ebur128` scanning in v1; the waveform visually shows loudness and `alimiter` already prevents clipping during export.

### 9. High-Level Technical Plan Drops Into Implementation Weeds — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan (`233-238`, `244`, `255-292`)
*   **Discrepancy Description:** Per `zoom-out-standard.md` Section 3 (Anti-Weeds), the high-level architecture section should stay at components, interfaces, and data flows rather than embedding exact FFmpeg filtergraph strings (`scale=W:H:...`, `setsar=1`, `settb=AVTB`, `atrim=...`, `alimiter=limit=0.98`, `-deadline good -cpu-used 4 -row-mt 1`), peak bucket counts (`~2,000`), undo stack caps (`50`), and kill timings (`SIGTERM -> 3s -> SIGKILL`).
*   **Rationale & Recommendation:** Keep the Technical Plan at the stage/interface level and move exact CLI strings and constants into the Detailed Implementation Plan (or code).

---

### 10. Premature Schema Migration & Downgrade Protection in v1 — Severity: Nit
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** NFRs (`400`); `persistenceService.ts` (`533-535`)
*   **Discrepancy Description:** Writing `.bak` backup-before-migrate logic and forward-compatibility (`schemaVersion > 1`) downgrade guards when only `schemaVersion: 1` exists is premature.
*   **Rationale & Recommendation:** Use `electron-store` (or simple JSON read/write for v1 settings) instead of custom atomic migration code.

### 11. 4K Export Preset (`youtube-4k`) Upscaling 1080p Starter Loops — Severity: Nit
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Export Presets (`263`); `resources/starter-loops/` (`462`)
*   **Discrepancy Description:** Bundled starter loops are 1080p, so `youtube-4k` (`18000k`, ~684 MB / 5 min) mostly upscales 1080p footage without detail gain while inflating render time and scratch disk use.
*   **Rationale & Recommendation:** Limit v1 presets to 720p and 1080p; add 4K once native 4K visual sources exist.

### 12. Custom Undo/Redo Stack Instead of Standard Zustand Middleware — Severity: Nit
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan (`244`); `projectStore.ts` (`553-555`)
*   **Discrepancy Description:** Building a custom 50-step snapshot undo/redo stack in Zustand reinvents standard middleware (`zundo`).
*   **Rationale & Recommendation:** Reuse `zundo` (or evaluate if simple reset/undo is sufficient for two trim handles and a volume slider).

### 13. Redundant Multi-Pass Audio Decoding During Ingest — Severity: Nit
*   **Reviewer Lens:** `egm-inventive-catalyst`
*   **Affected Scope:** Technical Plan (`220-225`); `mediaIngestService.ts` (`507-509`)
*   **Discrepancy Description:** Running separate FFmpeg decode passes for PCM peak extraction, `ebur128` loudness scanning, and preview transcoding wastes CPU and disk I/O on long recordings.
*   **Rationale & Recommendation:** If `ebur128` is retained, combine peak extraction, loudness measurement, and optional preview transcoding into a single FFmpeg split filtergraph pass.

### 14. Single-URL Fragility Under Static Build-Time Catalog Policy — Severity: Nit
*   **Reviewer Lens:** `egm-inventive-catalyst`
*   **Affected Scope:** Open Questions (`74`); `VisualAsset` (`146-162`); Alternative J (`349-353`); `catalogAndCacheService.ts` (`511-513`)
*   **Discrepancy Description:** Pinning each `curated-remote` clip to one `remoteUrl` makes upstream link rot between releases an unrecoverable dead end for that clip.
*   **Rationale & Recommendation:** If the static remote catalog stays in v1, support an ordered `remoteUrls: string[]` fallback list (verified against the same `sha256`) and offer one-click fallback to the bundled offline starter loop on download failure.
