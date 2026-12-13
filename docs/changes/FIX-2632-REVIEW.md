# FIX-2632-REVIEW - the findings of the 2.63.2 code review (NMC-VIDEO-2632)

Branch `fix/2632-review` from `origin/release/2632-all` (`2d186436f`), worktree `C:\cloude\wt-2632review`. Target 2.63.2 (the lead
merges; the 2.63.2 publish is held for finding 1). Code and tests only: PC only, fakes and synthetic fixtures; no NMC, lab, runner,
device or go2rtc contacted by this task. go2rtc's behaviour was read from its public source at tag `v1.10.0` (the version NMC runs)
and then confirmed by the lead on a real go2rtc 1.10.0 (official image on the runner, 13.12;
`private/planning/colorfix_go2rtc_verify_2026-12-13.md`): an idle producer's `url` is the source as written with the userinfo masked
(`***@`); a running ffmpeg producer's `url` is the bare masked input address and it has a `source` key with the whole `exec:ffmpeg`
command (`-bsf:v <chain>` as arguments after `-i`); a running native producer has the same bare `url` and no `source` key.

## Findings and fixes

### 1. HIGH (held the publish): a WATCHED Provision stream was always "different" and re-created

go2rtc lists a stream whose producer is connected by its CONNECTION, not by the configured source
(`internal/streams/producer.go` `MarshalJSON`):

- `ffmpeg:rtsp://...#video=copy#raw=...#backchannel=0` runs as `exec:ffmpeg ...`; the connection's `url` is ffmpeg's `-i`
  argument - the bare inner `rtsp://host/path`, no `ffmpeg:` prefix and none of the `#` parameters (`internal/exec/exec.go`
  `setRemoteInfo`);
- `ffmpeg:<one of our stream names>#video=h264` (the H.264 variant) is listed as go2rtc's loopback RTSP address of that stream
  (`internal/ffmpeg/ffmpeg.go` `parseArgs`);
- a native `rtsp://...#backchannel=0` is listed without its `#` parameters (`internal/rtsp/rtsp.go` `rtspHandler`, `pkg/rtsp/client.go`
  `Dial`);
- every userinfo is `***` (`pkg/creds`).

`compare_source` read that as DIFFERENT before the durable record (NMC-VIDEO-2632 part 3) was ever asked, so each further live open
of a camera somebody already watched (a WebRTC attempt, then its MSE fallback) and each stream sync deleted and re-created the stream.
It matches the field evidence: NMC's listing showed exactly the 16 watched nvr-3 main streams as bare `rtsp://` sources
(`nmc_greentile_test_2026-12-12`), and the diagnosis counted 93 rewrites against 90 `ice_timeout` fallbacks. NMC-VIDEO-2632 part 2
would have made it worse there: the sync used to stop at the first recorder; reaching every recorder, each 10-minute run would have
re-created every watched stream.

Fix (`services/go2rtc.py`):

