# TENANTS-EN-LAYOUT-PHONE-2750 - the English layout of the structure screen and the payment form (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-EN-LAYOUT-PHONE-2750`, from `origin/pilot/TRAIN-2740` 80716b1b7 (65c4d9df1 + the train's registry commit of this row) |
| Source | `docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md` section 4 (the finding) and the lead's question 5a of that review |
| Acceptance | R-/AT-TENANTS-EN-LAYOUT-PHONE-2750-1: in English at 390 px the structure screen does not overflow (102 px before); at tablet width the quick start's labels do not overlap; the payment form's texts are not clipped; Hebrew is unchanged; evidence at three sizes; pixel baselines refreshed on the runner if they change |
| Commits | red `3b4c6529f`, `f07f75bc5`, `71c4957c9` (tests only); green `209e4a99e` (code, English copy, guide); this note, the evidence and a comment fix in the next commit |

## State and next step

**State:** built red-first; red and green measured on the test server (Linux, the gate's fonts), section 4. Pushed. The PC's
heavy-job queue was 16 deep when the lead moved heavy tests to the server (01:05 update); nothing of this row ran on the PC.

**Next step:** the 2.75 train merges the branch; the lead adds the registry lines (section 8); the owner answers section 7 (built with
the recommendation).

## 1. What was wrong, measured

Measured on the runner at the red commits with this row's evidence spec (section 4):

| Screen | Size | English before | Hebrew before |
|---|---|---|---|
| Structure, floor step | phone 390x844 | the shell scrolls **102 px** with floor 1 (three apartments) picked - the parking row's state; the PC measured the same 102 px - and **62 px** on floor 2 (two apartments). The lead "Floors come from the site tree · ..." was squeezed to a 109 px column beside the mode switch "Edit the structure / Import from a file" (six lines; a 159 px header against Hebrew's 80), and the six English kinds take two pill rows (Hebrew's one) | fits: 18 px to spare with floor 1, 58 with floor 2 |
| Structure, quick start | tablet 1024x768 | "Running 1, 2, 3", "By floor 51, 52" and "Keep the names" drawn over each other in 60 px keys; "Like the other floors" over "Shops" | **the same fault**: "לפי קומה 51, 52" (87 px) and "שמירת השמות" in 62 px keys, drawn over their neighbours; "כמו שאר הקומות" spills |
| Structure, quick start | desktop 1440x900, phone | "Like the other floors" (115 px) spills out of its key (96 px desktop, 109 px phone) | fits (on desktop the two long labels keep only 3.5 and 5.5 px of their key's 10 px padding) |
| Payment form, split control | phone | "The same amount for all" (139 px) in a 114 px key: spills and is cut by the form ("he same amount for a") | fits |

## 2. What changed

* **`frontend/src/tenants/tenants-structure.ts`**
  * A segmented key is never narrower than its label (`sw-segmented::part(key) { min-inline-size: max-content }`, this screen's
    controls only - the shared component is not touched). While every label fits, the keys still share the track equally; a key
    that does not fit moves to the track's next line, in the control's own wrapped look (SEG-WRAP-2480: the track becomes a rounded
    box). In the tablet's narrow quick-start column the English numbering keys take three lines and the ground floor's two.
  * The quick start's two buttons sit at the two ends without the spacer element between them (`.foot.ends`,
    `justify-content: space-between`): the spacer cost one more gap, and "Preview" + "Apply to all floors" took two lines in the
    tablet's column with room for one. Wrapped (Hebrew's tablet), each line starts at the start, as before.
  * The title block keeps a readable column beside the mode switch (`.top .t { flex: 1 1 calc(var(--sw-s-10) * 3) }`): where the
    lead would get less, the switch moves under it instead of squeezing the lead. No state of the evidence reaches it, Hebrew or
    English; it guards a longer translation and a phone with a building chooser beside the switch.
* **`frontend/src/tenants/tenants-payments.ts`** - the same key rule on the payment form's segmented controls
  (`.fgrid sw-segmented::part(key)`): on the English phone the split control's third key ("By area (m²)") moves to a second line
  instead of the first key being cut.
