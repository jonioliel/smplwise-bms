# COLORFIX-FRAME-2633 - the colour fix dropped the picture after every keyframe

Branch `fix/COLORFIX-FRAME-2633` from `origin/release/2632-all` (`2d186436f`), worktree `C:\cloude\wt-colorfix-2633`. Target 2.63.2 (the lead, 13.12: merged into
`release/2632-all` at `401734d36` for the second 2.63.2 gate; this note first said 2.63.3).
Evidence: the private notes `private/planning/nmc_greentile_test_2026-12-12.md` (the decisive test) and
`private/planning/nmc_webrtc_diag_2026-12-12.md` (the diagnosis). Raw captures stay in `private-evidence/`; nothing was copied.
PC only: no NMC access, no runner, no device and no go2rtc contacted.

## The defect

The per-recorder colour fix ("תיקון צבעים בזרם", `nvr_extra.color_fix`, COLOR-FLAG-2620, in 2.62) puts ffmpeg's `h264_metadata`
bitstream filter into the go2rtc source of a Provision recorder. At NMC, with the fix on, every sub stream of the recorder nvr-2 lost
the first picture after each keyframe: 49 pictures per 50-picture GOP. Chrome's hardware decoder (D3D11) fills that gap with an empty
reference picture, and the whole GOP renders dark green. The decisive test on site (12.12): fix on = 16 of 31 tiles green, fix off =
0 of 31; the stream itself has 49 per GOP with the fix and 50 without.

## Root cause

`h264_metadata` (and `hevc_metadata`) do not only rewrite the SPS. They parse **every unit of every access unit** through ffmpeg's
coded-bitstream layer: SEI, filler, delimiters, slice headers. When one unit cannot be read, the filter fails the whole access unit
(`Failed to read access unit from packet`). ffmpeg logs `Error applying bitstream filters to a packet` and continues **without that
packet**. A plain `-c copy` never parses the unit and passes the packet. go2rtc starts ffmpeg with log level `error` and keeps its
output at debug level, so nothing showed in the add-on log.

The nvr-2 sub streams carry such a unit in the access unit of the picture after each keyframe. Two independent readings of the site
captures say so:

| capture (nvr-2 ch26 sub, through Arx) | keyframe to next sample | pictures per GOP |
|---|---|---|
| fix off | **1 tick**, then 7199 ticks to the next (90 kHz) | 50 |
| fix on | 7200 ticks | 49 |
| other recorders, fix on (nvr-1 sub, nvr-3 sub, nvr-2 main) | 3600 ticks | 50 |

With the fix off, the picture after the keyframe is there but stamped one tick after the keyframe instead of 3600. That is ffmpeg's
`Non-monotonic DTS ... changing to previous+1` repair: the access unit of that picture **starts with something that carries the
keyframe's timestamp**. ffmpeg's H.264 parser files a non-picture unit that arrives after a picture (an SEI, for instance) with the
**next** picture, and the access unit takes the timestamp of its first unit. So the recorder sends an extra unit right after each
keyframe, with the keyframe's timestamp; it lands in front of the next picture; the metadata filter cannot read it and the picture goes
with it. go2rtc's H.264 depacketiser drops a leading SEI or delimiter, which is why no capture taken through Arx shows the unit.

### Reproduction (this PC, ffmpeg 9.0.1, no site access)

