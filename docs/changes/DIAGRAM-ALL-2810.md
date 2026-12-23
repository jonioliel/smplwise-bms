# DIAGRAM-ALL-2810 - the electrical diagram with the whole tree on the screen (MOCKUP)

Status: a mockup, behind the development flag, for the owner to look at. It is not part of any version and this branch is not merged. Product code starts only
after his approval.

## The question

The diagram of today opens on the main meter and one board. In a building of 118 meters that is eleven boxes on a computer and three on a phone, and the rest
appears after presses. The meters nobody placed are a number in a line at the bottom. Nothing is broken, and still a person who has just built a tree does not
see it.

## What the mockup shows

`?mockup=meters` is today, `?mockup=meters-all` is after, both in the development server only, on the same invented building (`&data=tower`, `tower300`, `deep`,
`mains`, `names`, `unplaced`, `none`; every name and number in them is made up).

- **The whole tree at once** (computer, tablet). A meter that feeds others spans everything it feeds, its line hangs under it, and the line down to each board is
  as thick as its load, as in the diagram of today. The meters at the bottom stand in columns under their board. The size of the boxes comes from the size of
  the screen, so 118 meters are on it with no scrolling; a tree that does not fit is cut between its boards into pages, and each page keeps the way up.
- **A phone** opens with every board already there. A floor opens in its place, four meters beside each other, and what does not fit beside it steps aside.
- **"Not placed yet"**: a box of its own outside the tree, with the number, the list and, for whoever may, the way to place them.
- **A board that does not report** says so and since when, and in the line below it that the meters under it are measured, with their sum. The board above it
  counts that sum in its difference, so one silent board does not raise a second alert on the board above.
- **"Whole tree / One board"**: the diagram of today stays as it is, one press away.

## Where

`frontend/src/mockup-diagram/`: `flag.ts`, `forest.ts` (where every meter stands, no DOM), `whole.ts` (computer and tablet), `phone.ts`, `leaf.ts`, `words.ts`,
`tower.ts` (the invented buildings). Touched for the flag only: `meter-control/control-page.ts`, `boot.ts`, `building.ts`, `fixtures.ts`, `rules.ts`.
Pictures: `frontend/tests/evidence-mockup-diagram-all-2810.spec.ts` with `frontend/vite.mockup.config.ts`; it also checks that nothing is cut, that nothing
scrolls, and that all 89 placed meters and the 29 others of the tower are on the screen.
