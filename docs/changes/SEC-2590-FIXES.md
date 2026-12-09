# SEC-2590-FIXES - the verified findings 1-6 of the 2.59 security review

Branch `pilot/SEC-2590-FIXES` from `origin/release/2590-all` @ `65412ec02`, with `release/2590-all` @ `9ebf90742` merged in.
Source: the security review of 2.59.0 (`private/planning/review_2590_security_fable.md`, private), findings 1-6. Findings 7-9 (low:
WisKey folder swap, WisKey version floor and entry count, the WebRTC-from-outside verdict) are NOT in this branch.

Why now: 2.59.0 goes to the NMC site, whose two NVRs are push-only (no alarm-status read). There, a silent push path meant
alarms were lost while Arx said the recorder was healthy.

One commit per finding; each has a regression test that failed on the release head before the fix (see "Fail-before").

## What changed

### 1. HIGH - a silent push path on a push-only recorder is not healthy (`e36ae7f68`)

- `PushReceiver.silent()` (`services/recorders/provision_push.py`): no message for three heartbeat intervals, counted from the
  last message or, before the first one, from the receiver's start (start-up grace: the first heartbeat may be up to one interval
  away). `stale()` is unchanged (it still starts the fallback poll at once).
- `run_loop` (`services/recorders/provision_events.py`): when push is stale, the receiver is silent AND the device is push-only,
  the channel poll still runs (offline / back-online cameras are reported), but the recorder is **not** marked connected:
  `last_error = "push_silent"`, `disconnected_since` starts. When push messages arrive again, the silent stretch is closed as a
  coverage gap (`close_gap`, reason `push_silent`). A recorder that also answers an alarm read keeps the old fallback (its alarms
  are polled, so nothing is lost).
- The module text no longer says "choosing push never loses events".
- Recorder health (`services/recorder_health.py`, `GET /recorder-health`, `POST /recorder-health/check`): a new `events` section
  for recorders that take push: `error` with code `push_silent` and the text "לא מתקבלים אירועים מהמקליט; בדקו את הגדרת שרת
  ההתראות במקליט ואת מיפוי הפורט" / "No events are arriving from the recorder; check the alarm server setting on the recorder and
  the port mapping" (catalogue `recorder_health.push_silent`; both routes now render catalogue texts in the reader's language with
  `localize_for`). The card status follows the section. Frontend: the health card's "קבלת התראות" row shows the fault
  (`eventsRow` in `components/nvr-push-setup-logic.ts`; the push-only line is kept for a healthy recorder).
- Top bar (`services/health_report.summary`): for the first recorder, item `nvr_push` (error) with the same words instead of
  "NVR disconnected - live video may fail" (the recorder itself answers); `system.health` notifies it (`notify_sources.HEALTH_ITEMS`).

### 2. MEDIUM - unknown LAN hosts cannot fill the push listener (`b62ac5917`)

- `services/lan_listener.CappedServer`: optional `known(address)` and `open_cap`. Sources that are not known share a smaller pool;
  a known address is admitted over the total cap (still within its per-address cap). The time of the last refusal is kept.
  Without the options (notice board, cast relay) the behaviour is unchanged.
- `RequestDeadline.extend_deadline(total_s)`: an authenticated request's body may take the rest of the whole-request deadline.
- Push listener: `HEADER_DEADLINE_S = 3` for the request line and headers (was 15 s for everything); an authenticated request
  gets `REQUEST_DEADLINE_S = 15` in all for its body. Unknown sources: `OPEN_SLOTS = 8` of the 16. Registered recorder addresses
  keep their slots: address-mode sources, token-and-address bindings, and now also the resolved address of a token-mode recorder
  (`PushListener.recorder_addresses` - slot priority only, never a credential; best effort, a failed lookup changes nothing).
- `listener.limited` in recorder health: the `events` section carries `limited` (count since start) and is `warn` with code
  `push_limited` ("שרת ההתראות דחה חיבורים בגלל עומס בדקות האחרונות; ייתכן שהתראות מהמקליט לא התקבלו") while a load refusal is
  younger than 10 minutes.

### 3. MEDIUM - the alarm tracker stays bounded (`c553388a6`)

- `provision_isr_xml.read_alarm_status_info` (and through it `parse_alarm_status_info`): an item `id` that is present must be a
  number in 1..4096, as in `parse_channel_info`; anything else is dropped and counted. An element without an id keeps None.
- `parse_push`: at most `MAX_PUSH_LEVELS = 1024` levels per message; on the wrapper-less v2 path only the product's kinds
  (`provision_isr.ALARM_TYPES`) are read; a v2 `channelId` outside 1..4096 is ignored; the answer carries `dropped`.
- `AlarmTracker`: at most `MAX_ACTIVE = 4096` active keys; the keys already active are kept first, the rest raise no event and are
  counted in `overflow`.
- `PushReceiver.handle`: a message with dropped levels or a tracker overflow counts once as `invalid`; the rest of it is still read.

### 4. MEDIUM - picture requests never queue for a slot in the request thread (`3e6af9108`)

