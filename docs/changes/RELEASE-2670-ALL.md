# RELEASE-2670-ALL - 2.67, the version after 2.66

Prepared on 2026-12-15 and the night after. Branch `release/2670-all` (local `train/2670-all`, worktree `C:\cloude\wt-train-2670`;
`frontend\node_modules` is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `release/2660-all` at
`2b7c36ac1`; the 2.66.0 release (`2694ab969`) was merged in later. Nine rows merged with `--no-ff`. The night's merges were made in a
second, detached worktree of the same repository (`C:\cloude\wt-train-2670-m`, removed at the end) so that the PC checks running in the
first one were not disturbed. No install, no site or device contact.

## State and next step

**State: the nine rows and 2.66.0 are merged, the migrations are contiguous (0240-0242), the registry is written; the PC checks of the
first five rows are in section 4, the runner's targeted checks of the head in section 5. Not tagged, not published, no release gate yet.**

Next step:
1. Read the runner job `tr2670b` (section 5) and the PC's last steps (section 4) when they land; fix on the train what they find.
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

No head moved while the train was built (each was checked after a fetch before its merge and again before the push).

The other commits of the train:

| commit | what |
|---|---|
| `b3166f6af` | EVIDENCE-LINK's migration 0243 becomes 0240 (section 3) |
| `3fa2c6a05` | One SUPPORT-WINDOW text that COUNT-NOUNS's guard found on the merged tree (section 2) |
| `89ff05c30` | Registry: the first five rows and the train row (section 6) |
| `0b880875c` | Two page specs read COUNT-NOUNS's new texts (section 5) |
| `33cfa17d4` | Registry: rows 6-9, the train row brought up to date (section 6) |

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

All through `run_heavy.sh`, one job of mine at a time (script `checks.sh`, kept outside the repository), on the first five rows' tree
`0b880875c`. Python `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Node 24.21.0.

| batch | files | result |
|---|---|---|
| migrations | `test_migrations_263_upgrade`, `test_water_meters_s1::test_migration_numbers_contiguous`, `test_release_check`, `test_wiskey_s5_migration_upgrade`, `test_migrations`, `test_db_template` | 24 passed, **1 failed** (343 s): `test_release_check::test_repository_is_release_consistent`, only on its last check "shipped UI bundle built from these sources (www/build-stamp.json)"; every check before it passed, "migrations contiguous" included. The UI in `smplwise_vms/www` is rebuilt at the version bump; until then this fails on any tree whose frontend differs from the shipped build (2.66 itself had changed 128 frontend files since its build at `95599c178`) |
| evidence links | `test_evidence_link_2680`, `test_evidence_link_attacks_2680`, `test_janitor`, `test_router_sql_ratchet_2620` | 90 passed (887 s) |
| support window | `test_support_window_2670`, `test_audited_refusals_sa2_04`, `test_error_contract_inventory_2490`, `test_singletons_registered` | 78 passed (834 s) |
| shift and viewing | `test_shift_auto_2670`, `test_viewing_auto_2670`, `test_shift_handover_2640` | 127 passed (404 s) |
| reports | `test_report_more_2670`, `test_report_uptime_2650`, `test_monthly_report_email_2650`, `test_reports_scope_2660`, `test_reports_scope_delivery_2660` | 155 passed, 1 skipped (975 s) |
| texts | `test_count_nouns_2670`, `test_count_forms_2660`, `test_health_report_char_2450`, `test_recording_certificate_2650`, `test_recording_proof_review_2641`, `test_i18n_errors_en_2520` | 246 passed, 10 skipped (807 s) |
| shared | `test_backup`, `test_backup_sensitive`, `test_wire_drift_2550`, `test_routers_table_2440` | 65 passed (214 s) |
| frontend | tsc app, tests, scripts | 0, 0, 0 |
| frontend | eslint src | 0 |
| frontend | the unit lane (`playwright.unit.config.ts`, 2 workers), vite build, bundle budget | PENDING (running) |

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

**The train head `33cfa17d4`**, job `~/work/tr2670b_job.sh` inside `~/work/slotc.sh` (it replaced `tr2670_job.sh`, which never started
while the 2.66 release gate held the runner): build, tsc app and tests, eslint src, six unit specs of the rows, the two fixed specs, the
page specs of rows 1-5, the incidents and alarm specs of row 6 (with the page's older specs), the wall specs of row 9, all on desktop,
tablet and mobile with `--retries=0 --workers=2`, the bundle budget, and seven backend files of rows 6-8. Result
`~/work/RELEASE-2670-ALL-result.txt`, logs `~/work/tr2670-out/`.

PENDING (queued; it starts when the runner's gate is over).

## 6. Registry

Rows `SUPPORT-WINDOW-2670`, `SHIFT-AUTO-2670`, `EVIDENCE-LINK-2680`, `REPORT-MORE-2670`, `COUNT-NOUNS-2670` (`89ff05c30`) and
`ALARM-STATS-2670`, `INCIDENTS-SCOPE-LIMIT-2670`, `SHIFT-SCOPE-LIMIT-2670`, `WALL-MORE-2670` (`33cfa17d4`) as REVIEW with their merged head,
the merge and the runs their change notes record; `RELEASE-2670-ALL` IN_PROGRESS. One requirement and one acceptance test per row, every
catalog record NOT_RUN (the gate of this train is the proof); the new rows' catalog procedures name their new test files
(`test_alarm_stats_2670`, `unit-alarm-stats-2670`, `layout-alarm-queue-2670`, `layout-alarm-stats-2670`,
`test_incidents_scope_limit_2670` with 6 tests, `test_shift_scope_limit_2670` with 5) and the tests they changed.
`scripts/project_status.py --write`: PASS, 976 tasks, 1092 requirements; it writes its views with CRLF on Windows, so they were turned back
to LF before each commit.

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

- The results marked PENDING in sections 4 and 5.
- The change note of REPORT-MORE-2670 (section 7).
- The version bump, the CHANGELOG section, the UI rebuild of `smplwise_vms/www`, the release gate, the tag and the publish (the lead's).
- The owner's answers to the rows' open questions (each row's note); every new automatic action and the evidence link are off by default.
