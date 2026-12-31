# PAGE-KEEPS-ROW-2880 - the shared lists keep the row a person turned to

For the version after 2.87. Base: `local/SCREEN-FIXES-2880`, which did the same for the shift screens. No migration, no setting, no change of the server, no new text.

## Before
A list with pages kept the number of its page, or went back to page 1, when the screen was turned or the window got another height. The rows a person was looking at were gone.
On the lists of `components/page-fit.ts` that name their rows, a row that came or went at the next reading also sent the reader back to page 1.

## Now
The list remembers the row a person turned to and not the page. In a window of another size it shows the page that holds this row, and turning back shows the page that was there. When rows are gone, the
nearest page is shown, never an empty one. Another filter, tab or search still starts at page 1.

| Shared place | Screens |
|---|---|
| `components/page-fit.ts`: always keeps the place, so the option `keep` is gone. `sync` takes the list a person chose, and apart from it the keys of its rows | Tickets and water alerts (kept the place before too; they now also come back to the page that was there), maintenance lists, reminder log, emergency checklist, external access, presence, multimedia groups, players and screens |
| `customer-card/base.ts` | The customers list, the card of a customer and of a unit, the matching, the accounts, the resident's view, the maintenance stickers |
| `tenants/committee-items-panel.ts` | The values a committee may change |

## Limits
- The place is the position of the row in the list. When a row before it is added or removed, the list moves by that row.
- `customer-card/turnover-dialog.ts` and the tree of `customer-card/place-view.ts` have pages of their own and are not changed here. The other screens that keep a page number are listed in `SCREEN-FIXES-2880.md`.

## Release notes
- עברית: ברשימות עם עמודים, סיבוב המכשיר או שינוי גודל החלון משאירים על המסך את השורה שהסתכלתם עליה: לקוחות, תחזוקה, גישה חיצונית, נוכחות, מולטימדיה וערכים לוועד.
- English: In lists with pages, turning the device or resizing the window keeps the row you were looking at: customers, maintenance, external access, presence, multimedia and the values of a committee.

## Tests
2026-12-31, on the test server with one worker. "Before" is 34506c0e6b with the spec of this branch.

| What | This code | Before |
|---|---|---|
| `tests/unit-page-keeps-row-2880.spec.ts`: one test for each shared place, a reminder that is gone at the next reading, most of the customers gone | 5 passed | 4 failed; "most of the customers are gone" passed, it was right before too |
| eslint of the changed files | passed | |
| tsc of the application | passed | |
| The specs nearest to the changed code (tickets table and list, shared table, customers, committee values, multimedia, external access, presence, alarm, polling): 22 specs | 300 passed, 1 failed: `unit-noscroll-lists-2443` read the old line of the source; its expectation follows the new line now, not run again yet | |
| The spec of this branch after its page got the viewport line, `tsconfig.tests.json`, the screens on a phone size, a real device | NOT_RUN | |
