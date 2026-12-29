# INTAKE-LIST-2850 - a waiting request shows the category that is saved on it

Release 2.85. One screen file; no server change, no migration, no new text. The same change as ROLE-LISTS-2850 and FORM-LISTS-2850.

## What was wrong
In the queue of the requests that wait for approval: after a category was picked and then another department was chosen, the category was emptied on the request, as it
should be, but the list showed the first category of the new department. An approval opened the request without a category. Because the list already showed that category,
it could not be picked either without picking another one first.

## The cause and the change
The categories are drawn again by their position, an option that was picked by hand no longer follows its `selected` attribute, and the empty option had no mark at all. All the
options now set the `selected` property against what the list really shows (`live`). What is saved is unchanged. The next request in the queue was not affected: its form
is built again.

## Where
`frontend/src/tickets/intake-queue.ts`.

## Release notes
- עברית: בפניות שמחכות לאישור, אחרי החלפת מחלקה רשימת הקטגוריות מתרוקנת בגלוי, ומראה תמיד את מה שנשמר בפנייה.
- English: In the requests that wait for approval, the category list is visibly emptied after another department is chosen, and always shows what is saved on the request.

## Tests
`frontend/tests/unit-intake-list-2850.spec.ts`. On the code before (bd9ad20dcd, server, 2026-12-28): 1 of 4 failed, as expected ("the category after a pick": shown s1, saved
empty). The change itself: NOT_RUN when this was written.

## For the register
INTAKE-LIST-2850, release 2.85. To REVIEW once merged.
