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

* **The real train** (`pilot/TRAIN-2750`, pushed; the head is this document's commit, on the notice-link fix `54b8caa47`): every row of section 7 and TENANTS-RESIDENT-LANG-AR-RU-2750's
  newer head, merged on 20.12 night by `real_merge_2750.sh` (version 2, rehearsed on the local `scratch/train2750-rehearsal`) on top of
  2.74.0 as published (`origin/main` `101fc2330`, tag v2.74.0 = `059580207`). Section 11 has the merges, the checks and what is open.
* **Next:** the 2.75 gate (the lead starts it), then - before 2.75 is published - LOBBY-QR's real PDF test on the test server
  (`cd smplwise_vms/backend && python -m pytest -q tests/test_tenants_lobby_poster_2750.py -k real_poster`; fpdf2 is not on the PC).

## State earlier on 20.12 (before the real merges)

* **The real train** (`pilot/TRAIN-2750`, pushed): rows 1 to 4 - the four branches green on their exact heads - and three train fixes
  (`2b1baca01`, `120df8ccf`, `65ba30bc1`). Its PC checks are green after the fixes (section 5); its backend tests ran in part (NOT_RUN).
* **Nothing else boarded:** the watcher checked no other head while the night run and the 2.74 gate ran, and the test server stopped
  answering at about 07:30 UTC (the lead: do not wait for it). LOBBY-QR's newer head (`aaa4b9792`) is not in the real train either.
* **The dry run** (`scratch/train2750-dry`, local) holds every branch the lead listed, in order, with the train commits each needs
  (section 7); the real merges replay its resolutions (rerere) and repeat its fix commits.
* **Next:** the real merges by section 10 (and `real_merge_2750.sh` beside the dry run's results) once the lead says so; until then
  as written here: once the watcher is back, each waiting branch boards on a green check of its exact head, in the order of section 7, with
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

## State 20.12 afternoon (the dry run continued)

Written by the train agent who took over the dry run after the handoff (from about 10:00 UTC). The test server still did not answer
(not tried again: the lead's word), so no entry check ran and **nothing was merged into the real train**.

* **The real train on `origin`** is `d91ffac59`: the lead's registry commit ("twelve follow-up rows": `management/` and the board)
  over `d09927b5b` (this document). Every branch head the lead listed is still the head the dry run merged (`git fetch origin`,
  `git ls-remote`, about 10:45 UTC; section 10).
* **The dry run's head is the commit of this text** (`e29769729` and this document; 167 commits over `2b1baca01`). It now holds this
  document, brought from `d91ffac59` and edited here only.
* **Job 1 and job 2 read** (copies in `C:\cloude\wt-train-2750-dry.results\dbe1` and `dfe2`):
  * Job 1's gate self-tests: six exit 0. `selftest_gate_eslint_tests_2750.py` exited 1 on the PC: `AttributeError: module 'signal'
    has no attribute 'SIGKILL'`.
  * Job 2 at `a65a084e5`:
    * `tsc` of the app: exit 0. `tsc` of the tests: **2 errors**, both in REDRAW's unit spec.
    * eslint: exit 0. The build: exit 0.
    * Unit specs: **13 failed, 350 passed of 363**. Four each in photos-revoke, picker-review and schedules-reset, and the bundle
      test.
    * The entry: **43,024 B gzip of 43,008, 16 over**.
    * `unused-exports --enforce`: exit 0.
    * pytest of NO-MFA's file: 40 passed, 1 skipped.
* **The causes** (systematic debugging; no requirement of a test was weakened):
  1. **The 12 committee failures.** The three specs (PHOTOS', PICKER's review, RESET's) each had their own stand-in document, two of
     them inline, all written before REDRAW. Those stand-ins cannot hold REDRAW's kept section:
     * Committee mode now draws into one section it keeps and patches (`committee-patch.ts`). Its own redraw runs only
       `if (host?.isConnected)`.
     * The stand-ins had no `isConnected`, no `nodeType`, and no `contains` / `insertBefore` / `removeChild`. So after the first
       press nothing was drawn again, and the next screen of the action never came (`data-action=... Received: undefined`).
     * Their frames also took `renderCommittee`'s return value as a fresh screen each time.

     REDRAW's own spec runs on `helpers/mini-dom.ts`, which models all of that. The fix is in the harness only (`c11501ad7`):
     * `helpers/fake-document.ts` is rebuilt on `mini-dom`, and the three specs draw through a page that keeps the section as the
       app's frame does.
     * No assertion changed, except the case of one `tagName` comparison (`mini-dom` gives upper case, as the DOM does).
  2. **A real regression of the merge, found inside PICKER's review P1.**
     * After REDRAW, `pick()` redrew the committee section only. So the page's header (`header.top h1`, which the frame takes from
       `heading()`) still named the building picked before. P1 asks that the header name the picked building.
     * The spec read `heading()` directly, not what the frame drew, so it could not see this.
     * Red, `ccca896b5`: the spec now reads the header the frame drew. **2 failed**: expected the second or third building,
       received the first.
     * Green, `a38b15bb0`: a building picked draws the page's frame again (`(frame ?? ctx).rerender()`), and the frame draws the kept
       section into itself. All 49 committee unit specs passed.
  3. **`tsc` of the tests.** REDRAW's spec, written on its own branch before PHOTOS and LANG-AR-RU, gave its context no
     `api.image`, and its `setLang` returned `void` instead of `Promise<boolean>`. Fixed in `831332a73`.
  4. **The entry.** It is 43,024 B gzip, 109 B over the 42,915 measured at `bf98171d0`. REDRAW's note puts its listener relay in
     `dom.ts`, which sits in the entry, at +120 B; the split among the rows merged after `bf98171d0` was not measured.
     Question 6 is decided a: the ceiling is 44 KiB (45,056), in `f1de2adc6`.
  5. **The self-test.** `selftest_gate_eslint_tests_2750.py` says its pure cases run everywhere, and it already shims `os.killpg`.
     But its timeout case reaches `signal.SIGKILL`, which Windows does not have. `93f048433` adds the shim
     `selftest_gate_oom_2590.py` uses. After it, on the PC (direct): 30 OK, 1 SKIP (the process cases need a POSIX machine),
     "SELFTEST OK".
  6. **The self-test again (job 3).** With node on the job's PATH, its process cases ran on Windows: the "POSIX machine" check
     `hasattr(os, "killpg")` saw the self-test's own shim. The SIGKILL error had hidden this before. 30 OK and 3 BROKEN, red; the
     check is now `os.name == "posix"` (`e29769729`), and after it: 30 OK, 1 SKIP, exit 0.
  7. **Still red: all committee parts together over 16 KiB** (job 3, the bundle test).
     * The measurement: `committee-mode` 10,708 + `committee-schedules` 6,475 = 17,183 B gzip, 799 over 16,384. It was 16,315 at
       `bf98171d0`, before REDRAW.
     * The cause is a coupling of rows. Each row measured its part alone: REDRAW's base had no schedules part (its part 8,311), and
       SCHEDULES-UI's base had no REDRAW. In the train PICKER, PHOTOS and REDRAW grow `committee-mode`, and SCHEDULES-UI adds a part
       of its own.
     * The ceiling is CR-TENANTS-1B-2740 section 8's (a proposal confirmed by a first measurement). It is not the entry ceiling the
       lead let me raise, so it was **not changed**. Question 10 is open; the bundle test stays red until it is answered.
* **Job 3** (queue, at `f1de2adc6`): section 7, "Checks of the dry run".
* **What remains:**
  * the entry checks and the real merges: section 10 and `C:\cloude\wt-train-2750-dry.results\real_merge_2750.sh`;
  * the 2.75 gate;
  * the evidence specs (NOT_RUN, section 6);
  * the questions of section 9 (6 decided; 7 to 10 are new; 10 holds the bundle test, which is red).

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

* **Dry run:** every evidence spec (Playwright against a build) of the dry rows was not run on the PC (memory; the gate runs them).
  That covers TABLET, LOW-PHONE, REDRAW, the committee screens and NOSCROLL's 15 specs. Above all, the committee evidence's header
  check after a building is picked: `evidence-resident-committee-2740.spec.ts`, PICKER's describe, it checks `header.top h1` after
  the pick. It needs the fix `a38b15bb0`. Command: `cd frontend && npm run build:resident && npx playwright test -c
  playwright.resident-committee.config.ts --workers=1`, then the same with `playwright.resident-committee-redraw.config.ts` and
  `playwright.resident-committee-schedules.config.ts`.
* **Dry run, 20.12 afternoon:**
  * The process cases of `selftest_gate_eslint_tests_2750.py` need a POSIX machine and node, so they SKIP on the PC. They run on the
    runner: `python3 scripts/gate/selftest_gate_eslint_tests_2750.py`.
  * pytest was not run again after job 2. The commits since `a65a084e5` change no Python file but the self-test.
  * The backend pytest of the rows beyond job 1's two sets was not run on the PC. The gate runs it.
  * The bundle test's last check: the build folder holds only `assets` and `index.html`. The test stopped at the committee parts'
    ceiling before it (question 10). Command, after a build: `cd frontend && SW_RESIDENT_BUNDLE=<the build> npx playwright test -c
    playwright.unit.config.ts tests/unit-resident-2690.spec.ts --workers=1`.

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
| `a65a084e5` | NO-MFA (9), after `a41697db1` | fix(merge): NO-MFA's package-walking test (`test_stepup_no_mfa_warning_2750.py`) is on `tests/gate_always_run.json`. The neighbours' pytest was red, 1 failed: `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` (a test that walks the package must run in every gate). Added after the handoff text above was written |
| `93f048433` | GATE-ESLINT-TESTS (16) | fix(merge): `selftest_gate_eslint_tests_2750.py`'s timeout case reaches `signal.SIGKILL`, which Windows does not have. The test says its pure cases run everywhere, and it shims `os.killpg` already, so the same shim as `selftest_gate_oom_2590.py` is added. Red in job 1 (`AttributeError`); after it, on the PC: 30 OK, 1 SKIP (process cases), "SELFTEST OK" |
| `e29769729` | GATE-ESLINT-TESTS (16), after `93f048433` | fix(merge): the same self-test decides "a POSIX machine" by `os.name`, not by `hasattr(os, "killpg")`, which its own Windows shim makes true. Red in job 3 (node on PATH): 30 OK, 3 BROKEN, the process cases running into Windows' `TIMEOUT.EXE`. Green, direct with node on PATH: 30 OK, 1 SKIP, exit 0. The runner is unchanged (`os.name` is posix there) |
| `c11501ad7` | REDRAW (24) | fix(merge): the committee specs draw into a page that keeps REDRAW's section, through `helpers/fake-document.ts` rebuilt on REDRAW's `helpers/mini-dom.ts`. This is the cause of job 2's 12 failures: photos-revoke, picker-review and schedules-reset, 4 each. The specs' stand-in documents had no `isConnected` and no node API, so REDRAW's own redraw (`if (host?.isConnected)`) and its patch drew nothing. The harness only; no assertion changed but `tagName`'s case |
| `ccca896b5` (red) | REDRAW (24) | test(merge): PICKER's review P1 with REDRAW. The spec's frame keeps the header it drew (`heading()` after the drawing), and the test expects the second and third building's names after each pick. Red: 2 failed (received the first building's name) |
| `a38b15bb0` | REDRAW (24) | fix(merge): a building picked draws the page's frame again (`(frame ?? ctx).rerender()` in `pick()`), so the header names it. Committee mode's own drawings still patch only the section. Green: 49 passed, every `unit-resident-committee-*` spec |
| `831332a73` | REDRAW (24) | fix(merge): REDRAW's unit spec gives its context `api.image` (PHOTOS) and a `setLang` of LANG-AR-RU's type. These were the 2 errors of `tsc` of the tests in job 2 |
| `f1de2adc6` | REDRAW (24), the last | fix(merge): the residents' page entry ceiling is 44 KiB (45,056 B), question 6 a. The change is in `unit-resident-2690.spec.ts` (title, bound, the reason with the measured numbers) and a comment in `unit-resident-lang-2750.spec.ts`. These are the only places that hold the ceiling: `scripts/bundle-budget.mjs` does not cover the residents' page, and there is no baseline file. Measured: 43,024 at `a65a084e5`, 43,023 at `f1de2adc6` |
| `e49cbb921`, `38128b30d` | - | the real train's `120df8ccf` and `65ba30bc1` (section 4), cherry-picked so the dry checks run on the same base; not repeated (`git patch-id`: the same patches) |

**Checks of the dry run** (PC; "queue" = `run_heavy.sh`, one job at a time as the lead asked; "direct" = a script in place):

| Check | Where | Result |
|---|---|---|
| `tsc --noEmit` app / tests | queue, at `bf98171d0` (rows 5-16 and the first fixes) | exit 0 (347 s) / exit 0 (470 s) |
| residents' page build and its entry | queue, at `bf98171d0` | build exit 0; entry `resident-*.js` 39,316 + `style-*.css` 3,599 = **42,915 B gzip of 43,008: 93 B left** - before REDRAW, whose note adds +120 B to the entry (`dom.ts`): **expected over the ceiling once REDRAW is in** (question 6; measured by job 2). Parts: `committee-mode` 9,862, `committee-schedules` 6,453, `lang-ar` 10,659, `lang-ru` 11,439 B gzip |
| unit specs (`unit-resident-*`, `unit-tenants-*`, `unit-gate-join-code-edges`, `unit-i18n-*`, `unit-count-*`, `--workers=1`) | queue, at `bf98171d0` | **367 passed, 1 failed** of 368 (6.8 min): the neutral-words rule - fixed in `058c323d2` (the spec's regex over both packs after it: 0 banned lines, direct) |
| `unused-exports --enforce` | queue | FAIL, 5 file-local exports of SCHEDULES-UI - fixed in `d15627089` |
| pytest, the rows' changed tests (15 files) | queue, from about `25a7a9860` | **1 failed, 383 passed, 1 skipped** (25 min): the step-up coverage - fixed in `a41697db1` |
| pytest, neighbours (17 files) | queue | **1 failed, 381 passed, 1 skipped** (13 min): the always-run list - fixed in `a65a084e5` (the selection's own computation after it: no unlisted scanner, direct) |
| gate self-tests (`selftest_gate_pool_chunks`, `_recycle`, `_eslint_tests_2750`, `_speed_2550`, `_plan_mem_2600`, `_mem_2630`, `selftest_engine_sync`) | queue, job 1's last steps (results copied to `C:\cloude\wt-train-2750-dry.results\dbe1`) | six exit 0; **`selftest_gate_eslint_tests_2750` exit 1** on the PC: `AttributeError: module 'signal' has no attribute 'SIGKILL'` (its timeout case through `release_gate.fe_lint_tests_finish`) - fixed in `93f048433` |
| `selftest_gate_eslint_tests_2750.py` after `93f048433` | direct (Python 3.12), at `93f048433` | **30 OK, 1 SKIP** (process cases: a POSIX machine and node), "SELFTEST OK", exit 0 |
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
`test_tenants_lobby_poster_2750.py` (the fix and LOBBY's newer tests). It ran at `a65a084e5` (09:17-09:27 UTC; copied to
`C:\cloude\wt-train-2750-dry.results\dfe2`):
* `tsc`: app exit 0, tests **2 errors**, both in REDRAW's unit spec (fixed in `831332a73`).
* eslint exit 0; the build exit 0.
* The entry: **43,024 B gzip of 43,008, 16 over** (decided by question 6 a: `f1de2adc6`).
* Unit specs: **13 failed, 350 passed of 363**. The bundle test, plus four each in photos-revoke, picker-review and schedules-reset
  (`c11501ad7`; the header check `ccca896b5` / `a38b15bb0`).
* `unused-exports --enforce`: exit 0.
* pytest: **40 passed, 1 skipped**. The skip is the poster's real render, which needs fpdf2 (the test server).

**Job 3** (queue, `C:\cloude\wt-train-2750-dry.results\job_j3.sh`, at `f1de2adc6`; it was preceded by two narrow runs):
* **j3a** (the 4 specs PHOTOS / PICKER review / RESET / REDRAW, `--workers=1`): run with the harness fix and the new header check,
  but before the code fix. **17 passed, 2 failed**: exactly the header check, which received the first building's name.
* **j3b** (every `unit-resident-committee-*` spec, with the code fix): **49 passed**.

| Check | Result |
|---|---|
| `tsc --noEmit` app / tests | exit 0 (183 s) / exit 0 (275 s) |
| eslint, the 9 touched files (`committee-mode.ts`, the two helpers, the 4 committee specs, the two bundle and lang specs) | exit 0 |
| residents' build; its entry | build exit 0; entry `resident-*.js` 39,424 + `style-*.css` 3,599 = **43,023 B gzip of 45,056: 2,033 B left**. Parts: `committee-mode` 10,708, `committee-schedules` 6,475, `lang-ar` 10,659, `lang-ru` 11,440 B gzip |
| unit specs (`unit-resident-*`, `unit-tenants-*`, `unit-gate-join-code-edges`, `unit-i18n-*`, `unit-count-*`, `--workers=1`, the bundle test against the build above) | **1 failed, 376 passed of 377** (4.4 min). The one: the bundle test's second ceiling, all committee parts together at most 16 KiB (16,384): **17,183** = `committee-mode` 10,708 + `committee-schedules` 6,475, 799 over (question 10, open). In the same test the entry passed (43,023 of 45,056) and each part passed its 12 KiB. The test stops at its first failed check, so its last check (the build folder holds only `assets` and `index.html`) did not run |
| `unused-exports --enforce` | exit 0: no export outside the baseline (unreferenced 46, file-local 51) |
| `selftest_gate_eslint_tests_2750.py`; `ruff` on it | self-test **exit 1: 30 OK, 3 BROKEN**. The process cases ran on the PC (node is on the job's PATH): the check `hasattr(os, "killpg")` saw the self-test's own shim, and the gate's command reached Windows' `TIMEOUT.EXE`. Fixed in `e29769729`; after it, with node on PATH (direct): 30 OK, 1 SKIP, exit 0. ruff: 1 finding, RUF100 (an unused `# noqa: E402`, line 22). That is the branch head's own (`20a80e30e`, the same line), and not a gate check: the gate runs no ruff on `scripts/gate`, and ruff with no config finds 11 / 3 / 6 in `selftest_gate_recycle` / `_pool_chunks` / `_oom_2590` too. Not changed |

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
   **Decided 20.12 (the lead's instruction to the train agent): a.**
   * At `a65a084e5` the entry measured 43,024 (16 over), and 43,023 at `f1de2adc6`, of 45,056.
   * The ceiling is held in `unit-resident-2690.spec.ts` only (the comment in `unit-resident-lang-2750.spec.ts` follows it). It
     moved in `f1de2adc6`, which records the reason.

7. **A building picked draws the page's frame again** (`a38b15bb0`: P1 with REDRAW).
   * One whole drawing of the page happens per pick: the header, the tab bar and the kept section patched in it. Focus returns to the
     picked building (`focusLater`).
   * Committee mode's other drawings still patch the section only.

   a) keep it (recommended: a pick is a rare, deliberate step, and the header naming the right building is a security requirement);
   b) a narrower path in 2.76: the frame gives committee mode a way to write the header alone (a `ctx.heading` setter), so a pick
      draws no frame;
   c) take the header out of P1 (not recommended: the review asked for it).
8. **A rehearsal of the real merges before they run** (section 10).
   * The real order differs from the dry run's: TABLET first, RESET right after SCHEDULES-UI, the newer heads in place of the older
     ones. So a few fix commits are cherry-picked onto a context the dry run never had: `bf98171d0`, `058c323d2`, `d15627089`,
     `a41697db1`.

   a) rehearse once on a local scratch branch from the real train's head (`REHEARSAL=1`, section 10; about 20 minutes, nothing
      pushed). Then run the real one (recommended: it shows every stop before the real branch is touched);
   b) run the real merge directly: the script stops at the first problem and changes nothing more.
