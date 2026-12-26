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
