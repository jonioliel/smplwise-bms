# PROVISION-V2-2590 - Provision-ISR API v2 reads (board task NN2V, un-frozen 2026-12-08)

Branch `pilot/PROVISION-V2-2590` from `origin/release/2580-train`. Backend only; no screen changes. Writes stay frozen.

## Why

The owner's NMC site (Arx 2.56.0) is the first real v2 installation: NVR8-16400AN(1U)-V2 and NVR12-32800FAN(1U), firmware
1.4.12 (2025-06 builds); Arx reaches both over HTTPS 443 with a pinned certificate (`scheme: https`, `tls_mode: pin`), Basic credentials. `GetDeviceInfo` and `GetChannelList` work on both (15 + 31 cameras),
but the event poll `GetAlarmStatus` failed every 60 s on both with `source_error`, and the log did not say which device
error it was. Result: no motion / smart / offline events from that site, and no disk alarms in health.

## What changed

`smplwise_vms/backend/smplwise/services/recorders/provision_isr.py`
- Capability probe: `supported_apis()` asks `GetSupportedAPIs` once per connection. A definite answer (the list, or
  errorCode 1 = v1) is kept 6 h (`SUPPORT_TTL_S`, was 10 min); `invalidate_support()` drops it, called by the event loop
  after a lost connection and by `device_info(refresh=True)` when the firmware string changes. Any other soft device error
  = v1 for 5 min (`SUPPORT_SOFT_TTL_S`) with a warning; errorCode 4 is soft too. New `has_api`, `api_level`, `api_facts`.
  One info line per change: `provision (<id>): API v2 (<n> commands listed; v2 reads: ...)`.
- Alarm levels: new `alarm_levels()` used by `poll_events` and `read_health`. `GetAlarmStatusInfo` first when the device
  lists it, else `GetAlarmStatus` (unchanged v1 path). A soft refusal (`nvr_not_supported`, `source_error`, `source_invalid`,
  `source_forbidden` with errorCode 4 - which also covers a 200 carrying a failure document and a bare HTTP 404 / 500) makes
  the adapter try the other read in the same round; refused reads are skipped for 5 min (`_READ_OFF`), logged once with the
  device errorCode; both refused = the first error is raised and both are tried again next round. Refused credentials
  (401, errorCode 9 / 10) and an unreachable / busy device never fall back.
- Channels: `channel_info_v2()` - `GetChannelInfo` when listed (names, status, IPC type in one call; `ip` never read) for
  `list_channels` and `channel_states`; refused or empty -> the v1 `GetChannelList` (+ OSD names) and a 5-minute skip.
- Events: `chlVideoLoss` -> `IPCDisconnect`; `diskFull` -> `diskfull`; `noDisk`, `hddPullOut`, `diskRWError` -> `diskerror`;
  `illegalAccess` -> `illaccess`; `ipConflict` -> `ipconflict` (all already in `events_ingest.TYPE_MAP`: offline / storage /
  system). `DEVICE_KINDS` never get a channel; `diskRWError` keeps the disk position in `raw_tags["disk"]`. `NATIVE_OFFLINE`
  includes `chlVideoLoss` (no double offline event from the channel list).
- Health: disk alarms from `deviceAlarmStatus` reach the existing "recorder reports a disk fault" condition;
  `HealthReading.details = {"provision_api": api_facts()}` (JSON `vendor_details` only; the health panel renders vendor
  details for Frigate only, so nothing new is shown).
- `error_summary(exc)`: log-safe one-liner - code, command, HTTP status, errorCode and its name; never `errorDesc`, an
  address or a credential. errorCode 8 (password expired, v2) maps to `source_forbidden`.
- `READ_COMMANDS` += `GetChannelInfo`, `GetAlarmStatusInfo`. No write command added.

`provision_isr_xml.py`: `parse_alarm_status_info` flattens `deviceAlarmStatus` (also used by the push parser); new
`parse_alarm_status_v2` (a `<config>` without `alarmStatusInfo` = nothing active, `alarmOutStatusInfo` ignored);
`parse_channel_info`; the v2.1 error table (6, 8, 13-16, 18-21, 23, 79) named in `ERROR_CODES`.

`provision_events.py`: the poll warning uses `error_summary` (before: only the code); `RECONNECT_CODES` (unavailable,
timeout, deadline) drop the cached API list.

