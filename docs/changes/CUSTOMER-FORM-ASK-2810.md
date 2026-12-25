# CUSTOMER-FORM-ASK-2810 - the form of a new customer keeps its line "what will be made" up to date

Branch `pilot/FLAKY-WAITS-FORM-2800`, over the head of 2.80 (3970af4e3d merged in without a conflict; the form is the same there as at 5533425ad0). Version 2.81, by the lead's decision of 24.12. Interface only. Found while FLAKY-WAITS-2800 was
looked into.

## 1. What was found

By reading the code, and then by a run. The form asks the server in two steps: what is in the chosen place, and then what one press would make there. When the
answer about one unit comes right after another unit was chosen, the first step of the new question was skipped, and the line "what will be made"
stayed without the account of the meter until something was changed. What is saved is right: the same run saves the account of the chosen unit.

## 2. The change

`look()` in `frontend/src/customer-card/create-dialog.ts`: when something was chosen or typed while an answer was on its way, the form leaves the question to
its own turn, in both steps.

Read again on 24.12 for what the early return could leave behind. A save still waits: `answered()` asks as long as something is stale, and `look()` takes the waiting
question over. A closed form ends that wait. What was answered is kept as the preview until the next answer, as before.
Merged on trial with BILL-ONE-WORD-2810 and CUSTOMERS-MERGE-2810, which change the same file: no conflict.

## 3. Runs

| What | Result |
|---|---|
| "the form says what will be made for the unit that is chosen now ..." (`customer-review-2790`) over the app without the change (5533425ad0), two languages, three sizes | 6 failed, all at the line "what will be made" ("customer contact", without the account); what was saved was right in all 6 |
| The same test with the change | NOT_RUN yet: in the queue of the server |
| The neighbours of the form in three sizes | NOT_RUN yet: the same |
| `tsc`, `eslint` | NOT_RUN yet: the same |
| All of it over 3970af4e3d | NOT_RUN: prepared in one script together with FLAKY-WAITS-2810 (section 4 there), the red run included |

Before the row joins a train: the test is green with the change, and so are the
neighbours: `customer-card-on-2780`, `customer-card-care-2780`, `customers-2790`, `customer-fixups-2790`, `customer-turnover-2780`, `turnover-hour-2800`.

## 4. Registry lines

`management/tasks.json`:

```json
{"id": "CUSTOMER-FORM-ASK-2810", "title": "The form of a new customer keeps its line of what will be made up to date", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["FLAKY-WAITS-2800"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The new test fails without the change and passes with it", "What is saved does not change", "The neighbours of the form pass in three sizes"],
 "requirement_ids": ["R-CUSTOMER-FORM-ASK-2810-1"], "test_ids": ["AT-CUSTOMER-FORM-ASK-2810-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/src/customer-card/create-dialog.ts", "frontend/tests/customer-review-2790.spec.ts", "docs/changes/CUSTOMER-FORM-ASK-2810.md"],
 "evidence": ["docs/changes/CUSTOMER-FORM-ASK-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-FORM-ASK-2810-1", "requirement_ids": ["R-CUSTOMER-FORM-ASK-2810-1"], "task_ids": ["CUSTOMER-FORM-ASK-2810"],
 "title": "The line of what will be made follows the unit that is chosen now", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/customer-review-2790.spec.ts -g 'the form says what will be made'"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
