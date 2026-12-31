# SMALL-LEFTOVERS-2880 - the last row of the meter overview is whole on a wide touch screen

On a 1024 by 768 touch screen with the large capsule look of the tab rows, the overview of meter control drew four rows on a page where only three fit, and the
fourth was cut (15 px in English, on the second page). The table measures how many rows fit, but the page was never allowed to hold fewer than four.

The least of four holds until a page of four rows or fewer was drawn and one of them was still cut; then the page holds the rows that were whole. The least is not dropped
altogether: one tall row at the head of a page would then leave two rows on every page of a tablet. Screens on which four rows or more fit do not change.

Test: `frontend/tests/unit-meters-touch-rows-2880.spec.ts` - Hebrew and English, 1024x768, 1180x820 and 1366x1024 with touch, five looks of the tab rows, two pages and
the view of all the meters at once.
