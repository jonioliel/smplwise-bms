# FLOOR-MAP-UNIT-NUMBERS-2850 - every unit's number in the building's picture is read

For 2.85. Frontend only: no route, no setting, no new text.

## The fault

In the residents' picture of the building (`tenants-residents-picture`, also on the customer card) the units of a floor share its width, and the number was cut by the edge of its cell. With 12 units a floor and a picture of about 240 px:

- In English the end was cut: 401 to 412 were drawn as "40" and "41".
- In Hebrew the beginning was cut, so 401 to 412 looked like 01 to 12. That was no short form, it was the same cut from the other side.
- The dashes of a unit that nobody can reach stood inside the cell, on the number.

## The change

`tenants/floor-cells.ts` decides for each floor, by the measured width of its numbers, in this order:

1. The whole numbers, in one line.
2. The numbers without the beginning that all the numbers of the floor share (401 to 412: 01 to 12), in one line. At least two characters of the longest number stay, and two different numbers never become the same text.
3. More lines of cells in the same floor, up to four, whole and then short. The floor takes more of the picture's height. The picture still does not scroll.
4. When the picture is too low for lines (a cell under 14 px), a floor whose numbers have no room is drawn without them. The colours stay, and the floor's list beside the picture says the numbers.

The cell's accessible name and its title always say the whole number. The dashes are drawn around the cell. A label of more than five characters is a name: it ends with an ellipsis and does not decide for its floor.

## Known limits

- Two floors of one picture may differ: whole numbers in one, short ones in the next.
- `tenants/payments-picture.ts` has the same cells and the same cut: FLOOR-MAP-UNITS-REST-2850.

## Tests

`frontend/tests/unit-floor-map-numbers-2850.spec.ts`: floors of 4, 6, 8, 12 and 16 units, with 401, 1204 and A12, in both directions, at desktop, tablet and phone width; a building of 24 floors; the short form by itself.