9. **The committee evidence on the PC before the gate** (section 6: the header check after a pick, REDRAW's and the schedules'
   evidence).
   a) leave them to the 2.75 gate (recommended: the PC is short of memory, and the unit spec pins the same header rule);
   b) run the three committee configs through the queue before the real merges (`--workers=1`, about 15 minutes).
10. **All committee parts together: 17,183 B gzip against 16 KiB** (`unit-resident-2690.spec.ts`, the bundle test's last ceiling;
    CR-TENANTS-1B-2740 section 8 proposed 16 KiB for all parts and 12 KiB for MODE alone). The bundle test is red until this is
    answered. It is the only red of job 3.
    * One part is within its 12 KiB: `committee-mode` 10,708 (1,580 left).
    * `committee-mode` grew 846 B after `bf98171d0`. Most of it is REDRAW's kept section and `committee-patch.ts`; REDRAW's note
      measured +819 B on its own branch. RESET's `reset()` and the pick fix are in the rest.
    * The parts load only on a phone with a committee seat; no other resident's phone loads them.

    a) raise the total for all parts to 18 KiB (18,432) in the spec, with the measured number and the reason, as question 6 did for
       the entry; one part keeps 12 KiB (recommended: 1,249 B left for 2.76, and every resident's phone is untouched). This is a
       one-line change plus its comment, as a train commit after REDRAW. **It is not made here:** the lead allowed the entry ceiling
       only, and this ceiling is the change request's;
    b) keep 16 KiB, and make REDRAW's patch smaller or share it with the schedules part, as a train commit (about 800 B to find; not
       measured whether it can be done);
    c) keep 16 KiB and take REDRAW out of 2.75. The five commits after it go with it: the specs' harness builds on REDRAW's
       `mini-dom`, and the pick fix answers REDRAW's patching. The ceilings would then have to be measured again (the parts were
       16,315 and the entry 42,915 at `bf98171d0`).

