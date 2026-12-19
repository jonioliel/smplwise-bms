# RELEASE-2710-TRAIN - the residents' page in the gate, closed test connections, the entry center's `unavailable`, privacy requests on a resident's behalf

Prepared on 2026-12-18. Branch `release/2710-all` (local `train/2710-all`, worktree `C:\cloude\wt-train-2710`; `frontend\node_modules`
is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `origin/release/2700-all` at `572da9e2e` (the head
the tag `v2.70.0` points to). Three branches merged with `--no-ff`, no rebase, no force. Everything ran on the PC through
`run_heavy.sh`; the test server (runner) was not used at all (a WisKey acceptance run holds it). No install, no site or device
contact. Not tagged, not published, no gate started, version unchanged (2.70.0; section 8 prepares 2.71.0): this is not a release.

## State and next step

**State: the three branches are merged without a conflict, two fixes are on the train (the spec lint of the new privacy evidence
spec and the rollback note of migration 0253, section 3), and the PC checks of section 4 ran.** The residents' page is inside its
42 KB budget with 513 bytes left (section 5). **The full gate runs on the runner at `6e65fd33c` (the lead's report). The release is
prepared on top of it (section 8): version 2.71.0, the 2.71.0 CHANGELOG section, the API inventory and the registry, as local
commits; `build:addon` is not run yet** (it follows the full gate's fixes).

Next step (the lead):
1. If not done before the gate: **re-install the gate engine on the runner from this train's commit**, while the runner is idle
   (GATE-BUILD-RESIDENT changes `scripts/gate/release_gate.py`, a strict engine file: `release_gate2.sh` refuses a gate whose engine
   differs from the branch under test). The commands are in `docs/changes/GATE-BUILD-RESIDENT.md` section 4 (`engine_sync.py install`
   dry run, then `--apply --suffix .bak_DDMM`, then `--files gate_summary.py --apply`).
2. Read the full gate's result. If red: fix on the train and run a targeted `--after` gate on that report.
3. After the fixes: `npm run build:addon` through `run_heavy.sh` (www, www-public, www-resident and the stamp) in one release commit;
   until then `test_release_check` and `release_check` stay red on the shipped UI only (its shell cache and its build stamp, section
   8). Then the release gate on the release head, the owner's release notes and the publish.

## 1. Contents

| order | branch | head merged (checked after a fetch) | base of the branch | merge | rows and what | migration |
|---|---|---|---|---|---|---|
| 1 | `pilot/GATE-HARDEN-2710` | `6364dee42` | `release/2700-all` at `219f0d797` (the 2.70 release head) | `6c04405e1` | `GATE-BUILD-RESIDENT`: the release gate builds the residents' page (`npm run build:resident`, new phase and category `build_resident`) and gives every Playwright run `SW_RESIDENT_BUNDLE`, so the residents' specs stop reading the committed `www-resident` (the false red of 2.70 run 1). `DOOR-AUTOMATION-SHARD-DB-FLAKE`: test apps' pooled database connections are closed after every test (`tests/support/db_pools.py`, a `pytest_runtest_teardown` hook in `tests/conftest.py`), so a long backend shard no longer reaches the open-file limit (the 26 setup errors of 2.70 run 1). Gate tooling and tests only | - |
| 2 | `pilot/ACCESS-CENTER-UNAVAILABLE-2710` | `67002287a` | `release/2700-all` at `27002cb01` | `6bbd39bea` | `ACCESS-CENTER-UNAVAILABLE-TYPE`: the hand-written type `IntercomCameraAccess` lists `unavailable` (sent by the server since 2.70), and the entry center's text map is keyed by the type alone. Texts unchanged | - |
| 3 | `pilot/TENANTS-PRIVACY-ON-BEHALF-2710` | `64347915a` (round 3, after the re-review) | `release/2700-all` at `27002cb01` | `cf58a0034` | `TENANTS-PRIVACY-ON-BEHALF`: a privacy request (copy or erasure) recorded by the management on a resident's behalf - the operator's dialog with the attested channel, the recorder's name in the management's list, the residents' page mark and "I did not ask" (two steps), the erasure wait (setting, default 7 days), the notice to the resident (page, WhatsApp) and the limits on repeated records and notices | **0253** `tenants_privacy_behalf` (four columns on `tenant_privacy_requests` and a backfill of open erasures recorded on behalf before it) |

## 2. Conflicts and their resolution

None. No file is changed by two of the three branches, and none of them touches a file that `release/2700-all` changed after the
branch's base (`219f0d797` for row 1, `27002cb01` for rows 2 and 3 - the commits in between are the 2.70 gate fixes, the shipped UI
build, the pixel baselines and the release notes). Checked with `git diff --name-only` per pair before the merges; each merge was
automatic.

After the merges:
* **Migrations: `0001`-`0253`, 253 files, no gap and no duplicate number**; the privacy row's `0253_tenants_privacy_behalf.sql`
  follows `0252_tenants_card_units.sql` (TENANTS-MULTI-UNIT, 2.70) directly, so it keeps its number (no other row adds one).
  `release_check` "migrations contiguous: 253 files, last 0253" ok; `test_migrations` 7 passed; `test_migration_downgrade_check` 29
  passed; the downgrade check itself needed the rollback note of section 3.
* Generated wire types: `python scripts/gen_wire_types.py --check` exit 0 (nothing to regenerate).
* `python scripts/api_inventory.py`: 2144 routes, the file unchanged (the privacy row re-made it on its own branch; the record route's
  model name).
* The privacy row's English packs are edits of existing pack files; no new pack, so the generated index `i18n/lang/en.ts` is untouched
  (`unit-i18n-lang-packs-2443` 10 passed).
* The gate test `test_every_residents_spec_reads_the_variable_first` (row 1) and the privacy row's new spec: the spec's bundle list
  starts with `SW_RESIDENT_BUNDLE`, as the gate needs.

## 3. Fixes on the train

* `7e20bd1da` - **the gate's spec lint on the privacy row's new evidence spec** (test only). The release gate lints every spec file
  added since its base (`release_gate.py` `spec_lint_phase`, `lint_spec_waits.py`); a finding is a hard FAIL of category `lint` (as in
  2.70 run 1). `lint_spec_waits.py --new-since origin/release/2700-all` on the train: **exit 1, 2 findings**, both in
  `evidence-tenants-privacy-behalf.spec.ts` - the "no sideways scroll" read (`scrollWidth - innerWidth`) 8 lines after a click (the
  settings tab; the home notice) with no animation wait. `await settle(page)` before each of the two reads: **exit 0, 0 findings in 3
  files** (also `--new-since v2.70.0`). The spec then ran on three sizes: 24 passed (section 4).
* `a508b94ad` - **migration 0253's rollback note** (comments only). `release_check`'s "migrations downgrade-safe since the previous
  release" FAILED: 0253 is not backward-compatible (its round 3 backfill rewrites rows of `tenant_privacy_requests`, a table older code
  reads) and the text after its "rollback:" was `-- leave them).`, under the 20 characters `migration_downgrade_check.py` asks for.
  The header now has a `-- Rollback:` line: leave the four columns (2.70 never reads them and inserts by column name - checked:
  `gate_privacy_data.py` at `v2.70.0` inserts by name, no `SELECT *`); 2.70 neither enforces the wait nor offers "I did not ask", so an
  open erasure recorded on a resident's behalf could then be carried out by another manager at once. "Additive only" is dropped from
  the header (the backfill is not). No statement changed; `schema_migrations` records the number only.
  `migration_downgrade_check.py --from v2.70.0`: **FAIL before, PASS after** (also `--from v2.69.0`, the range `release_check` reads
  while the version is still 2.70.0).

Both are release-gate failures that the rows' own checks could not see (neither ran the spec lint against a train base nor
`release_check`); neither changes product behaviour. The rows' owners may want to word the rollback note themselves (section 7).

