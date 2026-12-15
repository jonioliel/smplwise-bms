# RELEASE-2660-ALL - 2.66.0

## State and next step (15.12, night)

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

Not run yet.

## 6. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`) and its CHANGELOG lines by hand. An installation goes back to 2.64.1 with the
backup whose note reads "before upgrade 2.64.1 -> 2.66.0"; there is no migration to undo (REPORT-UPTIME-2650's internal marker row stays in the settings table;
2.64.1 does not read it).
