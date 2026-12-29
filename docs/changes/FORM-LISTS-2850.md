# FORM-LISTS-2850 - more lists of forms show the value of the form

Release 2.85. Five screen files; no server change, no migration, no new text. The same change as ROLE-LISTS-2850, in other forms.

## What was wrong
What was saved was right in all of them; the list could show another value.
- **A new request and the edit of a request:** after another department was chosen the category was empty, and the list could show a category of the new department.
- **A new member of a department:** after another department was chosen nobody was chosen, and the list could show a name.
- **A maintenance task:** after another place was chosen the list of the responsible person or team could show "nobody"; after a checked item was removed, the next one
  could show another kind.
- **The rules of the name mapping:** after a rule was removed, the next one could show another building or kind.

It took two picks by hand in the same list before the change of the options or of the row.

## The cause and the change
Options and rows are drawn again by their position, and an option that was picked by hand no longer follows its `selected` attribute. The options now set the `selected`
property against what the list really shows (`live`). What is saved is unchanged.

## Where
`frontend/src/tickets/ticket-create.ts`, `frontend/src/tickets/ticket-detail.ts`, `frontend/src/tickets/handlers-members.ts`, `frontend/src/maintenance/task-form.ts`,
`frontend/src/screens/mapping-rules.ts`.

## Release notes
- עברית: בפנייה, בהוספת חבר מחלקה, במשימת תחזוקה ובכללי שיוך השמות, הרשימות מראות תמיד את מה שיישמר, גם אחרי החלפת מחלקה או מקום ואחרי מחיקת שורה. בפנייה, אחרי החלפת
  מחלקה הקטגוריה מוצגת כ"ללא קטגוריה" עד שבוחרים.
- English: In a request, a new department member, a maintenance task and the name mapping rules, the lists always show what will be saved, also after another department or
  place is chosen and after a row is removed. In a request, the category shows "No category" after another department is chosen, until one is picked.

## Tests
`frontend/tests/unit-form-lists-2850.spec.ts`. On the code before (5611106b73, server, 2026-12-28): 6 of 7 failed, as expected; the seventh is the case of one pick.
The change itself: NOT_RUN when this was written.

## For the register
FORM-LISTS-2850, release 2.85. To REVIEW once merged.
