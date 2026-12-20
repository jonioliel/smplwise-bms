# RELEASE-2750-TRAIN - the 2.75 train: the English structure screen and payment form on a phone, eslint over the tests, the lobby poster with the building's join QR code, the residents' page in Arabic and Russian; the rest of the 2.75 branches prepared in a dry run

Prepared on 2026-12-20. Worktree `C:\cloude\wt-train-2750` (`frontend\node_modules` is a junction to the main checkout, removed only
with `cmd /c rmdir`), branch `pilot/TRAIN-2750`, on `4638984da` (the lead's registry commit of seven 2.75 BACKLOG rows, on the 2.74
train `c96831794`). Every branch merged with `--no-ff`, no rebase, no force, no stash; pushed to `pilot/TRAIN-2750` only. The entry
rule (the owner's): a branch boards only when the watcher's entry check is `ok` on its exact head (`~/smplwise-results/watch.log`,
read only). No job was sent to the test server (it runs the night run and then the 2.74 gate); every check below ran on this PC
through the heavy-job limiter (`run_heavy.sh`) unless it says "direct". No install, no site or device contact. Not built for
release, not tagged, not published, no gate started. No status in `management/*.json` changed (section 8 has the lines).

The branches still waiting for their entry check were merged into a local dry-run branch `scratch/train2750-dry` (never pushed;
a sparse worktree `C:\cloude\wt-train-2750-dry` without `docs/design`, `docs/evidence` and `evidence`, for the PC's disk), in the
lead's order, with `rerere.enabled` on, so the real merges replay the recorded resolutions (section 7).

## State and next step

* **The real train** (`pilot/TRAIN-2750`, pushed): rows 1 to 4 - the four branches green on their exact heads - and three train fixes
  (`2b1baca01`, `120df8ccf`, `65ba30bc1`). Its PC checks are green after the fixes (section 5); its backend tests ran in part (NOT_RUN).
* **Nothing else boarded:** the watcher checked no other head while the night run and the 2.74 gate ran, and the test server stopped
  answering at about 07:30 UTC (the lead: do not wait for it). LOBBY-QR's newer head (`aaa4b9792`) is not in the real train either.
* **The dry run** (`scratch/train2750-dry`, local) holds every branch the lead listed, in order, with the train commits each needs
  (section 7); the real merges replay its resolutions (rerere) and repeat its fix commits.
* **Next:** once the watcher is back, each waiting branch boards on a green check of its exact head, in the order of section 7, with
  `contracts/API_INVENTORY.md` regenerated after the merges that touch it; then 2.74's release commit (the lead's), the 2.75 gate, and -
  before 2.75 is published - LOBBY-QR's real PDF test on the test server (`cd smplwise_vms/backend && python -m pytest -q
  tests/test_tenants_lobby_poster_2750.py -k real_poster`, the branch note's sections 5 and 9; fpdf2 is not on the PC).

## State at handoff 20.12

Written when the lead closed the session (about 09:20 UTC). No merge was started after it.

* **Merged into the real train** (`pilot/TRAIN-2750`, pushed): TENANTS-EN-LAYOUT-PHONE-2750 (`7c7541250`, merge `53c2dabe3`),
  ESLINT-TESTS-2730 (`babe9ba22`, `cc20b5c68`), TENANTS-LOBBY-QR-2750 (`ffb6c7504`, `d31dc9829`), TENANTS-RESIDENT-LANG-AR-RU-2750
  (`681b77b0a`, `1ad7c954e`) - the four green on their exact heads - and the fixes `2b1baca01` (Arabic and Russian lines of 2.73's three
  words), `120df8ccf` (the inline-table rule), `65ba30bc1` (the poster's inks in `src/design`), then this document.
* **Tried in `scratch/train2750-dry`** (local, never pushed; worktree `C:\cloude\wt-train-2750-dry`), **head `a65a084e5`**, 159
  commits over the train's `2b1baca01`: every branch the lead listed - rows 5 to 24 of section 7 (the eleven waiting rows, then
  GATE-ESLINT-TESTS-2750, the newer heads of LEFT-ENABLED / RELAY-ACK / GATE-WINDOWS / LOBBY-QR, FLOOR-PAGING-TABLET with LOW-PHONE,
  SCHEDULES-RESET, NOSCROLL-WIDTH-CHECK, COMMITTEE-MODE-REDRAW) and the train commits they need: the relay coupling in two parts
  (`6ba1e7517`, `bf98171d0`), the migration 0271 -> 0259 (`d56bce996` red, `67802f8fb`), the committee rows' Arabic and Russian lines
  (`977de82a2`, `058c323d2`), five file-local exports (`d15627089`), the step-up coverage (`a41697db1`), the always-run list
  (`a65a084e5`).
* **Conflicts resolved:** in the train - the API inventory (LOBBY-QR) and `resident/store.ts` (LANG-AR-RU); in the dry run - the health
  report's check list and texts (NO-MFA), `gate_app.py` / `gate_committee.py` / the committee evidence fixture (PICKER),
  `committee-mode.ts` (SCHEDULES-UI; RESET; REDRAW in ten places, by its own rule), the gate README and install map (POOL-CHUNKS), the
  security document (LOBBY-QR's newer head), the parking spec (NOSCROLL), and the API inventory (regenerated each time: 2166). All
  recorded by rerere; section 7 has each one.
* **What remains:**
  1. The entry check (the test server is unreachable) of every dry row on its exact head, then the real merges in section 7's order:
     rerere replays the conflict hunks; the fix commits are cherry-picked after their rows; REDRAW's `committee-mode.ts` and
     `committee-schedules.ts` are taken from `c11bfbac5` (its edits outside the conflicts are not in rerere); `contracts/API_INVENTORY.md`
     regenerated after the merges that touch it; LOBBY-QR's newer head as a second merge after its own green check.
  2. The PC checks not read before the handoff: job 1's gate self-tests (`dbe1\summary.txt`) and job 2 (`dfe2\summary.txt`, in the
     scratchpad named in section 7) - above all the residents' entry with REDRAW against its ceiling (question 6).
  3. The train's backend tests beyond the first 104 (section 6), the 2.75 gate, 2.74's release commit (the lead), and before
     publishing 2.75 LOBBY-QR's real PDF test on the test server (`-k real_poster`).
  4. The questions of section 9.

## 1. Contents (merge order)

| # | Row | Branch head | Entry check (watcher) | Merge commit | Merge base with the train |
|---|---|---|---|---|---|
| 1 | TENANTS-EN-LAYOUT-PHONE-2750 | `7c7541250` | ok at `7c754125` (00:55 UTC) | `53c2dabe3` | `80716b1b7` (the 2.74 train) |
| 2 | ESLINT-TESTS-2730 | `babe9ba22` | ok at `babe9ba2` (01:55 UTC) | `cc20b5c68` | `ef00e4b94` (the 2.74 train) |
| 3 | TENANTS-LOBBY-QR-2750 | `ffb6c7504` | ok at `ffb6c750` (01:51 UTC) | `d31dc9829` | `935d17395` (2.73) |
| 4 | TENANTS-RESIDENT-LANG-AR-RU-2750 | `681b77b0a` | ok at `681b77b0` (01:55 UTC) | `1ad7c954e` | `db08eeb55` (TENANTS-COMMITTEE-MODE-2740, in the 2.74 train) |

Every head was checked against the lead's list on `origin` before its merge (all matched). Every merge base is in the train, so each
merge brought only its row's commits. `git merge-tree` before each merge named the conflicts below and no other.

Not in the train: 2.74's release commit (the 2.74 gate runs on `c96831794`; the lead merges its release commit into this train later),
and the eleven waiting rows plus GATE-ESLINT-TESTS-2750 (no entry check on their heads - section 7 holds them ready).

## 2. Conflicts and their resolution

| Merge | File | What met | Resolution |
|---|---|---|---|
| TENANTS-LOBBY-QR-2750 (`d31dc9829`) | `contracts/API_INVENTORY.md` | the generated header line: the train's 2.74.0 / 2164 routes against the branch's 2.73.0 / 2148 | regenerated on the merged tree with `scripts/api_inventory.py`: 2.74.0, **2166 routes** (the train's 2164 + the poster's two `GET` routes); only the header and the two rows changed |
| TENANTS-RESIDENT-LANG-AR-RU-2750 (`1ad7c954e`) | `frontend/src/resident/store.ts` | the imports: the train (2.73's privacy notice link) imports `noticeAddress` from `./base` beside `LINK_RE` and `LOGO_NAME_RE`, and only the type `Lang` from `./text`; the branch imports `LOGO_NAME_RE` and `LINK_RE` on two lines and `isLang` with the type `Lang` (the saved language may be any of four) | both: one `./base` import with the three names, and `isLang` with the type `Lang` from `./text`; both are used in the file (`noticeAddress` for the face's `privacy_notice_url`, `isLang` for the saved choice) |

Merged without a conflict but checked by reading:

* **LOBBY-QR against 2.74:** no file of the row was changed by 2.74 (`tenants-invite.ts`, `invite-logic.ts`, `routers/tenants_link.py`,
  `wire/tenants_link.py`, `services/tenants/file.py`, the invite spec); `services/tenants/activity.py` merged by itself (`link.poster`
  beside the train's words). `scripts/gen_wire_types.py --check` on the merged tree: exit 0 (direct).
* **LANG-AR-RU against 2.73:** the branch was cut from committee mode (2.74) before 2.73's three words of the residents' page reached
  the train: `privacyNotice` (`text.ts`, the privacy notice link) and `copyLimited`, `holdCopy` (`section-privacy.ts`, the number
  change's copy and wait). The branch's ratchet (`tests/unit-resident-lang-2750.spec.ts`: every `{ he, en }` pair under
  `src/resident` has its line in `lang-ar.ts` and `lang-ru.ts`) fails on them on the merged tree; their Arabic and Russian lines are the
  train's commit `2b1baca01` (section 4). `dom.ts` (the branch's `down` icon beside 2.73's `noticeLink`), `text.ts`, `app.ts`,
  `styles.css` and `unit-resident-2690.spec.ts` merged by themselves.
* **ESLINT-TESTS:** the rows merged after it add test files; `npm run lint:tests` on the train after all four is the check (section 5).

## 3. Migration numbering

None of the four merged rows adds a migration (their change notes and diffs). The train ends at 0258 (2.74). The dry run's only new
migration (TENANTS-NUMBER-CHANGE-CLOCK-2750, provisional 0271) becomes 0259 there (section 7).

## 4. Train commits

| Commit | What |
|---|---|
| `53c2dabe3`, `cc20b5c68`, `d31dc9829`, `1ad7c954e` | merge: rows 1 to 4 (section 1) |
| `2b1baca01` | fix(merge): the Arabic and Russian lines of the three 2.73 words of the residents' page (section 2) - **pushed** (`4638984da..2b1baca01`) |
| `120df8ccf` | fix(merge): `unit-i18n-lang-packs-2443.spec.ts`'s rule "no non-Hebrew table is written inline" (CR-I18N-LAZY-LANG-2443) named LANG-AR-RU's two pack files (`src/resident/lang-ar.ts`, `lang-ru.ts`: `const AR / RU = {...}`) as offenders - they are the residents' page's own packs for its own bundle, a part each, reached by `text.ts`'s dynamic import only; the two files (only they) join the rule's exceptions with the reason. Red on the train's unit run (1 failed of 319, exactly these two files), the spec file 10 passed after (PC direct). The branch's own runs did not include the `unit-i18n-*` specs - **pushed** |
| `65ba30bc1` | fix(merge): the design-debt ratchet (`scripts/design_ratchet.py`; `release_check.py` blocks on it) - LOBBY-QR's print view writes its four paper inks as 11 colour literals outside `src/design` (color-literal 1995 against the baseline 1984). A poster prints on white paper whatever the skin, so not the `--sw-*` tokens: the inks are named in a new `src/design/print-ink.ts` (`PRINT_INK`, the same values as the PDF's `lobby_poster_engine.py`) and the sheet reads them; the sheet's text is unchanged. After: the ratchet "no count above the baseline" (1984), eslint on the two files clean, `unit-tenants-lobby-poster-2750` 7 passed (PC direct) - **pushed** |
| this commit | docs(changes): this document |

## 5. Checks (real runs)

All on this PC (Windows, `.venv` Python 3.12, Node 24). "Queue" = through `run_heavy.sh`; "direct" = a small script or one spec
file run in place. The test server was not used.

**The train's UI job (queue, at `2b1baca01`, 20.12 04:23-04:58 UTC):**

| Step | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` (the app) | exit 0 (300 s) |
| `tsc --noEmit -p tsconfig.tests.json` | exit 0 (470 s) |
| `tsc` of `scripts/` | exit 0 (32 s) |
| `npm run lint:src` | exit 0 (351 s) |
| `npm run lint:tests` (ESLINT-TESTS' new half, over every test file the four rows bring) | exit 0 (378 s) |
| `npm run build:addon` | exit 0 (330 s); the source maps moved out of the tree; the build was NOT committed - `www`, `www-public`, `www-resident` restored to the committed files afterwards |
| the first-page budget (`bundle-budget --dir ../smplwise_vms/www --enforce`) | exit 0: entry 680,957 B gzip of 699,000 (-18,043), raw 2,324,185 of 2,396,000 (-71,815); no debug map |
| `node scripts/unused-exports.mjs --enforce` | exit 0 |
| unit specs (`unit-resident-*`, `unit-tenants-*`, `unit-i18n-*`, `unit-count-*`, `--workers=2`) | **318 passed, 1 failed** of 319 (2.1 min): `unit-i18n-lang-packs-2443` "no non-Hebrew table is written inline", offenders exactly `resident/lang-ar.ts`, `resident/lang-ru.ts` - fixed in `120df8ccf`, the spec file 10 passed after (direct) |

**The residents' page entry** (the build above, `www-resident/index.html`'s own assets, gzip; ceiling 43,008 B, `unit-resident-2690.spec.ts`
passed against it in the run): `resident-*.js` 38,991 + `style-*.css` 3,599 = **42,590 B, headroom 418 B** (LANG-AR-RU's branch
measured 42,132 with 876 left; the train adds 2.73's privacy notice and the copy's two words). The packs load when picked:
`lang-ar` 8,987, `lang-ru` 9,724, `committee-mode` 7,495 B gzip.

**After the fixes (direct):** `scripts/design_ratchet.py` no count above the baseline (color-literal 1984; 1995 before `65ba30bc1`);
eslint on `lobby-poster.ts` and `print-ink.ts` clean; `unit-tenants-lobby-poster-2750` 7 passed; `scripts/release_check.py` at
`65ba30bc1`: 26 ok, 2 FAIL expected on a train before the release rebuild (the build stamp of `www` - the UI is rebuilt at the release;
the tag `v2.74.0` - 2.74's own), 1 WARN (no results folder on the PC); one version everywhere (2.74.0), migrations contiguous (258,
last 0258); `scripts/gen_wire_types.py --check` exit 0; `scripts/api_inventory.py` 2166 routes; `scripts/count_forms_check.mjs`
52,642 texts, 0 findings; `scripts/i18n_missing_keys.mjs` (English) missing 20, gap 4, placeholder 1 (none in a file of this train's
rows); the residents' pack ratchet (node, the spec's rule): 303 words, 0 missing, 0 stale; `git diff --check` over the train clean.