The unfiltered site capture (complete, 50 per GOP) was replayed over a local RTSP server (TCP interleaved RTP, 25 fps) into ffmpeg
with go2rtc 1.10.0's exact command line (`-fflags nobuffer -flags low_delay -timeout 5000000 -user_agent go2rtc/ffmpeg -rtsp_flags
prefer_tcp -i <rtsp> [-bsf:v <chain>] -c:v copy -an ... -f rtsp <sink>`), and the RTP that ffmpeg sent on was recorded. Pictures were
counted from the unit types, without a decoder.

| what the replay sent | no filter | 2.62 filter (`h264_metadata` alone) | new chain |
|---|---|---|---|
| clean timestamps | 50 / 50 | 50 / 50, VUI 1/1/1 | 50 / 50, VUI 1/1/1 |
| the picture after the keyframe repeats the keyframe's timestamp, nothing else | 50 / 50, that picture at +1 tick | 50 / 50, VUI 1/1/1 | 50 / 50, VUI 1/1/1 |
| a truncated SEI with the keyframe's timestamp, then the picture on time | 50 / 50, that picture at **+1 tick**, next at +7200 | **49 / 49**, keyframe to next 7200, `Failed to read access unit` x3 | **50 / 50**, VUI 1/1/1, 0 errors |
| an SEI without its end bits, same placing | 50 / 50, +1 tick | **49 / 49** | **50 / 50**, VUI 1/1/1 |
| a malformed filler unit after the keyframe | 50 / 50 | **every keyframe dropped** (no decodable stream) | **50 / 50**, VUI 1/1/1 |
| a well-formed SEI or delimiter, same placing | 50 / 50, +1 tick | 50 / 50 | 50 / 50 |

The third row reproduces both site fingerprints at once: the +1 tick sample with the fix off, and 49 per GOP with a 7200-tick hole
with the fix on. A repeated timestamp alone does not lose anything, so the timestamp is a symptom and the unreadable unit is the cause.
The same loss happens offline on a file (the regression test), so RTSP is not required.

### What is not proven

- **The unit itself was not seen on the wire.** Nothing was captured directly from the recorder, and go2rtc removes a leading SEI /
  delimiter before any consumer. That it is an SEI is an inference; the fix does not depend on the type (see below).
- **The add-on's ffmpeg version is not verified.** go2rtc's image installs Alpine's `ffmpeg` package (no pinned version); the earlier
  synthetic test on the runner used 6.1.1. The reproduction here ran on 9.0.1 only. `filter_units` with `pass_types` / `remove_types`
  has been part of ffmpeg since 4.0, and the chain syntax (`a,b`) is older, per ffmpeg's documentation; not run here on 6.x - 8.x.
  **Since then (13.12):** run through a real go2rtc 1.10.0 with its own ffmpeg 8.1.3, and file to file on 6.1.1 (section "Verification
  through a real go2rtc 1.10.0"); the image NMC runs is still not verified, and 7.x was not run.
- Why only the nvr-2 sub streams carry the unit (nvr-3 is the same model and firmware) is unknown; it is a camera or recorder setting.

## The fix

The metadata filter is never handed a unit it does not need. `filter_units` runs first in the same `-bsf:v` chain; it splits a packet
into units **without parsing their content** and passes only coded slices and parameter sets
(`services/recorders/vendor_io.py`, `COLOR_FIX_GUARDS`, `color_fix_chain`):

| codec | `-bsf:v` value |
|---|---|
| H.264 | `filter_units=remove_types=6,filter_units=pass_types=1-8,h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1` |
| H.265 | `filter_units=pass_types=0-34,hevc_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1` |

- H.264 keeps unit types 1-5 (slices) and 7-8 (SPS, PPS); H.265 keeps 0-34 (slices, VPS, SPS, PPS). SEI, access unit delimiters,
  filler, end-of-sequence and vendor-private units are removed, whatever their content.
- The go2rtc source stays two `#raw=` parameters (`#raw=-bsf:v#raw=<chain>`). The chain has no space and no `|` (two `filter_units`
  steps instead of `pass_types=1-5|7-8`), so the source uses only characters already proven there, plus the chain's comma. go2rtc
  1.10.0 validates a source for whitespace only and splits options on `#` and the first `=` (source read, not run).
- The export's remux (`vendor_io.color_fix_ffmpeg_args`, COLOR-FOLLOWUP-2621) gets the same chain: the same filter on a recording has
  the same weakness. The manifest still names the rewriting filter (`h264_metadata` / `hevc_metadata`), through the new
  `vendor_io.color_fix_filter_name`.
- Nothing else changes: the setting, its default (`auto` = on for Provision), the codec guard, the cold-start hold-off and the health
  check are as before. `off` and the native RTSP source carry no filter at all.

### Effects to know

- **One rewrite per stream after the upgrade.** The new source differs visibly from the 2.62 one, so each filtered stream is deleted
  and written once on its next live open or stream sync, also with viewers attached (NMC-VIDEO-2632 rule: a real change). This is
  the same one-time blip as the 2.62 upgrade. In the 2.63.2 train (with FIX-2632-REVIEW) a WATCHED stream is listed by its
  connection, which matches both sources; the change is seen in the ffmpeg command go2rtc 1.10.0 lists for the running producer
  (the old chain), so it is still written once with viewers attached and then left alone
  (`tests/test_release_2632_fixes_together.py`, RELEASE-2632-ALL). A go2rtc that lists no such command defers a watched stream
  that has no record until nobody watches it.
