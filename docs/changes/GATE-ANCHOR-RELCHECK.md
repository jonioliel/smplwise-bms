# GATE-ANCHOR-RELCHECK - a known release_check failure no longer disqualifies a full run as the anchor of a targeted re-run

Branch `pilot/GATE-ANCHOR-RELCHECK`, base `origin/release/2720-all` @ `bc0652bb2`. Gate tooling only (`scripts/gate/`), no product
code, no UI, no migration. Nothing was installed or run on the runner (a full gate was running there during this work).

## State and next step

- **State:** engine change, tests and self-test done on the workstation; security review "approved with fixes" - the blocking
  finding F1 and the recommended F2 / F5 are fixed in this branch (section "Review fixes"); branch pushed. Waiting for the merge and
  an engine install on an idle runner.
- **Next step (lead):** (1) a look at the review fixes; (2) merge into an engine train after the weekend (plan rule: engine changes only
  after the weekend, with a row and approval); (3) `engine_sync.py install` on an idle runner from the merged commit (section 7);
  (4) the runner commands of section 6.

## Review fixes (the security review of 18.12, REVIEW_GATE_ANCHOR_RELCHECK: "approved with fixes")

- **F1 (medium, blocking) - fixed.** A bundle-only diff (the rebuild between the first run and its targeted re-run) selected none
  of the backend tests that read the committed bundle (only `test_third_party_notices.py`, through `gate_always_run.json`), and the
  closed list's reasons said no test depends on the bundle. Now `select_tests.select()` (and so gate 2, which hands it the bundle
  paths: they are not `BUILD_ONLY`) selects, for ANY change under `smplwise_vms/www*` (`www`, `www-public`, `www-resident`, deleted
  files included): the reviewed list `BUNDLE_READERS` - the reviewer's four (`test_lovelace_card.py`, `test_font_licences.py`,
  `test_camera_viewfinder_policy.py`, `test_tickets_public_prefix.py`), `test_third_party_notices.py`, and five more that read the
  committed bundle of the checkout (`test_remote_access.py` no secret in the built UI, `test_tickets_public_server.py` and
  `test_tickets_s4_wiring.py` no public page inside `www`, `test_build_guards_2438.py` no shipped source map,
  `test_release_bundle_version_2520.py` the bundle row of release_check on this tree) - plus every test file whose text matches
  `BUNDLE_READ_RE` (`REPO|ROOT / "smplwise_vms" / "www...`, `.parents[N] / "www...`, `run_checks(` / `shipped_source_maps(` on
  `REPO|ROOT`), so a new reader in a branch is picked up from the checkout under test without an engine reinstall. Mapping in the
  selector, not `gate_always_run.json`: the extra files run only when the bundle changed, not in every selection run (the reviewer's
  bundle-only change list: 172 -> 184 backend files of 1372). A test file that builds a bundle in its own temp directory is not
  matched. Fail closed: gate 2 runs on the INSTALLED `select_tests` (`~/gate2/select_tests_v1.py`, a non-strict engine file); when
  that copy has no `BUNDLE_READERS` (older than this fix) and the diff touches `smplwise_vms/www*`, `gate2_select.select_gate2` (strict)
  runs the full backend and says why. The reasons in `gate_entry.RELCHECK_ANCHOR_NEUTRAL`, the module doc and
  this note now say which tests read the committed bundle and that they run again in the targeted run.
- **F2 (low) - documented** (section 9, item 4): the exemption also applies to an `--after` report that is itself a selection run.
- **F5 (info) - fixed:** `release_gate.release_check_record` also catches `RecursionError` (a checklist nested too deep is a
  `checklist_error`, the rule refuses it, instead of a crash of the release_check phase).
- F3, F4, F6: no change (as the review recommends; F4 is a separate task).

## 1. Root cause