* **`frontend/src/i18n/lang/en/i18n/tenants-structure.ts`** - English copy only (the Hebrew texts are not changed; no new key, so no
  catalogue entry; the placeholders match the Hebrew, as the English ratchet requires):

  | Key | Before | After |
  |---|---|---|
  | `mode.edit` | Edit the structure | Edit |
  | `mode.import` | Import from a file | Import a file (also the import panel's heading before a file is chosen) |
  | `sub` | Floors come from the site tree · {units} are defined here, each floor with its own count | Floors come from the site tree · {units} are set per floor |
  | `who` | Editing the structure: the management company and the system administrator only. Every save is logged. | Management and administrator only · every save is logged |

* **`docs/guides/tenants/MANAGEMENT_GUIDE_EN.md`** - names the import key "Import a file" (two places).
* **Tests:** `frontend/tests/evidence-tenants-en-layout-2750.spec.ts` (new) and `frontend/tests/evidence-tenants-unit-kind-parking-2740.spec.ts`
  (section 6).

## 3. Decisions

1. **Wrap the keys, never the labels.** Both design skills agree: `impeccable` harden (text expansion: containers grow with their
   text; a translated label is never cut) and `ui-ux-pro-max` (a choice's label is essential text: it stacks or wraps, no ellipsis).
   Two-line labels were rejected: in the tablet's 192 px track "Running" alone does not fit a third of it.
2. **The screens' rule, not the component's.** `sw-segmented` keeps `flex: 1 1 0; min-inline-size: 0` everywhere else, so no other
   screen moves; the two Tenant Relations screens set the key's minimum through `::part(key)`.
3. **English copy for the phone's floor step.** That step may not scroll, and English needs a second row for its six kinds (40 px):
   "Apartment Shop Office Storage Parking Vacant" is 378 px with the pills' padding against 316 (no sane padding fits one row, and
   shorter kind names would still not fit). The space comes from English copy instead: the short mode keys widen the lead's column
   from 109 to 216 px (header 159 -> 61 px); the lead fits two lines and the note one (both measured on the runner against the longer
   variants). With floor 1 picked English keeps 11 px to spare (Hebrew 18), with floor 2 51 px (Hebrew 58). A layout change for both
   languages would have moved Hebrew.
4. **Hebrew.** The rules are language-blind, so they move Hebrew only where Hebrew had the same fault or its labels already ate
   their padding - measured layout by layout in section 5. Built with the recommendation of question 1.

## 4. Tests (real results)

All on the test server (Linux, Chromium of the repository's Playwright, `~/work/slotb.sh`, 4 workers at most), in detached worktrees
of the pushed commits; the candidate is the same commit with the uncommitted diff applied, byte for byte the diff committed as
`209e4a99e` (checked with `cmp`). Node modules: the server checkout's, linked (package-lock identical). Nothing ran on the PC.

| # | What | Red | Green (candidate = `209e4a99e`) |
|---|---|---|---|
| 1 | `evidence-tenants-en-layout-2750.spec.ts` + `evidence-tenants-unit-kind-parking-2740.spec.ts` + a temporary layout dumper (not committed), 3 projects | at `71c4957c9`: **6 failed, 30 passed** | **36 passed** |
| 2 | Unit (`playwright.unit.config.ts`): `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-tenants-structure-2690`, `unit-tenants-payments-2690`, `unit-tenants-unit-kind-parking-2740` | - | **43 passed** |
| 3 | Neighbours: `evidence-tenants-structure-2690`, `evidence-tenants-payments-2690`, `evidence-tenants-pay-by-size-2730`, `evidence-tenants-board-2690` (its pixel check included) | - | **83 passed, 1 skipped** (the board's pixel check on the tablet project, skipped by the spec itself) |
| 4 | `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | - | exit 0 / exit 0 |
| 5 | `eslint` on the three source files and the two specs | - | exit 0 (0 errors; the two specs are outside the lint config: 2 "file ignored" warnings) |
| 6 | `python3 scripts/design_ratchet.py` | - | exit 0, "no count above the baseline" (the rules use tokens only) |

The six red failures at `71c4957c9`: the structure screen in English on desktop (a ground-floor label spills from its key), tablet
(the quick start's labels drawn over each other) and phone (floor 2 scrolls 62 px, floor 1 102 px, a key spills); the Hebrew tablet
(the same quick-start overlap); the payment form on the English phone ("The same amount for all" spills and is cut); the parking
spec's English phone test (the shell scrolls).

History of the runs (all on the server): pass 1 at `3b4c6529f` (red 6 failed / 18 passed of 24; the first candidate 3 failed: the
English tablet 8 px over, the English phone 7 px over, and a false overlap of the spec - a note in the form's scrolling body counted
as drawn under the footer buttons; `f07f75bc5` measures visible text only). Pass 2 at `f07f75bc5` (red 6 failed / 30 passed; the
second candidate 1 failed: the parking spec's phone test, 22 px over with floor 1 picked; `71c4957c9` adds that state to this row's
spec). Pass 3 is the table above.

**NOT_RUN** (with the command to run them):
* The PC (Windows) run of the same specs: `bash .../run_heavy.sh` with `npx playwright test tests/evidence-tenants-en-layout-2750.spec.ts
  tests/evidence-tenants-unit-kind-parking-2740.spec.ts --workers=2` (after a build) - the PC queue was full and the lead moved heavy
  tests to the server. The red value the PC measured in the parking row (102 px) is the server's too.
* The full gate and the pixel lanes: the train's gate.
* A real phone and the add-on: not in this row's scope.

## 5. Hebrew: what moved and what did not

The temporary dumper wrote the layout tree (every box, its place and size, every text's width) of 17 Hebrew states at red and green:
the structure screen (desktop and tablet: all panels, then floor 1 picked; phone: the quick start, the building, floor 2, floor 1) and
the payment form (each of the three splits, three sizes). Compared byte for byte:

* **11 identical:** the payment form on desktop and tablet (all splits) and on the phone (by kind, by area); the structure screen's
  phone steps "the building", "the floor" (floor 2 and floor 1).
* **6 changed:**
  * the tablet's quick start, both states (the overlap fixed): "רץ 1, 2, 3" and "לפי קומה 51, 52" on one line, "שמירת השמות" on the
    next; the ground floor's keys on two lines; the screen still does not scroll;
  * the desktop's quick start, both states: the keys keep their padding, so they are no longer equal - numbering 98/98/98 ->
    88/107/99 px, ground floor 98/98/98 -> 111/91/91 px;
  * the phone's quick start: the ground floor's first key 109 -> 111 px;
  * the phone's payment form, "same amount": the split's first key 114 -> 115 px.
* The quick start's two buttons: unchanged in every Hebrew state (the spacer's removal moves nothing; on the tablet they still wrap to
  two lines starting at the start).

## 6. Merge notes

* `frontend/tests/evidence-tenants-unit-kind-parking-2740.spec.ts` (row TENANTS-UNIT-KIND-PARKING-2740, in 2.74): its English
  floor-editor test had a phone-only branch ("the parking pill adds no row and no height") that stepped around the overflow this row
  removes; it now runs the full no-scroll check on every project, and the helper it used is removed. On the runner the old branch
  failed anyway (with five kinds the English pills fit one row there, with six two).
* Pixel baselines: no `pixel-*` spec and no `toHaveScreenshot` baseline shows these two screens (the only Tenant Relations baseline is
  `evidence-tenants-board-2690.spec.ts-snapshots`, the notice board's "off" state, which passed unchanged in row 3). **No baseline
  changes; nothing to refresh.**
* Evidence: `docs/design/evidence/TENANTS-EN-LAYOUT-PHONE-2750/` - the structure screen in both languages at three sizes
  (`structure-<lang>-<state>-<size>.png`: desktop and tablet `all` and `unit`; phone `wizard`, `building`, `floor`, `unit`), the
  payment form's "same amount" split in both languages at three sizes plus the English phone's "by area", and four `before-*` shots
  from the red commit (the English tablet, the English phone with floor 1, the English form, the Hebrew tablet).

## 7. Questions for the owner (built with the recommendation)

1. **The Hebrew quick start moved too.** On the tablet it had the same overlap as English (fixed); on desktop its keys are no longer of
   equal width (88/107/99 px instead of 98 each), because the two long Hebrew labels get their padding back.
   - a. **Keep it** (recommended, built): one rule for both languages, no label touches its key's edge.
   - b. Keep the Hebrew desktop exactly as before: a tighter key padding (3 px) on these two screens, so the keys stay equal while the
     label fits; English then gets the same 3 px edge.
2. **The English copy** (section 2): "Edit / Import a file", the shorter lead, the one-line note.
   - a. **Keep it** (recommended, built): the phone's floor step fits without a scroll, with room to spare.
   - b. Other wording of the same length: send it; the limits are two lines for the lead and one for the note on a 390 px phone.
3. **A larger floor on the phone** (found, not changed): the floor step lists up to 8 apartments in two columns, 40 px a row. From
   the measured room (not run): Hebrew fits up to 4 apartments; with 5-6 it would scroll about 22 px, with 7-8 about 62 px; English
   about 29 and 69 px.
   - a. **A follow-up row** (recommended): on the phone, page the list by 4 (two rows) instead of 8.
   - b. Leave it.

## 8. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-EN-LAYOUT-PHONE-2750`: `status` BACKLOG -> REVIEW, `commit` = the pushed head of this branch,
  `evidence` += `2026-12-20: built red-first on pilot/TENANTS-EN-LAYOUT-PHONE-2750 (from origin/pilot/TRAIN-2740 80716b1b7); runner
  red 6 failed / 30 passed -> green 36 passed, neighbours 83 passed 1 skipped, unit 43 passed; Hebrew moved only in the quick start
  (owner question 1); evidence docs/design/evidence/TENANTS-EN-LAYOUT-PHONE-2750/; details docs/changes/TENANTS-EN-LAYOUT-PHONE-2750.md`.
* `management/test_catalog.json`, `AT-TENANTS-EN-LAYOUT-PHONE-2750-1`: `status` stays NOT_RUN until the train's gate runs it (the
  runner results above are the branch's); `notes` += `runner 2026-12-20 at 209e4a99e: tests/evidence-tenants-en-layout-2750.spec.ts
  with the parking spec, 36 of 36 (3 sizes, en and he); PC NOT_RUN`; `commit` = the branch head when the gate runs it.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
