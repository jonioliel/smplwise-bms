# GATE-FLAKY-CD4-2750 - test_cd4_06 no longer depends on timing

Change note. Row: `GATE-FLAKY-CD4-2750` (QA, BACKLOG -> REVIEW). Base: `origin/pilot/TRAIN-2750` (`4638984da`). Branch: `pilot/GATE-FLAKY-CD4-2750`.
Only a test file changes; no product code.

## 1. Problem

`smplwise_vms/backend/tests/test_fix_cd4_2572.py::test_cd4_06_a_snapshot_that_failed_twice_is_repaired_once_by_a_reconcile` failed on the
test server when the tests ran in one process, and passed when they ran in several short processes.

## 2. Diagnosis

The product code is correct. The race is in the test:

- The repair after a lost connect snapshot is a task that sleeps `SNAPSHOT_REPAIR_DELAY_S` (the test set 0.2 s) and then runs a state reconcile,
  which clears `STATE.snapshot_pending`.
- The test script polls (every 0.02 s) until the snapshot job has failed twice and then reads `snapshot_pending`, expecting `True`
  ("the flag stays until the repair stored the listing"). That read has to happen inside the 0.2 s window. On a busy machine, or in a long
  process with threads and tasks left by earlier tests, the poll can run later than 0.2 s, the repair has already cleared the flag, and
  `flag_before` is `False`.
- The 0.2 s `DRAIN_S` is only a timeout that must run out while the gate job keeps the worker busy; no outcome depends on how long it takes.

Measured on the PC (Windows, Python 3.12 venv of the main checkout), the old test alone: 50 of 50 pass, also under CPU load (16 busy Python
processes on 8 cores). So the single test is not flaky by itself on this machine; the failure needs the longer stall that a long process on
the server produces. Whether the server stall comes from load or from state left by earlier files was not measured on the server (closed,
NOT_RUN). The race exists in both cases, and the fix removes it in both.

## 3. Fix (test only)

- `SNAPSHOT_REPAIR_DELAY_S` is 0.0: the repair does not wait on a timer.
- The fake Home Assistant `call` is wrapped: once the snapshot job has failed twice, the repair reconcile's `get_states` waits on an
  `asyncio.Event` (`hold["release"]`). The script waits until that call has arrived (the repair is scheduled and has stored nothing), reads
  the flag, then releases the event and waits for the flag to clear.
- It guards the same behaviour: the job is not looped (`calls == 2`); the flag is set until the repair; one reconcile stores the listing
  and clears flag and error; the row has the new state.

## 4. Proof

Machine: the PC. Every run through `run_heavy.sh`. Python: the main checkout's venv (3.12.10). In-process loops: `pytest.main` 50 times in
one Python process.

| Run | Result |
|---|---|
| Old test, alone, 50 runs in one process | 50 of 50 pass |
| Old test, 50 runs, 16 busy processes on 8 cores | 50 of 50 pass |
| New test, 50 runs, 16 busy processes on 8 cores | 50 of 50 pass |
| Old and new test after the earlier files in alphabetical order | NOT_RUN (the run_heavy queue held 10 jobs; see 5) |
| Mutant 1: the reconcile no longer clears `snapshot_pending` | the test fails |
| Mutant 2: the repair is never scheduled (`schedule_snapshot_repair` returns before scheduling) | the test fails |
| Mutant 3: the flag is cleared when the job fails the second time | the test fails |
| `ruff check` (ruff 0.17.5 of the PC's Python) on the test file | all checks passed |

The mutants were applied to `smplwise/services/ha_sync.py` for one run each and restored from git; the product file is unchanged.

TDD note: the race could not be reproduced on the PC, so there is no red-on-base commit. The mutants are the proof that the test still guards
the behaviour. The new test alone is not run 50 times in "one process with all other files" (NOT_RUN, see 5).

## 5. NOT_RUN

- The whole suite in one process on the server, and the 50 repeats after the earlier files there. Command for the server, after the gate:
  `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -p no:cacheprovider tests/<earlier files> tests/test_fix_cd4_2572.py -q`
  inside a detached worktree of this branch, repeated 50 times.
- The same on the PC, after the 34 earlier files that import `ha_sync` (the list: every `tests/test_*.py` before `test_fix_cd4_2572.py` that contains
  `ha_sync`), under CPU load: `bash run_heavy.sh <venv python> -m pytest -q <those files> tests/test_fix_cd4_2572.py`, 2 to 3 repeats.
- The first real gate run with the fix.

## 6. Registry lines (management/*.json not edited)

- `tasks.json` GATE-FLAKY-CD4-2750: `status` REVIEW; evidence line: "2026-12-20: the race is in the test (a 0.2 s repair timer against a polling
  script that reads the flag); the repair now waits on an explicit event in the fake Home Assistant call, no timer; 50 of 50 pass on the PC
  alone and under 2x CPU load; three product mutants fail the test; ruff clean; the server runs NOT_RUN (docs/changes/GATE-FLAKY-CD4-2750.md)."
- `test_catalog.json` AT-GATE-FLAKY-CD4-2750-1: `status` PASS (fake Home Assistant, in-process), `commit` the head of
  `pilot/GATE-FLAKY-CD4-2750`, `environment` "Windows PC, Python 3.12 venv, run_heavy.sh, no gate", `evidence`
  `docs/changes/GATE-FLAKY-CD4-2750.md`, `executed_at` 2026-12-20. Note: the server runs NOT_RUN.

## 7. Open questions

1. Should the other tests that patch a short real delay (0.2 s timers and polling) get the same treatment? **a. Only when one of them
   flakes** (recommended); b. a sweep row for all `monkeypatch.setattr(ha_sync, ..._S, 0.x)` tests.