`release_gate.py` runs `scripts/release_check.py` (a static check of the committed tree, seconds) in every run. When it fails, the
run carries two items: `release_check: scripts/release_check.py` FAIL, and - from the count-drop check, because `gate_baselines.json`
holds `release_check: 1` - `baseline: release_check` FAIL ("0 passed vs baseline 1"). `gate_entry.full_run_completed()` and
`after_run_completed()` treated EVERY `gate` / `baseline` / `requirements` FAIL as "the run stopped before its end". So a full run that
was red only because the committed UI bundle (`smplwise_vms/www`) had not been rebuilt yet could not anchor its own targeted
`--after` re-run: `release_gate2.sh` switched to the FULL tier (about 3 hours) unless the lead passed `--accept-no-anchor "<reason>"`.

The 2.71 first run (tr2710r1) is the case: its release_check failed because the committed `www` was still the 2.70 build (the
gate-speed analysis of 18.12, GATE-SPEED-ANALYSIS). The same train's release_check on the PC (`docs/changes/RELEASE-2710-TRAIN.md`,
the release_check row) shows the shape: exactly three checks red - `www/arx-sw.js` carried `arx-shell-2.70.0`,
`www/build-stamp.json` said 2.70.0 (both closed by `npm run build:addon`), and the tag `v2.71.0` did not exist yet. 2.66 and 2.70 had
the same first-run failure. Reproduced on the base with fake reports: `after_run_completed` answered
`(False, 'it stopped before its end (baseline: release_check)')` for such a report (section 5, first run).

Why these failures can be tolerated in the ANCHOR (not in the verdict): release_check runs again in every targeted run (always-run
core, `targeted_plan.py`), so the targeted run's own verdict still needs it green. The gate's Playwright runs test the `dist` the gate
builds itself (`vite build` in the gate), not the committed bundle. Some backend tests DO read the committed bundle of the checkout
(review F1, section "Review fixes"): in the first run they read the old bundle, so they must run again on the rebuilt one. The rebuild
that fixes these checks changes `smplwise_vms/www*`, and since the review fix any change under `smplwise_vms/www*` selects those tests
in the targeted run (`select_tests.BUNDLE_READERS` and `BUNDLE_READ_RE`).

## 2. Change

| File | Change |
|---|---|
| `scripts/gate/release_gate.py` | `release_check_record(rc, timed_out, path)`: the facts of the run's release_check - exit code, timed out, and every check its own `--json` checklist reports as failed (name + detail, 300 characters). An unreadable checklist, no checks, or an entry that is not a named check -> `checklist_error`. The release_check stage removes an earlier `release_check.json` before it runs (a resumed run on the same sha must not read the old one) and stores the record as `release_check` in the report. The engine judges nothing. Review F5: `RecursionError` (a checklist nested too deep) is a `checklist_error` too. |
| `scripts/gate/gate_entry.py` | `RELCHECK_ANCHOR_NEUTRAL` (the closed list, section 3), `release_check_known(doc)`, `incomplete_items(doc)`. `full_run_completed` and `after_run_completed` use `incomplete_items`: the row `baseline: release_check` is not an incomplete-run reason when the failure is known; when it is present and not known, the reason says why (`not a known release_check failure: ...`). `anchor_check` records every tolerated case in `tolerated` (report, sha, role, item, each check with its reason and detail) and appends it to `why`. Module doc: the rule. `decide` / `judge_nightly` (the nightly rule) unchanged. |
| `scripts/gate/gate2_verdict.py` | The gate-2 summary of a red full run whose ONLY hard failures are a known release_check failure (and that gate_entry would accept as its own anchor) gives the targeted `--after` command, the known checks with their reasons and the rebuild step, instead of "fix it and run the gate again". The summary of the targeted run lists every tolerated case with its reason (`side_records`). A helper only: it never changes a verdict; a rule that cannot be loaded keeps the old text. |
| `scripts/gate/selftest_gate_trust.py` | 5 new TR-09 cases (section 5). |
| `scripts/gate/INSTALL_ON_RUNNER.md` | the self-test row names the new cases. |
| `scripts/gate/select_tests.py` | review F1: `BUNDLE_PATH_RE`, `BUNDLE_READERS`, `BUNDLE_READ_RE`; in `select()` any change under `smplwise_vms/www*` selects the backend tests that read the committed bundle (why: `reads the committed UI bundle (smplwise_vms/www* changed)`). Gate 2 inherits it (it calls `select()` with the bundle paths). |
| `scripts/gate/gate2_select.py` | review F1, fail closed: an installed `select_tests` without `BUNDLE_READERS` plus a `smplwise_vms/www*` change -> the full backend, with the reason. |
| `smplwise_vms/backend/tests/test_gate_anchor_relcheck.py` | new, 37 tests (fake data; a temp git repository for the wording pins; the real tree for the bundle selection). |

