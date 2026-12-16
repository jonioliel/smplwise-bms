# RELEASE-2670-ALL - 2.67, the version after 2.66

Prepared on 2026-12-15 and the night after. Branch `release/2670-all` (local `train/2670-all`, worktree `C:\cloude\wt-train-2670`;
`frontend\node_modules` is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `release/2660-all` at
`2b7c36ac1`; the 2.66.0 release (`2694ab969`, then `a69ea141a`) was merged in later. Nine rows merged with `--no-ff`. The night's merges were made in a
second, detached worktree of the same repository (`C:\cloude\wt-train-2670-m`, removed at the end) so that the PC checks running in the
first one were not disturbed. No install, no site or device contact.

## State and next step

**State (16.12 evening): released as v2.67.0 under the owner's standing approval - tag `v2.67.0`, `main` and `addon` in one
atomic push. The full gate run2670r2 at `c6ab850ad` (run2670r1 aborted by the runner's freeze) was red only by three stale test
groups, fixed test-only (`0a95fe05a`, `3d0a9a454`); the targeted gate run2670r3 at `3d0a9a454`, anchored to it, was green
(section 14.4). No install, no restart.**

The list below is kept for the record (state after section 13); items 1, 2 and 4 are done in section 14, item 3 is read there too.

Next step (after section 13):
1. The version bump to 2.67.0, the CHANGELOG section, the rebuild of `smplwise_vms/www` and `smplwise_vms/www-public`
   (`npm run build:addon`; it also closes `test_release_check` and the recipient tests of `evidence-evidence-links-2680`, section 13)
   and ONE full release gate (the lead's).
2. The registry lines proposed in sections 10-13 (the lead's; the train's agents do not edit `management/*.json`).
3. The rows' own runner jobs named before, if not read yet: WALL-MORE-2670 (`wm2670b`, `~/work/WALL-MORE-2670-result.txt`) and
   SHIFT-SCOPE-LIMIT-2670 (`~/work/SHIFT-SCOPE-LIMIT-2670-out/log.txt`). The train's own job `tr2670b` (section 5) has run: its reds
   are in section 13.
4. REPORT-MORE-2670 still has no change note in the repository (section 7).

## 1. Contents

| # | row | head (checked after a fetch) | merge | what |
|---|---|---|---|---|
| 1 | `SUPPORT-WINDOW-2670` | `3d44bc60d` | `c0d22423b` | A time-limited support window for the installer: a temporary user, a short fixed list of what it may read, it closes by itself; migration 0241 |
| 2 | `SHIFT-AUTO-2670` | `ebaf91975` | `d9cf93ca5` | The shift summary and the monthly camera viewing report send themselves, off by default; migration 0242 |
| 3 | `EVIDENCE-LINK-2680` | `ca412552c` | `0281e5a95` | An investigation file handed over by a temporary, protected link, off by default; migration 0243 on its branch, **0240** here |
| 4 | `REPORT-MORE-2670` | `a3596316a` | `c05a2ce0f` | The monthly report's camera health and availability sections follow the reader's camera scope; five review follow-ups (built on REPORTS-SCOPE-2660 and REPORT-UPTIME-2650, both already in 2.66) |
| 5 | `COUNT-NOUNS-2670` | `e985d4c2a` | `241d7ae3a` | A counted text names what it counts; numbers beside table words take the count form (after TEXTS-FLAKES-2660, in 2.66) |
| 6 | `ALARM-STATS-2670` | `161dc37a6` | `e0df320b5` | The alarm procedure, stage 2: which detector needs a look, response and closing times, the queue of open alarms; no migration |
| 7 | `INCIDENTS-SCOPE-LIMIT-2670` | `6dfe717bd` | `569a8474e` | The incidents list filters by permission before its 500 cap; backend only |
| 8 | `SHIFT-SCOPE-LIMIT-2670` | `cc606efdf` | `be35220b8` | The shift summary's incidents section filters by permission before its 5000 cap (built on row 7; the helper is now `scope_clause`); backend only |
| 9 | `WALL-MORE-2670` | `9e901167b` | `0a59dffd0` | Wall follow-ups of the review of 15.12: a red browser case for the late first picture, findings 5-8; frontend only. Merged before its last runner job, on the lead's word |
| - | `release/2660-all` | `2694ab969` (2.66.0) | `3ff0803e0` | The 2.66.0 release: GATE-REDS-2660, version 2.66.0, its CHANGELOG section, the UI rebuilt at `ff7964782` |
| - | `release/2660-all` | `a69ea141a` | `9600e781d` | One spec of 2.66 after its release commit (evidence-site-handover-2640 reads one camera and one item in the form of one); no conflict, and the train's texts for those two notes are 2.66's |

No row head moved while the train was built (each was checked after a fetch before its merge and again before each push);
`release/2660-all` moved once, by `a69ea141a`, and was merged again.

The other commits of the train:

| commit | what |
|---|---|
| `b3166f6af` | EVIDENCE-LINK's migration 0243 becomes 0240 (section 3) |
| `3fa2c6a05` | One SUPPORT-WINDOW text that COUNT-NOUNS's guard found on the merged tree (section 2) |
| `89ff05c30` | Registry: the first five rows and the train row (section 6) |
| `0b880875c` | Two page specs read COUNT-NOUNS's new texts (section 5) |
| `33cfa17d4` | Registry: rows 6-9, the train row brought up to date (section 6) |
| `48c80bcea` | This note, first version |
| `7bbcf128e` | SUPPORT-WINDOW's specs follow 2.66's one-step routes and count forms (section 4) |
| `8df916134` | `test_delayed_worker_2440`: the floating-point rest of `(now + 0.3) - now` (section 4; the lead's fix, committed as RELEASE-2670-TRAIN) |
| `6cf19e3c0` | `unit-alarm-stats-2670` compiles against the incidents tables' Partial type (section 4) |

Routes: 2046 in 2.66, 2066 here (SHIFT-AUTO 3, EVIDENCE-LINK 7, SUPPORT-WINDOW 9, ALARM-STATS 1: `GET /incident-stats`;
SUPPORT-WINDOW's branch had not regenerated `contracts/API_INVENTORY.md`, the train did). The inventory's version line reads 2.66.0 until
the version bump. Wire types: `scripts/gen_wire_types.py --check` 0 after every merge.

## 2. Conflicts and how they were resolved

Merges 1, 2, 7, 8 and 9: no conflict. Every resolution keeps the intent of both lines.

| merge | file | the two sides | resolution |
|---|---|---|---|
| 3 | `services/backup.py` `NEVER_EXPORTED_TABLES` | `support_windows` (SUPPORT-WINDOW) / the four evidence link tables | both |
| 3 | `smplwise/error_text_en.json` | the shift and viewing texts (SHIFT-AUTO) / the evidence link texts | both (the JSON parses, 2533 entries) |
| 3 | `frontend/src/shell/nav.ts` `INSTALLATION_ONLY_HREFS` | `RECORDING_CERTS_HREF` (2.66) / `EVIDENCE_LINKS_SETTINGS_HREF` | both |
| 3 | `frontend/src/screens/system-security.ts` | SHIFT-AUTO replaced the shift tab's `shift-settings-form` with `shift-settings-page` / EVIDENCE-LINK added the evidence links tab after the old shift line | SHIFT-AUTO's shift tab and import, then the evidence links tab and import |
| 3, 6 | `frontend/src/i18n/lang/en.ts` (generated) | both sides add language-pack modules | regenerated on the merged tree with `node scripts/i18n-split-langs.mjs` (from `frontend/`); `--dry` after the last merge: no table left to move |
| 3, 6, 10 | `contracts/API_INVENTORY.md` (generated) | both | regenerated with `scripts/api_inventory.py`: 2065 routes after merge 3, 2066 after merge 6 and after merge 10 (version line 2.66.0) |
| 3 | `docs/i18n/EN_RATCHET.json` `keptTotal` | 950 (2.66) / 877 (876 + this row's one) | **951** = the merged count (`node scripts/i18n_missing_keys.mjs --json`: `keptLiterals` 951, unchanged after merges 5, 9 and 10) |
| 4 | `services/building_report.py` `summary()`, cameras line; `services/building_report_extra.py` `summary_text()`, uptime line | 2.66 (TEXTS-FLAKES) fills the label with `count_form.fmt` / REPORT-MORE adds the "cameras not shown: n" part with `str.format` | `fmt` kept, and the new part is filled with `fmt` as well, as 2.66's recording line does with the same label |
| 5 | `frontend/src/insights/report-preview.ts`, the cameras section | COUNT-NOUNS: the events count on the right in the count form (`counted(...)`) / REPORT-MORE: the "cameras not shown" note above the table | both |
| 10 | `management/tasks.json`, `requirements.json`, `test_catalog.json` | 2.66 appended GATE-REDS-2660 and changed RELEASE-2660-ALL / the train appended its six rows | merged per id from the three index stages: 2.66's entries in its order, the train's appended after them; no id was changed on both sides |
| 10 | `PROJECT_BOARD.html`, `management/STATUS.md`, `management/TRACEABILITY.md` (generated) | both | re-made by `scripts/project_status.py --write` (PASS), line ends back to LF |

After merge 5, COUNT-NOUNS's guard (`node scripts/count_forms_check.mjs`) found one text on the merged tree that SUPPORT-WINDOW wrote
before the guard existed: `pRecording` `'{a} מתוך {b} מקליטות'`, a count with no noun. `3fa2c6a05` writes the noun like the line beside it
(`pConnected`): `'{a} מתוך {b} מצלמות מקליטות'`; the English entry is unchanged. Guard: 1 finding before, 0 after (50,176 texts); after
the last merge 0 findings over 50,311 texts.

Merges 6-8 all touch `services/incidents.py` (ALARM-STATS: the kept detector and the queue; INCIDENTS-SCOPE-LIMIT: the permission clause
inside `visible`; SHIFT-SCOPE-LIMIT: the clause renamed `scope_clause` and used by `services/shift_summary.py`); git merged them by itself,
and no use of the old name `_readable` of `services/incidents.py` is left. ALARM-STATS's own queue (`services/incident_queue.py`) and
statistics (`services/incident_stats.py`) check the permission per incident themselves.

## 3. Migration numbering

The last migration of 2.66 is `0239_incident_procedures.sql`. The rows bring `0241_support_windows.sql` (SUPPORT-WINDOW),
`0242_shift_delivery.sql` (SHIFT-AUTO) and `0243_evidence_links.sql` (EVIDENCE-LINK); ALARM-STATS-2670, INCIDENTS-SCOPE-LIMIT-2670,
SHIFT-SCOPE-LIMIT-2670 and WALL-MORE-2670 bring none, so 0240 was free. The lead's decision: a contiguous sequence, no empty migration.

**Dependency check.** `0243_evidence_links.sql` creates only its own four tables (`evidence_links`, `evidence_link_files`,
`evidence_link_transfers`, `evidence_link_events`); its foreign keys point only at `evidence_links`, and `case_id` / `created_by` are plain
text. It reads, alters or references nothing of `support_windows` (0241) or `shift_deliveries` / `shift_delivery_sends` (0242). No
dependency, so only this file moved:

| number | file | row |
|---|---|---|
| 0239 | `0239_incident_procedures.sql` | 2.66 |
| **0240** | `0240_evidence_links.sql` (`git mv` from 0243, content unchanged) | EVIDENCE-LINK-2680 |
| 0241 | `0241_support_windows.sql` | SUPPORT-WINDOW-2670 |
| 0242 | `0242_shift_delivery.sql` | SHIFT-AUTO-2670 |

References updated (`b3166f6af`): `services/evidence_links.py` and `services/tickets/store_links.py` (comments that named 0243), the state
and migration lines of `docs/changes/EVIDENCE-LINK-2680.md`, `docs/changes/SUPPORT-WINDOW-2670.md` and `docs/changes/SHIFT-AUTO-2670.md`.
No code or test holds the number or the file name otherwise: the sequence and count tests (`test_migrations_263_upgrade`,
`test_water_meters_s1::test_migration_numbers_contiguous`, `test_release_check`, `test_wiskey_s5_migration_upgrade`) read the numbers from
the files. `db.GUARDED_MIGRATIONS` holds 0241 (SUPPORT-WINDOW's start-up guard), which keeps its number. The headers of 0241 and 0242 say
"0240 belongs to another row", which stays true; they are not edited. ALARM-STATS-2670's note still says "0240 reserved for this row,
unused; next free 0244": on the train 0240 is EVIDENCE-LINK's and the next free number is **0243**.

`scripts/migration_downgrade_check.py --from v2.64.1` (PC): PASS - 0240 compatible (new tables only), 0241 and 0242 compatible with their
rollback notes.

**A database that ran EVIDENCE-LINK's branch** (under 0243: the runner's kept databases, a developer's copy, a lab that had the branch)
must be recreated: 0240 would try to create the same tables again. The row's note already asked for that after the in-place edit of 0243.

## 4. Checks on the PC

All through `run_heavy.sh`, one job of mine at a time (scripts `checks.sh`, `checks2.sh`, `checks3.sh`, kept outside the repository).
Python `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Node 24.21.0. Part 1 ran on the first five rows' tree `0b880875c`, parts 2
and 3 on the final tree (`7bbcf128e`, then the tree of `6cf19e3c0`).

**Part 1, at `0b880875c`:**

| batch | files | result |
|---|---|---|
| migrations | `test_migrations_263_upgrade`, `test_water_meters_s1::test_migration_numbers_contiguous`, `test_release_check`, `test_wiskey_s5_migration_upgrade`, `test_migrations`, `test_db_template` | 24 passed, **1 failed** (343 s): `test_release_check::test_repository_is_release_consistent`, only on its last check "shipped UI bundle built from these sources (www/build-stamp.json)"; every check before it passed, "migrations contiguous" included. The UI in `smplwise_vms/www` is rebuilt at the version bump; until then this fails on any tree whose frontend differs from the shipped build (2.66 itself had changed 128 frontend files since its build at `95599c178`) |
| evidence links | `test_evidence_link_2680`, `test_evidence_link_attacks_2680`, `test_janitor`, `test_router_sql_ratchet_2620` | 90 passed (887 s) |
| support window | `test_support_window_2670`, `test_audited_refusals_sa2_04`, `test_error_contract_inventory_2490`, `test_singletons_registered` | 78 passed (834 s) |
| shift and viewing | `test_shift_auto_2670`, `test_viewing_auto_2670`, `test_shift_handover_2640` | 127 passed (404 s) |
| reports | `test_report_more_2670`, `test_report_uptime_2650`, `test_monthly_report_email_2650`, `test_reports_scope_2660`, `test_reports_scope_delivery_2660` | 155 passed, 1 skipped (975 s) |
| texts | `test_count_nouns_2670`, `test_count_forms_2660`, `test_health_report_char_2450`, `test_recording_certificate_2650`, `test_recording_proof_review_2641`, `test_i18n_errors_en_2520` | 246 passed, 10 skipped (807 s) |
| shared | `test_backup`, `test_backup_sensitive`, `test_wire_drift_2550`, `test_routers_table_2440` | 65 passed (214 s) |
| frontend | tsc app, tests, scripts; eslint src | 0, 0, 0; 0 |
| frontend | the whole unit lane (`playwright.unit.config.ts`, 2 workers) | 6711 passed, **5 failed**, 36 skipped (28.1 min), see below |
| frontend | vite build; bundle budget | 0 (2 min 29 s, dist 68 MB, removed after); OK, entry gzip 676,569 B / raw 2,312,264 B against 699,000 / 2,396,000 |

The five unit failures:
- `unit-one-step-route-2660` "no spec fetches an answer and fulfils the request with it" found `support-window-2670-mocks.ts:95`:
  SUPPORT-WINDOW (built before 2.66) served the built client under `/arx/` with `route.fetch`, then `route.fulfill`, the two-step copy that
  TEXTS-FLAKES-2660 (in 2.66) took out of every spec. `7bbcf128e` uses the helper's `sendTo` (the request goes to the file's own address,
  the answer is not touched).
- `unit-support-window-2670` "the time left is never rounded up": one day and two hours now reads 'יום ושעתיים' (2.66's `fill` writes two
  hours in the count form), the test expected 'יום ו־2 שעות'. `7bbcf128e`: the expectation follows the product.
- `unit-arx-local-login` "the local mode is absent unless the server offers it" and two cases of `unit-fix-fe2-2570-ui` (the scenes
  panel's confirmation): 30 s timeouts while the page loaded, on a PC shared with other agents' jobs. Run again alone (part 2): passed.

**Part 2, on the final tree (`7bbcf128e`):**

| check | result |
|---|---|
| unit: `unit-arx-local-login`, `unit-fix-fe2-2570-ui`, `unit-one-step-route-2660`, `unit-support-window-2670`, `unit-alarm-stats-2670`, `unit-live-waits-2660`, `unit-count-nouns-2670` | 70 passed, 4 skipped, 0 failed (3.1 min) |
| tsc app | 0 |
| tsc tests | **2 errors**, `tests/unit-alarm-stats-2670.spec.ts:19`: `holes(IT_TABLES.en[k])` and `holes(IT_TABLES.he[k])` pass `string \| undefined` (the incidents tables are `Partial`) to `holes(s: string)`. The line came with ALARM-STATS-2670's review fixes (`69d66bd0d`); its branch ran the spec (which does not type-check) but not tsc on the tests after it. `6cf19e3c0`: `holes(s = '')` |
| `test_backup`, `test_backup_sensitive`, `test_version`, `test_routers_table_2440`, `test_wire_drift_2550`, `test_singletons_registered`, `test_error_contract_inventory_2490`, `test_water_meters_s1::test_migration_numbers_contiguous`, `test_migrations_263_upgrade` | 80 passed (551 s) |

**Part 3, on the tree of `6cf19e3c0`:**

| check | result |
|---|---|
| `test_delayed_worker_2440` with the floating-point bound (`8df916134`: `heap_wait(...) <= 0.3 + 1e-9`; it had failed with 0.3000000000029 when the clock did not move between the two reads) | 13 passed |
| tsc tests | 0 |
| `unit-alarm-stats-2670` | 8 passed |
| vite build | 0 |
| `evidence-support-window-2670` (with `sendTo`), `evidence-self-heal-2660` and `evidence-wiskey-station-ops` (the two specs of `0b880875c`), desktop, tablet and mobile, own port, `--retries=0` | 57 passed, 6 skipped, 0 failed (5.8 min). The evidence pictures the run wrote under `docs/design/evidence/wiskey-station-ops/` (Windows rendering) were put back; `dist` and `test-results` removed |

Static checks without run_heavy (quick, on the merged trees after merges 3, 5 and again after merges 6-10):
`i18n_missing_keys --json` keptLiterals 951 = the ratchet, hard-coded 0, missing 20 (as in 2.66); `count_forms_check` 0 findings
(50,311 texts at the end); `gen_wire_types.py --check` 0; `design_ratchet.py` no count above the baseline (color-literal 1984, px-literal
25504, undefined-token 0, native-dialog 3, native-select 263, native-table 58, hand-switch 158, scroll-container 13);
`unused-exports.mjs --enforce` OK (no export outside the baseline); `lazy-tags-check.mjs` OK (2223 files, 391 eager, 458 groups, 615 tags,
110 route screens); `api-client-check.mjs` 0; `migration_downgrade_check --from v2.64.1` PASS; `project_status.py` PASS (976 tasks, 1092
requirements).

## 5. Checks on the runner

**COUNT-NOUNS-2670 at `e985d4c2a`** (the lead's rerun, `private/review/runner-results/COUNT-NOUNS-2670-runner-2026-12-15.md`): tsc app,
tests and scripts 0, eslint 0, unused exports and lazy tags 0, the guard 0 findings, four unit specs 36 passed, build OK, the 23 page specs
on three widths 846 passed, **5 failed**, 283 skipped, bundle budget OK, `test_count_nouns_2670` 12 passed. The five were in two specs that
expected the old texts: `evidence-self-heal-2660.spec.ts:171` (the self-heal line now reads "מצלמה אחת הועברה לטיפול" and "מצלמה אחת
חזרה") and `evidence-wiskey-station-ops.spec.ts:191` (now "נכשלו: 1"). Fixed on the train in `0b880875c`.

**The train head `9600e781d`**, job `~/work/tr2670b_job.sh` inside `~/work/slotc.sh` (it replaced `tr2670_job.sh`, and was handed the
newer head each time the train moved; none of them started, because the runner's 2.66 release gate is waiting in its queue and
`slotc.sh` starts nothing beside a gate): build, tsc app and tests, eslint src, six unit specs of the rows, the two fixed specs, the
page specs of rows 1-5, the incidents and alarm specs of row 6 (with the page's older specs), the wall specs of row 9, all on desktop,
tablet and mobile with `--retries=0 --workers=2`, the bundle budget, and seven backend files of rows 6-8. Result
`~/work/RELEASE-2670-ALL-result.txt`, logs `~/work/tr2670-out/`.

PENDING: queued; it starts when the runner's gate is over and removes its own worktree at the end. It runs on a head that already
holds the PC's fixes; the backend static check (`lint_backend.py`) is not in it.

## 6. Registry

Rows `SUPPORT-WINDOW-2670`, `SHIFT-AUTO-2670`, `EVIDENCE-LINK-2680`, `REPORT-MORE-2670`, `COUNT-NOUNS-2670` (`89ff05c30`) and
`ALARM-STATS-2670`, `INCIDENTS-SCOPE-LIMIT-2670`, `SHIFT-SCOPE-LIMIT-2670`, `WALL-MORE-2670` (`33cfa17d4`) as REVIEW with their merged head,
the merge and the runs their change notes record; `RELEASE-2670-ALL` IN_PROGRESS. One requirement and one acceptance test per row, every
catalog record NOT_RUN (the gate of this train is the proof); the new rows' catalog procedures name their new test files
(`test_alarm_stats_2670`, `unit-alarm-stats-2670`, `layout-alarm-queue-2670`, `layout-alarm-stats-2670`,
`test_incidents_scope_limit_2670` with 6 tests, `test_shift_scope_limit_2670` with 5) and the tests they changed.
`scripts/project_status.py --write`: PASS, 976 tasks, 1092 requirements; it writes its views with CRLF on Windows, so they were turned back
to LF before each commit. The train row's evidence carries the PC results of section 4.

## 7. REPORT-MORE-2670's change note

The row's branch holds no `docs/changes/REPORT-MORE-2670.md` (its tool refused to write it). The owner then approved writing it from the
row's draft; the train's attempt was refused by its tool as well, so the train did not write it and did not work around the refusal. The
prepared text went to the lead with the train report. The registry lines were worded from the draft, which stays outside the repository;
the row's evidence says so.

## 8. NOT_RUN, with the command to run

- The backend static check: `python scripts/gate/lint_backend.py --gate` (ruff is not installed on the PC; on the runner).
- The whole unit lane, the whole backend suite and the whole browser suite on the train head: the release gate
  (`~/work/slotb.sh`, the lead's).
- The release-consistency check with the shipped UI: after the version bump and `npm run build:addon` (from `frontend/`), then
  `python -m pytest tests/test_release_check.py` (from `smplwise_vms/backend`).
- WALL-MORE-2670's four player specs and four wall pixel specs (`wm2670b`) and SHIFT-SCOPE-LIMIT-2670's runner checks (their own jobs).
- A device, Home Assistant, a real mail server, a real wall tablet, a screen reader: not part of this train.

## 9. What is still missing

- The runner job of section 5 (PENDING).
- The change note of REPORT-MORE-2670 (section 7).
- The version bump, the CHANGELOG section, the UI rebuild of `smplwise_vms/www`, the release gate, the tag and the publish (the lead's).
- The owner's answers to the rows' open questions (each row's note); every new automatic action and the evidence link are off by default.

## 10. Three rows from the lab read of 16.12

Merged on 2026-12-16 with `--no-ff` in a temporary detached worktree (`C:\cloude\wt-merge-2670b`, removed at the end) on top of
`5b6464cdf`. Each row head was checked after a fetch before its merge. The three merges had no conflict; the models and the generated
wire types merged cleanly, so nothing was regenerated.

| row | head | merge | what |
|---|---|---|---|
| `PERSON-VALIDUNTIL-2670` | `69d2586d6` | `a56cb2ad6` | A person without an end date (or with the access fields withheld) answers the person editor, the update, archive, unarchive and photo writes, and the access diagnostics: `valid_until` and its sibling fields are nullable in the access-control models (the add-on's log of 16.12) |
| `PROOF-WEAKER-COUNT-2670` | `99ce14fda` | `2cf5ba103` | No code: `counts.weaker` counts cameras in the `weaker` state, a partition with ok / warn / unknown / filling; a camera that is also below its days stays in `warn`, and its own `weaker` mark is shown beside it. Three characterization tests pin this |
| `WIRE-NULL-TIMES-2670` | `9ef4904a0` | `4cdac7ebf` | Three more answers with a time that is null while something is pending: an entity listed before any state (`HaEntity`), an automation run that is still going (runs list and trace), a managed WisKey run answered while it runs; plus `automation_trace._ms`, which crashed (500) on the trace of every running run |

Checks on the PC on the merged head `4cdac7ebf` (through `run_heavy.sh`, one test file per process; counts are the `PASSED` lines of `-rA`):

| check | result |
|---|---|
| `python scripts/gen_wire_types.py --check` | exit 0 |
| `python scripts/wire_ratchet.py` | exit 0, 892 unmodelled JSON routes = baseline |
| frontend `npx tsc --noEmit -p tsconfig.json` | exit 0, no errors |
| the three new files | 36 passed, 0 failed: `test_person_validuntil_2670` 26, `test_proof_weaker_count_2670` 3, `test_wire_null_times_2670` 7 |
| their neighbors | 357 passed, 4 skipped, 0 failed, every file exit 0: `test_wire_drift_2550` 15, `test_access_control_wire` 23, `test_access_writes_wire` 3, `test_wiskey_access_diag` 18, `test_intercom_writes_s11` 41, `test_recording_proof_fix_2641` 66 (1 skipped), `test_recording_proof_review_2641` 99 (3 skipped), `test_wiskey_managed_install_2382` 73, `test_i18n_backend_2490c` 19 |

Registry lines for the three rows and the two new test files are proposed to the lead (the train's agent does not edit
`management/*.json`). NOT_RUN: the whole backend suite, the browser suite and the backend static check (the release gate).

## 11. SUPPORT-WINDOW-READCONN-2670 (the train's red `test_get_routes_read_conn`)

Merged on 2026-12-16 with `--no-ff` in a temporary detached worktree (`C:\cloude\wt-merge-swreadconn-2670`, removed at the end) on top of
`b0310cbcc`; the row head was checked after a fetch before the merge. No conflict.

| row | head | merge | what |
|---|---|---|---|
| `SUPPORT-WINDOW-READCONN-2670` | `a2a88e80c` | `2b9f92bfa` | `GET /support-window/session` and `/support-window/technical` answered 500 `database_busy` while another connection held the write lock: the refusal of anybody but the window's installer wrote its audit row through `db.write_aside()`, which waits the full lock time. The row now waits 0.5 s at most; when the lock stays busy it is kept in memory and the support window's closer writes it once the lock is free (past 200 kept rows a refusal waits for the lock as before - no row is dropped). The gate's own refusal row uses the same path instead of being given up, the technical view's 10-minute pause starts only with its row, and the kept rows are written at shutdown |

The merged tree is the row's head tree (the train had not moved since the row was cut), so the row's PC checks are the merge's
(docs/changes/SUPPORT-WINDOW-READCONN-2670.md, section 4; through `run_heavy.sh`, one file per process):

| check | result |
|---|---|
| `test_get_routes_read_conn` (whole file) | 792 passed, 0 failed |
| `test_support_window_2670` (whole file, 7 new tests: red on `b0310cbcc`, green here) | 61 passed, 0 failed |
| `test_audited_refusals_sa2_04`, `test_refusal_audit_throttle`, `test_singletons_registered`, `test_shutdown_safely`, `test_error_contract_inventory_2490` | 13 + 5 + 4 + 3 + 7 passed, 0 failed |
| `test_mfa_stepup_gates_2490` | 20 passed, 1 failed: `POST /recording-proof/check` only, the known failure of this base that the 2.66 merge closes; not touched here |

Registry lines for the row are proposed to the lead (no new test file). NOT_RUN: the whole backend suite, the browser suite and the
release gate.

## 12. SUPPORT-WINDOW-READCONN-2670, round 2 (the security review of 16.12)

Merged on 2026-12-16 with `--no-ff` in a temporary detached worktree (`C:\cloude\wt-merge2-swreadconn-2670`, removed at the end) on top of
`bb09d3ad7`; the row head was checked after a fetch before the merge. No conflict. The merged tree is the row head's tree (the row was
built on `bb09d3ad7` and the train had not moved), so the row's PC checks are the merge's.

| row | head | merge | what |
|---|---|---|---|
| `SUPPORT-WINDOW-READCONN-2670` (round 2) | `dbcd60573` | `f20d0da3f` | The eight findings of `private/review/REVIEW_SUPPORT_WINDOW_READCONN_2026-12-16.md` ("approved with fixes"): a kept refusal row is named in the application log at once (ids only); the `not_installer` row is one per user in five minutes through the existing throttle (`ha_user_auth.RefusalAudits`), the rest counted into the next row or an end-of-window row; after a batch failure the closer writes row by row and keeps rows on a full disk; the shutdown's write waits for the closer's and names every row left; the cap counts the rows on their way; a kept row's `at` is the time of the refusal (`audit()` gains an optional `at`, default unchanged); nothing is kept while the closer is off; the technical view's pause is marked after its row |

Checks on the PC (through `run_heavy.sh`, one file per process; docs/changes/SUPPORT-WINDOW-READCONN-2670.md, section 6):

| check | result |
|---|---|
| the round-2 tests against `bb09d3ad7` (red) and the branch (green) | 13 failed, 5 passed -> 18 passed |
| `test_support_window_2670` (whole file) | 70 passed, 0 failed |
| `test_get_routes_read_conn` (whole file; one fixture line added: the closer runs, as in the product) | 792 passed, 0 failed |
| `test_audited_refusals_sa2_04`, `test_refusal_audit_throttle`, `test_singletons_registered`, `test_shutdown_safely`, `test_error_contract_inventory_2490` | 13 + 5 + 4 + 3 + 7 passed, 0 failed |
| `test_mfa_stepup_gates_2490` | 20 passed, 1 failed: `POST /recording-proof/check` only, the known failure of this base that the 2.66 merge closes |
| `ruff check --select F` over `smplwise/` | one finding, not from this row: `services/shift_delivery.py:45` `shift_text` imported but unused - already on `bb09d3ad7`; left for its row / the lead (the backend lint lane is blocking at the release gate) |

NOT_RUN: the whole backend suite, the browser suite and the release gate.

## 13. The 2.66.0 release fixes merged (RELEASE-2660-FIX), DEVICES-LIVE-REDS-2670, and the train's reds of the runner

Merged on 2026-12-16 with `--no-ff` in a temporary detached worktree (`C:\cloude\wt-merge-2660into2670`, removed at the end) on top of
`b0310cbcc`: `release/2660-all` at `d5b9e3a7a` (tag `v2.66.0`), merge `87ba7d41e`. While it was checked the train moved twice (sections
11 and 12); both were merged in without conflict (`5bfd9846b` on `bb09d3ad7`, `bead3c385` on `d58065fb6`). The train had last taken 2.66 at `a69ea141a`; this
brings the release fixes made after it:

| commit | what |
|---|---|
| `3053016d2` | RELEASE-2660-ALL's note: the full gate run2660r1, every failure with its cause |
| `d2a8d9708` | The number after "מתוך" is a total: its digit and plural stay, in both twins (`count_form._TOTAL`, `count-form.ts` `TOTAL`); the English fraction "{a}/{n} cameras" keeps its plural; `services/storage.py` back to its plain text; both guards skip a 1 after "מתוך"; nine shared cases |
| `45cbc445f` | The recordings and expectations of TEXTS-FLAKES-2660's count forms (parse_action answers, golden sentences, health report, two specs); `test_count_forms_2660.py` and `test_pdf_ligatures_2660.py` on `gate_always_run.json`; `routers.recording_proof._answer` in `AFTER_REQUIRE` of `test_mfa_stepup_gates_2490.py` (POST `/recording-proof/check` is gated by its own `require(system.configure)`; the answer then leaves out the cameras a deny takes away) |
| `dae39e94e` | 21 pixel baselines of six specs follow the count wording |
| `895701a5f` | The schedule library's import note reads the form of one |
| `0eef672ad` | The 2.66.0 UI rebuilt at `895701a5f` (`smplwise_vms/www`) |
| `4a609e1a1` | Two expectations of the total after "מתוך" (`unit-protected-switches`, `evidence-editor-move`) |
| `d5b9e3a7a` | RELEASE-2660-ALL's note and registry: RELEASE-2660-ALL and RELEASE-2660-FIX DONE |

The version stays 2.66.0 on the train until its own bump to 2.67.0, and the CHANGELOG is unchanged: its 2.66.0 section came in with the
2.66.0 release (section 1), and is byte for byte 2.66's.

**Conflicts and how they were resolved:**

| file | the two sides | resolution |
|---|---|---|
| `smplwise_vms/www` (393 files, `0eef672ad`) | the train's UI (the 2.66.0 build of `ff7964782`) / 2.66.0's UI rebuilt at `895701a5f` | **the train's side** (the lead's decision): the 2.67 UI is rebuilt from the train's sources at its own release; `test_release_check` stays red on the build stamp until then (below) |
| `frontend/tests/pixel-audit30g-video.spec.ts-snapshots/incidents-{classic,domus}-{dark,light}-{1440-desktop,390-mobile}-linux.png` (8 files) | ALARM-STATS-2670 (`d7711c86f`: with the procedure on, the demo list opens on the queue; taken on a branch without TEXTS-FLAKES-2660) / RELEASE-2660-FIX (`dae39e94e`: the old list with TEXTS-FLAKES's count wording) | neither picture was taken on a tree with both changes, so the train's side was kept and the eight files were listed for a refresh. The compare on the runner (job 1 below, no `-u`) then passed: the queue view shows no count text that changed, so **no refresh is needed** |
| `management/tasks.json`, `requirements.json`, `test_catalog.json` | 2.66 changed RELEASE-2660-ALL and added RELEASE-2660-FIX / the train added its rows | merged per id from the three index stages (2.66's entries in its order, the train's new ones after them), as in merge 10; no id changed on both sides, nothing deleted; the result differs from the train exactly by `d5b9e3a7a`'s registry changes (+1 task, +1 requirement, +1 catalog record) |
| `PROJECT_BOARD.html`, `management/STATUS.md`, `management/TRACEABILITY.md` (generated) | both | re-made by `scripts/project_status.py --write` (PASS, 977 tasks, 1093 requirements), line ends back to LF |

No conflict in `count_form.py`, `count-form.ts` or `scripts/count_forms_check.mjs`: on the train since `a69ea141a` only
COUNT-NOUNS-2670 (`505ae3f10`) changed one of them, its guard `count_forms_check.mjs` (the bare counts and the looked-up words), in other
lines than 2.66's `HE_LEFT`; the two count-form functions are 2.66's with the `TOTAL` rule, and COUNT-NOUNS's guard and 2.66's both run
on the merged tree (below). The health report recording
(`health_report_char_2450.json`) needed no merge: COUNT-NOUNS-2670 had already recorded the same seven lines of 45cbc445f together with
its own noun lines, so the train's file is kept as it was. The other 13 pixel baselines of `dae39e94e` (`pixel-access-events`,
`pixel-access-s12`, `pixel-onboarding-2530`, `pixel-round4-leftovers-2390`, `pixel-wiskey-schedule-writes`) were not touched on the train
and came in as 2.66 made them; the runner's compare of all six specs passed (job 1).

**After the merge, on the train:**
- `ae32b409a`: `test_gate_always_run` was red on the train at `b0310cbcc` (four package scanners neither listed nor reviewed). 2.66's two
  (`test_count_forms_2660.py`, `test_pdf_ligatures_2660.py`) came with the merge; the train's two are added, one line each:
  `test_count_nouns_2670.py` (walks every module for texts with a bare count) and `test_support_window_2670.py` (tries every HTTP route
  and every socket against the installer's window). All four are now listed once each.
- `70a807fc0`: the search for an expectation written after the wrong wording. Searched: `frontend/tests` (specs, unit specs, mocks),
  `smplwise_vms/backend/tests` with its recordings (`fixtures/`), `tests/` and `contracts/`, for "מתוך" (or "ומתוך") before a form of one
  ("מתוך X אחד/אחת", "מתוך אחד"), a dual ("מתוך שני/שתי/זוג", "מתוך יומיים" and every word in -יים / -תיים), "מתוך 1" or "מתוך 2" before a
  word (every hit has the plural), and an English fraction "{a}/{n}" or "1/1", "0/1" before a singular. One expectation was found,
  `unit-count-nouns-2670.spec.ts` (COUNT-NOUNS-2670, written after the function of its day): `dwt('emResult', { ok: 1, total: 1 })` was
  expected as "אושרו 1 מתוך דלת אחת" and the merged product writes "אושרו 1 מתוך 1 דלתות". Proof (the release agent's method): the merged
  function's answer equals the template `'אושרו {ok} מתוך {total} דלתות'` filled with the count forms switched off (a plain placeholder
  fill), character for character, so the count words are the only change (a small script bundled with esbuild from the tree's own
  `door-windows.ts` and `count-form.ts`, kept outside the repository). The one other hit, "קובץ אחד מתוך שניים" in
  `evidence-invrest-polish.spec.ts`, is the note of a mocked job (input), not product output, and stays. No backend recording or test needed
  a change.

**DEVICES-LIVE-REDS-2670** (`2c492d4a5`, merge `3a7d01735`, no conflict): test changes only (its note: no product file, no pixel
baseline) - `evidence-devices` on the tablet and the phone, `evidence-plan-studio-4`, and the ALLON page of `evidence-area-redesign`;
its change note `docs/changes/DEVICES-LIVE-REDS-2670.md` (with its open questions: the frame budgets on a GPU, the tablet room-focus
finding). Both specs skip without `SW_LIVE=1`, as the gate's rest lane runs them.

**The reds the runner found on the train, and the fixes** (none of them comes from the merge of 2.66's fixes):

| red | cause | fix | proof |
|---|---|---|---|
| `lint_backend.py --gate` (blocking at the gate): `services/shift_delivery.py:45` F401 | SHIFT-AUTO-2670 (`750ac5b95`) imports `shift_text` and never uses it; `shift_text` holds constants and functions only and registers nothing when imported (`shift_summary` imports it itself) | `476cd4c18`: the import is removed (no noqa needed) | 1 finding -> 0 (runner, ruff 0.17.5, at `8936e62a2` and again at `bead3c385`); `test_shift_auto_2670` 54 passed |
| `evidence-invrest-polish` "one case", tablet: the bundle action at 894 px, the screen ends at 769 | EVIDENCE-LINK-2680 put its card (hand a file over by link) above the bundle card in the case page's side column; at 1024 x 768 the bundle action leaves the screen, which INVREST-POLISH-2331 rules out (the page does not scroll, its main actions stay in view). For an administrator the card shows even with the feature off, so this is the product's layout, not only the mock's | `23f00b8ef`: the link card follows the bundle card (the package is made above, handed over by link below). No pixel baseline shows the case page | red on `b0310cbcc` (the train before this merge) and on `70a807fc0`; green at `8936e62a2`: 14 passed, 1 skipped, three widths |
| `evidence-nvr-cameras` "the tab is offered to system administrators only" | EVIDENCE-LINK-2680's settings tab "מסירת תיק בקישור" (always offered to an administrator; it holds the switch) is one more entry of the security tab list | `8936e62a2`: the expected list (and the same two lists of `evidence-security-r1`) carry the tab, as `3778ba0b6` did for SHIFT-HANDOVER's | red at `70a807fc0`; green at `8936e62a2`: 11 passed; `evidence-security-r1` 36 passed, 3 skipped |
| `evidence-evidence-links-2680`, the recipient's page, 9 tests (the old train run `tr2670b` at `9600e781d`) | the spec loads the public page from the committed `smplwise_vms/www-public`, which is still 2.66.0's build and has no recipient page | none on the train: **they close with the rebuild of `www` and `www-public` at the 2.67 release** (`npm run build:addon`) | with a fresh public bundle (`SW_PUBLIC_BUNDLE`, a scratch build of this tree): 30 passed; with the committed bundle: the same 9 fail |
| `evidence-wall-retry-2660` :214 (spread 96 ms, needs 350) and :253 (remote channel, "not reached in 30 s"), desktop (`tr2670b`) | load: that run had the runner at load 10-12 beside other jobs | none | whole file, three widths: 84 passed; the two tests three times each on the desktop: 12 passed; on `b0310cbcc`: 4 passed |

**Checks.** PC: `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Node 24.21.0, every heavy command through `run_heavy.sh`, one test
file per process. Runner: two jobs through `~/work/slotc.sh` (`m2660into2670.sh`, `m2660into2670c.sh`, kept outside the repository), on a
worktree made from a git bundle of the local head, `vite preview` of the build against a dead API port as the gate's preview lane,
`vite` dev for the dev-class specs, `scripts/fixture_job.py` for the fixture spec, `--retries=0`.

| where, head | check | result |
|---|---|---|
| PC, `70a807fc0` | `test_gate_always_run` | 19 passed, 0 failed |
| PC, `70a807fc0` | `test_count_forms_2660` / `test_count_nouns_2670` / `test_readiness_96` | 89 / 12 / 21 passed, 0 failed |
| PC, `70a807fc0` | `test_mfa_stepup_gates_2490` | 21 passed, 0 failed; the file of `b0310cbcc` on the same tree: 20 passed, 1 failed (`POST /recording-proof/check`), so the merged `AFTER_REQUIRE` line is what closes it |
| PC, `70a807fc0` | `test_release_check` | 2 passed, **1 failed, expected**: only "shipped UI bundle built from these sources" (stamp `4baad6f02e00`, the sources `f4f7f2c8e88d`), because `www` is the train's 2.66.0 build until the 2.67 rebuild |
| PC, `70a807fc0` | `node scripts/count_forms_check.mjs` | 50,311 texts, 0 findings |
| PC, `70a807fc0` | tsc app / tsc tests / eslint src | 0 / 0 / 0 |
| PC, `70a807fc0` | unit lane, the 38 unit specs that hold "מתוך" and `unit-count-forms-2660` (`playwright.unit.config.ts`, 2 workers) | 433 passed, 0 failed |
| PC, `23f00b8ef` | eslint `investigate-cases.ts`, tsc app | 0, 0 |
| runner, `70a807fc0` (job 1) | ruff over the changed Python files | package files 0; the two test files as before the merge (`test_mfa_stepup_gates_2490.py` 30 F811 of its fixture imports, the same on `b0310cbcc`) |
| runner, `70a807fc0` (job 1) | `test_automation_parse_action_char_2480` (the answers) / `test_automation_text` / `test_health_report_char_2450` / `test_i18n_backend_2490b` | 5151 / 6 / 2 / 13 passed, 0 failed |
| runner, `70a807fc0` (job 1) | the browser specs that hold "מתוך" in the gate's classes: preview, 38 files on three widths (with `unit-protected-switches`) | 1174 passed, 739 skipped, 0 failed |
| runner, `70a807fc0` (job 1) | preview, the 17 one-worker files on three widths; `evidence-ha-history`, `evidence-wiskey-embed-phone`, `evidence-nvr-cameras` on their projects | 494 passed, 156 skipped, **1 failed** (`evidence-invrest-polish` tablet, above); 2 + 22 skipped; 10 passed, **1 failed** (above) |
| runner, `70a807fc0` (job 1) | the six pixel specs of `dae39e94e` with the eight conflicted baselines (desktop, phone, no `-u`) | 85 passed, 5 skipped, 0 failed |
| runner, `70a807fc0` (job 1) | dev class: 10 files on their projects | 81 + 55 + 8 + 14 + 60 = 218 passed, 3 skipped, 0 failed |
| runner, `70a807fc0` (job 1) | fixture `evidence-wiskey-people` (group wiskey, desktop) | 7 passed, 3 skipped, PASS |
| runner, `8936e62a2` (job 2) | `lint_backend.py --gate`; `test_shift_auto_2670`; `test_gate_always_run` | 0 findings; 54 passed; 19 passed |
| runner, `8936e62a2` (job 2) | `evidence-invrest-polish`, `evidence-nvr-cameras`, `evidence-security-r1`, `evidence-evidence-links-2680` (fresh public bundle), `evidence-wall-retry-2660` (and its two tests x3) | 14 + 11 + 36 + 30 + 84 (+ 12) passed, 0 failed |
| runner, `b0310cbcc` (job 2, red) | `evidence-invrest-polish` "one case" tablet; the wall's two tests | 1 failed (894 against 769); 4 passed |
| runner, `bead3c385` | `lint_backend.py --gate` | 0 findings (ruff is not installed on the PC: NOT_RUN there) |
| PC, `bead3c385` (the final tree) | `test_gate_always_run` / `test_mfa_stepup_gates_2490` / `test_get_routes_read_conn` / `test_support_window_2670` | 19 / 21 / 792 / 70 passed, 0 failed |

**What still stands before 2.67's full release gate** (none of it is a test red of the merged tree):
1. The version bump to 2.67.0, the CHANGELOG section, and the rebuild of `smplwise_vms/www` and `smplwise_vms/www-public`
   (`npm run build:addon`): until then `test_release_check` fails on the build stamp and `evidence-evidence-links-2680`'s recipient
   tests fail on the committed public bundle (both proven above to be only that).
2. Registry lines the train's agents proposed and did not write (`management/*.json` is the lead's): the three rows of section 10,
   SUPPORT-WINDOW-READCONN-2670 (sections 11-12), DEVICES-LIVE-REDS-2670 (merged here, `3a7d01735`), and this section's train evidence.
3. REPORT-MORE-2670's change note (section 7), and DEVICES-LIVE-REDS-2670's open questions (its note; its specs skip in the gate).
4. Load: `evidence-wall-retry-2660` :214 measures a 350 ms spread and failed only on a runner at load 10-12; the gate runs it with
   its own workers, a retry of a flaky test is the gate's.

NOT_RUN: the whole backend suite, the whole browser suite and the release gate (the lead's); a device, Home Assistant or site.

## 14. Release prep: 2.67.0, the registry, the UI rebuild (16.12)

Made by the release agent in `C:\cloude\wt-release-2670` (local branch `rel/2670`, cut from `origin/release/2670-all` at `6696a14fd`;
`frontend\node_modules` is a junction to the main checkout, removed only with `cmd /c rmdir`).

### 14.1 Version and CHANGELOG (`3843657fd`)
2.67.0 in `config.yaml`, the Dockerfile label and the backend `__version__`; `contracts/API_INVENTORY.md` regenerated (2066 routes, only
the version line changed). The CHANGELOG section is written from the change notes of every row of sections 1 and 10-13, Hebrew and
English, row names left out, security items in neutral words; the new automatic sending (shift summary, camera viewing report) and the
evidence link are said to be off by default; the 2.66.0 release fixes of section 13 are not listed again (they shipped in 2.66.0);
DEVICES-LIVE-REDS-2670 (tests only) and PROOF-WEAKER-COUNT-2670 (no code) have no line; the case page's link card order (`23f00b8ef`)
is part of the evidence link's line. The What's new card reads 21 items (11 new, 4 improved, 6 fixed), none cut by its caps.
PC: `test_whats_new_2640`, `test_release_notes_marker`, `test_version` 66 passed.

### 14.2 Registry (`3843657fd`)
As REVIEW: PERSON-VALIDUNTIL-2670 (`69d2586d6`), PROOF-WEAKER-COUNT-2670 (`99ce14fda`), WIRE-NULL-TIMES-2670 (`9ef4904a0`),
SUPPORT-WINDOW-READCONN-2670 (phase PILOT, `dbcd60573`), DEVICES-LIVE-REDS-2670 (`2c492d4a5`, merge `3a7d01735`), each with one
requirement and one catalog record (NOT_RUN as a record; the branch runs are in the task evidence). Follow-ups as BACKLOG:
STUDIO-ROOM-OCCLUDE (the tablet room focus: the camera does not come closer than the walls allow, or the walls around the focused room
are cut away) and DEVICES-MOCK-VIEWPORTS (tablet and phone for `evidence-devices` in the mocked fixture group). REPORT-MORE-2670's
evidence records its change note (`5b6464cdf`); RELEASE-2670-ALL brought up to section 13. `scripts/project_status.py --write` PASS
(984 tasks, 1100 requirements), the views back to LF.

REPORT-MORE-2670's change note (section 7) is in the repository since `5b6464cdf` (written by the lead from the row's draft). The two
row jobs of the next-step list: WALL-MORE-2670 `wm2670b` part 2 green (player specs 45 passed, 12 skipped; wall pixel specs 20 passed,
34 skipped; part 1 before it: retry 84 passed, walls 390 passed); SHIFT-SCOPE-LIMIT-2670's runner job red first on the old code, then
green on the branch and on its merges into `release/2670-all` and `pilot/ALARM-STATS-2670` (`~/work/SHIFT-SCOPE-LIMIT-2670-out/log.txt`).

### 14.3 UI rebuild on the runner (job `~/work/rel2670b.sh` through `slotc`, at `3843657fd`)

| check | result |
|---|---|
| `npm run build:addon` (tsc app, the app and public builds, source maps archived, build stamp) | rc 0; stamp version 2.67.0, 2353 input files, sha256 `2e63c5753f57`; shell cache `arx-shell-2.67.0`; 430 source maps moved to the runner's archive, none shipped |
| the tree after the build | 811 changed files, all under `smplwise_vms/www` and `smplwise_vms/www-public` (563 files in the two folders); nothing else |
| bundle budget (`--enforce` on `www`) | OK |
| tsc tests / tsc scripts / eslint src | 0 / 0 / 0 |
| phone skip list; unused exports | ok (28 files); OK, no export outside the baseline |
| `count_forms_check` | 50,311 texts, 0 findings |
| i18n report | keptLiterals 951 (= the ratchet), hard-coded 0, missing 20 (as 2.66) |
| `lint_backend.py --gate` | 0 findings (ruff 0.17.5) |
| `selftest_gate.py` | SELFTEST PASSED |
| `engine_sync.py check` | the installed gate tooling matches the tree (engine sha256 `3edaeb44aa52`) |
| `release_check.py` | ready but for the tag (and the green-gate warning, required at `--tag`) |
| `test_release_check`, `test_gate_always_run` | 22 passed, 0 failed |
| `evidence-evidence-links-2680` with the committed public bundle, desktop / tablet / mobile, `--retries=0` | 30 passed, 0 failed (the 9 recipient tests of section 13 close) |

The two folders were copied to the PC (archive sha256 equal on both machines) and committed as the rebuild commit; the PC's
`release_check.py` on that tree: the shell cache and the build stamp match this checkout's sources; ready but for the tag. The runner's
worktree is checked against the pushed commit before the gate and then removed.

### 14.4 Release gate
Command: `~/gate2/release_gate2.sh release/2670-all --full` (`GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10`) after `~/gate_clean.sh`,
with `~/.gate-pending` held by the release agent (no new slotc job starts; no WisKey run beside a gate). Status
`~/smplwise-results/gate_status.json`; report `~/smplwise-results/gate_release-2670-all_<sha>.json` and `.gate2.md`.

| Run | Commit | Kind | Started / ended (UTC) | Result |
|---|---|---|---|---|
| run2670r1 | `c6ab850ad` | full | 10:13:20 / - | **aborted**: the runner went down at about 12:31 and came back at 16:24 with a new boot. Read-only inquiry: the journal of the previous boot ends at 12:31:09 with no OOM, panic, watchdog, thermal or machine-check line (the last kernel lines are docker's at 10:17, no warning after 11:30); `last -x` has no shutdown record; no pstore entry from that day; the cleanup sampler saw 7.7 GB available at 12:30:02. A hard freeze or a power cut; not memory, so the workers stay as they were. Cleanup: the run's gate_holder / runner_queue records released, `gate_status.json` set to `aborted` with that explanation, the old `~/.gate-pending` removed |
| run2670r2 | `c6ab850ad` | full (anchor) | 16:30:05 / 19:36:23 (186 min) | **FAIL**, 0 hard failures, 7 test failures in three groups, 3 flaky (passed on retry), 0 quarantined. Backend 50,658 passed / 0 failed / 2 flaky; preview 31,095 / 5; dev 1,193 / 0; fixture 323 / 0 / 1 flaky; pixel 538 / 2; visual 72 / 0; requirements, tsc, build, static checks (3), release_check, add-on build: all passed |

Flaky in run2670r2 (each failed once and passed when run again alone; the three test files did not change in 2.67): `evidence-arx-second-factor.spec.ts:90` [desktop],
`test_bridge_cast_policy::test_an_origin_not_heard_of_for_too_long_counts_as_unknown`,
`test_recdb_card_2600::test_recordings_by_camera_cache_fresh_and_estimate`.
The two backend tests' product code did not change in 2.67. The second-factor spec drives the local sign-in, which SUPPORT-WINDOW-2670
did change (`auth.py`, `services/local_identity.py`, `frontend/src/arx/local-auth.ts`, `arx-login.ts`); its failure was `sw-app` not
visible within 5 s after the sign-in (a 24 s test under the full run's load), and it passed alone. It did not run in run2670r3 (not
selected). Kept under watch: a second failure of it is examined, not retried.

The seven failures, each failed again alone; all three groups are stale expectations of 2.67 rows, none a product defect:

| Spec | Projects | What it saw | Class | Fix |
|---|---|---|---|---|
| `evidence-alarm.spec.ts:101` (CR-010: the alarm screen, its management and the NVR are pages of one Settings section) | desktop, tablet, mobile | the security settings tab list ends with a ninth tab, "מסירת תיק בקישור" | stale test. EVIDENCE-LINK-2680 adds the hand-over-by-link tab, always offered to a system administrator because it holds the module switch; its own commit `8936e62a2` updated the same list in `evidence-nvr-cameras` and `evidence-security-r1` and missed this third copy | `0a95fe05a`: the expected list gains the tab (test only) |
| `evidence-public-ui5.spec.ts:224` (the bundle stays within the 62 KB gzip budget) | desktop, mobile | 69,576 B against the ticket page's 63,488 B | stale test. What was added: the evidence recipient page (`#e.<token>`, EVIDENCE-LINK-2680) - `evidence-page-*.js` + `.css`, a lazy chunk the public page fetches only on an evidence link (`main.ts` `import('./evidence/evidence-page')` when `boot.mode === 'evidence'`). The ticket page itself grew by the loader only. The row gave the chunk its own bucket and a 14 KB cap in the twin guard `unit-public-ticket.spec.ts` (`6c5016eb3`: evidence page 13,205 B; the ticket page 56,123 B with the loader) but not in this guard, which counted the chunk into the ticket page. Measured on the PC on the committed `www-public` (Python gzip -9, close to the test's method): the ticket page's files without the evidence chunk 55,831 B, the evidence chunk + stylesheet 12,805 B | `0a95fe05a`: the same `evidence-(page|text|logic)` bucket and 14 KB cap as the unit guard; **the 62 KB ticket page budget is unchanged** (test only). Decision: the recipient page is a real 2.67 feature; it is lazy and never fetched on a ticket link, so it is budgeted on its own, as every other lazy page of the public bundle (RFQ, portal, consent, document, arrival, languages) |
| `pixel-wiskey-messaging.spec.ts:155` (the bulk dialog: form, confirmation, run, result table) | desktop, mobile | 207 px (ratio 0.01) on `msg-bulk-results`: the result line reads "נשלח ל־1 · 3 הודעות לא נשלחו" where the baseline read "נשלח ל־1 · 3 לא נשלחו" | stale baseline. COUNT-NOUNS-2670 makes a bare count name what it counts; the other three screenshots of the test (form, confirmation, run) and every other test of the spec match | baselines refreshed on the runner (job `~/work/r2670p.sh`: the spec without `-u`, `--update-snapshots=changed` on this test only, then the whole spec verified without `-u`; the diff looked at first). Results below |

The pixel refresh (job `~/work/r2670p.sh` at `0a95fe05a`, the runner's own worktree, `vite build` + `vite preview` as the gate,
desktop + mobile, `--workers=2 --retries=0`, nice 19, while `~/.gate-pending` was held and no gate ran):

| Step | Result |
|---|---|
| (a) the spec without `-u` | 16 passed, 2 failed - the bulk dialog test, 207 px (ratio 0.01) on desktop and on mobile, as in the gate |
| diff looked at | desktop 1440 and mobile 390: the only strong difference is the result line, "נשלח ל־1 · 3 לא נשלחו" -> "נשלח ל־1 · 3 הודעות לא נשלחו" (`msg.bulk_failed`, COUNT-NOUNS-2670 `86cb84518`) |
| (b) `--update-snapshots=changed` on the bulk dialog test only | 2 passed; two files changed: `msg-bulk-results-1440-desktop-linux.png`, `msg-bulk-results-390-mobile-linux.png` (form, confirmation and run screenshots untouched) |
| (c) the whole spec without `-u` | **18 passed** |

| Run | Commit | Kind | Started / ended (UTC) | Result |
|---|---|---|---|---|
| run2670r3 | `3d0a9a454` | targeted, `--after ~/smplwise-results/gate_release-2670-all_c6ab850ad.json` (run2670r2, a completed full run: CD5-01; the anchor 2 commits and 0 product source files behind) | 19:51:23 / 20:03:18 (11 min) | **PASS**: 0 hard failures, 0 test failures, 0 flaky, 0 quarantined. Selection: backend 172 of 1,336 files, frontend 54 of 1,571 specs. Backend 4,607 passed; preview 1,016; dev 18; pixel 18; fixture 1; requirements, tsc, build, static checks (3), backend lint (0 findings), release_check (ready but for the tag), add-on build: all passed. The three fixed groups ran and passed: `evidence-alarm.spec.ts:101` on desktop, tablet and mobile, `evidence-public-ui5.spec.ts:224` on desktop and mobile, `pixel-wiskey-messaging.spec.ts:155` on desktop and mobile |

Published on 16.12 at 22:08 (+02:00) from the release commit `137fa9ffc` (docs and registry only after `3d0a9a454`): tag `v2.67.0`,
`main` `fca8e8c13` and `addon` `0e8cf1cd0` in one atomic push (`publish_2670.sh`, the 2.66 script with the version and the worktree
changed; its secret scan found only the Supervisor's own network constants `172.30.32.0/23`, already in `main`). INBOX line `arx-2.67.0-released`; release notes in the
private planning folder. `~/.gate-pending` was held by the release agent from run2670r2 to the publish; then `~/work/rel2670.closed`
(the signal a queued WisKey acceptance waits for). No install, no restart.
