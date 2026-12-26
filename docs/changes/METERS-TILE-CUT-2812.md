# METERS-TILE-CUT-2812 - a number on a tile of meter control is never cut

Electricity, the page of meter control, the tiles. Version 2.81.2. Branch `pilot/METERS-TILE-CUT-2812` on `5ae1e35908` (2.81.1). Screen only: no server code, no migration, no package, no shared
component.

## 1. What was wrong

A tile that had no room for its number and its unit hid what did not fit, and in Hebrew that was the first digit: a use today of 107,288 kWh was read as 7,288, and a load of 112.5 kW as 12.5. The list
beside the tiles, the page of the meter and the bills were right.

## 2. What it does now

- **The number is whole.** Its unit gives way when there is no room for both; the line under the tiles says the unit too. The unit goes
  to a second line that the tile hides, and that line stands half a letter lower than the number, so nothing of it is left in sight.
- A number of seven characters and more is written smaller, and of nine and more smaller again.
- **How many meters of a sum were counted** (7/8) moved from beside the number to beside the name, which ends with dots before it. Beside the number it would have given way as well, and a partial sum
  would look like a whole one.

Everything is in `frontend/src/meter-control/overview.ts`.

## 3. The test

`tests/unit-meters-tile-cut-2812.spec.ts` measures the text of every number, and of every mark of a partial sum, on every page of the tiles, against the tile and whatever hides between them: four kinds of
values, at 1440x900, 1024x768 and 768x1024, in Hebrew and in English. It asks that a number of six digits, 112.5 and a mark of a partial sum were among them. **A phone (390x844) has a list in place of the
tiles;** there it measures the numbers of the list, which were right before too, so on a phone the test passes on the old code as well.

No baseline image of the gate shows this page.

## 4. What ran

| Check | At | Result |
| --- | --- | --- |
| `unit-meters-tile-cut-2812.spec.ts` | `b017857eec` | 7 passed, 1 not measured: the desktop in Hebrew was the first page of a cold development server and did not open in ten minutes. Every page of the tiles at the other sizes, 349 numbers each |
| The desktop in Hebrew again, after the page was opened once to warm the server | `7f7b479c58` | passed |
| The same on the old screen | `overview.ts` of `5ae1e35908` | 6 failed as they should, all the tiles: in Hebrew the number is cut, in English the mark of the partial sum. The 2 of the phone passed |
| `unit-virtual-meters-pages-2810.spec.ts`, the test of the tiles | `b017857eec` | passed |
| ESLint on the changed files (merged tree of 2.81.2) | `7f7b479c58` | clean |
| Types of the product and of the tests | `5ebb3b7db7` | clean. Before it the merged tree had one error in the test, which that commit mends |
| Merge with the electricity diagram (`fe91e24722`), tried without writing it | `b017857eec` | clean |
| `unit-meters-tile-cut-2812.spec.ts` on the test server, on the merged tree of 2.81.2 | `d729455d77` | 24 of 24 passed |
| `unit-meters-a11y-extreme-2800.spec.ts` on the test server, on the same tree | `d729455d77` | **4 failed.** On a tablet the top edge of a unit that had given way was still in sight in the tile, a pixel or more, and the test counts that as a cut text |
| Both files again on the test server, with the mend (`5adb297012`, one line: `row-gap` in the number of a tile) | `4fcf8449d0` | 34 passed, 0 failed |

The test was not changed for the mend. The runs on the test server are of whoever builds the merged tree of 2.81.2. ESLint and the types were not run again after that one line of style.

## 5. Release notes

- **עברית:** בבקרת המונים, בתצוגת האריחים, מספר גדול מוצג תמיד במלואו. קודם הספרה הראשונה יכלה להיחתך באריח צר.
- **English:** In meter control, in the view of tiles, a large number is always shown whole. Before, a narrow tile could cut its first digit.