## 10. Real merge instructions (written 20.12 afternoon; run 20.12 night by real_merge_2750.sh - section 11)

The script `C:\cloude\wt-train-2750-dry.results\real_merge_2750.sh` does each step below in order. A template list of the heads is
beside it: `entry_ok_2750.template.txt`. It is written for the real train at **`d91ffac59`** and the dry run's head (the commit of
this text).

**Before the script, the lead's word is needed.** Until then no branch is merged into the real train.
1. The test server answers, and the watcher's entry check is `ok` on **each exact head** in the table below.
2. The lead says the merges may start.
3. The heads that passed are written into `C:\cloude\wt-train-2750-dry.results\entry_ok_2750.txt`, one per line.

The script stops, and changes nothing more, at the first:
* head that moved on `origin`;
* head without a confirmed check;
* conflict rerere did not resolve;
* cherry-pick that does not apply.

After the stop is fixed by hand, the script runs again. A head already merged, and a commit already cherry-picked (its `cherry picked
from commit` line), are skipped.

**Heads** (`git fetch origin`, then `git ls-remote origin 'refs/heads/pilot/*'`, 20.12 about 10:45 UTC; each is the head the dry run
merged):

| Step | Row | Head on `origin` | The dry run's merge (its resolution) | Then cherry-pick (`-x`) | What to check |
|---|---|---|---|---|---|
| 1 | TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750, with FLOOR-PAGING-PHONE `a850df196` and FLOOR-STEP-LOW-PHONE `5f0e9d74a` | `452e1b2e9` | `62ab8cc53` (and `6356d7d85`) | - | no conflict expected (PHONE's base is row 1) |
| 2 | GATE-WINDOWS-V6-48-2750, the newer head | `9feb7a601` | `25a7a9860` (and `56434d761`) | - | no conflict |
| 3 | GATE-JOIN-CODE-EDGES | `756a0a856` | `534135e90` | - | no conflict |
| 4 | TENANTS-GATE-PAIR-HOLD-ALERT-2750 | `03b4b4f0a` | `2126dd620` | - | no conflict |
| 5 | TENANTS-STEPUP-NO-MFA-WARNING-2750 | `a2de9e6bd` | `05e63eb02` | `a41697db1`, `a65a084e5` | rerere: `health_report.py`, `health_report_text.py` |
| 6 | TENANTS-COMMITTEE-BUILDING-PICKER-2750, with PHOTOS-PHONE `61e78e8c7` | `5b875ac8e` | `3b92ae339` | - | rerere: `gate_app.py`, `gate_committee.py`, the committee evidence fixture |
| 7 | TENANTS-COMMITTEE-SCHEDULES-UI-2750 | `e729ab145` | `be877b1a8` | `d15627089` | rerere: `committee-mode.ts`, plus the three replayed 2.74 files; the inventory regenerated (2166) |
| 8 | TENANTS-COMMITTEE-SCHEDULES-RESET-2750 | `a8dc66533` | `4a2f01e38` | - | rerere: `committee-mode.ts` `reset()`; the inventory regenerated |
| 9 | TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750, the newer head, with UNKNOWN `5da36704d` and LEFT-ENABLED `8bb13137c` | `5b169242d` | `60bce07fa` (and `a57f87fa1`, `cb73ac79e`) | `6ba1e7517` | the dry run merged the older head `8b9c5fa92` first: here the newer one goes in alone |
| 10 | TENANTS-NUMBER-CHANGE-CLOCK-2750 | `c41afa7d8` | `0953f18e6` | `d56bce996` (red), `67802f8fb` | the migration is 0259 after them |
| 11 | GATE-BACKEND-RECYCLE, with GATE-MEM-RECAL | `cbd34c6ed` | `e4f864ec4` | - | no conflict |
| 12 | GATE-POOL-CHUNKS | `ce860e006` | `1927fbca4` | `977de82a2` | rerere: `README_GATE_FAST.md`, `engine_sync.py` |
| 13 | GATE-ESLINT-TESTS-2750 | `20a80e30e` | `356cc439f` | `bf98171d0`, `058c323d2`, `93f048433`, `e29769729` | no conflict; `INSTALL_MAP` carries the three self-tests |
| 14 | TENANTS-LOBBY-QR-2750, the newer head (a second merge: the train holds `ffb6c7504`) | `aaa4b9792` | `b12e04bb2` | - | rerere: `docs/security/TENANTS_RESIDENT_GATE.md`; the inventory regenerated |
| 15 | TENANTS-NOSCROLL-WIDTH-CHECK-2750 | `9186bb90f` | `535d7b97e` | - | rerere: the parking spec |
| 16 | TENANTS-COMMITTEE-MODE-REDRAW-2750 | `b18311f36` | `c11bfbac5` | `c11501ad7`, `ccca896b5` (red), `a38b15bb0`, `831332a73`, `f1de2adc6` | `committee-mode.ts` and `committee-schedules.ts` taken whole from `c11bfbac5` (rerere holds only the conflict hunks) |

Not repeated:
* `e49cbb921` and `38128b30d`: the real train's `120df8ccf` and `65ba30bc1` (the same patches, by `git patch-id`).
* The dry merges of the older heads: `8b9c5fa92`, `f73b442bb`, and FLOOR-PAGING-PHONE alone.

**Each merge:**
* `git merge --no-ff --no-commit --rerere-autoupdate <head>`.
* What rerere did not resolve stops the script.
* The inventory is regenerated with `scripts/api_inventory.py`.
* A file rerere resolved whose text is not the dry merge's is named in the log. The order differs, so this can be right; the final
  tree check decides.
* The message file (`msg-RELEASE-2750-real-<row>.txt`, beside the script) gets `head -1` before `git commit -F`.

**At the end:**
1. The real tree must equal the dry run's head, except for `management/`, `PROJECT_BOARD.html` and this document (the lead's registry
   commits). Every other difference stops the script.
