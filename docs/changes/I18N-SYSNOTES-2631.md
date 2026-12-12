# I18N-SYSNOTES-2631 - the remaining system notes in the reader's language

Branch `pilot/I18N-SYSNOTES-2631`, cut from `origin/release/2630-all` at `4f964ee0a`. Target: the next train after 2.63.0.

Follow-up of `I18N-SYSNOTES-2630` (docs/changes/I18N-SYSNOTES-2630.md). The lead decided both of its open questions: do them now, as
separate commits of this row. The mechanism is unchanged: a note is a `Msg` of the `note` catalogue (`smplwise/sysnote.py`,
`smplwise/sysnote_text.py`) whose value is the old Hebrew; where it is stored, its key and params are stored beside the Hebrew; the edge
that answers one request renders it in the reader's interface language (`ui.lang`). A Hebrew reader, and every row or bill stored so far,
keeps exactly the old bytes.

No migration (the bill notes are stored inside the bill's snapshot JSON; the other notes are not stored).

## 1. What changed (one commit per group)

| commit | group | counted sites | + not counted by the AST rule | catalogue notes |
| --- | --- | ---: | --- | ---: |
| `dfc232b6b` | 1. door answer (AKUVOX-UNLOCK-2621 release notes) | 3 | +2 (the signed transport's note = the same `received` text; the devices tile's "sent" note) | 4 |
| `1a2a1d0c8` | 2. bill notes (energy, water, PDF) | 19 | +8 (the opening notes x3, the pruned note, the special-day kind words x2, the PDF HTML engine's same two sentences) | 23 |
| `b00a950e3` | 3. notes built per request (correlation, events, storage) | 9 | +14 (the route suggestion's 7 notes, the facets' 7 "why empty" reasons) | 24 |

The catalogue now has 186 notes (135 before): door 4, bill 23, correlation 12, events 9, storage 3.

### 1.1 The door answer (`door` family)

- `services/intercom_sync.RELEASE_NOTES` (received / accepted / completed) are catalogue notes; `release_note()` returns one.
- `routers/access_control_door.release`: the interim transport's note and the signed transport's note (the same `received` note) are
  rendered with `i18n.localize_for`. `open_from_tile`: the devices tile's "sent" note is rendered the same way.
- No English text says the door opened: each ends with "This is not a confirmation that the door actually opened." (in line with the
  frontend's WisKey text "...not that the door actually opened", `i18n/lang/en/i18n/msg/wiskey.ts`). The screens still word the door answer themselves (`DOOR-RESULT-2630`, `api/door-result.ts`);
  the note is for any client that shows it.

### 1.2 The bill notes (`bill` family)

The bill's snapshot is the sealed bill document (`ELECTRICITY_BILL_SNAPSHOT.md`): stored with `snapshot_sha256`, never changed, and the
answer must carry it byte for byte (tests check `snapshot_sha256 == sha256(answer.snapshot)`). So:

- Producers: `energy_billing.bill_note(code, msg, **extra)` writes `text_he` (the Hebrew, unchanged) and, beside it, `text_i18n` (the
  packed key and params). Shared producers for both bills: `first_reading_note`, `not_reporting_note` (`since` is a nested note:
  `bill.since` / `bill.never`), `manual_reading_note`, `period_split_note`, `pruned_note` (its stored `text_en` of CAL-BILL-2580 stays and
  equals the catalogue English). The water bill (`water_billing.py`) uses them, plus its own m³ carried-in and reset-or-replaced notes.
- The time-of-use notes: special days (two templates, with and without "and N more", so the old rows match anchored), the reporting
  gaps. A special day's own name is data (the calendar's Hebrew name); a day without one is named by its kind, now a catalogue word
  (`bill.day_kind.*` = `energy_calendar.KIND_HE`).
- Additive snapshot key `notes[].text_i18n` (schema stays `/1`), documented in `ELECTRICITY_BILL_SNAPSHOT.md` section 7. The hash of a
  new bill covers it; old bills are untouched.
- Reading: `energy_billing.note_texts(notes, lang)` gives `{code, text_he, text, meter_id?, at?}` per note. `text` is the note in `lang`
  when `text_i18n` renders exactly the stored `text_he` (a guard against an edited document); a bill computed before (no `text_i18n`) is
  matched against the `bill` templates (`sysnote.shown`, family-limited and anchored); anything else is the stored text.
- Answers: `bill_dict(conn, row, lang)` (energy and water) adds `notes` OUTSIDE the snapshot; every bill route passes
  `i18n.lang_of(conn, principal)` (13 return points in each router). `GET /energy/accounts/{id}/status` gives its notes `text` the same way.
  Wire: `EnergyNote` gains optional `text`, `meter_id`, `at` (declared, so strict mode accepts the status notes that carry them);
  `EnergyBill.notes` and `WaterBill.notes` are new; the generated `wire-consumption.ts` was rewritten by `scripts/gen_wire_types.py`.
- Frontend (minimal): the electricity bill page's warnings and the account page's notes show `text ?? text_he`; the water bill page's
  notes (its paper's labels follow the interface language already) show `text ?? text_he`. The electricity bill paper
  (`elec-bill-paper.ts`, a Hebrew document like the PDF, no interface strings) keeps `text_he`.
- PDF (`bill_pdf_engine.py` plain layout, and the same two sentences in `bill_pdf_html.py`): the two fixed sentences are catalogue notes
  (`bill.pdf_readings`, `bill.pdf_previous`); the PDF is a Hebrew document (Hebrew font, right-to-left shaping, every title and label
  Hebrew) and prints their Hebrew, byte for byte. Their English waits for a bill language of its own (2630 question 1a, per tenant).
  The PDF render subprocess now imports `smplwise.sysnote` (pure Python, no I/O).

### 1.3 Notes computed per request (`correlation`, `events`, `storage` families)

- `services/correlation.correlate` (GET `/events/{id}/correlation`): delayed clock, unplaced, missing state (with "no state" as a word),
  entities hidden. `suggest_route` (GET `/events/{id}/route`): its 7 notes (not counted: they are `out["notes"].append`).
- `routers/events.py` (GET `/events/facets`): the two notes and `TYPE_REASON` (now the tuple of types with a reason; `_type_reason`
  returns `events.reason.<type>` or `events.reason.other`). The facets answer is cached for every user: the cache keeps the notes (their
  value is the Hebrew) and the route renders a copy.
- `services/storage.LIMITS["notes"]` (GET `/storage`): the three read-only notes; the cached report is rendered as a copy.
- `routers/cases.py` uses `suggest_route` for a route case but never its notes; nothing of this group is stored.

## 2. Left Hebrew-only (the ratchet `docs/i18n/SYSNOTES_RATCHET.json`: 46 -> 15)

One line per site:
- `routers/access_control_capture.py:61` (1): a fixed instruction constant of the card-capture answer (an interface response text, not
  a note written beside a record); left for a response-texts pass.
- `routers/access_control_people.py:251` (1): a fixed explanation constant of the WisKey save answer; the same response-texts pass.
- `services/bundle.py:37` (1), `services/signing.py:30` (1): `INTEGRITY_NOTE` / `TRUST_NOTE`, the statements of what an export's hash
  and signature prove and do not prove (in the evidence bundle's verification report and the key-ring answer); reviewed wording of the
  exports, which stay Hebrew documents - left for an exports language pass, not reworded here.
- `services/notify_sources.py` (7): the `name` / `detail` params of bell notifications ("סצנה · {name}", "תזמון", "אוטומציה" x2,
  "קוד אזעקה", "אזעקה", "{n} מתוך {m} לא אושרו"); they are values inside the bell's own templates, so their English belongs to the
  notification params pass, not the note catalogue.
- `services/tickets/phone_verify.py` (2), `services/tickets/staff_links.py` (2): the title / body of two bell notices about a work
  mobile, rendered through the tickets module's display-name templates (`tickets/access.text` -> `naming.render_for(..., "he")`);
  their English needs that naming layer in English first.

Not counted and not converted (for completeness; a follow-up row): inside the same correlation answer, each link's `label` and `note`
(sensor / command / camera wording) and the `policy` / `ROUTE_POLICY` texts (dict values, which the AST rule does not count); the
empty-place `reason` of the events search (`routers/events.py`, 2 texts); the exports and the other items listed in the 2630 note.

## 3. Tests

Run on the PC (Windows, `C:\cloude\smplwisebms\.venv` Python 3.12, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`); the Ubuntu runner was
not used (lead instruction).

New / extended:
- `tests/test_i18n_sysnotes_2630.py` (13 -> 18 test functions): the door notes (old bytes, English, nothing says "opened"); the bill notes' old
  f-string bytes for every producer (energy, water, time of use, PDF, the pruned note's stored English); bill notes for the reader (keyed,
  old row matched, tampered key guarded, typed text as stored, "never", internal keys never leave); the answer notes' old bytes (storage,
  every facets reason, correlation, route); the facets and storage routes in Hebrew and English (the cache unchanged), the correlation and
  route notes rendered.
- `tests/test_akuvox_unlock_2621.py`: the release route in English for the completed / accepted / received levels (3 cases).
- `tests/test_energy_billing_api.py`: a sealed bill's note keeps `text_he` and the snapshot hash, carries `text_i18n`; `notes[].text` in
  Hebrew and English; the account status's carried-in note in English; an old bill (no `text_i18n`) matched, a foreign text as stored.
- `tests/test_correlation.py`: the correlation route in English for one reader while another keeps the Hebrew.

- The ratchet test now also locks the modules this row emptied (`intercom_sync`, `energy_billing`, `water_billing`, `bill_pdf_engine`,
  `correlation`, `storage`, `routers/events`) at 0.

Results (real counts, PC):
- Commit 1 (door): `test_i18n_sysnotes_2630` + `test_akuvox_unlock_2621`: 100 passed.
- Bills and the extended notes test (final code; 15 files: `test_i18n_sysnotes_2630`, `test_energy_billing_api`, `test_bill_pdf`,
  `test_water_billing_s3`, `test_cal_bill_2580_billing`, `test_energy_bill_opening_reading`, `test_energy_manual_readings`,
  `test_energy_tou_billing`, `test_bill_ledger_cross_kind`, `test_bill_ledger_lifecycle_b`, `test_energy_billing_engine`,
  `test_energy_elecbill77`, `test_cal_bill_fix6_2580`, `test_energy_bill_pdf_pipeline`, `test_util_a_electricity_2570`): 323 run, 285
  passed, 38 skipped, 0 failed. The skips are the PDF render tests (WeasyPrint / poppler are not installed on the PC; one POSIX-only):
  NOT_RUN here, the runner gate runs them. `test_bill_pdf.py::test_logo_refusals` was deselected: on Windows its parametrize id (about
  1 MB) is longer than an environment variable may be, and pytest's own teardown (`PYTEST_CURRENT_TEST`) errors (2 ERROR in the first
  run, nothing else failed); the file is not changed by this row.
- Answers, doors and i18n (24 files: `test_correlation`, `test_route`, `test_storage`, `test_spatial_search`, `test_events_cache`,
  `test_nvr_less`, `test_multi_nvr`, `test_rbac_camera_scope`, `test_soak_dbgrowth_2412`, `test_bundle_import`, `test_kiosk_role`,
  `test_read_mode`, `test_akuvox_unlock_2621`, `test_door_result_2630`, `test_wiskey_door_gate`, `test_wiskey_door_path`,
  `test_wiskey_door_overrides`, `test_wiskey_d6_d8`, `test_devices`, `test_intercom`, `test_singletons_registered`,
  `test_i18n_backend_2490`, `test_i18n_errors_en_2520`, `test_i18n_runtime_errors_2520`): 698 run, 697 passed, 1 failed -
  `test_rbac_camera_scope.py::test_session_downgrade_refuses_and_closes_the_lease`, PRE-EXISTING: it fails identically at the base
  `4f964ee0a` (checked in a temporary detached worktree): the live relay passes `on_bytes=` (COLOR-FOLLOWUP-2621 colour probe) and the
  test's `fake_relay` does not accept it (`TypeError` -> `upstream_unavailable`). Not touched by this row; for the train owner.
- After the ratchet was lowered: the two ratchet tests, 2 passed.
- `py -3.12 scripts/i18n_system_notes.py`: 15 sites in 7 modules (constant 4, params 11), was 46.
- `ruff` (repo config) on every changed backend file and test: all checks passed; `scripts/gate/lint_backend.py --root . --strict`:
  0 findings (ruff 0.17.5).
- `scripts/gen_wire_types.py --check`: exit 0 (after regenerating `wire-consumption.ts`). `scripts/wire_ratchet.py`: 897 unmodelled JSON
  routes = baseline 897. `scripts/i18n_backend_errors.py`: exit 0 (without English 0, run-time Hebrew f-strings 0).
- Frontend: `npx tsc --noEmit -p tsconfig.json` exit 0; `npx eslint` on the four changed screen / API files exit 0.
- `py -3.12 scripts/project_status.py --write`: PASS (917 tasks, 1031 requirements).

NOT_RUN: the full backend suite, the PDF render tests (above), frontend unit / e2e / pixel tests, `tsconfig.tests.json`, the runner gate,
the built UI (`smplwise_vms/www`) - the train rebuilds and gates it.

## 4. Known limits

- An English reader still sees data in Hebrew inside a note: meter, sensor and camera names, a holiday's own name, the operator's words.
- The bill paper (electricity) and the PDF stay Hebrew documents; a per-tenant bill language is a separate row (2630 question 1a).
- A bill computed before this version is explained only when its stored text is exactly a `bill` template's output; with a meter name
  that itself contains the template's words, the split between the params can differ (the Hebrew is always the stored text).
- Integration: the frontend change is limited to three lines on the bill / account / water bill pages, the two hand-written types, and
  the regenerated `wire-consumption.ts`; `smplwise_vms/www` (the built UI) is rebuilt by the train as usual.

## 5. Draft CHANGELOG line (for the train that takes this row)

Under "שופר - Improved":

- עוד הערות שהמערכת כותבת מוצגות בשפת הממשק של הקורא: ההערות בחשבונות החשמל והמים (בדף החשבון, בדף החשבון השוטף ובדף חשבון המים; דף החשבון המודפס וה־PDF נשארים בעברית), וההערות שמחושבות בכל בקשה (השוואת
  אירועים, הצעת מסלול, שדות החיפוש של האירועים, מגבלות האחסון). קורא בעברית, וכל חשבון שנשמר עד היום, רואים בדיוק את אותו טקסט. - More
  notes the system writes show in the reader's interface language: the notes of electricity and water bills (on the bill page, the account page and the water bill page; the printed bill and the PDF stay
  Hebrew), and the notes computed per request (event correlation, the route suggestion, the event search fields, the storage limits). A
  Hebrew reader, and every bill stored so far, see exactly the same text.

Under "שינוי בממשק השרת - API change":

- Bill answers (`/energy/bills/...`, `/water/bills/...`) carry `notes` (`{code, text_he, text, meter_id?, at?}`, `text` in the reader's
  `ui.lang`) outside the sealed `snapshot`; `GET /energy/accounts/{id}/status` notes carry `text`. New bill snapshots carry
  `notes[].text_i18n` (additive, schema `/1`). The door release / tile `note` (not shown by the screens, which word the door answer themselves), the correlation and route notes, the facets notes and reasons
  and the storage limits' notes render in the reader's `ui.lang`.
