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

The first run on the build (0c81bfb2b1, a PC) passed the second test at the three sizes and failed the first at every width, with one reason: "the number is
cut". It measured the box of the text, which is as high as the font and is expected to be higher than a line of 1.2, and it had never run before. Now the
drawn letters are measured, and a failure says by how many pixels, on which side.

| Test | State |
| --- | --- |
| Every load is on the diagram, on the build, three sizes | PASS 3/3 (0c81bfb2b1) |
| One line at every width, on the build, three sizes, measured by the drawn letters | NOT_RUN |
| The same without the limit of one line in the CSS (it must fail) | NOT_RUN |
