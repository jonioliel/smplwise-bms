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

## Tickets: the marked ticket stays the same ticket
Proven on 2026-12-31: on the code before, the test fails at Enter alone. The mark was on ticket k31, a new ticket came in, and Enter opened k32. With this branch it opens k31.

When a new ticket came in at the head of the list, every row moved by one, and the mark of the keyboard stayed at its number: the ring was on the right ticket, and Enter and Space acted on the ticket
above it. The table is read again every 20 seconds, so this happened on every page. `screens/tickets-table.ts` finds the marked row again by its ticket. A marked row that leaves the page loses the mark.
What was chosen (the check boxes) and what is open in the drawer was already kept by its ticket.

The shared table (`components/sw-table.ts`) has the same fault, and there the ring itself passes to another item. Its fix is a branch of its own, `local/TABLE-MARK-2880`: it goes into a version only after
the screens that use the table ran on a tablet and on a desktop.

## Limits
- The place is the position of the row in the list. When a row before it is added or removed, the list moves by that row.
- `customer-card/turnover-dialog.ts` and the tree of `customer-card/place-view.ts` have pages of their own and are not changed here. The other screens that keep a page number are listed in `SCREEN-FIXES-2880.md`.

## Release notes
- עברית: ברשימות עם עמודים, סיבוב המכשיר או שינוי גודל החלון משאירים על המסך את השורה שהסתכלתם עליה: לקוחות, תחזוקה, גישה חיצונית, נוכחות, מולטימדיה וערכים לוועד.
- English: In lists with pages, turning the device or resizing the window keeps the row you were looking at: customers, maintenance, external access, presence, multimedia and the values of a committee.

## The rest of the screens that keep a page number: a plan, from reading the code
Not in this change. Decided on 2026-12-31: lines 1, 2 and 3 in the next branch, which starts when this one is approved; line 4 as written here; line 5 not now. One test for each line.

| Shared place | Screens | What to change |
|---|---|---|
| 1. A small class `KeepRow` next to `pageAfter` (`components/fit-rows.ts`): the row turned to, `page(per, count)`, `go(page, per)`, `reset()` | `arx/arx-support.ts`, `screens/infra-temperature.ts`, `screens/system-devices.ts`, `virtual-meters/page.ts`, `tenants/tenants-payments.ts` (attention), `page-access/recorders.ts`, `tenants/structure-types.ts`, `tenants/unit-types.ts`, `tenants/tenants-documents.ts` (its rows are read from the server page by page: the row turned to has to be read first) | Each has its own `page` and `slice` of equal pages; the field becomes a `KeepRow`. The three lists that did it by hand (this change and the shift screens) can use it too |
| 2. `components/grid-fit.ts` | The sensors of `screens/security-alarm.ts`, its only user | `reset()` keeps the place, as `PageFit` does now; `sync` takes the keys apart from the filter |
| 3. The pages of `screens/devices-automations.ts` and `devices-schedules.ts` | These two | The same `fitRows` and `page` in both. The size of a page is a setting, and a window that is measured again starts from it. `KeepRow` fits; the reset of the long-lists setting stays |
| 4. The page in the address: `meter-control/alerts.ts`, `overview.ts`, `diagram.ts`, `whole.ts`, `whole-phone.ts` | Five screens of one area | The number of the page stays in the address, so a link to a page still works, and the row is remembered beside it |
| 5. Pages of unequal size | `screens/devices-area.ts` (bands), `page-access/page-tree.ts`, `customer-card/place-view.ts` and the tree of `overview.ts` | No shared place. Each needs its own key: the first card, page or floor of the sheet |

## Tests
2026-12-31, on the test server with one worker. "Before" is 34506c0e6b with the spec of this branch.

| What | This code | Before |
|---|---|---|
| `tests/unit-page-keeps-row-2880.spec.ts`: one test for each shared place, a reminder that is gone at the next reading, most of the customers gone | 5 passed; on the phone and tablet sizes too | 4 failed; "most of the customers are gone" passed, it was right before too |
| eslint of the changed files | passed | |
| tsc of the application | passed | |
| The specs nearest to the changed code (tickets table and list, shared table, customers, committee values, multimedia, external access, presence, alarm, polling): 22 specs | 300 passed, 1 failed: `unit-noscroll-lists-2443` read the old line of the source; its expectation follows the new line now, and it passed (3 tests) | |
| A new ticket at the head of the list, in the same spec | passed; on the phone and tablet sizes too | failed: Enter opened the ticket beside the marked one |
| tsc of all the specs and the sources they import (`tsconfig.tests.json`), on the PC | passed | |
| 316 specs, desktop and tablet, on the test server, together with SCREEN-FIXES-2880 and TABLE-MARK-2880 | 6 failed tests, all of them in the code before too, with the same values: `meter-sum-settings-2800` on the desktop (the page ends at 925 of 900 pixels) and `unit-meter-control-pages-2780` on the tablet (five times: no chart on the page of a meter). All the others that ran passed. 37 of the files run nothing on these two sizes: pictures on request, a live server, or the phone only: NOT_RUN | the same 6 failed |
| A real device | NOT_RUN | |