- `StreamInfo.connected` (the stream's single producer is connected), set by `list_streams`.
- `compare_connected(reported, wanted)`: for a connected producer, a match of what the connection shows (the ffmpeg input, the
  loopback address of the named base stream, the native address without `#` parameters; credentials as before) is SAME_IF_HIDDEN -
  never SAME - so `stream_decision` lets the durable record decide: recorded and equal -> UNCHANGED; recorded and another source (the
  colour fix, a password, a `#` parameter) -> WRITE; nothing recorded -> DEFER while watched, WRITE when idle (NMC-VIDEO-2632's rule).
  Another host, port, path or channel is still DIFFERENT -> WRITE. A missing stream is always written.
- `StreamInfo.command` (a running ffmpeg producer's `source`, memory only, never served or logged) makes the match stronger for the
  colour fix: a running command that lacks a `#raw=` argument of the wanted source, or runs a `-bsf:v` filter the wanted source has
  none of, is DIFFERENT -> WRITE, also with nothing recorded (the first start after the upgrade, a stream changed by someone else).
  A go2rtc without that key: the record alone decides.
- Limit: while a stream is watched, a change made to it in go2rtc by someone else that keeps the address is not seen until it is idle
  again (a native source's `#` parameters and the credentials are not listed at all). `force` (finding 4) is the way out.

### 2. MEDIUM: an audit row every 10 minutes and a vague warning for one unsupported channel

- `autosync._note_stream_failures` returns whether the set of failing recorders (or one's code) changed; a background run writes its
  `media.streams.sync` audit row when it wrote a stream or that set changed (a manual run always). It was `or failures`: 144 rows a
  day for a channel a recorder never serves.
- The failure carries `of` (the streams the recorder's enabled cameras need); the health summary item, the report line
  (`meta.recorders[].of`) and the log line say "N of M" ("2 מתוך 32 זרמי הווידאו של המקליט ...").

### 3. MEDIUM/LOW: every playback seek wrote the applied-source state file

`Go2rtc.create_stream` (a playback generation `smplwise_pb_*`, written once and never compared) no longer records anything, so a
seek writes no state file and makes no fsync; only names that go through `ensure_stream` are recorded. `delete_stream` still
forgets (a no-op, without a file write, for a name that was never recorded).

### 4. LOW: nothing could force a rewrite - done (small)

`Go2rtc.ensure_stream(force=True)` writes the stream whatever go2rtc lists and whatever is recorded (still only `smplwise_` names).
`autosync.ensure_streams(force=True)` passes it for every recorder-channel stream; `POST /api/v1/media/streams/sync?force=true`
(the existing permission `sources.configure`; the answer and the audit row carry `forced`). הגדרות › וידאו ומדיה: a second button
"כתיבה מחדש של כל הזרמים" beside "סנכרון זרמים", behind the system's confirm dialog (focus on cancel; it says viewers reconnect).
For a go2rtc whose configuration was put back from a copy, or another go2rtc with streams of the same names. Not forced: a camera's
own RTSP source (`smplwise_cam_*`) - its module writes it.

### 5. LOW: the manual sync and the setup wizard said "done" for a recorder that was not built

- The sync result carries `failed_recorder_details` (`recorder_id`, `name`, `code`, `streams`, `of`) beside `failed_recorders`.
- The screen's message names them ("... · לא עודכנו: חניון: 2 מתוך 32 זרמים (nvr_not_supported)") and the media tab keeps a line
  until the next action (`api/media.ts` `syncFailedText`).
- The setup wizard's video-server step: some streams unbuilt -> "done" with the warning `streams_partial` naming the recorders;
  no stream built at all -> "failed" with the problem `streams_not_built` and a link to the connections. `evidence.failed_recorders`.
  Hebrew and English catalogue texts.

### 6. LOW: wording only

A damaged key file (present, wrong length) keeps the loaded digests but answers with a process key, so each stream is written once
(as before NMC-VIDEO-2632) - not "starts empty". `docs/changes/NMC-VIDEO-2632.md` corrected; behaviour unchanged.

## Tests

- `smplwise_vms/backend/tests/fixtures/go2rtc/streams_1_10_0_active.json`: go2rtc 1.10.0 `/api/streams` with an ACTIVE exec/ffmpeg
  producer, an idle ffmpeg stream, an active H.264 variant, two active native rtsp producers and a foreign stream. Synthetic
  (example.invalid hosts, documentation addresses); built from go2rtc's source, NOT a capture.
- `smplwise_vms/backend/tests/test_fix_2632_review.py` (33 tests): the fixture's shape; `compare_connected` matches (5) and
  non-matches (8); the record decides for a watched stream; the running ffmpeg command shows a colour-fix change without any record
  (filter removed, filter added, another chain; a native producer has no command); a watched stream with unchanged settings is never rewritten (ffmpeg,
  native, variant; 5 opens and a restart); a changed colour fix / password / channel is written while watched (3); a missing stream
  is written whatever is recorded; repeated periodic syncs through the REAL adapter leave every watched stream alone (4 runs and a
  restart, 14 streams, 0 writes); a sync writes the watched streams of the recorder whose colour fix changed and only those; force
  (every stream, only ours, audited `forced`; a stand-in without `force` is never forced); a playback generation is never recorded
  and no state file is written; a lasting failure is audited once, again on another code / another recorder / clearing; health says
  N of M; the result's `failed_recorder_details`; the route carries them and takes `force` (SW_WIRE_STRICT); the wizard step (done,
  partial with warning, failed; English rendering; no address or credential).
  Red on the base code: the unfixed `stream_decision` answers `write` for a watched, unchanged, recorded stream (checked directly at
  `4c5caa777`; the file itself cannot run there - it imports `compare_connected`).
- `frontend/tests/unit-fix-2632-review.spec.ts` (3 tests): `syncFailedText`.

## Checks run (PC, shared with other agents)

- Backend (venv, `SW_WIRE_STRICT=1`, `-p no:xdist -o addopts=""`):
  - the 56 related test files (go2rtc, autosync, NMC-VIDEO, this file, health report / summary / warnings, setup wizard, stream
    sync, singletons, playback, multi-NVR, soak edges, media, live H.265, colour): **1341 passed, 1 skipped, 0 failed** (42 min on
    the loaded PC). That run started before the command-line match (`StreamInfo.command`) was added.
  - on the final code: `test_fix_2632_review.py` + `test_go2rtc_stream_sync_2436.py` + `test_nmc_video_2632.py`: **103 passed, 0
    failed** (33 + 52 + 18).
  - A wider run (127 files) was stopped at 16 % for time (no failure up to there); the full backend suite is NOT_RUN here.
- `ruff check --select F smplwise tests/test_fix_2632_review.py`: All checks passed; `scripts/gate/lint_backend.py --strict`: 0 findings.
- `scripts/gen_wire_types.py --check` exit 0; `wire_ratchet.py` 897 = baseline; `error_contract_inventory.py --check` 0 legacy 422
  sites; `request_strict_ratchet.py --check` 144 (holds); `api_inventory.py` 2002 routes, `contracts/API_INVENTORY.md` unchanged;
  `i18n_backend_errors.py --check` 0 without English, 0 run-time Hebrew f-strings; `design_ratchet.py` no count above the baseline
  (native-dialog 3: the new question uses the system's confirm dialog).

- Frontend (Node 24.21.0): `tsc --noEmit -p tsconfig.json` exit 0; eslint on the 4 changed files exit 0;
  `scripts/i18n_missing_keys.mjs --ratchet` 33,931 keys (+8), missing 20, identical 3, gap 4, placeholder 1, hard-coded 0 (as
  before; `EN_RATCHET.json` unchanged); unit spec `unit-fix-2632-review` 3 passed.
- `tsc --noEmit -p tsconfig.tests.json`: exit 0; `scripts/unused-exports.mjs --enforce` OK (unreferenced 46, file-local 52 = baseline). The two
  result types in `api/media.ts` were made file-local after the app typecheck ran (the `export` keyword only).
- NOT_RUN on the PC: `vite build`, bundle budget, unused-exports, lazy-tags, the other unit specs, every evidence / layout / pixel
  spec (the PC ran at 0.4 GB free RAM with about 11 agents; heavy jobs were queued through the shared limiter).

## NOT_RUN

- NMC confirmation (optional step 4: open one Provision tile, read the watched stream's listed source): NOT_RUN. It needs the site
  token and a live session at a customer site; the request reached this agent relayed by another agent, not from the owner, so it
  was left to the lead. The fix does not depend on it: the listing NMC already showed on 12.12 (watched nvr-3 main streams as bare
  `rtsp://`) and go2rtc 1.10.0's source agree. Suggested check after install: `GET /media/streams` while a tile plays shows the
  bare `rtsp://` source and the add-on log has no `go2rtc stream ... updated` line for it at the next sync.
- The UI rebuild (`smplwise_vms/www`, `www-public`), the evidence / layout / pixel suites and the release gate (runner): the lead's.
  The diagnostics media row has one more button: a pixel baseline of that tab, if one exists, needs a refresh on the runner.
- Anything on the lab or the runner; a real go2rtc.
