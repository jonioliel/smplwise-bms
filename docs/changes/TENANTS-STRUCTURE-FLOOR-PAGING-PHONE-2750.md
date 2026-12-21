# TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 - a large floor on the phone pages its apartments instead of scrolling (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750`, from `origin/pilot/TENANTS-EN-LAYOUT-PHONE-2750` 7c7541250 |
| Source | `docs/changes/TENANTS-EN-LAYOUT-PHONE-2750.md` section 7, question 3 (a larger floor on the phone scrolls the floor step) |
| Priority | P3, frontend |
| Acceptance | On a phone the structure screen's floor step shows at most 4 apartments a page, with previous and next keys; a floor of 5 to 8 apartments never scrolls, Hebrew and English, at 360x640 and 412x915; no change on a tablet or a desktop; evidence at three sizes in both languages; this note |
| Commits | red `69ad9e11c`, `e618bafd9` (tests only); green `652792713` (code, the three new texts); this note and the evidence in the next commit |

## State and next step

**State:** built red-first; red and green measured on the test server (Linux, the gate's fonts), section 4. Pushed. Nothing of this
row ran on the PC (its heavy-job queue was full; the lead moved heavy tests to the server at 01:05).

**Acceptance not met in full:** at **360x640** the floor step scrolls with **any** floor - 207 px in English and 226 px in Hebrew with a
floor of only 4 apartments, measured at the base before any change. Paging cannot fix that size (section 1). What this row does there:
a floor of 5 to 8 apartments now scrolls exactly as much as a floor of 4 (up to 80 px less than before), and the spec holds that. The
rest is the owner's question 1 (section 7). At 390x844 and 412x915 the acceptance is met.

**Next step:** the 2.75 train merges the branch; the lead adds the registry lines (section 8); the owner answers section 7 (built with
the recommendations).

## 1. What was wrong, measured

Measured on the test server at the base (`69ad9e11c` = 7c7541250 + the red spec), apartment 1 of floor 1 picked, the floor step shown.
How far the shell scrolls (px; 0 = it fits; the page itself never scrolled, nor anything sideways):

| Floor 1 | 390x844 he | 390x844 en | 412x915 he | 412x915 en | 360x640 he | 360x640 en |
|---|---|---|---|---|---|---|
| 4 apartments (two rows) | 0 | 0 | 0 | 0 | **226** | **207** |
| 5 apartments (three rows) | **22** | **29** | 0 | 0 | **266** | **247** |
| 7 apartments (four rows) | **62** | **69** | 0 | 0 | **306** | **287** |
| 8 apartments (four rows) | **62** | **69** | 0 | 0 | **306** | **287** |

* The list showed up to 8 apartments, two a row; each row past the second cost 40 px. These are the lead's estimates of question 3
  (22-29 and 62-69 px), now measured.
* **412x915** already fitted every floor (its shell is 852 px high against 390x844's 781).
* **360x640**: the shell is 577 px high; the floor step alone is 557 px (the floor panel: the title row with the stepper 44, the list
  76 for two rows, the unit card 255 - the six kinds take two rows of pills there in Hebrew too - the copy box 87, the note 29 - two
  lines at 360 px - and the gaps), under the page head (80 px Hebrew, 61 English) and the steps (36). Even an empty list would leave
  some 150 px too many. This is the screen, not the floor.
* Tablet (1024x768), not in this row: a floor of 8 apartments scrolls the shell **8 px** (both languages), a floor of 5 fits; the
  desktop fits both. Unchanged by this row (the acceptance keeps the tablet and the desktop as they are); owner question 2.

## 2. What changed

* **`frontend/src/tenants/tenants-structure.ts`**
  * The page size of the floor editor's unit list follows the shared phone query (`PHONE_MQ`, `(max-width: 767px)`, the same query
    the rest of the interface calls "a phone"): **4 a page on a phone** (two rows of two), 8 on wider screens as before. The component
    listens to the query, so a turned phone or a resized window keeps the chosen unit's page.
  * **On a phone the keys stand beside the list**, not under it: "previous" at the reading start, "next" at the reading end, each as
    tall as the two rows (76 px) and 44 px wide, in the cells' own look (thin border, the medium radius, the surface colour). A row of
    44 px keys under the list would cost 52 px with its gap - more than the third row of apartments (40 px) it saves - so a floor of 5
    would have scrolled more than before. Beside the list the paged floor is exactly as tall as a floor of 4.
  * A short last page keeps its second row with empty slots (`.uslot`, hidden from assistive technology), so the keys and the unit
    card under the list never move when the page turns.
  * The page's place ("דירות 5–7 מתוך 7" / "Showing 5–7 of 7 apartments") is a status line read out by a screen reader when the
    page turns; on screen the cells' own labels and the off key at either end say it (no row of its own: no height to spare).
  * Turning a page keeps the chosen unit chosen (its card stays open, it is marked again when its page comes back). When the key that
    was pressed turns off (the first or the last page), the focus moves to the first unit of the page shown instead of falling to the
    document; otherwise it stays on the key, so the keyboard can keep paging.
  * The wide screens' up / down keys under the list (9 or more units) keep their look and place; their accessible names said "the
    floors above / below" (a copy of the building picture's keys) and now say "the previous / next apartments"; they share the focus
    rule above. No other change on a tablet or a desktop.
* **`frontend/src/i18n/tenants-structure.ts`** and **`frontend/src/i18n/lang/en/i18n/tenants-structure.ts`** - three new texts in the
  structure screens' catalogue, Hebrew and English, with the site kind's word (`{units}`: apartments / units):

  | Key | Hebrew | English |
  |---|---|---|
  | `unitsPrev` | ה{units} הקודמות | Previous {units} |
  | `unitsNext` | ה{units} הבאות | Next {units} |
  | `unitsPage` | {units} {from}–{to} מתוך {n} | Showing {from}–{to} of {n} {units} |

* **Tests:** `frontend/tests/evidence-tenants-floor-paging-phone-2750.spec.ts` (new).

## 3. Decisions

1. **Keys beside the list, not under it** (section 2). Measured reasoning, not taste: under the list they make a floor of 5 worse. Both
   design skills' rules hold: the keys are 44 px wide and 76 px high (`impeccable` harden / `ui-ux-pro-max` touch targets: 44 px
   minimum), named in the page's language, with the focus ring of the cells, and the chevrons turn with the reading direction (the
   interface's directional icons `chevronBack` / `chevron`). The cells narrow to about 104 px at 360 px wide (from 152, read off the
   shots); the kind word and the card count still fit beside a short label (a long label was already cut with an ellipsis, its full
   name in the tooltip and in the unit card).
