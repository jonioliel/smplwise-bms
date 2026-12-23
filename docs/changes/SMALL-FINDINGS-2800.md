# SMALL-FINDINGS-2800 - two small faults found while 2.79 was built

## State and next step
- **State:** built; the runs are in section 3. Branch `pilot/SMALL-FINDINGS-2800`, cut from `pilot/TRAIN-2790` at `74023d9c7`.
- **Next step:** merge into the 2.80 train. No migration, no new route, no new permission, no new words on a screen.

All data in the tests is invented. No site, Home Assistant, WisKey, recorder or go2rtc was touched.

| # | What was reported | Checked | Outcome |
|---|---|---|---|
| 1 | In the plan editor, the message that another editor changed a pin is removed by the read that follows it | true, and the same in two more places of the same file | fixed |
| 2 | Two guides of the move from the earlier system send the reader to "הגדרות › גיבוי", which is not in the settings | true, four places; two more addresses there do not exist either | fixed, and a test compares the addresses with the settings |

## 1. The plan editor says what happened after it read the floor again

`load()` clears the message of the screen before it reads. Three actions wrote their message first and read after, so the message was gone before anyone could see it:

| Action | What was not seen |
|---|---|
| Saving pins, when another editor changed one of them first | some items were changed by another editor, and the map was loaded again without overwriting them |
| Changing an area another editor changed first | the area was changed meanwhile, and was loaded again |
| "Align" after a new plan version, when items cannot be aligned by themselves | how many items are left to check by hand |

In the first two the person's own change is dropped, so without the message the screen looked as if the save had gone wrong for no reason, or as if it had gone through.

Now the floor is read first and the message is written after it (`loadSaying`), as the moves of several areas already did. When the floor could not be read, the reason of that is
shown instead: the messages say that the map was loaded again, and it was not. Pins that were not saved then stay marked as not saved.

The other actions of the editor that read the floor again were read one by one: each writes its message after the read, or has none.

## 2. The guides name pages that are in the settings

| Guide | Was | Is |
|---|---|---|
| `LEGACY_ACCEPTANCE_CHECKLIST_HE.md`, א1 | הגדרות › גיבוי › גיבוי עכשיו | הגדרות › תחזוקה ואבחון › גיבוי ושחזור › גיבוי ידני עכשיו |
| the same, ט4 | הגדרות › גיבוי | הגדרות › תחזוקה ואבחון › גיבוי ושחזור |
| the same, ב7 | הגדרות › יומן פעולות | הגדרות › משתמשים ואבטחה › אודיט |
| the same, ו1 | הגדרות › מערכת NVR | הגדרות › מערכת ותשתית › חיבורים (its row "דגם · קושחה") |
| `MIGRATION_FROM_LEGACY_HE.md`, steps 2א (4) and 5 | הגדרות › גיבוי | הגדרות › תחזוקה ואבחון › גיבוי ושחזור |
| the same, 2א | הגדרות › גיבוי ושחזור | the same page, with its group |

`docs/operations/TEST_ROUND_0.1.57_HE.md` is the record of an old test round and keeps the names of its time.

## 3. Tests

The tests join the two files of SMALL-FINDINGS-2790, which already hold the plan editor on a mocked page and the names of the settings:

- `frontend/tests/unit-true-results-2790.spec.ts`: each of the three actions, with the second read answered (the message is on the screen after it) and not answered (the reason of the
  read is on the screen, and an unsaved pin stays marked).
- `frontend/tests/unit-rollback-runbook-names-2790.spec.ts`: every "הגדרות › ..." in the two guides is a row of the settings, and when a group is named, a row of that group.
- `frontend/tests/announce-after-read-known.json`: the entry of `saveOnce` is removed; the check no longer finds it (it ran before the entry was removed, and listed it as no longer needed).

| What | Where | Result |
|---|---|---|
| The new tests on the code of before (`46d7f790b`) | PC | red: 5 failed (three messages, two guides), 5 passed |
| `unit-true-results-2790.spec.ts`, the whole file, with the fix | PC | 40 passed, 0 failed |
| `unit-rollback-runbook-names-2790`, `unit-announce-after-read-2780`, `unit-plan-editor-hot-lint-2436` | PC | 17 passed, 0 failed |
| `tsc` of the app and of the tests; `eslint` of the three changed `.ts` files | PC | 0 errors |

In the first run with the fix the two tests of the guides were still red: their pattern took only the first part of an address. The pattern was corrected, not the guides.

NOT_RUN on this branch, to be covered by the full gate of 2.80: `unit-plan-editor-hot-2436` (needs a built page, `SW_UNIT_PAGES=1`), the plan editor's browser specs
(`evidence-st7-ui`, `evidence-editor`, `evidence-editor-move`, `evidence-fix-maps2-2570`, `evidence-fix-mh3-2571`, `evidence-multiselect-box`, `evidence-plan-versions`,
`evidence-plan-studio-3`, `evidence-plan-studio-4`), and `design_ratchet.py`. No picture of a pixel spec shows the
message of the editor.

## 4. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2800", "title": "The plan editor keeps its message after it reads the floor again, and two guides name pages that exist", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["SMALL-FINDINGS-2790"], "chapters": [], "screens": ["#/explore/floors"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["A pin or an area another editor changed first, and items that cannot be aligned by themselves, are said on the screen after the floor was read again", "When the floor was not read, its reason is shown and unsaved pins stay marked", "Every address in the settings that the two guides name is a row of the settings"],
 "requirement_ids": ["R-SMALL-FINDINGS-2800-1"], "test_ids": ["AT-SMALL-FINDINGS-2800-1"], "status": "REVIEW", "blocker": null, "priority": "P3",
 "deliverables": ["frontend/src/screens/explore-plan-editor.ts", "docs/operations/LEGACY_ACCEPTANCE_CHECKLIST_HE.md", "docs/operations/MIGRATION_FROM_LEGACY_HE.md", "docs/changes/SMALL-FINDINGS-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2800-1", "requirement_ids": ["R-SMALL-FINDINGS-2800-1"], "task_ids": ["SMALL-FINDINGS-2800"],
 "title": "The plan editor's message outlives the read that follows it, and the guides name rows of the settings", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-true-results-2790.spec.ts tests/unit-rollback-runbook-names-2790.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
