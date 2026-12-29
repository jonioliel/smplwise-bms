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
- `components/sw-pager`: a key is at least 44 px where a finger is likely (a touch screen, or a window of up to 1100 px), and at least 32 px for a mouse. In the classic and the domus skins nothing
  changes for a mouse in a wide window.
- The card of a resident (`tenants/residents-card`): in a window of about 610 px high one line and the keys of its pages were 2 px higher than the card. In its closest look the card has 2 px of
  air above and below, in place of 4.
- Three places kept room for keys of 34 px before they are drawn, and ask for the real height now (`pagerKeyPx` in `api/screen-display`): the fit of a list, the list of the devices, and the
  attention card of the live overview.

## Release notes
- עברית: הכפתורים שמעבירים דף ברשימות גדולים ונוחים יותר ללחיצה באצבע.
- English: The keys that turn the pages of a list are larger, and easier to press with a finger.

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

The pixel pictures ran on the merged tree (RELEASE-2850-TRAIN.md, section 7): five changed by this row, were taken again and looked at. The last is the board of the tickets on the tablet: the row of the pager is 10 higher, and the search box beside it is shorter. The whole set of unit specs passed there too.

NOT_RUN: a tablet for the 88 files, a real phone, the full gate.
