# ROLE-LISTS-2850 - a list whose options change shows the value of the form

Release 2.85. Four screen files; no server change, no migration, no new text.

## What was wrong
- **An event of the shift, "who handles it":** with ten people or more on shift this is a list. After another team was chosen the form was empty, and the list showed
  somebody of the new team. The event was saved with nobody.
- **The place in three user forms:** the display could be of another line after the list became shorter and two lines had been picked before. What was saved was always
  what the person had picked.

## The cause and the change
The options are drawn again by their position, and an option that was picked by hand no longer follows its `selected` attribute. The options now set the `selected`
property against what the list really shows (`live`), and "not chosen" in the list of the event is marked as well. A value that is no longer offered is empty in the
list and waits for a pick, as before.

## Where
`frontend/src/shift/event-dialog.ts`, `frontend/src/screens/system-access.ts`, `frontend/src/screens/system-local-users.ts`, `frontend/src/screens/system-ha-users.ts`.

## Release notes
- עברית: באירוע משמרת, אחרי החלפת צוות הרשימה "מי מטפל" מראה "לא נבחר" עד שבוחרים, ולא שם של מישהו שלא יישמר. גם רשימות המקום בטפסים של המשתמשים מראות תמיד את מה שיישמר.
- English: In a shift event, after another team is chosen the "who handles it" list shows "not chosen" until somebody is picked, and not a name that will not be saved.
  The place lists in the user forms also always show what will be saved.

## Tests
`frontend/tests/unit-role-lists-2850.spec.ts`. On the code before (1514023a51, server, 2026-12-28): the event and the two-pick case of three forms failed, as expected.
The fourth form was not reached there, because of a wrong name in the test. The change itself: NOT_RUN when this was written.

## For the register
ROLE-LISTS-2850, release 2.85. To REVIEW once merged.
