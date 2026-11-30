# GATE-ENGINE-2580 - the release-gate engine: the --after anchor hole, the heavy backend files, the install set

Branch `pilot/GATE-ENGINE-2580`, base `origin/release/2570-train` @ `aaadfbb3d`. Gate tooling only (`scripts/gate/`), no product
code, no UI. Nothing was installed on the runner: the full 2.57 gate was running on the installed engine during this work.

## 1. CD5-01 (high) - `--after` trusted an anchor although the --after report never finished its own run

Source: `docs/review/DEEP-REVIEW-2573-CORE-DATA-RELEASE.md` (branch `origin/review/DEEP5-2573-CORE-DATA-RELEASE`), section 0.
Confirmed at the base: with an early-stopped `--after` report (one spec FAIL + a `gate` FAIL "stopped at once", backend 0) and an older
green full run in range, `gate_entry.anchor_check` answered `ok: True` with the older run; the targeted run then diffed from the
stopped report's sha, so the rows merged between the green run and that sha ran in no run.

Change:
- `gate_entry.after_run_completed()`: the --after report must have completed ITS OWN run (full or selection): no `gate` / `baseline`
  / `requirements` FAIL (every engine `gate` item is an incomplete-run reason: early stop, budget exhausted, terminated, npm ci /
  build failed so Playwright did not run), no `skipped_categories`, the backend ran when it is a full run, and every process-level
  failure names its files (CD2-01: those are re-selected whole). Otherwise `anchor_check` returns no anchor (rc 1) with
  `after_incomplete` and the reason -> `release_gate2.sh` runs the FULL tier. `--accept-no-anchor "<reason>"` still overrides, on
  record.
