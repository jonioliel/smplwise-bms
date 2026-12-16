# RELEASE-2660-ALL - 2.66.0

## State and next step (16.12, 04:00) - NOT published

**Stands:** the full release gate `run2660r1` at `2694ab969` is RED (188 min, exit 1): 92 failures the gate calls probably real, 5 flaky that
passed alone, 0 run faults. Nearly all of them come from one cause - TEXTS-FLAKES-2660's count forms (a count of one written in the form of
one, two in the Hebrew dual) against tests that no row ran after the merge - plus one product text defect of the same change, two registry
items and one step-up listing question (section 5). One fix was made (`a69ea141a`, the handover spec, test only); the rest is more than a small
release fix, so the train stops here: no tag, no main, no addon, no INBOX line, no install. Next: a follow-up fix row (section 5.3), then a
targeted re-run `release_gate2.sh release/2660-all --after ~/smplwise-results/gate_release-2660-all_2694ab969.json`.

## State and next step (15.12, night; kept for the record)

**Stands:** eight rows in the train, the version bump and the CHANGELOG section, pushed to `release/2660-all`. Next: the UI rebuild on the
runner (`npm run build:addon`, committed as the release commit), the gate engine of this tree installed on the runner (GATE-REDS-2660 changes
`scripts/gate/release_gate.py`), then ONE full release gate (the way of 2.64.1: `~/gate2/release_gate2.sh release/2660-all --full`,
`GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10`, after `~/gate_clean.sh`, >= 40 GB free, no WisKey run). Green: tag `v2.66.0`, main, addon, INBOX
line (standing approval). No install anywhere, no restart.

Branch `release/2660-all`, cut from `release/2650-all` (`55b59b514`, = v2.64.1 + REPORT-UPTIME-2650). Worktree `C:\cloude\wt-release-2660`,
local branch `rel/2660` (`frontend\node_modules` is a junction, removed only with `cmd /c rmdir`); until 15.12 evening the train was built in
`C:\cloude\wt-train-2660` (`train/2660-all`). Version 2.65 is not published: the WisKey package follows in a later version. No migration (the
last one stays `0239`), no bridge change, no change of `frontend/package.json` dependencies or the lock file.

## 1. Contents

| # | row | head | merge | what |
|---|---|---|---|---|
| 0 | `REPORT-UPTIME-2650` (via `release/2650-all`) | `6b2f47908` | `d3dc6e24c` | The monthly report counts a recorder's outage for its cameras; quiet notices and short silences of before 2.64.1 stay on the recorder's row |
| 1 | `HARDEN-2660` | `bf81473f6` | `9ee907eca` | One HTTP parser in every configuration (setting text), base image packages upgraded, a generic client name for the upstream check |
| 2 | `CLEAN-TEXT-2660` | `6a24c5d35` | `a25267223` | Small text-safety fixes (browser family words, whole secrets out of logs and stored text) |
| 3 | `TEXTS-FLAKES-2660` | `760979bc5` | `f0194e3a3` (+ `4ee71dd5c`) | Counted texts read right for one (and two in Hebrew), Latin ligatures in the Hebrew PDFs, tests that failed once |
| 4 | `REPORTS-ACCESS-2660` | `aacb8fd3b` | `562e6ab01` | The short handover report card; the recording certificates for building-report readers, refused with a denied camera |
| 5 | `REPORTS-SCOPE-2660` | `96e2a86ca` | `d01438353` | The recording lists follow the reader's camera scope |
| 6 | `WALL-FOLLOWUPS-2660` | `ab091d76c` | `8792284db` | Wall screens: growing waits for a silent camera, the alert tile's picture, the rotation hint, the banner, the kiosk header |
| 7 | `GATE-REDS-2660` | `4c2bfa6f4` | `ee32004fe` | Specs red on v2.64.1, the flaky tests of gate 2641r1 (with the header first-paint product fix), the gate's one-project rule |

