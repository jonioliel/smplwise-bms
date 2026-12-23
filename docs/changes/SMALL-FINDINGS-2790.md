# SMALL-FINDINGS-2790 - four small faults that 2.78 left open

## State and next step
- **State:** built; the runs are in section 7. Branch `pilot/SMALL-FINDINGS-2790`, cut from `pilot/TRAIN-2780` at `4713792a4`.
- **Next step:** merge into the 2.79 train. No migration, no new route, no new permission, no permission moved between roles.
- `pilot/SMALL-FINDINGS-ROW-2790` (the compact state row, finding 5 of `SMALL-FINDINGS-2780.md`) is a branch of its own and shares no file with this one.

All data in the tests is invented. No site, Home Assistant, WisKey, recorder or go2rtc was touched.

| # | What was reported | Checked | Outcome |
|---|---|---|---|
| 1 | Four fields of a person in the save answers are declared as always there, also when they are withheld | true; two more fields are the same | fixed |
| 2 | Seven places say "done" after a read that may have failed | true, all seven | fixed; the list of known places has no `open` row any more |
| 3 | In remote access and in the home system's users, the read after a refusal removes the words of the refusal | true, in four places | fixed |
| 4 | The owner's guide for going back to an earlier version names buttons and pages that do not exist | true; ten places | fixed, and a test compares the names with the screens |

## 1. A person whose fields are withheld

The server withholds some fields of a person: WisKey may keep the phone, the credentials (PIN and cards) or the photo to itself, a caller without the sensitive fields does not get
them, and an installation may set the employee number to the sensitive level. A withheld field is `null`, and `redacted_fields` says which ones. The rule for every answer that
carries a person is now the same:

| Field | `null` when |
|---|---|
| `phone`, `pin_configured`, `cards`, `photo_configured` | WisKey withholds it, or the caller does not have the sensitive fields |
| `employee_no` | the installation keeps it to the sensitive level and the caller does not have it |
| `redacted_fields` | the marker WisKey sent cannot be read (the fields above are then `null` too) |

Models: the person of the editor, of create and update (`wire/access_control_people.py`), of archive, restore and photo (`wire/access_control_writes.py`; "active", the end of a
temporary stay and the cards answer with the same person), and of a collected card (`wire/access_control_capture.py`). The client's own types already read these fields as optional,
so no screen changed; the generated types followed (`scripts/gen_wire_types.py`).