- The stronger half of the review's fix: when the anchor is ANOTHER report than the --after report, the anchor record carries
  `select_base` = the anchor's sha, and `release_gate2.sh` (real run and `--dry-run`, new `anchor_base()`) sets `BASE` to it, so
  the targeted run selects by the diff from the anchor (plus the --after report's failures). From the --after report itself the base
  stays that report's sha, as before.

## 2. CD5-07 (low, operational) - install set and drift judge

- `engine_sync.py`: the default install set (`ENGINE_GROUP`) is now every STRICT row of the release check plus `engine_sync.py` and
  `selftest_gate.py` (it was 4 files while 9 were strict, so a default install could leave a strict file behind and the next gate
  refused). `gate_release.sh` (decides FULL / SELECT) and `engine_sync.py` itself (the drift judge) are strict rows; `branch_check.sh`
  is compared (warn). The new self-test is in the install map.
- `branch_check.sh`: the entry check runs `engine_sync.py check --warn-only` before its engine and keeps
  `entry/gate_<b>_<sha>.engine.json` (warn only: an entry branch may be older or newer than the installed engine).
- `INSTALL_ON_RUNNER.md`: the default set and the strict files are listed; the "never refused" sentence for the gate-2 files is gone.

## 3. Gate memory - the heavy backend files in processes of their own

`docs/changes/GATE-RUN1-FIX-2571.md` (shard 5 OOM): `test_error_contract_inventory_2490.py` (+825 MB), `test_request_strict_f123_2520.py`
(+505 MB) and `test_doorwin2_calendar.py` (+493 MB) raise their process's resident high-water mark; inside a balanced shard that memory
stays held for the rest of the shard's hour (shard 5 drew all three: 2.4 GB, the one the OOM killer took).

- `release_gate.py`: `plan_backend_shards()` = the n time-balanced shards of the other files (`split_backend`, unchanged) + one shard
  per heavy file present in the selection; `backend_start_v2` starts each heavy file in its own pytest process (own log, junit XML,
  basetemp, `SHARD_FILES` entry - a crash item names its file, CD2-01). Each such process lives about a minute (seed 45 / 72 / 41 s)
  and gives its memory back when the file ends. The report's shard plan marks them (`"alone": <file>`), the markdown line names them,
  the `--plan` estimate counts them (v2 only; v1 is the 2.9.2 split unchanged).
- `GATE_BACKEND_HEAVY="a.py,b.py"` replaces the list; `GATE_BACKEND_HEAVY=0` (or `off` / `none`) restores the old split.
- The knob `GATE_BACKEND_SHARDS` keeps its meaning (the balanced shards); a full run starts n + 3 backend processes, the 3 short ones.
- Not done here: a per-shard RSS cap or fewer Playwright slots (the other half of the recommendation in GATE-RUN1-FIX-2571).

## Tests (real results)

Workstation (pure Python, one file at a time):
- `scripts/gate/selftest_gate_engine_2580.py` (new; parts A CD5-01, B heavy shards, C CD5-07):
  - BEFORE (the base's `scripts/gate` of `aaadfbb3d` + the new self-test): `SELFTEST FAILED (21)` - every CD5-01 case of an incomplete
    --after report (6 kinds) anchored on the green run; no `select_base`; no `anchor_base()`; no `plan_backend_shards`, and
    `backend_start_v2` put the heavy files in mixed shards; the default install left strict files out (check rc 4); the CD5-07 rows /
    document / entry-check drift check were missing. Still OK before: the review's control cases (a complete selection anchors on the
    green run, a named crashed shard anchors itself, every file in exactly one process).
  - AFTER (branch): 32 OK, `SELFTEST PASSED`.
- `scripts/gate/selftest_gate_trust.py`: SELFTEST PASSED (TR-05 / TR-07 / TR-09 unchanged).
- `scripts/gate/selftest_engine_sync.py`: SELFTEST PASSED (now also refuses on drift of `gate_release.sh` and `engine_sync.py`).
- `release_gate.py --plan --root <worktree> --tier L`: v2 "backend 9 shards ~120 min" (6 balanced + 3 alone), no error.
- `smplwise_vms/backend/tests/test_gate_engine_2580.py`: not run on the workstation (no backend venv there) - run on the runner.

Runner (slot B, `~/work/p2580_gateeng_job.sh`, log `~/work/p2580_gateeng_job.log`; fake data only, no engine, no lock):
ran 14:17-14:30 UTC during the full gate (slot B had 6.8 GB free), after = `9bbd6eb27`, before = `aaadfbb3d`:
- BEFORE `selftest_gate_engine_2580.py` on the base files: `SELFTEST FAILED (21)` (the same 21 cases as on the workstation).
- BEFORE `pytest tests/test_gate_engine_2580.py` on the base files: 2 failed.
- AFTER: `selftest_gate_engine_2580.py` SELFTEST PASSED (including the `anchor_base()` shell run under bash); `selftest_gate_trust.py`,
  `selftest_engine_sync.py`, `selftest_gate.py`, `selftest_gate_fast.py` SELFTEST PASSED; `selftest_gate_speed_2550.py` SELFTEST OK;
  `test_selftest_hermetic.py` HERMETIC; `bash -n` of release_gate2.sh / branch_check.sh / gate_release.sh OK.
- AFTER backend pytest, one process per file: test_gate_engine_2580 2 passed; test_gate_trust_2570 23 passed; test_gate_trust_2571
  35 passed; test_gate_speed 19 passed; test_fixture_job 16 passed; test_gate_addon_build 13 passed; test_nightly_lightening_2560
  2 passed; test_gate2_select 17 passed; test_gate_visual_block_t074 14 passed.
- AFTER `release_gate.py --plan --root <worktree> --tier L`: "v2: ... backend 9 shards ~120 min".

NOT_RUN: a real engine run with the heavy shards (the next full gate after the install shows the RSS per shard in its resources line);
a real `--after` run (none was started: a gate was running).

## Install on the runner later (idle runner, after a green review; never while a gate / entry check / nightly runs)

```
cd ~/smplwisebms && git fetch -q origin && git worktree add --detach ~/work/install-2580 origin/<the train head that contains this row>
python3 ~/work/install-2580/scripts/gate/engine_sync.py install --src ~/work/install-2580 \
  --files release_gate.py,release_gate2.sh,gate_entry.py,engine_sync.py,branch_check.sh,selftest_gate_engine_2580.py   # dry run
python3 ~/work/install-2580/scripts/gate/engine_sync.py install --src ~/work/install-2580 \
  --files release_gate.py,release_gate2.sh,gate_entry.py,engine_sync.py,branch_check.sh,selftest_gate_engine_2580.py --apply --suffix .bak_2580
python3 ~/work/install-2580/scripts/gate/engine_sync.py check --repo ~/smplwisebms --ref origin/<that branch>   # expect "matches"
```

Files changed by this row and where they land: `release_gate.py` -> `~/`, `~/gate2/`, `~/nightly-gate/`; `release_gate2.sh`,
`gate_entry.py`, `branch_check.sh`, `selftest_gate_engine_2580.py` -> `~/gate2/`; `engine_sync.py` -> `~/gate2/` and `~/`.
`selftest_engine_sync.py` is not in the install map (it runs from a checkout). After this row a plain
`engine_sync.py install --src <checkout> --apply` (no `--files`) installs every strict file, which is the simpler choice.
Because `engine_sync.py` and `gate_release.sh` are strict now, install them together with the rest: a gate of a tree with this row
against an older installed `engine_sync.py` reports drift on the older judge's rows only; once this `engine_sync.py` is installed, a
tree WITHOUT this row (an older branch) is refused for `release_gate.py` / `gate_entry.py` / `release_gate2.sh` / `engine_sync.py`
drift unless `--engine-drift-ok`. Then run `python3 ~/gate2/selftest_gate_engine_2580.py` (it imports its neighbours in `~/gate2`).
