# PAGER-TOUCH-2850 - the keys that turn the pages of a list have the size a finger needs

Release 2.85, over the draft train. One shared component, `sw-pager`, that every paged list uses. No migration, no new permission, no new text.

## What was seen
`layout-electricity.spec.ts` fell on the draft of 2.85: since BILLS-LIST-GUESS-2850 a page of the electricity bills holds 10 of the 12 bills of the demo, so the keys that turn the pages are drawn, and
they are smaller than the least size the product keeps. The keys are the same in the published 2.83.1, where the spec met no second page. Measured on both, 29.12.2026:

| | the four skins | the least |
|---|---|---|
| a finger, 1024x600 and 390x844 | 40, 40, 36, 36 px | 44 |
| a mouse, 1280x700 | 34, 34, 30, 30 px | 32 |

## The change
- `components/sw-pager`: what is pressed is at least 44 px where a finger is likely (a touch screen, or a window of up to 1100 px), and at least 32 px for a mouse.
- The key that is drawn keeps the size it had in 2.83.1, and the pager takes no more room than that. The first form of this row drew the keys themselves at 44 px; see "The second form" and "The third form", which is the one that is released.

## Release notes
- עברית: קל יותר ללחוץ באצבע על הכפתורים שמעבירים דף ברשימות.
- English: The keys that turn the pages of a list are easier to press with a finger.

## Tests
29.12.2026, over `7fc00214c6`. The new spec, `pager-touch-2850.spec.ts`: the four skins, a mouse and a finger, a wide window and one of 1024 px; the size, and that a press turns the page.

| Where | Ran | Result |
|---|---|---|
| Workstation, the last code | the new spec | 16 passed |
| Workstation, the last code | `customer-strip-one-frame-2820` on a phone | 13 passed; before the change of the card 4 fell |
| Workstation, the last code | the types of the app and of the tests, ESLint on the changed files | passed |
| Workstation, before the change of the card and the last names of the sizes | five unit specs of the lists | 32 passed |
| Test server, the last code | the new spec; `customer-strip-one-frame-2820` and `customer-resident-view-2810`, desktop and phone | 16 and 84 passed |
| Test server, the last code | `layout-electricity`, three projects | 4 passed, 8 skipped (it runs in the desktop project alone); 4 of 4 fell before this row |
| Test server, the same sizes written in px | the 88 spec files that meet a pager, desktop and phone: 59 places, 2,804 pagers measured | every one 44 for a finger and in a narrow window, and 34 for a mouse; none of them cut by the change. 2,165 passed, 9 fell |

The nine: four are the card of the resident, corrected here. The other five fall the same on the code before this row: `evidence-camera-card` asks for a server of its own, `evidence-review-2600c-fixes`
needs the built app, and `evidence-automations-list` pressed twice within the time that OPERATE-ONCE-2850 counts as one press (corrected in the train, a commit of its own).

The pixel pictures ran on the merged tree (RELEASE-2850-TRAIN.md, section 7): five changed by the first form, were taken again and looked at (the second form puts them back). The last is the board of the tickets on the tablet: the row of the pager is 10 higher, and the search box beside it is shorter. The whole set of unit specs passed there too.

NOT_RUN: a tablet for the 88 files, a real phone, the full gate.

## The second form (30.12.2026)
The full gate of 8a256307fd fell on nine cases of four spec files, eight of them in the tablet project, which the first form had not run (the NOT_RUN above). All nine are the larger keys, measured on the
test server with the same code and only the size of the keys put back:

| The screen, 1024x768 (the last: 768x1024, in English) | What the larger keys did |
|---|---|
| the list of the maintenance | the pager made its row higher, the table lost a row, the pages were measured again, the pager left, and so on without an end: a row could not be pressed |
| a new team of a shift; the events of a shift | the dialog scrolled by 10 px; an event was not closed |
| the change of a customer | the dialog scrolled by 8 px |
| the diagram of the meters | a link stood 4 px outside the page |

So the area that is pressed is now a transparent button around the key, with a negative margin of the difference. The room that three places kept for 44 px, and the air taken from the card of a resident, are
as they were before this row, and so are the five pictures that the first form changed: each is again the picture of 2.83.1, byte for byte.

A tenth case that fell, `unit-floor-sub-areas-layout-2850` on a tablet, is the expectation of the spec: after a reset the note takes a line, the tiles pack in three columns and not in two, and the editor
starts from what is drawn. It asks now for every room in the same order, and for the exact places on a computer and a phone.

Ran on the test server, 30.12.2026, on the code of this form:

| What | Result |
|---|---|
| the spec files of the first four screens in the table, whole, in the tablet project | 204 passed, 91 skipped; with the first form, 3 of the shift screens fell again |
| the four spec files of the five pictures (`visual-matrix`, `pixel-legacy-import-2550`, `pixel-support-window-2670`, `pixel-audit30a-glass-bridge`) | 93 passed, 3 skipped |
| the types of the app and of the tests, ESLint on the changed files | passed |

The 108 spec files that meet a pager, in the tablet project and on a phone, ran after this was written: RELEASE-2850-TRAIN.md, section 8.

## The third form (30.12.2026)
The full gate of 89d8a426c7 fell in its early stage: 25,417 passed and 8 fell, all of them `page-access-worst-2770`, on a tablet and on a phone. In the second form the area that is pressed stood out by the same
amount on every side of the key. Nobody sees it, but 2 to 5 px of it were below the pager, and in a list whose last line is the pager that counts as content that is cut off. The spec was not among those that
ran on the second form: it was listed with the files that need no server, and those ran on a computer alone.

So the area grows up and towards the number between the two keys, and never down or out at the sides. The number lets a press through to the key under it. The spec of this row now also asks for that: nothing
below the pager or beside it, and the two keys do not meet.

Ran on the test server, 30.12.2026, on the code of this form:

| What | Result |
|---|---|
| `page-access-worst-2770`, three projects | 15 passed, 12 skipped |
| the seven spec files of the page access, three projects | 148 passed, 41 skipped |
| the four spec files of the five pictures | 93 passed, 3 skipped |

The spec files that meet a pager, on a tablet and on a phone, those that need no server among them, ran after this was written: RELEASE-2850-TRAIN.md, section 8.
