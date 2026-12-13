# ALARM-PROCEDURE-2660 - the operator's alarm procedure, stage 1: steps per incident type, assignment, classified closing, the station's jump to the incident

Branch `pilot/ALARM-PROCEDURE-2660` from `origin/release/2632-all` (`2d186436f`), worktree `C:\cloude\wt-alarmproc-2660`. Target **2.64.0** (one combined
release, owner decision of 13.12 relayed by the lead; it was planned as 2.66 - the row id keeps that number). Off by default.
Source: idea 4 of the ideas page of 12.12 ("נוהל טיפול באזעקה למפעיל"). The owner left the page unanswered, so its recommendations apply
(question 3, the automatic camera jump: "a setting per station, off at first, switched on in the control room"). Stage 2 (statistics,
priority queue) is a later version and is not here. Code and tests only: PC only, fakes, no runner, no device, no Home Assistant, no go2rtc.

## 1. What the operator gets

Everything sits behind ONE new installation setting, `incident.procedures.enabled` (bool, OFF by default), inside the live incident module
(`incident.enabled`, also OFF by default). While it is off the incident page, its closing and every existing route behave exactly as before
(closing needs nothing new; a class may still be sent and is stored).

When it is on:

- **Procedure per incident type.** Seven types: intrusion, fire, door forced, door held open, panic, device offline, general. Each has a
  built-in procedure of 3-6 short steps (Hebrew and English in `services/incident_procedures.py`, namespace `incproc`), e.g. intrusion:
  look on the cameras (required) - send a guard (required) - call the police 100 (optional, call step) - update the security manager
  (optional) - write a note (required). At most 8 steps per procedure (it must fit the page without scrolling).
- **The type of a new incident** comes from its trigger (review M4, the table is tested over every kind `events_ingest` writes): the
  burglary alarm, the video intrusion rules (line / field, also when the camera refined them to a person or a vehicle - told apart by the
  raw type) and camera tamper = intrusion; a door event = door forced; video lost and storage faults = device offline; `system` events
  (failed logins, address conflicts, a broken network card), plain motion / person / vehicle detections, I/O, WisKey coverage gaps and
  anything unknown = general. Whoever opens it by hand (or from the alarm screen) may choose the type (`POST /incidents` `incident_type`).
  Fire and panic have no automatic source today: the operator chooses them, or changes the procedure on the page.
- **Snapshot.** On opening, the effective procedure of the type is COPIED into the incident (`incident_checklist`). A later template edit
  never changes an open incident. A trigger merged into it within the merge window (`incident.merge_window_s`) keeps the ticks; when the
  trigger's type is MORE severe (fire > panic > intrusion > door forced > door held > device offline > general; review M5) it raises the
  incident's type, the new type's procedure leads (its name on the panel) and its required steps the list does not have yet are appended
  (a step already there that it requires becomes required; ids prefixed with the type when they clash; at most 16 rows - the page pages
  them); chain row `type_raised`, audit `incident.type.raise`. A fire or panic chosen by hand next to an incident of a more severe other
  type never disappears into it: it opens its own incident. A switched-off procedure attaches nothing.
- **Checklist on the incident page.** The handling column (desktop) / the "טיפול" part (tablet, phone) is ONE panel whose head switches
  between "נוהל" (first; `done/total` on the switch, "N required steps left" chip) and "שרשרת" (the chain, as before). Each step is a
  compact `sw-checkbox` row (44 px target): the step's text in at most 2 lines (the full text, hint, contact and who / when in the step's
  sheet on a tap, with tick / untick there too), who ticked it and when in one line (stored UTC, shown in the site zone by `timeText`); a
  call step shows WHO and the number as a `tel:` chip (a person dials - nothing is operated; `#` encoded, no chip without a digit);
  required steps carry a "חובה" tag (text, not colour only). When the rows do not all fit (long texts, the phone, a raised type), the list
  is PAGED (review H1): as many rows as the panel really holds (measured, at least one), "צעדים 1-5 מתוך 8" with previous / next and "N
  required steps on other pages"; nothing is clipped or scrolled and the footer stays. The procedure's note for the operator sits above
  the steps, 2 lines with "עוד" (review M6). Ticking / unticking is idempotent, recorded in the chain (`step_done` / `step_undone`) and
  audited (`incident.step`).