Not changed: `release_gate2.sh` (it already prints and stores the anchor record), `release_check.py`, `gate_baselines.json`, the
quarantine, the nightly rule, the tag rule (TR-03).

## 3. The closed list (`gate_entry.RELCHECK_ANCHOR_NEUTRAL`)

A failed check is known only when its exact name is on the list AND its detail has the listed shape (`re.match`, anchored at the
start). Every failed check of the checklist must be known, and at least one of them must not be the tag check (the tag never makes
release_check exit 1).

| release_check check (exact name) | detail accepted | detail NOT accepted (old rule) | reason on record |
|---|---|---|---|
| `shipped UI bundle built from these sources (www/build-stamp.json)` | `the frontend sources differ from the ones www was built from (` (stale) or `www/build-stamp.json says version X.Y.Z, config.yaml says X.Y.Z:` (built for the previous version) | missing stamp, unreadable stamp, not an object, the build inputs could not be hashed | stale UI build stamp; Playwright tests the gate's own dist, the backend tests that read the committed bundle run again in the targeted run (the rebuild changes `smplwise_vms/www*`, which selects them); fix `npm run build:addon`; the targeted run checks again |
| `shipped UI bundle built for this version (www/arx-sw.js shell cache)` | `www/arx-sw.js carries arx-shell-X.Y.Z, config.yaml says X.Y.Z:` | `www/arx-sw.js is missing`, no cache name | same cause and fix (not rebuilt after the version bump); the bundle readers run again in the targeted run |
| `git tag for this version` | `vX.Y.Z not yet (` | anything else (for example `None not yet`: no version) | the tag is made after the owner approves; release_check never counts it |

Besides the list, release_check_known() requires: the engine's `release_check` record is present (reports of an older engine have
none -> old rule), exit code exactly 1 (not 124 = timeout, not 2 = crash), `timed_out` false, no `checklist_error`, and the report's
`release_check` count is exactly one failure and no pass.

## 4. What still disqualifies (unchanged rule)

Every other `gate` / `baseline` / `requirements` FAIL - so tsc red (`baseline: tsc`), vite build red (`baseline: build`), a backend or
Playwright count drop, an engine-level stop, a missing product requirement - even next to a known release_check failure; a partial
run; the backend not run; a process-level failure without its files; a release_check failure on any other check; a red full run as
the anchor of ANOTHER --after report (FIX-GATE-2570 Q1 a); a nightly with a release_check failure (still "broken").

## 5. Tests (real results, Windows workstation, Python 3.12 venv)

Red first, then the change (`C:\cloude\smplwisebms\.venv` Python 3.12, from `smplwise_vms/backend`):

| Run | Code | Result |
|---|---|---|
| `pytest tests/test_gate_anchor_relcheck.py` | base `bc0652bb2` engine + the new test file | **30 of 30 FAILED** - the 2.71 shape: `after_run_completed` -> `(False, 'it stopped before its end (baseline: release_check)')`; no closed list, no record, no summary step |
| `python scripts/gate/selftest_gate_trust.py` | base engine (`git archive bc0652bb2 scripts/gate`) + the new self-test | `SELFTEST FAILED (5)`: the 5 new GATE-ANCHOR-RELCHECK cases BROKEN, every older case OK |
| `pytest tests/test_gate_anchor_relcheck.py` | branch | **30 passed** |
| `python scripts/gate/selftest_gate_trust.py` | branch | 53 OK, 0 BROKEN, `SELFTEST PASSED` (48 older cases unchanged + 5 new) |
| `gate2_verdict.py <fake report> --branch release/x` (as a script, the 2.71 shape: shell cache 2.70.0, stamp 2.70.0, tag) | branch | rc 1 (verdict unchanged); the summary's next step is the targeted `--after` command with the three checks and their reasons |
| One run of the engine's test files through `run_heavy.sh` (`a8c37e68c`): `test_gate_addon_build, test_gate_always_run, test_gate_anchor_relcheck, test_gate_build_resident, test_gate_engine_2580, test_gate_hygiene, test_gate_speed, test_gate_tablet_allowlist, test_gate_trust_2570, test_gate_trust_2571, test_gate_visual_block_t074, test_gate2_select, test_fixture_job, test_select_tests, test_targeted_plan` | branch | **416 tests: 395 passed, 17 skipped, 4 failed, 0 errors** (309 s) - see below |
| `pytest tests/test_gate_always_run.py`, then `tests/test_gate_anchor_relcheck.py` (one file each, after the fix below) | branch head | 19 passed; 30 passed |

