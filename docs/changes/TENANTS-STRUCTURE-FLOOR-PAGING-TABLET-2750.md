# TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 - on the tablet a large floor pages 6 apartments at a time (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750`, from `pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750` 64b953a67 (the two rows touch the same files) |
| Source | `docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md` section 1 and question 2a (a floor of 8 scrolled the tablet 8 px) |
| Priority | P3, frontend |
| Acceptance | On the tablet (1024x768), the structure screen's floor step pages 6 apartments at a time so a floor of 8 never scrolls in Hebrew or English; phone and desktop unchanged; evidence in both languages; change note |
| Commits | red `c3b454bce` (tests only); green `0be576f6a` (code); this note and the evidence in the next commit |

## State and next step

**State:** built red-first and tested on the PC (Windows, the PC's fonts), section 4. On the tablet (1024x768) the acceptance is
met: floors of 7 and 8 page by 6 and never scroll, either page, Hebrew and English; a floor of 6 is one page. The phone and the desktop
keep their pages and do not scroll. Pushed, with TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 merged in (section 7). The test server was
closed to this row (the 2.74 gate): its lanes are NOT_RUN, with the commands (section 4.3).

**Next:** the lead registers the row (section 9); the train's gate runs the spec on the server. A short computer window (1280x720)
still scrolls a little with 8 a page (section 5) - the owner's question 1.

## 1. What was wrong

Measured by TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 on the test server (its change note, section 1): on the tablet (1024x768) the
floor editor's list showed up to 8 apartments a page, four rows of two, and a floor of 8 scrolled the screen **8 px** in Hebrew and in
English; a floor of 5 (three rows) fitted. The desktop (1440x900) fitted both.

## 2. What changed

* **`frontend/src/tenants/tenants-structure.ts`**
  * **A tablet**: wider than a phone and narrower than 1280 px - `(min-width: 48em) and (max-width: 79.9375em)`, 768-1279 px (em, so
    the design ratchet's px count does not grow). The component listens to it as it does to the phone query; a changed page size (a
    turned tablet, a resized window) keeps the chosen unit's page (the phone's rule, now one method, `keepPage`).
  * **The tablet pages the unit list by 6** (three rows of two); the phone keeps 4, the desktop 8.
  * **The keys stand beside the list, not under it.** A row of keys under the list costs as much height as the fourth row it saves
    (the phone row's finding: a key row is about one row of cells with its gap), so a floor of 8 would still have scrolled. In the
    tablet's narrow column (about 250 px inside the panel) a key at either side of the list - the phone's layout - would take two
    cells' width and leave the cells some 75 px, too narrow for "1" beside "2 כרטיסים". So **the tablet's two keys stand one above the
    other at the list's end**, up and down - the desktop's own pager icons (`chevronUp` / `chevronDown`) for a list that pages
    vertically - each half as tall as the three rows (never under 44 px), in the page keys' look (thin border, the medium radius, the
    surface colour), named "הדירות הקודמות" / "Previous apartments" and "הדירות הבאות" / "Next apartments" (the phone's texts).
  * As on the phone: a short last page keeps three rows (empty slots hidden from assistive technology), so the keys and the card under
    the list never move when the page turns; the page's place is a status line read out by a screen reader; turning a page keeps the
    chosen unit chosen; when the pressed key turns off, the focus moves to the first unit of the page shown.
* No new text: the keys and the status line use the phone row's catalogue texts (`unitsPrev`, `unitsNext`, `unitsPage`).
* **Tests:** `frontend/tests/evidence-tenants-floor-paging-tablet-2750.spec.ts` (new); `evidence-tenants-floor-paging-phone-2750.spec.ts`
  no longer expects the tablet to keep a floor of 8 on one page (its desktop case stays).

## 3. Decisions

1. **"A tablet" is a width, 768-1279 px**, as the acceptance names the tablet and keeps the desktop; the screen's height is not read.
   A short computer window is therefore unchanged - section 5 measures it; question 1.
2. **The keys one above the other at the end** (section 2) rather than at the two sides: measured width, not taste. Both design skills'
   rules hold: 44 px targets (`impeccable` harden / `ui-ux-pro-max` touch targets), the names in the page's language, the cells' focus
   ring.
3. **6 a page, not 5 or 7**: three full rows of two; 6 leaves the tablet's floor of 8 some 30 px to spare (section 4).

## 4. Tests (real results)

All on the PC (Windows, the Chromium of the repository's Playwright, through `run_heavy.sh`, 2 workers), each candidate an export
with the node modules linked (package-lock identical). The green candidate is the red commit with the code diff applied, byte for
byte the diff committed as `0be576f6a` (checked with `cmp`). Nothing ran on the test server (closed for the 2.74 gate).

| # | What | Red (the spec of `c3b454bce` on the code of `64b953a67`) | Green (`0be576f6a`) |
|---|---|---|---|
| 1 | `evidence-tenants-floor-paging-tablet-2750.spec.ts` (new), 3 projects | **4 failed, 6 passed** | **10 passed** |
| 2 | `evidence-tenants-floor-step-low-phone-2750.spec.ts` (the previous row) | 12 passed | 12 passed |
| 3 | `evidence-tenants-floor-paging-phone-2750.spec.ts` | 24 passed (without this row's change) | 22 passed (its two tablet cases of a floor of 8 now skip: row 1 holds them) |
| 4 | Neighbours: `evidence-tenants-en-layout-2750`, `evidence-tenants-unit-kind-parking-2740`, `evidence-tenants-structure-2690` | 51 passed | **51 passed** |
| 5 | Unit (`playwright.unit.config.ts`): `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-tenants-structure-2690`, `unit-tenants-unit-kind-parking-2740` | 31 passed | **31 passed** |
| 6 | `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | - | exit 0 / exit 0 |
| 7 | `eslint` on the three source files and the three specs | - | exit 0 (0 errors; the specs are outside the lint config: 3 "file ignored" warnings) |
| 8 | `scripts/design_ratchet.py` | - | exit 0, "no count above the baseline" (px-literal 25506, scroll-container 13: unchanged) |
| 9 | `npx vite build` | - | exit 0 |
| 10 | `impeccable detect` on `tenants-structure.ts` (the design skill's detector, static) | - | no finding |

* Green run totals: **99 passed, 0 failed**, 78 skipped (7.5 min) - rows 1-4 (10 + 12 + 22 + 51) and two measuring scratch specs
  (2 + 2, never committed; section 5 and the previous row's section 5).
* Red: the first green run of the previous row carried this row's spec (4 failed, 95 passed, 72 skipped in all). The four failures are
  the tablet tests of floors of 7 and 8, Hebrew and English: 8 units on one page where 6 were expected. The tablet's floor of 6 and the
  phone's and desktop's floor of 8 pass at red: "unchanged" is held from the base.
* The skipped tests are the specs' own project bounds (the tablet tests skip on the phone and desktop projects, and the reverse).

### 4.1 Measured (green)

| Size | Floor | A page | Hebrew: floor step / list | English: floor step / list | Scroll |
|---|---|---|---|---|---|
| Tablet 1024x768 | 7 and 8, page 1 and page 2 | 6, keys beside | 552 / 110 px | 554 / 110 px | **0** |
| Tablet 1024x768 | 6 | 6, no keys | 552 / 110 px | 554 / 110 px | 0 |
| Phone 390x844 | 8 | 4, keys at the sides | 517 / 76 px | 543 / 76 px | 0 |
| Desktop 1440x900 | 8 | 8, no keys | 526 / 148 px | 558 / 148 px | 0 |

The list is 110 px on both pages (three rows; the last page's empty slots keep its height), 38 px less than the 148 px of four rows:
the tablet's floor of 8 scrolled 8 px before (test server), so some 30 px are left to spare. The keys measure at least 44 px.

### 4.2 Evidence

`docs/design/evidence/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750/`, 14 pictures from the green run, each looked at:

* **Tablet**, Hebrew and English: `floor-<lang>-7-p1-tablet`, `floor-<lang>-7-p2-tablet`, `floor-<lang>-8-p1-tablet`,
  `floor-<lang>-8-p2-tablet` (page 2 after the next key, by keyboard; the focus on the first unit shown).
* **Phone and desktop**, a floor of 8: `floor-<lang>-8-mobile`, `floor-<lang>-8-desktop` - as before.
* **Short windows** (question 1): `short-window-he-1280x720`, `short-window-en-1024x700`.

What the eye checked: the two keys one above the other at the list's end (on the left in Hebrew, on the right in English), the
disabled one lighter; the cells keep "1" beside "2 כרטיסים" on one line; the card and the copy box do not move between the pages;
nothing is cut at the bottom at 1024x768.

### 4.3 NOT_RUN (with the command to run them)

* **The test server** (Linux, the gate's fonts) - closed for the 2.74 gate. After the gate (this branch holds the previous row too):
  `git -C ~/smplwisebms fetch -q origin && git -C ~/smplwisebms worktree add --detach ~/work/floor-tablet-2750 origin/pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750`,
  then in `~/work/floor-tablet-2750/frontend`: `ln -s ~/smplwisebms/frontend/node_modules node_modules && npx vite build && SW_BASE_URL=http://127.0.0.1:47632/ ~/work/slotb.sh npx playwright test tests/evidence-tenants-floor-paging-tablet-2750.spec.ts tests/evidence-tenants-floor-step-low-phone-2750.spec.ts tests/evidence-tenants-floor-paging-phone-2750.spec.ts tests/evidence-tenants-en-layout-2750.spec.ts tests/evidence-tenants-unit-kind-parking-2740.spec.ts tests/evidence-tenants-structure-2690.spec.ts --workers=4`
  (expected: 95 passed), then `npx playwright test -c playwright.unit.config.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-i18n-lang-packs-2443.spec.ts tests/unit-tenants-structure-2690.spec.ts tests/unit-tenants-unit-kind-parking-2740.spec.ts --workers=4`
  (expected: 31 passed); remove the worktree afterwards.
* The full gate and the pixel lanes: the train's gate.
* A real tablet, a screen reader (the names and the status line were checked in the DOM only), and the add-on: not in this row.

## 5. Short windows (measured, green)

A measuring scratch spec (not committed) ran in the green run on the desktop project with a floor of 8:

| Window | Rule | A page | Hebrew: scroll | English: scroll |
|---|---|---|---|---|
| 1366x768 | desktop | 8 | 0 | 0 |
| 1280x800 | desktop | 8 | 0 | 0 |
| 1280x720 | desktop | 8 | 6 px | 41 px |
| 1024x700 | tablet | 6 | 38 px | 40 px |
| 768x1024 | tablet (one panel, the steps) | 6 | 0 | 0 |

The rule reads the width only (decision 1), so a window lower than the tablet's 768 px - a laptop's browser at 1280x720, or the tablet
with its browser's bars - can still scroll. Question 1.

## 6. What did not change

* The phone: 4 a page with a key at either side of the list; the low phone's one-at-a-time view (TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750).
* The desktop (1280 px and wider): 8 a page, the up / down keys under the list from 9 units.
* A tablet floor of up to 6 units: one page, no keys, the list as before.

## 7. Merge notes

* Pixel baselines: no `pixel-*` spec and no `toHaveScreenshot` baseline shows this screen's floor step. **No baseline changes.**
* The branch is cut from `pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750` (same file), and that branch's head - its change note and
  evidence - is merged into it (a merge commit, no conflict): merging this branch brings both rows. It follows
  `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750`; merged after it, nothing conflicts.
* Evidence: `docs/design/evidence/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750/` (section 4).

## 8. Questions for the owner (built with the recommendation)

1. **A short window still scrolls the floor step a little** (section 5: 1280x720 6 px Hebrew / 41 English with 8 a page; 1024x700 38 /
   40 with 6). The acceptance names the tablet at 1024x768, which fits now.
   a. (recommended) A follow-up row, together with the previous row's question 1a: the floor step pages its units by the height it
      has - as many rows as fit - on every screen, instead of fixed numbers per width.
   b. Add a height to the rule: windows lower than 800 px page by 6 on the desktop too.
   c. Leave it.

   Built: the acceptance only (a. is a new row; nothing of it is in this branch).

## 9. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750`: `status` -> REVIEW, `commit` = the pushed head of
  this branch, `evidence` += `2026-12-20: built red-first on pilot/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 (from
  pilot/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 64b953a67, that row merged in); PC red 4 failed / 6 passed (c3b454bce spec at
  64b953a67) -> green 10 passed, 99 with the low-phone, paging-phone, EN-layout, parking and structure specs (0be576f6a), unit 31
  passed, tsc / eslint / design ratchet / build clean; 1024x768 never scrolls with floors of 6-8 (6 a page, he and en); phone and
  desktop unchanged; server lanes NOT_RUN (2.74 gate); short windows (1280x720) still scroll a little (owner question 1); evidence
  docs/design/evidence/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750/; details docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750.md`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750-1` (task
  `TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750`, frontend evidence, `tests/evidence-tenants-floor-paging-tablet-2750.spec.ts`, 3
  projects): "On the tablet (1024x768) the structure screen's floor step pages its units by 6, with 44 px previous / next keys beside
  the list named in the page's language; the list keeps its height on a short last page; paging keeps the chosen unit and moves the
  focus to the first unit shown when the pressed key turns off; floors of 7 and 8 never scroll, Hebrew and English; a floor of 6 is one
  page without keys; the phone keeps 4 a page and the desktop 8". `status` stays NOT_RUN until the train's gate runs it; `notes` +=
  `PC 2026-12-20 at 0be576f6a: 10 of 10 (he and en, 3 projects); server NOT_RUN (2.74 gate)`.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
