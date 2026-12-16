# SHIFT-SCOPE-LIMIT-2670 - the shift summary's incidents section filters by permission before it caps

Branch `pilot/SHIFT-SCOPE-LIMIT-2670` from `origin/pilot/INCIDENTS-SCOPE-LIMIT-2670` (`6dfe717bd`), to use that row's permission clause;
worktree `C:\cloude\wt-incscope-2670` (switched to this branch). Target: 2.67, **after** INCIDENTS-SCOPE-LIMIT-2670 (this branch contains
it). No other branch changes `services/shift_summary.py` (checked: SHIFT-AUTO-2670 and the trains 2.65 / 2.66 / 2.67 leave it as on
main), so the row is built on main's file. No migration, no new setting or permission, no change to the screens or to the answer's shape.
Source: the lead's decision on question 1 of INCIDENTS-SCOPE-LIMIT-2670 ("the same pattern in the shift summary").

## State and next step

**15.12 night: code done, tests written first (red, then green); runner checks in progress.** Commits: `d9db30c2a` (the failing
tests), `bd537bbec` (the fix), then this note. PC: red on the old code 4 of 5 failed; green, the two new test files 11 passed. Runner
results (section 4) when the job lands: it is queued in `~/work/slotc.sh` v3 (`~/work/shiftscope2670_job.sh`; log
`~/work/SHIFT-SCOPE-LIMIT-2670-out/log.txt`; it removes its own worktree at the end).

Next: the lead merges INCIDENTS-SCOPE-LIMIT-2670 and then this row into the 2.67 train (or this row alone: it contains the other) and adds
the registry lines of section 5. The other sections of the shift summary have the same cap-before-filter shape with other rules; they are
listed in section 2, not changed (an open question in the report).

## 1. The fault

`services/shift_summary.incidents` (the "live incidents" section of `GET /reports/shift`, SHIFT-HANDOVER-2640) ran

    SELECT floor_id, opened_at, closed_at FROM incidents WHERE opened_at < ? AND (closed_at IS NULL OR closed_at >= ?) LIMIT 5000

and only then kept the rows the reader may read (`events.read` at the incident's floor, else the installation - the incidents list's
rule). With more than 5000 incidents in the window (at most 72 hours), a reader scoped to one building counted only those of their
incidents that happened to be among the first 5000 rows read - in the test, **none** - and the section said the list was cut.

## 2. The sections of the shift summary, one by one

| Section | Rule of what the reader may see | Cap before the rule? | Here |
|---|---|---|---|
| live incidents | `events.read` at the incident's floor (the incidents list's rule) | yes, 5000 | **fixed** |
| tickets | the tickets module's own rule (`tickets/access.visible_by_ids`) | yes, 5000 ids | not changed |
| alarms, doors, devices | the inbox rule (`notify_visibility.Reach.can_see`) over notification rows | yes, 5000 rows | not changed |
| temperature | the inbox rule per unit | yes, 5000 rows | not changed |
| elevators | the inbox rule per elevator; read elevator by elevator | no cap | - |
| generator | all or nothing (one inbox check) | no (nothing is read when refused) | - |

Each of the unchanged sections says `truncated` when its cap is reached, so the summary never hides the cut; but a scoped reader's counts
there can be too small in the same way. Their rules are not a floor list, so the incidents' clause does not fit them; a fix would read the
rows in pages in a fixed order, apply the existing rule, and stop at the cap of the reader's own rows. Reported as an open question.

## 3. The change

- `services/incidents.py`: the incidents' permission clause of INCIDENTS-SCOPE-LIMIT-2670 is public now, `scope_clause(conn, principal,
  status="all")` (it was `_readable`); `visible()` calls it by the new name, nothing else there changes.
- `services/shift_summary.incidents`: the clause goes into the statement and `LIMIT ROW_CAP` after it; no rows are read when the reader
  may read no incident. `truncated` now means the reader's own incidents in the window reached the cap.
- A reader of every incident gets no clause: the same statement as before, so the same rows and the same counts (a test compares the old
  algorithm). A deny on a floor still holds (tested).
- Cost: the floors pass of `scope_clause("all")` is a covering scan of `idx_incidents_floor`; the section's statement has no index on its
  window before or after (the same scan as before), with the floor clause as one more filter. No migration.

## 4. Checks

Real results only.

| Check | Where, commit | Result |
|---|---|---|
| `tests/test_shift_scope_limit_2670.py` (new, 5 tests) on the old code | PC, `d9db30c2a` | **4 failed, 1 passed** (the one that passes: a reader of nothing) |
| the same file and `test_incidents_scope_limit_2670.py`, after the fix | PC, `bd537bbec` | 11 passed |
| runner: static check, red, 7 touched backend files, trial merges into `release/2670-all` and `pilot/ALARM-STATS-2670` | runner, `~/work/slotc.sh` v3 | NOT_RUN yet: queued at hand-off (log `~/work/SHIFT-SCOPE-LIMIT-2670-out/log.txt`) |
| a device, Home Assistant, the lab, the screens | - | NOT_RUN (nothing here touches them; no screen change) |
| the full backend suite, the full browser suite, a release gate | - | NOT_RUN (not this row's to start) |

What was red on the old code, with numbers (a one-building reader; 5100 incidents of another building in the window, read first):

1. the reader's section: **0 opened, 0 closed, 0 open** instead of 3, 2, 2;
2. through `GET /reports/shift?range=24h`: **0** of the reader's 4 open incidents;
3. a reader of the whole installation with a deny on the other building's floor: **0, 0, 0 and "cut"** instead of 50, 30, 20 and not cut
   (the administrator's counts were the same before and after - that part passed);
4. the statement had no floor clause.

## 5. Registry lines for the lead (`management/*.json` is not edited here)

- tasks: `SHIFT-SCOPE-LIMIT-2670` - the shift summary's live incidents section filters by permission before its 5000 cap, so a reader of
  one building is not hidden behind incidents of other buildings; status: review (mergeable; target 2.67, after / with
  INCIDENTS-SCOPE-LIMIT-2670; no migration).
- test catalogue, new: `smplwise_vms/backend/tests/test_shift_scope_limit_2670.py` (backend, 5).
- optional follow-up (not opened): the same cap-before-filter shape in the shift summary's tickets, notification-based (alarms, doors,
  devices) and temperature sections (section 2).
