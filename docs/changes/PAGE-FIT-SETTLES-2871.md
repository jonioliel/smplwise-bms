# PAGE-FIT-SETTLES-2871 - the measured pages always come to rest

Status: development, not merged. A fix on top of the train of 2.87.1 (39797b1652) for a fault that PAGE-KEEPS-ROW-2880 brought in; 2.87 is not affected.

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
seen, and on a laptop (1366x768) no row is whole. The layout of that screen is the same as before this fix. The tests here check only that the list comes to rest; they do not cover this, and the cases of
those two windows say so in their name. Follow-up: EXTERNAL-LIST-ROOM-2880.

## Tests
On the workstation. "Before" is the page-fit code of 2.87.1.
| What | This code | Before |
|---|---|---|
| `unit-page-settles-2871`, external access, five windows, 2 or 8 waiting (10) | 10 passed | the desktop with 2 waiting never came to rest; the run was stopped by its time limit at the upright tablet, the last three cases did not run |
| `unit-page-settles-2871`, a bare list (3) and a bar that opens and closes (2) | NOT_RUN on the final commit | 4 of the 5 failed |
| `evidence-secfix2-295` | NOT_RUN (the local server did not come up in time) | failed, reported by the release train |
| `unit-page-keeps-row-2880`, desktop, tablet, phone | NOT_RUN | |
| types, eslint | NOT_RUN | |