A released add-on sends such an answer as it is and logs it once. With `SW_WIRE_STRICT` (tests, a developer's server) a save that had been made was answered with 500.

## 2. "Done" is said with the state that proves it

The rule and the tool are those of `TRUE-RESULTS-2780.md` (`components/read-back.ts`): after the action was sent, the screen reads; it announces when the read shows the result, and
otherwise says "sent, but not confirmed" with a key that reads again and never sends again. What was on screen stays.

| Place | Announced when | Otherwise |
|---|---|---|
| Recorder form, removed | the connection reads as "no recorder", or - a further recorder - the server no longer knows it | the row; the event `nvr-connection-removed` waits with it |
| Recorder form, saved as a new recorder | the connection was read | the row; the event `nvr-connection-saved` waits with it. What was typed, the password included, is gone at once |
| External access, "read now" | the list or the grant itself was read | "the read failed", with the reason - never "still not known" |
| Plan editor, an item placed | the floor holds it | the row above the plan |
| Plan editor, a version published or restored | the floor shows that version as published. When the editor shows a newer draft it cannot show which version the viewers see: then the read is enough | the row |
| Plan editor, a library item saved | the library holds it | the row; its key asks the server, not the copy kept in the page |
| Plan editor, a library imported | the library was read | the row |

- **The recorder form stays on the screen** when a later read fails ("load again" says why it failed). A further recorder that was removed no longer shows "the details did not load"
  under "the NVR was removed".
- **The plan editor's key saves first:** reading the floor drops pin moves that are not saved, so a pin moved while the row is open is saved before the floor is read.
- `tests/announce-after-read-known.json`: the seven `open` rows are gone. The external access row stays with its reason: the read nobody looks at there is the digest, which only follows.

## 3. A refusal keeps its words

After a refused change the screen reads what is true now, and the reason of the refusal is what the person sees, whether or not that read succeeded: remote access of a user and a
group change (`screens/system-access.ts`), deactivate and delete of a user of the home system (`screens/system-ha-users.ts`).

## 4. The guide for going back to an earlier version (`docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md`)

| The guide said | The screen says |
|---|---|
| הגדרות › גיבוי | הגדרות › תחזוקה ואבחון › גיבוי ושחזור |
| "גבה עכשיו" | "צור גיבוי" |
| הגדרות › מערכת › עדכונים | הגדרות › תחזוקה ואבחון › עדכונים |
| סוג "לפני עדכון" | "אוטומטי · לפני עדכון" |
| שחזור › "החלפה" | "שחזר", "אופן השחזור" › "החלפה", and `RESTORE` typed to confirm |
| מסך הגשר, "ממתין להפעלה מחדש" | הגדרות › מערכת ותשתית › גשר Arx, "עדכון ממתין" |
| הגדרות › מערכת: מספר הגרסה | "גרסה מותקנת" under עדכונים |
| הגדרות › מערכת › בריאות המערכת | הגדרות › תחזוקה ואבחון › בריאות ועבודות |
| "פעיל" | "פעילה" |
| אינטרקום: מצב "מוכן" | הגדרות › בקרת כניסה › בקרת כניסה, "מצב מערכת" |

Two quotes of the top bar's words were replaced by a description, because the bar's sentence names the recorder. The names of the home system's own screens are as they were.
`frontend/tests/unit-rollback-runbook-names-2790.spec.ts` reads the guide: every address in the settings is a group and a row of it, and every name in quotes is written in the file
that draws it.

## 5. Not changed
- `useRender` in the plan editor (the plan's look) says its result after a read of its own and is in neither list.
- No text was added to the translations: every sentence used here exists in Hebrew and English.
- Seen in the code and not proved by a run: when a pin was changed by another editor, the plan editor's save (`saveOnce`) says so and then reads the floor, and that read clears the
  sentence. It is the fault of section 3 in a place this row was not asked about.
- Two other guides, `docs/operations/LEGACY_ACCEPTANCE_CHECKLIST_HE.md` and `docs/operations/MIGRATION_FROM_LEGACY_HE.md`, still say "הגדרות › גיבוי". They were not part of this row.

## 6. Files and merge notes
- Server: `wire/access_control_people.py`, `wire/access_control_writes.py`, `wire/access_control_capture.py` (types only).
- Client: `components/nvr-connection-form.ts`, `screens/access-external.ts`, `screens/explore-plan-editor.ts`, `screens/system-access.ts`, `screens/system-ha-users.ts`,
  `api/plan-catalog.ts` (`loadLibrary` takes `fresh`), three files under `api/generated/` (written by `scripts/gen_wire_types.py`).
- Tests: `tests/test_person_withheld_fields_2790.py`, `frontend/tests/unit-true-results-2790.spec.ts`, `frontend/tests/unit-rollback-runbook-names-2790.spec.ts`,
  `frontend/tests/announce-after-read-known.json`.
- A row that renames a settings page, or a button the guide names, fails `unit-rollback-runbook-names-2790.spec.ts`: change the guide with it.

## 7. Runs

Before the change (red): the tests of `5d15cfe7e` on the source of `4713792a4`, server. The two unit files: 28 failed, 9 passed.

| What | Result |
|---|---|
| `tests/test_person_withheld_fields_2790.py` | 31 failed, 21 passed |
| Recorder form | 6 of 8 failed |
| Plan editor, "not answered" (5) and "old state" (4) | 9 of 9 failed: the row is not there |
| Plan editor, a pin moved while the row is open | 1 of 1 failed: the row is not there |
| External access, "read now" | 2 of 3 failed |
| Refusals | 8 of 8 failed |
| `unit-rollback-runbook-names-2790.spec.ts` | 2 of 3 failed |

The cases that passed are the ones that have to pass before and after: seven results announced when the read is answered, "read now" with both read, and the check that the names
test reads its files.

After the change (green):

| What | Where | Result |
|---|---|---|
| The four findings: `unit-true-results-2790`, `unit-rollback-runbook-names-2790`, and the neighbours `unit-announce-after-read-2780`, `unit-read-back-2780` | server, `5d15cfe7e` | 64 passed, 0 failed |
| `tests/test_person_withheld_fields_2790.py` | server and PC | 52 passed |
| `vite build`; `tsc` of the client and of the tests | server, `5d15cfe7e` | done; 0 errors |
| Neighbours of finding 1: the people, intercom writes and capture, access control and projection files | server, `5d15cfe7e` | 342 passed |
| Neighbours of finding 1: every `test_wire_*.py` and the people screens' files | server, `5d15cfe7e` | 632 passed |
| Neighbours of findings 2 and 3 without a built page: 22 unit files, among them those that import a changed file | server, `5d15cfe7e` | 274 passed, 0 failed |
| The recorder form and the plan editor in a browser: `evidence-nvr-connection` (27), `evidence-st7-ui` (7), desktop | server, `5d15cfe7e` | 34 passed, 0 failed |

NOT_RUN on this branch, to be covered by the full gate of 2.79:

- `npx eslint` on the changed files, `ruff`, `scripts/wire_ratchet.py`, `scripts/design_ratchet.py`, `scripts/gen_wire_types.py --check`, `scripts/i18n_backend_errors.py --missing`.
- `unit-plan-editor-hot-2436`: it needs a built page (`SW_UNIT_PAGES=1`), and the unit configuration leaves it out without a word. The full gate runs it (22.5 s in the gate's list of
  measured times, checked by the lead on 2026-12-23).
- The screens in a browser: `evidence-provision-connection`, `evidence-multi-nvr`, `evidence-provision-test-clarity-2590`, `evidence-recorder-push-help-2600`, `evidence-setup-wizard`,
  `evidence-sharedui-295`, `evidence-grants3-295`, `evidence-grantsmin-295`, `evidence-secfix2-295`, `layout-st7-ui`, `evidence-read-back-2780`, and the phone project of
  `evidence-nvr-connection` and `evidence-st7-ui`.
- The screens with a server: `python scripts/fixture_job.py` with `evidence-plan-versions`, `evidence-plan-studio`, `evidence-plan-studio-2`, `evidence-nvr-less`, `evidence-editor`,
  `evidence-editor-move`.
- The pixel specs. The row "sent, but not confirmed" is drawn only after an action whose read failed.

## 8. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2790", "title": "Four small faults: withheld fields of a person, seven places that said done too early, the words of a refusal, the names in the rollback guide", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["SMALL-FINDINGS-2780", "TRUE-RESULTS-2780"], "chapters": [], "screens": ["#/system/setup", "#/wiskey/external", "#/system/access", "#/explore/floors"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Every answer that carries a person allows the fields that are withheld", "A recorder, a grant and the plan editor announce a result only with the state that proves it; otherwise the screen says it was sent and not confirmed, with a key that reads again", "After a refused change its reason stays on the screen, whether or not the next read succeeds", "Every page and button the rollback guide names exists on the screen"],
 "requirement_ids": ["R-SMALL-FINDINGS-2790-1"], "test_ids": ["AT-SMALL-FINDINGS-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["smplwise_vms/backend/smplwise/wire/access_control_*.py", "frontend/src/components/nvr-connection-form.ts", "frontend/src/screens/access-external.ts", "frontend/src/screens/explore-plan-editor.ts", "docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md", "docs/changes/SMALL-FINDINGS-2790.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2790-1", "requirement_ids": ["R-SMALL-FINDINGS-2790-1"], "task_ids": ["SMALL-FINDINGS-2790"],
 "title": "Withheld fields are answered, a result is announced with the state that proves it, a refusal keeps its words, and the rollback guide names what is on the screen", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -o addopts= tests/test_person_withheld_fields_2790.py", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-true-results-2790.spec.ts tests/unit-rollback-runbook-names-2790.spec.ts tests/unit-announce-after-read-2780.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 7 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
