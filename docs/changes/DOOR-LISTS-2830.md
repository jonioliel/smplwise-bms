# DOOR-LISTS-2830 - the lists of a door panel show the value of the form

One screen file; no server change, no migration, no new text.

## The change
In the emergency panel of the doors, the two lists of the form set the `selected` property of their options against what the list really shows (`live`), as in
HOLIDAY-KIND-2830. After a save the place that was chosen stays chosen while it is still offered, and the person is empty. How the panel opens is unchanged.

## Where
`frontend/src/door-windows/emergency-grants.ts`.

## Release notes
- עברית: בחלון החירום של הדלתות, אחרי שמירה המקום שנבחר נשאר והאדם מתרוקן, כך שנוח להמשיך לאדם הבא.
- English: In the emergency panel of the doors, after a save the chosen place stays and the person is empty, ready for the next one.

## Tests
`frontend/tests/unit-door-lists-2830.spec.ts`, on a workstation, 2026-12-28: 3 of 4 failed on the code before, as expected; 4 passed on the change.

## For the register
DOOR-LISTS-2830. To REVIEW once merged.
