# I18N-SYSNOTES-2630 - system notes in the reader's language

Branch `pilot/I18N-SYSNOTES-2630`, cut from `origin/release/2620-all` at `006b32f5b`. Target 2.63.0.

Scope: the system notes, meaning the texts the server writes itself beside a stored record and later shows to people. Examples are the
NVR change history's note, the automatic notes on a ticket, a route case's item notes, a restored plan version's note, the structure's
uncertainty notes, and the health and recorder texts inside a bell notification. Until now they reached the UI as Hebrew literals with
no English. They now follow the viewer's interface language (`ui.lang`, the same preference as I18N-BACKEND-2490). A Hebrew reader,
and every row stored so far, keeps exactly the old bytes.

## 1. Inventory (backend `smplwise_vms/backend/smplwise/`)

Method: `scripts/i18n_system_notes.py` (new; AST, nothing imported). It counts every Hebrew literal or f-string that reaches a note sink
directly, by kind:
- `call`: an argument of a call that stores a note (the NVR change log's `apply_change` / `_record` / `_rec` / `_insert_pending` /
  `_command_failed`; the tickets' `create_by_rule`, `insert_event(body=)`; the case items' `insert_event_item` / `insert_clip_item`; a
  plan's `insert_restored`), or any call's `note=` / `notes=` / `source_note=` / `absorb_note=`.
- `params`: a value of a `params={...}` dict (a notification's template params), or the `detail=` of a notification condition.
- `constant`: a module constant `*_NOTE(S)` holding Hebrew.
- `list`: an item of a `notes` list.

I ran the same script on the base tree and on this branch. I then read each site, and also the producers that reach a sink only
through a variable or a table (those are marked "+").

| | sites | call | constant | list | params |
| --- | ---: | ---: | ---: | ---: | ---: |
| base `006b32f5b` | 91 | 29 | 10 | 31 | 21 |
| this branch | 43 | 0 | 4 | 28 | 11 |

### 1a. Converted (48 counted sites, plus the table and variable producers; 135 catalogue notes)

| area | producers (file) | counted | + not counted by the AST rule | stored as |
| --- | --- | ---: | --- | --- |
| NVR change log | `services/nvr_system.py` (13), `routers/nvr_write.py` (6, plus the smart line / field notes), `services/nvr_write.py` (2 undo), `nvr_settings.py` (1), `nvr_privacy.py` (1, plus the state words), `camera_reboot.py` (1), `nvr_batch.py` (undo items) | 24 | +4 | `nvr_changes.note` (Hebrew) + `note_i18n` |
| ticket notes | `services/tickets/rule_engine.py` (5 templates: source, absorb, clear, closed, not closed), `tickets/intake.py` (1), `maintenance/reminders.py` (2), `scenarios.py` (2) | 10 | - | `ticket_events.body` (Hebrew) + `data_json.note_i18n` |
| case items | `routers/cases.py`: the route's starting event (1) and each camera's hypothesis note (+1), with the relation words (+4 relations, +5 connector kinds) | 1 | +10 | `case_items.note` + `note_i18n` |
| plan versions | `routers/plans.py`: a restored version's note | 0 | +1 | `plan_versions.notes` + `notes_i18n` |
| geometry | `services/plan_geometry.py` (2, plus the dropped-items note x2), `services/geometry_store.py` (1) | 3 | +2 | inside the geometry document (see 1c) |
| bell: health | `services/notify_sources.py`: `HEALTH_ITEMS` (+7), backup (+2), "the recorder" (1), storage (1, plus the table x2); `video_services.notice_suffix` (+1, plus 3 words); `notify_email.py` (1) | 3 | +15 | notification `params` (Hebrew) + `params._i18n.keys` |
| bell: recorder | `services/recorder_health.evaluate`: error / disk / latency / fill / recording / clock / certificate details (5 counted, plus the texts of `ERROR_TEXT` x7 and its fallback, `NOTIFY_DETAIL`, `DISK_TEXT` x8; the tables stay for the health screen) | 5 | +17 | the same |
| bell: sensor, off-box | `notify_sensors.py` "low" (1); `offbox_runtime.REASON_HE` (+22) and its fallback (1) | 2 | +22 | the same |

The catalogue has 135 notes: nvr 41, ticket 5, plan 1, geometry 5, case 11, health 19, recorder 29, sensor 1, offbox 23. The ticket
rules' 5 note templates keep their Hebrew constants and get their English beside them (`rule_engine.ENGINE_NOTES`; see 2).

### 1b. Left Hebrew (43 counted sites, the ratchet baseline `docs/i18n/SYSNOTES_RATCHET.json`)

- RELEASE-2630-ALL (11.12): the train raised the ratchet to 46 (`--ratchet --allow-raise`): `services/intercom_sync.py` 3 - the
  release route's `RELEASE_NOTES` (received / accepted / completed) of `AKUVOX-UNLOCK-2621`, which this row was cut before. They are
  answer texts computed per request and not stored (the same class as `correlation.py` / `events.py` / `storage.py` below); the
  screens word the door answer themselves (`DOOR-RESULT-2630`, `api/door-result.ts`). Converting them is a later row.
- Billing notes: `energy_billing.py` 10, `water_billing.py` 7, `bill_pdf_engine.py` 2. These are notes printed on a tenant's bill (PDF
  and stored bill document). They are a billing-document wording question, not an interface one (open question 1).
- Notes computed per request and not stored: `correlation.py` 4, `routers/events.py` 2, `storage.py` 3. These are answer texts, like
  the refusal texts, and fit a response-text row better than this one.
- Fixed explanation constants: `bundle.py` 1, `signing.py` 1, `routers/access_control_capture.py` 1, `routers/access_control_people.py` 1.
- Notification params that are not health texts: `notify_sources.py` 7 (scene, schedule, automation, the "N of M not acknowledged"
  count, alarm code), `tickets/phone_verify.py` 2, `tickets/staff_links.py` 2 (WhatsApp / SMS message params, whose text belongs to
  approved templates outside this team).

Not counted by the script and not converted (listed for completeness):
- the temperature escalation and resolve texts;
- `nvr_encoding_batch` in-memory notes;
- the export notes (`services/exports.py`);
- the dry-run reasons of `rules.py`;
- the route case's tag "מסלול מוצע" (stays Hebrew, as I18N-EN-2490 decided);
- the default ticket title "תרחיש: ..." (a title, not a note).

### 1c. Geometry notes: catalogued, still stored and served as Hebrew

The structure's uncertainty notes are written into the geometry document (`uncertainty.notes`). They now come from the catalogue (so
they are not counted and have English), but they are not rendered per reader, for two reasons:
- The editor round-trips the whole document (GET draft, then PUT). An English rendering would be written back into the draft.
- The ETag of the published document is its stored hash.

