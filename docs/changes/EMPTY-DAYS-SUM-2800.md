# EMPTY-DAYS-SUM-2800 - the empty days of a turnover: one sum of electricity and one of water

Row `EMPTY-DAYS-SUM-2800`, version 2.80. Branch `pilot/EMPTY-DAYS-SUM-2800`. The owner approved the mock-up (today and after, three sizes) on 2026-12-23, as the
release lead passed on. Frontend only: no migration, no server code, no setting, no permission. Two new texts, with their English.
All the data in the tests and in the pictures is invented. Nothing was run against a site, a meter or the lab.

## What the branch holds

| Commit | What |
|---|---|
| `83fd3ae6d` | This row |
| `b3e1a1b28`, `4e61e9135`, `ad6836b24`, `d027ac257` | The customer's part of `A11Y-EXTREME-2800`: two red tests and their two corrections. The sum stands in the same line, so it is built on them, and they board with this row |
| `d896d9043` | The train of 2.80 at `ea1f264ac`. One conflict, the line of the window in `turnover-dialog.ts`: `.locked=${this.locked}` of 2.79, with the press and the Escape of this row. Compared with the train, only the files of this row differ |
| `9b9dc7775`, `a9c0418af` | Found by the runs on that tree: a type that was not imported, and a spec that did not wait for the residents of the place |
| `9241d39c8` | Merge of the train again, with its second group (`073f0764b`): no conflict, and no file that both changed |

The meter pages of `A11Y-EXTREME-2800` are not here. They stay on `pilot/A11Y-EXTREME-2800`, with the names of the pagers of the turnover (its change 4).

## What was wrong, and the change

With several accounts the head of the preview wrote the consumption of each of them in the empty days, one after the other and without names:
"1,214.5 kWh, 980.2 kWh, 3,120.75 kWh, 12.4 m3, not billed". Nobody could tell which number belongs to which meter.

- **The head has one sum of electricity and one of water**, and says that they are not billed. An account that stays with the customer is not in the sum.
- **A press on the sum opens a short list:** the name of each account and what it counted, eight at a time. A second press, Escape and a press elsewhere close
  it. Escape closes the list and not the window, and the focus goes back to the sum.
- **One account of each kind** looks as before: there is nothing to open.
- **An account without a reading of those days** is not counted as 0. The sum says that a reading is missing, and the line of the account says "no reading".

The server already sends the consumption of each account (`accounts[].empty`), so nothing changes there.

| File | What |
|---|---|
| `customer-card/turnover-logic.ts` | `emptyUse()`: the sums by unit, the lines, and whether a reading is missing |
| `customer-card/turnover-dialog.ts` | The sum, the list and how it closes |
| `customer-card/turnover-styles.ts`, `styles/menu-surface.ts` | The list is a floating surface like every other one and is registered as such |
| `i18n/lang/en/i18n/msg/customer-turnover.ts` | The English of the two texts |

### The corrections of A11Y-EXTREME-2800 that come with it

| What broke | The change |
|---|---|
| With several meters the consumption of the empty days lay over the dates and pushed the next customer out of the window (360 and 768) | The middle column takes two fifths of the line at most, and its text wraps |
| The consumption of a final bill, an international phone number in the list, and the unit of the last consumption over the residents of a unit were cut on an upright tablet | They wrap, whole; the list has three columns at most |
| The number of the places of a big customer said "7.." for 17 | The number keeps its room, and the explanation beside it gives way |
| A Latin name in a Hebrew row was cut at its start, and a name of 60 letters could not be read whole on a phone | A name is read in its own direction, and takes the lines it needs on a phone |
| With two long names of meters the chart of the consumption was gone at 1366 x 768, and a row of the inquiries was cut in its middle | In a low window the keys and the pager stand beside their titles |
| A bill was a list item for a screen reader and not a link; the key of the edit had another name than the one written on it; every pager had the same name | The link is inside the list item; the key is called what it says; a pager says which list it turns |

## Tests

All of 2026-12-23, on the test server, in the hour of the workstation.

