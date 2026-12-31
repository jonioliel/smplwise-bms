# TABLE-MARK-2880 - the mark of the keyboard in the shared table belongs to an item

Base: `local/PAGE-KEEPS-ROW-2880`. One component, `components/sw-table.ts`, which 69 files draw. No migration, no setting, no new text.
**It goes into a version only after the screens that use the table ran on a tablet and on a desktop** (the rule for a shared component; decided on 2026-12-31).

## Before
The rows were drawn by their place. When a new item came in at the head of a list that is read again by itself, the element that had the focus was filled with another item: the ring was on that one, Enter
opened it, and a button in the row acted on it.

## Now
- A row that is drawn again is the same element, wherever it is in the list. The focus stays with its item, and so does a button inside the row.
- A row that moves in the list loses the focus on the way; it gets it back.
- A marked row that is gone, or is on another page now, leaves no mark. No other row takes it.
- Rows with one key, or without a key, are told apart by their order, so they are drawn as before.

What can look different: a row keeps its element when the list is sorted or filtered, so an open control or a transition inside a cell moves with its item.

## Found on the way, not changed
The first page of a paged table can be one row short until the list changes. `PageFit` measures the rows while the table still rises into its place (`sw-enter`, 6px in 220 to 240 ms), so a last row that fits by
less than 6px is not counted; the next reading measures again and counts it. The reader of the second page may then find that row on the first page. Measured on maintenance, 30 window heights on each of five
screen densities: 2 or 3 of 30. The measuring and the rise are the same in the code before this branch. Also: a row that fits by a pixel can come and go on a phone's density while a task is open; the cause is not known.

## Tests
| What | Result |
|---|---|
| `tests/unit-table-mark-2880.spec.ts`: a row above the marked one, a button in a row, a row that moves, a row that is gone, equal keys, the second page of maintenance with a task open | 6 passed on each of the desktop, tablet and phone sizes, four times each. On the code before 5 of the 6 failed, on the marked row (equal keys passed, they were right before too) |
| The table's own specs: `unit-sw-table`, `unit-a11y-rows-2443`, `unit-audit30b-shared`, `unit-polish4-shared`, `unit-uxfix-rtl` | passed, together with SCREEN-FIXES-2880 and PAGE-KEEPS-ROW-2880 |
| 316 specs, desktop and tablet, on the test server: the 198 that open the screens of the 69 files, and those of the users of `page-fit.ts`; together with SCREEN-FIXES-2880 and PAGE-KEEPS-ROW-2880 | 6 failed tests, all of them in the code before too, with the same values: `meter-sum-settings-2800` on the desktop (the page ends at 925 of 900 pixels) and `unit-meter-control-pages-2780` on the tablet (five times: no chart on the page of a meter). All the others that ran passed. 37 of the files run nothing on these two sizes: pictures on request, a live server, or the phone only: NOT_RUN |
| A real device | NOT_RUN |

How the 198 were chosen: the specs that name a hook of the table itself (44 files), and for the other 25 files the specs that name the screen; these can open the screen without drawing the table. Every file
has at least one spec that runs on a tablet.
