# FLOOR-LISTS-2850 - the lists of the plan editor show the selected item as it is saved

Release 2.85. One screen file; no server change, no migration, no new text. The same change as ROLE-LISTS-2850, FORM-LISTS-2850 and INTAKE-LIST-2850.

## What was wrong
What was saved was right; the list in the panel of the selected item could show another value.
- **Two items changed, then back to the first one:** the kind of a wall, the opening direction of a door and the kind of a connector showed the value of the other item.
- **An undo or a redo:** the kind of a wall kept the value from before the undo, or did not follow the redo.

A value that the list already showed could not be picked either, without picking another one first.

## The cause and the change
One panel serves every wall, opening, object and connector, so its lists stay while the item changes, and an option that was picked by hand no longer follows its `selected`
attribute. The options of the lists that show the selected item now set the `selected` property against what the list really shows (`live`): the kind of a wall, its level, the
tint, operation and entity of a glass panel, the kind, direction and hinge of an opening, the level and level parameters of an object, the turn, kind, levels and target of a
connector, the colour of a circuit. What is saved is unchanged. The lists of the drawing settings, the grid step and the dialog of an own item do not follow a selected item and
are unchanged.

## Where
`frontend/src/screens/plan-studio-panel.ts`.

## Release notes
- עברית: בעורך תוכנית הקומה, הרשימות של הקיר, הפתח או המחבר שנבחר מראות תמיד את מה ששמור, גם במעבר בין פריטים ואחרי ביטול או ביצוע חוזר של פעולה.
- English: In the floor plan editor, the lists of the selected wall, opening or connector always show what is saved, also when you move between items and after an undo or a redo.

## Tests
`frontend/tests/unit-floor-lists-2850.spec.ts`: the product's own panel, edits and autosave; the editor around them is a stand-in. Proved there: the kind of a wall, the direction
of a door, the kind of a connector. The other lists have the same writing and the same change, without a test of their own.
On the workstation, 2026-12-28: on the code before (91cb07d96b) 5 of 6 failed, as expected; with the change 6 of 6, and with the eight unit files that read this panel 91 passed.
`tsc` of the application passed. NOT_RUN when this was written: `tsc` of the tests, eslint, and the browser files of the plan editor (evidence-plan-studio*, evidence-plan-glass*),
which need a backend.

## For the register
FLOOR-LISTS-2850, release 2.85. To REVIEW once merged.
