# ALARM-PROCEDURE-2660 - the operator's alarm procedure, stage 1: steps per incident type, assignment, classified closing, the station's jump to the incident

Branch `pilot/ALARM-PROCEDURE-2660` from `origin/release/2632-all` (`2d186436f`), worktree `C:\cloude\wt-alarmproc-2660`. Target 2.66.
Source: idea 4 of the ideas page of 12.12 ("נוהל טיפול באזעקה למפעיל"). The owner left the page unanswered, so its recommendations apply
(question 3, the automatic camera jump: "a setting per station, off at first, switched on in the control room"). Stage 2 (statistics,
priority queue) is 2.67 and is not here. Code and tests only: PC only, fakes, no runner, no device, no Home Assistant, no go2rtc.

## 1. What the operator gets

Everything sits behind ONE new installation setting, `incident.procedures.enabled` (bool, OFF by default), inside the live incident module
(`incident.enabled`, also OFF by default). While it is off the incident page, its closing and every existing route behave exactly as before
(closing needs nothing new; a class may still be sent and is stored).

When it is on:

- **Procedure per incident type.** Seven types: intrusion, fire, door forced, door held open, panic, device offline, general. Each has a
  built-in procedure of 3-6 short steps (Hebrew and English in `services/incident_procedures.py`, namespace `incproc`), e.g. intrusion:
  look on the cameras (required) - send a guard (required) - call the police 100 (optional, call step) - update the security manager
  (optional) - write a note (required). At most 8 steps per procedure (it must fit the page without scrolling).
- **The type of a new incident** comes from its trigger: the burglary alarm and the video intrusion rules (field / line) = intrusion, a door
  event = door forced, offline / storage / system = device offline, anything else = general; whoever opens it by hand (or from the alarm
  screen) may choose the type (`POST /incidents` `incident_type`). Fire and panic have no automatic source today: the operator chooses them,
  or changes the procedure on the page.
- **Snapshot.** On opening, the effective procedure of the type is COPIED into the incident (`incident_checklist`). A later template edit
  never changes an open incident; a trigger merged into it within the merge window (`incident.merge_window_s`) changes neither its type
  nor its ticks. A switched-off procedure attaches nothing.
- **Checklist on the incident page.** The handling column (desktop) / the "טיפול" part (tablet, phone) is ONE panel whose head switches
  between "נוהל" (first; `done/total` on the switch, "N required steps left" chip) and "שרשרת" (the chain, as before). Each step is a
  `sw-checkbox` row (44 px target): who ticked it and when (stored UTC, shown in the site zone by `timeText`); a call step shows the number
  as a `tel:` chip (a person dials - nothing is operated); required steps carry a "חובה" tag (text, not colour only). Ticking / unticking
  is idempotent, recorded in the chain (`step_done` / `step_undone`) and audited (`incident.step`).
