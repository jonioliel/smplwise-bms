# FLOOR-MAP-UNITS-REST-2850 - the payments' picture reads every unit's number too

For 2.85, on top of FLOOR-MAP-UNIT-NUMBERS-2850. Frontend only: no route, no setting, no new text.

## The fault

`tenants-payments-picture` drew its floors as the residents' picture did, with the same cut: a floor of 12 units showed "40" and "41" in English and "01" to "12" in Hebrew, and the dashes of an exempt unit stood on its number.

## The change

- `tenants/floor-fit.ts` holds what both pictures share: the styles of a floor and its cells, and the measuring. The rule itself stays in `tenants/floor-cells.ts`. Both pictures use it, and neither has a copy.
- The payments' picture shows its numbers by that rule, and the dashes are drawn around the cell. The colours, the corner mark of a late unit, the cell's name and what a press does are as they were.
- Both pictures: in a high building the floors are lower than a line of text, and the floors' own numbers were cut in half. The numbers of the floors and of the units now stand in the middle of their cell, whole. The corner mark of a late
  unit is smaller in such a floor, so it does not cover the number. In a cell of 24 px or more it is as it was.

## Tests

`frontend/tests/unit-floor-map-numbers-2850.spec.ts` runs the same checks on both pictures, in both directions, at desktop, tablet and phone width, and a building of 24 floors in a low picture.
