# FORM-ERROR-SEEN-2820 - what the server answers to Save is on the screen

Branch `pilot/FORM-ERROR-SEEN-2812`, base `pilot/TRAIN-2811` (5ae1e35908). Version 2.81.2. Interface only, no migration.
The same change is on `pilot/FORM-ERROR-SEEN-2820`, over the tree of 2.82; that branch is not part of 2.81.2.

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

On the workstation, 25-26.12, on cf05f52917 (the commits after it change this document only). One worker, 240 s for a test, no retries.

| What | Result |
|---|---|
| `tests/unit-form-error-seen-2820.spec.ts` on the code before the change (5ae1e35908): tablet 1024x768, phone 390x844, small phone 360x640 | 8 failed, 10 passed. Each of the eight failed on the place of the sentence, none on time |
| The same on the code after the change | 18 passed |
| `tests/unit-fix-fe3-2571-ui.spec.ts`, with the test of the gate (TURNOVER-SEAL-2790), at the size of the unit runs | 9 passed, 4 skipped (its pictures) |
| Eleven unit specs of the same forms and of the rules over the source | 102 passed |
| `vite build` | passed |
| `tests/unit-fix-fe3-2571-ui.spec.ts` with `playwright.config.ts`, tablet and phone, two workers | 18 passed, 8 skipped (its pictures); TURNOVER-SEAL-2790 passed on both |
| Pictures of the two water forms after a refusal, three sizes | looked at three of the six: the sentence is whole, over the buttons |

On the test server, 26.12, by the release run, on the assembled tree of 2.81.2, where the commits of this row were copied (d729455d77, and 4fcf8449d0, which differs from it in one line of
style of the tiles). Desktop, tablet and phone unless it is said otherwise.

| What | Tree | Served from | Result |
|---|---|---|---|
| Types of the application, types of the tests, eslint of 59 files | d729455d77 | - | exit 0, each |
| unit-form-error-seen-2820 (it sets its three sizes) | d729455d77 | the source | 18 passed |
| unit-fix-fe3-2571-ui | d729455d77 | the source | 27 passed, 12 skipped |
| water-bill-words-2800, evidence-wkwater-2331, customers-2790, customer-role-2800, meter-replace-start-2800 | d729455d77 | the built interface | 155 passed, 7 skipped |
| meters-ratio-2790 | 4fcf8449d0 | the built interface | 11 passed, 22 skipped |
| electricity-readings, electricity-meters, meters-easy-connect-2780 | 4fcf8449d0 | the built interface | 103 passed, 29 skipped |
| customer-turnover-2780, customer-card-on-2780, customer-card-off-2780 | 4fcf8449d0 | the built interface | 206 passed, 160 skipped |
| electricity-accounts, electricity-bills, electricity-wizard, electricity-tou, layout-electricity, layout-electricity-meters | 4fcf8449d0 | the development server | 170 passed, 10 skipped |

The first five of the last line open `tests/electricity-harness`, which a build does not have. In the first round of the morning they were run against the built interface and two groups ended on
time with no result; the lines above are of the round after it.

The eight, and how much of the sentence was in view before and after:

| Form | Tablet | Phone | Small phone |
|---|---|---|---|
| Water account | 0 -> whole | 0 -> whole | 0 -> whole |
| Customer of the water | 0 -> whole | 0 -> whole | 0 -> whole |
| Calibration | whole before too | whole before too | 0 -> whole |
| Replacement of a meter | whole before too | whole before too | 0 -> whole |

The manual reading and the transformer ratio were whole before the change at the three sizes. The eleven: customer-form-2440, electricity-customer-form, fe5-2580-ui, fix-fe3-2571,
a11y-polished-lint, a11y-rows-2443, bill-one-word-2810, pay-words-2800, turnover-hour-2800, response-models-followup-2450, sw-table.

## 4. Open

* A field that is missing is said next to that field. When the form is scrolled away from it, Save shows nothing there: the same forms, another message, not changed here.
* The new test opens six forms. The issue of a bill, the bill wizard, tariffs, a new water meter, the actions of a water meter, the customer of the electricity, the place of a meter and a new
  customer have the change and no test of their own for it.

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
