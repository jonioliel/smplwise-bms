# TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 - the structure screen's floor step fits the height it is given, measured (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750`, from `origin/pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750` 452e1b2e9 (it holds TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 and TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750) |
| Source | The three rows' questions 1a: `docs/changes/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750.md` section 8 (phones of 700-885 px still scrolled), `docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750.md` section 8 (1280x720 and 1024x700 still scrolled), `docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md` section 7 |
| Priority | P3, frontend |
| Review | 94b4c645a approved with fixes F-1, F-3, F-5 and F-2 documented (section 10) |
| Acceptance | The floor step's view and the number of apartments a page are set by measuring the height the screen really has, not by fixed width / height thresholds; no scroll at any size (owner rule for control screens); no jitter (no measure loop that moves the layout back and forth); paging, accessibility, RTL and what the existing specs require are kept; evidence at three sizes at least; change note |
| Commits | red `614239fd7` (tests only); green `59f81d064` (code, and the two test lines of section 5.2); this note and the evidence `94b4c645a`; review fixes: red `e8740a366`, green `720582129`, this note's section 10 in the next commit |

## State and next step

**State:** REVIEW - built red-first; green on the PC (`59f81d064`): nothing scrolls at the 11 sizes, Hebrew and English, floors of 4, 8
and 12; 7 mutations caught. Review fixes F-1, F-3, F-5 (and F-2 documented) red-first, green at `720582129` (section 10): 9 of 10
mutations caught. The test server was closed to this row: its lanes are NOT_RUN, with the commands (section 5.4).

**Next:** the lead registers the row (section 11); the train's gate runs the specs on the server (section 5.4).

## 1. What was wrong (measured at the base)

The floor step's layout came from fixed thresholds: 4 / 6 / 8 apartments a page by width (the phone, 768-1279 px, wider), the list and
the card one at a time on a phone no higher than 699 px, the three panels side by side from 1024 px wide. Measured on the PC at the
base (452e1b2e9, a measuring scratch spec, never committed; apartment 1 of floor 1 picked, the card on screen), how far the shell
scrolled, px, Hebrew / English:

| Size | Floor of 4 | Floor of 8 | Floor of 12 | Why |
|---|---|---|---|---|
| 360x640 | 0 / 0 | 0 / 0 | 0 / 0 | one at a time (the 699 px threshold) |
| 390x700 | **126 / 133** | **126 / 133** | **126 / 133** | the list and the card together (700 > 699) |
| 412x780 | **32 / 53** | **32 / 53** | **32 / 53** | the same |
| 390x844, 390x885, 412x915 | 0 / 0 | 0 / 0 | 0 / 0 | fit |
| 768x1024 | 0 / 0 | 0 / 0 | 0 / 0 | one panel by width, 6 a page |
| 1024x700 | **9 / 40** | **38 / 40** | **38 / 40** | the quick start's column alone is 523 / 554 px of about 514 (its choices wrap in its narrow column), taller than the floor's with a floor of 4 |
| 1024x768 | 0 / 0 | 0 / 0 | 0 / 0 | 6 a page fits |
| 1280x720 | 0 / 0 | **6 / 41** | **42 / 77** | 8 a page; a floor of 12 adds the row of keys under the list (36 px) |
| 1440x900 | 0 / 0 | 0 / 0 | 0 / 0 | fits |

The red run of this row's spec on the base build confirms it (section 5): every size above in bold fails, and so do the three
height sweeps, the two resize tests, and an empty floor at 1024x700 (9 / 40 px - the quick start's column; loading, an error and no
buildings fit there).

## 2. What changed

* **`frontend/src/tenants/structure-logic.ts`** - the measured fit, pure (Node-tested): `FloorFit` (`steps`, `rows`, `one`, `key`),
  `FloorFitRead` (what the screen measured), `looseFit`, `FIT_MIN_TOGETHER` (2) and `floorFitStep`. One step reads how far the shell's
  scroller overflows, whether the floor panel is the one that sets the height (the panel shown, or the tallest of the panels side by
  side: its spacer is empty), one row of the list, and answers the next, tighter layout:
  1. the panels side by side (a screen 1024 px or wider): the list takes as many rows less as the overflow needs (`ceil(over / row)`),
     never under two; when the floor panel is not the tallest (the quick start at 1024x700), or it is still over at two rows:
  2. **the panels one at a time with the steps** - as below 1024 px - from the width's rows again: fewer rows, to two; then
  3. **the list or the card one at a time** (the back key of TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750), from the width's rows again
     (only where there is a card to open: an editor, no dry run, a floor with units); then
  4. fewer rows, to one.
  It answers null when the screen fits (not a pixel over - one pixel scrolls too) or nothing of the floor step's is left to take.
