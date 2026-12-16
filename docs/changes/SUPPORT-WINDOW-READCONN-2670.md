# SUPPORT-WINDOW-READCONN-2670 - the installer's two read routes failed with 500 while another request held the write lock

## State and next step
- **State:** round 1 fixed and merged (sections 1-5; RELEASE-2670-ALL, section 11). Round 2 - the eight findings of the security review
  of 16.12 (`private/review/REVIEW_SUPPORT_WINDOW_READCONN_2026-12-16.md`, verdict "approved with fixes") - fixed, each with a test that
  failed first (section 6), and merged into the 2.67 train (RELEASE-2670-ALL, section 12). Branch `pilot/SUPPORT-WINDOW-READCONN-2670`,
  round 1 cut from `b0310cbcc`, round 2 built on the train head `bb09d3ad7`.
- **Next step:** none for this row; the train's release gate runs the whole suite.
- **Where round 2 changed round 1:** a row is kept only while the closer runs (not with `SW_SUPPORT_WINDOW_WORKER=0`); a kept row's `at`
  is the moment of the refusal and `written_at` is in its details (round 1 had `refused_at` in details); the `not_installer` row is
  throttled; `not_done` is replaced by `is_due` / `noted`; the shutdown step is `write_late_rows_at_shutdown`. Sections 3 and 4 describe
  round 1 as it was merged; section 6 is the current state.

Found on the 2.67 train: `tests/test_get_routes_read_conn.py::test_converted_get_answers_while_the_write_lock_is_held` failed for
`GET /api/v1/support-window/session` and `GET /api/v1/support-window/technical` (both came with SUPPORT-WINDOW-2670). No site, Home
Assistant, WisKey or device was touched. All data in the tests is invented.

## 1. Root cause
Both routes read on the request's READ connection (`current_principal_ro` + `get_read_conn`), as the read-connection rule wants. For any
caller that is not the installer of the open window (in the test: the bootstrap administrator), `support_windows.own_row` refuses with
403 `support_window_only` and writes the refusal's audit row (`support.window.refused`, reason `not_installer`) through `audit.audit`,
which on a read connection writes through `db.write_aside()`. That side transaction waits for the write lock for the full
`BUSY_TIMEOUT_S` (10 s); while another connection holds the lock it then raises "database is locked", and the GET answered 500
`database_busy` instead of its 403.

## 2. What the existing code does for this case (precedents read before the fix)
- **No deferred audit queue exists.** `services/delayed_worker.py` is the e-mail / WhatsApp sender skeleton, not an audit writer;
  `savepoints.begin_deferred` is a lock-free read mode; the "written behind" pieces (`ha_user_auth` limiter counters, the notice board's
  last-seen) write counters, not audit rows.
- **`WRITES_ASIDE_HERE` in the test** lists ten GET routes whose refusal row is written aside (people messages, the compliance matrix,
  the PTZ refusal, five wall routes). They are exempted from the held-lock check: they still wait the full lock time and answer 500 when
  it stays busy. Adding the two routes there would make the test pass but break the rule of this row (a GET does not fail because of the
  write lock), so it was not done.
- **`routers/presence.py` (CR-W2-FOLLOWUPS-2441, FIX-SA3-2571)** is the precedent for the rule itself: "a GET here answers from its read
  connection whatever the write lock is doing"; its side rows, a device refusal's audit row included, wait `SIDE_WAIT_S` (0.5 s) at most.
  There a busy lock leaves the row to the next poll or the next refusal - acceptable for a polling phone, not for a security refusal that
  may never be repeated.
- **The support window's own closer** (`support_windows.worker_loop`, once a second) already writes later what failed to be written (a
  close that failed before its commit). The kept refusal rows are written by that same loop - no new thread or worker.

