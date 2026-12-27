# LIST-FIT-REST-2830 - the list of the camera wall and the cards of the stations hold whole rows, for rows of any height

Branch `pilot/LIST-FIT-REST-2830`. Version 2.83. Interface only: no server change, no migration, no new text.

Two screens turn pages in place of scrolling and count what fits from what is drawn.

## 1. The causes

| Screen | What happened | When |
|---|---|---|
| Camera wall, list view | The count followed the height of the first row alone. Which row is the first follows from the count, so it could go up and down for ever and hold the browser; when it stayed, higher rows below a short first one were cut. | 600 to 767 px wide, where a row is a stack of lines and a long floor name takes several of them (the name of a camera is always one line); from the second page on |
| Camera wall, list view | At least three rows were drawn, also in a room of one or two. The box does not scroll, so the rows without room were cut on every page. | A low window: a phone on its side |
| Stations, cards | After the window changed its size only the cards of the open page were measured. A page of higher cards (more doors) scrolled. | Wider than 1100 px, stations with different numbers of doors |

## 2. The change

- The wall list takes the shared rule of `components/fit-rows.ts` (`fitRows`): the first row is a promise, and a page that was cut all the same lowers the count.
  The lowest count holds until the box is higher, or other cameras or another width come. It can only go down, so it always settles. The rows are measured after the
  table drew them, not before.
- The first guess, before anything was drawn, is one row at least.
- The stations remember the height of every card that was drawn at this width (`fitCards`), also of the pages that are not open. The highest decides.
- A card that grows in its place (a call, the answer of a door) does not change the pages: the card must not leave the screen under the hand. Then the box scrolls, as before.
- When the count changes, the page moves with its first item (`pageAfter`): nothing before it is passed over. An item may stand on two pages on the way.

Rows of one height are counted as before, so the screens of a desktop, a tablet at 1024 x 768 and an upright phone should look the same.

A window lower than one row still cuts that row in the wall list, and the cards of the stations still scroll when one card alone is higher than its box (six doors at 1280 x 720).

## 3. Tests

- `tests/unit-list-fit-2830.spec.ts`: the counts without a browser, thousands of lists of random heights.
- `tests/list-cards-fit-2830.spec.ts`: the drawn screens, page by page, at eight sizes, and the stations after the window changed. It sets its own sizes and runs in the
  `desktop` project only.
- `tests/unit-camwall-redesign-2630.spec.ts` expected three rows in a room of one. It is now one.

Status on the workstation, 27.12:

- `unit-list-fit-2830`, `unit-camwall-redesign-2630` and the other unit files of the two screens: 406 passed. Types and lint of the source: clean. The code did not change after that (one comment).
- By calculation the old rule never settled in 21 of 505 combinations of a room and a page.
- `list-cards-fit-2830` ran once on the new code: 16 passed, 17 failed. In all 17 the test asked for something that was not so: the long names it gave were names of
  cameras, which are one line, so the rows had one height (8); the cards of one row are as high as its highest (5); one card alone was higher than its box (4).
  No page changed its number of rows, and nothing froze. The test now gives long floor names, and it was NOT_RUN since.
- NOT_RUN: the drawn screens on the code before the fix, so the endless count was not seen in a browser; every picture and layout test.