Merges 1-6, `4ee71dd5c`, `81fef6760` (crash guard test reads one crash in the form of one) and the registry commits were made in
`wt-train-2660`; merge 7, the version and the CHANGELOG here. Merge 7 had one conflict: `frontend/tests/evidence-devices-tiles.spec.ts`, the old
bulk-safe test that TEXTS-FLAKES had touched; GATE-REDS replaces it by the protected-switches test (its merge notes), taken whole. The count
texts of that test were checked against the merged catalogue ("להגן על 3 מתגים?", "2 מתגים ייכללו": no dual for this word).

## 2. Version and CHANGELOG

`0be5ae4c3`: 2.66.0 in `config.yaml`, the Dockerfile label and the backend `__version__`; `contracts/API_INVENTORY.md` regenerated (2046 routes,
only the version line changed). The section is written from the eight change notes, both languages, row names left out, security items in
neutral words; REPORTS-ACCESS's line does not say the denied camera is handled everywhere, REPORTS-SCOPE's line says where it is. The What's new
card reads it: 16 items (7 improved, 9 fixed), nothing cut.

## 3. Checks before the gate

| check | tree | result |
|---|---|---|
| PC, the train's backend test files in six batches (train agent) | `8792284db` (+ `81fef6760`) | 856 passed, 6 skipped; the 4 failures fixed or explained (registry evidence) |
| PC, tsc app/tests/scripts, eslint src, vite build, bundle budget, i18n report (keptLiterals 950), count forms, design ratchet, wire types (train agent) | `2b7c36ac1` | 0 / OK each; entry gzip 673,470 B against 699,000 |
| PC, the unit lane | - | NOT_RUN on the PC (the sparse worktree could not load it); the release gate runs it |
| PC, `test_f3a_doorwin_dw03_295`, `test_version`, `test_plan_versions` | `ee32004fe` + version | 12 passed |
| PC, `test_whats_new_2640`, `test_release_notes_marker` | `0be5ae4c3` | 65 passed |
| runner, GATE-REDS proof runs | see section 4 | |

## 4. GATE-REDS-2660: the two open proof runs, and what stays red

- `gr2660-base2` (v2.64.1, `a7d31bcfc`), `evidence-devices` on tablet and phone: 66 passed, 10 failed, 10 skipped. The same reds as on the branch
  (the phone's bottom bar 7 instead of 6, the phone's select, the tablet density, the home widgets, ...), so they are older than this train.
- Own copy of `gr2660-fix7` (`~/work/rel2660j.sh`, 4c2bfa6f4, `GO2RTC_URL` set): build 0, tsc tests 0; `evidence-plan-studio-4` serial 6 passed,
  3 failed, 4 skipped, 29 not run; without serial 24 passed, 13 failed, 5 skipped. Red on v2.64.1 as well (first test, 3 of 3).
