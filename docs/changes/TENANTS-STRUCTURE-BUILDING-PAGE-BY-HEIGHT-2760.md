# TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 and TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760 - the building picture pages by the height it has, and the quick start fits its screen (version 2.76)

Two rows of one screen (`#/tenants/structure`), one branch, one note.

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760`, from `origin/pilot/TRAIN-2750-VERSION-BUMP` 50b538b90 |
| Source | `docs/changes/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md` section 9, questions 4 (the picture pages by count) and 6 (the quick start is 8 px taller than 1280x600) |
| Priority | P3, frontend |
| Commits | red `4ae155607` (tests only); green `5e21491ab` (code); `85e2808a4` (a rule that was not needed taken out, section 5.2); `cac701f04` (two redundant conditions taken out); `7506e046a`, `481501fba` (tests); this note and the evidence in the last commit |

## State and next step

**State:** built and pushed, no failure known. The code was run in full on the test server at `85e2808a4` (94 + 137 + 206 passed, 0 failed). Two commits
of tests and one that takes out two redundant conditions came after it; what ran on the final code, and what did not, is in sections 5 and 5.4.

**Next:** the lead registers both rows (section 10); the train's gate runs the specs on the server (section 5.4 lists what is still to run).

## 1. What was wrong (measured at the base)

A measuring scratch spec (never committed) on the base build, on the PC; buildings of 1, 3 and 40 floors, and of 40 floors with long
names (every third floor "a shared floor of homes and offices N", one apartment of each floor with a 30-character name). How far the
shell scrolled, px, Hebrew / English:

| Size | Quick start | Picture, 1 and 3 floors | Picture, 40 floors | Picture, 40 floors, long names |
|---|---|---|---|---|
| 1280x600 | **8 / 8** | 0 / 0 | **72 / 72** | **418 / 418** |
| 1280x720 | 0 / 0 | 0 / 0 | 0 / 0 | **298 / 298** |
| 1440x900 | 0 / 0 | 0 / 0 | 0 / 0 | **118 / 118** |
| 768x1024 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| 1024x768 | 0 / 0 | 0 / 0 | 0 / 0 | **250 / 250** |
| 390x844 | 0 / 0 | 0 / 0 | 0 / 0 | **325 / 306** |
| 360x640 | **121 / 123** | 0 / 0 | **210 / 173** | **548 / 510** |

* The picture paged by a fixed count of ten floors: too many for a low screen, and on a tall one (768x1024, 1440x900) it left the room
  under it empty.
* The quick start was known to scroll 1280x600 by 8 px. **Measured here, it also scrolled 360x640 by 121 / 123 px** - not known before
  this row (the floor-fit row measured the floor step there). The owner's rule covers every size, so it is fixed too.
* **A user who may only look saw the picture on half of a phone's or an upright tablet's width:** the reader's two columns
  (`.cols[data-ro]`) outranked the one-panel rule of a narrow screen, so its floors took more lines than they need. Fixed here, since
  the height is measured from it.

## 2. What changed

### The building picture (BUILDING-PAGE-BY-HEIGHT)

* **One mechanism.** The measured fit of TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 (`floorFitStep` in `structure-logic.ts`, `fitNow` in
  `tenants-structure.ts`) has one more thing it may take from: `FloorFit.pages`. Same key, same restart, same "a layout only tightens for a
  key", same guard for a key that flaps, same single frame before anything is painted.
* **How it measures:** the loosest layout draws every floor on one page, so every floor is measured (a floor of 24 spaces or with a long
  name is taller than its neighbour). If the building's panel is the one that is over the height, `floorPages` divides the floors into
  pages of the height that is left; the row of page keys that appears is measured in the next step of the same frame.
* **How it divides** (`floorPages`): the fewest pages that hold the floors; of those, the fewest pages with a floor alone; of those, the
  most even ones. Eleven floors where ten fit are 6 and 5, not 10 and 1.
* **Side by side a page of one floor is no page:** the panels then stand one at a time (the layout the fit already had), where the
  picture has the whole width and its floors take fewer lines.
* **Every page keeps the tallest page's height**, as the floor step's list does: the page keys, the legend and the panel's end do not
  move when the page turns, and measuring one page is measuring them all.
* **The floor on screen stays on screen** when the floors divide anew (a resized or turned window): the chosen floor if its page was shown;
  if the user had turned to other floors, the first floor they were looking at.
* **The focus:** the floors are drawn by key (`repeat`), so a focused floor's key stays that floor's key when the pages change; a key that is
  gone gives the focus to a floor of the page shown; the page key that turns off on the last page gives it to that page's chosen or first
  floor (as the list's page keys do) instead of dropping it to the document.
* **A floor that is higher than the screen all by itself** (a car park of 60 spaces is ten lines on a phone; one of 24 spaces under a dry
  run at 360x640) shows as many lines of its cells as fit, and a "+N" cell that opens the floor, whose own list pages all of them. The
  chosen unit is always among those shown. Only such a floor is folded, and only when nothing else is left (`FloorPages.lines`).
* **Long floor names:** when a building has a floor name that the 40 px column would break inside a word, the column is twice as wide: "a
  shared floor of homes and offices 39" takes three lines of whole words instead of eight of broken ones (115 px a floor). Buildings
  with short names look as they did.
* **The dry run says its sentence once** ("This is a preview: nothing is saved...") and beside its Cancel key; it stood both above the
  picture and under it.
* The fit's key also holds the building's shape (its floors' names and their counts of units), so an added floor is measured anew.
* The row of page keys has one height for every count of floors (a key's words stay on one line): it grew by a pixel on the page "9-12 of 40"
  of a narrow phone, and the floors were divided anew.
* `floorsPage` / `pageOfFloor` take the pages' first floors instead of a count; without them they page by ten, as the file import's picture
  still does (question 2).

### The quick start (QUICKSTART-SHORTER)

* **A wide window that shows the panels one at a time** (1280x600; the fit's `data-fit-steps`) puts the quick start's two halves beside
  each other: the counts (floors, apartments a floor, the top floor) and the naming (numbering, the ground floor). It is 247 px high instead
  of 378, and a label stands half a screen from its key instead of a whole one.
* **The numbering's example stands beside its label** ("Numbering  For example: 51, 52, 53") instead of under it: choosing a numbering no
  longer makes the panel a line taller.
* **A phone too low for all of it** (360x640; measured, `FloorFit.parts`) shows the two halves one at a time: the counts with a "Continue
  to numbering" key, then the numbering with a back key in the look of the floor step's card. After a dry run it opens on the half with "Apply". A
  taller phone (390x844) shows all of it at once, as before.
* A new floor's form on such a phone stands without the line above it (its key is off while the form is open).
* **A low phone (up to 480 px wide and 704 px high) whose site has several buildings, or during a dry run,** shows the screen's title
  without its line of explanation. The building chooser and the dry run's box take that height: without the change the numbering half was
  6 to 23 px over, the floor step 15 px, and one floor was left on the dry run's first page. Question 5.
* No key is smaller: a phone's stay 44 px, a mouse's 28 px. No text of the quick start is cut or shortened.
* Four new texts, Hebrew and English: `floorPage` "קומה {from} מתוך {n}" / "Floor {from} of {n}" (the count of a page of one floor), `foldedUnits` "{floor}: עוד {n}" / "{floor}: {n} more" (the "+N" cell's name), `wizNext` "המשך למספור ולהחלה" / "Continue to numbering", `wizMore` "מספור והחלה" / "Numbering and
  applying".

## 3. Decisions (built with the recommendation; questions in section 8)

1. **Even pages, not full ones.** 40 floors where 18 fit are 14, 13 and 13, not 18, 18 and 4: the same number of page turns, no nearly empty
   last page, and nothing under the picture moves. Question 1.
2. **The height may add floors as well as take them.** The brief asks for the height the step really has, so a tall screen shows more than
   ten. (The floor step's list keeps the width's most - the owner's earlier answers fix those pages; no such answer exists for the picture.)
3. **The chosen floor stays; a floor the user turned to stays too.** The list goes back to the chosen apartment on every new page size. In
   the picture the user often looks at other floors than the chosen one, and a jump back would lose their place.
4. **Two halves on a low phone instead of squeezing.** 121 px could only be won there by dropping texts or by keys under 44 px, which
   the brief forbids. The view is the floor step's own "one thing at a time" with its back key, not a new pattern.
5. **Design skills:** `impeccable` (layout / adapt; its craft floor: 44 px targets, no nested cards, the focus never lost, real copy at every
   size); its detector finds nothing in the two changed components. Only the screen's own language: its steps, back key, page keys and tokens.

## 4. Measured after (green)

On the test server, by the evidence spec's own measure of every screen it draws (`85e2808a4`; the commits after it change no drawing):

| Size | Overflow, px (quick start / picture / dry run / reader) | 40 floors: floors on the first page (he / en) | the same, long names | Quick start, px high (he / en) |
|---|---|---|---|---|
| 1280x600 (one panel at a time) | 0 / 0 / 0 / 0 | 6 / 7 | 5 / 5 | 247 / 247 |
| 1280x720 (side by side) | 0 / 0 / 0 / 0 | 10 / 10 | 9 / 8 | 464 / 499 |
| 1440x900 (side by side) | 0 / 0 / 0 / 0 | 14 / 14 | 14 / 14 | 450 / 482 |
| 768x1024 | 0 / 0 / 0 / 0 | 14 / 14 | 14 / 14 | 378 / 378 |
| 1024x768 (side by side) | 0 / 0 / 0 / 0 | 11 / 10 | 10 / 10 | 523 / 554 |
| 390x844 | 0 / 0 / 0 / 0 | 9 / 9 | 7 / 7 | 433 / 443 |
| 360x640 (the quick start in two halves) | 0 / 0 / 0 / 0 | 4 / 4 | 3 / 4 | 263 then 300 / 273 then 330 |

## 5. Tests (real results)

| Run | Where | What | Result |
|---|---|---|---|
| Red, the unit spec | PC (Node) | the sources of 50b538b90 | cannot load: `structure-logic` does not export `floorPages` |
| Red, the evidence spec | PC, `4ae155607` on the base build (50b538b90), 2 workers | `tests/evidence-tenants-structure-building-page-2760.spec.ts` | **55 failed**, 19 passed, 88 skipped (other projects' sizes), 11.2 min |
| Red, a test added later | PC, on the base build | the same spec, `-g "car park of 60"` | **6 failed**, 8 passed |
| Green runs 1 and 2 | PC, 2 workers | the row's evidence spec while the code was written | 68 passed, **6 failed**; then 84 passed, **4 failed** (section 5.2) |
| Green run 3 | PC, 2 workers, `5e21491ab` | the same | 94 passed, 0 failed, 13.7 min |
| | PC, 2 workers, `5e21491ab` | the screen's seven existing evidence specs, unedited | 136 passed, **1 failed** (section 5.2, 6) |
| **Full run** | **test server** (Linux, the gate's fonts), 4 workers, `85e2808a4` | the row's evidence spec | **94 passed**, 0 failed, 116 skipped (other projects' sizes) |
| | the same | the same, `--repeat-each=3` | 282 passed, 0 failed |
| | the same | the seven existing evidence specs, unedited: floor-fit-by-height, floor-paging-tablet, floor-step-low-phone, floor-paging-phone, en-layout (2750), unit-kind-parking (2740), structure (2690) | **137 passed**, 0 failed, 130 skipped |
| | the same | all `unit-tenants-*`, i18n ratchet, language packs, no-scroll lists, modal stack | 206 passed |
| | the same | `tsc --noEmit` (both configs), `eslint` on the five changed sources, the build | clean |
| **The final code, `481501fba`** | PC, 2 workers | the tests added or changed after `85e2808a4` ("the focus", "another user's floors") and the build | 12 passed, 0 failed |
| | PC | four unit specs: this row's, floor-fit, structure, i18n ratchet | 40 passed; `eslint` on the changed components and both specs: clean |
| | PC | `scripts/design_ratchet.py`, `scripts/gate/lint_spec_waits.py` on both specs, `impeccable detect` on the two components | no count above the baseline; 0 findings; nothing found |

### 5.1 The specs

* `frontend/tests/unit-tenants-structure-building-page-2760.spec.ts` (Node): `floorPages` against every possible division of 400 random
  buildings (the fewest pages, the fewest floors alone, each floor once); the steps of the fit for the picture and the quick start; the
  floor that is too high alone; a model of 1500 screens (the pages only get shorter, the measure ends in 8 steps at most, holds, and
  fits whenever the tightest layout does); two window sizes in turn give the same pages every time.
* `frontend/tests/evidence-tenants-structure-building-page-2760.spec.ts` (3 projects, Hebrew and English): the seven sizes with buildings
  of 1, 3 and 40 floors and long names, **every page of the picture**; the quick start (each half, the numbering's example, a new
  floor's form, every control reached, every text whole, no key under 44 px on a phone or 28 px with a mouse); the dry run and a
  reader with 40 floors; a car park of 60 spaces on a site of two buildings, the floor step too; the page follows the height; the chosen
  floor through four window sizes, there and back and again, the same page each time; a floor looked at but not chosen; the focus; an
  added floor; another user's floors after a refused write; a sweep of heights every 20 px. Every read waits until six frames in a row are the same (`still`), after `settle(page)`.

### 5.2 What the green runs caught (1 to 5 fixed in `5e21491ab`, 6 in `85e2808a4`)

1. **Run 1, 360x640 and 390x844: the dry run was 120 / 130 px over, and a reader's picture 77 to 317 px.** The car park alone was higher
   than the space of the dry run (now folded, "+N"), and the reader's two columns stood on a phone (section 1).
2. **Run 1, 360x640, Hebrew, long names: 1 px over with one floor a page** - the narrow column of names (section 2).
3. **A measuring scratch, 360x640, two and five buildings: the numbering half 6 to 23 px over, the floor step 2 to 15 px** - the head
   (section 2). The floor step's were there before this row.
4. **Run 2, 360x640, Hebrew: turning to page 3 divided the floors anew.** The count "9-12 of 40" is wider than "1-4 of 40", put a page
   key's words on two lines, and the row of keys grew by 1 px. The row now has one height for every count.
5. **Run 2, 360x640: one floor on the dry run's first page** (96 px were left for the floors) - the head without its line of explanation
   during a dry run, as with several buildings.
6. **Run 3, an existing spec (floor-fit-by-height, "the panels turn one at a time"), 1280x620.** A rule took 8 px from the spacer above the
   quick start's keys at every size, so at 620 px the three panels still fitted beside each other, where the 2.75 spec holds that they
   turn one at a time. The rule was not needed at all: without it the row's 94 tests pass, since the two halves beside each other are what
   makes the quick start fit 1280x600. Taken out; the existing spec was not edited.

### 5.3 Mutations (each alone, on the test server, in a worktree of its own)

Logic (L) against the unit spec, components (C) against the Hebrew tests of the phone and the computer projects; run on `85e2808a4`.

| Mutation | Result |
|---|---|
| L1 floors alone cost nothing; L2 pages not even; L3 a room lower than one floor; L4 a lone floor's page side by side | caught (1, 2, 5, 2 failed) |
| L6 pages that are not shorter; L7 the quick start never parted; L8 a floor too high never shortened | caught (3, 1, 1 failed) |
| C1 the page's height not kept; C2 the floor looked at forgotten; C4 the focus dropped on the last page | caught (7, 7, 2 failed) |
| C5 the quick start's halves not beside each other; C8 a reader's two columns on a phone | caught (1, 2 failed) |
| L9 and C3, two conditions | **passed: the conditions were redundant**, taken out in `cac701f04` |
| L5 a new key over the height keeps the old pages; C6 the focus inside the picture forgotten; C7 the building's shape not in the key | **passed**; a check was added for each (`cac701f04`, `7506e046a`, `481501fba`). The mutations against the new checks: **NOT_RUN** |
| C9 the title's explanation line stays on a low phone; C10 the narrow column for long names; C11 a wrong "+N" | **NOT_RUN** (stopped for the 2.76 cut) |

So the three added checks pass on the code, and it is not yet shown that each fails without the line it watches.

### 5.4 NOT_RUN (with the command to run them)

* **Mutations** L5, C6, C7 (against the added checks), C9, C10, C11: each is one changed line, a build and
  `npx playwright test tests/evidence-tenants-structure-building-page-2760.spec.ts --project=mobile --project=desktop -g "fits he[ :]" --workers=4`
  (L5: the unit spec alone).
* **The final code, `481501fba`, in full:** the row's whole evidence spec was still running on the PC when this note was committed (its result is
  in the row's hand-back), and the seven existing specs, the type check of the tests and the test server's run waited for a free slot. The
  difference from the code that ran in full is two conditions, `cac701f04`, and tests. To run them, in `frontend/` on a preview of the build:
  `SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-structure-building-page-2760.spec.ts tests/evidence-tenants-floor-*-2750.spec.ts tests/evidence-tenants-en-layout-2750.spec.ts tests/evidence-tenants-unit-kind-parking-2740.spec.ts tests/evidence-tenants-structure-2690.spec.ts --workers=4`.
* The full gate and the pixel lanes: the train's gate.
* A real phone and tablet, a screen reader (names, the status line and the focus were checked in the DOM only), the add-on.

## 6. What did not change

* The floor step's list, its pages and its one-at-a-time view; the steps below 1024 px; what is sent to the server.
* The file import's picture still pages by ten (question 2). It takes the wider column for long names with the shared component.

## 7. Merge notes

* **Pixel baselines: none changes.** No `pixel-*` spec and no `toHaveScreenshot` baseline shows this screen.
* No migration, no backend, no `management/*.json`; the built `www*` folders are not in the branch (the train builds them).
* First-page bundle: the entry chunk is 676,064 B gzip against 676,068 B at the base (budget 699,000): everything is in the tenants chunks.
* `structure-logic.ts` and `tenants-structure.ts` are the files of the 2.75 floor rows; a fix of the flaky line 236 of
  `evidence-tenants-floor-fit-by-height-2750.spec.ts` is another row's, and this branch does not touch that spec.

## 8. Questions for the owner (built with the recommendation)

1. **Pages of the picture:**
   a. (recommended) even pages: 40 floors where 18 fit are 14, 13 and 13.
   b. Full pages and a short last one: 18, 18 and 4.

   Built: a.
2. **The file import shows the same picture, still ten floors a page:** with 40 floors it scrolls by 28 px at 1280x600 and by 173 to 210 px
   at 360x640 (measured here; the same before this row).
   a. (recommended) A follow-up row: the import's picture takes its pages from the same measure.
   b. Leave it.

   Built: nothing (a. is a new row).
3. **A floor higher than the whole screen** (60 parking spaces on a phone):
   a. (recommended) its first lines and a "+N" cell that opens the floor.
   b. The floor goes on over two pages.

   Built: a.
4. **The quick start on a phone of 640 px:**
   a. (recommended) two halves, one after the other, with a continue key and a back key.
   b. One page, without the lines of explanation.

   Built: a.
5. **The line of explanation under the screen's title** is not shown on a phone of 640 px when the site has several buildings or during a
   dry run.
   a. (recommended) Keep it so. b. Show it always, and fewer floors a page.

   Built: a.

## 9. Evidence

`docs/design/evidence/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760/` (the test server's run of `85e2808a4`; the commits after it change no drawing):

| File | What it shows |
|---|---|
| `building-he-40-1280x600.png` | 1280x600: 40 floors, six to a page of the same height |
| `building-en-40-long-1280x720.png` | 1280x720, English: long floor names beside the other panels |
| `building-he-40-768x1024.png` | 768x1024: 14 floors where the count of ten left the room empty |
| `building-en-40-1024x768.png` | 1024x768, English |
| `building-en-40-long-390x844.png` | 390x844: long names in the wider column |
| `building-he-40-360x640.png` | 360x640: four floors a page |
| `he-spaces-360x640.png` | 360x640: a car park of 60 spaces ends in "+N"; two buildings |
| `plan-he-360x640.png` | 360x640: a dry run |
| `quick-he-3-1280x600.png` | 1280x600: the quick start, its halves beside each other (Hebrew) |
| `quick-en-3-1280x600.png` | the same, English |
| `quick-he-3-360x640.png` | 360x640: the first half |
| `quick2-he-3-360x640.png` | 360x640: the second half (Hebrew) |
| `quick2-en-3-360x640.png` | the same, English |
| `draft-he-3-360x640.png` | 360x640: a new floor's form |

## 10. Registry lines (for the lead: `management/*.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760` (P3, frontend, 2.76, source: question 4a of
  TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750): `status` -> REVIEW, `commit` = the pushed head, `evidence` += `2026-12-21: built red-first
  (4ae155607: 55 failed / 19 passed on the base) -> 481501fba; the building picture pages by its measured height with the floor step's fit
  (even pages, no floor alone where they divide better, the chosen floor stays through a resize, a floor higher than the page ends in
  "+N"); nothing scrolls at 7 sizes, he and en, 1 / 3 / 40 floors, long names, the dry run, a reader; test server at 85e2808a4: 94 + 137 + 206 passed, 0 failed; docs/changes/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md`.
* `management/tasks.json`, row `TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760` (P3, frontend, 2.76, source: question 6a of the same note):
  `status` -> REVIEW, the same `commit`, `evidence` += `2026-12-21: 1280x600 was 8 px over, 360x640 121 / 123 px (found here) -> 0; two
  halves side by side on a low computer window, one at a time on a low phone; keys 44 / 28 px as before; same specs and note`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760-1` (frontend evidence,
  `tests/evidence-tenants-structure-building-page-2760.spec.ts`, 3 projects): "The structure screen's building picture and quick start never
  scroll at 1280x600, 1280x720, 1440x900, 768x1024, 1024x768, 390x844 and 360x640, Hebrew and English, with 1, 3 and 40 floors, long
  names, a car park of 60 spaces, two buildings, a dry run and a reader; the pages hold every floor once, none alone where they divide
  better; the chosen floor and the focus stay through a resize". `status` NOT_RUN until the train's gate.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760-1` (task of the second row, the same spec, `-g "quick
  start"`): "The quick start fits its screen at the same seven sizes, every text whole, every control reached, no key under 44 px on a
  phone or 28 px with a mouse". `status` NOT_RUN until the train's gate.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760-2` (frontend unit,
  `tests/unit-tenants-structure-building-page-2760.spec.ts`): "The picture's floors divide into the fewest, most even pages of the measured
  height, and the fit that holds them only tightens and ends in a few steps". `status` PASS on the test server.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
