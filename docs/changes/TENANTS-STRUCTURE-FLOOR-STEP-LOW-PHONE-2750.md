# TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 - on a low phone the floor step shows the apartment list or the apartment card (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750`, from `origin/pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750` a850df196 |
| Source | `docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md` section 1 and question 1a (207-226 px of scroll at 360x640 with any floor) |
| Priority | P3, frontend |
| Acceptance | On a phone lower than about 700 px (360x640), choosing an apartment in the structure screen's floor step opens its card in place of the list, with a back button that returns to the same page and selection, so the step never scrolls in Hebrew or English; taller phones, tablet and desktop unchanged; evidence at three sizes in both languages; change note |
| Commits | red `0d044d866` (tests only); green `64b953a67` (code, two new texts); this note and the evidence in the next commit |

## State and next step

**State:** built red-first and tested on the PC (Windows, the PC's fonts), section 4. At **360x640** the acceptance is met: the
floor step never scrolls - the list, the card, the questions, both pages of a floor of 7, Hebrew and English. The taller phones, the
tablet and the desktop measure byte for byte as at red. Pushed. The test server was closed to this row (the 2.74 gate): its lanes are
NOT_RUN, with the commands (section 4.3).

**Next:** the lead registers the row (section 9); the train's gate runs the spec on the server. Phones between 700 and about 885 px
tall still scroll as before (section 5) - the owner's question 1.

## 1. What was wrong

Measured by TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 on the test server (its change note, section 1): at **360x640** the shell is 577 px
high and the floor step alone 557 px - the title row with the stepper (44), the list (76, two rows), the unit card (255), the copy box
(87), the note (29) and the gaps - under the page head (80 px Hebrew, 61 English) and the steps (36). The shell scrolled **226 px**
(Hebrew) and **207 px** (English) with a floor of only 4 apartments. Paging the list could not fix it: even an empty list left some
150 px too many. The list and the card together are taller than the short phone.

## 2. What changed

* **`frontend/src/tenants/tenants-structure.ts`**
  * **A low phone**: the shared phone query and a height of at most 699 px (`(max-width: 767px) and (max-height: 43.6875em)`; em, so
    the design ratchet's px count does not grow). The component listens to it, as it does to the phone query.
  * **There the floor step shows one thing at a time** - the list, or the chosen unit's card - when the user can edit and the floor
    has units (a reader, a dry run and an empty floor keep the one view: there is nothing to open).
    * **The list** (`data-view="list"`): the floor's title row with the stepper, the paged list (4 a page, the keys beside it, as
      before), the copy box and the note. No card under it.
    * **Choosing a unit** - in the list or in the building picture - **opens its card in the list's place** (`data-view="card"`).
      The stepper's "one fewer" asks its question there too (the question, or the move of the unit's cards, takes the card's place).
    * **The card's head**: a back key and the unit's name ("דירה 1" / "Apartment 1", with its card count when it has cards). The
      back key has the look of the page keys beside the list (thin border, the medium radius, the surface colour, at least 44 x 44
      px), shows the floor's name beside a back chevron that turns with the reading direction (the interface's `chevronBack`), and
      is named "חזרה אל קומה 1" / "Back to קומה 1" (the visible floor name is inside the accessible name).
    * **Back** returns to the list on the chosen unit's page, the unit still chosen (marked), and drops an open question. Removing
      the unit returns to the list as well (the unit is gone; the first unit is chosen in its place, as before).
    * **The focus follows the view**: on the back key when the card opens (also after a merge, whose question disappears); on the
      chosen unit when the list comes back (also after a removal). Nothing falls to the document.
    * **The card stands on the panel itself** there: the panel is the card, so its fields no longer sit in a second, grey box inside
      it (a card in a card - the `impeccable` craft floor's "nested cards" - and 16 px of height the short phone does not have). A
      question (remove, merge, move the cards) keeps its box. The copy box and the note stay with the list.
  * Taller phones (390x844, 412x915), the tablet and the desktop: no change - the list and the card together, no back key (the
    `detail` flag is set on every choice but read only on a low phone).
* **`frontend/src/i18n/tenants-structure.ts`** and **`frontend/src/i18n/lang/en/i18n/tenants-structure.ts`** - two new texts in the
  structure screens' catalogue, Hebrew and English, with the same placeholders:

  | Key | Hebrew | English |
  |---|---|---|
  | `unitBack` | חזרה אל {floor} | Back to {floor} |
  | `unitTitle` | {kind} {label} | {kind} {label} |

  (`{kind}` is the site kind's word for a unit as the kind pills write it - "דירה" / "Apartment", "יחידה" / "Unit" - so the English
  head starts with a capital.)
* **Tests:** `frontend/tests/evidence-tenants-floor-step-low-phone-2750.spec.ts` (new); `evidence-tenants-floor-paging-phone-2750.spec.ts`
  drops its 360x640 case (a floor of 5-8 scrolling as much as a floor of 4), which the new spec holds now, paging included.

## 3. Decisions

1. **The threshold is the acceptance's "about 700 px"**: 699 px and lower. Section 5 measures what happens between 700 px and the
   taller phones; question 1.
2. **The back key shows the floor's name**, not the word "back": the user sees where it goes (the platform pattern of a back key that
   names the screen it returns to), and the accessible name says "back to" in full.