2. `git diff --check` from `d91ffac59`.
3. `gen_wire_types.py --check`, exit 0.
4. `api_inventory.py`: unchanged, 2166 routes.

Nothing is pushed.

**After the script:**
1. This document: `git checkout scratch/train2750-dry -- docs/changes/RELEASE-2750-TRAIN.md`, then sections 1, 2, 4, 5 and 6 for the real
   merge commits (they are in the script's log), as a `docs(changes): RELEASE-2750-TRAIN - ...` commit.
2. `git push origin HEAD:pilot/TRAIN-2750`. The watcher checks the train's head.
3. The PC checks are the dry run's: it is the same tree, job 3 at `f1de2adc6` and the self-test at `e29769729`. **The bundle test is
   red until question 10 is answered** (with a, its commit follows REDRAW). The 2.75 gate runs the rest, including the
   evidence specs and the NOT_RUN items of section 6.
4. Then the registry lines (section 8), and LOBBY-QR's real PDF test on the test server before 2.75 is published.

**A rehearsal** (question 8 a) runs the same script on a local branch. In the dry worktree:

    git switch -c scratch/train2750-rehearsal d91ffac59
    WT=C:/cloude/wt-train-2750-dry TRAIN_BASE=d91ffac59 REHEARSAL=1 bash C:/cloude/wt-train-2750-dry.results/real_merge_2750.sh

* With `REHEARSAL=1` there are no `origin` checks and no entry list, and only a `scratch/*` branch is accepted.
* Afterwards: `git switch scratch/train2750-dry`, and delete the rehearsal branch.

## 11. The real merges (20.12 night)

Run on 20.12 from about 20:55 UTC in `C:\cloude\wt-train-2750` by `real_merge_2750.sh` (version 2, kept beside the dry run's results,
outside the repository), after a rehearsal of every step on the local branch `scratch/train2750-rehearsal` (`63f90f9d8`, never pushed;
its account: `rehearsal_2750.md` beside the script). Base: `d91ffac59`. Pushed to `pilot/TRAIN-2750` without force, in two parts:
`78f4b63e6` (the rows of section 7 and the UI built), then TENANTS-RESIDENT-LANG-AR-RU-2750's newer head, its build, the notice-link evidence fix and this document.

**The entry checks** (the watcher's `watch.log`, read only): every head below is `ok` on its exact head. TENANTS-STEPUP-NO-MFA-WARNING-2750
`a2de9e6bd` had only a 25-minute timeout (00:40); the lead ran its check again with a 60-minute cap: `ok` at 20:08:08 UTC.
TENANTS-RESIDENT-LANG-AR-RU-2750 `fe4d314e1`: `ok` at 21:00:19 UTC.

**2.74:** 2.74.0 is published (tag v2.74.0 = `059580207`), so the 2.74 base is `origin/main` (`101fc2330`: the gated `25b565e5c` and
the release commit). Its merge `11df053a3` conflicted in the registry's generated views only (`management/STATUS.md`,
`PROJECT_BOARD.html`); `tasks.json` and `test_catalog.json` merged cleanly and the views were written again by
`scripts/project_status.py --write`.

| # | Step | Head | Real commit(s) |
|---|---|---|---|
| 1 | 2.74.0 (`origin/main`) | `101fc2330` | `11df053a3` |
| 2 | TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 (with PHONE, LOW-PHONE) | `452e1b2e9` | `5a7e81f03` |
| 3 | TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 (its review fixes F-1, F-3, F-5) | `800d1c4b7` | `7f759ad8b` |
| 4 | GATE-WINDOWS-V6-48-2750 | `9feb7a601` | `3a4019ac2` |
| 5 | GATE-JOIN-CODE-EDGES | `756a0a856` | `c83afd25b` |
| 6 | GATE-JOIN-CODE-EXHAUSTED-HINT-2750 | `ab16bda42` | `9250cdcd5` |
| 7 | TENANTS-GATE-PAIR-HOLD-ALERT-2750 | `03b4b4f0a` | `a57d1c102` |
| 8 | TENANTS-STEPUP-NO-MFA-WARNING-2750, then three train commits | `a2de9e6bd` | `3904bd18a`, `f31c4d0c8`, `a644265d8`, `1992a755a` |
| 9 | TENANTS-COMMITTEE-BUILDING-PICKER-2750 (with PHOTOS-PHONE) | `5b875ac8e` | `0f435b92c` |
| 10 | TENANTS-COMMITTEE-SCHEDULES-UI-2750 (FE2-14's baseline in the merge) | `e729ab145` | `b63bc20d3` |
| 11 | TENANTS-COMMITTEE-SCHEDULES-RESET-2750 | `a8dc66533` | `942e8a6a2` |
| 12 | TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750, then two train commits | `5b169242d` | `804658ff8`, `e1cb4ca32`, `4355040b9` |
| 13 | TENANTS-NUMBER-CHANGE-CLOCK-2750, then its migration 0259 (red, green) | `c41afa7d8` | `81da0503f`, `de18bc6d3`, `c6ca64d68` |
| 14 | GATE-BACKEND-RECYCLE (with GATE-MEM-RECAL) | `cbd34c6ed` | `5f4e425fc` |
| 15 | GATE-POOL-CHUNKS, then the committee rows' Arabic and Russian lines | `ce860e006` | `1930440a9`, `27ba1e0b4` |
| 16 | GATE-ESLINT-TESTS-2750, then four train commits | `20a80e30e` | `1748cf5a7`, `cd4c5a9f5`, `cf51a5dd3`, `80a26ee5c`, `3de83cbc8` |
| 17 | TENANTS-LOBBY-QR-2750 (its newer head, a second merge) | `aaa4b9792` | `6ca6be4a6` |
| 18 | TENANTS-LOBBY-POSTER-WARNING-2750, then the count-forms guard's verb "hangs" | `35250334b` | `834263ded`, `78122dd1e` |
| 19 | TENANTS-NOSCROLL-WIDTH-CHECK-2750 | `9186bb90f` | `f154616b3` |
| 20 | TENANTS-COMMITTEE-MODE-REDRAW-2750, then six train commits (the last: all committee parts together 18 KiB, the owner's decision of 20.12, CR-TENANTS-1B-2740 section 8) | `b18311f36` | `9485b6f32`, `865c2d896`, `937edcdba`, `590386ea1`, `c1e333bd7`, `8fe0cdfe4`, `90aadde14` |
| 21 | the UI built (`build:addon`, the bundle budget enforced) | - | `78f4b63e6` |
| 22 | TENANTS-RESIDENT-LANG-AR-RU-2750's newer head (five commits on `681b77b0a`: "preliminary translation", the owner's decision of 20.12) | `fe4d314e1` | `8af43c217` |
| 23 | the UI built again | - | `8d984cb22` |
| 24 | fix(test): the notice-link evidence picks English from the first screen's language list (since LANG-AR-RU the lang-* buttons are in settings only; it failed 3 of 3, also on `d91ffac59`) | - | `54b8caa47` |

**Conflicts:** every conflict of steps 2-20 was the rehearsal's and was replayed by rerere (the rehearsal's account lists each, with
its resolution); POSTER-WARNING's `activity.py` and the resident gate's security document keep both sides; generated files
(`contracts/API_INVENTORY.md`, `frontend/src/api/generated/wire-*.ts`) were regenerated, never hand-merged. Step 22 had one:
`frontend/src/resident/app.ts`, the foot of the first screen - the train's privacy-notice link and the row's preliminary line; both,
the notice link first and the preliminary line at the very foot (resolved once on a local check branch, replayed by rerere).

**Checks (this PC, through the heavy-job queue, one worker):**
* The tree at `78f4b63e6` equals the rehearsal's (`63f90f9d8`) but the six files of 2.74.0's release commit (management/, the board,
  RELEASE-2740-TRAIN.md); the built www equals the rehearsal's build but `build-stamp.json`. `git diff --check` clean,
  `gen_wire_types --check` exit 0, `contracts/API_INVENTORY.md` unchanged (2,167 routes). The rehearsal's checks therefore hold for it:
  backend 14 files 241 passed, 1 skipped (fpdf); units 401 passed of 403 at the rehearsal's build, the two failures fixed by the train
  commits of steps 18 and 20 (then 50 passed, 0 failed); FE2-14 1 passed; tsc of the app and the tests and eslint clean; evidence: the
  structure screen 27 passed, FLOOR-FIT 42 passed and 60 skipped by design, parking on the phone 4 passed.
* The bundle budget (enforced) at both builds: the first page 680,956 B gzip of 699,000, raw 2,324,207 of 2,396,000.
* After step 22 (`8d984cb22`): the bundle budget enforced as above; the residents' units (`unit-resident-*`) 109 passed; the Arabic and
  Russian evidence (`playwright.resident-lang.config.ts`) 18 passed; on a local check merge with the same frontend (`6657cef83`): tsc
  of the tests and eslint of the row's seven files clean. After step 24: `playwright.resident.config.ts` whole - 60 passed, 0 failed
  (the notice-link spec before the fix: 3 failed, 3 passed; after it 6 passed, its no-scroll checks included); eslint of the spec clean.
  The evidence pictures the runs wrote were put back but the three refreshed `*-first-notice-en.png` (the Hebrew and no-notice
  pictures of notice-link, answers-a and resident-2690 also differ now - the first screen's language list - and are left for their rows).
* The residents' page after step 22 (gzip): entry 39,757 + 3,637 = 43,394 of 45,056 (1,662 left); committee-mode 10,707 and
  committee-schedules 6,473 (each at most 12 KiB, together 17,180 of 18,432); lang-ar 10,706 and lang-ru 11,488 (each at most 16 KiB).
  Every ceiling holds; none was changed.

**NOT_RUN:** the full suite and the 2.75 gate (the lead starts it); the poster's real PDF (`test_tenants_lobby_poster_2750.py -k
real_poster`, the test server, before 2.75 is published); the committee, EXHAUSTED-HINT and POSTER-WARNING evidence specs on the PC
(the gate runs them).

## 12. Gate run 1 (tr2750r2, full, 46908340f) and its fixes (21.12, lead)

The first start (tr2750r1, 22:19 UTC) was refused at once: **engine drift**. The train carries the new gate engine (GATE-BACKEND-RECYCLE,
GATE-MEM-RECAL, GATE-POOL-CHUNKS, GATE-ESLINT-TESTS-2750). The eight engine self-tests ran on the runner from a `git archive` of
46908340f, and all passed: engine_sync, gate, recycle, pool_chunks, eslint_tests_2750, mem_2630, plan_mem_2600, speed_2550. Then
`engine_sync.py install --apply --suffix .bak_2112` installed the engine (`~/release_gate.py` a71168f1), and the full gate ran with
it from 22:23:40 to 01:22 UTC (178 min, 3 backend shards, 10 Playwright slots). The lowest MemAvailable was 1,531 MB, at 194 s.

**Verdict: FAIL, with 8 real failures and 4 flaky tests.**
- backend 52,664 passed / 2 failed
- preview 32,852 / 3 failed / 4 flaky
- dev 1,193
- fixture 324
- pixel 542
- visual 72
- lint 3 failed
- tsc, build, build_resident, release_check, eslint and eslint_tests all passed

| failure | cause | fix |
|---|---|---|
| spec lint x3: `evidence-resident-committee-redraw-2750.spec.ts:230`, `evidence-resident-lang-2750.spec.ts:379`, `evidence-tenants-floor-fit-by-height-2750.spec.ts:217` | each spec reads geometry within 8 lines of a click, with no animation wait in between | `await settle(page)` before the read; in floor-fit it goes at the end of `openFloor`. `lint_spec_waits.py --new-since origin/main`: 0 findings in 30 files |
| `unit-date-format-module.spec.ts:55` x3 sizes | the committee items' time bound `<input type="time">` (committee-items-panel.ts) had no `lang=${dateInputLang()}`; two doc comments in committee-items-logic.ts quoted the tag literally | the panel adds `lang=${dateInputLang()}`; the comments now say "a time input". A scan of src/ with the spec's own regex finds 0 inputs without the lang |
| `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed` | GATE-JOIN-CODE-EXHAUSTED-HINT-2750's `_join_reason` reads `system.configure`, and the answer of `POST .../devices/approve` and `POST .../pairing/resume` calls it | listed in `ALLOWED_REFERENCES` as a view: the join code's closed reason is shown to a system.configure holder only, and the change itself is decided by `require(tenants.manage)` |
| `test_tenants_unit_kind_parking_2740::test_the_migration_widens_the_check_...` | the real migrations folder now runs past 0257, and 0259 (`tenants_number_clock`) adds `tenant_cards.phone_changed_us`. `SELECT *` therefore gained a column | the snapshot compares the child tables on the columns they had before the migration (`_columns`) |

Flaky (each passed alone; not fixed in this train):
- `evidence-tenants-floor-paging-phone-2750.spec.ts:157` (mobile en, 2 sizes)
- `evidence-tenants-floor-paging-phone-2750.spec.ts:219` (desktop)
- `unit-arx-local-login.spec.ts:284` (desktop)

PC checks:
- the two backend files: 33 passed
- `build:addon` passed; this is the www rebuilt
- tsc of tests and eslint of the seven changed files: see the commit

Next: a targeted re-run, `--after gate_pilot-TRAIN-2750_46908340f.json`.

## 13. The green gate and the publish (2026-12-21)

- **tr2750r5** (targeted; `release_gate2.sh pilot/TRAIN-2750 --after gate_pilot-TRAIN-2750_46908340f.json`, GATE_BACKEND_SHARDS=3
  GATE_PW_SLOTS=10) on `b23a74c6c` (the train after the fixes of section 12, `caea356d4` and `f28528167`, and the version bump):
  16:45:33 to 17:02:37 UTC (17 min), **PASS**: 0 hard, 0 failed, 4 flaky; backend 5,711 passed, preview 3,480, dev 18, fixture 1,
  visual 72, pixel 7. Flaky: evidence-tenants-floor-fit-by-height-2750.spec.ts:236 (mobile, three times) and :414 (mobile): ENOENT,
  another Playwright process removed the shared test-results folder; each passed alone; fixed in GATE-FLAKY-2760, not on this train.
  Report: `gate_pilot-TRAIN-2750_b23a74c6c.gate2.md` on the runner.
- **Before it** (section 12): tr2750r1 was refused at once (engine drift), and tr2750r2 (full, 178 min) at `46908340f` failed with 8
  failed and 4 flaky. The eight: the spec lint three times (`evidence-resident-committee-redraw-2750.spec.ts:230`,
  `evidence-resident-lang-2750.spec.ts:379`, `evidence-tenants-floor-fit-by-height-2750.spec.ts:217`: geometry read after a click
  with no animation wait), `unit-date-format-module.spec.ts:55` at the three sizes (the committee time bound without `lang`),
  `test_mfa_stepup_gates_2490` (the join code's closed reason reads `system.configure`) and `test_tenants_unit_kind_parking_2740`'s
  migration test (0259 adds a column). The flaky: `evidence-tenants-floor-paging-phone-2750.spec.ts:157` (mobile en, 2 sizes) and
  `:219` (desktop), `unit-arx-local-login.spec.ts:284` (desktop). The fixes: `caea356d4` and the UI rebuilt in `f28528167`
  (RELEASE-2750-TRAIN.md section 12).
- tr2750r3 (targeted, f28528167, 01:49:26 to 02:07:15 UTC): PASS. It ran before the version bump (50b538b90) and the rebuilt UI
  (b23a74c6c), so it is not the release gate.
- tr2750r4 (full, b23a74c6c, 13:39:26 to 16:41:16 UTC, 181 min): **FAIL**, with 0 test failures and 2 run faults in one pool job. It
  ran as a full gate by mistake: --after named the targeted report of f28528167, which is not a coverage anchor. Passed: backend
  52,665, preview 32,856, dev 1,193, fixture 324, visual 72, pixel 542; 4 flaky, each passed alone. The two faults are one cause:
  the planner put layout-noticeboard-luxury-2300.spec.ts, which has tests for the desktop project only (60 there, 0 on tablet and
  mobile, checked with --list), alone in the job preview_desktop-tablet-mobile_h5, and Playwright answered "No tests found". The
  spec passed on desktop in the same run. The planner fix is GATE-ANCHOR-CHAIN-2760. The report is kept as
  gate_pilot-TRAIN-2750_b23a74c6c.pre-gate2.md.
- The green run overlapped with a docker build of another row (BASE-IMAGE-ALPINE324-2750) in its first five minutes; no failure came
  from it.
- Release commit, on `b23a74c6c`: the registry and this section. **The registry:** the 28 rows merged on the train (sections 1 and
  11; FLOOR-PAGING-PHONE, FLOOR-STEP-LOW-PHONE, PHOTOS-PHONE, SCHEDULES-UNKNOWN, SCHEDULES-LEFT-ENABLED and GATE-MEM-RECAL inside
  their carriers' branches): 28 go from BACKLOG to REVIEW; all get commit `b23a74c6c` and a release evidence line, and their 28
  acceptance rows go to PASS at `b23a74c6c`. `RELEASE-2750-TRAIN` was not in the registry: it is added here (with
  `R-RELEASE-2750-TRAIN-1` and `AT-RELEASE-2750-TRAIN-1`, the shape of `RELEASE-2740-TRAIN`) and goes to DONE, with its acceptance
  row PASS. FRESH-READ-2750, WIDEN-RELAY-ACK-2750 and RESIDENT-FRAME-REDRAW-2760 are not in this train and stay BACKLOG (2.76).
  **The CHANGELOG:** not changed; the version bump wrote 2.75.0's date, 2026-12-21. `release/2750-all` starts at the release commit
  (pushed without force); tag `v2.75.0`, `main` and the add-on branch follow by the publish script.
