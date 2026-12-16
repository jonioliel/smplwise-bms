# INCIDENTS-SCOPE-LIMIT-2670 - the incidents list filters by permission before it caps

Branch `pilot/INCIDENTS-SCOPE-LIMIT-2670` from `origin/main` (`a7d31bcfc`, v2.64.1); worktree `C:\cloude\wt-incscope-2670`. Target: 2.67
(with ALARM-STATS-2670, which reported this as a follow-up of its review item M1). No migration, no new setting, no new permission, no
change to the screens or to any answer's shape. Source: `REVIEW_ALARM_STATS_2026-12-15` (M1: "500 before the scope filter") and
`docs/changes/ALARM-STATS-2670.md` section 2c on `origin/pilot/ALARM-STATS-2670` (the queue was fixed there; the summary and the closed list
were left to this row).

## State and next step

**15.12 night: done, checks green; ready for the 2.67 train.** Commits: `4c8862aed` (the failing tests), `dbcc50ba1` (the fix),
`2d468e833` (a faster test helper, no rule change), then this note. Red on the old code: 4 of 6 failed (PC and runner). Green: the new
file 6 passed (PC); the four touched backend files 58 passed, the static check 0 findings (runner); a trial merge into
`origin/pilot/ALARM-STATS-2670` is clean and its four backend files pass, 101 (runner). Details in section 4.

Next: the lead merges the row into the 2.67 train (it merges cleanly beside ALARM-STATS-2670: the two rows change different parts of
`services/incidents.py`) and adds the registry lines of section 5. Reported, not changed here (another row's file): the shift handover's
incident counts read `LIMIT ROW_CAP` rows before the permission filter (section 2, "the same pattern elsewhere"). Not run: the full
backend suite, the browser suites, a release gate, any device.

## 1. The fault

`services/incidents.visible()` - the incidents list - ran

    SELECT * FROM incidents [WHERE status = ?] ORDER BY CASE status ... END, opened_at DESC, rowid DESC LIMIT 500

and only then kept, in Python, the rows the reader may read (`events.read` at the incident's floor, else the installation:
`target_of`). The permission filter therefore saw only the 500 newest incidents. A reader whose scope is one building, with 500 newer
incidents in another building, got fewer of their own incidents than they may read, and often none:

- `GET /incidents/summary` - the shell's pill (`open`), `latest_id` / `latest_title` and `open_ids` (the station's automatic jump);
- `GET /incidents?status=closed|open|all` - the list page, including the closed list.

A reader who may read everything was not affected (every row passed the filter).

## 2. Who calls it

| Caller | What it shows | Before (one-building reader, 600 newer incidents elsewhere) |
|---|---|---|
| `services/incidents.summary` -> `GET /incidents/summary` | the pill's count, the newest, `open_ids` (at most 500, `SUMMARY_MAX`) | 0 of 5 open |
| `routers/incidents.list_incidents` -> `GET /incidents` | the list page: open, closed, all (`limit` 1..200) | open 0 of 5, closed 0 of 7, all 0 of 12 |
| on `origin/pilot/ALARM-STATS-2670` (not on main yet): the same route, the closed part while the alarm procedure is on | the closed view | the same as the closed list (the queue has its own read there) |

No other code reads `visible()` (searched the whole backend). The signature, the order and the cap stay, so the ALARM-STATS-2670 call
works unchanged.

**The same pattern elsewhere (reported, not changed):** `services/shift_summary.incidents` (SHIFT-HANDOVER-2640) reads
`... LIMIT ROW_CAP` incidents of the window and filters them by permission after; it does say `truncated` when the cap is reached, but a
scoped reader's counts can still be too small. Another row's file; a small follow-up row if wanted (the same clause fits there).

## 3. The change (`services/incidents.py`)

- `_readable(conn, principal, status)` (public as `scope_clause` since SHIFT-SCOPE-LIMIT-2670, which uses it too): one `authorize(events.read)` per **distinct floor** the incidents of that status name, at
  `target_of` (the floor, else the installation) - the same decision as before, taken per target instead of per row of a capped page.
  It returns no clause when every one is readable, `None` when none is, else
  `(floor_id IN (SELECT value FROM json_each(?)) OR floor_id IS NULL)` (only the parts that apply; one parameter for any number of
  floors, the form `rules_store` already uses).
- `visible()` puts that clause into its statement, and the cap after it: `LIMIT max(1, min(limit, LIST_MAX))`, `LIST_MAX = 500` (the
  cap the list always had; "at least one" keeps what the old loop did for a limit below one - no caller passes one).
- A reader of everything gets no clause: the same rows in the same order as before (a test compares the old algorithm for open / closed /
  all and limits 1 / 50 / 200 / 500).
- For one status the order is `opened_at DESC, rowid DESC` alone: the `CASE status` term is constant there, and without it
  `idx_incidents_status (status, opened_at)` gives the order, so the page stops at the limit instead of sorting every row of that status
  (the old statement sorted them all: `USE TEMP B-TREE FOR ORDER BY`).

