# I18N-FOLLOWUP-2632 - the bell's own words, the work-mobile notices and the correlation texts in the reader's language

Branch `pilot/I18N-FOLLOWUP-2632`, cut from `origin/pilot/I18N-SYSNOTES-2631` at `75fa5d07c`. Target: the train that takes
`I18N-SYSNOTES-2631`.

Follow-up of `I18N-SYSNOTES-2631` (docs/changes/I18N-SYSNOTES-2631.md, section 2 "left Hebrew-only" and the "not counted" paragraph).
The mechanism is unchanged: a note is a `Msg` of the `note` catalogue (`smplwise/sysnote.py`, `smplwise/sysnote_text.py`) whose value is
the old Hebrew; where it is stored (a notification's params), its key and params are stored beside the Hebrew; the edge that answers
one reader renders it in that reader's interface language (`ui.lang`). A Hebrew reader, and every notification stored so far, keeps
exactly the old bytes; a row written before this version is explained by the catalogue's anchored, family-limited match.

No migration (notification params are JSON already; the correlation and route answers are not stored).

## 1. What changed

Commits: `d3226c69b` (code and tests), `07efa1bae` (the centre's `place_name` fix, section 3), and the docs commit (ratchet, this
note, the management rows).

The catalogue now has 240 notes (186 before): `bell` 36, `mobile` 4, `correlation` 13, `case` 1 (`case.relation.via_connector`).
No existing note was changed.

### 1.1 The bell's own words (`bell` family) - the 7 notification params of 2631

`services/notify_sources.py` (and the run announcer `services/automation_runs._announce`) pass notes instead of Hebrew literals:
- scene: `bell.scene` ("סצנה · {name}", the scene's name is data), `bell.scene_not_confirmed`, `bell.scene_failed`;
- schedule: `bell.schedule` (fallback name), `bell.run_not_confirmed`, `bell.run_skipped`;
- automation: `bell.automation` (fallback name, in both producers and in the announcer), `bell.step_not_completed`
  ('הצעד "{step}" לא הושלם', the step's sentence is data), `bell.run_error`;
- bulk action result: the action's label is `bell.bulk.<kind>` (the 17 kinds of `device_bulk.KIND_LABELS`, same Hebrew; a label that
  differs from the kind's word, or a new kind, stays data as written), `bell.action` (fallback), `bell.not_confirmed_of`
  ("{bad} מתוך {total} לא אושרו"); the scope's name stays data (`cat(label, " · " + scope)`);
- code lockout: `bell.alarm_code` / `bell.alarm`; new sign-in: `bell.unknown_device`; door ring: `bell.station` (an unnamed station);
- second factor: `CHANNEL_NAMES_HE` (`bell.channel.remote` / `.local`) and `FACTOR_NAMES_HE` (`bell.factor.totp` / `.passkey`) are
  notes now (the dict names are kept; their values compare equal to the old Hebrew).

`services/notify_policy.NOTE_PARAMS` lists the `bell` family for those params (`bulk.partial`, `schedule.not_confirmed`,
`automation.failed`, `automation.notify`, `security.lockout`, `security.new_signin`, `door.ring`,
`security.second_factor_reset_by_admin`, `security.second_factor_added`), so a row written before is matched too.

A row's `place` (the label beside its title) was always stored Hebrew. New: `notify_policy.place_in(source, params, place, lang)` renders
it in the reader's language only when it IS the signal's own `place` param and that param is a system note (keyed, or matched in the
source's families); any other place (a room, a device, a name a person gave) is as stored. `notify_delivery_lang.note_in` carries it, the
centre's answer replaces `place_name` with it when it reads differently (`notify._in_reader_language`), the e-mail digest line uses it;
Web Push and the phone app read `note_in`'s result already.

### 1.2 The work-mobile notices (`mobile` family) - through the tickets module's display-name layer

- `services/tickets/access.note(conn, name, **params)`: the catalogue note rendered through `naming.render_for(conn, text, lang)` in
  each language. When neither language's text holds a name token (the four notes today) it returns the catalogue `Msg` itself, so the
  key is stored and old rows match; with tokens it returns a `Lit` of the per-language texts with the installation's configured names
  (the tokens first, then the values, so a value is never read as a token). `access.text` (Hebrew only) is unchanged.
- `tickets/phone_verify._tell_marked` and `tickets/staff_links.tell_user` pass `access.note(...)` for the `title` / `body` of
  `ticket.staff_mobile` (`mobile.marked_title` / `_body`, `mobile.changed_title` / `_body`).
- The ticket sources have no English template (their title / body ARE the params, `"{title}"` / `"{body}"`). `notify_policy.render`
  now overlays the keyed (or matched) note params for such a source in `lang` (`_passes_through`); a ticket row whose params are not
  notes (every other ticket notice) renders exactly as before. `TEMPLATES_EN` is unchanged (its test still holds: English templates only
  for sources with real templates).

### 1.3 The correlation answer and the route suggestion (`correlation` / `case` families)

`services/correlation.py`, rendered per request by the routes' existing `i18n.localize_for` (`routers/events.py`; the answer object
is never changed - `localize` copies):
- `POLICY` is `note("correlation.policy")`, `ROUTE_POLICY` is `note("correlation.route_policy")`; both compare equal to the old literals.
- Each link's `label` and `note`: sensor (`cat(name, ": ", event_type or note("correlation.event"))`,
  `cat(name, ": ", from or note("correlation.unknown"), " → ", to)`, notes `sensor_lost` / `sensor_restored` / `sensor_measured`), command
  (`correlation.command` with action / status / entity as data, note `command_confirmed` or `command_not_confirmed` + " · " +
  `open_not_proof`), camera (`camera_inferred` / `camera_nvr`). Names, event types, states, command ids and status codes are data.
- `RELATION_LABEL` and `CONNECTOR_KIND_LABEL` are the existing `case.relation.*` / `case.connector.*` notes (plus the new
  `case.relation.via_connector`); the via-connector label is `note("case.relation.via", kind=..., arrow=..., floor=...)`.
  `routers/cases.py` compares them as before (a `Msg` is a `str`); a case's stored texts are unchanged.

## 2. Left Hebrew-only (the ratchet `docs/i18n/SYSNOTES_RATCHET.json`: 15 -> 4)

One line per site:
- `routers/access_control_capture.py:61` (`CAPTURE_NOTE`): one of several fixed Hebrew texts of the WisKey card-capture answer (the
  others are not counted by the AST rule); converting one alone would answer in two languages - left for a WisKey answer-texts pass.
- `routers/access_control_people.py:251` (`SAVE_NOTE`): the same for the WisKey save answer (a sibling note on the same reply path).
- `services/bundle.py:37` (`INTEGRITY_NOTE`): written into the signed / hashed export (manifest, verification report); the exports stay
  Hebrew documents - left for an exports language pass.
- `services/signing.py:30` (`TRUST_NOTE`): the same, in the key-ring answer and the signed export documents.

Also left, not counted (data names, per the row's scope): counter / sensor / holiday / camera names (including the camera fallback
"ערוץ {n}", a name), the bulk answers' own `KIND_LABELS` (only the bell side is converted), the events search's empty-place `reason`
texts (`routers/events.py`, 2 texts, not in this row's list).

## 3. Tests

Run on the PC (Windows, `C:\cloude\smplwisebms\.venv` Python 3.12, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`); the Ubuntu runner was
not used (lead instruction). No device was touched.

New / extended:
- `tests/test_i18n_sysnotes_2630.py` (18 -> 22 test functions):
  `test_the_followup_notes_keep_the_old_hebrew_bytes` (every new note = the old literal / f-string bytes, English without Hebrew;
  `CHANNEL_NAMES_HE` / `FACTOR_NAMES_HE`; `bell.bulk.*` = `device_bulk.KIND_LABELS` key for key; a different label stays data; the
  command note's concatenation; `POLICY`, `ROUTE_POLICY`, `RELATION_LABEL`, `CONNECTOR_KIND_LABEL`, the via label);
  `test_a_tickets_module_note_goes_through_the_display_name_layer` (no token: the `Msg` itself = `access.text` of the old Hebrew; with
  tokens: default and configured module names in Hebrew and English, a value is never a token, the packed form restores);
  `test_bell_words_and_work_mobile_params_for_the_reader` (Hebrew reader = the same row; English reader: lockout title and place,
  bulk label + scope + count, scene, schedule, second-factor channel and factor; rows written before matched; a room as place stays;
  `ticket.staff_mobile` keyed and matched, another ticket row unchanged);
  `test_bell_words_end_to_end_in_the_notification_centre` (the producers `on_bulk_finished`, `code_lockout`, `_tell_marked`,
  `tell_user` write the old Hebrew + keys; `GET /notifications` in Hebrew and in English incl. `place_name`; nothing written back).
  The ratchet test now also locks `services/notify_sources.py`, `services/tickets/phone_verify.py` and `services/tickets/staff_links.py`
  at 0.
- `tests/test_correlation.py`: the links' labels / notes and the policy in Hebrew (the old bytes) and in English for the same answer;
  new `test_every_link_wording_keeps_its_hebrew_and_has_english` (unknown `from`, lost / restored sensor, `event.*` with and without its
  type, a command not confirmed, an NVR camera event).
- `tests/test_route.py`: the route suggestion's relation / connector labels and policy in English; another reader keeps the Hebrew.

Results (real counts, PC):
- `test_i18n_sysnotes_2630` + `test_i18n_errors_en_2520`: 31 passed (final code, `07efa1bae`).
- Notifications (13 files: `test_notify_sources`, `test_notify_core`, `test_notify_email`, `test_notify_factor_changed_en_2520`,
  `test_notify_lang_senders_2520`, `test_notify_recipient_lang_2520`, `test_automations_notify`, `test_notify_channels`,
  `test_notify_schedule_hook`, `test_notify_sensors`, `test_i18n_runtime_errors_2520`, `test_i18n_backend_2490`,
  `test_singletons_registered`): 234 passed (final code). The first run, at `d3226c69b`, found one failure:
  `test_i18n_errors_en_2520::test_the_notification_centre_shows_the_reader_language` (the centre added `place_name: None` for a row
  without a place); fixed in `07efa1bae` (the centre sets `place_name` only when the rendered place differs), then the run above.
- Tickets, cases, second factor, alarm, bulk (15 files: `test_tickets_phone_verify`, `test_tickets_staff_links`,
  `test_tickets_258_review`, `test_tickets_naming`, `test_cases`, `test_mfa_reset_hardening_2510`, `test_mfa_secfix_2500`,
  `test_mfa_passkey_admin_remove_2520`, `test_remote_hardening`, `test_alarm`, `test_media_bulk`, `test_intercom_calls_2382`,
  `test_security_review_220`, `test_core_reliability_2540_app_factor`, `test_scheduler_exclusions`): 805 run, 804 passed, 1 skipped,
  0 failed (at `d3226c69b`; the later fix touches only the centre's English place).
- `test_correlation` + `test_route`: 6 passed.
- Neighbours (11 files: `test_devices`, `test_intercom`, `test_remote_access`, `test_local_identity`, `test_automations_mirror`,
  `test_spatial_search`, `test_events_cache`, `test_rbac_camera_scope`, `test_home_interface`, `test_tickets_rules`,
  `test_security_review_wxd_fixes`): 564 run, 563 passed, 1 failed - `test_rbac_camera_scope.py::test_session_downgrade_refuses_and_closes_the_lease`,
  PRE-EXISTING (the same `TypeError` -> `upstream_unavailable` from the relay's `on_bytes=` as recorded in the 2631 note; fixed in the
  train by `fix/2630-onbytes`); not touched by this row.
- `py -3.12 scripts/i18n_system_notes.py`: 4 sites in 4 modules (constant 4), was 15; `--ratchet` wrote the new baseline.
- `ruff` (repo config) on every changed backend file and test: all checks passed (the unused `datetime` import of `tests/test_route.py`,
  older than this row, was removed); `scripts/gate/lint_backend.py --root . --strict`: 0 findings (ruff 0.17.5).
- `scripts/gen_wire_types.py --check`: exit 0 (no wire shape changed). `scripts/wire_ratchet.py`: 897 unmodelled JSON routes = baseline
  897. `scripts/i18n_backend_errors.py`: exit 0 (without English 0, run-time Hebrew f-strings 0).
- `py -3.12 scripts/project_status.py --write`: PASS (918 tasks, 1032 requirements).

NOT_RUN: the full backend suite, frontend checks (the frontend is not touched by this row: tsc / eslint NOT_RUN, not needed), the
runner gate, the built UI.

## 4. Known limits

- An English reader still sees data in Hebrew inside a notice or a link: scene, schedule, automation, scope, station, sensor, camera
  and floor names, a step's sentence, the operator's words.
- A row written before this version is explained only when its param is exactly a catalogue note's output (anchored match within the
  source's families). A bulk row written before with a scope name ("כיבוי תאורה · קומה 1") keeps its Hebrew name (the new rows store the
  key); a place written before that happens to equal a bell word (a station named exactly "העמדה" or "אזעקה") is shown in English.
- The visibility label of an unnamed door station (`notify_visibility`, the reach of `door.ring`) is still Hebrew.
- The tickets module's other notices (assignment, status, comments) are worded by that module in Hebrew; only the two work-mobile notices
  are notes now.

## 5. Draft CHANGELOG line (for the train that takes this row)

Under "שופר - Improved":

- עוד טקסטים שהמערכת כותבת מוצגים בשפת הממשק של הקורא: המילים של הפעמון עצמו (סצנה, תזמון, אוטומציה, פעולה מרובה, קוד אזעקה,
  מכשיר לא מזוהה, ערוץ ושיטת האימות), שתי ההודעות על הנייד לקישורי עבודה, ובהשוואת האירועים ובהצעת המסלול - התוויות, ההערות
  ומדיניות השימוש. קורא בעברית, וכל התראה שנשמרה עד היום, רואים בדיוק את אותו טקסט. - More texts the system writes show in the reader's
  interface language: the bell's own words (scene, schedule, automation, bulk action, alarm code, unknown device, the channel and the
  sign-in method), the two notices about the mobile number for work links, and in the event correlation and the route suggestion the
  labels, notes and usage policy. A Hebrew reader, and every notification stored so far, see exactly the same text.

Under "שינוי בממשק השרת - API change":

- `GET /notifications`: `place_name` is in the reader's `ui.lang` when the place is a system word (e.g. "Alarm"); any other place as
  stored. `GET /events/{id}/correlation` and `GET /events/{id}/route`: `links[].label`, `links[].note`, `policy`,
  `suggestions[].relation_label`, `via.kind_label` and `connectors[].kind_label` in the reader's `ui.lang`.
