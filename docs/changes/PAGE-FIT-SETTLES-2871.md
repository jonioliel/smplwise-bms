# PAGE-FIT-SETTLES-2871 - the measured pages always come to rest

Status: development, not merged. A fix on top of the train of 2.87.1 (39797b1652). The weakness is older: in 2.87 a list built this way does not come to rest either, but no screen was seen to
hang there. PAGE-KEEPS-ROW-2880 brought it to a real screen, the external access.

## What was wrong
On the external access screen, with technicians that wait for a decision and more than one page of grants, the list went on drawing itself for ever.
- The panel of those technicians can shrink, and so can the card of the list, each by its own content. The list was therefore one height with all its rows drawn and another with one page of them.
- When a drawn page did not fit, the pages were cut again from every row, twice at most (`components/page-fit.ts`). Before PAGE-KEEPS-ROW-2880 only the table of the tickets did that; the other screens split the page.
- Every change of the height set that count back to zero, so "twice at most" never came.

## What was changed
- `components/page-fit.ts`: a height that the list already had since it was last at rest, in a window of the same size, is not measured again. A list whose height follows its rows goes between the same few
  heights, so it always comes to rest. A turned screen, or a bar that opens and closes, is measured every time as before: a rest, or another window, forgets the heights. Heights that came back too fast for a rest
  are measured once more at the end, so the pages are those of the room that stayed.

## Known limit, not touched here
In a low window the panel of the technicians that wait leaves the list of external access less room than one row: on a tablet on its side (1024x768) with eight of them the list is 6 pixels high and no row is
seen, and on a laptop (1366x768) no row is whole. It is the same in 2.87, to the pixel, and this fix does not change it. The tests here check only that the list comes to rest; they do not cover this, and the cases of
those two windows say so in their name. Follow-up: EXTERNAL-LIST-ROOM-2880.

## Tests
"Now" is e6b03cffbf, the code and the test of this branch; what came after it is only this document. On the test server, unless it says otherwise.
| What | Now | 2.87.1 (39797b1652) | 2.87 |
|---|---|---|---|
| `unit-page-settles-2871` (15) | 15 passed | 6 passed, 9 failed, every one of them because the list never came to rest: 4 with the lists built for the test, 5 of external access (desktop, laptop, a tablet on its side) | 11 passed, 4 failed: the lists built for the test; every external access case passed |
| `evidence-secfix2-295`, desktop and phone, each case three times | 36 passed | failed in the round of the train | passed in its release check |
| `unit-page-keeps-row-2880`, desktop, tablet, phone | 18 passed | | |
| eslint of the two files, workstation | clean | | |
| types with the tests | clean on the merged train 8ab9c7b6ac, which holds this branch, as its release round reports; not finished on the branch alone (memory, then time) | | |
| waits in the test, workstation | 0 findings | | |
