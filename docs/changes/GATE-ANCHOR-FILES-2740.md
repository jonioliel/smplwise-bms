# GATE-ANCHOR-FILES-2740 - the coverage anchor of a targeted re-run is limited by changed product files and age; the commit limit is a backstop at 80

Branch `pilot/GATE-ANCHOR-FILES-2740`, base `origin/pilot/TRAIN-2740` @ `80716b1b7` (the row was registered on the train at
`f3257392a`). Gate tooling only (`scripts/gate/`), no product code, no UI, no migration. No gate was run; nothing was installed on the
runner. Source: `docs/changes/GATE-SPEED-ANALYSIS-2720.md` (branch `pilot/GATE-SPEED-ANALYSIS-2720`), proposal 1 and open point 1.

## State and next step

- **State:** tests (red on the base: 5 of 11) and the change (green: 11 of 11 on the PC and on the runner) committed; the engine's 17
  test files on the runner 447 of 448 (the one failure is a train finding, not this branch - section 4); branch pushed. Waiting for
  the train merge.
- **Next step (lead):** (1) merge into the 2.74 train; (2) **before the 2.74 gate**, install the engine on an idle runner from the
  merged commit (section 6) - `gate_entry.py` and `release_gate2.sh` are STRICT engine files, so the train's gate refuses to start
  until they are installed; (3) the runner self-tests of section 5.

## 1. Root cause

`gate_entry.anchor_check` (TR-09, GATE-TRUST-2540) gives a targeted `--after` re-run an anchor - an earlier full run that covers what
the targeted run does not select - only within three limits, any one of which refused it: 20 commits (`GATE2_ANCHOR_MAX_COMMITS`),
36 h (`GATE2_ANCHOR_MAX_HOURS`), 40 product source files (`GATE2_ANCHOR_MAX_PRODUCT_FILES`; `frontend/src`,
`smplwise_vms/backend/smplwise`, `custom_components`). The limits were set at 2.54 from chains of 2-6 commits and 0-11 product files.
A train now merges about 30 rows after its first run, and every row brings a merge commit and its fix commits.

The first and second runs of the last four trains (measured on the repository: `git rev-list --count`, `git rev-list --merges --count`,
`git diff --name-only` over the three product paths, with and without `--no-renames`):

| train | first run -> second run | commits | merge commits | product files (renames folded / `--no-renames`) | commit time span | second run |
|---|---|---|---|---|---|---|
| 2.70 | `583dfd457` -> `219f0d797` | 10 | 0 | 3 / 3 | 4 h | full (the anchor check did not exist yet) |
| 2.71 | `6e65fd33c` -> `f48200ca2` | 8 | 0 | 2 / 2 | 3 h | targeted, 26 min |
| 2.72 | `bc0652bb2` -> `da23ffb1e` | 2 | 1 | 0 / 0 | 3 h | targeted, 12 min |
| 2.73 | `6ceda1edb` -> `935d17395` | **49** | 11 | 28 / 28 | 4 h | **full, 194 min** - refused on the commit count alone |

So the 2.73 second run was refused although its file count (28 of 40) and its age (about 1 h of 36) were well inside the limits.

## 2. The decision: raise the commit limit to 80 (not remove it)

Checked first: is there a safety reason for counting commits at all?

