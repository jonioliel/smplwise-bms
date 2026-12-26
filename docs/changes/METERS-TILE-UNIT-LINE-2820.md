# METERS-TILE-UNIT-LINE-2820 - the load of a tile stays on one line in larger letters

Version 2.82. Branch `pilot/METERS-TILE-UNIT-LINE-2820`, on `METERS-DIAGRAM-ALL-2830` (e535de39bd).

A tile of the whole tree of meters shows "kW" beside the load when the tile is wide enough for it in the ordinary letters. In larger letters a long load
("12,345 kW" in a tile of 84 px) broke into two lines and pushed the name of the meter up.

Now the load takes one line. When there is no room for the unit it is not shown, and the number stays whole. The unit is still in the name a screen reader
says, and in the tooltip. `white-space: nowrap` alone would have kept both on the line and let them run over the edge of the tile.

| Test | State |
| --- | --- |
| `frontend/tests/unit-diagram-tile-line-2820.spec.ts` on the code before | NOT_RUN |
| The same on this code | NOT_RUN |
| `frontend/tests/unit-diagram-all-pages-2830.spec.ts` (the sweep), and the accessible names of the diagram | NOT_RUN |
| Types, eslint, `design_ratchet` | NOT_RUN |

## The test runs on the build (26.12)

The first full round of the 2.82 tree (7689dbf6c6) failed this test at the three sizes: "no number in a tile". The gate ran it on the build, and the invented
building it asked for is in the development server only. The build answered with its demonstration meters, which have a counter and no load, and a tile of
such a meter shows a dash. The diagram itself was not wrong.

The test now brings its own answers of the server (twelve invented meters, ten with a load), so it runs on the build, at the three sizes, and skips nothing. A second
test was added: every load the server answered is on the diagram, on a computer, a tablet and a phone.

The first run on the build (0c81bfb2b1, a PC) failed the test of the line at every width: "the number is cut". It measured the box of the text, which is as high
as the font (21 px in a line of 16.8), and it had never run before. Enlarged pictures of tiles of 84 and 110 px, taken at the three sizes, show every digit
whole. Now the drawn letters are measured, and a failure says by how many pixels, on which side.

The second run (092b980064) found no cut number and no second line. It failed on its last line, "there is a width where the unit does not fit": "12,345 kW"
still fits a tile of 84 px in letters of 17 px. Without the CSS of this row the test did not find two lines either, for the same reason.

**Where the fault can appear.** By the code, a load in a tile is 13 px in the classic, bubble, domus and tesla skins and 12.5 px in crystal and in the default tokens. The sizes are fixed
pixels: neither a setting of the product nor the size of a phone, a tablet or a wall changes them. So letters of 20 px, and the two lines this row repairs, are not a state
of the product by itself. They need a device or a browser that enlarges the letters of a page, such as a minimum font size in the browser. The Android app sets no text zoom of its own; what it does with the large letters of the device was not tried on
a real device. The row is a safeguard for that case, not a repair of something an ordinary screen shows. The test measures 13 px (the product), 17 and 20 px.

**The third run (687f3ff2e9) found a fault in the CSS of this row.** In letters of 20 px, "12,345 kW" in tiles of 84 to 92 px kept the unit on the line and showed a part of it.
The digits were whole. The unit could not go to a second line, because `.num` of the meter pages has `white-space: nowrap`. So the description above, "broke into two
lines", was wrong too: before this row the unit ran over the edge of the tile. Now the load of a tile may break at the space before its unit. The test holds the number and the unit against
the line that hides what is outside it, and not against the tile, which is wider: that is how it missed the cut "W" of "123.4 kW", which an enlarged picture shows.

| Test | State |
| --- | --- |
| Every load is on the diagram, on the build, three sizes | PASS 3/3 (687f3ff2e9, before the change of the CSS) |
| One line at every width, on the build, three sizes, letters of 13, 17 and 20 px | FAIL 3/3 on 687f3ff2e9; after the change NOT_RUN |
| The same with `nowrap` again, and without the limit of one line: each must fail | NOT_RUN |
| Types and eslint of the spec | PASS (687f3ff2e9) |