Unchanged: who may read what (deny on a floor still wins; an incident on a deleted floor or on a floor id the floors table does not hold
follows `authorize` at that target, as before - tested), the summary's 500 cap and shape, the list's shape, the screens.

### Cost (query plans, SQLite 3.49, from the test database)

| Statement | Plan |
|---|---|
| floors of one status | `SEARCH incidents USING INDEX idx_incidents_status (status=?)` + a small distinct set |
| floors of all | `SCAN incidents USING COVERING INDEX idx_incidents_floor` |
| page of one status, any reader | `SEARCH incidents USING INDEX idx_incidents_status (status=?)`, no sort, stops at the limit |
| page of all, a scoped reader | `SEARCH incidents USING INDEX idx_incidents_floor (floor_id=?)` + sort of the reader's rows |
| page of all, a reader of everything | `SCAN incidents` + sort - the statement of before, unchanged |

The summary (polled by every open shell) reads the open incidents' floors on the status index and then at most 500 rows on the same
index; before, it read and sorted every open incident. Existing indexes only; no migration (none reserved or needed).

## 4. Checks

Real results only. "Runner" = a worktree `~/work/INCIDENTS-SCOPE-LIMIT-2670` (removed after the run), the job inside `~/work/slotc.sh`,
logs kept in `~/work/INCIDENTS-SCOPE-LIMIT-2670-out/`. The runner's pytest prints no summary line in this setup (seen by other rows
too), so its counts are the progress dots: `.` passed, `F` failed, `E` error, `s` skipped.

| Check | Where, commit | Result |
|---|---|---|
| `tests/test_incidents_scope_limit_2670.py` (new, 6 tests) on the **old** code (the file of `origin/main` swapped in) | PC | **4 failed, 2 passed** (the two that pass: the reader of everything gets the old answer - true before too - and a reader of nothing) |
| the same file at the test commit (old code) | runner, `4c8862aed` | **4 failed, 2 passed** (`FF.F.F`), rc 1 - the same four |
| the same file, after the fix | PC, `dbcc50ba1`; again with the faster helper (`2d468e833`) | 6 passed; 6 passed |
| before / after counts, one-building reader (5 open + 7 closed of theirs; 600 open + 600 closed + 3 installation incidents newer, elsewhere) | PC, scratch script with the test's own copy of the old algorithm | summary 0 -> 5; open list 0 -> 5; closed list (limit 50) 0 -> 7; all (limit 200) 0 -> 12 |
| the same, the administrator | PC | open (500) 500 -> 500; open (200) 200 -> 200; closed (50) 50 -> 50; all (200) 200 -> 200, the same rows |
| query plans of the five statements on SQLite 3.45.1 (runner's Python) and 3.49.1 (PC) | runner + PC, scratch script | the same plans on both (section 3) |
| static check `scripts/gate/lint_backend.py` (ruff F, blocking) over `smplwise/`; ruff on the new test file | runner, `2d468e833` | 0 findings; all checks passed |
| `test_incidents_scope_limit_2670`, `test_liveevent_100`, `test_alarm_procedure_2660`, `test_default_names_i18n_2490` | runner, `2d468e833` | **58 passed**, 0 failed, rc 0 |
| trial merge of this branch into `origin/pilot/ALARM-STATS-2670` (`161dc37a6`), not committed | runner | clean (`services/incidents.py` auto-merged); also `git merge-tree` on the PC: no conflict |
| on that merge: `test_incidents_scope_limit_2670`, `test_alarm_stats_2670`, `test_alarm_procedure_2660`, `test_liveevent_100` | runner | **101 passed**, 0 failed, rc 0 |
| a device, Home Assistant, the lab, the screens | - | NOT_RUN (nothing here touches them; no screen change) |
| the full backend suite, the full browser suite, a release gate | - | NOT_RUN (not this row's to start) |

What was red on the old code, with numbers:

1. `test_one_building_reader_behind_600_newer_open_incidents_elsewhere`: the summary gave **0** of the reader's 5 open incidents.
2. `test_one_building_reader_behind_600_newer_closed_incidents_elsewhere`: the closed list gave **0** of the reader's 7 (the list was
   empty).
3. `test_every_decision_is_still_the_incidents_own_target`: the one-building reader got **2** of their 6 open incidents (the two on a
   deleted floor of their building happened to be among the 500 newest; the 4 on their live floor were not).
4. `test_the_statements_use_the_existing_indexes`: one statement instead of two, without the floor clause, sorted with a temporary
   B-tree.

## 5. Registry lines for the lead (`management/*.json` is not edited here)

- tasks: `INCIDENTS-SCOPE-LIMIT-2670` - the incidents list (summary pill, open / closed list) filters by permission before its 500 cap,
  so a reader of one building is not hidden behind newer incidents of other buildings; status: review (mergeable; target 2.67, beside
  ALARM-STATS-2670; no migration). Follow-up of `REVIEW_ALARM_STATS_2026-12-15` M1.
- test catalogue, new: `smplwise_vms/backend/tests/test_incidents_scope_limit_2670.py` (backend, 6).
- optional follow-up row (not opened here): the shift handover's incident counts, the same cap-before-filter pattern
  (`services/shift_summary.incidents`).
