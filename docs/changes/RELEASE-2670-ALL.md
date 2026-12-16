# RELEASE-2670-ALL - 2.67, the version after 2.66

Prepared on 2026-12-15 and the night after. Branch `release/2670-all` (local `train/2670-all`, worktree `C:\cloude\wt-train-2670`;
`frontend\node_modules` is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `release/2660-all` at
`2b7c36ac1`; the 2.66.0 release (`2694ab969`, then `a69ea141a`) was merged in later. Nine rows merged with `--no-ff`. The night's merges were made in a
second, detached worktree of the same repository (`C:\cloude\wt-train-2670-m`, removed at the end) so that the PC checks running in the
first one were not disturbed. No install, no site or device contact.

## State and next step

**State: the nine rows and 2.66.0 are merged, the migrations are contiguous (0240-0242), the registry is written; the PC checks are done
(section 4: every failure found was fixed on the train and run again green); the runner's targeted checks of the head are queued behind
the 2.66 release gate (section 5). Not tagged, not published, no release gate yet.**

Next step:
1. Read the runner job `tr2670b` (section 5) when it has run; fix on the train what it finds.
2. The rows' own jobs that still wait on the runner: WALL-MORE-2670's player and wall pixel specs (`wm2670b`, result
   `~/work/WALL-MORE-2670-result.txt`) and SHIFT-SCOPE-LIMIT-2670's checks (`~/work/SHIFT-SCOPE-LIMIT-2670-out/log.txt`).
3. The version bump to 2.67.0, the CHANGELOG section, the UI rebuild of `smplwise_vms/www` and ONE full release gate (the lead's).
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
