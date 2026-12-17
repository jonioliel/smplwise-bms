# RELEASE-2700-TRAIN - one person several units, the 2.67 gate's flakes, WisKey refusals in Hebrew, station video without a route

Prepared on 2026-12-17. Branch `release/2700-all` (local `train/2700-all`, worktree `C:\cloude\wt-train-2700`; `frontend\node_modules`
is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `origin/release/2690-all` at `399bc5b1c` (the 2.69
train head, under its full gate while this branch was made). Four rows merged with `--no-ff`, no rebase, no force. Everything ran on the
PC through `run_heavy.sh`; the test server (runner) was not used at all (the 2.69 full gate runs there). No install, no site or device
contact. Not tagged, not published, no release gate started: this is not a release.

## State and next step

**State: the four rows are merged, three fixes are on the train (the design-debt ratchet; then, on the lead's decisions 1-a and 2-a,
the phone's refusal toast and the WhatsApp test's race), the PC checks of section 4 ran.** The residents' page is inside its 42 KB
budget (section 5).

Next step:
1. When 2.69 is published, merge the published `release/2690-all` head (and its gate fixes) into this branch (`--no-ff`), then
   re-run the checks of section 4 that its changes touch.
2. The release agent runs `build:addon` (www, www-public, www-resident and the stamp) after the version bump; until then
   `test_release_check` stays red on the shipped-UI stamp only (section 4).
3. Full gate on the runner when it is free (section 6 lists what only the runner runs).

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

* The release gate and the full gate on the runner (forbidden while the 2.69 gate runs; none started).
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
