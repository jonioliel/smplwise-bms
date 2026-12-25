# FORM-ERROR-SEEN-2820 - what the server answers to Save is on the screen

Branch `pilot/FORM-ERROR-SEEN-2820`, base `pilot/TRIAL-2820` (5b2fb5d518). Version 2.82. Interface only, no migration.

## 1. What was met

The release gate of 2.81 (f2a8a6a7ca) failed once, on the tablet, in `tests/unit-fix-fe3-2571-ui.spec.ts` (TURNOVER-SEAL-2790), and passed when it ran again alone. The server refused to
change the customer of a water account; the sentence was in the form, and 74% of it was above the edge of the sheet. The number did not move for the five seconds in which the test looked,
so it was where the sentence stands and not an animation on its way.

The form of a water account scrolls inside its sheet, and its buttons stay at the foot (`.formacts`, `position: sticky`). The sentence was the last thing of the form, over the buttons: it
was added at the end of what scrolls and nothing scrolled to it, so it came below the edge or under the bar of the buttons. Whether it was seen depended on how long the form was and on where
it was scrolled to when Save was pressed. The form is the same in 2.79.0 and 2.80.0.

## 2. The change

* **Water account, customer of the water:** the sentence is part of the bar of the buttons, over them. It is on the screen wherever the form is scrolled to, and nothing moves.
* **Dialogs whose buttons are outside what scrolls:** `components/seen.ts`, a directive on the message: when it comes, or when its text changes, it is brought into view. A message that is in
  view already moves nothing, and a copy of it in a closed dialog is left alone. It is on the manual reading, the calibration and their undo, the replacement and the place of a meter
  (electricity, water), a new meter of the water, the dialogs of a bill (electricity, water), a new customer, the customer of the electricity, a tariff and a VAT rate, and the save of a new account.

Not changed: messages at the top of a page, and the short dialogs of one field (the limit of a meter, the hours of silence, the removal of a meter).

## 3. Runs

Nothing ran when this was written: the one run on the workstation waits in its queue, and the queue of the test server is closed until 2.81 is published.

| What | Result |
|---|---|
| `tests/unit-form-error-seen-2820.spec.ts` on the code before the change, three sizes | NOT_RUN |
| The same after the change, and the test of the gate (TURNOVER-SEAL-2790) | NOT_RUN |
| The tests of the same forms and dialogs, three sizes | NOT_RUN |
| Types and eslint | NOT_RUN |

## 4. Open

* A field that is missing is said next to that field. When the form is scrolled away from it, Save shows nothing there: the same forms, another message, not changed here.

## 5. Release notes

* HE: בטפסים של מונים, לקוחות וחשבונות, הודעה על שמירה שלא הצליחה מוצגת תמיד במלואה, גם בטאבלט ובטלפון.
* EN: In the forms of meters, customers and bills, the message about a save that did not succeed is always shown in full, also on a tablet and a phone.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "FORM-ERROR-SEEN-2820", "title": "What the server answers to Save is on the screen", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["TURNOVER-SEAL-2790"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The refusal of a save is shown whole and not under the buttons, wherever the form is scrolled to", "The buttons stay in view with it"],
 "requirement_ids": ["R-FORM-ERROR-SEEN-2820-1"], "test_ids": ["AT-FORM-ERROR-SEEN-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/seen.ts", "frontend/src/screens/water/page-accounts.ts", "frontend/src/screens/water/page-customers.ts", "frontend/tests/unit-form-error-seen-2820.spec.ts", "docs/changes/FORM-ERROR-SEEN-2820.md"],
 "evidence": ["docs/changes/FORM-ERROR-SEEN-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FORM-ERROR-SEEN-2820-1", "requirement_ids": ["R-FORM-ERROR-SEEN-2820-1"], "task_ids": ["FORM-ERROR-SEEN-2820"],
 "title": "Six forms of the meters and the bills at three sizes: the refusal of a save is shown whole", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-form-error-seen-2820.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
