# RESIDENT-CARD-LOW-PHONE-2850 - the card of a resident is whole on a low phone

Release 2.85, over the 2.83 train. One screen. No migration, no new permission, no new text.

## What was seen
In a unit that has a customer, the card of the resident shares the window with the line of the customer. Where there is little room the card puts its lines on pages,
one line at a time, and the line of the customer closes. In a phone window of 390x620 even that was not enough: the card needs 137 to 141 px and had 117, so the
bottom of the keys that turn its pages was cut. `customer-strip-one-frame-2820.spec.ts` had an exemption for this case.

## The change
A last step in the measure of the card (`tenants/residents-card`), taken only when the card is on pages and one line with the keys of the pages is still higher than
its room: the card gives up its inner air, and the rows of the panel of the unit stand closer (`tenants/tenants-residents`), 4 px between them in place of 12. Nothing
is hidden or made smaller: every key keeps its touch size. In a higher window nothing changes.

## Release notes
- עברית: כרטיס הדייר נראה שלם גם בטלפונים נמוכים יותר מקודם, כולל הכפתורים שמעבירים דף.
- English: The card of a resident is whole on lower phones than before, with the keys that turn its pages.

## Tests
All on the PC, one worker, against a build of the branch. The product code is the head of the fix; only this page came after the runs.
- Before the change, phone: `customer-strip-one-frame-2820.spec.ts` without its exemption, 8 failed as expected (20 to 28 px cut at 390x620).
- After: the whole of `customer-strip-one-frame-2820.spec.ts` at desktop, tablet and phone, 31 passed, 8 skipped by their own size conditions.
- After: `bills-new-number-2800.spec.ts` and `evidence-tenants-residents-2690.spec.ts` at desktop, tablet and phone, 210 passed, 18 skipped by their own size
  conditions.
- `tsc` on the source and on the tests, and eslint on the changed files: clean.

NOT_RUN: the pixel specs, the whole suites and the full gate.

## Open
- At 360x620 the residents of the unit stand in two rows: the card needs 156 px and has 91 (before: 168 and 67), so it is still cut there. It needs another
  layout, not less air.
- At 390 wide a window lower than about 610 px is not covered: at 586 about 20 px are still cut. The loop of heights in the first test therefore starts at a
  screen of 484 px in place of 460.

## For the register
RESIDENT-CARD-LOW-PHONE-2850, release 2.85. To REVIEW once merged. Test: `customer-strip-one-frame-2820.spec.ts`; its exemption for a low phone is gone.
