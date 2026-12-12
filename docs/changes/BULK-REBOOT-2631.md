# BULK-REBOOT-2631 - reboot every camera of a recorder, and reboot the recorder (Hikvision and Provision-ISR)

Branch `pilot/BULK-REBOOT-2631` from `origin/release/2630-all` (`0c348b87f`), worktree `C:\cloude\wt-bulkreboot-2631`. Owner request
11.12 (night): on Provision and Hikvision recorders, a bulk "reboot all cameras" and "reboot the recorder (NVR)", target 2.63.1.
Code and tests only: no recorder, camera or other device was contacted (fake Hikvision NVR via `httpx.MockTransport`, fake
Provision-ISR device `tests/fixtures/fake_provision.py`). The runner was not used (a release gate runs there).

## Early finding (said to the lead first)

**Provision-ISR has no camera reboot through the recorder.** Neither edition of the vendor's HTTP API (v1 ShortPolling guide, v2.1
guide and its Postman collection) has a per-channel IP-camera reboot; the only reboot command is the whole-device `Reboot`, documented
with "Channel ID: None". Sending `POST /Reboot/{channel}` to a recorder is a guess that could restart the recorder itself, so Arx does
not send it. For Provision recorders "אתחול כל המצלמות" is therefore reported unsupported (`no_channel_reboot`, the button disabled
with the reason) and refused by the server before anything is sent. It moves to 2.64 at the earliest, and only if the NMC check
below finds a way. The Provision **recorder** reboot (documented) and both Hikvision actions are in this row.

## Per vendor: the request and its evidence

| Vendor | Action | Request Arx sends | Evidence | Run on a real device by Arx? |
|---|---|---|---|---|
| Hikvision | camera reboot (each camera, through the NVR) | `GET /ISAPI/ContentMgmt/InputProxy/channels/{ch}/reboot`; one `PUT` to the same path only when the GET was proven not executed (405 / `notSupport` / `methodNotAllowed` / `invalidOperation`) - the existing CAMERA-REBOOT-2407 request, reused | The legacy add-on v1.5.27 sent exactly this GET (quoted in `docs/changes/CAMERA-REBOOT-2407.md`; the legacy source tree is not in this checkout); Hikvision ISAPI InputProxy | No - `LAB-CAMERA-REBOOT-2407` is still NOT_RUN. Reported `evidence: legacy`, `verified_on_device: false` |
| Hikvision | recorder reboot | `PUT /ISAPI/System/reboot` - the existing `nvr_system.reboot` (0.1.71), reused | Hikvision ISAPI System; in the product since 0.1.71 | Not recorded in the repository. Reported `evidence: vendor_doc`, `verified_on_device: false` |
| Provision-ISR | recorder reboot | `POST /Reboot` (no channel, empty body), once, never retried | v1 guide 8.3.1 "Reboot: POST or GET /Reboot, Channel ID None"; v2.1 guide 8.2.1 "POST /Reboot, Channel ID None, applicable IPC, NVR"; v2 Postman "8.2.1 - Reboot" answers `<config status="success"/>`; the NMC units' own `GetSupportedAPIs` list (`tests/fixtures/provision_v2/nmc/supported_apis_push_only.xml`) names `Reboot` | **No.** Reported `evidence: vendor_doc`, `verified_on_device: false`; the screen says "טרם נבדקה על מקליט אמיתי". NMC check below |
| Provision-ISR | camera reboot | none | No per-channel command in either guide, the Postman collections or the NMC units' `GetSupportedAPIs` list | n/a - unsupported (`no_channel_reboot`) |

The capability table lives in `services/bulk_reboot.capabilities()` and is answered to the screen (`cameras` / `recorder`:
`supported`, `evidence`, `verified_on_device`).

## What changed

### 1. The bulk camera job (`services/bulk_reboot.py`, `routers/recorder_reboot.py`)

