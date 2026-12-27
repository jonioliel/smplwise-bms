# UNIT-STRIP-ONE-FRAME-2820 - the line of the customer is measured before it is painted

Branch `pilot/UNIT-STRIP-ONE-FRAME-2820`, base `pilot/UNIT-STRIP-ONLY-2810` (0b30c52411, which is in 2.81). Version 2.82. Interface only, no migration.

Four small things of the residents screen (`#/tenants/residents`) that UNIT-STRIP-RESTLESS-2810 left. The first three are in `frontend/src/customer-card/unit-strip.ts`, the fourth in
`frontend/src/tenants/tenants-residents.ts`.

## 1. What was wrong, read from the code

1. **One frame.** To learn its height the line was drawn whole once, for every unit that was opened. Where it had no room it closed in the next frame, and the card under it was cut in between. A cut
   of one frame was measured on 2.81; that this is its cause is not proved yet.
2. **Another width.** The height was kept when the width changed. A tablet that was turned could keep the line closed where a unit that is opened there has it open.
3. **An error alone.** The row of the earlier bills has no box of its own when it is not shown. An error under it was then left out of what the card needs.
4. **The unit of the address.** An address that names a unit opened the first unit of the building that has residents, and then the named one. The card of another resident stood for a moment.

## 2. The change

1. The line is drawn whole, measured, and closed again inside one frame, before the paint. A change of size is answered in the same frame too. A unit that is opened starts with the closed line.
2. Another width clears the height that was kept.
3. What has no box of its own gives its place to what is inside it, and the inside is watched.
4. The named unit opens at once. Without a unit in the address nothing changed.
5. (27.12) The line does not open while the card under it still reads the phones of the resident or the row of the earlier bills. It opened into the room that they were about to take, and closed again.
   The card says that it reads with `data-reading`. A line that is open does not close for a reading alone.
6. (27.12) A card that goes into pages measures its lines after the keys of its pager are drawn. It measured a moment before, when the pager was lower, put one line too many on the page, and was
   painted cut by 3 px once (a phone, 580 px, with the row of the earlier bills).

## 3. Runs

| What | Result |
|---|---|
| `customer-strip-one-frame-2820.spec.ts` on the interface of 0b30c52411 (it is to fail), three sizes | NOT_RUN |
| `customer-strip-one-frame-2820.spec.ts` in the round of the merged tree (7689dbf6c6), three sizes | failed: opened and closed again (desktop, tablet), cut at 460, 484 and 508 px (phone), and the widths reached one side only |
| The same with item 5 (9c087311fb, PC, built app), three sizes | 25 passed, 2 failed: the cut of item 6, Hebrew and English. No line opened and closed again, and the widths reached both sides |
| The same in 57f6a9dee4 (without item 6) and in 44a7f844cb (with it), on the test server | 27 passed; 26 passed and 1 failed: tablet, English, at some height the customer had not come after 45 drawings |
| The same after the test waits for the customer, the card and what the card reads, up to 15 s, and names the height (413961d9f0, PC, built app, 27.12) | 27 passed |
| `bills-new-number-2800`, three sizes, the same build, once | 104 passed, 10 skipped |
| `unit-strip-restless-2810`, `customer-card-on-2780`, `customer-figures-2800`, `customer-amounts-2790`, the same build | 65 passed, 42 skipped, 1 failed: a shop at 360x740, the strip had not loaded after 5 s. That case alone, six times: 6 passed |
| Types and eslint of 413961d9f0 | PASS |
| Types of 9c087311fb | PASS |

Two things in the test changed with item 5:

* On a phone at 460, 484 and 508 px the card was cut, and it was still cut at rest. Measured on the old build (27.12), phone: the card has 83, 107 and 131 px, and needs 137 (141
  without the row of the earlier bills): the name with its keys 40, one line 41, the pager 40, and its edges. The line of the
  customer is closed there. The test looks for exactly this and lets nothing else pass: a phone, the line closed, the card in pages with one line on the page, also at rest. It writes the heights and
  the pixels in its report. **A known limit, older than this row:** on a phone whose window is 620 px high the end of a resident's card is cut by 24 px, and lower windows by more. It needs a row
  of its own.
* The test of the widths has two more heights, 980 and 1100 px, so that it reaches both sides. The five of before are still there.

Item 4 ran before, on `f42c046aaf`: the first unit was no longer read, and the test still failed (9 of 9) because the card itself was read twice. The invented server gave the card revision 1 and
the answer about its new number revision 7, and the screen reads a card again when the two differ. The test now gives both one revision.

## 4. Release notes

* HE: כשפותחים את מסך הדיירים מתוך קישור ליחידה, היחידה נפתחת מיד. קודם הופיע לרגע כרטיס של דייר אחר.
* EN: When a link opens the residents screen on a unit, that unit opens at once. Before, the card of another resident stood there for a moment.
* HE: במסך הדיירים, כשמסובבים טאבלט, שורת הלקוח נפתחת או נסגרת לפי המקום החדש.
* EN: In the residents screen, when a tablet is turned, the customer line opens or closes by the new room.

## 5. Registry lines

`management/tasks.json`:

```json
{"id": "UNIT-STRIP-ONE-FRAME-2820", "title": "The line of the customer is measured before it is painted, and the unit of a link opens alone", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["UNIT-STRIP-RESTLESS-2810"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["No painted frame of a unit that is opened has a cut card, or a line that opened and closed again", "After a change of the width the line is as in a unit that is opened at that width", "An error under the card is counted in its height", "An address that names a unit opens that unit alone, and reads it once"],
 "requirement_ids": ["R-UNIT-STRIP-ONE-FRAME-2820-1"], "test_ids": ["AT-UNIT-STRIP-ONE-FRAME-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/unit-strip.ts", "frontend/src/tenants/tenants-residents.ts", "frontend/tests/customer-strip-one-frame-2820.spec.ts", "docs/changes/UNIT-STRIP-ONE-FRAME-2820.md"],
 "evidence": ["docs/changes/UNIT-STRIP-ONE-FRAME-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-UNIT-STRIP-ONE-FRAME-2820-1", "requirement_ids": ["R-UNIT-STRIP-ONE-FRAME-2820-1"], "task_ids": ["UNIT-STRIP-ONE-FRAME-2820"],
 "title": "Every painted frame of a unit that is opened, a new width, an error alone, and a link to a unit", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/customer-strip-one-frame-2820.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