- `GET /cameras/{id}/snapshot.jpg` (`routers/cameras.py`): the recorder slot (`SNAP_PER_RECORDER = 4`) is taken with
  `acquire(timeout=0.2 s)`. On a miss: the stored picture with `X-Snapshot-Stale: true` and `X-Snapshot-Error: snapshot_busy`, or
  with none stored a retryable `503 snapshot_busy` with `Retry-After: 2`, `Cache-Control: no-store`, the error envelope in the
  reader's language. A miss is not remembered as a refusal (the next request asks again).
  Note: the brief said `X-Snapshot-Stale: 1`; the existing value `true` is kept because the camera tile reads exactly `'true'`
  (`sw-camera-tile.ts`).
- `GET /devices/camera-card/still` (`routers/device_cameras.py`): one fetch per Home Assistant camera at a time (single flight)
  and at most `STILL_FETCHES = 4` in all, both with the same 0.2 s bound and the same stale / 503 answers; the file is written
  atomically. Module tables registered for the test reset.
- The 128-cards-per-area limit (separate branch) is not touched.
- Follow-up after runner run 1 (`52af834a3`): only `SNAP_WAITERS = 4` requests wait (0.2 s) for one recorder's slot at a time;
  any further request answers at once, so 128 cards cost the worker pool at most 4 x 0.2 s per recorder.
- Behaviour change: a request over the recorder's slots no longer waits for a picture; the existing test
  `test_camwall_scale_2590::test_the_snapshot_route_fetches_inside_the_recorder_slot` now expects the two requests over the slots
  to answer 503 instead of 200.

### 5. LOW - no token in the log in address mode (`1eb973b63`)

`PushReceiver.unknown_path` writes every run of 32 or more hex digits as `<token>` before it cuts the name to 48 characters (so a
cut can not leave part of a token), and keeps ASCII letters, digits and `/._-` only.

### 6. LOW - the push-setup secret (`0586417e9`)

`GET /recorders/{id}/push-setup`: `require(system.configure)` then `rbac.require_system_admin` (a delegated `system.configure`
holder gets `403 not_system_admin` with an audited refusal); every allowed read writes an audit row `recorder.push_setup.read` with
the recorder id only. It is a GET, so step-up does not apply (no exception was needed in the step-up ratchet). The frontend
(`nvr-push-setup`) calls the same route and is unchanged: it works for a system administrator and shows the server's refusal to
anyone else.

## Tests

New: `smplwise_vms/backend/tests/test_provision_sec2590.py` (findings 1, 2, 3, 5, 6),
`smplwise_vms/backend/tests/test_camwall_snapshot_sec2590.py` (finding 4), and a case in
`frontend/tests/unit-provision-push-setup-2590.spec.ts` (`eventsRow`). The probes follow the review: the NMC-shaped push-only fake
of `test_provision_push_only_2590.py`, a real `PushListener` on loopback (16 idle sockets from 127.0.0.2-5), and 128 parallel
snapshot requests with a 1 s recorder while `/me` is timed.

### Results (real runs; nothing below is assumed)

**Runner** (runner run 4, 2026-12-09 02:54-03:01 UTC, head `a23a797f9` = the six fixes + the two follow-ups below + `release/2590-all`
@ `5d20ee2a4`; sparse worktree under `~/work`, removed after the run; runner venv; `SW_WIRE_STRICT=1`; backend with
`-m "not timing_lane"` as the gate runs it):

| Check | Result |
|---|---|
| all `tests/test_provision_*.py` (incl. the new `test_provision_sec2590.py`) | 434 passed |
| camera / camwall / snapshot: `test_camera_card`, `test_camera_discovery_2500`, `test_camera_discovery_api_2500`, `test_camera_reboot_2407`, `test_camera_sources_2410`, `test_camera_viewfinder_policy`, `test_cameras`, `test_cam_h264_verify_2361`, `test_camwall_scale_2590`, `test_camwall_snapshot_sec2590`, `test_lows_backend_2550_video`, `test_multi_nvr`, `test_multi_nvr_live`, `test_rbac_camera_scope`, `test_area_cams_limits_2590` | 363 passed, 1 deselected (the timing probe) |
| step-up ratchets (`test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490`, `test_secfix_stepup_lockout_2520`), `test_capmap_295`, `test_wire_ratchet_2480`, i18n (`test_i18n_errors_en_2520`, `test_i18n_runtime_errors_2520`, `test_i18n_backend_2490` / `b` / `c`), `test_admin_gate_2438`, `test_singletons_registered` | 207 passed |
| recorder health / health report / listeners: `test_recorder_health`, `test_recorder_health_nn6`, `test_health_report`, `test_health_report_char_2450`, `test_health_go2rtc_2430`, `test_listener_deadline_2540`, `test_cast_relay`, `test_cast_relay_harden_2540`, `test_notice_caps_295`, `test_notices_security_295`, `test_media`, `test_nvr_less`, `test_frigate_api`, `test_intercom`, `test_permcam63_shared_spaces`, `test_remote_hardening`, `test_xsecfollow_297` | 575 passed |
| `scripts/gen_wire_types.py --check` | rc 0 |
| `scripts/wire_ratchet.py` | rc 0 - every count equals its baseline (897 unmodelled JSON routes in 118 modules) |
| `scripts/i18n_backend_errors.py` | rc 0 - without English: 0 |
| `scripts/gate/lint_backend.py --gate` | rc 0 - 0 findings |
| frontend `tsc --noEmit -p tsconfig.json`, `npm run typecheck`, `npm run lint` | rc 0 / 0 / 0 |
| unit specs `unit-provision-push-setup-2590` + `unit-provision-test-clarity-2590` (`--workers=1`) | 20 passed |
| timing lane (non-blocking): `test_128_parallel_snapshots_of_a_slow_recorder_do_not_stall_the_api` | **FAILED** - `/me` 2.42 s (target < 1 s) |