| Route | Who | What |
|---|---|---|
| `GET /api/v1/recorders/{id}/reboot` | whoever may read the recorders | what the caller may do now and why not: `cameras` {supported, evidence, verified_on_device, reason, permitted, can_start, count, cooling, down_s}, `recorder` {supported, evidence, verified_on_device, reason, permitted, can_reboot, hold_s, down_s}, `defaults` {concurrency 4, stagger_s 3, concurrency_max 8}, `rebooting_until`, the latest `job`. Nothing is sent. |
| `POST /api/v1/recorders/{id}/reboot-cameras` body `{confirm: true, expected_count?, camera_ids?, concurrency?, stagger_s?}` | `nvr.camera.reboot` | 202 + the job. `camera_ids` absent = every enabled camera of the recorder in the caller's camera scope. |
| `GET /api/v1/recorders/{id}/reboot-cameras/{job_id}` | read | the job's progress and per-camera results |
| `POST /api/v1/recorders/{id}/reboot-cameras/{job_id}/stop` | `nvr.camera.reboot` | send nothing more (a command in flight finishes) |

Guards of the start, in order (each refusal audited, nothing sent): the sensitive permission `nvr.camera.reboot` at installation
scope (the single camera reboot's permission; `system_admin` only, never implied; the owner's step-up rule applies through
`require()` when he turned it on) -> the recorder exists (404) -> a recorder at all / enabled (409) -> the vendor supports camera
reboot (409 `camera_reboot_not_supported`) -> the recorder's NVR-writes switch (409 `nvr_writes_off`) -> `confirm: true` exactly (422
`confirm_required`) -> each explicit camera `require_camera` (403) and on this recorder (422) -> at least one camera (409
`no_cameras`) -> the count the confirmation showed (409 `count_changed`) -> no other job of this recorder (409 `bulk_reboot_running`,
with its `job_id`) -> no recorder reboot of it being sent or sent in the last 5 minutes (409 `recorder_rebooting`).

The job runs on the server (closing the page does not stop it; "עצור" does). A dispatcher thread takes the cameras in channel order:
after a camera that was sent it waits `stagger_s` (default 3 s, 1-60), then a free slot (at most `concurrency` commands in flight,
default 4, 1-8), then checks and claims the camera itself - permission and camera scope again, the writes switch (turned off = the
rest is not sent, job `halted`), the camera still enabled on this recorder at that channel, its 5-minute cooldown - and commits a
change-log row `sending` (`batch_id` = the job, `batch_index`) BEFORE the request. The device call (the CAMERA-REBOOT-2407 request,
outside any lock) runs in a small pool; then the row and the audit row get the outcome. Never retried.

Per camera an honest result: `sent` (the recorder accepted the command - the screen says "נשלחה", never "rebooted"), `refused` (the
recorder said no: `nvr_not_supported`, `source_forbidden`, `nvr_rejected`), `not_sent` (nothing left Arx: stopped, forbidden,
writes_off, not_found, cooldown, recorder_unreachable, not_configured), `timeout` (the command left, a read time-out) and `unknown`
(the command left, the link dropped, or a 5xx). `timeout` / `unknown` hold the camera's cooldown like a sent command. After a send
the screen adds the recorder health poll's last reading of the channel ("חזרה" / "עוד לא חזרה"; from the cache, no extra request).

Audit: one `nvr.write` row per request (`camera_reboot_bulk`: start with count / concurrency / stagger, every refusal, stop, end
with the counts and the state) and one per camera (`camera_reboot`, `batch_id`, `result`, the method or the transport error class).
No address, user name or password anywhere.

The single camera reboot (`POST /cameras/{id}/reboot`) is refused 409 `bulk_reboot_running` while a job of its recorder runs; the
bulk rows do not count against its per-user limit (3 per 10 minutes), so one bulk press does not lock the single button.

Single process, like `services/nvr_batch.py`: a restart of the add-on ends a running job; the cameras already sent keep their rows,
the rest was never sent. At most 20 finished jobs are kept for the status route.

### 2. The recorder reboot, both vendors

