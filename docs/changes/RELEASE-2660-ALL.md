# RELEASE-2660-ALL - 2.66.0

## State (16.12, 08:50) - published as v2.66.0

**Stands:** released as `v2.66.0` under the owner's standing approval (tag, main, addon, INBOX line); no installation anywhere, no restart.
Four gate runs (section 5): `run2660r1` full at `2694ab969` red (TEXTS-FLAKES-2660's count forms against unrun tests, one product text
defect), fixed by RELEASE-2660-FIX (section 5.4); `run2660r2` targeted at `dae39e94e` red (one more count expectation; the UI bundle not
rebuilt after the product fix); `run2660r3` full at `0eef672ad` red by one test expectation of the corrected wording; `run2660r4` targeted
at `4a609e1a1` green. The gated commit is `4a609e1a1`; the release commit (this record and the registry) adds docs and management only.
`release/2660-all` goes into the 2.67 train, which may carry the same "מתוך" defect.

## State and next step (16.12, 04:00; kept for the record) - not published at that time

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

### 5.4 RELEASE-2660-FIX (the lead's decision, 16.12 night; not counted as the train's second small fix)

Commits on `release/2660-all`: `d2a8d9708` (product), `45cbc445f` (recordings, expectations, registry), `dae39e94e` (pixel baselines),
`895701a5f` (the second expectation of the import test, found by the targeted run), `0eef672ad` (the UI rebuilt at `895701a5f`), `4a609e1a1` (two expectations that wrote the total after "מתוך" in the form
of one, found by the full run run2660r3).

- **Item 8, product:** a number right after "מתוך" is a total, not a count of the words after it. Both count-form twins
  (`frontend/src/i18n/count-form.ts` `TOTAL`, `smplwise/count_form.py` `_TOTAL`) leave such a number and the words after it as written, so
  "{online} מתוך {total} מצלמות מחוברות." with 1 and 1 reads "1 מתוך 1 מצלמות מחוברות." again (as in 2.64.1). The English fraction
  "{a}/{n} cameras" keeps its plural the same way. `services/storage.py` line 221 is back to the 2.64.1 text (its f-string reworded the
  total). Every caller of the count forms with "מתוך", "ומתוך", "/" or "of" before a number was searched: the catalogue texts go through the
  two twins; the board screen and the public pages use `format/count-one.ts`, which has no such template. Nine shared cases were added to
  `contracts/count_forms_cases.json` (with and without "מתוך", a count before "מתוך" still takes the form of one, the English fraction); the
  catalogue guard `count_forms_check.mjs` and `test_count_forms_2660.py` skip a 1 after "מתוך", and the storage f-string is listed with
  its reason. PC: `unit-count-forms-2660` 6 passed; `count_forms_check` 49,767 texts, 0 findings, word lists in sync.
- **Items 2-4, recordings:** `automation_parse_action_char_2480.json`: 56 of 5,150 answers re-recorded, key `result` only. Each changed
  case was replayed with the count forms switched off (`count_form._small` -> 0) and then gave exactly its old recorded answer, so the
  count words are the only change. `sentences_golden.json`: only `door_blink` ("חזור פעמיים"). `health_report_char_2450.json`: the full
  diff was opened; 7 detail lines, all count wording ("# גיבויים" -> "גיבוי אחד" x5, "# קריסות ביממה" -> "קריסה אחת ביממה" x2).
- **Items 5-6, expectations:** `evidence-wiskey-schedule-writes` 147 "לוח זמנים אחד בקובץ" and, found by the targeted run, the
  confirmation note "יובא לוח זמנים אחד" (line 156; the full run stopped at the first expectation); `unit-devices-tiles` 147
  "1 לא זמין". Only the expected wording changed; no expectation was removed or loosened. PC, both files, three projects: 47 passed,
  16 skipped.
  Found by the full run run2660r3: `unit-protected-switches` 74 expected "1 מתוך מתג אחד · 0 מוגנים" - the wording item 8 corrected
  (TEXTS-FLAKES-2660 wrote the test after its own output) - and now reads "1 מתוך 1 מתגים · 0 מוגנים", as 2.64.1 did; the same
  expectation in the live-only `evidence-editor-move` 849 (skipped by the gate) reads "1 מתוך 1 אזורים לא עודכנו", which the
  count-form function gives for the editor's template with 1 and 1. A search of every test tree for "מתוך" before a form of one or a
  dual finds no other (`4a609e1a1`; PC: `unit-protected-switches`, three projects, 48 passed).
- **Item 9, registry:** `test_count_forms_2660.py` and `test_pdf_ligatures_2660.py` are on `tests/gate_always_run.json` with their reason.
- **Item 10, `POST /recording-proof/check` (decision):** the route calls `require(conn, principal, MANAGE, INSTALLATION)` first, which
  is `system.configure`; `rbac.require()` calls `step_up.on_grant()` for every gated permission, so the route is already step-up gated
  like every other `system.configure` write (step-up stays off by default, on only where the owner turned it on). It then runs one
  recorder check (`rp.check_now`) and answers. The new reference the ratchet saw is `routers.recording_proof._answer` (REPORTS-SCOPE-2660
  `9ac60f601`): `denied_cameras(conn, principal, MANAGE, REPORTS)` filters the answer after the gated require and writes nothing. It is
  listed in `AFTER_REQUIRE` of `test_mfa_stepup_gates_2490.py` with that reason; no route was added and no guard was removed.
