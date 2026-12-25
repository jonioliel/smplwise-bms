# UNIT-STRIP-RESTLESS-2810 - the line of the customer over a resident's card has one answer for one height

Branch `pilot/UNIT-STRIP-RESTLESS-2810`, base `pilot/TRIAL-2810` (3eb50b4b86). Version 2.82. Interface only, no migration.

In the residents screen (`#/tenants/residents`) the line of the unit's customer stands over the card of the resident, and the two share one height. At some heights of the window the
line opened and closed in every frame, for as long as the screen was open: the line and the card under it trembled, and the browser never came to rest.

## 1. The cause

The line asks whether there is room for all of it: the height of the card, and its own, less what the card needs. The two heights were read as `clientHeight` and `offsetHeight`, which the
browser rounds each by itself. The same room was then two numbers. Measured near one threshold:

| The line | Card, rounded | Line, rounded | Room |
|---|---|---|---|
| open | 449 | 33 | 482 |
| one row | 267 | 214 | 481 |

The threshold was between them, so each answer led to the other.

The fault is older than 2.81: the calculation is the same in 2.79, and 2.80 was measured (section 3). It is not the condition on `data-fit` that LOW-SCREEN-CUTS-2810 added; every restless height had `data-fit` 0.

## 2. The change

`frontend/src/customer-card/unit-strip.ts`, `fit()`:

* The heights are read in fractions of a pixel, and not rounded. The room is the same number whichever way the line stands.
* A row that is not drawn takes no gap in what the card needs.
* The line that is one row opens only with one pixel more than it needs. So what is left of a fraction cannot turn it back.

## 3. Runs

All on the test server, over the built app. `unit-strip-restless-2810.spec.ts` (new) goes over the heights 440 to 960 in steps of 4 px, and near the first three changes of the line in steps of a fifth of a
pixel. It reads 20 frames at each height, in Hebrew and English, with and without the row of the earlier bills, at three sizes. The line may change twice at most, and nothing of the card may be cut.

| What | Result |
|---|---|
| 2.80, the published interface | restless in 6 of 12 |
| The base `3eb50b4b86` | 5 failed, 7 passed; each failure is a restless height, for example 11 changes in 12 frames |
| The fix (`a53a7428bd`, `6054963aa6`: the same source) | 12 passed, in two separate runs |
| The neighbours, three sizes: `evidence-tenants-residents-2690`, `customer-card-on-2780`, `customer-card-off-2780`, `customer-figures-2800`, `customer-role-2800`, `customer-amounts-2790` | 190 passed, 50 skipped, on `a53a7428bd` |
| Types and eslint | clean on `a53a7428bd` |
| `bills-new-number-2800`, three sizes: 4 times on `a53a7428bd` | 407 passed, 24 skipped, 1 failed |
| the same, 6 times on `6054963aa6` | 610 passed, 36 skipped, 2 failed |
| the same, 8 times on `190a8d0271` | 813 passed, 48 skipped, 3 failed (section 4) |
| `994c8b87ee`, the source with section 4: its new test on the interface before it and after it, the sweep, the neighbours and `customers-2790`, `bills-new-number-2800` 8 times, types, eslint | NOT_RUN when this was written: it stands in the queue of the test server |

## 4. The second finding: a card that opened and was taken away

The repeated runs of `bills-new-number-2800` failed about once in 300 tests, each time in another place: a button that was gone under the press, the keyboard's place that was lost, a card measured
too early. Six failures in three runs (1,836 tests). The cause below is read from the code and fits them; it was not reproduced yet, and the runs of `994c8b87ee` are to show it.

An address that names a unit (`?building=...&unit=...`, the link from a customer's card) opened two units one after the other. The screen first opened the first unit that has residents and waited for its
card. Then it opened the named unit, and everything on the panel was read again. A person who pressed quickly pressed a key of another resident's card, which was then taken away.

`frontend/src/tenants/tenants-residents.ts` now opens the named unit at once. Without a unit in the address nothing changed. The new test counts the readings: one of the unit and one of the card.

Three waits of `bills-new-number-2800` are more exact now. No check was taken away:

* the helper does not press the name of the resident that the screen opens by itself;
* the height of the card is read in every frame until six in a row are the same, because the card fits its lines one frame after a row grew. A card that is not at rest within two seconds fails,
  so the fault of section 1 cannot hide in this wait;
* after a refusal the test waits until the card was read again, and then presses. The refusal is said before that reading.

## 5. What is left

* The runs of `994c8b87ee` (section 3). Until they are green this branch is not ready to merge.
* The full gate was not run on this branch.
* The interface is not built into `www/` here; the train does it.

## 6. Release notes

* HE: כשפותחים את מסך הדיירים מתוך קישור ליחידה, היחידה נפתחת מיד. קודם הופיע לרגע כרטיס של דייר אחר.
* EN: When a link opens the residents screen on a unit, that unit opens at once. Before, the card of another resident stood there for a moment.
* HE: במסך הדיירים, בגבהים מסוימים של החלון, שורת הלקוח שמעל כרטיס הדייר נפתחה ונסגרה בלי הפסקה והמסך רעד. עכשיו היא נשארת במקומה.
* EN: In the residents screen, at some window heights, the customer line above the resident's card opened and closed without stopping and the screen trembled. It now stays still.

## 7. Registry lines

`management/tasks.json`:

```json
{"id": "UNIT-STRIP-RESTLESS-2810", "title": "The line of the customer over a resident's card does not open and close by itself", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["LOW-SCREEN-CUTS-2810"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At every window height from 440 to 960 the line changes at most twice and then stands still, at three sizes, in Hebrew and English", "Nothing of the resident's card is cut at those heights", "An address that names a unit opens that unit alone, and reads it once"],
 "requirement_ids": ["R-UNIT-STRIP-RESTLESS-2810-1"], "test_ids": ["AT-UNIT-STRIP-RESTLESS-2810-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/unit-strip.ts", "frontend/src/tenants/tenants-residents.ts", "frontend/tests/unit-strip-restless-2810.spec.ts", "frontend/tests/bills-new-number-2800.spec.ts", "docs/changes/UNIT-STRIP-RESTLESS-2810.md"],
 "evidence": ["docs/changes/UNIT-STRIP-RESTLESS-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-UNIT-STRIP-RESTLESS-2810-1", "requirement_ids": ["R-UNIT-STRIP-RESTLESS-2810-1"], "task_ids": ["UNIT-STRIP-RESTLESS-2810"],
 "title": "The line of the customer over a resident's card stands still at every window height", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/unit-strip-restless-2810.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