3. **The focus goes to the back key when the card opens**, not to the card's first field: the keyboard and the screen reader land on
   the head of the new view, and one Tab reaches the name field. Back puts it on the chosen unit, which is where the user came from.
4. **The card's fields stand on the panel** on the low phone only (section 2); the wide screens keep the card's box beside the list.
5. **Removing a unit returns to the list**; renaming, a kind, an area and a merge keep the card (the unit is still there).

## 4. Tests (real results)

All on the PC (Windows, the Chromium of the repository's Playwright, through `run_heavy.sh`, 2 workers), each candidate an export of
its commit with the node modules linked (package-lock identical). The green candidate is the red commit with the code diff applied,
byte for byte the diff committed as `64b953a67` (checked with `cmp`). Nothing ran on the test server (closed for the 2.74 gate).

| # | What | Red (`0d044d866`) | Green (`64b953a67`) |
|---|---|---|---|
| 1 | `evidence-tenants-floor-step-low-phone-2750.spec.ts` (new), 3 projects | **4 failed, 8 passed** | **12 passed** |
| 2 | `evidence-tenants-floor-paging-phone-2750.spec.ts` (without its 360x640 case) | 24 passed | 24 passed |
| 3 | Neighbours: `evidence-tenants-en-layout-2750`, `evidence-tenants-unit-kind-parking-2740`, `evidence-tenants-structure-2690` | - | **51 passed** |
| 4 | Unit (`playwright.unit.config.ts`): `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-tenants-structure-2690`, `unit-tenants-unit-kind-parking-2740` | - | **31 passed** |
| 5 | `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | - | exit 0 / exit 0 |
| 6 | `eslint` on the three source files and the two specs | - | exit 0 (0 errors; the specs are outside the lint config: 2 "file ignored" warnings) |
| 7 | `scripts/design_ratchet.py` | - | exit 0, "no count above the baseline" (px-literal 25506, scroll-container 13: unchanged) |
| 8 | `npx vite build` | - | exit 0 |
| 9 | `impeccable detect` on `tenants-structure.ts` (the design skill's detector, static) | - | no finding |
| 10 | Second green, `0be576f6a` (TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750, cut from this row): rows 1-8 and the tablet spec | - | **99 passed, 0 failed**, 78 skipped; unit 31 passed; tsc, eslint, ratchet, build clean - this row's spec 12 passed again |

* Red run: 6 failed, 32 passed, 58 skipped (4.2 min). The four failures of the new spec are its four 360x640 tests (Hebrew and
  English, floors of 4 and 7): the list stays when the card should take its place (`[data-unit-list]` count 1, expected 0). The other
  two were a measuring scratch spec of this work (never committed; a navigation bug of its own, fixed before green). The eight
  taller-phone, tablet and desktop tests pass at red: "unchanged" is held from the base.
* Green run of this commit: 4 failed, 95 passed, 72 skipped (6.9 min). The four failures are the four tablet tests of the next row's
  new spec, which rode in the same run as that row's red (its change note); rows 1-3 of the table: 12 + 24 + 51 passed.
* The skipped tests are the specs' own project bounds (the phone tests skip on the tablet and desktop projects, and the reverse).
* The pictures and measurements in the evidence folder come from the second green run (row 10): the first run's output folder was
  emptied by the unit run that followed it in the same job. At the phone sizes, and on the tablet and desktop with a floor of 4 (one
  page), the two commits run the same code, and the run's 8 taller-phone, tablet and desktop measurements are byte-identical to the
  red run's.

### 4.1 Measured at 360x640 (green)

The shell is 577 px high; the page head 99 px in Hebrew (three lines at 360 px wide) and 61 in English; the steps 36.

| View | Hebrew: floor step | English: floor step | Shell scroll |
|---|---|---|---|
| The list (floor of 4; floor of 7, page 1 and page 2) | 294 px | 279 px | **0** |
| The card (unit 1; unit 6, on page 2) | 277 px | 317 px | **0** |
| The stepper's remove question, in the card's place | 165 px | 165 px | **0** |

Before (the base, measured on the test server by TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750): 226 px (Hebrew) and 207 px (English) of
scroll with any floor. The back key measures 44 px high. Taller phones, tablet, desktop (green = red, byte-identical): 390x844 and
412x915 never scroll (floor step 517 px Hebrew / 543 English at 390x844); the tablet's floor step 523 / 554 px, no scroll; the
desktop, no scroll.

### 4.2 Evidence

`docs/design/evidence/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750/`, 22 pictures from the green run, each looked at:

* **360x640**, Hebrew and English: `list-<lang>-4-p1`, `card-<lang>-4-1`; `list-<lang>-7-p1`, `card-<lang>-7-1`, `list-<lang>-7-p2`,
  `card-<lang>-7-6` (unit 6, opened on page 2); `ask-<lang>-7` (the stepper's remove question in the card's place).
* **Taller phones**: `floor-<lang>-7-390x844`, `floor-<lang>-7-412x915` - the list and the card together, as before.
* **Tablet and desktop**: `floor-<lang>-4-tablet`, `floor-<lang>-4-desktop` - as before.

What the eye checked: the back key has the page keys' look and its chevron points back in the reading direction (right in Hebrew,
left in English); a long head is cut with an ellipsis, not wrapped; the card's fields stand on the panel (no box in a box); nothing is
cut at the bottom and the bottom bar covers nothing; the chosen unit is marked when the list comes back. The floor's own name ("קומה
1") stays Hebrew in English: it is the site tree's data, not an interface text.

### 4.3 NOT_RUN (with the command to run them)

* **The test server** (Linux, the gate's fonts) - closed for the 2.74 gate. After the gate:
  `git -C ~/smplwisebms fetch -q origin && git -C ~/smplwisebms worktree add --detach ~/work/floor-low-2750 origin/pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750`,
  then in `~/work/floor-low-2750/frontend`: `ln -s ~/smplwisebms/frontend/node_modules node_modules && npx vite build && SW_BASE_URL=http://127.0.0.1:47631/ ~/work/slotb.sh npx playwright test tests/evidence-tenants-floor-step-low-phone-2750.spec.ts tests/evidence-tenants-floor-paging-phone-2750.spec.ts tests/evidence-tenants-en-layout-2750.spec.ts tests/evidence-tenants-unit-kind-parking-2740.spec.ts tests/evidence-tenants-structure-2690.spec.ts --workers=4`
  (expected: 87 passed), then `npx playwright test -c playwright.unit.config.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-i18n-lang-packs-2443.spec.ts tests/unit-tenants-structure-2690.spec.ts tests/unit-tenants-unit-kind-parking-2740.spec.ts --workers=4`
  (expected: 31 passed); remove the worktree afterwards.
* The full gate and the pixel lanes: the train's gate.
* A real phone, a screen reader (the names and the focus were checked in the DOM and with the keyboard in Playwright only), and the
  add-on: not in this row.

## 5. Between 700 px and the taller phones (measured, green)

A measuring scratch spec (not committed) ran in the second green run on the phone project: a floor of 4, unit 1 chosen.

| Size | One at a time | Hebrew: shell scroll | English: shell scroll |
|---|---|---|---|
| 360x640 | yes | 0 | 0 |
| 375x667 | yes | 0 | 0 |
| 360x700 | no | 185 px | 133 px |
| 360x740 | no | 145 px | 93 px |
| 360x800 | no | 85 px | 33 px |
| 390x700 | no | 126 px | 133 px |
| 390x760 | no | 66 px | 73 px |
| 390x844, 412x915 (the spec) | no | 0 | 0 |

With the list and the card together the shell's content is 822 px high in Hebrew at 360 px wide (the head wraps to three lines), 763
at 390 wide, and 770 in English: a phone needs about 885 px (Hebrew, 360 wide) or 833 px (English) of window to show both without
scrolling. Between 700 px and that height the step scrolls as it did before this row - the acceptance's "about 700 px" stops there.
Question 1.

## 6. What did not change

* Phones of 700 px and taller, the tablet and the desktop: the list and the card together, exactly as before (the spec's taller-phone,
  tablet and desktop tests pass at red and at green).
* The phone's paging (4 a page, the keys beside the list) and the wide screens' list.
* A reader (no card), a dry run (the hint), an empty floor (its "remove the floor" question) on a low phone: the one view, as before.
* The note of a write (removed, merged) is shown in the building step, as before.

## 7. Merge notes

* Pixel baselines: no `pixel-*` spec and no `toHaveScreenshot` baseline shows this screen's floor step (the only Tenant Relations
  baseline is the notice board's). **No baseline changes; nothing to refresh.**
* The branch is cut from `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750` (its paging is the ground of this row); merge it after that
  branch. `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750` is cut from this branch.
* Evidence: `docs/design/evidence/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750/` (section 4).

## 8. Questions for the owner (built with the recommendation)

1. **Phones from 700 to about 885 px tall still scroll the floor step** when the list and the card show together (section 5: 360x800
   85 px Hebrew / 33 English; 390x760 66 / 73). The acceptance fixed "about 700 px", so this row stops there.
   a. (recommended) A follow-up row: the one-at-a-time view turns on by measure - on a phone, whenever the list and the card do not
      fit the height together - instead of at a fixed height; 390x844 and 412x915 stay as today, because they fit.
   b. Raise the fixed height to about 890 px: every phone up to 412x915 shows one thing at a time (390x844 too, which fits today).
   c. Leave it.

   Built: the acceptance only (a. is a new row; nothing of it is in this branch).

## 9. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750`: `status` -> REVIEW, `commit` = the pushed head of
  this branch, `evidence` += `2026-12-20: built red-first on pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 (from
  pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 a850df196); PC red 4 failed / 8 passed (0d044d866) -> green 12 passed, 87 with the
  paging-phone, EN-layout, parking and structure specs (64b953a67), 99 passed with the next row (0be576f6a), unit 31 passed, tsc /
  eslint / design ratchet / build clean; 360x640 never scrolls (list, card, questions; he and en); taller phones, tablet and desktop
  byte-identical to red; server lanes NOT_RUN (2.74 gate); phones of 700-885 px still scroll (owner question 1); evidence
  docs/design/evidence/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750/; details docs/changes/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750.md`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750-1` (task
  `TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750`, frontend evidence, `tests/evidence-tenants-floor-step-low-phone-2750.spec.ts`, 3
  projects): "On a phone of 699 px or lower (360x640) the structure screen's floor step shows the unit list or the chosen unit's card,
  never both: choosing a unit opens its card in the list's place with a 44 px back key named 'back to <floor>' that takes the focus;
  back returns to the same page with the unit still chosen and focused; the stepper's remove question takes the card's place; nothing
  scrolls, Hebrew and English; 390x844, 412x915, the tablet and the desktop keep the list and the card together". `status` stays
  NOT_RUN until the train's gate runs it; `notes` += `PC 2026-12-20: 12 of 12 at 64b953a67 and at 0be576f6a (he and en, 3 projects);
  server NOT_RUN (2.74 gate)`.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