- **Item 7, pixel:** refreshed on the runner only (`~/work/rel2660pix.sh` at `45cbc445f`): (a) the six spec files without `-u`: 20 failed,
  65 passed, 50 skipped, every expected / actual / diff picture kept; (b) `--update-snapshots=changed`: 21 files (the onboarding checklist
  test holds a light and a dark shot; the dark one was compared old against new by hand); (c) verify without `-u`: 85 passed, 0 failed.
  Each of the 21 changed regions was looked at: one text line each (two lines in the calendars list), count wording only - "1 אירועים
  פעילים" -> "אירוע אחד פעיל", "1 שניות" -> "שנייה אחת", "1 ממתינות" -> "1 ממתינה", "תואמים" -> "תואם", "1 חסמים" -> "חסם אחד", and the
  two catalogue texts TEXTS-FLAKES-2660 reworded ("המערכת מצאה 3 פריטים שממתינים ...", "אנשים עם לוח זמנים אישי"). No layout, colour or
  size change.
- PC backend: the eight changed backend test files together, 5,312 passed, 0 failed.

### 5.5 Run `run2660r2` at `dae39e94e` (targeted, `--after` run2660r1, anchor run2660r1): FAIL in 41 min

| lane | passed | failed | flaky |
|---|---|---|---|
| backend (838 of 1,323 files; ruff 0 findings) | 24,639 | 1 | 0 |
| preview (256 specs, three projects) | 5,167 | 2 | 0 |
| pixel (the six mapped specs: the 20 refreshed shots pass) | 90 | 0 | 0 |
| dev 34 / fixture 55 / visual 72 / requirements, tsc, build, fe_static 3, addon_build | all | 0 | 0 |
| release_check | 0 | 1 | 0 |

Two causes, neither in the product: (1) `evidence-wiskey-schedule-writes` 147 (desktop, mobile; again alone) - the test's second count
expectation ("יובאו 1" -> "יובא לוח זמנים אחד"), hidden in the full run behind the first; fixed in `895701a5f` (PC: 47 passed, 16 skipped).
(2) `release_check` and `test_release_check::test_repository_is_release_consistent` - the shipped bundle was built from the sources of
`ff7964782` (stamp `4baad6f02e00`); RELEASE-2660-FIX changed `frontend/src`, and the release agent had not rebuilt the UI after it. The
release_check failure stopped the run early by the count-drop rule. Rebuilt on the runner at `895701a5f` and committed as `0eef672ad`
(`~/work/rel2660b.sh`): build-stamp 2,319 input files, sha256 `f2cb04614053` = the sources of the tree; entry gzip 673,500 B (budget OK);
0 source maps shipped; tsc tests 0 / scripts 0; eslint src 0; phone skip list ok; selftest_gate SELFTEST PASSED; release_check ready but for
the tag; 393 files under `www` / `www-public`, nothing else changed or left behind; the tree `0c9e101f2` equal on both machines. The lead
chose to go on to the next run and publish on a fully green one.

### 5.6 Run `run2660r3` at `0eef672ad` (FULL tier: run2660r2 stopped before its end, so the engine refused it as an anchor): FAIL in 184 min

| lane | passed | failed | flaky |
|---|---|---|---|
| backend (ruff 0 findings) | 50,269 | 0 | 0 |
| preview (Playwright, three projects) | 30,689 | 3 | 1 |
| pixel | 526 | 0 | 0 |
| dev 1,193 / fixture 324 / visual 72 / requirements, tsc, build, fe_static 3, release_check, addon_build | all | 0 | 0 |

The one failure: `unit-protected-switches` 74 (desktop, tablet, mobile; again alone) - a test-side expectation of the wording item 8
corrected (section 5.4), fixed in `4a609e1a1`. Run2660r1 could not see it (the product then wrote that wording) and run2660r2 stopped before
it. Flaky (failed in the full run, passed alone): `layout-noscroll-1366` 129 desktop (tickets-board at 1440x900). The release check and
`test_release_check` pass on the rebuilt bundle.

### 5.7 Run `run2660r4` at `4a609e1a1` (targeted, `--after` run2660r3, anchored on it: 1 commit, 0 product files behind): PASS in 11 min

| lane | passed | failed | flaky |
|---|---|---|---|
| backend (168 of 1,323 files: the security and permission suite, the core; ruff 0 findings) | 4,506 | 0 | 0 |
| preview (49 specs, three projects; `unit-protected-switches` 74 passes on all three) | 999 | 0 | 0 |
| dev 18 / fixture 1 / requirements, tsc, build, fe_static 3, release_check (ready but for the tag), addon_build | all | 0 | 0 |

Pixel and visual were not selected (no `frontend/src` change since `0eef672ad`). `test_release_check::test_repository_is_release_consistent`
passed in run2660r3 and run2660r4. The gated commit is `4a609e1a1`; after it only `docs/` and `management/` change (the release commit).

## 6. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`) and its CHANGELOG lines by hand. An installation goes back to 2.64.1 with the
backup whose note reads "before upgrade 2.64.1 -> 2.66.0"; there is no migration to undo (REPORT-UPTIME-2650's internal marker row stays in the settings table;
2.64.1 does not read it).
