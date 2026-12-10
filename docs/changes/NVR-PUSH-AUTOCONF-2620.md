# NVR-PUSH-AUTOCONF-2620 - Arx configures a Provision-ISR recorder's alarm push itself

Branch `pilot/NVR-PUSH-AUTOCONF-2620` from `v2.61.0` (`25ba15b82`), worktree `C:\cloude\smplwise-pushconf-2620`. Owner request
10.12: instead of the installer typing the alarm-server values on the recorder's web page, Arx sets them. Code and tests only: no
device, Supervisor or lab host was contacted.

## Why

Since 2.59 (PROVISION-V2-2590) a push-only Provision-ISR recorder (the NMC units) sends its alarms only to the alarm server set on
the recorder, and "יעד דחיפת התראות" / "איך מגדירים?" (RECORDER-PUSH-HELP-2600) showed the values to copy by hand.
`ProvisionIsrAdapter.configure_push` (SetAlarmServerConfig with a read before and after) existed but had no product caller
(CR-BE-DEAD-CODE-2442 kept it for this). It now has one.

## What changed

### 1. The right address (`services/recorders/provision_events.py`, `services/camera_discovery/ranges.py`)

- `advertise(settings)` is the one resolver of where the recorder must post, used by `push_target`, the push-setup read and the
  new apply route (before, `push_target` and `push_setup` resolved the address in two different ways):
  - host: `push_advertise_host` (recorder extra, `configured`) wins; else the HA host's LAN IPv4 from the Supervisor's
    `/network/info` (`supervisor`): the host interface whose network holds the recorder's address, else the primary interface;
    else, **outside the add-on only**, the local address towards the recorder (`detected`); else `unknown`. Inside the add-on the
    detected address is the container's (Supervisor bridge network), so it is never offered there any more.
  - port: `push_advertise_port` (`configured`) wins; else the host port the add-on's `18091/tcp` is mapped to, from the add-on's
    own `/addons/self/info` `network` (`mapping`); else the listener's own port (`default`).
  - Reuses the existing Supervisor client: the allow-listed reads `GET /network/info` (through `ranges.site_interfaces`, cached
    60 s, RFC 1918 IPv4 only, the Supervisor's own 172.30.32.0/23 excluded) and `GET /addons/self/info` (`addon_port_mapping`).
    No new Supervisor path.
  - `ranges.parse_network_info` now lists the interface with `primary: true` first (stable for the others). This also makes the
    camera scan's suggested range follow the primary interface; the Supervisor normally lists it first already.
- `host_source` of `GET /recorders/{id}/push-setup` is now `configured | supervisor | detected | unknown` (`host_network` renamed
  to `supervisor`, as the task asks for `advertise_source = supervisor`; the frontend never read the value, the four test fixtures
  that carried it are updated). IPv4 only, at most `ADDR_MAX` = 15 characters (`host_fits`).
- The push-setup read also answers `writes_enabled` (the recorder's writes switch as its adapter sees it) and `auto_configure`
  (`ready`, `reason`, `reasons`): every reason that stops the automatic configuration now, worst first: `writes_off`,
  `host_unknown`, `host_unfit`, `port_not_mapped` / `port_unknown` (inside the add-on, a port that is neither set by hand nor read
  from the mapping), `path_too_long` (`URL_MAX` = 60). Nothing is sent to find out.

### 2. `POST /recorders/{id}/push-setup/apply` (`routers/recorders.py`, `services/recorders/provision_push_apply.py`)

Order (each refusal is one audited `denied` row `recorder.push_setup.apply` with the recorder id and the reason only):

1. `require(system.configure)` then `require_system_admin` (a delegated `system.configure` holder: 403 `not_system_admin`). Step-up
   applies through `require()` when the owner turned it on (a POST with a gated permission), as for every settings write.
2. Body `{"confirm": true}` (strict: only the JSON literal; `"yes"`, `1`, absent = 422 `confirm_required`) - the house pattern of
   the camera reboot and the writes switch. The screen's confirmation is inline (see 3).
3. Unknown / removed recorder 404; another vendor 409 `nvr_not_supported`.
4. The writes switch ("אפשר שינויי הגדרות ב־NVR", `nvr_write_switch`) off: 409 `nvr_writes_off`, `details.reason = writes_off`.
5. The target (`push_target` + `apply_blockers`): 409 `push_address_unknown` / `push_address_unfit` / `push_port_not_mapped` /
   `push_port_unknown` / `push_path_too_long`, each with `details.reason` and a Hebrew text that says what to set by hand (English
   in `error_text_en.json`).
6. The attempt row (`allowed`, `stage: attempt`, where the address and port came from, heartbeat 30) - before anything is sent.
7. Outside the request's write lock (`unlocked`, 20 s deadline), one request at a time per recorder (409 `push_apply_busy`):
   `configure_push(host, port, heartbeat_s=30, path)`: GetAlarmServerConfig; a v1 firmware that cannot take the Set is refused
   (409 `nvr_not_supported`, `reason: v1_nvr_ipc_only`, nothing sent); SetAlarmServerConfig once (never retried);
   GetAlarmServerConfig again.
8. The outcome row: `allowed` with `outcome: applied | mismatch` and booleans, or `denied` with the device / adapter code and
   `outcome: refused | unknown`.

`configure_push` changes: the url (path with the token) is now verified on read-back too when the device's form has it; the
read-back is returned as `readback` (booleans and numbers only); a read-back that fails AFTER the Set is an unknown outcome (503
`source_unavailable`, `details.outcome = unknown`, the text the encoding write already uses) instead of an unclassified error.

Answer (`RecorderPushApplied`, `no-store`): `applied`, `reason` (`readback_mismatch` when the read-back differs), `readback`
(address configured, address matches, port, port matches, heartbeat on / seconds, the v2 `switch`, whether the form has a path
field and whether the path matches), `previous` (an address was set before: yes / no, and its port), `heartbeat_s` 30, `auth`,
`advertise_source`, `port_source`, `event_mode`, `event_mode_action`, `listening`, `received` (the push receiver's counters).
Never the address or the token in the answer; never the address, the port or the token in a log line (`provision push setup
(<id>): applied=<bool>` only) or an audit row.

### 3. The events mode: reported, not changed (the safer choice)

The task left it open: set the recorder's events mode to push, or say it must be set. Chosen: **say it**
(`event_mode_action: "set_push"` while the mode is `poll`; the screen shows the existing line "בחרו בעריכת החיבור „אירועים: דחיפה
מהמכשיר”…"). Reasons: the events mode is part of the recorder's stored connection, whose changes go through the connection editor
(its own test, `if_revision`, the restart rule, its audit); a device-write route that also rewrites Arx's own connection would mix
two approvals in one press; and nothing is lost by the order - while the mode is `poll` the recorder's pushes are not taken (no
listener), polling goes on as before, and a push-only recorder keeps its channel poll. The owner's step 2 of "איך מגדירים?" is
unchanged.

### 4. UI (`components/recorder-push-apply.ts` + `-logic.ts`, `nvr-push-setup.ts`, `recorder-push-help.ts`, `api/recorders.ts`)

- "הגדר את המקליט אוטומטית" / "Configure the recorder automatically", drawn by "יעד דחיפת התראות" and by the "איך מגדירים?" dialog
  (step 3) once the values were read. That read is a system administrator's only and answers 409 for any other vendor, so the
  button shows only to a system administrator on a Provision-ISR recorder (it also checks `systemAdminOf(session.me)`).
- Blocked: the button is disabled and each reason is said in plain words; for the writes switch, "למתג" scrolls to the switch when
  it is on the same page (the connection form), else goes to Settings › connection (`#/system/setup`; the dialog closes itself).
  Turning the switch on beside the panel (`writes-changed`) enables the button without a new read.
- A press asks first, inline (no second dialog, no scrolling): Arx writes the address, port, path and a 30 s heartbeat on the
  recorder's alarm-server page, replacing what is there, and it is recorded in the log. "הגדר" / "ביטול".
- Applied: "המקליט הוגדר. ממתין להודעה ראשונה…", then what is still missing (the events mode; a recorder form without a path field
  in token mode: choose "אימות דחיפות: לפי כתובת המכשיר") and the messages received ("עוד לא התקבלה הודעה מהמקליט" / "התקבלו {n}
  הודעות מהמקליט"). "בדוק שוב" reads the values again (one audited read per press; no timer, so no audit rows pile up).
- A read-back that differs: "המקליט קיבל את הבקשה, אבל הערכים שנקראו ממנו בחזרה שונים…" and the button stays. A refusal: the
  server's text in the interface language.
- English: 15 new texts in `i18n/lang/en/i18n/msg/components.ts`; server texts: 9 in `error_text_en.json`.

### Wire and inventory

`wire/recorders.py`: `RecorderPushSetup` (+ `writes_enabled`, `auto_configure`, `host_source` literal), new
`RecorderPushAutoConfigure`, `RecorderPushReadback`, `RecorderPushPrevious`, `RecorderPushApplied`;
`frontend/src/api/generated/wire-recorders.ts` regenerated (`scripts/gen_wire_types.py`); `contracts/API_INVENTORY.md`
regenerated (1992 routes, one new line).

## Tests

- Backend `smplwise_vms/backend/tests/test_nvr_push_autoconf_2620.py` (fake device, no network): applied and verified (address,
  port, url with the token, heartbeat 30, sent once); the events mode reported, the stored connection untouched; a delegated
  `system.configure` holder 403 + audited; confirm required (absent, false, "yes", 1); writes off 409 with `reason` and no device
  call, and the push-setup read says so; the switch turned on through `PATCH /writes` allows it and off refuses again; a v1
  firmware refused before the Set (audited `refused`); another vendor 409; a too-long url refused before any device call; a
  read-back that differs = `applied: false` (`mismatch` row); a read-back that fails after the Set = 503 unknown; the token and the
  address never in a log line (DEBUG), an audit row or the answer; the address from the Supervisor (the interface holding the
  recorder, else the primary one) and the mapped port; a manual address and port win; inside the add-on an unmapped / unknown port
  and an unknown address are refused, never the container's address; outside the add-on the detected address; the push-setup
  read reports `supervisor`; the primary interface first.
- Frontend unit `frontend/tests/unit-recorder-push-apply-2620.spec.ts`: the button's states (the server's reasons, the switch
  turned on / off beside it), every reason's words, the lines after a run (applied + waiting, received after a re-read, events mode,
  path not kept, mismatch), where it is drawn, administrator only, inline confirmation, POST with `confirm: true`, English for every
  text, no platform name.
- Evidence `frontend/tests/evidence-recorder-push-apply-2620.spec.ts` (mocked API, desktop / tablet / mobile): blocked by the
  writes switch + the link, the switch turned on beside it, confirm / cancel, applied + waiting, "בדוק שוב" + received, mismatch,
  refused firmware, the dialog carries the same button and still does not scroll, English.

## Results

All on the workstation (the runner was not used), at the branch head before this document's commit.

Backend (venv Python 3.12, `SW_WIRE_STRICT=1`, `-m "not timing_lane"`):
- `tests/test_nvr_push_autoconf_2620.py`: 18 passed.
- Broad run - every `test_provision*`, the new file, `test_recorder*`, `test_multi_nvr*`, `test_wire_*`, `test_gate_always_run`,
  `test_camera_discovery*`, `test_mfa_stepup*`, `test_secfix_stepup_lockout_2520`, the backend i18n suites,
  `test_singletons_registered`, `test_admin_gate_2438`, `test_audited_refusals_sa2_04`, `test_nvr_h264_bulk_2341`,
  `test_capmap_295`: 1348 passed, 2 failed under full machine load (several agents' suites at once):
  `test_multi_nvr_live::test_disabling_a_recorder_applies_at_once...` (an alert-stream thread hit the disabled fake recorder
  before its stop landed) and `test_provision_disabled::test_disabled_provision_recorder_is_never_contacted` (a recordings search
  reached the fake device). Neither touches the push code. Re-run alone: `test_provision_disabled` passed; `test_multi_nvr_live`
  failed once more alone under load, then passed twice on the branch and once on the v2.61.0 base. Timing flakes, not caused here;
  worth a ticket if the gate sees them.
- `scripts/gen_wire_types.py --check`: rc 0. `scripts/wire_ratchet.py`: 897 unmodelled routes = baseline.
- `scripts/i18n_backend_errors.py`: 0 without English, 0 f-strings.

Frontend (Node 24):
- `tsc --noEmit -p tsconfig.json`, `npm run typecheck` (tests + scripts), `npm run lint`: rc 0.
- Unit: `unit-recorder-push-apply-2620`, `unit-recorder-push-help-2600`, `unit-provision-push-setup-2590`: 29 passed; every
  `unit-i18n-*` spec + `unit-a11y-polished-lint`: 104 passed.
- `node scripts/i18n_missing_keys.mjs`: gap/placeholder/hard-coded at the EN ratchet baseline.
- Design ratchet (`PYTHONUTF8=1`): PASS, no count above baseline.
- `vite build` rc 0; `bundle-budget.mjs --enforce`: entry gzip 627.8 KB (budget 670 KB), OK - the new code is in the lazy
  `recorders` chunk, not the entry. `unused-exports.mjs --enforce`: OK (one helper type made file-local).
- Evidence (vite preview, desktop/tablet/mobile): `evidence-recorder-push-apply-2620` 12/12 passed (after one English-text fix);
  `evidence-recorder-push-help-2600` + `evidence-provision-connection` in the same run: 40 of 42 passed, the two failures were
  `push-help-2600` "settings + help ... system administrator" on desktop and mobile (dialog step not found within 5 s under load);
  re-run alone: desktop 1/1 passed, mobile 3/3 passed (`--repeat-each=3`).

NOT_RUN: the full backend and frontend suites, the runner gate, pixel baselines (no baseline spec covers the new block yet; the
evidence screenshots were looked at by hand), any device contact (by the task's rule).

## Not done / known limits

- Nothing was run against a device: the Set body shape is the one `configure_push` already had (fake-device tests, the v2 guide
  element order); the first real write on an NMC unit is the owner's call, with the recorder's writes switch on.
- The recorder's own form decides what is kept: a form without a `url` field (v1-style IP camera form) cannot keep the token
  path; the answer says so (`path_supported: false`) and the screen tells the administrator to choose address authentication.
- The port's reachability from the recorder's network is not probed; only the add-on's mapping is read.
- `management/tasks.json` is not edited here (the lead's release row owns it).

## CHANGELOG (DRAFT, for the 2.62.0 section)

- הגדרת המקליט אוטומטית: ב„יעד דחיפת התראות” ובחלון „איך מגדירים?” של מקליט Provision-ISR יש כפתור „הגדר את המקליט אוטומטית” (מנהל מערכת בלבד). Arx כותב בעמוד שרת ההתראות של המקליט את כתובת השרת, הפורט, הנתיב ופעימת חיים כל 30 שניות, וקורא אותם בחזרה לאימות. הכתובת נלקחת מהרשת של מערכת הבית והפורט מהמיפוי של התוסף, אלא אם הוזנו ידנית. נדרש המתג „אפשר שינויי הגדרות ב־NVR”; מקליט עם קושחה ישנה שלא מקבלת את ההגדרה נדחה בלי שנשלח אליו דבר; כל ניסיון נרשם ביומן הביקורת, בלי הכתובת והנתיב הסודי. „אירועים: דחיפה מהמכשיר” עדיין נבחר בעריכת החיבור. - Configure the recorder automatically: "Alarm push target" and the "How do I set it up?" dialog of a Provision-ISR recorder have a "Configure the recorder automatically" button (system administrators only). Arx writes the server address, the port, the path and a heartbeat every 30 seconds on the recorder's alarm server page and reads them back to verify. The address comes from the home system's network and the port from the add-on's mapping, unless they were entered by hand. The switch "Allow setting changes on the NVR" is required; a recorder whose old firmware cannot take the setting is refused with nothing sent to it; every attempt is audited, without the address or the secret path. "Events: push from the device" is still chosen in the connection editor.
- API: `POST /api/v1/recorders/{id}/push-setup/apply` (new); `GET /api/v1/recorders/{id}/push-setup` adds `writes_enabled` and `auto_configure`, and `host_source` `host_network` is now `supervisor`.

## Rollback

Revert the branch's commits. Nothing is stored by Arx (no migration, no setting); a recorder that was configured keeps its
alarm-server values until they are changed on the recorder (the previous state is in the answer: configured yes / no and its port).