- **Handler.** "מטפל: <name>" under the head; "אני מטפל" (take it) and "העברה" (a sheet with the people who may handle it: active users
  holding events.ack at the incident's floor, me first - sorted before the 200 cut - and a search above 8). A handler who was deactivated
  or lost events.ack there after the assignment shows "לא זמין" and "אני מטפל" becomes the main button (review L2). Assign / reassign / unassign are in the chain
  (`assigned` / `unassigned`) and audited (`incident.assign`). Assigning to anyone who cannot handle the incident there is refused
  (422 `assignee_not_allowed` on `user_id`), never silently stored.
- **Change the procedure** of an open incident ("החלפת נוהל": the seven types and the custom procedures, 8 per page with a search;
  review M7). The new list starts unticked; the ticks so far stay in the chain (`procedure_set`, audited `incident.procedure.set`). While
  REQUIRED steps are open a reason is required (review M3: a swap is not a way around the close rules) - the sheet asks for it, the server
  answers 409 `procedure_incomplete` with `open_steps` without it; the chain row shows the reason, the audit keeps the open required
  steps (count and ids) and the reason, and the close audit lists every swap and raise (`procedure_changes`).
- **Closing.** The close sheet asks for the class (four chips: אמיתי / אזעקת שווא / בדיקה / תקלה טכנית) and the reason (the close note,
  required). While required steps are open it shows "N required steps not ticked" and asks "why close anyway" (required); the server holds
  the same rules (422 `classification` / `note`, 409 `procedure_incomplete` with `open_steps`). The class shows in the chain's closed step,
  on the closed incident's handling panel and in the incidents list badge ("נסגר · אזעקת שווא"). The close audit adds `classification`,
  `open_required` and `override_reason`.
- **The station's jump** (owner Q3 recommendation): הגדרות › אבטחה › מצב אירוע חי › "קפיצה לאירוע חדש בעמדה הזאת" - stored in this
  browser only (`localStorage` `sw.incidents.station.autoOpen`), OFF by default. When on, the station tracks every open incident it has
  not seen (`GET /incidents/summary` now carries `open_ids`, newest first; review M1) and moves to the NEWEST unseen one that is still
  open; its camera panel brings up the nearest cameras live - the existing ranking, live budget (`incident.max_live` / `_phone`),
  `video.live` per camera and the video policy; no new stream path. Incidents open when the station loaded (or when the module came on)
  never trigger it. The jump is DEFERRED, never dropped (review M2), while the operator is on an incident page, while focus is in a form
  control (input, select, text area, editable element, a button inside a form), while any sheet / dialog / modal is open (the shared
  modal stack) or an intercom call screen is up; it fires within a second of that ending, unless the incident closed meanwhile. One jump
  goes to the newest; the older unseen ones stay in the pill and the list.

## 2. Templates (settings)

`incident-procedures-editor` under הגדרות › אבטחה › מצב אירוע חי: one row per procedure (name, steps, required count, state: default /
edited / chosen by hand / off). The editor sheet: name, a note for the operator, active, up to 8 ordered steps (text, required, call step
with "who to call" + phone; one of the emergency contacts with a phone may be copied in - a copy, `contact.ref = emergency:<id>`; the
incident page never reads the emergency list, so its manager-only rule is unchanged). A built-in's first edit stores an override row;
"חזרה לברירת המחדל" marks it `is_default` (the row stays, so the revision only grows: an editor holding the pre-reset revision gets 409,
review L3). Which emergency contact a step was copied from (`contact.ref`) is returned to editors only (review L8). Up to 30 custom procedures (manual choice only). Every write carries the revision (409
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
- `GET /incidents/{id}/assignees`, `POST /incidents/{id}/assign` `{user_id | null}`, `POST /incidents/{id}/procedure` `{procedure_id, reason?}`,
  `POST /incidents/{id}/procedure/steps/{step_id}` `{done}` - each answers `IncidentHandling` (`procedure`, `assignee`, `incident_type`,
  `type_label`, `changed`).
- Changed: `POST /incidents` takes `incident_type`; `POST /incidents/{id}/close` takes `classification` and `override_reason`; the incident
  (list and detail) carries `incident_type`, `type_label`, `assignee`, `classification`, `override_reason`; the detail also
  `procedures_on` and `procedure`; the chain has the six handling kinds (`type_raised` added; `procedure_set` may carry `reason`); the
  detail's `assignee` carries `available` (null on list rows, not checked there); `GET /incidents/summary` carries `open_ids`; the list's
  `settings` include `incident.procedures.enabled`; the list reads the reader's language once per request (review L7).
- The incidents router's pinned route set (`test_no_route_operates_anything_physical`) is unchanged: the new routes live in their own
  module, whose own test pins its route set and forbids every device word (and `emergency_contacts`).
- `contracts/API_INVENTORY.md` regenerated (2002 -> 2010 routes). 18 new Hebrew refusal texts with English in `error_text_en.json` (the
  swap's "write why" and "the phone number must contain digits" added by the review fixes).

## 5. Migration 0239

`0239_incident_procedures.sql`: tables `incident_procedures` (template overrides and custom procedures; `is_default` keeps a reset row so
the revision only grows), `incident_checklist` (the copied steps of one incident, FK cascade), `incident_log` (handling rows of the chain,
FK cascade; `reason`, `meta_json` and `after_step` - the newest `incident_steps` row when written, so the chain keeps the order of a tick and
a close inside one second, review L1); `incidents` gains `incident_type`, `procedure_id`, `procedure_name`, `procedure_note`,
`assignee_user_id`, `assignee_name`, `assigned_at`, `classification` (CHECK of the four classes), `override_reason`. Every CREATE is `IF NOT
EXISTS`.

Number (review H2, the lead's plan of 13.12 for the 2.65 / 2.66 rows): 0237 RECORDING-CERT-2650, 0238 SELF-HEAL-2660, **0239 this row**
(after the 2.64 train's 0234 recording proof, 0235 equipment register, 0236 shift handovers). It was 0238 on this branch before the review,
which clashed with `0238_self_heal.sql`. `0239` is in `db.GUARDED_MIGRATIONS` (tested against the file's real number): a database that
recorded 239 for another numbering gets the tables, then the columns, then the indexes at start-up (the guard used to run the indexes with
the tables, before the columns they name; fixed), and a recorded guarded migration whose objects are still missing after that repair raises
`db.SchemaIncomplete` and stops the start with their names (`startup_steps.ensure_migration_objects` re-raises only that error) instead of a
500 on every later read. Merge note: `SELF-HEAL-2660` may add `"0238"` to the same tuple - both entries stay. A database that ran this
branch's unmerged pilot 0238 is not supported (the pilot was never installed anywhere). On this branch alone the sequence has a gap
(0234-0238 live on other branches): `tests/test_migrations_263_upgrade.py::test_the_release_numbers_are_contiguous_and_final` and
release_check's contiguity are expected to fail here and pass on the integrated train. The retention prune (`incidents.retention_days`)
removes the checklist and the log with the incident (cascade, tested).

## 6. Results (workstation)

All on the workstation (Windows, the main checkout's virtualenv for pytest, Node 24), fakes only; no runner, no device.

**Review round (13.12), after the fixes of section 8:**

- Backend (`SW_WIRE_STRICT=1`), 27 files in three sequential runs: 305 passed, 1 failed - the expected branch-only gap
  (`test_migrations_263_upgrade.py::test_the_release_numbers_are_contiguous_and_final`, section 5). Files: the 20 of the first round plus
  `test_db_conn_pool`, `test_area_phone_cams_first_2600`, `test_backup_drill`, `test_secfix_daily_backup_2520`, `test_secfix_restore_fk_2520`,
  `test_secfix_restore_settings_2520`, `test_secfix_restore_validate_2520` (every caller of the migration guard). `test_alarm_procedure_2660`
  alone: 25 passed (11 new review tests). Two same-second ties the new tests exposed were fixed on the way (the merge target and the
  incidents list order now break a tie by insertion order).
- The reviewer's proof file (`test_proof_alarmproc.py`) run once against the fixed branch: 4 passed, 1 failed by design - the swap without
  a reason it proved now answers 409. Its printouts: the cross-floor refusals audited, the deactivated handler `available: false`, the
  chain order `opened, notified, step_done, closed` inside one second, the merged fire raising the type to fire. Every case is a real test
  in `test_alarm_procedure_2660.py`.
- Backend static: `wire_ratchet.py` 897 = baseline; `request_strict_ratchet.py` exit 0; `error_contract_inventory.py --check` 0 legacy 422
  sites; `i18n_backend_errors.py --check` 0 texts without English; `api_inventory.py` 2010 routes, no change; `project_status.py --write`
  PASS.
- Frontend: `tsc -p tsconfig.json` 0 errors, `tsc -p tsconfig.tests.json` 0 errors; eslint on every changed file 0 problems; `vite build`
  OK; `design_ratchet.py` no count above baseline (px-literal 25487 <= 25509, scroll-container 13 = 13); the impeccable detector on the
  changed UI files `[]`. Unit: `unit-alarm-procedure-2660`, `unit-i18n-en-ratchet-2490`, `unit-icon-registries`, `unit-incidents-nav` 37
  passed. Browser, on the built UI with a private preview port: `layout-alarm-procedure-worst-2660` 8 passed (pages: 1366x768 `1-5 | 6-8`,
  1440x900 all 8 on one page, 1024x768 `1-5 | 6-8`, 390x844 `1-3 | 4-6 | 7-8`, the same in Hebrew and English; the checklist settles - no
  measure triggers another); `layout-incidents` 16 passed; `evidence-alarm-procedure-2660` desktop + mobile 24 passed (a first run under
  heavy PC load hit the 60 s test limit in the long "ready" test and expected a pager on the 1440x900 desktop, where all 8 compact rows
  fit; the test now accepts either, and the re-run passed); `evidence-incidents` 4 passed.
- New screenshots: `paged` / `paged-last` / `step-sheet` (the worst case: desktop shows all 8, the phone pages them), `note-open`,
  `change-reason`, `change-paged`, `assignee-gone`; every earlier one regenerated.

**First round (before the review):**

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
- Stage 2 (statistics: false alarms per detector, time to respond; priority queue) is a later version.

## 8. Review of 13.12 (Fable: 2 HIGH, 7 MEDIUM, 14 LOW) and what was done

| Finding | Done |
| --- | --- |
| H1 checklist clipped above ~5 steps | Compact rows (text 2 lines, full text in the step sheet on a tap; one "who · when" line); the list is measured into pages ("צעדים 1-5 מתוך 8", previous / next, required steps on other pages named; at least one row a page, so every step is reachable); footer and close button kept. New `tests/layout-alarm-procedure-worst-2660.spec.ts`: 8 steps near 120 characters, long contact names, a 300-character note, Hebrew and English, at 1366x768 / 1440x900 / 1024x768 / 390x844, measured on the panel itself, every page walked. Shared fake server `tests/alarm-procedure-mocks.ts` (evidence + layout). |
| H2 migration clash with SELF-HEAL-2660 | Renumbered 0239 (lead's plan); `"0239"` in `GUARDED_MIGRATIONS` with a test against the file's real number; the guard makes indexes after columns; `SchemaIncomplete` stops the start loudly (tests: repair of a database whose 239 belonged to another row, and the loud failure). |
| M1 jump tracks `latest_id` only | `open_ids` in the summary; the station keeps the unseen open ids and jumps to the newest still open; a held-back jump stays pending (pure functions `noteSummary` / `decideJump`, unit-tested). |
| M2 jump ignores sheets / dialogs / non-text focus | Deferred while focus is in any form control, any modal layer is open (`modal-stack.layerCount`, `dialog[open]`, `[aria-modal]`), or the intercom's call banner is up; retried every second. |
| M3 swap sidesteps the close rules | Reason required while required steps are open (server 409 + sheet field); audit and chain keep the open required ids / count and the reason; the close audit lists `procedure_changes`. |
| M4 automatic type misses intrusion triggers | Line / field refined to person / vehicle and tamper = intrusion; `system` = general; table test over every `events_ingest` kind. |
| M5 merged trigger drops the type | Severity order; a more severe merged trigger raises the type and appends missing required steps; chain `type_raised` + audit `incident.type.raise`; a hand-chosen fire / panic next to a more severe other type opens its own incident. |
| M6 note never shown | Above the steps, 2 lines with "עוד" / "פחות". |
| M7 change sheet lists up to 37 | 8 per page with a search (above 8), built-ins first. |
| L1 order inside one second | `incident_log.after_step`; chain sorted by (time, step id, handling row id); tested with a frozen clock. |
| L2 deactivated handler | `assignee.available` on the detail and the handling answers; "לא זמין" on the page. |
| L3 revision ABA after reset | Reset keeps the row (`is_default`), revision grows; tested (stale editor gets 409). |
| L4 `tel:` details | `#` -> `%23`, no chip without a digit; the server refuses a phone without a digit (422 on the field). |
| L5 contact name hidden | Name beside the number in the call chip. |
| L6 "me" cut off at 200 | Sorted before the cut. |
| L7 language per list row | Read once per list request. |
| L8 contact source to non-editors | `contact.ref` only for editors; the editor says the contact is copied. |
| L11 Hebrew singular | `itn()` picks the `...One` text: "נותר צעד חובה אחד", "צעד חובה אחד לא סומן", "צעד אחד". |

Left, as the lead allowed (cheap ones only):

- L9 no hint input in the editor (the API keeps `hint`; the step sheet shows it in full, and the row's one sub-line clamps it).
- L10 choosing the incident's own procedure again answers "unchanged" (it cannot pick up an edited version without switching away).
- L12 the off-state deltas listed by the review (type stored and in the open audit while off; detail keys) - harmless, recorded.
- L13 no notice to the person an incident is handed to (no notification, nothing in their pill) - stage-1 design; the hand-over is in
  the chain and the audit.
- L14 the station's memory survives a sign-out / sign-in in the same tab, and two tabs of one browser both jump.
- M2 trade-off: a station left with focus in a form control or with a sheet open keeps the jump pending (the pill and the red dot still
  show the incident) - by the lead's rule, never thrown away.
