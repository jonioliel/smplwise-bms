# PAGE-ACCESS-SELECT-2830 - on the page access screen the list shows the choice that is applied

Release 2.83. One screen file; no server change, no migration, no new text.

## What was seen
- **The ready templates, on a phone:** after a template was chosen the list went on showing the choice before it. On a tablet and a desktop the templates are
  buttons and always showed the right one.
- **The home page, on every size:** save a home page, choose another one and press "Cancel": the list stayed on the one that was cancelled.

## The cause
The options marked the current value with the `selected` attribute. That is only the default of an option: once somebody picked an option by hand, the browser
no longer reads its attribute. The options now set the `selected` property, which always counts.

## Where
`frontend/src/page-access/page-access-screen.ts`: the home page, the ready templates, and the list of people and roles at the top, which is written the same way.
The same pattern in the other screens is SELECT-SELECTED-2850, release 2.85.

## Release notes
- עברית: במסך "גישה לדפים", הרשימות של דף הבית ושל התבניות המוכנות (בטלפון) מציגות תמיד את הבחירה שהוחלה, גם אחרי ביטול וגם אחרי בחירה נוספת.
- English: On the "Page access" screen, the lists of the home page and of the ready templates (on a phone) always show the choice that is applied, also after a
  cancel and after another choice.

## Tests
A workstation, 2026-12-28:

| What | Result |
|---|---|
| `page-access-select-2830.spec.ts` on the code before (31eaa88525), desktop and phone | 3 failed as expected: the home page after a cancel on both, the templates on a phone |
| `page-access-select-2830.spec.ts` on the change, three sizes | 4 passed, 2 skipped (the list of templates is on a phone only) |
| `page-access-screen-2770.spec.ts`, three sizes | 75 passed, on the same screen file together with the 19 other files of SELECT-SELECTED-2850 |
| Types of the application and of the tests, lint of the screen file | passed, on the same tree of SELECT-SELECTED-2850 |

Not finished on this branch alone when this was written: `page-access-screen-2770.spec.ts`, types and lint. NOT_RUN: the full gate, a real installation.

## For the register
PAGE-ACCESS-SELECT-2830, release 2.83. To REVIEW once merged.