- **Merges do not hide files.** Both the anchor's file count and the targeted selection are tree diffs: `git diff <anchor> <head>`
  (gate_entry) and `git diff base...head` (select_tests; the anchor is an ancestor of the head, so the merge base IS the anchor). A tree
  diff lists every path whose content differs between the two ends, whatever history lies between them - merges included. A file
  changed and changed back in between is identical at both ends: nothing new to test. Pinned by
  `test_a_merge_does_not_hide_a_file_from_the_count` (a side line's file brought in by a merge commit is counted).
- **The selection follows the files, not the commits.** What a targeted run re-tests is chosen from the changed paths (import closure,
  name stems, full-tier triggers for the broad files such as `roles.json`, migrations, `package.json`, the app shell, fixtures; the
  committed bundles select their readers). The number of commits plays no part in it.
- **But the 40-file limit sees only the three product paths.** Everything else that changes between the anchor and the head - tests and
  their helpers, `scripts/`, the committed bundles `smplwise_vms/www*`, add-on files - has no bound of its own in the anchor; the commit
  count is the only measure that grows with such a change. The selection does follow those paths (changed tests are selected, the
  shared fixtures and configs are full-tier triggers), so the risk is small; this branch did not audit how every such path is mapped.

Hence **80, not removal** (the brief: prefer 80 when there is a safety reason): the backstop keeps one coarse bound on the size of the
whole change; 80 is 1.6x the largest after-part measured (49), so none of the four trains above is refused by it. It also keeps the
shape of everything around it: the record's `limits.max_commits`, the CLI `--max-commits`, the variable `GATE2_ANCHOR_MAX_COMMITS`
(which is also the rollback lever: `GATE2_ANCHOR_MAX_COMMITS=20` restores the old rule without a reinstall).

The file and age limits are unchanged (40 product files, 36 h).

## 3. Change

| File | Change |
|---|---|
| `scripts/gate/gate_entry.py` | `ANCHOR_MAX_COMMITS` default 20 -> 80 (the variable still overrides it). `git_relation` counts the product files with `--no-renames` (below). Module doc: the CLI line says `[--max-commits 80]`; a paragraph "The limits (GATE-ANCHOR-FILES-2740)" states the rule and why the backstop stays. |
| `scripts/gate/release_gate2.sh` | the `--after` help text says `GATE2_ANCHOR_MAX_COMMITS (80)` (comment only; the script logic is unchanged). |
| `smplwise_vms/backend/tests/test_gate_anchor_files_2740.py` | new, 11 tests (section 4). |

**The rename count (a small, strictly tighter fix).** With the commit limit loosened, the file count carries the decision, so it should
count what the selection sees. `git diff --name-only` folds a renamed file into ONE path (git's porcelain default `diff.renames`), while
`select_tests.changed_files` uses `--no-renames` and sees a removed and an added path. `git_relation` now passes `--no-renames` too.
This can only raise the count (never lowers it); the four trains above have the same count both ways (3 / 2 / 0 / 28).

Not changed: the selection (`select_tests.py`, `gate2_select.py`), the rule of what qualifies as an anchor (completed full run, red only
as the `--after` report itself, green nightly, GATE-ANCHOR-RELCHECK's closed list), `--accept-no-anchor`, the nightly rule, the
verdict, the summary (`gate2_verdict.py` prints the anchor's `why`, which carries the new limit by itself).

## 4. Tests (real results)

`smplwise_vms/backend/tests/test_gate_anchor_files_2740.py`: fake reports, temp git repositories built in one `git fast-import` (so the
81-commit case stays fast on Windows), the real `gate_entry.py anchor` CLI as `release_gate2.sh` calls it, with every `GATE2_ANCHOR_*`
variable removed from its environment (so the DEFAULT limits are tested). The three limits:

| limit | tests |
|---|---|
| files (40, unchanged) | 40 product files -> anchor, 41 -> refused "41 product source files changed since (limit 40)"; 60 changed files outside the product paths count 0; a rename counts 2, a deletion 1; a merge hides no file |
| age (36 h, unchanged) | 36.0 h -> anchor; 36.5 h -> refused ("36 h", "none qualifying finished in that time"); the 2.73 shape at 40 h -> refused (a large train still runs the full tier when the anchor is old) |
| commits (80, was 20) | the 2.73 shape (49 commits, 28 product files, 1 h) -> anchor with `select_base` = the anchor; 80 commits -> anchor, 81 -> refused "81 commits behind (limit 80)"; the default limits are 80 / 36 / 40 (record and module constants); `GATE2_ANCHOR_MAX_COMMITS=20` still refuses the 2.73 shape (the rollback lever) |
| help texts | `release_gate2.sh --help` and the module doc name the code's limits |

Runs (machine named in each row):

| Run | Code | Machine | Result |
|---|---|---|---|
| `pytest tests/test_gate_anchor_files_2740.py` | base `80716b1b7` + the new test file (`77a987e0c`) | PC (Windows, Python 3.12 venv) | **5 of 11 FAILED**, 6 passed. Failed as expected: the 2.73 shape refused (limit 20); the defaults 20 / 36 / 40; 80 commits refused; a rename counted once (`product_files` 1); the help text says 20. Passed (they pin the unchanged rules): the variable override, 40 / 41 files, the paths outside the product, the merge, 36 / 36.5 h, 40 h |
| `pytest tests/test_gate_anchor_files_2740.py` | the change (`f493339fa`) | PC (Windows, Python 3.12 venv) | **11 passed**, rc 0 |
| `python scripts/gate/selftest_gate_trust.py` | the change (`f493339fa`) | PC (Windows, Python 3.12 venv) | 53 OK, 0 BROKEN, `SELFTEST PASSED` (the TR-09 cases with explicit limits unchanged) |
| `pytest` of the 5 files that call the anchor (`test_gate_anchor_files_2740`, `test_gate_anchor_relcheck`, `test_gate_trust_2570`, `test_gate_trust_2571`, `test_gate_engine_2580` - it runs `selftest_gate_engine_2580.py`) | the change (`f493339fa`) | PC (Windows, Python 3.12 venv) | **108 tests: 98 passed, 7 skipped, 3 failed**, 0 errors (368 s). The 3 failures are the known Windows-only ones of `test_gate_trust_2570.py` (`os.killpg` in `release_gate.py`, and the `tests\` path in the skip parser; listed in GATE-ANCHOR-RELCHECK section 5; code not touched here). They pass on the runner (next row) |
| `pytest` of the engine's 17 test files (the 15 of GATE-ANCHOR-RELCHECK section 5, plus `test_gate_anchor_files_2740` and `test_release_check_green_2560`), then `python3 scripts/gate/selftest_gate_trust.py`, through `~/work/slotb.sh` in a detached worktree of `f493339fa` (removed afterwards) | the change (`f493339fa`) | runner (Linux, the backend venv's Python 3.12; no gate running) | **448 tests: 447 passed, 1 failed**, 0 errors (29 s); the 11 new tests passed. The failure is NOT from this branch (below). Self-test: `SELFTEST PASSED` |

The runner's one failure: `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` - "these backend tests walk the
package / router registry / repository but are not on gate_always_run.json: `test_cookie_host_prefix_public_2740.py`,
`test_tenants_wiskey_contract_2740.py`". Both files came into the train with its merges (`19785c99f` for the first); this branch touches
neither them nor `gate_always_run.json`, and the train head `0e3cb58f9` still lacks them in the list. **A finding for the train**: the
2.74 gate's backend run will fail on it until the two files are listed in `backend` (they then run in every gate) or reviewed into
`not_scanners`. Not fixed here (outside the row; the base was not re-run separately).

## 5. NOT_RUN

- Any gate (the brief forbids it), any `release_gate2.sh --dry-run`, any install on the runner.
- The runner self-tests against the INSTALLED engine, after the install of section 6 (for the lead, on an idle runner):

```
python3 ~/gate2/selftest_gate_trust.py                 # expect: SELFTEST PASSED (TR-09 cases unchanged)
python3 ~/gate2/selftest_gate_engine_2580.py           # expect: SELFTEST PASSED
cd ~/gate2 && env -u GATE2_ANCHOR_MAX_COMMITS python3 -c 'import gate_entry as g; print(g.ANCHOR_MAX_COMMITS, g.ANCHOR_MAX_HOURS, g.ANCHOR_MAX_PRODUCT_FILES)'
                                                       # expect: 80 36.0 40
```

- The first real use: the 2.74 second run, if the first one is red. Its `gate_<b>_<sha>.anchor.json` shows `limits.max_commits` 80, and
  the anchor is accepted when the head is within 40 product files and 36 h of the first run.

## 6. Install, rollout, rollback

- `gate_entry.py` and `release_gate2.sh` are STRICT engine files (`engine_sync.py`): once this is in the 2.74 train, the train's gate
  refuses to run until they are installed from that commit. On an idle runner (no gate, entry check or nightly running):
  `python3 <checkout of the merged commit>/scripts/gate/engine_sync.py install --src <checkout> --apply --suffix .bak_DDMM` (the default
  strict set includes both files; a dry run without `--apply` lists the copies first).
- Rollback, two levels: (a) without a reinstall, `GATE2_ANCHOR_MAX_COMMITS=20` in the gate's environment restores the old commit limit
  (the rename count stays strict); (b) re-install the previous commit's engine, or the `.bak_DDMM` copies.
- The anchor records keep their shape (`limits.max_commits`, `commits`, `product_files`, `why`); an older reader reads them unchanged.
- No migration, no product change, no setting.

## 7. Registry lines (management/*.json not edited)

- `tasks.json` GATE-ANCHOR-FILES-2740: `status` REVIEW; `commit` the head of `pilot/GATE-ANCHOR-FILES-2740` (tests `77a987e0c`, change
  in the next commit; the head is in the final report); evidence line: "2026-12-20: the coverage anchor of a targeted --after run is
  limited by 40 changed product files and 36 h; the commit limit is a backstop at 80 (was 20; the 2.73 second run, 49 commits / 28
  files / 1 h, ran the full tier on it alone); product files counted with --no-renames like the selection; 11 tests (files, age,
  commits) red on the base, green on the branch on the PC and on the runner; the engine's 17 test files on the runner 447 of 448, the
  one failure a train finding (gate_always_run.json lacks two 2.74 test files) (section 4 of docs/changes/GATE-ANCHOR-FILES-2740.md);
  the engine install on the runner and the self-tests against the installed copy NOT_RUN."
- `test_catalog.json` AT-GATE-ANCHOR-FILES-2740-1: `status` PASS (fake data: temp git repositories and reports), `commit` `f493339fa`,
  `environment` "Windows PC, Python 3.12 venv; runner (Linux), backend venv Python 3.12, detached worktree via slotb.sh, no gate",
  `evidence` `docs/changes/GATE-ANCHOR-FILES-2740.md`, `executed_at` 2026-12-20. Notes: the install and the first real use (the 2.74
  second run) NOT_RUN.

## 8. Open questions (recommendation first; built with the recommendation)

1. The commit limit: **a. 80** (built: a coarse backstop for the changes outside the three product paths, rollback by the variable);
   b. remove it (the file and age limits only); c. keep 20.
2. Should the anchor also bound the changes OUTSIDE the product paths by files (for example tests + scripts + bundles, a separate limit),
   so the commit backstop could go? **a. Not now** (recommended: the selection follows those paths and no train has come near; measure a
   few trains first); b. yes, a second file limit.