**The train's backend (queue, at `65ba30bc1`, 08:03-08:12 UTC):** pytest on LOBBY-QR's file and its neighbours - stopped by me at
6 % for time (section 6): 104 ran, **102 passed, 2 skipped, 0 failed**. ruff was not in the job (the branch's note: clean).

## 6. NOT_RUN

* **The entry check of the eleven waiting rows and of GATE-ESLINT-TESTS-2750 on their exact heads.** The watcher skipped every
  branch while the night run and the 2.74 gate ran ("test run in progress, skip"); from about 07:30 UTC the test server did not answer
  at all (`ssh: connect ... Connection timed out`, three tries), and the lead said not to wait for it. None of them is in the real train.
* **The release gate of the train** (the test server's; not started by a train agent).
* **The train's backend tests beyond the first 104** - the job's part A (`test_tenants_lobby_poster_2750.py` and its neighbours, queue)
  was stopped by me after 553 s at 6 % of about 1,500 tests (the PC is short of memory; the step would have held the queue for two
  hours): 104 ran, **102 passed, 2 skipped, 0 failed** - the poster's file (11 passed, the real render skipped: fpdf2 is not on the PC)
  and the start of `test_tenants_link_2690.py`. The branch ran its file and 14 neighbours green on its own (370 passed, 2 skipped); the
  train changed the inventory and `activity.py`'s words only. Command: `cd smplwise_vms/backend && python -m pytest -p no:cacheprovider
  -rfEs tests/test_tenants_lobby_poster_2750.py tests/test_tenants_link_2690.py tests/test_gate_always_run.py tests/test_get_routes_read_conn.py
  tests/test_async_routes_hold_no_write_conn.py tests/test_async_routes_no_inline_db.py tests/test_error_contract_inventory_2490.py
  tests/test_tenants_core_2690.py tests/test_tenants_gate_attacks_2690.py`.
* **Evidence (Playwright against a build) on the train** - not run on the PC (memory; the gate runs every evidence spec). The rows' own
  evidence runs are in their notes.
* **`tsc` and the build after `65ba30bc1`** (the poster's inks, a source change after the UI job): eslint on the two files and the
  poster's unit spec ran (direct); the dry run's `tsc` covers the same change (it carries `38128b30d`).
* **A native speaker's reading** of the Arabic and Russian lines (question 4).

* **Dry run:** every evidence spec (Playwright against a build) of the dry rows - TABLET, LOW-PHONE, REDRAW, the committee screens,
  NOSCROLL's 15 specs (memory; the gate runs them); job 2 and the self-tests (above); the units, `unused-exports` and the two pytest
  fixes have not been re-run after their fixes on the full set (job 2 does it).

## 7. The dry run (`scratch/train2750-dry`, local only)

Worktree `C:\cloude\wt-train-2750-dry` (sparse: no `docs/design/`, `docs/evidence/`, `evidence/`; its own `frontend\node_modules`
junction), branch `scratch/train2750-dry` from the train at `2b1baca01`; the eleven waiting branches merged with `--no-ff` in the
lead's order, each after a `git merge-tree` preview; `rerere.enabled` is on (the repository's shared config), so each resolution
below is recorded for the real merge. Not pushed, never to be pushed.

| # | Row | Branch head | Its last entry check (watcher) | Dry merge | Merge base with the train | Commits brought |
|---|---|---|---|---|---|---|
| 5 | TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 | `a850df196` | none on this head | `6356d7d85` | `7c7541250` (EN-LAYOUT's head, row 1) | 4 |
| 6 | GATE-WINDOWS-V6-48-2750 | `f73b442bb` | ok at `3b2d705a` (the code; the head adds the change note only) | `56434d761` | `3d189c7b5` | 3 |
| 7 | GATE-JOIN-CODE-EDGES | `756a0a856` | ok at `30cc8e37` (older) | `534135e90` | `65c4d9df1` | 7 |
| 8 | TENANTS-GATE-PAIR-HOLD-ALERT-2750 | `03b4b4f0a` | ok at `e16d6645` (older; the head adds the note) | `2126dd620` | `935d17395` (2.73) | 6 |
| 9 | TENANTS-STEPUP-NO-MFA-WARNING-2750 | `a2de9e6bd` | **timeout** at `a2de9e6b` (not green) | `05e63eb02` | `8adcc4ebe` | 6 |
| 10 | TENANTS-COMMITTEE-BUILDING-PICKER-2750 (with PHOTOS-PHONE `61e78e8c7`) | `5b875ac8e` | ok at `c3d183a6` (older) | `3b92ae339` | `8dfdf414e` (COMMITTEE-MODE) | 23 |
| 11 | TENANTS-COMMITTEE-SCHEDULES-UI-2750 | `e729ab145` | ok at `77bf5ce5` (older) | `be877b1a8` | `fe5418dc8` | 14 |
| 12 | TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 (with UNKNOWN `5da36704d`, LEFT-ENABLED `dbd7c7574`) | `8b9c5fa92` | none on this head | `a57f87fa1` | `fe5418dc8` | 11 |
| 13 | TENANTS-NUMBER-CHANGE-CLOCK-2750 | `c41afa7d8` | "disk below the refuse threshold" at `db0d688a` (not checked) | `0953f18e6` | `935d17395` (2.73) | 7 |
| 14 | GATE-BACKEND-RECYCLE (with GATE-MEM-RECAL) | `cbd34c6ed` | ok at `30d7b125` (older) | `e4f864ec4` | `f3257392a` | 9 |
| 15 | GATE-POOL-CHUNKS | `ce860e006` | "disk below the refuse threshold" at `0340636d` (not checked) | `1927fbca4` | `80716b1b7` (the 2.74 train) | 4 |
| 16 | GATE-ESLINT-TESTS-2750 (the lead's addition: the gate runs `lint:tests`; built on ESLINT-TESTS-2730 and this train) | `20a80e30e` | none (the test server unreachable from about 07:30 UTC) | `356cc439f` | the train (it merged `pilot/TRAIN-2750` in `b3ae217e7`) | 5 |
| 17 | TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750, its newer head (the chain review's C5 tests, C6 notes) | `8bb13137c` | none | `cb73ac79e` | (inside RELAY-ACK) | 2 - **not repeated in the real train**: RELAY-ACK's newer head brings it |
| 18 | TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750, its newer head (tests and notes only; UNKNOWN and LEFT-ENABLED inside) | `5b169242d` | none | `60bce07fa` | `8b9c5fa92` (row 12) | 4 |
| 19 | GATE-WINDOWS-V6-48-2750, its newer head (review M3-1: the other windows count IPv6 by the /56, joining keeps the /48) | `9feb7a601` | none | `25a7a9860` | `f73b442bb` (row 6) | 3 |
| 20 | TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 (with FLOOR-STEP-LOW-PHONE-2750 `5f0e9d74a`; both on FLOOR-PAGING-PHONE) | `452e1b2e9` | none | `62ab8cc53` | `a850df196` (row 5) | 7 |
| 21 | TENANTS-COMMITTEE-SCHEDULES-RESET-2750 (on SCHEDULES-UI `e729ab145`, with the train at `4638984da` merged in) | `a8dc66533` | none | `4a2f01e38` | `4638984da` | 3 of its own |
| 22 | TENANTS-LOBBY-QR-2750, its newer head (the security review: a rate window for the PDF, the metadata check, another building's check, the security document) | `aaa4b9792` | none | `b12e04bb2` | `ffb6c7504` (in the real train, row 3) | 3 |
| 23 | TENANTS-NOSCROLL-WIDTH-CHECK-2750 (tests and its note only) | `9186bb90f` | none | `535d7b97e` | `4638984da` | 2 |
| 24 | TENANTS-COMMITTEE-MODE-REDRAW-2750 (a gate answer in committee mode patches the committee section only; `committee-patch.ts`, `dom.ts`'s listener relay) | `b18311f36` | none | `c11bfbac5` | `4638984da` | 4 |

Rows 17 to 21 came after the first dry checks had started, as the lead sent them; in the dry branch they sit after row 16, in
the real train they go where the lead placed them: the newer RELAY-ACK, GATE-WINDOWS and LOBBY-QR heads in place of the older ones
(taken from `origin` just before each merge), TABLET in the place of FLOOR-PAGING-PHONE (it brings it and LOW-PHONE), RESET right
after SCHEDULES-UI. LOBBY-QR's newer head is a second merge into the real train (it holds `ffb6c7504`), after a green entry check on
`aaa4b9792`, then `contracts/API_INVENTORY.md` regenerated. **NOSCROLL's head commit `9186bb90f` carries a wrong message**: it reads
"docs(changes): TENANTS-FORMER-RESIDENT-UI-2730 - change note, evidence pictures, English test setup fix" (another agent overwrote a
message file under `/tmp`, the lead says); its content is only NOSCROLL's own change note, the row's test change is `ce593b7da`.

**Conflicts in the dry run** (each resolution recorded by rerere):

| Merge | File | What met | Resolution |
|---|---|---|---|
| NO-MFA (`05e63eb02`) | `smplwise_vms/backend/smplwise/services/health_report.py` | the check list: 2.73's checks against the branch's `step_up_methods_check` | the train's list, then `step_up_methods_check(conn, names=names)` at its end (`build(..., names: bool = False)` stays the branch's) |
| NO-MFA | `services/health_report_text.py` | two blocks of texts added at the same place | both: the train's 2.73 texts first, then the `step_up_methods.*` texts |
| PICKER (`3b92ae339`) | `services/tenants/gate_app.py` | the constants (COMMITTEE-MODE's `REQUEST_LINES_PER_MINUTE` / `FAILURE_LINES_PER_MINUTE` against `COMMITTEE_HEADER = b"x-gate-committee"`), the `want` header set and the context's assignments | both constant blocks; `want` = `LINK_HEADER, COMMITTEE_HEADER, ip_header, b"origin", b"sec-fetch-site", b"host"`; `ctx.link, ctx.cookie, ctx.cookie_legacy = ...` then `picked = want[COMMITTEE_HEADER]` and `ctx.committee = ...` (the branch's) |
| PICKER | `services/tenants/gate_committee.py` | MODE's `_OCTET` / `_LINK` / `_DOTS` / `_HIDDEN` against the branch's `_BUILDING` | both, MODE's first |
| PICKER | `frontend/tests/evidence-resident-committee-2740.spec.ts` | the fixture's fields | one line with both sides' fields (`links: true, sent: [], bodies: [], assets: []` and `calls: [], jpeg: null, photoDown: new Set(), lang: 'he', buildings: null, picks: []`) |
| SCHEDULES-UI (`be877b1a8`) | `frontend/src/resident/committee-mode.ts` | the header comment's bullets; the end of `homeView` (PICKER's building picker and named building against the branch's schedules row) | both bullets; the messages row, then `home.can.schedules ? row('schedules', ...) : null`, then `return [bar(...), picker(ctx), shown(ctx), list]` |
| SCHEDULES-UI | `contracts/API_INVENTORY.md` | the generated file | regenerated: 2166 routes (no new route) |
| SCHEDULES-UI | `services/backup_lists.py`, `tests/test_tenants_gate_attacks_2690.py`, `frontend/src/i18n/lang/en/i18n/msg/tenants-committee.ts` | rerere replayed resolutions recorded earlier (2.74's train) | checked: the first two equal the train's side (which holds SCHEDULES and MODE already), the catalogue is the union of both |
| POOL-CHUNKS (`1927fbca4`) | `scripts/gate/README_GATE_FAST.md`, `scripts/gate/engine_sync.py` | RECYCLE's section and install entry against POOL-CHUNKS' | both: RECYCLE's section, then POOL-CHUNKS'; `INSTALL_MAP` carries `selftest_gate_recycle.py` and `selftest_gate_pool_chunks.py` |

| RESET (`4a2f01e38`) | `frontend/src/resident/committee-mode.ts` | `reset()`: PICKER's `choosing = false; choosePage = 0;` (and its `named()`, `pickedOf()` after the function) against RESET's `schedulesPart?.resetSchedules();` | both, in `reset()`; a building picked anew (`pick()` calls `reset()`) now clears the schedules part too |
| RESET | `contracts/API_INVENTORY.md` | the generated file (the row merged the train at `4638984da`) | regenerated: 2166 routes, no row changed |
| LOBBY-QR's newer head (`b12e04bb2`) | `docs/security/TENANTS_RESIDENT_GATE.md` | three places: the threat table's T14 (PAIR-HOLD's sentence) and T15 (the link made public on purpose), the tests table's T14 (PAIR-HOLD's test) and T15 (the poster's tests), and the known limits (LOBBY's item 13 against COMMITTEE-MODE's section 15 after the list) | each side changed one row: both kept; item 13 ends the list, then section 15. Inventory regenerated after it: 2166, unchanged; `gen_wire_types --check` exit 0 |
| REDRAW (`c11bfbac5`) | `frontend/src/resident/committee-mode.ts` | ten places against PHOTOS, PICKER, SCHEDULES-UI and RESET: the imports, the module state, `reset()`, `go()`, `homeView` (twice), the message with its photo, `decisionView`, the end of the file (PHOTOS' `leaveCommittee` against REDRAW's `build` / `paint` / `focusBack`) and `renderCommittee` | by the row's own rule (its note, "Merge points": keep `paint()` and the kept section; a list's items carry `data-key`; a confirm step is state; every element through `dom.ts` `h`): both sides in each place; PICKER's and PHOTOS' per-drawing work moves from `renderCommittee` into `build()`, which every drawing runs. Outside the conflicts, under the same rule: `pick()` keeps the same person's section (REDRAW's `reset()` drops it, so a building picked anew would not have been drawn at all); the photo tile tried again fills the tile the press reached (`e.currentTarget`); keys for the picker, its buildings, the building line and the schedules card (`committee-schedules.ts`). The real merge takes both files from `c11bfbac5` (rerere holds only the conflict hunks) |
| NOSCROLL (`535d7b97e`) | `frontend/tests/evidence-tenants-unit-kind-parking-2740.spec.ts` | the row adds `expectNoSidewaysScroll` inside `parkingAddsNoHeight()`, a helper EN-LAYOUT (`f07f75bc5`, real train row 1) removed | the helper stays removed (the phone runs the full `noScroll()` now, which carries the row's new check); the row's import and its `noScroll()` line kept |

The other merges went without a conflict (GATE-ESLINT-TESTS after RECYCLE and POOL-CHUNKS, as the lead ordered: `engine_sync.py`'s
`INSTALL_MAP` then carries all three self-tests, `selftest_gate_eslint_tests_2750.py`, `selftest_gate_recycle.py`,
`selftest_gate_pool_chunks.py`).

**Train commits prepared in the dry run** (to be repeated, in this order, after their merges in the real train):

| Dry commit | After merge | What |
|---|---|---|
| `6ba1e7517` | RELAY-ACK (12) | fix(merge): the coupling of SCHEDULES-UI and RELAY-ACK - the board sends `relay_ack` (`committee-items-api.ts` `ExposeBody.relay_ack?: boolean`; `committee-items-panel.ts` `expose()` sends `relay_ack: needsRelayConfirm(p.warnings) && this.relayChecked`; `evidence-tenants-committee-items-2750.spec.ts` expects `relay_ack: true`; `test_tenants_committee_schedules_ui_2750.py::test_the_warnings_change_no_rule` exposes with `relay_ack=True`). Without it every exposure of a relay schedule from the board is refused by RELAY-ACK's rule (its change note, "what the board must send") |
| `d56bce996` (red), `67802f8fb` (green) | NUMBER-CHANGE-CLOCK (13) | the migration numbering: the branch's provisional `0271_tenants_number_clock.sql` becomes **0259** (the train ends at 0258), guarded (`db.GUARDED_MIGRATIONS` += `"0259"`, so a pilot database that recorded it as 271, or a database that recorded 259 for another file, still gets the four columns from the start-up guard). New `tests/test_migration_numbers_2750.py` (4 tests: 0259 is the clock's file, guarded, no gap; a pilot database with 271 recorded; a database with 259 recorded for another file; the normal history) - red 4 failed before the rename, green after; `gate_number_watch.py`'s docstring, `docs/security/TENANTS_RESIDENT_GATE.md` and the row's change note name 0259 |
| `977de82a2` | POOL-CHUNKS (15, after the last UI row) | fix(merge): 87 Arabic and 87 Russian lines on the residents' page - the words that COMMITTEE-BUILDING-PICKER / PHOTOS (9) and COMMITTEE-SCHEDULES-UI (78, a new `committee-schedules.ts` section) bring, cut from committee mode before LANG-AR-RU; the stale `'A photo is attached'` line removed (PHOTOS replaced the word). The ratchet `unit-resident-lang-2750.spec.ts` (every `{ he, en }` pair under `src/resident`): 389 words, 0 missing, 0 stale (node, PC direct) |
| `bf98171d0` | GATE-ESLINT-TESTS (16), the chain's last merge before it | fix(merge): **the coupling, part 2** - the independent review of the schedules chain (C1, I3; the lead passed it on): `services/committee_schedules.py` `preview_warnings()` takes `relay` from `has_relay(cls)`, the rule that asks for `relay_ack`, instead of its own copy of the expression (the board's box and the server's demand cannot drift apart; new test `test_the_relay_warning_is_the_relay_ack_rule_itself` in `test_tenants_committee_schedules_ui_2750.py`: the warning follows `has_relay` both ways); on the phone `fail.left_enabled` reads "ההנהלה תבדוק את זה." / "The management will check it." like R7's two reasons (the board keeps "השינוי נעצר: התזמון נשאר פעיל"); `unit-resident-committee-schedules-review-2750.spec.ts` expects the folded words; the Arabic and Russian lines of the old sentence go (pack ratchet 388 words, 0 missing, 0 stale) |
| `058c323d2` | the last UI row | fix(merge): LANG-AR-RU's neutral-words rule (T1, `unit-resident-lang-2750.spec.ts`: no "unknown" / "not registered" word in any pack value) - the pack lines of `977de82a2` for SCHEDULES-UI's "not known" state broke it (red in the dry unit job: 1 failed of 368, "ar: Unknown"): 'Unknown' -> 'غير واضح' / 'Не ясно', the two Russian "Not known whether it was made..." lines -> 'Пока не ясно, выполнено ли. ...'; 0 banned lines, pack ratchet 388 / 0 / 0 |
| `d15627089` | SCHEDULES-UI (11) | fix(merge): `unused-exports --enforce` failed on 5 new file-local exports, all SCHEDULES-UI's and file-local on its own head too: `PollState`, `BoundBody`, `ExposeBody`, `ItemChange`, `RequestGroup` - the `export` keyword goes |
| `a41697db1` | NO-MFA (9), once SCHEDULES-2740 (2.74) is in - so right after NO-MFA's merge | fix(merge): the step-up health warning's list `step_up_coverage.DIRECT_ASKED` lacked the two permissions SCHEDULES-2740's routes pass to `step_up.guard` (`tenants.committee.expose`, `tenants.committee.approve`; NO-MFA was cut from 2.73). Red in the dry pytest: 1 failed, 383 passed, 1 skipped - `test_every_permission_a_route_asks_for_itself_is_counted`, exactly these two names |
| `e49cbb921`, `38128b30d` | - | the real train's `120df8ccf` and `65ba30bc1` (section 4), cherry-picked so the dry checks run on the same base; not repeated |

**Checks of the dry run** (PC; "queue" = `run_heavy.sh`, one job at a time as the lead asked; "direct" = a script in place):

| Check | Where | Result |
|---|---|---|
| `tsc --noEmit` app / tests | queue, at `bf98171d0` (rows 5-16 and the first fixes) | exit 0 (347 s) / exit 0 (470 s) |
| residents' page build and its entry | queue, at `bf98171d0` | build exit 0; entry `resident-*.js` 39,316 + `style-*.css` 3,599 = **42,915 B gzip of 43,008: 93 B left** - before REDRAW, whose note adds +120 B to the entry (`dom.ts`): **expected over the ceiling once REDRAW is in** (question 6; measured by job 2). Parts: `committee-mode` 9,862, `committee-schedules` 6,453, `lang-ar` 10,659, `lang-ru` 11,439 B gzip |
| unit specs (`unit-resident-*`, `unit-tenants-*`, `unit-gate-join-code-edges`, `unit-i18n-*`, `unit-count-*`, `--workers=1`) | queue, at `bf98171d0` | **367 passed, 1 failed** of 368 (6.8 min): the neutral-words rule - fixed in `058c323d2` (the spec's regex over both packs after it: 0 banned lines, direct) |
| `unused-exports --enforce` | queue | FAIL, 5 file-local exports of SCHEDULES-UI - fixed in `d15627089` |
| pytest, the rows' changed tests (15 files) | queue, from about `25a7a9860` | **1 failed, 383 passed, 1 skipped** (25 min): the step-up coverage - fixed in `a41697db1` |
| pytest, neighbours (17 files) | queue | **1 failed, 381 passed, 1 skipped** (13 min): the always-run list - fixed in `a65a084e5` (the selection's own computation after it: no unlisted scanner, direct) |
| gate self-tests (`selftest_gate_pool_chunks`, `_recycle`, `_eslint_tests_2750`, `_speed_2550`, `_plan_mem_2600`, `_mem_2630`, `selftest_engine_sync`) | queue, job 1's last steps | running at the handoff - results in `C:\Users\jon\AppData\Local\Temp\claude\s\161311719888\scratchpad\dbe1\summary.txt` |
| `scripts/release_check.py` | direct, at `38128b30d` | 26 ok; the same 2 FAIL expected before the release rebuild and 1 WARN as the train; **migrations contiguous: 259, last `0259_tenants_number_clock.sql`**; downgrade-safe since v2.73.0 (4 added, 2 compatible, 2 with notes) |
| `scripts/design_ratchet.py` | direct | no count above the baseline |
| `gen_wire_types.py --check`; `api_inventory.py` | direct, after RESET and after LOBBY's newer head | exit 0; 2166 routes, no row changed |
| `count_forms_check.mjs`; `i18n_missing_keys.mjs` | direct | 52,848 texts, 0 findings; English missing 20 / gap 4 / placeholder 1 (as the train) |
| the residents' pack ratchet (node, the spec's rule) | direct, at the head | 388 words, 0 missing, 0 stale |
| `tests/test_migration_numbers_2750.py` | queue | red 4 failed before the renumbering, green after (with the 2.74 and 2.73 numbering files) |
| `ruff` on the changed Python | direct | clean (`step_up_coverage.py`, `committee_schedules.py`, the UI test) |

**Job 2** (queue, starts when job 1 ends; at the head with REDRAW, TABLET, RESET, LOBBY's and NOSCROLL's merges and every fix):
`tsc` app and tests, eslint on every file these merges touch, the residents' build and **its entry against 43,008**, the unit specs
(REDRAW's, RESET's and the review spec among them), `unused-exports --enforce`, and pytest `test_stepup_no_mfa_warning_2750.py` +
`test_tenants_lobby_poster_2750.py` (the fix and LOBBY's newer tests). Results in `C:\Users\jon\AppData\Local\Temp\claude\s\161311719888\scratchpad\dfe2\summary.txt` - not read before the
handoff, so **NOT_RUN as far as this document goes**.

## 8. Registry lines (for the lead; `management/*.json` is not edited here)

For each merged row, from its own change note (each note's section "Registry lines"), with the train's merge added. Every row is
BACKLOG in the registry today (the lead's commit `4638984da` and earlier).

* `TENANTS-EN-LAYOUT-PHONE-2750`: `status` BACKLOG -> **REVIEW**; `commit` `7c7541250` (branch head); `evidence` += `2026-12-20:
  merged into pilot/TRAIN-2750 at 53c2dabe3 (RELEASE-2750-TRAIN); branch runner red 6 failed / 30 passed -> green 36 passed,
  neighbours 83 passed 1 skipped, unit 43 passed; details docs/changes/TENANTS-EN-LAYOUT-PHONE-2750.md`.
  Test catalog `AT-TENANTS-EN-LAYOUT-PHONE-2750-1`: `status` stays NOT_RUN until the 2.75 gate runs it; `notes` += the branch's runner
  result (36 of 36, three sizes, en and he).
* `ESLINT-TESTS-2730`: `status` -> **REVIEW**; `commit` `babe9ba22`; `evidence` += `2026-12-20: merged into pilot/TRAIN-2750 at
  cc20b5c68 (RELEASE-2750-TRAIN); npm run lint = lint:src then lint:tests (tests/ typed through tsconfig.tests.json); 3 reports
  before, 0 after; on the train after all four merges lint:src and lint:tests exit 0 (PC); details docs/changes/ESLINT-TESTS-2730.md`.
  Test catalog `AT-ESLINT-TESTS-2730-1`: `cd frontend && npm run lint` exits 0 with `tests/` linted - NOT_RUN as a catalog record until
  the gate.
* `TENANTS-LOBBY-QR-2750`: `status` -> **REVIEW**; `commit` `ffb6c7504`; `evidence` += `2026-12-20: merged into pilot/TRAIN-2750 at
  d31dc9829 (RELEASE-2750-TRAIN; inventory regenerated, 2166 routes; the print inks moved to src/design/print-ink.ts in 65ba30bc1 for
  the design-debt ratchet); branch PC runs red 12 of 12 -> pytest 370 passed 2 skipped, unit 29 passed, evidence 69 passed; details
  docs/changes/TENANTS-LOBBY-QR-2750.md, evidence docs/design/evidence/TENANTS-LOBBY-QR-2750/`.
  Test catalog `AT-TENANTS-LOBBY-QR-2750-1` (and the files the note names: `test_tenants_lobby_poster_2750.py` backend M - its real
  render case needs fpdf2, the test server; `unit-tenants-lobby-poster-2750.spec.ts` unit S; `evidence-tenants-lobby-poster-2750.spec.ts`
  evidence M, three projects): NOT_RUN until the gate.
* `TENANTS-RESIDENT-LANG-AR-RU-2750`: `status` -> **REVIEW**; `commit` `681b77b0a`; `evidence` += `2026-12-20: merged into
  pilot/TRAIN-2750 at 1ad7c954e (RELEASE-2750-TRAIN; store.ts imports both sides; 2.73's three words' Arabic and Russian lines in
  2b1baca01; the two pack files excepted from the operator inline-table rule in 120df8ccf); packs NOT yet read by a native speaker;
  on the train: the ratchet 303 words 0 missing 0 stale, entry 42,590 B gzip of 43,008; details
  docs/changes/TENANTS-RESIDENT-LANG-AR-RU-2750.md`.
  Test catalog `AT-TENANTS-RESIDENT-LANG-AR-RU-2750-1` (covers `R-TENANTS-RESIDENT-LANG-AR-RU-2750-1`): NOT_RUN as a catalog record;
  `commit` `a7d56c449` (the last code change; the tests' `ba559e03c`); files `unit-resident-lang-2750.spec.ts`,
  `evidence-resident-lang-2750.spec.ts` (config `playwright.resident-lang.config.ts`), the bundle tests of `unit-resident-2690.spec.ts`.
* `RELEASE-2750-TRAIN`: `evidence` += `2026-12-20: pilot/TRAIN-2750 at the commit of this document - rows 1 to 4 merged, the train's fixes 2b1baca01,
  120df8ccf, 65ba30bc1; the 11 waiting rows prepared on a local dry-run branch; docs/changes/RELEASE-2750-TRAIN.md`.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.

## 9. Open questions (the recommendation first)

1. **The committee's schedules screen and the picked building.** SCHEDULES-UI's gate routes for the schedule items
   (`services/tenants/gate_committee_items.py`, `_seats` over every card of the phone) do not read PICKER's `X-Gate-Committee`: the phone's
   schedules screen lists the items of every building the member sits in, while the home row and the other committee screens act in
   the picked building. Not a security gap (each item's building is checked against the member's seats), a consistency one.
   a) a follow-up row for 2.76: the items routes take the picked building like the other committee routes (recommended);
   b) fix it in this train after the real merges (a route change and tests in a train commit);
   c) leave it as it is.
2. **Health checks kept out of the support document.** NO-MFA's `LOCAL_ONLY_CHECKS` (its review N2: a check the support document's
   allow-list drops must not count in that document's overall status) applies equally to other checks the allow-list drops
   (`tenants_pair_holds` - PAIR-HOLD's, `public_origin`, `tenants_privacy`, `tenants_gate*`), which still count there.
   a) a follow-up row: one rule for every check outside the allow-list (recommended);
   b) add PAIR-HOLD's check to `LOCAL_ONLY_CHECKS` in this train, the others later;
   c) leave it.
3. **The number 0271 after the renumbering.** A database that ran the NUMBER-CHANGE-CLOCK branch (a pilot or test database) has 271
   recorded; a later, different 0271 would be skipped there unless it is guarded.
   a) keep 0271 unused: the next train jumps from 0270 to 0272, with a line in the migrations' numbering notes (recommended);
   b) pilot databases are thrown away: nothing to do;
   c) the next real 0271 goes into `GUARDED_MIGRATIONS`.
4. **The Arabic and Russian words of the residents' page** (300 from LANG-AR-RU, 3 from this train, 87 more prepared for the
   committee rows) were not read by a native speaker.
   a) ship them with the languages marked as a first version, and ask a native reader for one pass before the residents get the link
      (recommended);
   b) hold the two languages back until the reading is done;
   c) ship them as they are.
5. **The shared repository setting `extensions.worktreeConfig = true`** (in `C:\cloude\smplwisebms\.git\config`, with
   `repositoryformatversion` 0) is set; `git sparse-checkout` sets it for the sparse dry-run worktree, and it was not checked
   before whether it was already set.
   a) leave it (harmless; the dry-run worktree is removed after the real merges with `cmd /c rmdir` for its junction, then
      `git worktree remove`) (recommended);
   b) remove it together with the dry-run worktree.

6. **The residents' page entry and its ceiling (43,008 B gzip, `unit-resident-2690.spec.ts`).** The train: 42,590 (418 left); the dry
   run before REDRAW: 42,915 (93 left); REDRAW's note adds +120 B (`dom.ts`'s listener relay is in the entry) - over the ceiling by
   about 27 B, so the bundle test is expected red once REDRAW is in (job 2 measures it).
   a) raise the ceiling to 44 KiB (45,056) in the spec, with the measured number and the reason, as 2.69 did (recommended: the
      committee rows' words and the relay are small and needed; a margin of ~2 KB for 2.76);
   b) keep the ceiling and move REDRAW's relay out of the entry (a hook `h` calls, installed by the committee part);
   c) keep the ceiling and drop REDRAW from 2.75.