* **`frontend/src/tenants/tenants-structure.ts`**
  * **The fixed height threshold is gone** (`LOW_PHONE_MQ`, `max-height: 699px`). The width still sets the *most* rows a page shows
    (the phone 2, a tablet 3, a computer 4 - the existing specs hold these pages) and where the page keys stand; the height the screen
    is given sets how many of them it shows, and the two views.
  * **When it measures:** after every render, in the next animation frame (every element of the render and of its children drawn);
    when the shell's scroller or the panels' grid changes size (a `ResizeObserver`: the window, the shell's bars, a late layout); when
    a font finishes loading. Each step is drawn and measured again **in the same frame, before it is painted** (the step's update runs
    in that frame's microtasks), so the user only sees the layout that fits.
  * **No jitter:** the layout is measured for a key - the scroller's border box (a scroll bar that comes and goes changes nothing), the
    building, the floor and the count of its units, who edits, a dry run, the language. For a key the layout only ever tightens, so
    the measure cannot move it back and forth and ends within a few steps (the unit spec's model: within 10 layouts); a new key - a resized window, another floor -
    starts over from the loosest layout, which is how a larger window gets its rows back. Nothing else (a question opened, a page
    turned, a name typed, a font that finished loading) loosens it. The fonts are not in the key: the app's Heebo loads a face when
    its first glyph is drawn (in English, the Hebrew floor name on the card's back key), and a new key drew the loosest layout again
    for a moment - the focused back key replaced (the first green run caught it, section 5.2); a font that finished loading measures
    again instead, tightening only.
  * **The panels one at a time on a low wide screen:** a host attribute `data-fit-steps` gives the steps' CSS to a screen 1024 px or
    wider (the media query of below 1024 px is unchanged). Each panel then has the whole width: the quick start's choices stand on one
    line, and the floor's list and card fit together again at 1024x700.
  * **The focus stays put:** a key of the floor step that held the focus (an apartment, the back key, a page key) holds it again after a
    new layout; the list-or-card view's own focus (the back key when the card opens, the chosen apartment when the list comes back)
    moves once that view is drawn for the measured layout - as on the low phone before.
  * **The page that holds the chosen apartment** is shown whenever the page size changes (the measure, a turned phone, a resized
    window) - one place (`willUpdate`) instead of the two query listeners.
  * **The computer's page keys stand beside the list** - the tablet's two keys one above the other at the list's reading end (left in
    Hebrew, right in English), at least 44 px, named "הדירות הקודמות" / "Previous apartments" and "הדירות הבאות" / "Next apartments", with
    the page's place for a screen reader. The row of keys under the list (two 28 px pills and "1 / 2") cost a row of apartments, which a
    low window does not have (1280x720 with 12: 36 px of the 77). A short last page keeps its rows (empty slots hidden from assistive
    technology) on every width now, so nothing under the list moves when the page turns.
* No new text (the keys and the status line use the phone row's catalogue texts).
* **Tests:** `frontend/tests/evidence-tenants-floor-fit-by-height-2750.spec.ts` and `frontend/tests/unit-tenants-floor-fit-2750.spec.ts`
  (new). No existing spec changed.

## 3. Decisions (built with the recommendation; questions in section 9)

1. **The width keeps the most a page shows** (4 / 6 / 8) - the existing specs require these pages (the phone 4 at 390x844, the tablet 6
   at 1024x768, the computer 8 at 1440x900); the measure only takes rows away. Question 1.
2. **The order of the steps.** On a wide screen the rows go first (fewest change: 1280x720 keeps its three panels with 6 or 4 a page),
   then the panels one at a time (it gives every panel the whole width - the only cure for the quick start's column at 1024x700), and
   only there the list or the card one at a time: on a computer's three columns the list stays beside the card. The phone (two rows)
   goes straight to one at a time, as the low phone did: one row of two beside the card is not a list.
3. **Two rows at least beside the card** (`FIT_MIN_TOGETHER`): below that the list-or-card view shows more of the list, alone.
4. **The computer's keys beside the list** (section 2) - measured, not taste; the tablet's layout, already reviewed.
5. **Measured, not guessed:** the overflow of the shell's own scroller (what the specs and the owner's rule measure), not an estimate of
   the parts' heights; the house pattern of the home and area screens (`fitStep` in `screens/devices-shared.ts`: tighten per key,
   restart on a new key) and its `scrollParentOf`.
6. **Design skills:** `impeccable` (harden: no scroll, i18n, RTL; craft floor: no nested cards, 44 px targets, focus never lost) - its
   static detector finds nothing in `tenants-structure.ts`; the screen's own design language only (the page keys, the steps, the back
   key of the previous rows), no new look.

## 4. Measured after (green)

The same measure as section 1 - this row's spec writes it (`measure-*.json`; the card, the list, page 2 and the "remove" question of
apartment 1, the largest scroll of the four), green run 2 on the PC:

| Size | Before: scroll px, floors of 4 / 8 / 12 (he; en) | After: scroll px | After: the layout (a floor of 12) |
|---|---|---|---|
| 360x640 | 0 / 0 / 0; 0 / 0 / 0 | 0 | one at a time, 4 a page |
| 390x700 | 126 / 126 / 126; 133 / 133 / 133 | 0 | one at a time, 4 a page |
| 412x780 | 32 / 32 / 32; 53 / 53 / 53 | 0 | one at a time, 4 a page |
| 390x844 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 4 a page |
| 390x885 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 4 a page |
| 412x915 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 4 a page |
| 768x1024 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 6 a page |
| 1024x700 | 9 / 38 / 38; 40 / 40 / 40 | 0 | steps, together, 4 a page |
| 1024x768 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 6 a page |
| 1280x720 | 0 / 6 / 42; 0 / 41 / 77 | 0 | together, 6 a page (he) / 4 (en) |
| 1440x900 | 0 / 0 / 0; 0 / 0 / 0 | 0 | together, 8 a page |

* **Never scrolls** at any of the 11 sizes, Hebrew and English, floors of 4, 8 and 12, in the four states of the floor step; nor
  while loading, after an error, with no buildings or on an empty floor (at the three projects' sizes).
* **Where it was already fine nothing changed:** 360x640 (one at a time, as before), the phones from 844 px (4 a page with the card),
  768x1024 and 1024x768 (6 a page), 1440x900 (8 a page) - the existing specs of the three rows pass unchanged.
* **Height sweeps** (a floor of 8, every 20 px, each size measured and then held still for 20 frames): 390 px wide from 940 down to
  640, 1024 and 1280 px wide from 880 down to 600 - never a scroll, never a second layout.

## 5. Tests (real results)

| Run | Where | What | Result |
|---|---|---|---|
| Red, the unit spec | PC, export of `614239fd7` | `npx playwright test -c playwright.unit.config.ts tests/unit-tenants-floor-fit-2750.spec.ts` | **fails**: `structure-logic` has no `FIT_MIN_TOGETHER` / `floorFitStep` (no test can load) |
| Red, the evidence spec | PC, the spec of `614239fd7` on the base build (452e1b2e9), `--workers=1` | `tests/evidence-tenants-floor-fit-by-height-2750.spec.ts` | **22 failed**, 16 passed, 52 skipped (other projects' sizes) in 11.0 min - the failures: 390x700, 412x780, 1024x700, 1280x720, 1440x900 (its keys under the list, not beside it), he and en; the computer and phone resize tests; the three sweeps; the tablet's states (an empty floor at 1024x700) |
| Green run 1 | PC, `--workers=1` | the row's two specs + 6 evidence and 5 unit neighbours | unit 42 passed; evidence 130 passed, **3 failed** (section 5.2) |
| Green run 2 | PC, `--workers=1` | the same, after the fixes | unit **42 passed** (57 s); evidence **133 passed**, 0 failed, 122 skipped (other projects' sizes) in 12.0 min |
| Static | PC | `tsc --noEmit -p tsconfig.json`, `-p tsconfig.tests.json`; `eslint` on the two changed sources; `scripts/design_ratchet.py`; `impeccable detect` | tsc 0 errors (both); eslint 0 problems; design ratchet: no count above the baseline (scroll-container 13 = 13); `impeccable detect` on `tenants-structure.ts`: no finding (`[]`); `vite build` clean |

### 5.1 The specs

* `frontend/tests/unit-tenants-floor-fit-2750.spec.ts` (Node, 8 tests): the order of the steps (section 2), the cut by the overflow
  (6, 38 -> one row less; 41, 400 -> two rows, never under two), a new key starts over (and is measured at once when the loosest
  layout is the one drawn), a phone goes straight to one at a time; and a model of the screen (2000 random screens - the space, the
  head, the card, the other panels, the cells' height, the keys' column, the width's rows, whether there is a card to open): the
  layout only tightens, ends within 10 steps, holds when measured again, never under one row, and whenever the tightest layout fits,
  it ends in one that fits.
* `frontend/tests/evidence-tenants-floor-fit-by-height-2750.spec.ts` (3 projects, he and en): the 11 sizes with floors of 4, 8, 12
  (the card, the list, page 2 keeps the list's height, the question; the keys 44 px, named, beside the list; one at a time - the back
  key shows the list alone; at most the width's page, whole rows of two); the computer's window 1440x900 -> 1280x720 -> 1440x900 (8,
  fewer, 8 again, the chosen apartment kept, the keys at the reading end); the phone 390x844 -> 390x700 -> 390x844 (together, one at
  a time, together again); the height sweeps (section 4); loading, an error, no buildings, an empty floor at every project size.
  Every state is held still: 20 frames, one shape.

### 5.2 What the first green run caught (fixed in the green commit)

1. **1280x760, English: 1 px.** The step took one pixel of overflow for rounding and stopped; the shell's scroller does scroll it
   (the specs count every pixel, the owner's rule). The step now tightens from one pixel, and its unit spec says so: the test's
   title, its one-pixel line and the model's fit check (`<= 1` -> `<= 0`) - with item 2, the only test changes of the green commit.
2. **390x600, English: 8 px** - below the lowest size of the row (360x640): the card alone, its six kind choices on two lines in
   English, is taller than the screen, and nothing of the list is left to take. The phone's sweep now starts at 640 px (question 3).
3. **360x640, English, the low-phone spec: the back key measured 0 x 0 for a moment** (it was visible before and focused after).
   The fonts were part of the key: the app's Heebo loads its Hebrew face when the first Hebrew glyph is drawn - here the floor name on
   the English card's back key - so the key changed after the card opened, the loosest layout was drawn again for a moment, and the
   back key was replaced. The fonts are out of the key now; a font that finished loading measures again, tightening only (section 2).

### 5.3 Mutations (each applied alone to the green code, run, and reverted)

| Mutation | Run against | Result |
|---|---|---|
| L1 the rows the overflow needs: `ceil` -> `floor` | the unit spec | caught: 6 of 8 tests fail |
| L2 one pixel over taken as a fit (`over <= 0` -> `<= 1`) | the unit spec | caught: 2 of 8 fail |
| L3 `FIT_MIN_TOGETHER` 2 -> 1 (one row beside the card) | the unit spec | caught: 5 of 8 fail |
| L4 no restart on a new key | the unit spec | caught: 1 of 8 fails |
| L5 the panels one at a time keep the cut rows (no return to the width's rows) | the unit spec | caught: 1 of 8 fails |
| C1 no `ResizeObserver` (a resize that draws nothing new is not measured) | a build; the evidence spec's computer resize and sweep, he and en | caught: 4 of 4 fail (1280x720 after a resize scrolls, still 8 a page; the sweep scrolls) |
| C2 the key without the scroller's height | a build; the computer resize and the phone turned lower and back, he and en | caught: 2 of 4 fail (back at 390x844 the card stays alone). The computer's resize changes the width too, so it cannot see this one |

The green code was compared byte for byte with the files the green run tested before the commit, after the mutations.

### 5.4 NOT_RUN (with the command to run them)

* **The test server** (Linux, the gate's fonts) - closed to this row (the 2.75 train's gate; agents may not start jobs there):
  `git -C ~/smplwisebms fetch -q origin && git -C ~/smplwisebms worktree add --detach ~/work/floor-fit-2750 origin/pilot/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750`,
  then in `~/work/floor-fit-2750/frontend`: `ln -s ~/smplwisebms/frontend/node_modules node_modules && npx vite build && SW_BASE_URL=http://127.0.0.1:47633/ ~/work/slotb.sh npx playwright test tests/evidence-tenants-floor-fit-by-height-2750.spec.ts tests/evidence-tenants-floor-paging-tablet-2750.spec.ts tests/evidence-tenants-floor-step-low-phone-2750.spec.ts tests/evidence-tenants-floor-paging-phone-2750.spec.ts tests/evidence-tenants-en-layout-2750.spec.ts tests/evidence-tenants-unit-kind-parking-2740.spec.ts tests/evidence-tenants-structure-2690.spec.ts --workers=4`
  (expected: 137 passed), then `npx playwright test -c playwright.unit.config.ts tests/unit-tenants-floor-fit-2750.spec.ts tests/unit-tenants-structure-2690.spec.ts tests/unit-tenants-unit-kind-parking-2740.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-i18n-lang-packs-2443.spec.ts tests/unit-noscroll-lists-2443.spec.ts --workers=4`
  (expected: 44 passed); remove the worktree afterwards.
* The full gate and the pixel lanes: the train's gate.
* A real phone and tablet, a screen reader (the names, the status line and the focus were checked in the DOM only), a slow font
  load, and the add-on: not in this row.

## 6. What did not change

* The width's most a page: the phone 4, the tablet 6, the computer 8 (where the height has room for them).
* The phone's keys at the list's two sides; the tablet's key column; the low phone's one-at-a-time view, its back key and its focus
  rules (now reached by measure: 360x640 as before, and 390x700 / 412x780).
* The steps below 1024 px, the building picture, the quick start, the file import, the texts (no new text).

## 7. Merge notes

* Pixel baselines: no `pixel-*` spec and no `toHaveScreenshot` baseline shows this screen's floor step. **No baseline changes.**
* The branch is cut from `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750` (452e1b2e9), which holds the phone and low-phone rows:
  merging this branch brings all four rows. The same file (`tenants-structure.ts`) - merged after them, nothing conflicts.
* First-page bundle: the entry chunk is 680,997 B gzip of the 699,000 budget at `59f81d064`, 680,990 B at `720582129` (the base: 680,957; the +40 B are the new chunk names
  the entry imports) - the fit lives in the tenants chunk (`structure-logic.ts`, `tenants-structure.ts`); the entry already held
  `scrollParentOf` and `docLangRaw` (its source map lists neither changed file).

## 8. Evidence

`docs/design/evidence/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750/` (green run 2, the PC's fonts):

| File | What |
|---|---|
| `floor-fit-card-he-8-390x700.png` | a low phone: the card alone, the back key with the floor's name at the reading start |
| `floor-fit-list-en-12-390x700.png` | the same phone in English after the back key: the list alone, 4 a page, a key at either side |
| `floor-fit-card-en-8-412x780.png` | the other low phone of the row, English: the card alone |
| `floor-fit-card-he-12-390x844.png` | a phone with room: the list and the card together, as before |
| `floor-fit-card-he-12-768x1024.png` | the tablet upright: 6 a page, the key column, as before |
| `floor-fit-card-he-12-1024x700.png`, `floor-fit-card-en-12-1024x700.png` | a low wide window: the panels one at a time with the steps, the list and the card together, 4 a page |
| `floor-fit-card-he-12-1280x720.png`, `floor-fit-card-en-12-1280x720.png` | a laptop: the three panels side by side, 6 a page in Hebrew, 4 in English (its card is taller), the key column at the reading end |
| `floor-fit-card-he-12-1440x900.png`, `floor-fit-card-en-12-1440x900.png` | a computer: 8 a page with the key column beside the list (formerly a row of keys under it) |

What the eye checked: the card alone has no box in a box and its back key reads "קומה 1" with a chevron that turns with the
direction; the list alone keeps a key at either side as tall as its two rows; at 1024x700 the steps' control and every panel have
the whole width (the quick start's choices on one line); the key column stands at the list's reading end (left in Hebrew, right in
English), the disabled key lighter, the keys as tall as the rows together; the cells keep the number beside its words on one line;
nothing is cut at the bottom at any of the sizes.

## 9. Questions for the owner (built with the recommendation)

1. **A tall screen shows no more than the width's page** (the phone 4, the tablet 6, the computer 8), even where the height has room
   for more (a tablet upright: at 768x1024 the floor panel ends about a third of the screen above its bottom - the evidence
   `floor-fit-card-he-12-768x1024.png`).
   a. (recommended) Keep it: the existing specs and the owner's earlier answers fix these pages; the height only takes rows away.
   b. Let the height add rows too (the same measure, loosening as well as tightening).

   Built: a.
2. **A low wide window (1024x700) shows the panels one at a time with the steps**, as below 1024 px (the quick start's column alone
   was taller than the screen).
   a. (recommended) Keep it: every panel gets the whole width, nothing scrolls, the steps are the ones the tablet already has.
   b. Keep the three columns there and make the quick start's column shorter instead (its choices on fewer lines).

   Built: a.
3. **A phone lower than 640 px** (390x600, English): the card alone is 8 px taller than the screen - below the row's lowest size
   (360x640).
   a. (recommended) Leave it: 640 px is the lowest phone height the structure rows test; nothing of the list is left to take there.
   b. A follow-up row: the card alone puts its kind choices in a list field below about 620 px.

   Built: a.
4. **The building picture's step** pages its floors by 10 (TENANTS-STRUCT-2690), by count, not by height; with the panels one at a
   time on a low window (1024x700, 360x640) a tall building's picture alone was not measured in this row.
   a. (recommended) A follow-up row: the picture's step pages its floors by the height it has, as the list does now.
   b. Leave it.

   Built: nothing (a. is a new row).
5. **The computer's page keys stand beside the list** (the tablet's two keys one above the other), instead of the row of keys under
   it - a floor of more than 8 on a computer looks different.
   a. (recommended) Keep it: the row under the list cost a row of apartments (1280x720: 36 px), and the tablet's look is reviewed.
   b. Bring the row of keys back on screens tall enough for it.

   Built: a.
6. **The quick start alone on a computer lower than 610 px** (review F-1, measured): at 1280x600 it is 8 px taller than the screen in
   both languages and in either layout (side by side it is taller still) - the floor step fits there; before this row the quick start
   chosen at that size scrolled the same, and it was hidden when the panels turned. The quick start is not the floor step, so this row
   does not take from it.
   a. (recommended) A follow-up row: the quick start fits a computer of 600 px (its steppers two to a line, or its example shorter).
   b. Leave it: 600 px is the lowest computer height the row sweeps.

   Built: nothing (a. is a new row).

The design skill (`impeccable`) asks to probe the user once before a refinement; this row's brief says not to stop to ask, so the
recommendation was built and the questions are here instead.

## 10. Review fixes (2026-12-20, review of 94b4c645a: approved with fixes)

The owner's answers to the reviewer's questions, by the recommendation: **2a** - F-1 is fixed before the train; **3a** - the computer
keeps no visible page counter (the page's place is the screen reader's status line only, as built; question 5 above stays a).

* **F-1 (medium) - the panel being worked on stays on screen.** When the measure turns the panels one at a time on a wide window
  (`data-fit-steps`), the panel shown was the step chosen before - the building, at first - since side by side nothing changes the
  step: work in the quick start or the floor panel, and the panel holding the focus was hidden and the focus lost. Now the step turned
  to is the panel being worked on: the last action's - a pointer or the focus in a panel, or a step chosen after it (the steps'
  control, a unit or a floor picked, a plan to look at; `step` is a setter, so choosing the step already chosen counts too) - else the
  one that holds the focus (`closest('.cols > [data-step]')`); its focus stays. The last action comes first because a unit picked in
  the building's picture is the floor's work while the focus stays on the picture's key: the first green run, focus first, showed the
  building there (6 of the first green run's 10 failures: the sweeps, the tablet's 1024x700 floors and empty floor). The reviewer's
  estimated way there ("+ Floor" in the quick start) does not get there with the specs' building: the new floor's form makes the quick
  start shorter (the probe, not committed: at 1280x640-800 the three panels stay side by side). The test takes the same turn by the
  window: the focus on the quick start's plus key at 1280x800, the window lowered to 1280x620 (measured by a probe, not committed: the
  panels turn below 630 px in Hebrew and below 670 in English, and the quick start alone fits from 610 px; at 600 it is 8 px taller
  than the screen - question 6); then a click on the floor panel's title (no focus) and lower to 1280x600.
* **F-5 - the focus in a field survives a new layout.** The focus kept was only the floor step's keys (an apartment, the back and page
  keys). Now any element: the element itself while it is in the page; drawn anew (the card alone is a new card), the one element its
  own data attributes find (not the `data-sw-*` a design-system component adds - sw-field marks the field it wraps, not this screen) -
  several (a plus key of three steppers) is no answer - with a field's caret; and the list-or-card view turned
  on with the focus in the card (its fields, its question) shows the card, not the list. The test types "12" in the card's name field at
  390x844, the caret after the "1", and lowers the phone to 390x700 (the card alone, drawn anew): the field keeps the focus, the text
  and the caret.
* **F-3 (low) - a key that flaps holds the tight layout.** A size that comes and goes with the layout itself (a bar that shows only
  while the page is short) would restart the fit over and over - the loosest layout and the tight one in turn. `fitRestarts`
  (structure-logic.ts) keeps the restarts of the last second; a key restarted for twice in it holds the third time - the layout stays as
  drawn (its rows within the width's) and only tightens (`floorFitStep`'s `hold`). A window dragged through new sizes never repeats a
  key so fast and is never held. Counting by key, not all restarts, is the cheaper guard that does not hold a drag.
* **F-2 (low) - decision, documented: the layout does not loosen for the same key.** For one key (the scroller's size, the building,
  the floor and its unit count, who edits, a dry run, the language) the measure only tightens. A question that closes, a shorter card
  or a font that loaded does not give rows back; the next key does (a resized or turned screen, another floor, a unit added or
  removed, the other language). Why: loosening while the user works would draw a looser layout, measure it, and tighten again - the
  back-and-forth the row forbids - and the cost is a row or the list-or-card view until the next key, never a scroll. (The review's
  text did not reach this row: F-2 is documented as understood from the coordinator's note.)

### 10.1 Tests (real results, the PC)

| Run | Where | What | Result |
| --- | --- | --- | --- |
| Red | PC, `--workers=1` | the red tests (`e8740a366`) on the build of `59f81d064` | unit: the spec cannot load (`FIT_FLAP_MS` is not exported); evidence `-g "review F-"`: **4 failed** (F-1 he and en: the building shown, the focus lost; F-5 he and en: the focus, the text and the caret lost), 8 skipped (other projects) |
| Green run 1 | PC, `--workers=1` | the 7 evidence and 6 unit specs (section 5.4) | unit 44 passed; evidence 127 passed, **10 failed**: 6 a pick in the building's picture shown as the building (the sweeps on the computer and the tablet, the tablet's 1024x700 floors and empty floor) (focus first - the order fixed, section 10 F-1), 2 the quick start alone at 1280x600 8 px over (the test moved to 620, question 6), 2 the focus display listing sw-field's `data-sw-field-named` (the test leaves out `data-sw-*`; the code's selector too) |
| Probe | PC, not committed | 1280 x 720-590, he and en, the focus on the quick start | the panels turn below 630 px (he) and 670 (en); the quick start alone fits from 610 px, 8 px over at 600 and 18 at 590, in both languages |
| Green run 2 (`720582129`) | PC, `--workers=1` | the same | tsc 0 (both configs), eslint 0, build clean, entry 680,990 B gzip, impeccable detect `[]`, design ratchet OK; unit **44 passed** (35 s); evidence **137 passed**, 0 failed, 130 skipped in 11.8 min (the row's spec 42 of 42) |

Mutations at `720582129` (each reverted, the sources compared after; the component's each built):

| Mutation | Caught by | Result |
| --- | --- | --- |
| F3a a key held only the fourth time (`>= 3`) | the unit spec (flapping keys) | caught, 1 failed |
| F3b `hold` ignored | the unit spec (held keys) | caught, 1 failed |
| F3c held rows not within the width's | the unit spec (held keys) | caught, 1 failed |
| F1a the panel worked on not set on the turn | F-1 he and en | caught, 2 failed |
| F1b no pointer as an action | F-1 he and en (the click on the floor's title) | caught, 2 failed |
| F1c the focus before the last action | the computer's sweeps he and en | caught, 2 failed |
| F1d a step chosen is no action (the setter does not mark) | the computer's sweeps he and en | caught, 2 failed |
| F5a no element drawn anew found by its selector | F-5 he and en | caught, 2 failed |
| F5b no caret back | F-5 he and en | caught, 2 failed |
| F5c the selector keeps sw-field's `data-sw-*` | F-5 he and en | **survived** (2 passed): sw-field marks the new field before the focus comes back, so the full selector finds it too; the exclusion is kept as a guard for the order of those marks |

The evidence shots: the 11 committed ones were compared with this run's - 8 byte-identical, 3 (he 1024x700, 1280x720, 768x1024)
differ by 11-106 pixels of font antialiasing in a thin strip, the same layout; they are not replaced. No pixel baseline changed.

## 11. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750` (add it if the train has not: P3, frontend, 2.75,
  source = the questions 1a of TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 and TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750): `status`
  -> REVIEW, `commit` = the pushed head of this branch, `evidence` += `2026-12-20: built red-first on
  pilot/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 (from pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 452e1b2e9); PC red: unit
  spec cannot load, evidence 22 failed / 16 passed (614239fd7 spec on the base build) -> green 59f81d064: evidence 133 passed with
  the paging-tablet, low-phone, paging-phone, EN-layout, parking and structure specs, unit 42 passed, tsc / eslint / design ratchet /
  impeccable detect / build clean, entry 680,997 B gzip; 7 mutations caught (5 logic, 2 component); the floor step never scrolls at
  360x640-1440x900 (11 sizes, he and en, floors of 4 / 8 / 12, page 2, the question, loading / error / empty) - formerly up to
  133 px; review 94b4c645a approved with fixes -> red e8740a366 (unit spec cannot load; evidence 4 failed) -> green 720582129
  (evidence 137 passed, unit 44 passed, entry 680,990 B gzip; 9 of 10 mutations caught): the panels turned show the panel worked on
  with its focus (F-1), the focus and the caret in a card field survive a new layout (F-5), a flapping key holds the tight layout
  (F-3), the layout never loosens for one key - documented (F-2); server lanes NOT_RUN (2.75 gate); owner questions 1-6; evidence
  docs/design/evidence/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750/; details docs/changes/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750-1` (task
  `TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750`, frontend evidence, `tests/evidence-tenants-floor-fit-by-height-2750.spec.ts`, 3
  projects): "The structure screen's floor step never scrolls at 360x640, 390x700, 412x780, 390x844, 390x885, 412x915, 768x1024,
  1024x700, 1024x768, 1280x720 and 1440x900, Hebrew and English, with floors of 4, 8 and 12 - the card, the list, page 2 and the
  remove question - nor while loading, after an error, with no buildings or on an empty floor; the page shows whole rows of two, at
  most the width's page (4 / 6 / 8), its 44 px keys named and beside the list; where the list and the card do not fit together the
  card shows alone with the back key; a resized window measures again and gets its rows back; height sweeps never scroll and every
  layout holds still; a wide window that turns the panels one at a time shows the panel worked on with its focus, and a phone turned
  lower while typing in the card keeps the field's focus, text and caret". `status` stays NOT_RUN until the train's gate runs it;
  `notes` += `PC 2026-12-20 at 720582129: 42 of 42 (he and en, 3 projects); server NOT_RUN (2.75 gate)`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750-2` (same task, frontend unit,
  `tests/unit-tenants-floor-fit-2750.spec.ts`): "The floor step's measured fit tightens in order - fewer rows side by side (never
  under two), the panels one at a time, fewer rows, the list or the card one at a time, fewer rows to one - restarts on a new key,
  takes a single pixel over as an overflow, and on 2000 modelled screens only tightens, ends within 10 steps and holds; a key restarted
  for twice within a second holds the tight layout, a window dragged through new sizes never". `status` PASS on the PC; `notes` +=
  `PC 2026-12-20 at 720582129: 10 of 10`.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