Review fixes (F1, F5; the gate-2 fail-closed guard), red first, then the fix:

| Run | Code | Result |
|---|---|---|
| `pytest tests/test_gate_anchor_relcheck.py -k "bundle or nested"` (the 7 new tests + 1 older match) | previous head `87c2e9533` engine + the new tests | **6 of the 7 new tests FAILED** as expected: a bundle-only change selected none of the four readers (v1 and gate 2), a new reader was not picked up, no fail-closed guard, the reasons still said no test depends on the bundle, `RecursionError` out of `release_check_record`. The negative case (a change outside `smplwise_vms/www*` selects no bundle reader) passed, as it must |
| the same 8 tests | the fix | 8 passed |
| One run of the engine's test files through `run_heavy.sh` (the same 15 files as above) | the fix | **423 tests: 403 passed, 17 skipped, 3 failed, 0 errors** (185 s) - the 3 Windows-only failures listed below, nothing else |
| `python scripts/gate/selftest_gate_trust.py` (in the same `run_heavy.sh` call) | the fix | 53 OK, 0 BROKEN, `SELFTEST PASSED` |

The selection the reviewer probed (`select_tests.select()`, bundle-only change list): before 172 backend files and of the bundle
readers only `test_third_party_notices.py`; after 184 files, every reader of `BUNDLE_READERS` plus `test_release_build_stamp_2540.py`,
`test_supervisor_build_check.py`, `test_wiskey_bundle_2631.py` (release_check run on the checkout) and this branch's test file (it
quotes the detector's sample lines) through `BUNDLE_READ_RE`. No full-tier fallback.

The 4 failures of the first engine run (before the review fixes; the 3 Windows-only ones are the same in the second run):
- `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` - **caused by this branch, fixed:** a parametrized
  detail string in the new test quoted release_check's text "(git ls-files failed)", and the guard's detector treats `ls-files` as a
  repository walk. The string now reads "(git failed)" (the case tests a non-matching prefix; the wording after it is irrelevant).
  Re-run: 19 passed.
