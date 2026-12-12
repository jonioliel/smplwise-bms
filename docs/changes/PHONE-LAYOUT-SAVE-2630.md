# PHONE-LAYOUT-SAVE-2630 - a no-change save in the phone layout editor keeps "cameras first" (review 2600c L4)

Row for 2.63. Base: `origin/release/2620-all` (470a427d1). Branch `pilot/PHONE-LAYOUT-SAVE-2630`, worktree
`C:\cloude\smplwise-phonesave-2630`. Source: `private/planning/review_2600c.md` L4.

## Finding

"שמור" in the phone layout editor with nothing changed stored the GENERATED phone layout. The area then counted as
"hand-arranged": `camerasFirstView()` answered false, the area's separate cards page was gone, and the
`devices.phone_cameras_first` setting no longer applied to that area.

## Root cause and where it is fixed

`devices-layout.ts` `save()` stored whatever draft the editor held. In the phone variant with no phone layout stored, that draft is
`derivePhone(desktop, grids, camsFirst)` - the automatic layout itself - so a save without a change pinned it as a stored phone
layout. The fix is already on the base: FOLLOWUPS-2610 (58a4f1537, released in 2.61.0) added `keepAutoPhone` - an unchanged
generated phone layout (phone variant, no phone layout stored, a desktop layout stored, `!layoutDirty`) is not stored, the
screen's own edits (`extras`) are still saved, and the note says "לא היה שינוי: פריסת הטלפון נשארת אוטומטית.". A changed phone
layout is stored as before (arranged by hand on purpose). Nothing else in the save path drops an untouched setting: the stored
desktop layout, the setting and the other variant are not written by a phone save.

No product change on this branch. The 2.61 change had a desktop-only evidence test and its fail-before was NOT_RUN; this branch adds
the review's own scenario on the phone and runs the fail-before of both tests.

## Test added

`frontend/tests/evidence-area-cams-paging-2600.spec.ts`, mobile project (390 x 844), fixture backend:
"PHONE-LAYOUT-SAVE-2630 (review 2600c L4, on the phone itself): a no-change save leaves the cameras-first view as it was".
It opens the area with 128 cameras and the setting on, notes the pager ("1 / N", the cards page included), opens the editor from
the user menu on the phone (its default variant: phone), presses "שמור" without a change, then checks: no PUT to the layout
route, no phone layout stored, the note above, the same "1 / N", no lighting card on a camera page, no scroll, and the cards page
still last (next page, PageUp, PageUp wraps to "N / N" with the lighting card alone and no camera mounted).

## Tests run (PC, Windows, Node 24.21.0, Python 3.12 venv)

Fixture backend `frontend/tests/fixtures/devices_fake_ha.py` (`SW_PORT=8462`, fresh data dir), `SW_LIVE=1 SW_DEVICES_FIXTURE=1`.

| Run | Command | Result |
|---|---|---|
| After (preview build of this branch) | `playwright test tests/evidence-area-cams-paging-2600.spec.ts --project=desktop --project=mobile -g "FOLLOWUPS\|PHONE-LAYOUT-SAVE\|PHONE-CAMS-FIRST" --workers=1` | 5 passed, 5 skipped (project-bound), exit 0 (the final run, after the test-side fix below) |
| Fail-before (Vite dev server, `keepAutoPhone` forced to false in a local, uncommitted edit, then restored) | same spec, `-g "FOLLOWUPS\|PHONE-LAYOUT-SAVE"` | 2 failed (desktop FOLLOWUPS-2610 test and the new mobile test: the note read "פריסת הטלפון נשמרה לכל המשתמשים." - the layout was stored), 1 skipped |
| Types | `tsc --noEmit -p tsconfig.tests.json` | PASS (exit 0) |
| Lint | `eslint` ignores `tests/` (the `lint` script covers `src/` only, which this branch does not touch) | not applicable |

The new test's first run failed at the wrap check only (PageUp right after the editor closed went nowhere: focus was not on the
area). The test now turns a page with the pager first, as the existing cameras-first test does; every earlier check had passed.

Pixel baselines are not touched (`SW_SHOTS` only writes evidence screenshots when set).
