# GATE-ANCHOR-CHAIN-2760 - a chain of targeted runs anchors, a full run instead of a targeted one is announced, no empty jobs

Gate engine only (`scripts/gate/`). No product change, no migration, no setting. Base `b23a74c6c` (2.75 train).

## 1. What happened on 21.12

1. The full run `46908340f` was red (8 failures). The targeted run `f28528167`, `--after` it, re-ran them and was green in 17 minutes.
2. The next targeted run, `--after` the GREEN report, found no anchor ("a red full run that is not the --after report (its failures are
   re-run by nobody)") and became a full run of 181 minutes. Only the log said so.
3. That full run (`b23a74c6c`) was red for one reason: the planner made a job of `layout-noticeboard-luxury-2300.spec.ts` with
   `--project=tablet --project=mobile`. The file has 60 desktop tests and none there, so Playwright said "No tests found".

## 2. The anchor rule

A red full run is now also accepted when a chain leads to it: full run -> targeted `--after` it -> ... -> the `--after` report of this run.

- **The chain** (`chain_walk`): each targeted run names the report it followed (its `.anchor.json`), is of the same branch, completed, had
  its own anchor (not accepted by hand), and is an ancestor of the head. At most 10 links.
- **The failures** (`chain_covers`): every failure of the full run was re-run and passed in one of the links. A failure of a link itself
  passed later, or belongs to the `--after` report, whose failures this run selects again.
- **The evidence** (`rerun_state`): new reports carry `after_recheck`, what became of each failure (passed / failed / skipped / not seen).
  A report of an older engine has none; there the proof is that the failed file was selected whole, its category passed tests, and nothing
  of that file failed. One skipped test inside such a file is not visible. A visual case in an older report is not covered.
- **The selection base** is the full run's sha, so every change since it is selected.
- **Any doubt keeps the full tier**: a missing or ambiguous record, a failure not re-run or not passed, a run that was cut off, another
  branch. The reason is in `rejected` and `why`.
- The limits are unchanged and count from the full run: 80 commits, 36 hours, 40 product files.

New fields of `.anchor.json`: `after_report`, `chain`, `chain_covers`.

## 3. The full run is announced

When a requested targeted run becomes a full one, `gate_status.json` carries `tier_fallback` from the engine's first write: `reason`
(`no_anchor`, `same_sha`, `nightly_unhealthy`), `why`, `after`, `expected_minutes`, `expected_from`, `expected_end`. The minutes are the
median of the last three full runs within 14 days, else the plan's estimate, else null. The report has the same note.

## 4. No job without tests

After planning, the engine asks `playwright test <files> --list` about the files that are split between jobs, with the filters of the gate.
A job is left out only when the list shows no test for any of its files in its projects and shows that another job runs them. The report
lists it under `pool.unit_list.omitted` and in the Markdown.

- A list that was not read (error, timeout, a file missing from it) drops nothing and is named in `not_read`.
- A file that would run nowhere keeps its job. "A process that ran nothing is not a pass" is unchanged.

## 5. Tests

TDD: `8246b9e21` holds the tests alone: 1 OK, 24 BROKEN on the base. The change is `2fceeadce`.

On the runner (Linux, detached worktree of `2fceeadce` through `slotb.sh`, no gate running):

| check | result |
|---|---|
| `selftest_gate_anchor_chain_2760.py` | 73 OK (also 73 OK on the PC) |
| all 15 self-tests of the engine, that one included | 832 OK, 0 broken |
| `test_branch_check_fifo.sh`, `test_runner_tmp_clean.sh` | passed |
| pytest: `test_selftest_hermetic.py`, `tests/test_gate*.py`, `test_select_tests*`, `test_engine_sync*`, `test_runner*`, `test_no_ip_literals` | 490 passed |
| `list_tests` + `drop_empty_units` with the real Playwright, on the job of 21.12 | 2.9 s; h5 left out, the three jobs with tests kept |

- Replay on the real reports of 21.12 (copies, on the PC): head `b23a74c6c`, `--after` `f28528167`: anchor accepted, base `46908340f`,
  8 failures covered, 4 commits, 12 h, 3 product files.
- `after_recheck` on the real logs of `b23a74c6c`: the 5 test failures of `46908340f` are "passed". It took 12-17 s on the PC.
- `playwright --list` on the real luxury file (PC): 60 desktop, 0 tablet, 0 mobile.

NOT_RUN: a real gate with this engine; the install; the self-tests against the installed copy.

## 6. Install and rollback (the lead)

`gate_entry.py`, `release_gate.py` and `release_gate2.sh` are strict engine files: once this is in the train, the gate refuses to run until
they are installed. On an idle runner, from a checkout of the merged commit:

```
python3 scripts/gate/engine_sync.py install --src <checkout> --apply --suffix .bak_DDMM
python3 ~/gate2/selftest_gate_anchor_chain_2760.py     # expect: SELFTEST PASSED
```

Rollback: the `.bak_DDMM` copies, or an install from the previous commit. An older engine ignores the new fields.

## 7. Registry lines (management/*.json not edited)

- `tasks.json` GATE-ANCHOR-CHAIN-2760: `status` REVIEW, branch `pilot/GATE-ANCHOR-CHAIN-2760`, evidence this file.
- `test_catalog.json` AT-GATE-ANCHOR-CHAIN-2760-1: the self-test `scripts/gate/selftest_gate_anchor_chain_2760.py`, 73 checks, PASS on fake
  data, environment "Windows PC and runner (Linux), Python 3.12", evidence this file. The first real gate is NOT_RUN.

## 8. Open questions (recommendation first)

1. A failure of the full run that failed again in the `--after` report, and never passed: **a. refuse the anchor** (built, as the task
   says); b. accept, because this run selects it again.
2. Reports of an older engine: **a. accept the whole-file evidence** (built); b. accept only reports with `after_recheck`.