Runner run 1 (head `20e27a5b0`, before the two follow-ups) found two failures, both fixed:
`test_provision_push_addon::test_register_push_token_mode_and_address_mode` (its fake listener lacked `recorder_addresses`;
fixed in the test, `e260a1ea1`) and the `/me` probe at 2.83 s (fix `52af834a3`: at most `SNAP_WAITERS = 4` requests wait for one
recorder's slot, any further one answers at once; the wall-clock probe moved to the timing lane, and a clock-free test was added).

The timing probe: with the fix, `/me` took 2.42 s on the idle runner and under 1 s on the PC (PC run below, where it passed); on
the release head it took 21.34 s on the PC (the review measured 11.8 s). The rest of the 2.42 s is the test harness itself (128
TestClient threads feeding one event loop); the blocking proof is the clock-free test (all 128 answer while every slot is held).
It stays in the non-blocking timing lane.

**PC** (Windows, `C:\cloude\smplwisebms\.venv`, `SW_WIRE_STRICT=1`): `test_camwall_snapshot_sec2590.py` +
`test_provision_push_addon.py` at the final code: 17 passed (the timing probe included). Frontend: `npm run typecheck` 0,
`npm run lint` 0, `tsc -p tsconfig.json` 0, the two unit specs 20 passed.

### Fail-before (PC, the new tests copied onto `release/2590-all` @ `65412ec02`)

| Test | On the release head |
|---|---|
| finding 1: `test_a_silent_push_path_on_a_push_only_recorder_is_not_reported_healthy` | FAILED - `(True, None, False) == (False, 'push_silent', True)`: reported connected |
| finding 1: `test_the_top_bar_names_a_silent_push_path_not_a_disconnected_nvr` | FAILED - no `nvr_push` item |
| finding 1: `test_a_recorder_that_also_answers_an_alarm_read_keeps_the_poll_fallback` | passed (a guard: the old fallback must stay) |
| finding 2: unknown sources vs a registered recorder, 3 s header deadline, token-mode address, health warn | FAILED x4 (the slots / deadline / address table / warn do not exist) |
| finding 3: ids 1..4096, known kinds only, 1024 levels, tracker bound | FAILED x4 (`ids` 0 / 4097 / 7 kept; unknown kinds read; no level bound; no tracker bound) |
| finding 5: `test_an_address_mode_post_to_the_token_path_never_logs_the_token` | FAILED - the token is in the log line |
| finding 6: `test_the_push_setup_secret_is_for_system_administrators_and_every_read_is_audited` | FAILED - a delegated `system.configure` holder read it; no audit row |
| finding 4: `test_128_parallel_snapshots...` | FAILED - `/me` took 21.34 s |
| finding 4: `test_128_requests_to_a_recorder_whose_slots_are_all_taken...` | FAILED - requests were still waiting for the slots |
| finding 4: `test_a_busy_recorder_serves_the_stored_picture_or_a_retryable_503` | TIMEOUT (killed after 240 s: the request waits for the slot for ever) |
| finding 4: `test_ha_camera_card_stills_are_single_flight_per_camera_and_capped` | FAILED - no single flight / cap (no reset hook either) |

## Known limits

- The per-camera single flight of the NVR snapshot route still lets a second viewer of the SAME camera wait for the first
  viewer's fetch (bounded by that fetch's own timeout, at most four cameras per recorder at a time); only the recorder-slot wait
  is bounded here.
- On first paint of a large area without stored pictures, the cards over the slots get a 503 and their picture stays hidden until
  the tile's next refresh or its live stream starts; the client does not yet retry on `Retry-After` or load pictures only for
  cards in view (the review's client-side suggestion).
- The top-bar item and its notification cover the first recorder only (as the existing NVR item does); every recorder's health
  card shows its own `events` row.
- `push_limited` is a listener-wide signal (the listener is shared by every recorder); it names no source.

- The fix commits are `e36ae7f68`, `b62ac5917` + `e260a1ea1` (test), `c553388a6`, `3e6af9108` + `52af834a3`, `1eb973b63`,
  `0586417e9`. Runner note: `git sparse-checkout` in the run's worktree set `extensions.worktreeConfig=true` in the runner's
  shared repository config (the main checkout is not sparse); it was left in place.

## Rollback

Revert the fix commits (each finding is self-contained; findings 4 and 6 share only `error_text_en.json`, one line each).
No migration, no stored data, no setting.