- `test_gate_trust_2570.py::test_a_missing_or_unimportable_product_requirement_fails_the_gate` and
  `::test_a_version_other_than_the_constraints_pin_is_a_hard_failure` - **Windows only:** `AttributeError: module 'os' has no
  attribute 'killpg'` (the engine's process-group kill; the runner is Linux).
- `test_gate_trust_2570.py::test_a_test_skipped_for_a_missing_product_requirement_is_a_fail` - **Windows only:** pytest prints the
  skipped test as `tests\test_req_skip.py`, and `release_gate.SKIP_IMPORT_RE` expects `tests/` (Linux). `requirement_skips` and
  `backend_cmd` are not touched by this branch.

`test_gate_engine_2580.py::test_the_gate_engine_2580_selftest_passes` (runs `selftest_gate_engine_2580.py`, the CD5-01 anchor cases)
passed in that run. All of it is fake data: temp directories, fake reports, a temp git repository; no runner, no Playwright.

## 6. NOT_RUN (runner)

Nothing ran on the runner (brief: the runner was busy with a full gate until about 22:00; no file was created there). The automatic
runner watch after the push (`~/smplwise-results/watch/pilot-GATE-ANCHOR-RELCHECK__<sha8>.json`) runs only when no full gate is
running; it was not read. For the lead, on an idle runner after the install of section 7:

```
python3 ~/gate2/selftest_gate_trust.py                     # expect: SELFTEST PASSED (incl. 5 GATE-ANCHOR-RELCHECK cases)
python3 ~/gate2/selftest_gate_engine_2580.py               # expect: SELFTEST PASSED (CD5-01 unchanged)
cd ~/work/<a checkout of the merged commit>/smplwise_vms/backend && ~/smplwisebms/.venv/bin/python -m pytest tests/test_gate_anchor_relcheck.py \
  tests/test_gate_trust_2570.py tests/test_gate_trust_2571.py tests/test_gate_engine_2580.py -q \
  -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1
~/gate2/release_gate2.sh <branch> --dry-run --after ~/smplwise-results/gate_<b>_<sha>.json     # only with a report of the NEW engine
```

The first real use: the first full run made by the new engine whose release_check fails only on the closed list; its gate-2 summary
shows the targeted next step, and the `--after` run's `gate_<b>_<sha>.anchor.json` carries `tolerated`. A report made by the engine
installed today has no `release_check` record, so it is still refused (fail closed) - use `--accept-no-anchor "<reason>"` for those,
as before.

## 7. Install, rollout, rollback

- `release_gate.py`, `gate_entry.py` and `gate2_verdict.py` are STRICT engine files (`engine_sync.py` CHECK_RELEASE): once this is in
  a train, the train's gate refuses to run until the engine is installed from that commit:
  `python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --apply --suffix .bak_DDMM` (idle runner only), plus
  `--files select_tests.py,selftest_gate_trust.py` (`--files` replaces the default strict set, so this is a second install command).
- `select_tests.py` (review F1) is compared, not refused (`engine_sync.py`, not in the default set): it is installed as
  `~/select_tests.py`, `~/nightly-gate/select_tests.py` and `~/gate2/select_tests_v1.py` (`release_gate2.sh` copies `~/select_tests.py`
  there at every start). Until it is installed, the new `gate2_select.py` runs the FULL backend for any `smplwise_vms/www*` change
  (fail closed, reason in the selection) - slower, never narrower.
- Rollback: re-install the previous commit's engine (or the `.bak_DDMM` copies) - the reports keep working: an older `gate_entry.py`
  ignores the new `release_check` key, and the new one treats a report without it as before.
- No migration, no product change, no setting.

## 8. Registry lines (management/*.json not edited)

- `tasks.json` GATE-ANCHOR-RELCHECK: `status` REVIEW; `owner` the lead; `commit` the head of `pilot/GATE-ANCHOR-RELCHECK`
  (engine change `a8c37e68c`, review fixes in the next commit; the head sha is in the final report); evidence line:
  "2026-12-18: engine change on pilot/GATE-ANCHOR-RELCHECK (gate_entry known release_check failures, closed list; release_gate
  release_check record; gate2_verdict next step); security review approved with fixes, F1 (bundle readers re-run after a rebuild:
  select_tests bundle mapping, gate-2 fail-closed guard, corrected reasons), F2 (documented), F5 (RecursionError) fixed in the
  branch; tests on the PC (section 5 of docs/changes/GATE-ANCHOR-RELCHECK.md); runner self-tests and install NOT_RUN."
- `test_catalog.json` AT-GATE-ANCHOR-RELCHECK-1: `status` PASS (PC, fake data), `commit` the branch head, `environment` "Windows
  workstation, Python 3.12, fake reports + temp git repository; runner NOT_RUN", `evidence` `docs/changes/GATE-ANCHOR-RELCHECK.md`,
  `executed_at` 2026-12-18.

## 9. Security review - what the reviewer must check

This change widens what a red gate result is trusted for (it can anchor a targeted re-run). Please check:

