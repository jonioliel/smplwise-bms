# SUBAREA-STATE-2860 - the row of a sub-area says whether something in it is on

2.86 row. Asked for by the owner on 30.12, after he divided a floor in 2.85.0. Made on the train itself.

## 1. Why

The row of a sub-area on the home screen showed the number of the lights that are on, and nothing else. On a floor of switches and air
conditioners without one light the row stayed empty, also while the header of the floor said that a third of its switches were on.

## 2. What changed

- a dot before the name, as on the row of a room: warm when a light, a switch, a cover, an air conditioner, a heater or a screen in the sub-area is on, grey when none is. In the card, in the tiles and in the tree
- in the card and in the tiles, the number that is on out of all, for every kind, in the kinds and the order of the header of the floor
- the tree keeps the number of the lights beside the dot: it has no room for more

No change on the server: the numbers of the rooms were in the answer already.

## 3. Tests

`frontend/tests/unit-subarea-state-2860.spec.ts`: cards, tiles, the tree, and a phone with five kinds at once.