| Hour | What ran, on which code | Result |
|---|---|---|
| 10:11 | `customer-turnover-room-2800` and `customer-figures-2800` with `customer-approval-2790`, before the corrections | red as expected: 5 failed, 17 passed |
| 10:36 | `customer-card-room-2800`, before the corrections | red as expected: 12 failed, 1 passed |
| 11:20 | The four new specs, `customer-approval-2790` and `customer-amounts-2790`, on `83fd3ae6d` | 53 passed |
| 20:32 | `customer-empty-use-2800` and `customer-turnover-2780` in three projects, with the train of 2.80 (`df67ff079`) | 136 passed, 146 skipped |
| 20:38 | The room of the turnover and of the card, the figures, the approval and the amounts, the same head | 48 passed, 1 failed: the approval spec marked the residents before their answer came, corrected in `a9c0418af` |
| 20:42 | `customer-card-care-2780`, `customer-card-on-2780`, `customers-2790`, `customer-review-2790`, `customer-fixups-2790` in three projects, the same head | 201 passed, 9 skipped |
| 20:52 | `unit-menu-lint`, `unit-i18n-en-ratchet-2490`, `unit-customer-turnover-2780`, the same head | 36 passed |
| 20:54 | Types of the application and of the tests, lint of the changed files, the same head | lint clean; one type was not imported, corrected in `9b9dc7775` |
| 22:52 | Types of the application and of the tests, lint of the changed files, on `a9c0418af` | clean |
| 22:54 | The sum of the empty days, the room of the turnover and of the card, the figures, the approval and the amounts, on `a9c0418af` | 53 passed |
| 22:57 | The approval spec ten times, on `a9c0418af` | 60 passed |
| 23:44 | `customer-empty-use-2800` and `customer-turnover-2780` in three projects, on `51f31c43d` with the second group of the train | 136 passed, 146 skipped |
| 23:46 | The room of the turnover and of the card, the figures, the approval and the amounts, the same head | 49 passed |
| 23:52 | The five neighbours of the card in three projects, the same head | 201 passed, 9 skipped |
| 23:53 | The three unit specs, the same head | 36 passed |
| 23:55 | The approval spec with residents who come a second and a half late: before `a9c0418af`, and after it | 6 failed; 6 passed |
| 24.12 00:11 | Types of the application and of the tests, the same head | clean |
| 06:35 - 06:38 | Types of the application and of the tests, lint, on `60b0f9f91`: with the turnover at an hour of a day, and "no reading" with one meter of each kind | clean |
| 06:39 | `turnover-hour-2800` in three projects, the same head | 21 passed |
| 06:49 | `customer-empty-use-2800` and `customer-turnover-2780` in three projects, the same head | 172 passed, 182 skipped |
| 06:52 | The room of the turnover and of the card, the figures, the approval and the amounts, the same head | 49 passed |
| 07:07 | The five neighbours of the card in three projects, the same head | 198 passed, 9 skipped, 3 failed: one test of `customer-review-2790`, "no, another customer", in Hebrew in the three projects, each time at another line |
| 07:07 | The three unit specs, the same head | 38 passed |
| 07:55 | That one test alone, five times in each project and language, the same head, on a busy server | 28 passed, 2 failed, both in English. It falls now and then; the cause was not looked for, and neither the test nor the window it opens belongs to this row. It passed six of six on the head of `A11Y-EXTREME-2800`, which holds this row (`c42ae75a7`) |

The lint of `51f31c43d` did not run (its list of files held files that only the newer train has). The 17 files of the row are the same, letter by letter, as in the clean lint of `a9c0418af`.

Not run (NOT_RUN): the full gate and the pixel comparison (they run on the train), a real phone and tablet, a real screen reader, Arabic and Russian.

```bash
cd frontend
npx playwright test tests/customer-empty-use-2800.spec.ts tests/customer-turnover-2780.spec.ts
npx playwright test --project=desktop tests/customer-turnover-room-2800.spec.ts tests/customer-card-room-2800.spec.ts tests/customer-figures-2800.spec.ts tests/customer-approval-2790.spec.ts tests/customer-amounts-2790.spec.ts
npx playwright test tests/customer-card-care-2780.spec.ts tests/customer-card-on-2780.spec.ts tests/customers-2790.spec.ts tests/customer-review-2790.spec.ts tests/customer-fixups-2790.spec.ts
npx playwright test -c playwright.unit.config.ts tests/unit-menu-lint.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-customer-turnover-2780.spec.ts
```

## Evidence

`docs/design/evidence/EMPTY-DAYS-SUM-2800/`: the turnover of a customer with four electricity meters and two of water, before and after, on a phone, an upright tablet and a laptop. The files
are stored with 256 colours, so they are not a baseline for a pixel comparison. The pictures of the card before and after are in `docs/design/evidence/A11Y-EXTREME-2800/`, on the other branch.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "EMPTY-DAYS-SUM-2800", "title": "The empty days of a turnover: one sum of electricity and one of water, and the accounts by name on a press", "epic": "UX",
 "phase": "V2", "dependencies": ["CUSTOMERS-2790", "TURNOVER-LOCK-REASON-2790"], "chapters": [],
 "screens": ["#/infra/electricity/customers"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["With several accounts the head of the preview has one sum for each unit, and an account that stays is not in it", "A press opens the accounts by name; Escape and a press elsewhere close the list and leave the window open",
  "An account without a reading is said and is not counted as 0", "Names, days and figures of a turnover with several meters do not lie on each other at 360, 390, 768, 1024 and 1366", "The number of the places, the names and the lists of a customer of 17 places are whole"],
 "requirement_ids": ["R-EMPTY-DAYS-SUM-2800-1"], "test_ids": ["AT-EMPTY-DAYS-SUM-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/turnover-dialog.ts", "frontend/src/customer-card/turnover-logic.ts", "frontend/src/customer-card/*", "docs/changes/EMPTY-DAYS-SUM-2800.md"],
 "evidence": ["docs/design/evidence/EMPTY-DAYS-SUM-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-EMPTY-DAYS-SUM-2800-1", "requirement_ids": ["R-EMPTY-DAYS-SUM-2800-1"], "task_ids": ["EMPTY-DAYS-SUM-2800"],
 "title": "The sums of the empty days, the list behind them, and the room of the turnover and of the card", "kind": "ui", "preconditions": ["A development server"],
 "procedure": ["cd frontend && npx playwright test --project=desktop tests/customer-empty-use-2800.spec.ts tests/customer-turnover-room-2800.spec.ts tests/customer-card-room-2800.spec.ts tests/customer-figures-2800.spec.ts"],
 "expected": "All tests pass", "status": "PASS", "notes": "On the branch at 51f31c43d, with the second group of the train; every run is in docs/changes/EMPTY-DAYS-SUM-2800.md.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