## 4. Checks on this PC (real runs)

All heavy commands through `C:/cloude/smplwisebms/private/handoff-package/scripts-2026-12-15/run_heavy.sh` (two heavy jobs PC-wide),
Python `C:\cloude\smplwisebms\.venv\Scripts\python.exe` from `smplwise_vms/backend`, Node 24.21.0, Playwright `--workers=2`. Tree:
after the three merges (`cf58a0034`), unless noted; the two fixes touch one spec and one migration comment.

**Frontend** (`frontend/`)

| run | result |
|---|---|
| `npx eslint src --pass-on-unpruned-suppressions` | exit 0 (604 s) |
| `npx tsc --noEmit -p tsconfig.json` / `npm run typecheck` (tests + scripts, with the spec fix) | exit 0 (257 s) / exit 0 (175 s) |
| `node scripts/unused-exports.mjs --enforce` | OK: unreferenced 46, file-local 51 = baseline 46 / 51 |
| `npm run build` (tsc + vite build) / `npm run build:resident` | exit 0 (113 s) / exit 0 (31 s) |
| `node scripts/bundle-budget.mjs --dir dist --enforce` (the gate's static check) | OK: entry gzip 680,805 of 699,000 (18,195 left), raw 2,323,739 of 2,396,000 |
| `python scripts/design_ratchet.py` | no count above the baseline (px-literal 25506, color-literal 1984, the rest unchanged) |
| `python scripts/gate/lint_spec_waits.py --new-since origin/release/2700-all` | 2 findings (exit 1) before `7e20bd1da`, 0 findings in 3 files (exit 0) after |
| unit specs, `-c playwright.unit.config.ts`, 30 files, `SW_RESIDENT_BUNDLE` = this worktree's `frontend/dist-resident` | **409 passed, 0 failed, 0 skipped**: the rows' `unit-tenants-privacy-behalf` 7, `unit-resident-2690` 35 (the budget test on this train's build); every tenants / residents unit spec (`unit-tenants-*` 13 files: core 11, structure 11, residents 12, file 4, inbox 11, payments 12, messages 7, link 16, board 6, multi-unit 6; `unit-resident-answers-a-2690` 7, `unit-resident-payments-2690` 5); the unit specs that import the changed intercom / entry center files (`unit-wiskey-stations` 44, `unit-access-events-logic` 37, `unit-people-writes-logic` 15, `unit-round4-leftovers-2390` 15, `unit-sockets-2439` 14, `unit-wiskey-access-diag` 14, `unit-incoming-calls` 13, `unit-intercom-ops` 13, `unit-physical-confirm-2540` 13, `unit-tts-default-2400` 13, `unit-fix-fe3-2571` 10, `unit-time-correct-2540` 9); the language packs (`unit-i18n-api-2442` 28, `unit-i18n-lang-packs-2443` 10, `unit-i18n-en-ratchet-2490` 6, `unit-i18n-arru-completeness-2550` 5) |
| `playwright.config.ts` (preview of `dist` on its own port, `SW_RESIDENT_BUNDLE` as above), desktop / tablet 1024x768 / phone: `unit-access-center-unavailable-2710` (row 2's page spec) + `evidence-tenants-privacy-behalf` (row 3, with the spec fix) | **27 passed** (3 + 24). The screenshots the privacy spec rewrites on every run were put back to the committed copies |

**Backend** (`smplwise_vms/backend`)

| run | result |
|---|---|
| A: `test_tenants_privacy_on_behalf_2710`, `test_tenants_privacy_2690`, `test_migrations`, `test_wire_drift_2550`, `test_wire_consumption_2450` (the row's "133" group; with the row's last test it is 134) | **134 passed** (707 s): the row's file **44 of 44**, privacy 2690 55, migrations 7, wire drift 15, wire consumption 13. The row's "72" group (its file + the two wire checks: 44 + 15 + 13) is inside this run |
| B: `test_routers_table_2440`, `test_tenants_file_2690`, `test_tenants_core_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_gate_2690`, `test_tenants_wa_2690` (the row's "234" group) | **234 passed** (558 s) |
| C: GATE-HARDEN's run: `test_gate_build_resident`, `test_db_pools_closed`, 11 gate files (`test_gate_addon_build`, `test_gate_engine_2580`, `test_gate_hygiene`, `test_gate_speed`, `test_gate_trust_2570`, `test_gate_trust_2571`, `test_gate_always_run`, `test_gate_tablet_allowlist`, `test_gate_visual_block_t074`, `test_gate2_select`, `test_release_check`) and 7 database / app files (`test_db_conn_pool`, `test_db_template`, `test_db_gate`, `test_db_locking`, `test_calendar_attendees_2343`, `test_mfa_stepup_gates_2490`, `test_rbac_camera_scope`) | **543 passed, 4 failed, 18 skipped** (1231 s). Row 1's files: `test_gate_build_resident` 10 passed, 2 skipped (POSIX); `test_db_pools_closed` 4 passed, 1 skipped (Linux). The 4 failures: **3 known Windows-only** in `test_gate_trust_2570` (below) and `test_release_check::test_repository_is_release_consistent` - `release_check.run_checks` is red on the shipped UI's build stamp only (the last row of this table). The branch's own run of the same 18 older files: 530 passed, 15 skipped, 3 failed; the difference is exactly row 1's two files and the stamp |
| D: `test_door_automation_295` (with the conftest hook of row 1), `test_migration_downgrade_check`, `test_router_sql_ratchet_2620`, `test_i18n_errors_en_2520` (the privacy row's new error codes), `test_no_ip_literals`, `test_audited_refusals_sa2_04`, `test_tenants_answers_a_2690` (the module's settings), `test_tenants_multi_unit_2700`, `test_backup` (the restore path the privacy row extends) | **220 passed, 0 failed** (885 s): `test_door_automation_295` **93 of 93** (the file of the 26 setup errors of 2.70 run 1, in one process with the hook), `test_migration_downgrade_check` 29 (after `a508b94ad`), `test_router_sql_ratchet_2620` 4 (baseline unchanged), `test_i18n_errors_en_2520` 9, `test_no_ip_literals` 2, `test_audited_refusals_sa2_04` 13, `test_tenants_answers_a_2690` 39, `test_tenants_multi_unit_2700` 23, `test_backup` 8 |
| gate self-tests (`scripts/gate/`): `selftest_engine_sync`, `selftest_gate_fast`, `selftest_gate_trust`, `selftest_gate_speed_2550`, `selftest_gate_mem_2630`, `selftest_entry_check`, `selftest_gate_plan_mem_2600` | 7 of 7 passed |
| `ruff check smplwise/` and the changed tests and gate scripts (`py -3.12 -m ruff`, 0.17.5, the backend's `pyproject.toml`) | All checks passed |
| `python scripts/gen_wire_types.py --check` / `python scripts/api_inventory.py` | exit 0 / 2144 routes, unchanged |
| `python scripts/migration_downgrade_check.py --from v2.70.0` | FAIL before `a508b94ad` (0253 without a rollback note), PASS after |
| `python scripts/release_check.py` | before `a508b94ad`: NOT ready, **2 red**: "migrations downgrade-safe" (0253, fixed) and "shipped UI bundle built from these sources" (expected). After it: **NOT ready, 27 ok, 1 red, 1 warning, as expected**: the shipped UI's build stamp (`www` is the 2.70 build at `c4c38e41a`; the train changes frontend sources - closed by `build:addon`, a release step) and TR-03 NOT_CHECKED (no gate results on the PC). "migrations contiguous: 253 files, last 0253" and "downgrade-safe ... 1 not (0253 [note])" ok |

Known on Windows, not a break: 3 tests of `test_gate_trust_2570` (the file is unchanged by the train) -
`test_a_missing_or_unimportable_product_requirement_fails_the_gate` and `test_a_version_other_than_the_constraints_pin_is_a_hard_failure`
(`AttributeError: module 'os' has no attribute 'killpg'`), and `test_a_test_skipped_for_a_missing_product_requirement_is_a_fail` (the
engine's `SKIP_IMPORT_RE` reads `tests/...`, Windows pytest prints `tests\...`; `requirement_skips` is unchanged by the train). They
fail the same way at the 2.70 engine (GATE-HARDEN's note, section 3) and passed in the 2.70 release gate's backend suite on the
runner (`tr2700r2`, 0 test failures).

## 5. The residents' page budget

`frontend/tests/unit-resident-2690.spec.ts`, js + css of the built page, Node `gzipSync` (the test's own measure), cap
`42 * 1024` = 43,008 bytes - **not raised**.

| build | gzip bytes | headroom |
|---|---|---|
| the privacy branch alone (its note, round 3) | 42,495 | 513 |
| **this train**, `npm run build:resident` at `cf58a0034` (`resident-*.js` 39,204 + `style-*.css` 3,291) | **42,495** | **513** |
| committed `smplwise_vms/www-resident` (the 2.70 build) | 41,828 | 1,180 |

The merge adds nothing to the page (rows 1 and 2 do not touch it); the privacy row adds 667 bytes over 2.70. `unit-resident-2690`
passed on this build (35 passed). **513 bytes are left: the next change to the residents' page must measure first and will likely
need a saving or a decision on the cap.**

## 6. NOT_RUN

* Everything on the runner (the WisKey acceptance run holds it): the full backend suite, the full Playwright lanes (preview, dev, a11y,
  fixture), the pixel lane and baselines, the add-on build as the Supervisor builds it, the release gate. No baseline is refreshed
  (none of the three rows adds a pixel spec).
* The full backend suite on the PC (rule); only the files of section 4.
* The POSIX-only tests of row 1 on the PC (skipped here): `test_gate_build_resident`'s two fake-npm process cases and
  `test_db_pools_closed`'s open-file-limit reproduction; the gate self-tests that need process groups (`selftest_gate.py`,
  `selftest_gate_engine_2580.py`, `selftest_gate_oom_2590.py`, `selftest_fe_static.py`).
* Evidence specs other than the two of section 4 (`evidence-tenants-privacy-2690`, `evidence-resident-privacy-2690`,
  `evidence-tenants-settings-answers-a-2690`, the entry center's `evidence-wiskey-*` and `evidence-akuvox-media-2700`); the rows ran
  them on their own branches and the train changes none of their files.
* `build:addon` (www, www-public, www-resident, the build stamp), the version bump, the CHANGELOG, `contracts/API_INVENTORY.md`
  re-made for 2.71.0, `management/*.json` and `scripts/project_status.py --write`: release steps of the lead.
* The engine install on the runner (section "Next step").

## 7. Open questions (the recommendation first)

1. Migration 0253's rollback note was written on the train from the migration's own comments and the 2.70 code. **Recommended: keep
   it** (it is comments only and states what the code does). Other: the privacy row's owner rewords it in a follow-up commit (comments
   only, before 2.71 ships).
2. The residents' page has 513 bytes left. **Recommended: a small row before the next residents' page feature** that measures the page
   and finds a saving. Other: raise the cap with the owner's approval.

Answered on 2026-12-18 by the lead: **1-a** (the rollback note stays as it is; the 2.71.0 CHANGELOG's rollback line says the same) and
**2-a** (the BACKLOG row `RESIDENT-BUNDLE-HEADROOM`; the cap is not raised).

## 8. Release prep (18.12)

On the PC, in this worktree, on top of `6e65fd33c` (the head the full gate runs on; the gate runs on its own sha, so these commits do
not touch it). Local commits, not pushed. Nothing ran on the runner. Not built, not tagged, not published, no gate started; `main`,
`addon` and `release/2700-all` untouched. The pattern is 2.70's `20b2a99e5`, `cd2b257b0` and `27002cb01`.

* **`7b2cd1a4c` - version bump, CHANGELOG, API inventory.** `config.yaml`, the Dockerfile label and the backend `__version__` say
  2.71.0. `contracts/API_INVENTORY.md` regenerated by `scripts/api_inventory.py`: **2144 routes, as at 2.70.0** - no route added or
  removed; against the train head only the version line changed, against `v2.70.0` also the record route's description (re-made on the
  privacy row's branch); the gate's `POST /api/privacy/not-requested` is not under `/api/v1`. The 2.71.0 CHANGELOG section (Hebrew and
  English, no row names, no address or site name; 2.70.0 items not repeated): summary, New 3 (the request on a resident's behalf, the
  notice and "I did not ask for this", the erasure wait and the limits - the module said to be off by default), Fixed 2 (the gate builds
  the residents' page and test connections are closed - the test suite only; the entry center's type - no visible change), the API
  change and the install notes (migration 0253 with its backfill; off by default; the rollback to 2.70.0 with the behaviour of 0253's
  rollback note). **What's new card: 5 items (3 new, 2 fixed), none cut** (the longest half 876 characters of 900; summaries 493 / 668
  of 1600).
* **`d3142d916` - the registry.** `TENANTS-PRIVACY-ON-BEHALF` BACKLOG -> REVIEW (`64347915a`; its title and acceptance follow what was
  built, requirement and test in step); `ACCESS-CENTER-UNAVAILABLE-TYPE` BACKLOG -> REVIEW (`67002287a`); new REVIEW rows
  `GATE-BUILD-RESIDENT` and `DOOR-AUTOMATION-SHARD-DB-FLAKE` (`6364dee42`, the GATE-HARDEN-2710 head); new `RELEASE-2710-TRAIN`
  IN_PROGRESS; new BACKLOG `TENANTS-PRIVACY-FORMER-TENANT` (a copy request for a former resident, the privacy row's open question 1),
  `TEST-APP-TIMER-LEAK` (a finished test's automation timer, backend shard 2 of the 2.70 gate run 1) and `RESIDENT-BUNDLE-HEADROOM`
  (answer 2-a). One requirement and one NOT_RUN acceptance test per new row, the rows' test files named in the catalog.
  `scripts/project_status.py --write`: PASS, 1018 tasks, 1134 requirements; the regenerated views put back to LF.

**Checks on this PC** (through `run_heavy.sh`, Python from the main checkout's `.venv`)

| run | result |
|---|---|
| `pytest tests/test_release_check.py tests/test_version.py tests/test_whats_new_2640.py tests/test_release_notes_marker.py tests/test_build_guards_2438.py` (from `smplwise_vms/backend`, at `7b2cd1a4c`) | **80 passed, 1 failed** (81 tests). The failure: `test_release_check::test_repository_is_release_consistent` - the shipped UI only (below) |
| `python scripts/release_check.py` (after `7b2cd1a4c`, with the registry edits of `d3142d916` in the tree; it reads nothing under `management/`) | **NOT ready, 3 of 29 red, as expected:** `www/arx-sw.js` carries `arx-shell-2.70.0` and `www/build-stamp.json` says 2.70.0 (both closed by `build:addon`), and the tag `v2.71.0` (made at the publish). TR-03 (green nightly or full gate) NOT_CHECKED here (a warning; it is checked on the runner). The other 25 ok: one version everywhere (2.71.0 in config.yaml, Dockerfile, `__init__.py`, CHANGELOG head, API inventory), migrations contiguous to 0253 and downgrade-safe since v2.70.0 (1 added, not backward-compatible, with its note), the design-debt ratchet at the baseline, no source map, the WisKey bundle slot empty |
| `python scripts/api_inventory.py` | 2144 routes, written (the version line only) |
| the What's new card on the bundled CHANGELOG (`whats_new.notes("2.71.0")`, by hand; 2.70.0 read the same way for comparison: 6 items, none cut) | 5 items (3 new, 2 fixed), `more` 0, nothing cut |
| `python scripts/project_status.py` / `--write` | PASS, 1018 tasks, 1134 requirements |
| `pytest tests/test_board_decisions_2407.py tests/test_board_rule_2404.py` (the registry rules; one reads the real registry) | **39 passed** |

NOT_RUN in this step:
* `build:addon` (www, www-public, www-resident, the build stamp): by the task, after the full gate's fixes; until then
  `test_release_check` and `release_check` stay red on the shipped UI.
* The full gate's result: it still runs on the runner at `6e65fd33c`; nothing was read from the runner. Any `release_gate2.sh --after`
  run on its report, and the release gate on the release head.
* The engine install on the runner (next step 1) is not recorded here.
* Any runner run; the frontend checks (no frontend file changed in this step); the full backend suite on the PC (rule).
* The owner's release notes and a publish script under `private/` (not part of this step).

## 9. The gate, the fixes and the release (18.12)

* **Full gate tr2710r1** (`release_gate2.sh release/2710-all --full` at `6e65fd33c`, 3 backend shards, 10 Playwright slots, engine
  installed from `6e65fd33c` with `engine_sync.py --apply`): **FAIL in 187 min, only through the shipped UI.** Hard failures:
  `release_check` (www's build stamp was 2.70.0's) and its floor; test failure: `test_release_check::test_repository_is_release_consistent`
  (the same stamp). 1 flaky: `evidence-wiskey-people-native.spec.ts:100` [desktop], passed alone. Every lane ran: backend 51,632
  passed, preview 31,999, dev 1,193, fixture 324, pixel 542, visual 72; requirements, tsc, build, build:resident, static checks, backend
  lint (0 findings) and the add-on build passed.
* **After it, on the train** (pushed to `release/2710-all` without force):
  * `cd7873ab2` - the round 3 review's M1 (private review record): the one-WhatsApp-notice-a-day cap counted every earlier notice of
    the card, so a copy recorded first held back the notice of an erasure recorded after it. An erasure notice is now held only by an
    earlier erasure notice; a copy notice still by any notice. Red test first
    (`test_a_copy_notice_does_not_silence_the_erase_notice_recorded_after_it`), then the tenants privacy files: 100 passed, 0 failed.
    The CHANGELOG's limits item says so (docs commit).
  * `b19c45d62`, `bb7b40e4d`, `54c4f1fa3` - registry only: the 2.72-2.75 BACKLOG rows (33).
  * `f48200ca2` - `npm run build:addon` at `54c4f1fa3`, run on the test server because the PC's heavy-job queue was full: stamp 2.71.0,
    2454 inputs, digest `5c00eb39ff86`, the shell cache `arx-shell-2.71.0`, no source map shipped (444 maps moved out of the tree).
    The www, www-public and www-resident trees on the PC are byte-identical to the server's build (git tree ids compared).
* **Release gate tr2710r2** (`--after` the tr2710r1 report, `--accept-no-anchor` with the reason on record: tr2710r1 ran every lane
  and was red only on the stale stamp): **PASS in 25 min 58 s** at `f48200ca2` - 0 hard failures, 0 test failures, 0 flaky, 0
  quarantined; backend 13,662 passed (590 of 1366 files selected), preview 1,017 (55 of 1609 specs), dev 18, fixture 1;
  release_check ready but for the tag; the add-on build passed. What the selection dropped is covered by tr2710r1 and the nightly
  full run on `main`.
* **Security reviews before the release** (private records): the round 3 review of the request on a resident's behalf - approved with
  minor fixes, M1 fixed above, the rest in `TENANTS-PRIVACY-BEHALF-HARDEN-2720`; the public surface as a whole - nothing blocking in
  2.71's code, the follow-ups registered (`PUBLIC-ORIGIN-SPLIT`, `GATE-JOIN-LINK-SHARE`, `GATE-LINK-READ-COUNT`,
  `GATE-JOIN-CODE-EDGES`, `GATE-EDGE-VISIBILITY`, `ADDON-OPTION-TEXT`); 2.70's remote sign-in change - approved
  (`REMOTE-SIGNIN-TESTS-2720`).
* **Released as 2.71.0** under the owner's standing approval: tag `v2.71.0`, `main`, the `addon` branch. No installation, no restart.

NOT_RUN: any installation; the 14-hour soak (`SOAK-14H-2490`, waits for the owner's yes to give up a nightly); a live tenant or
WhatsApp flow (fakes only).