No screen shows these notes today: `frontend/src/map/geometry.ts` only declares the field. When a screen does, it should render them
through `sysnote.match(note, ("geometry",))` beside the document, not inside it.

## 2. What changed

- `smplwise/sysnote.py` (new): the mechanism.
  - `note(name, /, **params)` returns a `Msg` of the `note` namespace. Its value is the old Hebrew. `name` is positional-only, because
    notes have `{name}` slots.
  - `pack` / `unpack` / `dumps` give the language-neutral form: `{"k": key, "p": {...}}`, or `{"c": [...]}` for a sentence made of
    parts.
  - `restore(text, packed, families)` returns a `Msg` only when the packed form renders exactly the stored text. A row with no stored
    form is matched against the catalogue's Hebrew templates of the named families only. That match is anchored, a whole stored text
    needs at least 4 fixed letters, and a nested note must come from the same family. Anything else is shown as stored.
  - `param_values` is the notification side.
- `smplwise/sysnote_text.py` (new): the 135 he/en pairs. Each Hebrew is the literal the code wrote before. The English uses the words
  of the frontend's English catalogue.
- Migration `0233_system_note_keys.sql` (written as a provisional `0232` on the row; renumbered to 0233 by RELEASE-2630-ALL because
  WALL-ROOMS-2630's `0232_camera_rooms.sql` was merged first): adds `nvr_changes.note_i18n`, `plan_versions.notes_i18n`,
  `case_items.note_i18n` (nullable TEXT). Rollback: older code never reads the columns.
- NVR change log: `_record`, `_rec`, `_insert_pending` and `_new_batch` write the Hebrew as before, plus the key.
  `list_changes` / `change_detail` restore the note and drop `note_i18n` from the answer. `GET /nvr/changes` and
  `GET /nvr/changes/{id}` render it for the reader (`i18n.localize_for`).
- Tickets: `store.insert_event` stores a `Msg` body's key in `data_json.note_i18n`. `create_by_rule` takes the notes as `Msg`, or
  with an explicit form (`source_i18n` / `absorb_i18n`). The key is stored only when the text written is the note itself (not
  truncated or cleaned).
  - The rule engine stores `{"engine": [parts], "values": {...}}`. Its templates hold the module's name tokens (`{ticket}`,
    `{the_ticket}`, `{f:..|m:..}`), so `rule_engine.engine_text` renders them per language with that language's configured name
    (`naming.render_for`). The English is shown only when the Hebrew rendering is still exactly the stored body; a module renamed
    since then means the stored text.
  - `services/tickets/sysnotes.py` (new) `body_in`: the timeline (`timeline.build`) and the ticket detail (`present.ticket_detail`)
    show system notes in the reader's language and drop `note_i18n` from `data`. A note a person wrote is never touched.