1. **The list is closed and exact.** `RELCHECK_ANCHOR_NEUTRAL` has three entries; names are compared with `==`, details with
   `re.match` (anchored at the start; the stamp entry's alternation is anchored on both sides). No substring, no wildcard name, no
   environment variable, no file can add an entry.
2. **Fail closed everywhere.** No record (older engine), exit code other than 1 (bool `True` is refused too), `timed_out` not exactly
   `False`, `checklist_error`, an empty or non-list `failed`, a non-dict entry, an unknown name or detail, only the tag failed, or a
   release_check count other than exactly one failure: each keeps the old rule (no anchor -> FULL tier). Check that no exception path
   in `release_check_known` / `incomplete_items` can answer "known" (`release_gate.release_check_record` turns read and shape errors
   into `checklist_error`).
3. **Only one row is exempt.** `incomplete_items` removes only `baseline` items whose id is exactly `release_check`, and only after
   `release_check_known` said ok; every other `gate` / `baseline` / `requirements` FAIL still disqualifies (tests: tsc, build,
   backend count, gate, requirements next to a known failure).
4. **Where the exemption applies.** It applies to the full run that anchors and to the `--after` report, and the `--after` report
   may be a FULL run or a SELECTION run (`after_run_completed`, review F2; pinned by
   `test_a_selection_report_red_only_through_a_known_release_check_failure_completed_its_own_run`). A red full run anchors only its
   own targeted re-run (`_same_report`): as the anchor of ANOTHER `--after` report it is still refused. A selection `--after` report
   red only through a known failure is anchored by another GREEN full run within the usual limits; the selection then diffs from that
   green run's sha and adds the `--after` failures. The nightly rule (`judge_nightly`, `decide`) and the tag rule (release_check
   TR-03, verdict `pass` required) are unchanged.
5. **The targeted re-run still proves release_check.** release_check runs in every run (`if not LANE`), its count is not a reduced
   category in a selection run, and its FAIL makes the re-run's verdict red. Confirm on `release_gate.py` main.
6. **Source of the facts.** The checklist is written by `scripts/release_check.py` of the tree under test (as before: a branch that
   controls release_check could always make it pass; renaming a serious check to a listed name gives it nothing it could not get by
   making it pass). The stale `release_check.json` is removed before the run (resume on the same sha).
7. **Every case is on record.** `anchor.json` `tolerated` (report, sha, role, item, check, reason, detail) and the `why` line; the
   gate-2 summary prints them. Check the summary helper cannot change a verdict or an exit code (`gate2_verdict` rc paths untouched).
8. **The wording pin.** `test_the_closed_list_matches_the_details_release_check_really_writes` runs the real `release_check`
   functions; a reworded detail makes that test red (and the list stops matching = old rule), never a silent widening.
9. **The rebuilt bundle is re-tested (review F1).** In `select_tests.select()` the bundle rule sits outside the mapping block, so it
   holds whatever else changed; check that `BUNDLE_PATH_RE` (`^smplwise_vms/www[^/]*/`) covers `www`, `www-public`, `www-resident`
   and deletions, that gate 2 does not drop the bundle paths before `select()` (`BUILD_ONLY` does not match them), and that
   `BUNDLE_READ_RE` can only ADD files (a miss falls back to the fixed `BUNDLE_READERS`). Tests:
   `test_a_bundle_only_change_selects_the_backend_tests_that_read_the_committed_bundle` (real tree, `select()`),
   `test_the_gate2_selection_of_a_bundle_only_diff_selects_them_too` (real tree, `select_gate2`),
   `test_a_new_test_that_reads_the_committed_bundle_is_picked_up_without_a_list_edit`,
   `test_a_change_outside_the_committed_bundles_does_not_select_the_bundle_readers`.

## 10. Open questions (recommendation first)

1. Should more release_check checks join the list (for example "built UI present in the add-on (www)", "no debug source map shipped",
   both fixed by `build:addon` too)? **a. No** (recommended): a missing bundle or a shipped source map is not "stale"; keep the list at
   the three seen in 2.66 / 2.70 / 2.71, extend only with a reviewed change. b. Yes, add them now.
2. Reports made by the engine installed today have no `release_check` record: accept them by parsing `release_check_output` (the text)?
   **a. No** (recommended): structured record only, fail closed; `--accept-no-anchor` covers the gap until the new engine's first full
   run. b. Yes, a text fallback.
