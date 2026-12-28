# UNIT-REDS-2830 - three unit checks that the 2.83 train broke

Release 2.83. Screens only: no server change, no migration, no new text.

## 1. "The reading was saved" is said once the readings were read again
The card of a water meter said "the reading was saved" beside a read that may have failed, so the message could stand next to the list of before. It is said now
through `ReadBack` (`components/read-back.ts`): after the readings and the meter were read. When that read fails the card says that the reading was sent and the
state is not confirmed, with a key that reads again. The reading is never sent twice. The same read follows a reading that was taken back.

`MeterCardBase.refresh` answers why it did not read ('' when it did); the card of an electricity meter does not use the answer.
`WaterMeterCard.save` left `tests/announce-after-read-known.json`.

## 2. The settings screen's own chunk is back under its budget
Source bytes, as `unit-diag-tabs-2440.spec.ts` measures them (budget 383,000, not changed):

| | modules | bytes |
|---|---|---|
| v2.82.0 | 30 | 377,669 |
| the 2.83 train, 31eaa88525 | 35 | 404,522 |
| this change | 30 | 370,129 |

What had come in: the shared form of the logos (`shared-rows`, `edit-conflict-box`, `sw-edit-conflict`, LOST-EDITS-REST-B-2830), which the first page needs, and
`wiskey/wiskey-prefs` with `embed-view`, which the entry chunk stopped carrying (ENTRY-BUDGET-2830). What moved out is what only one tab asks the server with:
`api/backup` is fetched when the backups are read, `api/plan-view` when the site's location is read, and `wiskey/wiskey-prefs` after a save. A failed fetch is
said as the failed read it is; after a save it changes nothing, because a WisKey panel that opens later reads the defaults by itself.

## 3. The sensor value check is saved
The check looked for a line of the source that the shared form replaced. It now makes the page's own form (`PRESENCE_FIELDS`, `presenceForm`), chooses a mode and
looks at what goes out: that mode alone, with what it was before, also from a server that does not know the setting. The product was right and did not change.

## Release notes
- עברית: בכרטיס מונה מים, "הקריאה נשמרה" מופיע רק אחרי שהקריאות נטענו מחדש. אם הטעינה נכשלה, הכרטיס אומר זאת ומציע לנסות שוב, בלי לשלוח את הקריאה פעם נוספת.
- English: On the card of a water meter, "The reading was saved" appears only after the readings were loaded again. If they were not, the card says so and offers
  to try again, without sending the reading a second time.

## Tests
A workstation, 2026-12-28, on 31eaa88525 with this change: `unit-announce-after-read-2780`, `unit-diag-tabs-2440`, `unit-settings-rows-2380`,
`unit-settings-split-2640`, `unit-shared-edit-2820` and `unit-fix-fe4-2572-ui`: 57 passed, 4 skipped (pictures, only with `SW_SHOTS_DIR`). The new case of the
water card (`unit-fix-fe4-2572-ui`) lets the read after the save fail: the reading is not said to be saved, the key reads again, and one reading was sent.

Not finished when this was written: types, the build and lint. NOT_RUN: the browser specs of the card and of the settings screen, the full unit set, the full gate.

## For the register
UNIT-REDS-2830, release 2.83. To REVIEW once merged.