- Both specs skip themselves in the release gate (no `SW_LIVE`) and did not fail in gate 2641r1, so they do not hold back 2.66 (the lead's rule).
  Follow-up row `DEVICES-LIVE-REDS-2670` (the lead's); plan studio 4 is proposed for the same row.

## 5. Release gate

Before it: the UI rebuilt on the runner at `ff7964782` and committed as `2694ab969` (entry 673,464 B gzip against 699,000, no source map, tsc
tests/scripts 0, eslint src 0, phone skip list ok, selftest_gate SELFTEST PASSED, release_check ready but for the tag; index tree equal to the
runner's). The gate engine of this tree installed on the runner (`engine_sync install --suffix .bak_2660`, 4 files; check: matches
`2694ab969`). `~/gate_clean.sh`, 97-105 GB free. The gate waited for two WisKey runs in the runner queue (the second started 5 s after the
first ended; launcher `~/work/r2660g3.sh` took the queue with a 1 s poll) and started at 22:36:56 UTC with no WisKey run, no agent browser.

### 5.1 Run `run2660r1` at `2694ab969` (full tier, base v2.64.1, 3 backend shards, 10 Playwright slots): FAIL in 188 min

| lane | passed | failed | flaky |
|---|---|---|---|
| backend (ruff 0 findings) | 50,195 | 61 | 4 |
| preview (Playwright, three projects) | 30,681 | 11 | 1 |
| pixel | 506 | 20 | 0 |
| dev 1,193 / fixture 324 / visual 72 / requirements, tsc, build, fe_static 3, release_check, addon_build | all | 0 | 0 |

Two phases were late by machine load (max load 41); the gate calls them run faults, not product bugs.

### 5.2 Every failure and its cause

| # | tests | failed | cause | side |
|---|---|---|---|---|
| 1 | `evidence-site-handover-2640` 145, 169 (3 projects) | 6 | the notes read "מצלמה אחת מושבתת ..." / "פריט אחד ..."; the spec looked for the digit 1 | test - fixed in `a69ea141a` (PC 20 passed, 1 skipped) |
| 2 | `test_automation_parse_action_char_2480` | 56 | the recorded answers say "(1 ענפים)"; the product now says "(ענף אחד)" | test - re-record the characterisation |
| 3 | `test_automation_text::test_every_seed_item_has_its_golden_sentence` | 1 | `automation.door_blink`: "חזור פעמיים" (dual) against the golden "חזור 2 פעמים" | test - golden sentence |
| 4 | `test_health_report_char_2450::test_health_report_build_is_characterised` | 1 | the characterised `default_no_probe` checks differ (the gate log cuts the diff; the cause is not confirmed, most likely the count forms) | test - re-record after a look |
| 5 | `evidence-wiskey-schedule-writes` 147 (desktop, mobile) | 2 | "לוח זמנים אחד בקובץ · 0 בשם שכבר קיים"; the spec looked for "1" | test |
| 6 | `unit-devices-tiles` 131 (3 projects) | 3 | "1 לא זמין" against the pattern "1 לא זמינים" | test |
| 7 | pixel: `pixel-access-events` 4, `pixel-audit30g-video` 8, `pixel-access-s12` 2, `pixel-onboarding-2530` 2, `pixel-round4-leftovers-2390` 2, `pixel-wiskey-schedule-writes` 2 | 20 | small diffs (46-413 px, ratio 0.01), failed again alone; most likely the count words of the screens (the diff images were not kept, not confirmed by eye) | baselines - refresh on the runner, then review |
| 8 | `test_readiness_96::test_a_demo_runs_on_a_separate_database_and_leaves_the_real_one_untouched` | 1 | the readiness line `cameras.connected_summary` "{online} מתוך {total} מצלמות מחוברות." with total 1 now reads "1 מתוך מצלמה אחת מחוברת." - the one-form rewrite hits the second count of an "X מתוך N" sentence | **product** - a visible Hebrew text defect of TEXTS-FLAKES-2660 |
| 9 | `test_gate_always_run::test_every_package_scanner_is_listed_or_reviewed` | 1 | TEXTS-FLAKES-2660's new `test_count_forms_2660.py` and `test_pdf_ligatures_2660.py` walk the package but are not on `gate_always_run.json` | registry |
| 10 | `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed` | 1 | `POST /recording-proof/check` now reaches `system.configure` (`routers.recording_proof._answer`, changed by REPORTS-SCOPE-2660 `9ac60f601`) and is neither step-up gated nor listed with a reason | security review - gate it or list it with a reason |

Flaky (failed in the full run, passed alone): `test_provision_sec2590` (2), `test_water_meters_s1` (1), `test_door_automation_295` (1),
`evidence-frigate-ui` 380 tablet (1). The engine counts them as flaky, not as failures.

### 5.3 What the follow-up needs (proposed, the lead's decision)

One fix row on top of `release/2660-all` (`a69ea141a`): the product fix of item 8 (the one-form rewrite must not touch the total of an "X מתוך N"
sentence, or the sentence is reworded) with a count-forms case; items 2-6 re-recorded / updated; item 9 two lines in `gate_always_run.json`;
item 10 decided by review (step-up on the route, or a listed reason); item 7 baselines refreshed on the runner and the 20 shots looked at.
Then the targeted re-run with `--after` on this report. The release agent stopped at one fix by the train's rule (at most two small fixes),
because the rest holds a product change and a security decision.

## 6. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`) and its CHANGELOG lines by hand. An installation goes back to 2.64.1 with the
backup whose note reads "before upgrade 2.64.1 -> 2.66.0"; there is no migration to undo (REPORT-UPTIME-2650's internal marker row stays in the settings table;
2.64.1 does not read it).