2. **The phone is the shared phone query**, not the single-panel breakpoint (1023 px): a portrait tablet (768-1023 px) keeps 8 a page.
3. **360x640 is not forced.** Fitting it means a different floor step on short phones (section 7, question 1); the spec holds what this
   row delivers there instead of hiding the size.

## 4. Tests (real results)

All on the test server (Linux, Chromium of the repository's Playwright, `~/work/slotb.sh`, 4 workers at most), in detached worktrees
of the pushed commits; the candidate is `e618bafd9` with the uncommitted diff applied, byte for byte the diff committed as `652792713`
(checked with `cmp`). Node modules: the server checkout's, linked (package-lock identical). Nothing ran on the PC. The runs ended
(01:47 UTC) before the 2.74 gate began; the server worktrees and outputs of this row were removed afterwards.

| # | What | Red | Green (candidate = `652792713`) |
|---|---|---|---|
| 1 | `evidence-tenants-floor-paging-phone-2750.spec.ts`, 3 projects (the phone tests at 390x844, 360x640 and 412x915) | at `69ad9e11c`: **20 failed, 12 passed, 52 skipped**; at `e618bafd9`: **18 failed, 14 passed, 52 skipped** | part of row 2 |
| 2 | Row 1 + `evidence-tenants-en-layout-2750` + `evidence-tenants-unit-kind-parking-2740` + `evidence-tenants-structure-2690`, 3 projects | - | **83 passed, 52 skipped** (0 failed) |
| 3 | Unit (`playwright.unit.config.ts`): `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-tenants-structure-2690`, `unit-tenants-unit-kind-parking-2740` | - | **31 passed** |
| 4 | `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | - | exit 0 / exit 0 |
| 5 | `eslint` on the three source files and the new spec | - | exit 0 (0 errors; the spec is outside the lint config: 1 "file ignored" warning) |
| 6 | `python3 scripts/design_ratchet.py` | - | exit 0, "no count above the baseline" (px-literal 25506, scroll-container 13: unchanged; the rules use tokens only) |
| 7 | `impeccable detect` on `tenants-structure.ts` (the design skill's detector, PC, static) | - | no finding |

* The skipped tests are the spec's own: the phone tests skip on the tablet and desktop projects (24 x 2) and the tablet / desktop tests
  on the phone project (4).
* Red at `69ad9e11c` (the first spec): the 18 phone tests of a floor of 5, 7 and 8 (the list showed 5 to 8 apartments instead of at
  most 4, and at 390x844 and 360x640 the screen scrolled) and the two 360x640 tests of a floor of 4 (207 / 226 px). The second red commit `e618bafd9` makes the floor of
  4 the 360x640 reference (section 1), so its two tests pass at the base; the 18 fail as before.
* Green, every phone state measured (shell scroll, px): 390x844 and 412x915: **0** for floors of 4, 5, 7 and 8, both pages, both
  languages. 360x640: **207** (English) and **226** (Hebrew) for every floor and page - exactly the floor of 4 (before: up to 287 /
  306). The paged list block is 76 px, the height of the two rows it replaces.
* Tablet and desktop, green = red: a floor of 5 and of 8 on one page, no keys; the tablet's 8 px with a floor of 8 is unchanged
  (question 2).

**NOT_RUN** (with the command to run them):
* The PC (Windows) run of the same specs: `bash C:/cloude/smplwisebms/private/handoff-package/scripts-2026-12-15/run_heavy.sh` with
  `npx playwright test tests/evidence-tenants-floor-paging-phone-2750.spec.ts --workers=2` (after `npx vite build`, with `SW_BASE_URL`)
  - the PC queue was full; the lead moved heavy tests to the server.
* The full gate and the pixel lanes: the train's gate.
* A real phone, a screen reader (the status line and the key names were checked in the DOM only) and the add-on: not in this row.

## 5. What did not change

* Tablet and desktop: the list keeps 8 a page with its keys under it (the spec's tablet and desktop tests: a floor of 5 and of 8 on
  one page, no pager, at red and at green).
* A phone floor of up to 4 units: no keys, the list as before (full width).
* Hebrew and English are laid out by the same rules; the keys mirror with the direction.

## 6. Merge notes

* Pixel baselines: no `pixel-*` spec and no `toHaveScreenshot` baseline shows this screen's floor step (the only Tenant Relations
  baseline is the notice board's, `evidence-tenants-board-2690.spec.ts-snapshots`). **No baseline changes; nothing to refresh.**
* The branch is cut from `pilot/TENANTS-EN-LAYOUT-PHONE-2750` (its English layout fix is the ground this row measures on); merge it
  after that branch.
* Evidence: `docs/design/evidence/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750/` - `floor-<lang>-7-p<page>-<size>.png` (a floor of 7, both
  pages, at 390x844, 360x640 and 412x915), `floor-<lang>-<n>-p1-360x640.png` (4, 5 and 8 on the short phone), `floor-<lang>-8-<tablet |
  desktop>.png`, and four `before-*` shots from the base (a floor of 7 at 390x844 in both languages, a floor of 4 at 360x640, a floor of
  8 on the tablet).

## 7. Questions for the owner (built with the recommendation)

1. **360x640 scrolls with any floor** (207 px English, 226 px Hebrew with 4 apartments; section 1). Paging removed the floor's share
   (up to 80 px); the screen's own height remains.
   - a. **A follow-up row** (recommended): on a short phone (under some 700 px of height) the floor step shows the list and the chosen
     unit's card one at a time - picking a unit opens its card in the list's place, with a "back to the floor" key; the copy box gets
     its own key. Scoped as its own row because it changes how the step works, not only its size.
   - b. Accept that the structure editor scrolls on phones shorter than about 700 px (it is an editor, not a control screen).
   - c. Shrink the step on short phones only (the note line hidden, the copy box folded behind a key): saves about 130 px of the 226 -
     not enough alone.
2. **The tablet scrolls 8 px with a floor of 8** (both languages; 1024x768; section 1). Not changed here (the acceptance keeps the
   tablet as it is).
   - a. **A follow-up row** (recommended): the tablet pages the list by 6 (three rows).
   - b. Leave it.

## 8. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750`: `status` -> REVIEW, `commit` = the pushed head of this
  branch, `evidence` += `2026-12-20: built red-first on pilot/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 (from
  origin/pilot/TENANTS-EN-LAYOUT-PHONE-2750 7c7541250); runner red 20 failed / 12 passed (69ad9e11c), 18 failed / 14 passed
  (e618bafd9) -> green 83 passed (with the EN-layout, parking and structure specs), unit 31 passed, tsc / eslint / design ratchet
  clean; 390x844 and 412x915 never scroll with 4-8 apartments; 360x640 scrolls 207/226 px with ANY floor (acceptance not met there,
  owner question 1); evidence docs/design/evidence/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750/; details
  docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md`.
* `management/test_catalog.json`, new row `AT-TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750-1` (task `TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750`,
  frontend evidence, `tests/evidence-tenants-floor-paging-phone-2750.spec.ts`, 3 projects): "On a phone the structure screen's floor
  step pages its units by 4 with 44 px previous / next keys named in the page's language; paging keeps the chosen unit and moves the
  focus to the first unit shown when the pressed key turns off; a floor of 5-8 never scrolls at 390x844 and 412x915 and scrolls no
  more than a floor of 4 at 360x640; the tablet and the desktop keep 8 a page". `status` stays NOT_RUN until the train's gate runs
  it; `notes` += `runner 2026-12-20 at 652792713 (candidate): 83 of 83 with the neighbours (3 sizes, he and en); PC NOT_RUN`.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