## 3. The fix
`smplwise_vms/backend/smplwise/services/support_windows.py`
- `_write_or_keep(db, row)`: the refusal row in a short side transaction that waits `REFUSAL_ROW_WAIT_S` (0.5 s, as presence's
  `SIDE_WAIT_S`) for the lock. Still busy: the row is kept in memory (`_LATE`, at most `LATE_ROWS_MAX` = 200) with the moment of the
  refusal in its details (`refused_at`; the row's own `at` is the moment it was written), and the refusal is answered at once. Any failure
  other than a busy lock is raised as before.
- `own_row`: on a read connection (the two GET routes) the refusal row goes through `_write_or_keep`; past the cap it falls back to the
  old path (`audit.audit`, waiting the full lock time - a row is never dropped). On a write connection (the three POST routes) it is
  written on the request's own connection, committed with the refusal, unchanged.
- `_audit_refusal` (the gate's refusal of a support user outside the window's scope) uses the same helper. Before, a busy lock made it wait
  10 s and then give the row up with a log line; now the row is kept and written later. Past the cap: the old full write, then the old
  log line.
- `write_late_rows(db)`: every kept row in one write transaction, oldest first, waiting for the lock like any writer. Still busy: the rows
  go back to the front of the list for the next second. Any other failure: logged and given up (the earlier behaviour of a refusal row
  that failed). Never raises.
- `worker_loop`: once a second, when rows wait (`late_rows_waiting`, memory only), `write_late_rows` runs before the closer's own step.
- `not_done(user_id, what)`: undoes a `due` mark (below). `reset_for_tests` and `register_reset` include `_LATE`.

`smplwise_vms/backend/smplwise/routers/support_window.py` - `GET /support-window/technical`, the installer's own successful view: its
`support.technical.viewed` row stays synchronous (the rule of every audited read, e.g. `GET /reports/viewing`: the data is not handed out
without its row, 500 `database_busy` while the lock stays busy). Found while testing that path: `sw.due(..., "view")` started the
10-minute pause BEFORE the row was written, so after a view refused for the lock the next view was handed out with no row at all. A view
whose row was not written now calls `sw.not_done`, so the next view writes it.

`smplwise_vms/backend/smplwise/main.py` - one shutdown step after the rate limiter's final flush: `support_windows.write_late_rows`, so the
kept rows reach the database before the process ends.

What is still not covered: a process that dies (power loss, kill -9) while rows are kept loses those rows - at most the refusals of the
seconds in which the lock was held; with `SW_SUPPORT_WINDOW_WORKER=0` (the closer's kill switch) the rows are written only at shutdown.
Neither existed as a better guarantee before: the gate's row was given up, and the two GETs failed.

## 4. Tests (PC, through `run_heavy.sh`, one file per process)
The seven new tests are in `tests/test_support_window_2670.py`, section 11. Holding the lock: a second connection in `BEGIN IMMEDIATE`
(as `test_get_routes_read_conn`), with `db.BUSY_TIMEOUT_S` shortened to 1-3 s so a request that still waited fails within the test.

**Red** - the base code (`b0310cbcc`: service, router and `main.py` as on the train) with only the new tests, `-k` selecting them and
one existing test the filter also matches: **7 failed, 1 passed** (the existing diagnostics test).

| test | on the base code | with the fix |
|---|---|---|
| `test_the_installers_own_reads_answer_while_the_write_lock_is_held_and_the_refusal_row_follows` | 500 `database_busy` for `GET /api/v1/support-window/session` (the train's failure) | pass: 4 refusals (administrator and a remote operator, both routes) answered 403 in under 2 s; 0 rows during the lock, 4 rows after it, each with its request id and `refused_at` |
| `test_the_closer_writes_the_kept_refusal_rows` | 500 instead of 403 | pass: `worker_loop` writes the kept row |
| `test_a_kept_row_stays_kept_while_the_lock_is_still_busy` | 500 instead of 403 | pass |
| `test_the_gates_refusal_row_is_kept_too_while_the_write_lock_is_held` | the refusal took 3.05 s (the full lock wait, then the row was given up) | pass: answered at once, the row follows |
| `test_a_technical_view_whose_row_could_not_be_written_starts_no_pause` | `0 == 1`: the next view was handed out with no row | pass: one `support.technical.viewed` row |
| `test_past_the_cap_a_refusal_waits_for_the_lock_itself_and_no_row_is_dropped` | AttributeError (`LATE_ROWS_MAX` does not exist; the first GET was already a 500) | pass |
| `test_without_a_held_lock_the_refusal_row_is_written_at_once` | AttributeError (`late_rows_waiting` does not exist) after its row check passed: it pins the normal path, which was already right | pass |

**Green** on the branch head `e5eee7725`:

| file | result |
|---|---|
| `tests/test_get_routes_read_conn.py` (whole file) | 792 passed, 0 failed (12 min) |
| `tests/test_support_window_2670.py` (whole file) | 61 passed, 0 failed (8 min) |
| `tests/test_audited_refusals_sa2_04.py` | 13 passed |
| `tests/test_refusal_audit_throttle.py` | 5 passed |
| `tests/test_singletons_registered.py` (the new `_LATE` is registered) | 4 passed |
| `tests/test_shutdown_safely.py` (`main.py`'s new shutdown step) | 3 passed |
| `tests/test_error_contract_inventory_2490.py` | 7 passed |
| `tests/test_mfa_stepup_gates_2490.py` | 20 passed, **1 failed**: `test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed`, the single route `POST /recording-proof/check` - the known failure of the train's base, closed by the 2.66 merge; not touched here |
| `ruff check --select F` on the three changed modules and the test file | no findings |

NOT_RUN: the whole backend suite, the browser suite and the release gate (the lead's). No runner job.

## 5. Registry lines (for the lead; this agent does not edit `management/*.json`)
- Row `SUPPORT-WINDOW-READCONN-2670` (PILOT, 2.67): the installer's two read routes answer their refusal while the write lock is held;
  the refusal rows the lock kept out are written by the support window's closer, named in the log while they wait; the `not_installer`
  row is throttled to one per user in five minutes; the technical view's pause starts only with its row. Files:
  `services/support_windows.py`, `routers/support_window.py`, `main.py`, `audit.py` (optional `at`), `tests/test_support_window_2670.py`,
  `tests/test_get_routes_read_conn.py` (one fixture line, section 6).
- Test catalog: `tests/test_support_window_2670.py` gains sixteen tests over the two rounds (sections 11 and 12 of the file); no new file.

## 6. Round 2 - the security review of 16.12

The review (static reading, no tests run by it) found no critical or high finding; F1 and F2 medium, F3-F8 low. The lead asked for all
eight, and overruled the round-1 choice on F6 (`at` must be the time of the action, MASTER_SPEC section 11).

| # | finding | fix | test (section 12 of the file, unless named) |
|---|---|---|---|
| F1 | A kept row lives only in memory: a crash before the closer comes leaves no trace | When a row is kept, one WARNING line in the application log with ids only: `action`, `reason`, `user_id`, `request_id`, `refused_at` (no name, no display name). The same line for every row given up (F3) and every row still not written at shutdown (F4) | `test_f1_a_kept_row_leaves_a_log_line_with_ids_only` |
| F2 | The `not_installer` row was unthrottled: any signed-in user (the two GET routes need no permission) wrote one row per request, and could fill the 200-row buffer | One row per user in `REFUSAL_AUDIT_EVERY_S` (5 min, the gate's window) through the existing throttle `ha_user_auth.RefusalAudits` (a subclass `_OwnRouteRefusals` with that window; key `not_installer\|<user id>`). The refusals between are counted into the next row (`details.repeats`) or, when the user stops, written by the closer as an end-of-window row (`details.summary = window_end`); a row that could not be written (500) is not folded away - the next refusal writes one and counts it (`missed`). The two "never dropped" comments are corrected: past the cap, a row whose full wait also fails is not written (logged by the gate; own_row answers 500 and the next refusal counts it) | `test_f2_the_not_installer_row_is_written_once_per_user_in_five_minutes_and_the_next_counts_the_rest`, `test_f2_the_count_of_a_user_who_stopped_is_written_by_the_closer`, `test_past_the_cap_a_refusal_waits_for_the_lock_itself_and_the_next_one_counts_it`; `test_the_installers_own_routes_answer_nobody_else` now expects one row per user |
| F3 | One non-busy failure gave up the whole batch | After a batch failure that is not a busy lock, row by row (`_one_by_one`), each in its own transaction: a busy lock or a full data disk (`db.is_storage_full`) keeps that row and the rest; any other failure gives up that row alone, named in the log | `test_f3_one_bad_row_does_not_cost_the_others_and_a_full_disk_keeps_them` |
| F4 | Shutdown: a busy lock or a closer write still running in its thread lost rows with no line | `_LATE_WRITE`: one `write_late_rows` at a time, so the shutdown's waits for the closer's. The shutdown step is `write_late_rows_at_shutdown`: every folded count (window over or not), one last write, then a log line for every row left | `test_f4_shutdown_waits_for_the_closers_write_and_names_every_row_left` |
| F5 | The cap was soft (rows on their way did not count) | `_IN_FLIGHT` counts the rows the closer took; the cap is `len(_LATE) + _IN_FLIGHT` | `test_f5_the_cap_counts_the_rows_on_their_way` |
| F6 | `at` was the write time | A kept row is written with `at` = the moment of the refusal and `details.written_at` = the moment it reached the database. `audit()` / `_write_audit()` take an optional `at` (None = now: the default is unchanged and no existing caller was changed). The manager's summary (`_summary`, by `at` between the opening and the end plus 15 min) now counts a gate refusal written late. `permission_revision` is still read when the row is written | `test_f6_a_late_row_carries_the_moment_of_the_refusal_and_the_managers_summary_counts_it` |
| F7 | With `SW_SUPPORT_WINDOW_WORKER=0` kept rows waited until shutdown | `_CLOSER_RUNNING`, set by `worker_loop` while it runs (cleared in its `finally`): only then is a row kept; otherwise the refusal waits for the lock as before | `test_f7_with_the_closer_switched_off_a_refusal_waits_for_the_lock_as_before`; `test_the_closer_writes_the_kept_refusal_rows` checks the flag is cleared |
| F8 | Technical view: the pause was marked before the row, so a second view at the same moment was handed out with no row | `is_due` (no mark) before, `noted` after the row is written; two views at once write two rows, never none. `not_done` (round 1) is gone | `test_f8_the_view_pause_starts_only_once_its_row_is_written`; `test_a_technical_view_whose_row_could_not_be_written_starts_no_pause` still passes |

`tests/test_get_routes_read_conn.py` gains one line in `test_converted_get_answers_while_the_write_lock_is_held`: it sets the closer's
flag (`support_windows._CLOSER_RUNNING`), because that test builds the app without its lifespan and `tests/conftest.py` switches the
closer off, while in the product `main.py` starts it. Without the line the two routes would wait for the lock (F7's rule) and fail there;
F7's own test checks the closer-off behaviour.

**Red** - the new and adjusted tests against the train head `bb09d3ad7` (round 1): **13 failed, 5 passed**, each failure behavioural:

| test | on `bb09d3ad7` |
|---|---|
| `test_the_installers_own_routes_answer_nobody_else` | 10 rows instead of 2 (F2) |
| `test_the_installers_own_reads_answer_while_the_write_lock_is_held_and_the_refusal_row_follows` | 4 kept rows instead of 2 (F2) |
| `test_the_closer_writes_the_kept_refusal_rows` | the flag still set after the loop ended (F7) |
| `test_past_the_cap_a_refusal_waits_for_the_lock_itself_and_the_next_one_counts_it` | the next row did not count the failed one (`[None] == [1]`) |
| `test_f1_...` | no log line (`0 == 1`) |
| `test_f2_..._next_counts_the_rest` | 5 rows instead of 1 |
| `test_f2_the_count_of_a_user_who_stopped_...` | 3 rows instead of 1 |
| `test_f3_...` | the whole batch given up (`0 == 2`) |
| `test_f4_...` | no line for the row left at shutdown (`0 == 1`) |
| `test_f5_...` | a third row kept while two were on their way |
| `test_f6_...` | `at` = the write time two hours later |
| `test_f7_...` | 403 with the row kept instead of waiting for the lock |
| `test_f8_...` | the pause was marked while the row was being written (`[True]`) |

The five that passed are the unchanged round-1 tests and one existing test the `-k` filter also matched.

**Green** (the same filter, before the last small change to `missed`, which keeps the actor for an end-of-window row): **18 passed, 0
failed**. Then the whole files on the branch head `47a5e4492`, each in its own process through `run_heavy.sh`:

| file | result |
|---|---|
| `tests/test_support_window_2670.py` (whole file: 61 before + 9 new) | 70 passed, 0 failed |
| `tests/test_get_routes_read_conn.py` (whole file) | 792 passed, 0 failed |
| `tests/test_audited_refusals_sa2_04.py` (the only `test_audit*` file) | 13 passed |
| `tests/test_refusal_audit_throttle.py` (the throttle class reused here) | 5 passed |
| `tests/test_singletons_registered.py` (`_OWN_REFUSALS`, `_IN_FLIGHT`, `_CLOSER_RUNNING` registered) | 4 passed |
| `tests/test_shutdown_safely.py` (the new shutdown step) | 3 passed |
| `tests/test_error_contract_inventory_2490.py` | 7 passed |
| `tests/test_mfa_stepup_gates_2490.py` | 20 passed, 1 failed: `POST /recording-proof/check` only - the known failure of the train's base, closed by the 2.66 merge; not touched |
| `ruff check --select F` over `smplwise/` and the two test files | one finding, not in this row: `services/shift_delivery.py:45` `shift_text` imported but unused (on the train head already; reported to the lead, not changed here). None in the files of this row |

NOT_RUN: the whole backend suite, the browser suite and the release gate (the lead's). No runner job.
