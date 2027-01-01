# SMALL-LEFTOVERS-2880 - the last row of the meter overview is whole on a wide touch screen

On a 1024 by 768 touch screen with the large capsule look of the tab rows, the overview of meter control drew four rows on a page where only three fit, and the
fourth was cut (15 px in English, on the second page). The table measures how many rows fit, but the page was never allowed to hold fewer than four.

The least of four holds until a page of four rows or fewer was drawn and one of them was still cut; then the page holds the rows that were whole. The least is not dropped
altogether: one tall row at the head of a page would then leave two rows on every page of a tablet. Screens on which four rows or more fit do not change.

Test: `frontend/tests/unit-meters-touch-rows-2880.spec.ts` - Hebrew and English, 1024x768, 1180x820 and 1366x1024 with touch, five looks of the tab rows, two pages and
the view of all the meters at once.

## A name that nobody can see

A name that holds only signs with nothing to see (direction and control signs, letters that only fill a place, the empty braille cell) is no name. The route of the names already
refused direction and control signs for our own name; it now covers the other signs, and `map_name`, the name the map had, too. The answer is the one of an empty name; a room of the
map may have none, so there it is kept as empty. A real name with direction signs in it is taken: the map keeps it as it was written, our own name is kept without them, as before.
The editor of the map itself is not changed.

Tests: `test_place_names_2860.py`.

## The electricity diagram on a tablet held upright, in English

With several pages of the tree, the link "Change" was squeezed by 3 px and stood out of the page on a computer whose fonts are wider. The link now keeps its width and the words beside it
are cut instead. Nothing else in the row changes.

Test: `frontend/tests/unit-meters-width-pages-2820.spec.ts` (upright, English), which failed on this computer before the change.

## Wording for the next CHANGELOG (proposal; the CHANGELOG itself is not edited here)

The line "חלק מהמשפטים החדשים עוד לא תורגמו לערבית ולרוסית, ומוצגים שם בעברית" under the known limits of 2.85.0 and 2.86.0 is not accurate: the system itself is offered in Hebrew and
English only, and the pages that do offer Arabic and Russian have every sentence. For the known limits of the next version:

- המערכת עצמה מוצעת בעברית ובאנגלית. ערבית ורוסית מוצעות בדפים שנפתחים מקישור, למשל דף הדיירים, דפי הספקים ודף הדיווח מהמדבקה. התרגום שם ראשוני, ועוד לא נבדק בידי דובר שפת אם. הודעות שהשרת כותב לדיירים הן בעברית ובאנגלית בלבד. - The system itself is offered in Hebrew and English. Arabic and Russian are offered on the pages that open from a link, such as the residents' page, the vendors' pages and the page of the report sticker. The translation there is a first one, not yet checked by a native speaker. Messages that the server writes to residents are in Hebrew and English only.