- **SEI is no longer passed on a filtered stream.** Browsers do not need it and go2rtc already dropped a leading one. An export that
  gets the colour fix loses the recorder's SEI and delimiters as well (it was already rewritten in the SPS); an export without the fix
  is copied as before.
- If the chain did not start on some ffmpeg, the existing hold-off (COLOR-FOLLOWUP-2621 M1) serves the stream without the filter and
  health says so; the fix cannot leave a camera without video.

## The restart question

The diagnosis (section 7, step 4) told the owner that switching the colour fix needs no Arx restart. **That was wrong; the code
confirms a restart is needed.** `services/connection_store.py`: the connection, its Advanced options included, is loaded once at
start-up (`load_effective`), "a save or a removal never changes the running process", and the save answers `restart_required: true`
with `pending_restart` until the next start (CR-022 section 5). The connection screen says so. The private diagnosis was corrected.

Is that a defect? For the user, a colour-fix switch that waits for a restart is unexpected, and a later rewrite of each stream would be
enough. But it is the approved CR-022 behaviour for every connection field, and the loaded settings object is shared by every worker
of the process. Applying one Advanced option live means a second, mutable source of truth beside it. That is not a small safe change
and it is outside this fix. Proposed as its own row (below); not implemented.

## Tests

- New `tests/test_colorfix_frame_2633.py`, 15 tests:
  - the chain: the metadata filter is last and never first; the guards pass exactly the needed unit types (both codecs); the chain
    uses only `[A-Za-z0-9_=:,-]`; unknown codecs get nothing; the go2rtc source and the export arguments carry the same chain; `off`
    and native sources carry none; the 2.62 source compares as different (written once) and the new one as unchanged, also when go2rtc
    hides the credentials;
  - the real ffmpeg on a synthetic clip (testsrc, 100 frames, 25 fps, GOP 50, no B-frames, VUI 0/0/0, H.264 and H.265) with a
    truncated SEI in front of the picture after each keyframe: a plain copy keeps 50 / 50; the chain keeps 50 / 50, rewrites the VUI
    to 1/1/1, leaves only slices and parameter sets, reports no filter error, and decodes to the same 100 pictures as the clean clip;
    the 2.62 filter alone gives 49 / 49 (kept as a characterization; it skips itself if a later ffmpeg tolerates the unit).
- Existing tests updated for the chain: `test_color_flag_2620.py`, `test_color_followup_2621.py`, `test_provision_wiring.py`.

## Checks run (PC)

- Backend, related groups in one run (exports, export scheduling and housekeeping, every `test_provision_*`, every `test_go2rtc_*`,
  go2rtc health, stream codecs, singletons, bridge stream source, NMC-VIDEO-2632, health report and its characterization, the three
  colour files; 39 files): **760 passed, 0 failed, 0 skipped** (18 min; ffmpeg 9.0.1 present, so the ffmpeg-backed tests ran).
- `test_colorfix_frame_2633.py` alone: 15 passed, 0 skipped (H.264 and H.265 clips were made and filtered by the real ffmpeg).
- Lint: `ruff check` (the blocking lane, rule set F) on the changed files: clean.
- No API, wire, settings-catalog, i18n or frontend change, so their scripts were not run.
- Local reproduction over RTSP: the table above (ffmpeg 9.0.1; throwaway scripts in the session scratch, not in the repository).

- NOT_RUN: **NMC confirmation** (the fix on nvr-2 with `auto`: 50 per GOP and no green tiles); the new source through a real go2rtc
  (1.10.0) and its bundled ffmpeg; ffmpeg 6.x - 8.x; a direct capture of the recorder's RTP that would show the unit; the lab; the
  runner and the release gate; the frontend (no frontend change). The go2rtc and ffmpeg items were run afterwards (next section).

## Verification through a real go2rtc 1.10.0 (13.12, after this branch)

