# Goldfish Review Report — Stage 7 (Critic Review)

**Target:** `docs/designs/audio_to_video_creator.md` (`FeatureRange: 1-412`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

## Severity Summary

*   **Blocker:** 4
*   **Major:** 11
*   **Nit:** 13

---

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

#### 1. Multi-Clip Chunked `xfade` + `concat -c:v copy` Produces Hard Cuts and Broken Seams — Severity: Blocker
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Technical Plan — *Stage 1 & Stage 2: Video Assembly* (`258-272`)
*   **Discrepancy Description:** Processing `multi-flow` `xfade` in 6-clip batches and joining batches with `concat -c:v copy` leaves a hard jump cut between clip 6 and clip 7 (violating CUJ 2). In both `single-loop` and `multi-flow`, joining MP4 segments via `concat -c:v copy` and truncating with `-t T` corrupts tails or stutters at seams if encoders emit B-frames, open GOPs, or MP4 edit lists (`elst`). Stage 1 also omits its intermediate codec/container (lossy intermediates cause double generation loss; lossless intermediates blow past the 2.25 GB scratch budget at 4K).
*   **Rationale & Recommendation:** Specify Stage 1's intermediate format/codec and reconcile its scratch cost (or fuse Stage 1 into Stage 2). Mandate closed-GOP, zero-B-frame (`-bf 0`), matching timebase/SPS/PPS encoding into a transport-friendly intermediate (`.ts`/`.mkv`) for `concat -c:v copy`. Redesign `multi-flow` so cyclic sequences or batch boundaries preserve smooth crossfades without hard cuts.

#### 2. `libvpx-vp9` Software Fallback Breaks Latency, Bitrate Estimation, and Desktop Playback — Severity: Blocker
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** CUJ 1 (`61`); Technical Plan — *Encoder Probing & Export Presets* (`242-246`); NFRs (`364`, `369`)
*   **Discrepancy Description:** `libvpx-vp9 -deadline good -cpu-used 4 -row-mt 1` on a 4-core CPU typically runs at 3–10 fps at 1080p30 (violating `<= 2.5x real-time`), takes hours at 4K, misses single-pass target bitrates by 30–50%+ (breaking the `~10%` size estimate), and **VP9-in-MP4 does not play in macOS QuickTime Player or default Windows players** when users click **Reveal in Finder / Explorer**.
*   **Rationale & Recommendation:** Re-evaluate the LGPL software fallback (e.g., runtime-fetched Cisco `libopenh264` for universal H.264-in-MP4 compatibility and speed, or relax VP9 speed/accuracy/4K/QuickTime expectations explicitly with user warnings).

#### 3. Missing `## Risks & Mitigations` Section and Storage Budget Contradiction — Severity: Blocker
*   **Reviewer Lens:** `egm-design`, `egm-structural`
*   **Affected Scope:** Document-wide (`1-412`); CUJ 4 (`84-92`); Pre-Flight (`276`); Storage Budget (`371-379`)
*   **Discrepancy Description:** `feature-spec-standard.md` requires a dedicated `## Risks & Mitigations` (or `## Risks & Limits`) section; risks are currently scattered without consolidated mitigations. Separately, the 4.0 GB budget caps `Temporary render scratch headroom <= 2.25 GB`, while CUJ 4 supports 30-minute audio files whose `2.5 * estimatedBytes` pre-flight check requires `3.62 GB` at 1080p and `10.58 GB` at 4K.
*   **Rationale & Recommendation:** Add a dedicated top-level `## Risks & Mitigations` section. Separate static/cached app footprint (`<= 1.75 GB`) from user-dependent transient render scratch, specify maximum supported duration per preset, and clarify how the `2.5x` check applies when scratch and output share a disk vs. reside on different volumes.

#### 4. Unlinked `"Rejected by author:"` Attributions Violate Alternatives Rule — Severity: Blocker
*   **Reviewer Lens:** `egm-structural`, `egm-design`
*   **Affected Scope:** `## Open Questions` (`43`); `## Alternatives Considered` (`299`, `305`, `311`, `335`, `353`)
*   **Discrepancy Description:** `feature-spec-standard.md` forbids attributing rejections to a maintainer/author without linking an issue, discussion, or PR. Alternatives A, B, C, G, and J open with `Rejected by author:` without links.
*   **Rationale & Recommendation:** State the concrete technical, licensing, or scope trade-off directly (removing unlinked `Rejected by author:` phrasing), or attach links to the corresponding decision record.

---

### Majors

#### 5. `### Future Improvements` Incorrectly Nested Under `## Non-Functional Requirements` — Severity: Major
*   **Reviewer Lens:** `egm-structural`
*   **Affected Scope:** `## Non-Functional Requirements` -> `### Future Improvements` (`369`, `405-410`)
*   **Discrepancy Description:** `### Future Improvements` lists functional v2 roadmap features (BYOK, local ML, mid-clip deletion, procedural visuals) nested under `## Non-Functional Requirements`.
*   **Rationale & Recommendation:** Promote `### Future Improvements` to a top-level H2 (`## Future Improvements`).

#### 6. Uncalibrated Copyright / Content ID, Latency, and Whisper Claims — Severity: Major
*   **Reviewer Lens:** `egm-style`
*   **Affected Scope:** Overview (`11`), Goals (`25`), `VisualAsset` (`141`), CUJ 1 (`55`), Media Ingest (`237`, `240`), Alternative H (`340`)
*   **Discrepancy Description:**
    *   Lines 11, 25, and 141 imply `CC0`/Public Domain metadata guarantees zero YouTube Content ID claims (false claims can still occur on public-domain footage).
    *   Lines 55 and 240 use vague timing ("within a few seconds") instead of referencing the `<= 2 seconds` NFR target; Line 237 leaves "severe clipping" without a numeric dBTP threshold.
    *   Alternative H (Line 340) asserts Whisper accuracy/speed failures without tying them to the baseline hardware target (4-core CPU / 8 GB RAM) or citing a benchmark.
*   **Rationale & Recommendation:** Calibrate copyright wording to "reduces copyright-claim risk and removes attribution requirements"; reference concrete `<= 2s` and dBTP thresholds (or drop `ebur128`); qualify Whisper runtime claims against the baseline hardware spec.

#### 7. Static Build-Time CC0 Catalog Lacks Hosting, Mirror, and Failure-UX Specification — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Open Questions (`48`); `VisualAsset` (`147-148`); Alternative J (`337-341`); NFRs (`360`)
*   **Discrepancy Description:** Remote CC0 clips are pinned by `remoteUrl` + `sha256` with no remote manifest refresh and no auto-update, yet no hosting provider, mirror fallback, or 404/hash-mismatch UX is defined.
*   **Rationale & Recommendation:** Define the hosting strategy (e.g., immutable GitHub Release assets), add `remoteUrls: string[]` mirrors, and specify degraded UI fallback to bundled starter loops on download/hash failure.

#### 8. Audio Stream-Copy Missing ADTS Bitstream Filter, Stream Mapping, and VBR MP3 Handling — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Goals (`27`); Media Ingest (`207`); Stage 2 Audio Branching (`273-274`)
*   **Discrepancy Description:** Stream-copying raw `.aac` (ADTS) into `.mp4` fails without `-bsf:a aac_adtstoasc`; consumer `.mp3`/`.m4a` files with embedded cover art (`mjpeg`/`png`) can break muxing without explicit `-map 0:v:0 -map 1:a:0 -dn -sn`; VBR `.mp3` files can report inaccurate `ffprobe` durations.
*   **Rationale & Recommendation:** Mandate explicit `-map` rules, conditional `-bsf:a aac_adtstoasc`, and automatic fallback to AAC re-encoding when container/codec/VBR compatibility checks fail.

#### 9. Live Preview Fails for Volume > 100%, Still Images, and iPhone HEVC `.mov` Clips — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** CUJ 3 (`75`); `VisualAsset` (`143`); Media Ingest & Preview (`214`, `217-219`)
*   **Discrepancy Description:** HTML5 `<audio>.volume` clamps at `1.0` (100%), so previewing `135%–200%` volume requires Web Audio `GainNode` + `DynamicsCompressorNode`. Dual-deck `<video>` does not specify still-image pan/zoom preview, and no local-video preview proxy exists for iPhone HEVC/H.265 `.mov` files on Windows/Linux.
*   **Rationale & Recommendation:** Specify Web Audio `GainNode` + limiter routing for preview gain > 100%, define still-image preview handling, and add preview proxy generation for Chromium-unsupported local video codecs.

#### 10. Security Hardening Gaps in `app-media://` Protocol and FFmpeg Ingest — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Process Boundaries (`128-132`); Media Ingest (`209`); FFmpeg Pipeline (`232`); Security (`359`)
*   **Discrepancy Description:** Passing raw filesystem paths over `app-media://` risks URL-decoding/symlink/NFC-NFD bypasses and leaks local paths to the Renderer. `-protocol_whitelist file,pipe` does not block local file inclusion via `hls`/`concat`/QuickTime external reference demuxers. Ingest calls lack timeouts and max input caps.
*   **Rationale & Recommendation:** Use opaque IDs (`app-media://asset/<assetId>`) resolved via an in-memory map in Main; enforce an explicit `ffprobe` demuxer allowlist (blocking `hls`, `concat`, `rtp`, `sdp`) and per-job subprocess timeouts/size caps.

#### 11. Hardware Encoder Probing, Linux VAAPI Flags, and Driver-Hang Watchdog Underspecified — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** CUJ 4 (`91`); Encoder Probing (`236-243`); Pre-Flight (`277-278`)
*   **Discrepancy Description:** A single 1-frame startup probe does not verify 4K H.264 capability; Linux `h264_vaapi` requires `-vaapi_device` and `format=nv12,hwupload`; mid-export fallback does not clarify Stage 1 reuse, and hung GPU drivers need an `out_time_us` stall watchdog.
*   **Rationale & Recommendation:** Probe per-preset resolution, specify Linux VAAPI upload pipeline, preserve Stage 1 outputs on Stage 2 retry, and add a stall watchdog timeout triggering software fallback.

#### 12. Windows Cancellation (`SIGTERM`), LRU Eviction Races, and Missing Export Concurrency Guards — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Pre-Flight (`278`); Storage Budget (`375`); Persistence (`392`)
*   **Discrepancy Description:** `SIGTERM` on Windows terminates ungracefully and can leave file locks causing `EBUSY` on scratch deletion; LRU cache eviction does not pin active/exporting assets; no lock prevents editing/re-exporting during an active render; missing `sourcePath` on session restore is unhandled.
*   **Rationale & Recommendation:** Send `'q'` to FFmpeg `stdin` on Windows with 3s escalation to `taskkill /T /F` and retry cleanup; pin active/exporting asset IDs from LRU eviction; lock timeline edits during export; validate `sourcePath` existence on session restore and pre-export.

#### 13. Unsigned Desktop Binaries Undermine Non-Technical Onboarding — Severity: Major
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Overview (`10`); Non-Goals (`41`); Release Rollback (`394`)
*   **Discrepancy Description:** macOS 15 (Sequoia) removed right-click -> Open for unsigned apps, and Windows SmartScreen blocks unsigned installers—creating a major barrier for social-media-only users.
*   **Rationale & Recommendation:** Move this risk into `## Risks & Mitigations` with explicit macOS Sequoia / Windows 11 launch instructions and note a low-cost signing path (e.g., SignPath Foundation for OSS Windows signing, Apple Developer Program for macOS) as a public-release gate.

---

### Nits

#### 14. Preset Table Arithmetic vs. `1.03` Formula & Units — Severity: Nit
*   **Reviewer Lens:** `egm-structural`, `egm-design`
*   **Affected Scope:** Export Presets (`249-269`)
*   **Discrepancy Description:** Table values (~141 / ~234 / ~684 MB) omit the `* 1.03` multiplier in the formula immediately below (~145 / ~242 / ~705 MB decimal at 256 kbps audio) and do not specify MB vs. MiB.
*   **Rationale & Recommendation:** Reconcile table values with the stated formula and specify decimal MB and assumed audio bitrate.

#### 15. `VisualAsset.sha256` Required for Local Files & Missing Minimum Trimmed Duration — Severity: Nit
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** `VisualAsset` (`148`); `ProjectTimelineIR` (`163`)
*   **Discrepancy Description:** Hashing multi-GB local videos on import stalls UX; `trimStartSec < trimEndSec` permits sub-second trims (`0.05s`) that break `crossfadeSec` (`1.5s`).
*   **Rationale & Recommendation:** Make `sha256?: string` optional for `source: 'local'` and enforce `trimEndSec - trimStartSec >= 1.0` (with defined behavior when `< crossfadeSec`).

#### 16. Dual Full-File FFmpeg Passes on Import — Severity: Nit
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Media Ingest (`211-213`)
*   **Discrepancy Description:** Running separate full-file passes for PCM peaks and `ebur128` decodes long audiobooks twice before preview is ready.
*   **Rationale & Recommendation:** Combine into one pass or run `ebur128` asynchronously (or drop `ebur128` per Stage 5).

#### 17. Portrait Media Center-Cropping & Non-Latin Font Fallback — Severity: Nit
*   **Reviewer Lens:** `egm-design`
*   **Affected Scope:** Mood/Localization (`177`); Stage 1 (`260`)
*   **Discrepancy Description:** Center-cropping 9:16 videos to 16:9 can cut off subjects without warning; minimal Linux installs may lack Tamil fonts.
*   **Rationale & Recommendation:** Warn on portrait media import and bundle/specify a fallback font (e.g., Noto Sans Tamil).

#### 18. Internal Naming & Scope Consistency (`schema_version` vs. `schemaVersion`, Goals Line 29) — Severity: Nit
*   **Reviewer Lens:** `egm-structural`
*   **Affected Scope:** Architecture Diagram (`122`) vs. `ProjectTimelineIR`/`Persistence` (`401`); Goals (`29`) vs. Budget Table (`385-393`)
*   **Discrepancy Description:** Diagram uses `schema_version` while contracts use `schemaVersion`; Line 29 omits temporary render scratch headroom from the 4 GB cap summary.
*   **Rationale & Recommendation:** Standardize on `schemaVersion` and align Line 29 with the storage budget table.

#### 19. Markdown Layout Symmetry (Horizontal Rules, Bold Colons, Heading Blank Lines) — Severity: Nit
*   **Reviewer Lens:** `egm-structural`
*   **Affected Scope:** Document-wide (`3-412`)
*   **Discrepancy Description:** Asymmetric horizontal rules, mixed `**Label:**` vs. `**Label**:` formatting, and missing blank lines after H4/H3 headings.
*   **Rationale & Recommendation:** Standardize heading spacing, bold-colon placement, and horizontal rules.

#### 20. Copy-Editing Tightening (Filler "clean/cleanly", Overloaded CUJ 4, Run-On Sentences) — Severity: Nit
*   **Reviewer Lens:** `egm-style`
*   **Affected Scope:** Overview (`11`), The Problem (`15`, `19`), Goals (`27`), Non-Goals (`35`, `39`), CUJ 2 (`65-66`), CUJ 4 (`77-84`), `VisualAsset` (`151`), Future Improvements (`406`)
*   **Discrepancy Description:** Redundant "cleaned up cleanly" (Line 84), repeated vague "clean/cleanly" filler, overloaded CUJ 4 merging three unrelated preconditions, 64-word Overview sentence, 75-word BYOK bullet, vague inline comment (`populated if ever needed`), and speculative funding caveats.
*   **Rationale & Recommendation:** Split overloaded sentences/CUJ 4, remove redundant/vague filler, and make comments concrete.
