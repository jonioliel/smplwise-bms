# PROVISION-V2-2590 - Provision-ISR API v2 reads, and push-only events for NVRs that answer no alarm-status read

Branch `pilot/PROVISION-V2-2590` from `origin/release/2580-train` (board task NN2V, un-frozen 2026-12-08). Ships with
PROVISION-TEST-CLARITY-2590 as 2.58.1. Device writes stay frozen: no new `Set*` path, no new write button.

## Why

The owner's first v2 site (Arx 2.56.0): two NVRs on firmware 1.4.12 (2025-06 builds), reached over HTTPS 443 with a pinned
certificate, Basic credentials. `GetDeviceInfo` and `GetChannelList` work (15 + 31 cameras), but the event poll failed every
round with `source_error`, and the log did not say which device error it was. Result: no motion / smart / offline events and
no disk alarms in health.

Capture run 3 (2026-12-08, over HTTPS like Arx; raw files in `private-evidence/`, never in git) gave the cause:
`GetSupportedAPIs` answers (140 / 141 commands) and lists **neither `GetAlarmStatus` nor `GetAlarmStatusInfo`** (nor
`GetDeviceDetail`); all three answer `HTTP 400` with an empty body. These units have no polling command for alarms at all:
their alarms arrive only by push, to the address set on the NVR's alarm-server page (`GetAlarmServerConfig`: `switch`,
`serverAddr` maxLen 15, `serverPort` 10-65535, `url` maxLen 60, `enableHeartbeat`, `heartbeatInterval` min 5).

## What changed

### Part 1 - v2 reads behind the device's own list (`services/recorders/provision_isr.py`, `provision_isr_xml.py`)

- Capability probe: `supported_apis()` asks `GetSupportedAPIs` once per connection; a list, or errorCode 1 (= v1), is kept 6 h,
  dropped after a lost connection (event loop, `RECONNECT_CODES`) or a firmware change; any other device error = v1 for 5 min
  with a warning. `has_api`, `api_level`, `api_facts`. One info line per change:
  `provision (<id>): API v2 (<n> commands listed; v2 reads: ...)`.
- `alarm_levels()` (events and health): `GetAlarmStatusInfo` first when listed, else `GetAlarmStatus` (the v1 path). A soft
  refusal (device error, unsupported, unreadable document, errorCode 4, bare HTTP 404 / 500) tries the other read in the same
  round and skips the refused one for 5 min (logged once with its errorCode); credentials (401, errorCode 8 / 9 / 10) and an
  unreachable device never fall back.
- `GetChannelInfo` (names + status in one call; `ip` never read) when listed, else the v1 `GetChannelList` + OSD names.
- Vocabulary: `chlVideoLoss` -> offline; `diskFull` -> `diskfull`; `noDisk` / `hddPullOut` / `diskRWError` -> `diskerror`;
  `illegalAccess` / `ipConflict` -> system. Device-level kinds never get a channel.
- Health: `deviceAlarmStatus` disk alarms feed the existing disk-fault condition; `details.provision_api` (JSON).
- `error_summary(exc)`: log-safe command / HTTP status / errorCode and its name; never `errorDesc`, an address or a secret.
  The v2.1 error table is named.

### Part 2 - push-only NVRs (after capture run 3)

a. **Never poll a read the device does not list.** `push_only()` = the device's list is known and names neither alarm read.
   `alarm_levels()` then returns no levels without any request (one info line:
   `provision (<id>): GetSupportedAPIs lists no alarm-status read; alarms arrive only by push (alarm server)`), so there is no
   HTTP 400 every 2 s. `poll_events` still reads `GetChannelInfo`, so camera offline / back online keep working in poll mode,
   and the stale fallback of push mode (it calls the same `poll_events`) never polls the alarm reads either. Before this fix the
   round raised before the channel read, so the offline events were lost too. An unknown list (v1, or not answered) is not
   push-only: the 1.4.7 unit is unchanged.
   - Connection test: new warning code `events_push_only` (from the cached list only - no extra request), with Hebrew / English
     text and the next step in the connection form.
   - Health: `details.provision_api.events = "push"`, `alarm_read = "none"`, no `alarms` error; the health card shows the row
     "קבלת התראות: בדחיפה בלבד" with a one-line next step (Provision-ISR only).
