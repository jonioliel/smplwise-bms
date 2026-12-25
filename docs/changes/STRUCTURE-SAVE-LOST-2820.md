# STRUCTURE-SAVE-LOST-2820 - a change of a unit is not lost while another one is saved

Branch `pilot/STRUCTURE-SAVE-LOST-2820`, base `pilot/TRIAL-2820` (425238316f). Version 2.82. Interface only, no migration.

In the structure of a building (`#/tenants/structure`) a unit has two fields that are saved one by one: its name and its area.

## 1. What was lost

Read in `frontend/src/tenants/tenants-structure.ts`, and shown by a held answer of the server:

* **The other field.** Every answer to a save drew both fields from what is stored. A new name that was typed and not yet saved was replaced by the old one when the area was saved, and the
  other way round. Nothing was said.
* **Enter during a save.** The keys of the card are off while a save runs, but Enter in the other field was still taken, and dropped.

A press on a key that is off is not a loss: the key shows that it is off.

## 2. The change

* The answer to a save draws what was saved as it is stored, and leaves the other field of the same unit as it was typed. Its save key is on.
* Enter in a field during a save is kept with its unit and its value, and sent when that save has ended well, with the new revision. Another unit that was chosen since stays chosen and
  unchanged. After a refusal it is not sent; the words of the refusal and the typed text stay, of every field that was not saved. When another unit is on the screen by then, the
  screen stays on it, the words name the unit whose save was refused, and its text is in its fields when it is chosen again.
* A waiting save remembers what was stored in its field when it was asked. When somebody else changed that field meanwhile, it is not sent: the field says what is stored and the
  screen says that the structure changed. The same holds for text that was typed and not saved. Before this correction the answer brought the new revision with it, and the waiting
  save would have written over the other person's value without a word (found in the second review, by reading). When another unit is on the screen by then, the words name the unit.
* Another building cannot be opened while a save runs: the answer of the save would have been drawn over it.
* When a save is refused because somebody else changed the structure, a field that they changed says what is stored, and the screen says so. Text in a field that they did not change
  stays. A merge changes the area of the unit that stays, and that is the person's own doing: nothing is said about somebody else.

## 3. Runs

**Not ready to merge.** The tests and the change are on the branch, and none of them ran when this was written: the queue of the test server is closed until 2.81 is published. The first run is
of the tests on the interface before the change, where they are to fail.

| What | Result |
|---|---|
| The eight tests `STRUCTURE-SAVE-LOST-2820` before the change, three sizes | NOT_RUN |
| The same, and the rest of `evidence-tenants-structure-2690.spec.ts`, after it | NOT_RUN |
| Types and eslint | NOT_RUN |
| The fall that opened this row (line 361, a tablet under load: the area is cleared and nothing is sent), 60 times | NOT_RUN. In that test the first save had ended, so section 1 does not explain it |

## 4. Release notes

* HE: במבנה הבניין, שם או שטח שהוקלדו ביחידה ועוד לא נשמרו כבר לא נמחקים כששומרים את השדה השני.
* EN: In the building structure, a name or an area that was typed for a unit and not saved yet is no longer erased when the other field is saved.

## 5. Registry lines

`management/tasks.json`:

```json
{"id": "STRUCTURE-SAVE-LOST-2820", "title": "A change of a unit is not lost while another one is saved", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["SMALL-FINDINGS-2810"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["What is typed in one field of a unit stays when the other is saved", "Enter in a field during a save is sent after it"],
 "requirement_ids": ["R-STRUCTURE-SAVE-LOST-2820-1"], "test_ids": ["AT-STRUCTURE-SAVE-LOST-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/tenants/tenants-structure.ts", "frontend/tests/evidence-tenants-structure-2690.spec.ts", "docs/changes/STRUCTURE-SAVE-LOST-2820.md"],
 "evidence": ["docs/changes/STRUCTURE-SAVE-LOST-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-STRUCTURE-SAVE-LOST-2820-1", "requirement_ids": ["R-STRUCTURE-SAVE-LOST-2820-1"], "task_ids": ["STRUCTURE-SAVE-LOST-2820"],
 "title": "The two fields of a unit with held answers of the server: nothing typed is lost", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-tenants-structure-2690.spec.ts -g STRUCTURE-SAVE-LOST-2820"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