The lead's run on the runner, recorded in the private note `private/planning/colorfix_go2rtc_verify_2026-12-13.md` (raw outputs in a
temporary scratch folder; nothing committed). Official image `alexxit/go2rtc:1.10.0` (go2rtc 1.10.0, Alpine 3.24.4, its own Alpine
**ffmpeg 8.1.3**), one container with `--network none` (loopback only; no camera, recorder, Home Assistant, NMC or lab), pulled for the
test and removed afterwards. A small RTSP server inside the container replayed the regression test's synthetic clips (testsrc, GOP
50, VUI 0/0/0; on the `_bad` paths one truncated SEI with the keyframe's timestamp after every keyframe). The sources were generated
by this branch's own `vendor_io.go2rtc_source()` (Provision, `auto`, synthetic credentials) and written with go2rtc's own
`PUT /api/streams`, as the add-on does; the output was read from go2rtc's RTSP output and from `api/stream.mp4` (the path MSE uses).

| case | new chain | 2.62 filter alone | no filter |
|---|---|---|---|
| H.264, clean clip | **PASS**: 50/50 per GOP, VUI 1/1/1, 0 errors | 50/50, VUI 1/1/1 | 50/50, VUI 0/0/0 |
| H.264, truncated SEI after each keyframe | **PASS**: 50/50, VUI 1/1/1, 0 errors | **49/50**, 13 filter errors | 50/50, VUI 0/0/0 |
| H.265, clean clip | **PASS**: 50/50, VUI 1/1/1, 0 errors | 50/50, VUI 1/1/1 | 50/50, VUI 0/0/0 |
| H.265, truncated SEI after each keyframe | **PASS**: 50/50, VUI 1/1/1, 0 errors | **49/50**, 13 filter errors; ffmpeg decodes 1 picture per GOP | 50/50, VUI 0/0/0 |

- The same on both outputs (RTSP, 6 full GOPs per case; MP4, 5 full GOPs per case). The new chain leaves only slices and parameter
  sets.
- go2rtc 1.10.0 hands `#raw=-bsf:v#raw=<chain>` to ffmpeg as `-bsf:v <chain>`, the chain one argument, intact (commas, colons and `=`
  kept), after `-i` and before `-c:v copy`; every PUT answered 200.
- The 2.62 filter's errors appear in go2rtc's log only at debug level (invisible at the add-on's `info`), as this note's follow-up says.
- File to file with the runner's own ffmpeg **6.1.1** (no go2rtc): the same result for both codecs (new chain 50/50, VUI 1, 0 errors;
  2.62 filter 49/49). So the chain behaves the same on 6.1.1, 8.1.3 (inside go2rtc) and 9.0.1 (this PC).
- Not proven by it: the image NMC actually runs (its ffmpeg was not read; 7.x not run), the recorder's real unit (synthetic clip only)
  and any browser or hardware decoder (the output was checked with ffmpeg). The on-site steps below are still needed.

## After release: nvr-2 back to `auto`

Not on the release alone. The mechanism is proven on this PC and matches both site fingerprints, but the unit was never seen and the
add-on's ffmpeg was not run. Order on site:

1. Install the release; leave nvr-2 on `off`.
2. Set nvr-2 to `auto`, restart Arx (about 35 s), open the nvr-2 wall once so the sub streams are rewritten.
3. One 10 s capture of nvr-2 ch26 sub through Arx: expect 50 pictures per GOP, `frame_num` 1 after each keyframe, VUI 1/1/1.
4. The wall in Chrome with hardware decoding: expect 0 green tiles in two runs.
5. If a picture is still missing, set `off` again and restart; then a direct read-only capture of that stream is the next step.

nvr-1 and nvr-3 need nothing: their streams were complete with the 2.62 filter and stay complete with the chain.

## Proposed follow-ups (not in this change)

- **Colour fix applies without a restart** (CR-022 amendment: stream-only Advanced options take effect at the next stream rewrite).
- **Frame-continuity probe** on the MSE relay (diagnosis section 6, item 2): a missing picture after a keyframe would have shown in
  health on the first day.
- **ffmpeg's own errors from go2rtc** are invisible at the add-on's log level; a way to surface `Error applying bitstream filters`.

## Rollback

Revert the commit. Streams return to the 2.62 source at their next open or sync (one rewrite each). No migration, no stored data.