- Cases: the route confirmation writes `case.route_origin` and `case.route_hypothesis` with their key. The relation word is a note
  only when it is exactly the Hebrew label; otherwise it is data. The operator's own words after " · " stay as written. The case
  detail, the timeline bookmarks and the item answers render the notes for the reader.
- Plans: the restore writes the note and its key (`plans_store.set_notes_key`). `version_row` restores the note. These answers render
  it for the reader:
  - the version list, `GET /plan-versions/{id}`, publish, render mode, rollback;
  - the floor map's `plan`;
  - the calibration answer.
- Bell: `notify._note_params` stores a `Msg` param as its Hebrew string plus `params._i18n.keys`, in `_create` and `_fold`. An
  English `notify_policy.render` then overlays the note params (`NOTE_PARAMS`: `system.health`, `backup.stale`, `nvr.storage`,
  `notify.channel` name; `recorder.*` detail; `device.battery_low` level; `backup.offbox_failed` detail). Rows written before are
  matched by family.
  - The notification centre, Web Push, the phone app and e-mail all go through `note_in` / `render`, so they all get it.
  - The Hebrew render, the stored title / body and WhatsApp are unchanged.
- Ratchet: `scripts/i18n_system_notes.py` (`--list`, `--ratchet` only lowers) and `docs/i18n/SYSNOTES_RATCHET.json`. A line marked
  `i18n-sysnote: paired` is not counted; only the rule engine's 5 templates use it.
- `tests/singletons_constant_tables.txt`: `smplwise.sysnote._INDEX` (the derived template index, rebuilt only when the catalogue
  grows).

## 3. Tests

New: `smplwise_vms/backend/tests/test_i18n_sysnotes_2630.py`, 13 tests. It covers:
- the catalogue: English, no Hebrew, same slots;
- the old f-string bytes against the new notes, the producers' tables included;
- pack / restore and its guard;
- the fallback, with families and a minimum of fixed letters;
- the migration's columns;
- the NVR change log list and detail in Hebrew and English, including an old row and a hand-written text;
- the ticket timeline and detail in Hebrew and English: an engine note, an old system row, a person's note, the internal key hidden,
  another reader still in Hebrew;
- the engine guard after a module rename;
- the plan / case rows;
- the bell params, including an old row, a fold, and a plain level;
- the ratchet, and its sinks in a synthetic module.

