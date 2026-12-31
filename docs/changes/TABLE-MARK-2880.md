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

## Tests
| What | Result |
|---|---|
| `tests/unit-table-mark-2880.spec.ts`: a row above the marked one, a button in a row, a row that moves, a row that is gone, equal keys, the second page of maintenance with a task open | NOT_RUN |
| The table's own specs: `unit-sw-table`, `unit-a11y-rows-2443`, `unit-audit30b-shared`, `unit-polish4-shared`, `unit-uxfix-rtl` | NOT_RUN |
| 198 specs that open the screens of the 69 files, desktop and tablet | NOT_RUN; planned on the test server after the gate of 2.87 |

How the 198 were chosen: the specs that name a hook of the table itself (44 files), and for the other 25 files the specs that name the screen; these can open the screen without drawing the table. Every file
has at least one spec that runs on a tablet.