- **Handler.** "מטפל: <name>" under the head; "אני מטפל" (take it) and "העברה" (a sheet with the people who may handle it: active users
  holding events.ack at the incident's floor, me first, a search above 8). Assign / reassign / unassign are in the chain
  (`assigned` / `unassigned`) and audited (`incident.assign`). Assigning to anyone who cannot handle the incident there is refused
  (422 `assignee_not_allowed` on `user_id`), never silently stored.
- **Change the procedure** of an open incident ("החלפת נוהל": the seven types and the custom procedures). The new list starts unticked;
  the ticks so far stay in the chain (`procedure_set`, audited `incident.procedure.set`).
- **Closing.** The close sheet asks for the class (four chips: אמיתי / אזעקת שווא / בדיקה / תקלה טכנית) and the reason (the close note,
  required). While required steps are open it shows "N required steps not ticked" and asks "why close anyway" (required); the server holds
  the same rules (422 `classification` / `note`, 409 `procedure_incomplete` with `open_steps`). The class shows in the chain's closed step,
  on the closed incident's handling panel and in the incidents list badge ("נסגר · אזעקת שווא"). The close audit adds `classification`,
  `open_required` and `override_reason`.
- **The station's jump** (owner Q3 recommendation): הגדרות › אבטחה › מצב אירוע חי › "קפיצה לאירוע חדש בעמדה הזאת" - stored in this
  browser only (`localStorage` `sw.incidents.station.autoOpen`), OFF by default. When on, and a NEW incident opens (an id the station has
  not seen since it loaded), the station moves to the incident page, whose camera panel brings up the nearest cameras live - the existing
  ranking, live budget (`incident.max_live` / `_phone`), `video.live` per camera and the video policy; no new stream path. Never while the
  operator is already on an incident page, never while typing, never for incidents that were open when the station loaded.

## 2. Templates (settings)

`incident-procedures-editor` under הגדרות › אבטחה › מצב אירוע חי: one row per procedure (name, steps, required count, state: default /
edited / chosen by hand / off). The editor sheet: name, a note for the operator, active, up to 8 ordered steps (text, required, call step
with "who to call" + phone; one of the emergency contacts with a phone may be copied in - a copy, `contact.ref = emergency:<id>`; the
incident page never reads the emergency list, so its manager-only rule is unchanged). A built-in's first edit stores an override row;
"חזרה לברירת המחדל" deletes it. Up to 30 custom procedures (manual choice only). Every write carries the revision (409
`revision_conflict` -> the editor reloads). Available while the live incident module is off too, so an administrator can prepare them first.

## 3. Permissions (no new permission key)

| Action | Permission |
| --- | --- |
| Read the incident's procedure, handler, eligible people | `events.read` at the incident's floor (the page itself) |
| Tick / untick, assign / reassign / unassign, change the procedure, close | `events.ack` at the incident's floor |
| Read the template list | `system.configure` at the installation, or `events.ack` anywhere (the page's change list) |
| Create / edit / reset / delete a template | `system.configure` at the installation (like every incident setting) |

Refusals are the existing audited 403; a closed incident answers 409 `incident_closed`; the module or the procedures off answer 404
`feature_disabled`. Cross-floor: an operator of another floor can neither act on the incident nor be assigned to it.

## 4. API (new router `routers/incident_procedures.py`, mounted after `incidents`, tag `events`; every route has a wire model)

- `GET/POST /incident-procedures`, `PUT/DELETE /incident-procedures/{procedure_id}` (`builtin:<type>` or a custom id; DELETE takes
  `?revision=`).
- `GET /incidents/{id}/assignees`, `POST /incidents/{id}/assign` `{user_id | null}`, `POST /incidents/{id}/procedure` `{procedure_id}`,
  `POST /incidents/{id}/procedure/steps/{step_id}` `{done}` - each answers `IncidentHandling` (`procedure`, `assignee`, `incident_type`,
  `type_label`, `changed`).
- Changed: `POST /incidents` takes `incident_type`; `POST /incidents/{id}/close` takes `classification` and `override_reason`; the incident
  (list and detail) carries `incident_type`, `type_label`, `assignee`, `classification`, `override_reason`; the detail also
  `procedures_on` and `procedure`; the chain has the five handling kinds; the list's `settings` include `incident.procedures.enabled`.
- The incidents router's pinned route set (`test_no_route_operates_anything_physical`) is unchanged: the new routes live in their own
  module, whose own test pins its route set and forbids every device word (and `emergency_contacts`).
- `contracts/API_INVENTORY.md` regenerated (2002 -> 2010 routes). 16 new Hebrew refusal texts with English in `error_text_en.json`.

## 5. Migration 0238 (provisional number)

`0238_incident_procedures.sql`: tables `incident_procedures` (template overrides and custom procedures), `incident_checklist` (the copied
steps of one incident, FK cascade), `incident_log` (handling rows of the chain, FK cascade); `incidents` gains `incident_type`,
`procedure_id`, `procedure_name`, `procedure_note`, `assignee_user_id`, `assignee_name`, `assigned_at`, `classification` (CHECK of the four
classes), `override_reason`. Every CREATE is `IF NOT EXISTS`. The number follows the 2.64 train (0234 recording proof, 0235 equipment
register, 0236 shift handovers) and leaves 0237 for the 2.65 recording certificates (built as 0236 on `pilot/RECORDING-CERT-2650`). On this branch alone the sequence has a gap (0234-0237 live on
other branches): `tests/test_migrations_263_upgrade.py::test_the_release_numbers_are_contiguous_and_final` and release_check's
contiguity are expected to fail here and pass on the integrated train. If the train ends up with another number, renumber the file; if
another numbering could have added the columns first, add the prefix to `db.GUARDED_MIGRATIONS`. The retention prune
(`incidents.retention_days`) removes the checklist and the log with the incident (cascade, tested).

## 6. Results (workstation)

All on the workstation (Windows, the main checkout's virtualenv for pytest, Node 24), fakes only; no runner, no device.

Backend (`SW_WIRE_STRICT=1`, one run over 20 files, 201 tests): 198 passed, 3 failed. Two were history tests in
`test_migrations.py` that assumed 0233 is the newest migration; fixed with the 2.64 train's own change (`LATER`, identical lines, so the
merge is clean): `test_migrations.py` re-run 7 passed. The third is the expected branch-only gap
(`test_migrations_263_upgrade.py::test_the_release_numbers_are_contiguous_and_final`, see section 5). Files: `test_alarm_procedure_2660`
(14 new tests: off by default, templates while the module is off, English reader, template CRUD / validation / audit, template permissions,
open attaches a copy by type, type from the trigger, merged trigger keeps ticks and type, tick who / when, close rules incl. override,
assignment incl. refused and cross-floor, change of procedure, prune cascade, nothing physical), `test_liveevent_100` (route pin, settings
bounds), `test_default_names_i18n_2490`, `test_fake_doorwin_closed_rule_sr1`, `test_janitor`, `test_mfa_stepup_gates_2490`,
`test_error_envelope_family678_2520`, `test_router_sql_ratchet_2620`, `test_i18n_errors_en_2520`, `test_migrations`,
`test_migrations_263_upgrade`, `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_drift_2550`,
`test_request_strict_f123_2520`, `test_error_contract_inventory_2490`, `test_routers_table_2440`, `test_rbac_matrix`,
`test_audited_refusals_sa2_04`, `test_singletons_registered`.

Backend static: `wire_ratchet.py` 897 unmodelled JSON routes = baseline; `request_strict_ratchet.py` exit 0; `error_contract_inventory.py
--check` 0 legacy 422 sites; `i18n_backend_errors.py --check` 0 texts without English; `api_inventory.py` 2010 routes (regenerated);
`project_status.py --write` PASS (933 tasks, 1047 requirements).

Frontend: `tsc -p tsconfig.json` 0 errors; `tsc -p tsconfig.tests.json` 0 errors; eslint on every changed source file 0 problems;
`vite build` OK; `design_ratchet.py` no count above baseline (px-literal 25480 <= 25509, native-select 262 <= 263, scroll-container 13 =
13); the impeccable detector on the changed UI files: no findings. Unit (`playwright.unit.config.ts`): first batch of 11 specs 83 passed /
1 failed (the icon registry pin needed the two new icons `chevronUp` / `phone`, added with their hashes, count 492 -> 494); final batch
`unit-alarm-procedure-2660`, `unit-i18n-en-ratchet-2490`, `unit-icon-registries`, `unit-incidents-nav`: 34 passed. Browser, on the built
UI with a private preview port: `layout-incidents` + `evidence-incidents` (desktop) 20 passed (the no-scroll checks now also measure the
checklist and the chain view); `evidence-alarm-procedure-2660` (desktop + mobile) 14 passed. A later round under heavy PC load (other agents' gates) timed out twice at 5 s (the sheet lists are fetched when the sheet opens; the page snapshot shows them arriving late): those two waits now allow 15 s, and the final runs against a private preview were `evidence-alarm-procedure-2660` 14 passed and `evidence-incidents` 4 passed.

Screenshots (`docs/evidence/alarm-procedure-2660/`, `-desktop` 1440x900 and `-mobile` 390x844, Hebrew RTL unless named): `ready`,
`chain-view`, `assign-sheet`, `close-sheet`, `closed`, `empty`, `change-sheet`, `loading`, `error`, `settings`, `editor`, `english`.

NOT_RUN: the runner gate; the tablet project; Arabic / Russian (the incidents catalogue is Hebrew / English only by design); a live
Home Assistant / recorder (none needed: nothing physical is operated). Migration contiguity passes only on the integrated train.

## 7. Decisions and limits

- No new permission key (events.read / events.ack / system.configure cover the split the brief asks for); recorded here for review.
- Classification while the procedures are off: optional and stored (no closing changes for sites that keep it off).
- The class "reason" is the existing close note (required when on), so the incident keeps one reason field; the override reason is separate.
- Fire and panic need a manual choice in stage 1 (no automatic source exists today).
- The built-in emergency numbers (100 / 101 / 102) are the product's home-market defaults; an administrator edits them per site.
- The camera "pop-up" is the station's jump to the incident page (whose panel already ranks and plays the nearest cameras); no new camera
  surface and no new stream was added.
- Stage 2 (statistics: false alarms per detector, time to respond; priority queue) is 2.67.