b. **The push target for the owner.** `GET /api/v1/recorders/{id}/push-setup` (`system.configure`, `Cache-Control: private,
   no-store`, read-only, 409 for another vendor; `provision_events.push_setup`):
   - `host`: `push_advertise_host` when set, else the HA host's interface on the NVR's network (Supervisor `/network/info`,
     the read the camera search already uses), else the local address towards the NVR; `host_fits` = IPv4 and at most 15
     characters (a host name does not fit the NVR's `serverAddr`).
   - `port`: `push_advertise_port` when set, else the host port the Supervisor reports for `18091/tcp`, else 18091.
     `port_mapping` = `mapped` / `not_mapped` / `unknown` from `GET /addons/self/info` `network` (an allow-listed read;
     `config.yaml` publishes `18091/tcp: null` by default, so out of the box it is `not_mapped`).
   - `path` = `/<32-hex token>/SendAlarmStatus` (49 characters; `path_fits` against the url maxLen 60), `heartbeat_s` (30),
     whether the listener runs and what it received (counts only).
   - UI: "יעד דחיפת התראות" under the writes switch in the NVR connection settings of a Provision-ISR recorder
     (`frontend/src/components/nvr-push-setup.ts`): read on "הצג" only, the token masked until "הצג" on the url row, copy
     buttons, and notes for an unmapped / unknown port, an address that does not fit, a path over 60, and poll mode.
c. **No write button.** `configure_push` (SetAlarmServerConfig) stays the existing, gated, test-only path; the owner types the
   values on the NVR's page. A button would be a device write at the site and needs the owner's explicit approval first.
d. **Tolerant push receiver** (`provision_push.py`, `parse_push`): a v2 `messageType alarmStatus` with its items beside
   `messageType` (no `alarmStatusInfo` wrapper) is read; `keepalive` / `heartbeat` are heartbeats; an XML body of an unknown
   shape is counted (`unknown`) and its element NAMES only are logged once per shape (no value, attribute, address or token);
   an authenticated post to an unknown path is still 404, counted (`unknown_paths`), its name logged once with the token
   stripped. A body that is not XML is still `invalid`.

### Files

Backend: `services/recorders/provision_isr.py`, `provision_isr_xml.py`, `provision_events.py`, `provision_push.py`,
`routers/recorders.py`, `wire/recorders.py` (`RecorderPushSetup`, `RecorderPushReceived`); `contracts/API_INVENTORY.md`
regenerated (1969 routes). Frontend: `components/nvr-push-setup.ts` (+ `nvr-push-setup-logic.ts`), `nvr-connection-form.ts`
(warning text, the panel), `recorder-health-panel.ts` (the push-only row), `api/recorders.ts`, `api/generated/wire-recorders.ts`
(regenerated), the English pack. Tests: `tests/test_provision_v2_2590.py`, `tests/test_provision_push_only_2590.py`, fixtures
`tests/fixtures/provision_v2/` (synthetic, from the guide) and `tests/fixtures/provision_v2/nmc/` (re-typed structure of
capture run 3: invented channel names; no device name, serial, MAC, address, GUID or firmware string), fake device knobs;
frontend `tests/unit-provision-push-setup-2590.spec.ts` and two tests in `tests/evidence-provision-connection.spec.ts`.
Docs: `docs/integrations/provision-isr/API_STUDY.md` 6.5 and new 6.6.

## Behaviour on a v1 device (the 1.4.7 unit)

One `GetSupportedAPIs` per connection (errorCode 1, cached 6 h); everything else as before
(`test_v1_device_keeps_its_v1_reads`, `test_an_unknown_api_list_keeps_the_v1_alarm_read`). No push-only warning.

## Tests run

PC (`C:\cloude\smplwisebms\.venv`, Python 3.12; Node 24, the frontend's own Playwright), 2026-12-08:

| What | Before (base source + the new tests) | After |
|---|---|---|
| `tests/test_provision_push_only_2590.py` (part 2) | 25 failed, 4 passed (the 4: three fixture-shape checks and the 404 of an unknown recorder) | 29 passed |
| `tests/test_provision_v2_2590.py` (part 1) | 22 failed, 6 passed (first 28 tests) | 29 passed |
| Provision / push / health set: `test_provision_isr`, `_isr_p2`, `_isr_live_shape`, `_push_addon`, `_push_probe`, `_wiring`, `_encoding_write`, `_vendor_guard`, `_nvr_write_script`, `test_listener_deadline_2540`, `test_singletons_registered`, `test_no_ip_literals`, `test_recorder_health`, `test_recorder_health_nn6` + the two files above | - | 308 passed, 1 failed in one run: the push-only warning test, because its expected text was edited while that run was in progress; the file re-run alone: 29 passed |
| Routes / wire / auth set: `test_wire_recorders_2470`, `test_wire_route_coverage_2460`, `test_wire_consumption_2450`, `test_wire_routers_b_2450`, `_c_2470`, `_d_2470`, `test_get_routes_read_conn`, `test_local_auth_inventory`, `test_secfix2_pub07_guard_first`, `test_capabilities`, `test_nvr_connection`, `test_multi_nvr`, `test_i18n_errors_en_2520` | - | all passed (1224, exit 0) |
| `scripts/gen_wire_types.py --check`, `scripts/wire_ratchet.py`, `scripts/i18n_backend_errors.py` | - | exit 0; 897 unmodelled routes = baseline; backend texts without English: 0 |
| ruff (changed Python files) | - | all checks passed |
| frontend `tsc` (app + tests), eslint (changed files) | - | exit 0 |
| `tests/unit-provision-push-setup-2590.spec.ts`, `unit-i18n-en-ratchet-2490`, `unit-a11y-polished-lint` | - | 21 passed |
| `tests/evidence-provision-connection.spec.ts` (built UI, three projects) | - | 12 passed (the two new tests x 3 + the four CR-025 ones) |

Screenshots of the new panel and warning (mocked data) are in the private planning folder, not in git.

NOT_RUN: the full backend suite and the Playwright gate on the runner (the 2.58.1 targeted gate runs there after 2.58.0 is
published); no live device (no site / NVR / lab access in this task).

## What the owner sets, then verifies (read-only)

In the add-on (once): the add-on's Configuration > Network: give `18091/tcp` a host port (18091 is fine), save, restart the
add-on.

In Arx, per NVR: Settings > NVR connection > edit > "אירועים" = "דחיפה מהמכשיר" > save (restart when asked). Then
"יעד דחיפת התראות" > "הצג": no warning note left; copy the values.

On each NVR (its web page, alarm server settings): switch ON; server address = the IPv4 address shown; port = the port shown;
URL = the path shown ("הצג", then copy; it starts with `/` and ends with `/SendAlarmStatus`); heartbeat ON, interval 30 s (any
value from 5 to 30 works). Save.

Verify:
1. Add-on log once per NVR: `GetSupportedAPIs lists no alarm-status read; alarms arrive only by push (alarm server)`, and no
   more `provision events (...): source_error ... HTTP 400` lines.
2. "יעד דחיפת התראות" shows "התקבלו N הודעות מה־NVR" with N growing (heartbeats) within a minute of saving the NVR page.
3. Walk in front of a camera with motion detection on: a motion event on that camera within seconds; it closes after.
4. Unplug one camera: an offline event for that channel (also in poll mode); plug it back: it closes.
5. If the log shows `provision push (...): unknown message shape on ...; elements: ...` or `post to an unknown path ...`,
   send that line: it is the format of the first real post (element names only, no values).
6. Health card of each NVR: "קבלת התראות: בדחיפה בלבד"; no alarms error.
7. The 1.4.7 unit at the other site: same events as before; its log shows `API v1 (no commands listed ...)` once.
