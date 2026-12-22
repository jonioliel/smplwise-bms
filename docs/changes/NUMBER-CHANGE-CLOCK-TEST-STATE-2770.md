# NUMBER-CHANGE-CLOCK-TEST-STATE-2770 - a test left the order stamps ahead of the clock for the tests after it

| | |
|---|---|
| Branch | `pilot/NUMBER-CHANGE-CLOCK-TEST-STATE-2770`, from `v2.76.0` (`1c6492407`) |
| Status | REVIEW proposed (section "Registry lines") |
| Product code | no change: one test file |
| Next step | the 2.77 train merges it |

## What was flaky

Nightly of 2026-12-22 on main `61998ee5c` (PASS, 1 flaky): `tests/test_tenants_number_change_clock_2750.py`,
`test_the_change_and_the_holders_rows_carry_increasing_stamps_that_never_leave_in_a_copy` failed in its shard and passed alone. The
change's order stamp was after the second in which the request ended.

## Cause

`gate_number_watch._last_order` belongs to the process and only goes up. `test_a_change_after_a_clock_stepped_back_...` writes stamps
5 seconds ahead of the clock, and the change it makes is stamped above them. The stamps then stay ahead for up to 5 seconds. When the
tests in between take less than that, the next change is stamped after the second it was made in. That is what the product is meant to
do; the assertion compares the stamp with the clock, so it needs a process whose stamps start from the clock.

## Fix

An autouse fixture in the file starts every test from the clock (`_last_order` = 0, put back after the test), as after a restart of the
add-on. No assertion was changed.

## Tests (test server, Python 3.12)

| Check | Result |
|---|---|
| The two tests in one process, before the fix | 1 failed, 1 passed (the nightly's failure) |
| The two tests in one process, after the fix | 2 passed |
| The whole file, after the fix | 14 passed |
| `ruff check` on the file | clean |

**NOT_RUN**: the full backend suite and the release gate.

## Registry lines (management/*.json not edited)

* `management/tasks.json`, new row `NUMBER-CHANGE-CLOCK-TEST-STATE-2770`: `status` `REVIEW`, `branch`
  `pilot/NUMBER-CHANGE-CLOCK-TEST-STATE-2770`, base `1c6492407`.
* `management/test_catalog.json`, new row `AT-NUMBER-CHANGE-CLOCK-TEST-STATE-2770-1`: `status` `NOT_RUN` as a catalog record, `evidence`
  `["docs/changes/NUMBER-CHANGE-CLOCK-TEST-STATE-2770.md"]`, test file
  `smplwise_vms/backend/tests/test_tenants_number_change_clock_2750.py`.
