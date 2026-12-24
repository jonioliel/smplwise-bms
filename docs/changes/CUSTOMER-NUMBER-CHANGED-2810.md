# CUSTOMER-NUMBER-CHANGED-2810 - a card whose phone was changed says so, also without old bills (version 2.81)

| | |
|---|---|
| Branch | `pilot/CUSTOMER-NUMBER-CHANGED-2810`, from `pilot/TRAIN-2800` (`36b7b0ebc`) with `pilot/RESIDENT-BILLS-PHONE-OK-REST-2810` (`b72a86c0f`) merged into it: both change the same row, so that one goes first |
| Decision | the owner, 24.12: the card says that the number was changed, and when it is known also when; the old number is not shown |
| Server | no change: `GET /resident-bills/new-number/{card_id}` already says it (`state`, `changed_at`, `number_before`, `bills.count`) |
| Data | every name and number in the tests and pictures is invented |

## The rule

* When a phone number was changed and no bill is of the days before it, the resident's card and the customer's card say "Number changed" and the day.
  Not one digit of the old number or of the new one is said there, and there is no button: there is nothing to confirm.
* In the watch week the resident's card already has a row that says "Number changed". The day is added to that row, and it is not said twice.
* On the customer's card it is said in the person's own line, after his role: it stays there for good, so it takes no row from the list of the people.
* The row of the week holds two dates now. On a small screen the card of the week is a little tighter, so that nothing of it is cut in English, and the
  day the watch ends is read to its end (before, it was cut on a narrow card).
* The first number of a card is no change, and nothing is said. When the activity log does not know any more whether there was a number before, the
  card says "New number" and the day.
* With bills of the days before the number the row is as it was.
* It is said to whoever got the row before: who manages the residents of the building and keeps bills, where residents see their bills.

## Where it is

`customer-card/new-number-words.ts` (`changedWords`), `customer-card/new-number.ts`, `customer-card/card-view.ts` (the person's line),
`tenants/residents-card.ts` (the row of the week), with the English.

## Tests

State: **partial**, 24.12.2026, on the PC.

| what | result |
|---|---|
| unit `unit-bills-new-number-2800.spec.ts`, on `61ba960b1` | 5 passed |
| `bills-new-number-2800.spec.ts`, the tests of "changed", of the watch week and "card is whole", three sizes, on `61ba960b1` | the day the watch ends was a pixel or two short of its line box: desktop in English, tablet in both languages, phone in Hebrew |
| the same tests after the fix, on `9287669f9` | 54 passed (18 on each size) |
| the other tests of that file, three sizes, on `61ba960b1` | 42 passed (14 on each size) |
| the screen tests of "changed" on the build of before | failed as expected (the red run) |
| types of the changed files, eslint, words, lazy tags, design ratchet, unused exports, backend lint, on `61ba960b1` | passed; after the fix (one line of style) only the build and the tests above ran |
| pictures, today and after, three places, Hebrew and English, three sizes | taken and looked at |
| the whole types run, the full unit run | NOT_RUN, on the test server after the gate of 2.80 |
| the full gate | NOT_RUN |

On a desktop the people's list of the customer's card holds two people on a page and not four when two of them carry the new words (their lines take a
second row); the pager shows the rest.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CUSTOMER-NUMBER-CHANGED-2810", "title": "A card whose phone was changed says so and when, also without old bills", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-PHONE-OK-REST-2810"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Without a bill of the days before a new number, the resident's card and the customer's card say that the number was changed and on which day", "No digit of the old number is shown, and the change is said once"],
 "requirement_ids": ["R-CUSTOMER-NUMBER-CHANGED-2810-1"], "test_ids": ["AT-CUSTOMER-NUMBER-CHANGED-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/new-number.ts", "frontend/src/customer-card/new-number-words.ts", "frontend/src/customer-card/card-view.ts", "frontend/src/tenants/residents-card.ts", "docs/changes/CUSTOMER-NUMBER-CHANGED-2810.md"],
 "evidence": ["docs/design/evidence/CUSTOMER-NUMBER-CHANGED-2810/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-NUMBER-CHANGED-2810-1", "requirement_ids": ["R-CUSTOMER-NUMBER-CHANGED-2810-1"], "task_ids": ["CUSTOMER-NUMBER-CHANGED-2810"],
 "title": "Both cards after a changed number without old bills, in the watch week and after it, in Hebrew and in English, on three sizes", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the built app is served (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/bills-new-number-2800.spec.ts --project=desktop --project=tablet --project=mobile -g changed", "npx playwright test -c playwright.unit.config.ts tests/unit-bills-new-number-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/CUSTOMER-NUMBER-CHANGED-2810/"], "executed_at": null}
```