Run on the PC (Windows, `C:\cloude\smplwisebms\.venv`, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`); the Ubuntu runner was not
used (a gate was running):

| run | result |
| --- | --- |
| `tests/test_i18n_sysnotes_2630.py` | 13 passed |
| `scripts/gate/lint_backend.py --root . --strict` (ruff F over `smplwise/`) | 0 findings |
| `ruff check` of every changed / new `.py` (repository config) | all checks passed |
| `scripts/gen_wire_types.py --check` | exit 0 (no wire model changed) |
| `scripts/wire_ratchet.py` | every count equals its baseline (897) |
| `scripts/i18n_backend_errors.py` | without English 0, run-time f-strings 0 |
| `scripts/i18n_system_notes.py` | 43 sites, equal to the new baseline |

Related-test sweep at `4a7608999`, one process, `SW_WIRE_STRICT=1`: **1027 passed, 3 skipped, 0 failed** (1030 tests, 60 files). The
files: the new test; the NVR change log (`nvr_write`, `nvr_write_guard_2438`, `nvr_system`, `nvr_schedule`, `nvr_privacy_mask`,
`nvr_pulse_confirm_2560`, `nvr_forced_undo_record_2540`, `nvr_undo_changed_since_2540`, the four `nvr_stream_batch*`,
`camera_reboot_2407`, `provision_nvr_write_script`); tickets (`tickets_rules`, `tickets_detail`, `tickets_monitor`,
`tickets_image_intake`, `intake_rules_098`, `intake_service_098`, `maintenance_215`, `maintenance_215b`, `xscenario109_295`); plans,
cases and geometry (`plan_versions`, `plan_geometry_api`, `plan_geometry_integration`, `plan_geometry_store`, `cases`, `correlation`,
`route`); the bell and health (`notify_sources`, `notify_sensors`, `notify_email`, `notify_recipients`, `notify_lang_senders_2520`,
`notify_recipient_lang_2520`, `health_report`, `health_warn_2620`, `health_go2rtc_2430`, `recorder_health`, `recorder_health_nn6`,
`video_services_2431`, `backup_offbox`, `offbox_api`, `offbox_gdrive`, `offbox_restore`, `offbox_s3`, `gdrive_api`,
`gdrive_connect_ready`); i18n (`i18n_backend_2490`, `_2490b`, `_2490c`, `i18n_errors_en_2520`, `i18n_runtime_errors_2520`,
`default_names_i18n_2490`, `_2490b`, `_2600`); `singletons_registered`, `db_template`.

NOT_RUN:
- `tests/test_offbox_sftp.py`: `paramiko` is not installed in the PC venv, so collection failed.
- The full backend suite (1,280 files). A first wider sweep of 173 files was stopped at about 6 % (all green to that point), because
  the shared PC would have needed hours.
- The release gate and the runner.
- Frontend: nothing changed there.

## 4. Known limits

- A row written before this branch is explained only when its stored text is exactly a catalogue note. A route case's hypothesis with
  the operator's words after it, an old video-service health text with its "services found" suffix, and a geometry note are shown as
  stored.
- Exports keep Hebrew: the case bundle's report, a ticket's printout, CSV of the change log. They read the stored text.
- Health is covered in the bell only. The health screen's own texts (`recorder_health.error_text` / `DISK_TEXT` in the recorder
  section) are not system notes and are unchanged.
- Integration: `pilot/RECORDER-ALERT-LINK-2630` also edits `services/notify.py` and `services/notify_sources.py`, in different
  functions. Expect a textual merge only.

## 5. Open questions (recommendation first)

1. Bill notes (energy and water, 19 sites): (a) a separate row that words the bill in the tenant's language, chosen per tenant, not
   per viewer - recommended; (b) per viewer like this row; (c) keep Hebrew.
2. Answer-time notes (correlation, events search, storage: 9 sites): (a) fold them into the next response-texts row (`tpl()` /
   `Msg` like the refusals) - recommended; (b) leave them.
