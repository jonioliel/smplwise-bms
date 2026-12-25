# LOW-SCREEN-CUTS-2810 - the resident's card fits a low window, and the figures stay in one row

Branch `pilot/LOW-SCREEN-CUTS-2810`, base `pilot/TRAIN-2800` (38fd56f7c1). Version 2.81. Interface only.

In the residents screen (`#/tenants/residents`) the card of a resident was cut at its end when the window is low, and the lines under the cut could not be
reached: a control screen does not scroll. The row of six figures above it lost words, or its sixth figure, in a narrow window.

## 1. What was cut

Measured at three sizes, with an ordinary card (two paired phones and a note) and with a card that has every line a card can have:

| Size | Before, ordinary card | Before, every line |
|---|---|---|
| 1280x720 | whole | 189 px over, 6 lines cut |
| 1024x700 | whole, the words of three figures cut | 201 px over, 7 lines cut |
| 390x700 | 92 px over, 3 lines cut | 320 px over, 9 lines cut |

## 2. The card

The card measures the height it is given and takes the first of these that fits:

1. as it is designed;
2. lower lines and less space around them;
3. still lower lines, a note of one line;
4. the lines in pages, with the pager every list of the system has. It replaces the pager of the phones, so a card never has two.

On a phone the keys keep their touch size, so there steps 2 and 3 take only the space between the lines. A new size of the window is fitted before it is
painted, so no cut card is seen in between. A card that has room again goes back to step 1.

With the setting "long lists scroll" the card scrolls inside itself in place of step 4, like the lists.

The strip of the unit's customer above the card takes one line while the card is short of room. Until now it compared its own height with the card's lines
only, and could open while the card was already tight.

The same card stands in the resident's file, and fits there the same way.

The head of the card has a name, the role, the state and up to five keys. The name keeps at least 80 px; when less is left for it, the keys take a second row. In English the
name used to vanish and the last key, the removal, was cut at the side of the card. A name that is written in another direction than the page loses its end now, and not the
first name. "Paused until" may take two short lines, so the hour is never cut.

On a phone whose window is at most 760 px high, the search is narrower and the "+" key stays in its row. That gives the card about 52 px. A higher phone is as it was.

## 3. The row of figures

The figures stand in one row at every width, whatever their number. Under 1200 px each takes the width of its words, with less space around them, and words that still have no
room stand in two lines. Before, every figure had the same width of at least 140 px, long words were cut, and a figure that found no room went to a second row. The payments
screen has the same row and the same fix.

## 4. Runs

On the PC, `evidence-tenants-residents-2690`, the tests "LOW-SCREEN-CUTS-2810", over the built app.

| What | Result |
|---|---|
| The base (`38fd56f7c1`) with these tests | 23 failed, 2 passed, as they should: section 1, and in English the name with no width, the last key and the hour of the pairing cut |
| `ac68d5288f`: an ordinary card and a card of every line in Hebrew, English and Arabic at 1280x720, 1024x700 and 390x700; "hides no line" in three sizes; the widths 900 to 1440 in Hebrew, English, Russian and Arabic | 25 passed, 8 skipped (the widths are swept once, on the computer) |
| `9c4f7085f2`, on the test server: all of `evidence-tenants-residents-2690` and 13 neighbour files (the file, payments, units, pairing, codes, invitation, a former resident, English), three sizes | 310 passed, 29 skipped |
| the same: types of the app and of the tests, eslint of the files of the row | clean |

**Arabic and Russian.** The language switch offers Hebrew and English only, and the residents screen has no words in Arabic or Russian: such a page shows it in Hebrew. So the earlier
"the page stayed in Hebrew" was not a fault of the page. The tests ask for the language on the open page, as `evidence-i18n-arru-2550` does, and check that the screen is as whole there; the
Arabic card has an Arabic name and an Arabic note.

## 5. What is left

* The pages of the card's lines (step 4), the second row of the keys and the narrower search of a low phone are new. The owner sees them in the pictures.
* Merging with 2.80 (`962b3f9180`): one place stops, the class of the card in `residents-card.ts`. Both stay:
  `class="rcard scrollable ${this.split ? 'split' : ''} ${this.numberRow ? 'close' : ''}"`. The bills of a changed number (`new-number-bills`) are one more line of the card there, so the tests of
  this row and `RESIDENT-BILLS` run again on the merged tree.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "LOW-SCREEN-CUTS-2810", "title": "The card of a resident fits a low window, and the figures above it stay in one row", "epic": "TENANTS",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At 1280x720, 1024x700 and 390x700 no line of the card is cut, with an ordinary card and with a card of every line, in Hebrew and English", "The figures stand in one row without a cut word at every width that shows them", "Nothing scrolls, and a high window looks as before"],
 "requirement_ids": ["R-LOW-SCREEN-CUTS-2810-1"], "test_ids": ["AT-LOW-SCREEN-CUTS-2810-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/tenants/residents-card.ts", "frontend/src/tenants/residents-styles.ts", "frontend/src/customer-card/unit-strip.ts", "frontend/tests/evidence-tenants-residents-2690.spec.ts", "docs/changes/LOW-SCREEN-CUTS-2810.md"],
 "evidence": ["docs/changes/LOW-SCREEN-CUTS-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-LOW-SCREEN-CUTS-2810-1", "requirement_ids": ["R-LOW-SCREEN-CUTS-2810-1"], "task_ids": ["LOW-SCREEN-CUTS-2810"],
 "title": "The residents screen in three low windows: every line of the card is reached, and the figures stand in one row", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-tenants-residents-2690.spec.ts -g LOW-SCREEN-CUTS-2810"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in section 4 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
