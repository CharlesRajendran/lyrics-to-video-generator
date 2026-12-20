# Goldfish Review Report — Stage 8 (Intermediate Zoom Out Review)

**Target:** `docs/designs/audio_to_video_creator.md` (`1-622`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

## Severity Summary

*   **Blocker:** 2
*   **Major:** 5
*   **Nit:** 1

---

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

#### 1. Static Remote CC0 Catalog + 1.5 GB LRU Cache Compounds Into an Unhosted, Over-Engineered Subsystem — Severity: Blocker
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Open Questions (`48`), CUJ 2 (`67-76`), `VisualAsset` (`160-177`), Alternative J (`353-357`), Storage Budget (`393-402`), `validate-catalog.mjs` (`452-454`), `cc0-catalog.json` (`464-466`), `catalogAndCacheService.ts` (`524-526`)
*   **Discrepancy Description:** Hardcoding remote URLs + pinned `sha256` without remote manifest refresh (Stage 5) now compounds with missing zero-cost hosting (Stage 6) and Stage 7 demands for mirror URLs, 404/hash-mismatch UX, and pinned LRU eviction locks. Building a full HTTPS downloader, retry backoff, mirror fallback, SHA-256 verifier, atomic `.part` cache, and pinned LRU cache in v1 is unnecessary when v1 already bundles 6 offline starter loops (`<= 60 MB`) and local file import.
*   **Rationale & Recommendation:** Cut `cc0-catalog.json`, on-demand HTTPS downloading, and the 1.5 GB LRU cache from v1. Ship v1 strictly with bundled offline starter loops and local video/photo import, deferring remote catalogs to v2 when an updatable manifest and hosting strategy exist.

#### 2. 4K Preset + Unbounded Multi-Clip Batching + `libvpx-vp9` Fallback Creates an Export Complexity Spiral — Severity: Blocker
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Goals (`25`), Encoder Probing & Presets (`253-281`), Stage 1 & Stage 2 (`283-305`), NFRs (`387-402`), `encoderProbe.ts` (`514-516`), `exportEngine.ts` (`528-534`)
*   **Discrepancy Description:** Three coupled choices compound across Stages 5–7: `youtube-4k` upscales 1080p starter loops while pushing 30-minute scratch requirements to ~10.6 GB and breaking 4K hardware/CPU targets; `multi-flow` 6-clip batching causes hard seam cuts, double lossy encodes, and B-frame/open-GOP corruption; and `libvpx-vp9` fails QuickTime playback, misses target bitrate by 30–50%+, and misses `<= 2.5x real-time`.
*   **Rationale & Recommendation:** Cut `youtube-4k` from v1 (ship 720p and 1080p only). Simplify `multi-flow` to a single cyclic loop unit of up to `K <= 6` unique clips wrapped once (`C_K -> C_1`) and tiled with closed-GOP, zero-B-frame `concat -c:v copy` (skipping Stage 1 for compliant 1080p starter loops and fusing Stage 1+2 for `single-loop`). Resolve the LGPL software fallback (`libopenh264` vs. explicitly scoped VP9 limits) on 720p/1080p before Stage 9.

---

### Majors

#### 3. Dual-Deck A/B Crossfading Preview + 200% Gain/HEVC Proxies Over-Engineers Preview — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** CUJ 3 (`78-83`), Media Ingest & Dual-Deck Preview (`240-244`), `mediaIngestService.ts` (`518-520`), `DualDeckPreview.tsx` (`566-568`)
*   **Discrepancy Description:** Synchronizing dual `<video>` decks plus CSS `<img>` pan/zoom to `< 80 ms` drift, plus Stage 7's Web Audio `GainNode`/`DynamicsCompressorNode` chain for 200% volume and HEVC `.mov` preview proxies, turns v1 preview into a mini-NLE.
*   **Rationale & Recommendation:** Replace `DualDeckPreview` with a single `<video>` (or `<img>`) preview element in v1 and let FFmpeg render crossfades and `zoompan` on export. Consider capping v1 volume at `0%–100%` (or keeping gain preview minimal without dual-deck sync).

#### 4. Custom Logging, Zip Bundling, Schema Migration, and Undo/Redo Reinvent Standard Libraries — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan (`244`), NFRs (`400-401`), `package.json` (`434-435`), `persistenceService.ts` (`536-538`), `diagnosticsService.ts` (`540-542`), `projectStore.ts` (`553-555`), `catalogAndPersistence.test.ts` (`586-588`)
*   **Discrepancy Description:** Hand-rolled rotating JSONL logs + future-token redaction + `archiver` `.zip` bundler, custom `schemaVersion` `.bak` migration + `session.json` auto-restore (still missing local `assetId -> localPath` persistence), and a custom 50-step Zustand undo stack reinvent off-the-shelf libraries.
*   **Rationale & Recommendation:** Reuse `electron-log` + an "Open Logs Folder" action, `electron-store` for v1 settings only (defer `session.json` auto-restore and schema migrations to v2), and `zundo` for undo/redo.

#### 5. Speculative v2 Provider Interfaces (`providers.ts`) Violate YAGNI and Cause Contradictions — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Technical Plan — *4. v2 Extension Seams* (`208-231`), `providers.ts` (`480-482`), `catalogAndCacheService.ts` (`524-526`)
*   **Discrepancy Description:** `MetadataEnrichmentProvider` has zero v1 implementations, `VisualDiscoveryProvider` carries unused v2 fields (`requiresApiKey`, `search?()`), and `requiresNetwork: boolean` contradicts `catalogAndCacheService.ts`.
*   **Rationale & Recommendation:** Delete `src/shared/types/providers.ts` and call concrete v1 functions directly; extract provider interfaces in v2 when a second implementation exists.

#### 6. `ebur128` Loudness Scan and Format-Allowlist Bloat Add Ingest Complexity — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Goals (`20`), `ProjectTimelineIR` (`188`), Media Ingest (`235-240`), Alternative L (`381`), `mediaIngestService.ts` (`518-520`), `AudioDropzone.tsx` (`557-559`)
*   **Discrepancy Description:** Full-file `ebur128` scanning competes with the `<= 2s` import target and introduces technical LUFS/dBTP concepts; stray `.amr`/`.wma`/`.3gp`/`.mkv` mentions contradict the primary consumer audio allowlist.
*   **Rationale & Recommendation:** Drop `ebur128` scanning in v1 and lock the audio allowlist strictly to `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, plus `.mp4`/`.mov` audio extraction.

#### 7. High-Level Technical Plan Weeds & Structural/Security Cleanup — Severity: Major
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Process Boundaries (`128-132`), Technical Plan (`235-305`), Alternatives (`310-357`), `### Future Improvements` (`405-410`)
*   **Discrepancy Description:** Technical Plan embeds low-level FFmpeg CLI flags, peak counts, undo caps, and kill timings better kept in Detailed Implementation; `app-media://` using raw paths is both more complex and less secure than opaque IDs (`app-media://asset/<assetId>`); and Stage 7 structural gaps (`## Risks & Mitigations`, H2 `## Future Improvements`, unlinked `Rejected by author:` lines) remain open.
*   **Rationale & Recommendation:** Move low-level CLI flags out of Technical Plan, switch `app-media://` to opaque asset IDs, add `## Risks & Mitigations`, promote `## Future Improvements` to H2, and state concrete trade-offs instead of unlinked `Rejected by author:` lines.

---

### Nits

#### 8. Remaining Spec Arithmetic and Naming Inconsistencies — Severity: Nit
*   **Reviewer Lens:** `egm-zoom-out`
*   **Affected Scope:** Architecture Diagram (`122`), `VisualAsset` (`172`), `ProjectTimelineIR` (`185`), Export Presets (`269-281`), Storage Budget (`393-402`), Verification Plan (`595`, `616`)
*   **Discrepancy Description:** Preset table numbers vs. `* 1.03` formula, `~10%` vs. `+/- 15%` accuracy targets, `schema_version` vs. `schemaVersion`, optional `sha256` on local files, minimum trimmed duration (`>= 1.0s`), and static vs. transient scratch budget need alignment before Stage 9.
*   **Rationale & Recommendation:** Reconcile these details alongside the structural cleanup pass.