Tests: `tests/test_provision_v2_2590.py` (29 tests), synthetic fixtures `tests/fixtures/provision_v2/*.xml` (typed from the
v2.1 guide's structure; invented values only), fake device knobs `v2`, `device_alarms`, `answers`, `fail_http`, `firmware`.

Docs: `docs/integrations/provision-isr/API_STUDY.md` section 6.4 note + new 6.5.

## Behaviour on a v1 device (the 1.4.7 unit)

The only difference: one `GetSupportedAPIs` per connection (it answers errorCode 1, cached 6 h). Alarm reads stay
`GetAlarmStatus`, channels stay `GetChannelList` + names; `test_v1_device_keeps_its_v1_reads` pins the exact counts.
If `GetAlarmStatus` itself fails on such a device, one extra `GetAlarmStatusInfo` is tried per failing round (it answers
errorCode 1; logged at info level) and the raised error is still the `GetAlarmStatus` one.

## Tests run (PC, one file at a time, `C:\cloude\smplwisebms\.venv`, Python 3.12)

| File | Before (base `5f38a480f` source, new tests) | After |
|---|---|---|
| `tests/test_provision_v2_2590.py` | 22 failed, 6 passed on the first 28 tests (the 6 are guards that must hold on both: credentials never fall back, v1 names unchanged, ...) | 29 passed |
| `tests/test_provision_isr.py` | - | 31 passed |
| `tests/test_provision_isr_live_shape.py` | - | 10 passed |
| `tests/test_provision_isr_p2.py` | - | 27 passed |
| `tests/test_provision_wiring.py` | - | 22 passed |
| `tests/test_provision_encoding_write.py` | - | 32 passed |
| `tests/test_provision_push_addon.py` | - | 13 passed |
| `tests/test_provision_nvr_write_script.py` | - | 37 passed |
| `tests/test_provision_vendor_guard.py` | - | 11 passed |
| `tests/test_singletons_registered.py` | - | 4 passed |
| ruff (changed Python files) | - | all checks passed |

NOT_RUN: the full backend suite in shards on the runner (queued behind the 2.58 gate: RUNNER_STATUS); no live device
(no site / NVR / lab access in this task).

## Live capture

The owner's capture arrived at 15:32 (`private-evidence/nmc-provision/`, not copied into git): 18 commands per NVR, and
**no device document in it**. NVR 1 answered every command - `GetDeviceInfo` included, which works for Arx - with
`HTTP 404`, an empty body and no `WWW-Authenticate`; NVR 2 gave `HTTP 000` (no connection) for every command. The lead
confirmed why: capture runs 1 and 2 used plain HTTP on port 80, while Arx talks HTTPS 443 with a pinned certificate to both
NVRs. A capture over HTTPS (run 3) is with the owner. No fixture was taken from it; the fixtures stay synthetic.
One useful fact: an empty-body `404` is exactly what Arx reports as `source_error` without an errorCode, so if
`GetAlarmStatus` really answers 404 on 1.4.12 the new fallback covers it (`test_an_http_error_without_a_body_falls_back_too[404]`).
A repeat capture with the same method Arx uses is an open question in the report.

## To verify at the NMC site after the release (read-only)

1. Add-on log within a minute of start, once per NVR: `provision (<id>): API v2 (<n> commands listed; v2 reads: GetAlarmStatusInfo, GetChannelInfo)`.
   If it says `API v1` on a 1.4.12 unit, or `GetSupportedAPIs failed: ...`, send the line.
2. The old line `provision events (<id>): source_error (retry in 60s)` is gone. If any `provision events` warning remains, it
   now names the command and errorCode - send it.
3. If the device refuses `GetAlarmStatus`, one line `GetAlarmStatus refused: ... errorCode N ...; trying GetAlarmStatusInfo`
   per NVR every 5 minutes at most, and events still arrive.
4. Walk in front of one camera with motion detection on: a motion event on that camera within a few seconds; it closes after.
5. Unplug one camera (or pick one already offline): an "offline" event for that channel; plug back: it closes.
6. Camera names in Arx match the NVR's names after the next camera sync, for both NVRs.
7. Health JSON (`/api/v1/recorder-health`, the card of each NVR): `vendor_details.provision_api.level == "v2"` and
   `alarm_read == "GetAlarmStatusInfo"`; no `alarms` entry in the card's errors; the disk condition stays clear on healthy disks.
8. The 1.4.7 unit at the other site: same events as before; its log shows `API v1 (no commands listed ...)` once.