`POST /api/v1/recorders/{id}/reboot` body `{confirm: "RESTART"}` (the typed word stays the second confirmation): `nvr.system.reboot`
-> the recorder exists / enabled -> the vendor (409 `vendor_unsupported` for anything but Hikvision and Provision-ISR) -> the writes
switch (409 `nvr_writes_off`; Provision's switch is OFF unless the owner turned it on for that unit) -> the word (422) -> refused 409
`bulk_reboot_running` while a camera job of the recorder runs -> the existing 5-minute hold (429 `rate_limited`, `scope: recorder`).
Hikvision: the existing `nvr_system.reboot`. Provision-ISR: `ProvisionIsrAdapter.reboot_check()` (the switch again, the device's own
`GetSupportedAPIs` list when it has one - a list without `Reboot` = 409 `nvr_not_supported`, nothing sent -, the credentials scheme)
then `reboot_device()` = `POST /Reboot` once (`REBOOT_COMMANDS`, a separate allow-list from the encoding / alarm-server writes). A
transport failure after the request left (the device restarting before it answers) is 504 `action_outcome_unknown` with the change
row `unknown`, never "failed". Same change-log row (`kind: reboot`, path `/Reboot`) and audit as Hikvision, plus `vendor` and
`verified_on_device: false`.

The old `POST /nvr/reboot?recorder_id=` keeps its behaviour (Hikvision only; Provision still 409 `vendor_unsupported`, security review
finding 3) and now also refuses 409 `bulk_reboot_running` while a camera job runs.

### 3. "Rebooting", not an alarm storm (`services/reboot_window.py`)

A camera reboot row (`camera_reboot`, status sent / unknown / sending) opens a 10-minute window for that camera; a recorder reboot row
(`reboot`, sent / unknown) a 15-minute window for the recorder and every camera on it. A refused command opens none. Inside the
window the notification passes keep the condition ACTIVE (an open row is not resolved, the hold timer keeps running) but do not raise
it: `camera.offline` (`notify_sources.cameras_tick`), `camera.image` (`camera_image_health.tick`), every `recorder.*` source of a
rebooting recorder and `recorder.recording` of a rebooting camera (`recorder_health.tick`), and `nvr.offline` / the first recorder's
`system.health` API and push items (`health_tick`). When the window ends and the device is still down it is raised at once - a camera
that never came back is an alarm again, never hidden longer than the window. `GET /recorder-health` marks such a recorder
`rebooting: {recorder, until, cameras}` (key absent otherwise). One indexed query per pass, no device I/O.

### 4. UI (`components/recorder-reboot-panel.ts` + `-logic.ts`, `api/recorder-reboot.ts`, `screens/system-setup.ts`)

Settings › connections › "מערכת ה־NVR": the "הפעלה מחדש" section is now the panel, drawn for the selected recorder for Hikvision and
(new) for Provision-ISR, not for Frigate. Two buttons, "אתחול כל המצלמות…" and "אתחול המקליט…", each disabled with its reason in
plain words when the server says it cannot be used now (writes switch off, permission, Provision has no camera reboot, a job running,
the recorder restarting / its hold). The camera confirmation (the shared confirm dialog, focus on cancel) says how many cameras,
that each stops streaming and recording for about 2 minutes, the pace (up to 4 at a time, 3 s apart, about N minutes), the cameras
in cooldown, that alerts are paused and that it is audited; the button names the count. Then the progress ("שולח פקודות אתחול… 3 מתוך
8", "עצור"), polled every 1.5 s only while the job runs, and the results: the counts line, a chip per camera that was not simply sent
(the sent ones are a count until "הצג את כל המצלמות"), each with its honest word and "חזרה / עוד לא חזרה". The recorder restart keeps
the typed RESTART dialog; for Provision the panel and the dialog say the command follows the vendor's guide and was not tested on a
real recorder. After a recorder restart the panel shows "המקליט בהפעלה מחדש · ההתראות עליו מושהות עד HH:MM". Hebrew and English
(64 new texts in `i18n/lang/en/i18n/msg/components.ts`). No new scrolling container; chips wrap.

### Wire, inventory, texts

`wire/recorder_reboot.py` (new: `RecorderRebootState`, `BulkRebootJob`, `BulkRebootItem`, `BulkRebootCounts`, `RebootCameras`,
`RebootRecorder`, `RebootDefaults`, `RecorderRebootDone`), `scripts/gen_wire_types.py` family `RecorderReboot` ->
`frontend/src/api/generated/wire-recorder-reboot.ts`. `contracts/API_INVENTORY.md` regenerated (2001 routes, five new lines). Nine
new server refusal texts with English in `smplwise/error_text_en.json`. No migration, no new setting (the pace is per request, with
bounds; the windows are constants).

## Tests

- Backend `smplwise_vms/backend/tests/test_bulk_reboot_2631.py` (18 tests, fakes only): every camera sent, staggered on a fake clock
  (sends at 0, 3, 6, 9, 12 s; four 3 s pauses), the change rows with the batch id, an audit row per camera and start / end rows; the
  bulk rows do not block a later single reboot; partial failure (refused after GET + the one PUT, read time-out = `timeout`, connect
  error = `not_sent`, dropped link and a 5xx = `unknown`, never retried, the cooldown held by the unknown ones); at most
  `concurrency` in flight (2 of 5 with the device held, max 2 overall); body limits (concurrency 0 / 9, stagger 0.5 / 61, unknown
  key, `confirm: "yes"`, missing confirm, count changed, unknown recorder - nothing sent); no cameras; an explicit list; the writes
  switch off (409, nothing sent) and turned off mid-job (first camera sent, the rest `not_sent writes_off`, job `halted`, audited);
  permission (site administrator 403 and no state, the recorder-reboot permission is not the camera one, a camera-scoped grant
  without the installation grant refused, a full grant works); one job per recorder - a second job, the single camera reboot, the
  old and the new recorder reboot routes all 409 while it runs and nothing reaches the device; stop (the command in flight finishes,
  the rest `not_sent stopped`, start / stop / end audited); the Hikvision recorder reboot (word, sent once, the hold, the camera job
  then refused `recorder_rebooting`); the capability table; Provision: camera bulk refused with nothing written, the recorder reboot
  refused while its switch is off (and the old route still `vendor_unsupported`), sent once as `POST /Reboot` (never
  `/Reboot/{ch}`) recorded / audited / held, refused when the device's own API list lacks `Reboot`, a dropped link = 504 unknown and
  held; the window (bounded, a refused command opens none, the recorder window covers its cameras) and `camera.offline` held back
  inside the window only (a control camera alarms, the rebooted one alarms once its window ends).
- Frontend unit `frontend/tests/unit-recorder-reboot-2631.spec.ts` (12): every reason's words, the cooldown minutes, Provision's
  "not tested on a real recorder" line, the confirmation's lines, the result words ("נשלחה", never "rebooted" / "failed"), tones,
  why-not-sent / came-back words, headline / tone / counts, exception-only chips, where it is drawn (both branches), the routes and
  bodies, the typed word, focus-on-cancel, no interval timer, English for every text.
- Evidence `frontend/tests/evidence-bulk-reboot-2631.spec.ts` (mocked API, desktop and phone): Hikvision confirm / cancel (nothing
  sent) / confirm, the POST body `{confirm: true, expected_count: 8}`, progress with "עצור", results (counts line, three exception
  chips, "5 נשלחו", show all with "חזרה" / "עוד לא חזרה"), no page overflow; stop; the recorder restart with the typed word and the
  window line; Provision (camera button disabled with the reason, recorder button with the unverified line); writes switch off (both
  disabled with the reason, nothing sent). `BULK_REBOOT_SHOTS=<dir>` writes the screenshots.

## Results

All on the workstation (the runner was not used), on the branch before this document's commit. Nothing contacted a device.

Backend (repo venv Python 3.12, `SW_WIRE_STRICT=1`):
- `tests/test_bulk_reboot_2631.py`: 18 passed; with `tests/test_i18n_errors_en_2520.py` after the last text change: 27 passed.
- Related suites in one sequential run - `test_camera_reboot_2407`, `test_nvr_system`, `test_provision_vendor_guard`,
  `test_provision_isr`, `test_provision_isr_p2`, `test_provision_v2_2590`, `test_provision_nvr_write_script`,
  `test_provision_disabled`, `test_recorder_health`, `test_recorder_health_nn6`, `test_notify_sources`,
  `test_singletons_registered`, `test_i18n_errors_en_2520`, `test_i18n_sysnotes_2630`, `test_error_contract_inventory_2490`,
  `test_request_strict_f123_2520`, `test_router_common_helpers`, `test_router_sql_ratchet_2620`, `test_routers_table_2440`,
  `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_recorders_2470`, `test_wire_drift_2550`, `test_nvr_less`,
  `test_nvr_push_autoconf_2620`, `test_bulk_reboot_2631`: 448 passed, exit 0.
- `scripts/gen_wire_types.py` wrote the new family; `scripts/wire_ratchet.py`: 897 unmodelled routes = baseline 897.
- `scripts/error_contract_inventory.py --check`: holds (0 legacy 422 sites). `scripts/request_strict_ratchet.py --check`: holds
  (144). `scripts/i18n_backend_errors.py`: 0 without English, 0 f-strings. `scripts/api_inventory.py`: regenerated.

Frontend (Node 24):
- `tsc --noEmit -p tsconfig.json`, `npm run typecheck` (tests + scripts): exit 0. ESLint on every changed source file: exit 0.
- Unit: `unit-recorder-reboot-2631` 12 passed, `unit-i18n-en-ratchet-2490` 6 passed (18 in the last run, after the cooldown
  wording change); `unit-recorder-push-apply-2620` passed; `unit-diag-tabs-2440`: the settings screen's own chunk is unchanged by
  this row (41 modules, 591,609 B - the panel is in the connections tab's chunk); that budget test fails on this base
  (`0c348b87f`, budget 575,000) exactly as on the base itself, and `release/2630-all` already raised it to 621 kB (`051f5c9e6`).
- `node scripts/i18n_missing_keys.mjs`: missing 20, gap 4, placeholder 1, hard-coded Hebrew 0 (the EN ratchet spec passes).
- Design ratchet (`PYTHONUTF8=1`): PASS, no count above the baseline.
- `unused-exports.mjs --enforce`: OK (46 / 52 = baseline).
- `vite build` exit 0; `bundle-budget.mjs --enforce`: entry gzip 635.5 KB (budget 670 KB), OK.
- Evidence `evidence-bulk-reboot-2631` (vite preview of the build, desktop + mobile): 10 passed (the first run found two things,
  both fixed: a cooldown text that said "אותחלה" - now "קיבלה פקודה לפני פחות מ־5 דק׳" - and the spec's visibility check on the
  dialog host). The 18 screenshots were looked at by hand.

NOT_RUN: the full backend and frontend suites, the runner gate, the Linux pixel baselines, tablet evidence, any device contact (by
the task's rule): the Hikvision camera / recorder reboot and the Provision recorder reboot are verified against fakes only.

## NMC check for the owner (Provision-ISR; nothing here was run on a device)

On one NMC Provision recorder, at a quiet hour, with the owner present:

1. Recorder reboot from Arx: turn the recorder's switch "אפשר שינויי הגדרות ב־NVR" on (Settings › connections › the recorder), open
   "מערכת ה־NVR", choose the recorder, "אתחול המקליט…", type RESTART. Expected: "המקליט קיבל את פקודת ההפעלה מחדש", the recorder
   restarts (its web page and live video drop for a few minutes, then return), Arx shows no flood of camera-offline alerts in the
   15 minutes after (they come back as "rebooting"). If Arx shows "לא ידוע" instead, check on the recorder's own page whether it
   restarted (the device may drop the link before answering - that is the expected unknown case). Report which of the two happened;
   it decides whether `verified_on_device` turns true for Provision in a later row.
2. Camera reboot through the recorder: on the recorder's own web interface, look for a per-camera "reboot" / "restart IPC" action
   (channel / camera management page). If there is one, use the browser's developer tools (Network tab) while pressing it once on
   ONE camera and save the request line (path and body only - not the password). If the recorder has no such action, the answer is
   "none" and Provision camera reboot stays out (a 2.64+ option would be a direct request to each camera, which needs each camera's
   own address and credentials - Arx does not hold them today).
3. Turn the switch back off if it should stay off.

Hikvision lab check (still open from CAMERA-REBOOT-2407): one camera reboot and one bulk run on the lab NVR with two cameras; and one
recorder reboot - each only with the owner's task-specific approval.

## Not done / known limits

- Nothing was sent to a device; the Provision `POST /Reboot` and every Hikvision request are verified against fakes only.
- Provision camera reboot: none (see above).
- The UI reboots all cameras of the recorder; a selection is API-only (`camera_ids`).
- Pace: per request (bounds 1-8 / 1-60 s); there is no installation setting.
- Jobs are in memory: an add-on restart ends a running job (the server keeps the honest state of the cameras already sent).
- The recorder-health card does not draw the new `rebooting` key yet (the notification passes and the reboot panel do); a later UI
  row may badge it.
- Linux pixel baselines that may need a runner refresh (the NVR system card's reboot section changed from one button to the panel):
  any baseline of Settings › connections showing "מערכת ה־NVR" - at least `pixel-physical-confirm-2540` (system card shots) and the
  settings-connections page baselines; the evidence spec has no baseline of its own.

## CHANGELOG (DRAFT, for the 2.63.1 section)

- אתחול כל המצלמות ואתחול המקליט: ב„מערכת ה־NVR” (הגדרות › חיבורים) יש לכל מקליט שני כפתורים, „אתחול כל המצלמות…” ו„אתחול המקליט…”. אתחול המצלמות מבקש אישור (כמה מצלמות, כ־2 דקות בלי לייב והקלטה לכל מצלמה, קצב השליחה), ואז השרת שולח את הפקודות בהדרגה - עד 4 בו־זמנית, 3 שניות בין שליחה לשליחה - ומציג לכל מצלמה תוצאה כנה: נשלחה, המקליט דחה, לא נשלחה או לא ידוע; אפשר לעצור באמצע. אתחול המקליט נשאר עם הקלדת RESTART. שני הכפתורים דורשים את המתג „אפשר שינויי הגדרות ב־NVR” והרשאת מנהל מערכת, וכל פקודה נרשמת ביומן הביקורת. בזמן האתחול ההתראות על מצלמות ומקליט לא זמינים מושהות לזמן מוגבל, וחוזרות אם המכשיר לא חזר. במקליט Provision-ISR אפשר לאתחל את המקליט (לפי מדריך היצרן, טרם נבדק על מקליט אמיתי); אתחול מצלמות דרך מקליט Provision אינו קיים אצל היצרן ולכן אינו מוצע. - Reboot all cameras and restart the recorder: "NVR system" (Settings › connections) has two buttons per recorder, "Reboot all cameras…" and "Restart the recorder…". The camera reboot asks first (how many cameras, about 2 minutes without live video and recording per camera, the pace), then the server sends the commands gradually - up to 4 at a time, 3 seconds apart - and shows each camera's honest result: sent, refused by the recorder, not sent or unknown; it can be stopped midway. The recorder restart keeps typing RESTART. Both need the switch "Allow setting changes on the NVR" and a system administrator, and every command is audited. During the reboot, alerts about unavailable cameras and recorders are paused for a bounded time and come back if the device does not return. A Provision-ISR recorder can be restarted (following the vendor's guide, not yet tested on a real recorder); a camera reboot through a Provision recorder does not exist on the vendor's side and is not offered.
- API: `GET /api/v1/recorders/{id}/reboot`, `POST /api/v1/recorders/{id}/reboot-cameras`, `GET .../reboot-cameras/{job_id}`, `POST .../reboot-cameras/{job_id}/stop`, `POST /api/v1/recorders/{id}/reboot` (new); `POST /api/v1/cameras/{id}/reboot` and `POST /api/v1/nvr/reboot` answer 409 `bulk_reboot_running` while a camera job of the recorder runs; `GET /api/v1/recorder-health` adds `rebooting` to a recorder inside a reboot window.

## Rollback

Revert the branch's commits. Nothing is stored beyond the existing change-log and audit rows (no migration, no setting); a running job
ends with the add-on restart.
