# RELEASE-2700-TRAIN - one person several units, the 2.67 gate's flakes, WisKey refusals in Hebrew, station video without a route

Prepared on 2026-12-17. Branch `release/2700-all` (local `train/2700-all`, worktree `C:\cloude\wt-train-2700`; `frontend\node_modules`
is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `origin/release/2690-all` at `399bc5b1c` (the 2.69
train head, under its full gate while this branch was made). Four rows merged with `--no-ff`, no rebase, no force. Everything ran on the
PC through `run_heavy.sh`; the test server (runner) was not used at all (the 2.69 full gate runs there). No install, no site or device
contact. Not tagged, not published, no release gate started: this is not a release. After 2.69.0 was published (tag `v2.69.0` on
`f6e398a47`), its `release/2690-all` head was merged into the train (`32e1e1dca`, section 8) and the train's first full gate
(`tr2700r1`) was started on the runner.

## State and next step

**State (18.12, section 11): released as v2.70.0 under the owner's standing approval - tag `v2.70.0`, `main` and `addon` in
one atomic push. The first full gate `tr2700r1` at `583dfd457` was red (3 hard failures, 15 test failures, 28 flaky); every
hard and test failure was fixed on the train (section 10), one of them a product defect (an unknown WisKey outcome read as
"refused, not done"). The release gate `tr2700r2` at the release head `219f0d797` ran the full tier and was green (section 11). No install, no
restart.** The states below are kept for the record.

**State: the four rows are merged, three fixes are on the train (the design-debt ratchet; then, on the lead's decisions 1-a and 2-a,
the phone's refusal toast and the WhatsApp test's race), the PC checks of section 4 ran. The published 2.69.0 is merged
(`32e1e1dca`, no conflict) and the PC checks re-ran on it (section 8). The full gate `tr2700r1` (`--full`) runs on the runner at
`583dfd457`.** The residents' page is inside its 42 KB budget (section 5). **The release is prepared (section 9): version 2.70.0, the
2.70.0 CHANGELOG section, the API inventory and the registry; `build:addon` is not run yet** (it follows the full gate's fixes).

Next step:
1. Read the full gate's result: `~/smplwise-results/gate2_2700_tr2700r1.log` on the runner (the last line is
   `==== dd.mm HH:MM:SS UTC tr2700r1 exit=N`; the start file is `~/work/r2700g1_start.txt`). If red: fix on the train and run a
   targeted `--after` gate on that report.
2. After the fixes: `npm run build:addon` through `run_heavy.sh` (www, www-public, www-resident and the stamp) in one release
   commit; until then `test_release_check` and `release_check` stay red on the shipped UI only (its shell cache and its build stamp,
   section 9). Then the targeted release gate on the release head, the release notes' test lines
   (`private/planning/RELEASE_NOTES_2.70.0_HE_EN.md`) and `publish_2700.sh` (section 9).

## 1. Contents

| order | row | head merged (checked after a fetch) | base of the row | merge | what | migration |
|---|---|---|---|---|---|---|
| 1 | `TENANTS-MULTI-UNIT` | `fe2a39572` | `release/2690-all` at `872f55cd5`, merged with the train at `c1785102f` | `713a322ab` | one person, several units: extra units of a card, payments per unit, messages per person, the residents' page unit picker, import column, privacy and backup | **0252** `tenant_card_units` (one new table, no data change; the train ends at 0251) |
| 2 | `FLAKES-2700` | `f6e3d3a20` | `release/2670-all` at `c75a1f33e` | `ab25bf5c7` | the 2.67 gate's flakes: two backend test fixes, the platform sign-in mounts the shell without the `api/v1/me` lookup (`arx-login.ts`, `boot.ts`), two specs wait on state | - |
| 3 | `WISKEY-REFUSAL-HE` | `2d516368a` | `release/2670-all` at `c75a1f33e` | `152d72d2c` | a WisKey refusal code is never shown raw: a catalogue of the known codes in Hebrew and English, the reason fallbacks use the general sentence, the code in a folded "Technical details" block | - |
| 4 | `AKUVOX-MEDIA-NOMEDIA-2700` | `990d966e7` (after its security review round; the lead's final head) | `release/2690-all` at `399bc5b1c` | `bb6074dd3` | an Akuvox row of WisKey's media contract with a host and no published RTSP route builds no station source: still and live video answer `intercom_camera_no_media_route`, the entry center says `unavailable`, the shared-password test and the stream cleanup follow the same rule; rows from before the contract (WisKey rc.23) keep the maker's default path. Backend only | - |

Train commits after the merges of rows 1-3: `b5fc350f9`, `537915dc0`, `ac6a1de5a` (section 3); row 4 was merged after them.

## 2. Conflicts and their resolution

| merge | file | resolution |
|---|---|---|
| MULTI-UNIT | `services/tenants/gate_inquiries.py` | 2.69's `8487e9207` moved the gate's SQL into store modules; the row added the unit the resident picks to the INSERT. Kept the store call and passed the picked unit: `st.insert_inquiry(conn, iid, card["id"], unit_id, ...)` (the row's `_unit()` choice, home unit by default). No SQL in the gate router module. |
| MULTI-UNIT | `services/tenants/gate_payments.py` (imports) | both: `from . import activity, gate_card_units` and `from . import gate_payments_store as pstore`. |
| MULTI-UNIT | `services/tenants/gate_payments.py` (`move_in_periods`) | the lives-from read stays `pstore.cards_lives_from(conn, ids)` (2.69); the row's rule stays: an extra unit starts at its own date (`since_date`), never at the home unit's. |
| WISKEY-REFUSAL-HE | `frontend/src/i18n/lang/en.ts` | no textual conflict, but the row registered its English pack in this GENERATED index by hand (`tWkRef`). Regenerated with `node scripts/i18n-split-langs.mjs` (0 tables moved): the pack takes its generated place (`t2`) and the aliases after it are renumbered; the pack keys are unchanged. |
| FLAKES-2700 | - | clean; `release/2670-all` is already in the train, the 8 files of the row are the only change. |
| AKUVOX-MEDIA-NOMEDIA-2700 | - | clean (cut from the train's base `399bc5b1c`; no file shared with rows 1-3 or the fixes). Generated wire types: `--check` exit 0. |
| published 2.69 (`release/2690-all` at `f6e398a47`) | `frontend/src/tenants/tenants-file.ts` | merged by git without a conflict: the only file both sides changed since `399bc5b1c`; 2.69's topical empty-state icons (`2ae1683e0`) and MULTI-UNIT's unit label on a payment row are separate hunks. Everything else is 2.69's exactly (section 8). |

Checked after the MULTI-UNIT merge: `test_router_sql_ratchet_2620.py` 4 passed with the baseline unchanged (2 WisKey entries only);
the row adds no SQL to `routers/tenants.py` or `routers/tenants_residents.py` (they call `card_units`). Generated wire types:
`python scripts/gen_wire_types.py --check` exit 0 (nothing to regenerate). Migrations contiguous to 0252.

## 3. Fixes on the train

* `b5fc350f9` - `release_check`'s design-debt ratchet went up after MULTI-UNIT: px-literal 25506 -> 25508, both in the extra-unit chip
  of `tenants/residents-card.ts` (`gap: 2px`, `outline: 2px solid`). Same values through existing tokens: `calc(var(--sw-s-1) / 2)`
  (used 13 times already) and `var(--sw-focus-w)` (2px, 291 rules). Same rendering; baseline not raised. `design_ratchet.py`: no count
  above the baseline.
* `537915dc0` - lead decision 1-a: **the home screen's refusal toast wraps inside the phone's screen.** On the phone the sentence ran
  past the left edge, cut without an ellipsis (`home-door-before-*_mobile.png`): `.toast2 > span` is one `nowrap` line and the
  `.toasts` grid column grew with the text, so `max-inline-size: 100%` never held. Now a refusal or a failure is shown with tone `err`
  (`sw-home.ts`: the door result `err`, a failed opening, a failed action that is not "unknown"), and `err` wraps exactly like the
  amber line (`REVIEW-FIXES-2631`), in the same look - no new colour or edge. The toasts column is `minmax(0, 1fr)` and the line may
  shrink, so any long one-line toast now ends in an ellipsis inside the screen. Regression check in
  `evidence-wiskey-refusal-he-2700.spec.ts`: the toast starts and ends inside the screen and its sentence is not cut - **red before
  the fix on the phone (left at -206 px and -354 px), green after**. `evidence-door-result-2630.spec.ts`: its refused case now expects
  tone `err` (it pinned "no tone"). Pictures, three sizes: `docs/design/evidence/WISKEY-REFUSAL-HE/home-door-before-*` (the train at
  `b454ff89a`) and `home-door-*` (after): desktop and tablet are the same one line, the phone wraps to three lines. No baseline
  raised (design ratchet unchanged).
* `ac6a1de5a` - lead decision 2-a: **`test_tenants_wa_2690::test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text`
  (test only).** Root cause: when `_finish` fails inside `_job_failed`, `wa._Worker._run_due` lowers the in-flight count in its
  `finally` BEFORE the error reaches the worker loop's own log (`delayed_worker._loop`: `... worker step failed`, whose traceback
  carries `database is locked`), so `settle()` (drain) can return before that line exists; under load the test read the log too
  early. The test now waits for that log line itself: a logging handler added to the root logger after pytest's capture handler sets
  an event when the line is written (so it is already in `caplog`), `seen.wait(20)` - no sleep. Proof (a probe, not committed, that
  delays the loop's log by one second): the old body fails with exactly the gate's message (`'database is locked' in '...job failed
  ... error=RuntimeError'`), the new body passes. **The file, 20 runs, each its own pytest process, beside two CPU-bound processes: 20 of 20 passed (32 of 32 tests each).**

## 4. Checks on this PC (real runs, final tree unless noted)

All through `C:/cloude/smplwisebms/private/handoff-package/scripts-2026-12-15/run_heavy.sh` (two heavy jobs PC-wide), Python
`C:\cloude\smplwisebms\.venv\Scripts\python.exe` from `smplwise_vms/backend`, Node 24.21.0, Playwright `--workers=2`. "At `152d72d2c`"
= after the three merges, before the CSS-only fix `b5fc350f9` (no backend or type effect); every frontend run below is at `b5fc350f9`.

**Backend**

| run | tree | result |
|---|---|---|
| `test_router_sql_ratchet_2620`, right after the MULTI-UNIT merge | `713a322ab` | 4 passed (baseline unchanged) |
| batch 1 (16 files): `test_router_sql_ratchet_2620`, `test_migrations`, `test_migration_downgrade_check`, `test_no_ip_literals`, `test_presence`, `test_confirm_words_2442`, `test_tickets_naming`, `test_release_check`, `test_i18n_errors_en_2520`, `test_bridge_cast_policy`, `test_recdb_card_2600` (FLAKES), `test_backup`, `test_wire_ratchet_2480`, `test_wire_consumption_2450`, `test_wire_route_coverage_2460`, `test_wire_routers_e_2480` | `152d72d2c` | **845 passed, 1 failed, 1 skipped** (753 s). The failure: `test_release_check::test_repository_is_release_consistent`, two checks red - the shipped-UI stamp (expected, see below) and the design-debt ratchet (fixed, `b5fc350f9`) |
| batch 2 (24 files): every `test_tenants_*.py` (23, incl. `test_tenants_multi_unit_2700`, `_import_`, `_file_`, `_gate_`, `_gate_attacks_`, `_inquiries_`, `_payments_`, `_privacy_`, `_messages_`, `_residents_`, `_structure_`, `_wa_`, `_answers_*`, `_board_`, `_link_`, `_android_`, `_core_`) + `test_sql_boundary_report` | `152d72d2c` | **727 passed, 1 failed, 1 skipped** (1999 s). The failure: `test_tenants_wa_2690::test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text` - its log check ran before the worker's second log line (`database is locked`) was written; **the file alone: 32 passed** (70 s). `wa.py` and its test are untouched by the three rows; the 2.69 gate notes list the same file as load-only. Section 7, question 2 |
| `test_release_check` + `test_router_sql_ratchet_2620` again | `b5fc350f9` | 6 passed, 1 failed: `release_check.run_checks` gives 29 checks, **1 failing: "shipped UI bundle built from these sources (www/build-stamp.json)"** - www is the 2.69 build at `8487e9207`; `build:addon` is the publish step (not run here, by the task) |
| `python scripts/gen_wire_types.py --check` | `713a322ab` | exit 0 |
| `python scripts/design_ratchet.py` | `b5fc350f9` | no count above the baseline (px-literal 25506) |

**Frontend** (`frontend/`)

| run | result |
|---|---|
| `npx eslint src --pass-on-unpruned-suppressions` | exit 0 (508 s, at `152d72d2c`); `src/tenants/residents-card.ts` again after `b5fc350f9`: exit 0 |
| `npx tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | 0 errors / 0 errors (151 s / 424 s, at `152d72d2c`) |
| `node scripts/unused-exports.mjs --enforce` | OK: unreferenced 46, file-local 51 = baseline 46 / 51 (`scripts/gates-baseline.json` not changed) |
| `npm run build` (tsc + vite build) / `npm run build:resident` | exit 0 (338 s) / exit 0 |
| unit specs, `-c playwright.unit.config.ts` (27 files), `SW_RESIDENT_BUNDLE=frontend/dist-resident` | **259 passed, 8 skipped, 0 failed** (the 8 skips are `unit-schedule-editor-logic`'s own). Rows: `unit-tenants-multi-unit-2700` 6, `unit-arx-platform-signin-2700` 2, `unit-wiskey-refusal-he-2700` 6; **WISKEY-REFUSAL-HE's four fixed specs (its NOT_RUN): `unit-door-result-2630` 10, `unit-wiskey-door-tech` 9, `unit-wiskey-station-ops` 8, `unit-i18n-api-2442` 28 - all passed**; `unit-resident-2690` 35 (the budget test on the train's build, section 5); also tenants core 11, structure 11, residents 12, file 4, inbox 11, payments 12, messages 7, resident answers A 7, resident payments 5, i18n lang packs 10, en ratchet 6, ar/ru completeness 5, bridge key 15, installer 9, fix-wiskey 4, akuvox contract 5, confirm words 7, client resilience 14, schedule editor 0 (8 skipped) |
| evidence `evidence-wiskey-refusal-he-2700` (desktop, tablet 1024x768, phone), `SW_SHOTS=1`, preview of `dist` on 4871 | **12 passed** (WISKEY-REFUSAL-HE's NOT_RUN); 12 pictures committed in `docs/design/evidence/WISKEY-REFUSAL-HE/` (mocked backend, invented names) |
| evidence, three sizes: `evidence-tenants-multi-unit-2700` 15, `evidence-tenants-residents-2690` 36, `evidence-resident-multi-unit-2700` 9, `evidence-resident-payments-2690` 12, `evidence-resident-privacy-2690` 12 | **84 passed** |
| `-c playwright.resident.config.ts` (`evidence-resident-2690` 45, `evidence-resident-answers-a-2690` 9) / `-c playwright.resident-inbox.config.ts` (inquiries) | **54 passed** / **12 passed** - MULTI-UNIT's NOT_RUN (the residents' page evidence after its last change), on the train's build |
| `layout-noscroll-1366` (FLAKES, the hardened settle), desktop | **66 passed** |
| `evidence-arx-second-factor` (FLAKES; `SW_LIVE=1 SW_ARX_FIXTURE=1`, `tests/fixtures/arx_fake_ha.py` on a fresh data dir, local only), desktop | **1 passed** (19.7 s), one run |

**After the lead's decisions** (at `537915dc0` and the WhatsApp fix; same rules)

| run | result |
|---|---|
| `evidence-wiskey-refusal-he-2700` with the new fit check, three sizes, at `b454ff89a` (before the fix) | 10 passed, **2 failed (phone: left -206 / -354 px)** - the red run |
| `npx eslint src/home/sw-home.ts src/home/home-styles.ts`, `npm run build` (tsc + vite build) | exit 0, exit 0 (152 s) |
| `evidence-wiskey-refusal-he-2700`, three sizes, `SW_SHOTS=1` | **12 passed** (the `home-door-*` pictures) |
| neighbours of the home toast, three sizes: `evidence-door-result-2630` (42), `evidence-review-fixes-2631` (21), `evidence-fix-mh4-2572` (33) | first run 76 passed, 17 skipped (the specs' own desktop-only cases), **3 failed**: door-result's refused case pinned "no tone" (now `err`, spec updated); **then `evidence-door-result-2630` 42 passed** |
| `npx tsc --noEmit -p tsconfig.tests.json` (after the spec edits) | 0 errors (305 s) |
| `python scripts/design_ratchet.py` | no count above the baseline |
| `test_tenants_wa_2690.py`, 20 runs, each its own pytest process, while two CPU-bound processes ran (started and stopped by the run), through `run_heavy.sh` | **20 of 20 runs passed, 32 of 32 tests in each** (85-148 s a run) |

**Row 4, `AKUVOX-MEDIA-NOMEDIA-2700`** (at `bb6074dd3`, after its merge; same rules)

| run | result |
|---|---|
| `pytest` through `run_heavy.sh`, 12 files in one process: `test_akuvox_media_nomedia_2700`, `test_akuvox_media_2700`, `test_akuvox_media_review_2700`, `test_akuvox_media_contract_2700`, `test_intercom_media`, `test_intercom`, `test_janitor`, `test_secrets_store`, `test_i18n_errors_en_2520`, `test_router_sql_ratchet_2620` (no baseline raised), `test_no_ip_literals`, `test_wiskey_live_validation_2390` | **434 passed** (818 s) |
| `ruff check smplwise/` (from `smplwise_vms/backend`, the repo's `pyproject.toml`) | All checks passed |
| `python ../../scripts/gen_wire_types.py --check` | exit 0 |

The resident evidence ran with `SW_RESIDENT_BUNDLE=frontend/dist-resident` - without it these specs and the budget test prefer the
committed `smplwise_vms/www-resident` (the 2.69 build), not this tree's page. The pictures the MULTI-UNIT and resident specs rewrite on
every run (`docs/evidence/tenants-multi-unit/`, `docs/design/evidence/resident-2690/`, `.../resident-inquiries-2690/`) were put back
to the committed copies; only WISKEY-REFUSAL-HE's pictures are new in the train (the row had none).

## 5. The residents' page budget

`frontend/tests/unit-resident-2690.spec.ts`, js + css of the built page, Node `gzipSync` (the test's own measure), cap
`42 * 1024` = 43,008 bytes - **not raised**.

| build | gzip bytes | headroom |
|---|---|---|
| this train, `npm run build:resident` at `b5fc350f9` (`resident-*.js` 38,537 + `style-*.css` 3,291) | **41,828** | **1,180** |
| committed `smplwise_vms/www-resident` (the 2.69 build at `8487e9207`) | 41,280 | 1,728 |

MULTI-UNIT adds 548 bytes, the same as its own note measured. The expected ~42,472 (41,924 + 548) is not what this PC measures: the
2.69 page builds to 41,280 here, the train to 41,828. The budget test passed on the train's build. Headroom is now about 1.2 KB: the
next change to the residents' page should measure first.

## 6. NOT_RUN

* The release gate and the full gate on the runner before 2.69 was published (forbidden while the 2.69 gate ran; none started then).
  After the 2.69 merge the full gate `tr2700r1` was started (section 8); its result is not in this note.
* Everything only the runner runs: the sharded full backend suite, the full Playwright lanes (preview, dev, a11y), the pixel lane and
  the pixel baselines. No baseline is refreshed: MULTI-UNIT and WISKEY-REFUSAL-HE add no pixel spec, FLAKES changes no UI,
  `b5fc350f9` renders the same values, and no pixel spec shows the home screen's toast (`537915dc0`; searched `tests/pixel-*`).
* The full backend suite on the PC (rule); only the files of section 4.
* `build:addon` (www, www-public, www-resident, the build stamp) - the publish step; so `test_release_check` stays red on the stamp.
  `contracts/API_INVENTORY.md` is not re-made either (MULTI-UNIT adds two card routes; the inventory is re-made with the version bump).
* A real sign-in with the local-identity feature ON (FLAKES' item 3: only its bundled-boot unit spec covers it); the second-factor spec
  ran once, not as a series.
* `AKUVOX-MEDIA-NOMEDIA-2700`: merged at its final head `990d966e7` (row 4). History: on the lead's first message it was merged
  locally at `a62c802be` (`fba4a7530`); on the correction (a review round was still open) its test run was stopped before a result
  and that merge was removed with `git reset --keep b5fc350f9` before any push. Its frontend is unchanged; its full backend
  neighbourhood beyond the files of section 4 and any device or WisKey candidate run are NOT_RUN.

## 7. Questions and the lead's decisions (17.12)

1. The home screen's toast cut on the phone - **decided 1-a: fixed on the train** (`537915dc0`, section 3).
2. `test_tenants_wa_2690` under load - **decided 2-a: test-only fix on the train** (`ac6a1de5a`, section 3).
3. The generated pack index - **decided 3-a: keep the regenerated `en.ts`.**

## 8. Merge of the published 2.69 (17.12)

2.69.0 was published (tag `v2.69.0` on `f6e398a47`, the head of `release/2690-all`). After `git fetch origin` it was merged into the
train with `git merge --no-ff origin/release/2690-all`: **`32e1e1dca`** (parents `8ab5e864e`, `f6e398a47`). It brings the 8 commits
2.69 made after the train was cut from `399bc5b1c`: the gate fixes `2ae1683e0` (the resident file's topical empty-state icons, the
Hebrew path separator) and `76c86ab87` (two WisKey backend tests), the 35 refreshed desktop pixel baselines `f76638545`, the gate
notes `2fb02bfd9`, the version bump with the 2.69.0 CHANGELOG section and API inventory `ffeab463a`, the registry of its rows
`c431a0a11`, the rebuilt www `f9160b3de` and the release notes `f6e398a47`.

* **No conflict.** Only `frontend/src/tenants/tenants-file.ts` was changed on both sides; git merged its separate hunks (section 2).
  The train itself never touched the CHANGELOG, `management/*`, `PROJECT_BOARD.html`, www, www-public, www-resident or the pixel
  baselines, so they are 2.69's exactly: checked with `git diff` against `origin/release/2690-all` (empty), including the 35
  baselines of `f76638545`.
* **The version stays 2.69.0** (`config.yaml`, `smplwise/__init__.py`); the bump to 2.70.0 is a release step.
* `python scripts/project_status.py --write` after the merge: PASS (1007 tasks, 1123 requirements); the regenerated views differ
  only in line endings (put back to LF) and in the "Generated:" time of `management/STATUS.md` (left as committed). Nothing to commit.
* Migrations: `0001`-`0252` contiguous, 252 files, no gap or duplicate; the last is MULTI-UNIT's `0252_tenants_card_units.sql`.

**Checks on this PC after the merge** (at `32e1e1dca`; every heavy command through `run_heavy.sh`, Python from the main checkout's
`.venv`, Node 24.21.0)

| run | result |
|---|---|
| `npx eslint src --pass-on-unpruned-suppressions` | exit 0 (196 s) |
| `npx tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | 0 errors / 0 errors (126 s / 275 s) |
| `node scripts/unused-exports.mjs --enforce` | OK: unreferenced 46, file-local 51 = baseline 46 / 51 |
| `npm run build` (tsc + vite build) / `npm run build:resident` | exit 0 (320 s) / exit 0 (12 s) |
| `unit-resident-2690` (`-c playwright.unit.config.ts`, `SW_RESIDENT_BUNDLE` = this worktree's `frontend/dist-resident`) | **35 passed**; the page is 41,828 bytes gzip (js 38,537 + css 3,291), headroom 1,180 under 43,008 - unchanged by the merge |
| backend batch 1 (section 4's 16 files, `test_migrations` and `test_migration_downgrade_check` among them) + the two test files 2.69 changed (`test_wiskey_door_path`, `test_wiskey_managed_install_2382`) | **936 passed, 1 failed, 1 skipped** (652 s). The failure: `test_release_check::test_repository_is_release_consistent`; `release_check.run_checks` gives 29 checks and **only "shipped UI bundle built from these sources (www/build-stamp.json)" fails** - www is the 2.69 build at `c431a0a11`, the train's frontend changes after it (`build:addon` is the release step). "migrations contiguous" passes |
| backend batch 2 (section 4's 24 files: every `test_tenants_*.py` + `test_sql_boundary_report`) | **728 passed, 0 failed, 1 skipped** (1892 s) |
| `python ../../scripts/gen_wire_types.py --check` | exit 0 |

NOT_RUN after the merge: the full backend suite on the PC (rule), the evidence and pixel specs on the PC (2.69's frontend change is two
empty-state icons and one Hebrew separator; the runner's full gate covers them), `build:addon` (release step).

**Full gate on the runner.** `~/work/r2700g1.sh`, a copy of `r2690g4.sh` with: branch `release/2700-all`, `--full` instead of
`--after`, log `~/smplwise-results/gate2_2700_tr2700r1.log`, last line `==== dd.mm HH:MM:SS UTC tr2700r1 exit=N`, start file
`~/work/r2700g1_start.txt`, `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10` kept. Like the 2.69 scripts it waits (up to 4 h) for a free
runner and the exclusive tests lock. Started with `setsid nohup` after this note was pushed; nothing else was run on the runner beside
it. The nightly run (cron 02:00 runner time) waits for the lock and starts when the gate ends.

## 9. Release prep (17.12)

On the PC, in this worktree, on top of `583dfd457` (the head the full gate `tr2700r1` runs on; the gate runs on its own sha, so these
commits do not touch it). Nothing ran on the runner. Not built, not tagged, not published, no release gate started; `main`, `addon` and
`release/2690-all` untouched. The pattern is 2.69's `ffeab463a` and `c431a0a11`.

* **`20b2a99e5` - version bump, CHANGELOG, API inventory.** `config.yaml`, the Dockerfile label and the backend `__version__` say
  2.70.0. `contracts/API_INVENTORY.md` regenerated by `scripts/api_inventory.py`: **2144 routes** (2142 at 2.69.0): MULTI-UNIT's
  `POST /tenants/cards/{card_id}/units` and `DELETE /tenants/cards/{card_id}/units/{unit_id}`, and the unit cards route's description.
  The 2.70.0 CHANGELOG section (Hebrew and English, no row names, no address or site name; 2.69.0 items not repeated): summary, New 1
  (several units for one resident, the module said to be off by default), Improved 3 (WisKey refusals in words - the catalogue holds 49
  codes and 4 sentences; the Akuvox contract row without a published route: no guessed address, the home-system camera as the
  fallback, unchanged with a WisKey version that publishes no routes; the quicker remote sign-in with a home-system account), Fixed 2
  (the home screen's door message wraps on the phone; four automated tests made reliable, the residents' WhatsApp test among them -
  test suite only), the API change and the install notes (one migration, 0252; off by default; the Akuvox behaviour change; rollback to
  2.69.0 / 2.67.0). **What's new card: 6 items, none cut** (the longest half 880 characters of 900; summaries 577 / 772 of 1600).
* **`cd2b257b0` - the registry.** New REVIEW rows `TENANTS-MULTI-UNIT` (commit `fe2a39572`) and `WISKEY-REFUSAL-HE` (`2d516368a`);
  `AKUVOX-MEDIA-NOMEDIA-2700` BACKLOG -> REVIEW (`990d966e7`); `TENANTS-WA-AUDIT-FLAKE` BACKLOG -> REVIEW (`ac6a1de5a`, test only);
  `FLAKES-2700` stays REVIEW (the train's runs added); new `RELEASE-2700-TRAIN` IN_PROGRESS; new BACKLOG `ACCESS-CENTER-UNAVAILABLE-TYPE`
  (the frontend type `IntercomCameraAccess` lacks `unavailable`) and `WISKEY-SNAPSHOT-ONLY-RTSP` (waiting for WisKey: do still-only
  stations have RTSP). One requirement and one NOT_RUN acceptance test per new row. `scripts/project_status.py --write`: PASS, 1012
  tasks, 1128 requirements; the regenerated views put back to LF.

* **WisKey's answers of 17.12 (relayed by the lead).** The `provider` value is always exactly `akuvox` and the model comes in `model`,
  so AKUVOX-MEDIA-NOMEDIA-2700's exact comparison matches the contract, and its behaviour with no route or a refused route matches it
  too. R29S stays still-only (RTSP is enabled only in the R20K profile of the current WisKey version), with the home-system camera as
  the fallback, until WisKey adds and verifies RTSP for it; 2.70 already behaves so. Recorded in `docs/changes/AKUVOX-MEDIA-NOMEDIA-2700.md`
  section 6a and in the registry (`WISKEY-SNAPSHOT-ONLY-RTSP` stays BACKLOG with WisKey's answer; `AKUVOX-MEDIA-NOMEDIA-2700` evidence).
  No code, CHANGELOG or test change: the card already says a still-only station has no route.

**Checks on this PC** (at `cd2b257b0`; through `run_heavy.sh`, Python from the main checkout's `.venv`)

| run | result |
|---|---|
| `pytest tests/test_release_check.py tests/test_version.py tests/test_whats_new_2640.py tests/test_release_notes_marker.py tests/test_build_guards_2438.py` (from `smplwise_vms/backend`) | **80 passed, 1 failed** (81 tests). The failure: `test_release_check::test_repository_is_release_consistent` - the shipped UI only (below) |
| `python scripts/release_check.py` | **NOT ready, 3 of 29 red, as expected:** `www/arx-sw.js` carries `arx-shell-2.69.0` and `www/build-stamp.json` says 2.69.0 (both closed by `build:addon`), and the tag `v2.70.0` (made at the publish). Everything else ok: one version everywhere (2.70.0 in config.yaml, Dockerfile, `__init__.py`, CHANGELOG head, API inventory), migrations contiguous to 0252 and downgrade-safe since v2.69.0 (1 added, backward-compatible), design-debt ratchet at the baseline, no source map, the WisKey bundle slot empty. TR-03 (green nightly or full gate) NOT_CHECKED here (a warning; it is checked on the runner) |
| `python scripts/api_inventory.py` | 2144 routes, written |
| the What's new card on the bundled CHANGELOG (`whats_new.notes("2.70.0")`, by hand) | 6 items (1 new, 3 improved, 2 fixed), `more` 0, nothing cut |

**Outside the repository** (gitignored `private/`): the owner's release notes `private/planning/RELEASE_NOTES_2.70.0_HE_EN.md` (the
2.69 layout; what was not checked on a real site; blanks for the gate results and the tag), and
`private/handoff-package/scripts-2026-12-15/publish_2700.sh` (a copy of `publish_2690.sh` with 2.70.0, `wt-train-2700` and
`release/2700-all`; `bash -n` clean; **not run**).

NOT_RUN in this step: `build:addon` (by the task: after the full gate's fixes), the release gate, any runner run, the frontend checks
(no frontend file changed in this step), the full backend suite on the PC (rule).

## 10. Fixes after the full gate tr2700r1 (17.12)

`tr2700r1` (`--full` at `583dfd457`, 186 min): **FAIL** - 3 hard failures, 15 test failures, 28 flaky. Fixed on branch
`fix/2700-gate` (worktree `C:\cloude\wt-fix-2700`, cut from `origin/release/2700-all` at `27002cb01`, rebased on `4febc48d1`), then
rebased on and pushed to `release/2700-all` without force.

| failure (views) | cause | change |
|---|---|---|
| [lint] `evidence-wiskey-refusal-he-2700.spec.ts:66` | the toast measured right after the click | `settle(page)` before the measure (`test(merge)` commit) |
| `evidence-wiskey-capture.spec.ts:297` (desktop, fixture WisKey) | **product defect**: an UNKNOWN outcome whose sentence names WisKey's code read as WISKEY-REFUSAL-HE's "WisKey refused ... The action was not done" - a false "nothing happened" | `wiskeyRefusalOf` keeps an unknown outcome's own sentence without the code (or the new `ui_unknown` sentence, he/en); regression test `unit-wiskey-refusal-he-2700` (7th test, red first) (`fix(merge)` commit) |
| `unit-akuvox-unlock-2621.spec.ts:104` (3 views) | stale spec: the stub `msg intercom_release_preflight_failed` names WisKey's code, so it reads as the catalogue's Hebrew words, as designed | the spec expects `describeError`'s reading and no code in the line |
| `pixel-wiskey-r8-2520.spec.ts:50` classic / domus refused (desktop, phone) | WISKEY-REFUSAL-HE's intended change: the line "the code WisKey returned: Unauthorized" became the closed "Technical details" fold. Diff 840 / 478 px (desktop), 755 / 513 px (phone): that line only, same height, nothing cut or overlapping | the 4 baselines refreshed on the runner (`--update-snapshots=changed`, refused only) |
| `evidence-resident-multi-unit-2700.spec.ts:100` / `:131` (3 views) | not a product defect: the spec reads the committed `www-resident` (the gate builds no `dist-resident`), last built for 2.69 | `npm run build:addon` (below) |
| [release_check], [baseline] release_check, `test_release_check` | www was the 2.69 build | `npm run build:addon` |

**Flaky (28), not fixed:** 26 x `tests/test_door_automation_295.py` (one shard, every one an ERROR in setup:
`sqlite3.OperationalError: unable to open database file` at the template database copy `src.backup(dst)`; the retry alone: 26 passed),
1 x `evidence-mfa-screens-2510.spec.ts:48` (desktop), 1 x `layout-alarm-pill-2641.spec.ts:231` (tablet). All passed alone.

**`build:addon`** (PC, `run_heavy.sh`, Node 24.21.0) at `c4c38e41a`: exit 0; stamp version **2.70.0**, 2452 inputs, digest
`713e68233b42...`; `arx-sw.js` `arx-shell-2.70.0`; no `.map` file and no `sourceMappingURL` in www / www-public / www-resident (443 maps
moved to the ignored `frontend/.sourcemaps/2.70.0`). www and www-resident changed, www-public did not. The runner's own build of
`www-resident` gives the same file (`resident-C8wpCW7I.js`, same md5).

**Checks on this PC** (fix tree; `run_heavy.sh`)

| run | result |
|---|---|
| `npm run lint` (eslint src) | exit 0 |
| `tsc --noEmit -p tsconfig.json` / `npm run typecheck` (tests + scripts) | exit 0 / exit 0 |
| `node scripts/unused-exports.mjs --enforce` | OK: 46 / 51 = baseline |
| `lint_spec_waits.py --new-since origin/release/2690-all` | 0 findings in 6 files |
| unit specs (`-c playwright.unit.config.ts`): `unit-wiskey-refusal-he-2700`, `unit-akuvox-unlock-2621`, `unit-door-result-2630` | 22 passed (the new test red before the fix: 1 failed, 6 passed) |
| 11 neighbouring WisKey / error unit specs + the i18n / Hebrew unit specs | 234 passed, 8 skipped |
| `python scripts/release_check.py` | **ready for the owner's approval**; only the tag `v2.70.0` missing; TR-03 NOT_CHECKED (PC) |
| `pytest tests/test_release_check.py tests/test_version.py tests/test_build_guards_2438.py` (backend) | **16 passed**, exit 0 (`test_repository_is_release_consistent` among them) |

**On the runner** (worktree `~/work/fix2700`, `~/work/slotb.sh`, job `~/work/fix2700_job.sh`; final run at `9b6df59fa`)

| run | result |
|---|---|
| `evidence-resident-multi-unit-2700`, `unit-akuvox-unlock-2621`, `evidence-wiskey-refusal-he-2700` - desktop, tablet, phone, on the committed www-resident | **36 passed** |
| `evidence-wiskey-capture.spec.ts` (fixture WisKey, `scripts/fixture_job.py`, desktop) | **6 passed** (`:297` among them) |
| `pixel-wiskey-r8-2520.spec.ts` before the refresh / after it, without `-u`, 3 views | 4 failed (the refused blocks, the gate's diff) / **16 passed, 8 skipped** (no tablet baseline) |

NOT_RUN: the full backend suite and the evidence / pixel specs beyond the failed ones on the PC (rule; the targeted gate covers them),
`npm run build` on its own (`build:addon` ran the same tsc and vite build). Next: the targeted gate `tr2700r2`
(`~/work/r2700g2.sh`, a copy of `r2690g4.sh`: `release/2700-all`, `--after /home/sw/smplwise-results/gate_release-2700-all_583dfd457.json`,
log `~/smplwise-results/gate2_2700_tr2700r2.log`, last line `==== dd.mm HH:MM:SS UTC tr2700r2 exit=N`, start file
`~/work/r2700g2_start.txt`), started with `setsid nohup` after this push.

## 11. The release gate tr2700r2 and the publish (17-18.12)

`tr2700r2` is `~/gate2/release_gate2.sh release/2700-all --after ~/smplwise-results/gate_release-2700-all_583dfd457.json`
(`~/work/r2700g2.sh`), 3 backend shards, 10 Playwright slots, the gate tooling installed from `219f0d797`. The engine ran the
**full tier** instead of the targeted selection (TR-09): the `tr2700r1` report stopped before its end (at the release-check floor),
so no earlier run anchors a targeted re-run. The full tier is also the green full gate at the release head that TR-03 asks for.

| Run | Commit | Started / ended (UTC) | Result |
|---|---|---|---|
| tr2700r1 | `583dfd457` (`--full`; before the release rebuild) | 15:22:55 / 18:29:47 (186 min 52 s) | FAIL: 3 hard failures (the spec-wait lint on `evidence-wiskey-refusal-he-2700.spec.ts:66`; `release_check` on the shipped UI's build stamp, `www` still the 2.69 build; the release-check floor from it), 15 test failures, 28 flaky (26 of them `test_door_automation_295` in one shard). All fixed in section 10 |
| tr2700r2 | `219f0d797` (the release head) | 19:56:51 / 23:03:38 (186 min 47 s) | **PASS**: 0 hard failures, 0 test failures, 6 flaky (preview, each failed once and passed alone), 0 quarantined, 0 recovered shards. Backend 51,572 passed (34 skipped); preview 31,946 (10,984 skipped, environment-gated); dev 1,193; fixture 324; pixel 542 (89 skipped); visual 72 (0 changed); requirements, tsc, build, static checks (3: bundle budget, unused exports, eslint), backend lint (ruff F, 0 findings), `release_check` (ready for the owner's approval: only the tag `v2.70.0` missing; TR-03 warned that no green tier-L report existed yet at an ancestor - this run is that report) and the add-on build as the Supervisor builds it (both base images) passed |

The 6 flaky of `tr2700r2`: `layout-dd-click.spec.ts:66` (tablet), `evidence-tickets-calendar.spec.ts:47` (phone),
`evidence-shift-handover-2640.spec.ts:295` (phone), `evidence-wiskey-people-native.spec.ts:544` (phone) and `:100` (desktop),
`evidence-tenants-structure-2690.spec.ts:276` (desktop). None of `tr2700r1`'s flaky came back, the 26 `test_door_automation_295`
errors among them. Report: `~/smplwise-results/gate_release-2700-all_219f0d797.gate2.md` and the `.json` beside it.

Published from the release commit (docs and registry only after `219f0d797`): tag `v2.70.0`, `main` and `addon` in one atomic
push (`publish_2700.sh`, the 2.69 script with the version, the worktree and the gated commit changed; after the push it starts the
runner's auto-clean, RUNNER-AUTO-CLEAN). INBOX line `arx-2.70.0-released`; release notes in the private planning folder. The rows
`TENANTS-MULTI-UNIT`, `FLAKES-2700`, `WISKEY-REFUSAL-HE`, `AKUVOX-MEDIA-NOMEDIA-2700` and `TENANTS-WA-AUDIT-FLAKE` stay REVIEW in
the registry (section 9). The fix branch `fix/2700-gate` (section 10, contained in `release/2700-all`) is deleted on origin after the
publish, on the lead's decision 3-a. No install, no restart.
