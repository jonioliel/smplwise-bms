# HISTORY-DELETE-2800 - what is past its time is deleted a little at every pass

Row `HISTORY-DELETE-2800`, version 2.80. Branch `pilot/HISTORY-DELETE-2800` on `pilot/TRAIN-2790` (`dcd083f29`). No migration, no new setting, no
change of a route or a screen.

## Why

The housekeeping (`services/janitors.py`, every 30 seconds) deleted everything past its time with one `DELETE ... WHERE at < ?` in one transaction.
Normally that is a few rows. After the add-on was off for hours, or right after a person shortened a retention setting, it is a hundred thousand, and
until the commit has finished nobody else can write; after 10 seconds a writer gets "database is locked".

## Measured before

`scripts/measure_old_rows.py` (new): invented rows, the real schema, the product's own step, one state of the feed written every 20 ms beside it. The
test server, Python 3.12.3, SQLite 3.45.1, fsync on, 100,000 old rows and 50,000 that stay, in one pass:

| Table | The deletion held the write lock | Changed |
|---|---|---|
| `ha_state_history` | 1.1, 11.3 and 18.5 s | yes |
| `device_activity` | 2.8 and 17.0 s | yes |
| `events` | 3.6, 6.4 and 7.9 s | yes |
| `audit_log` | 2.8 and 5.0 s | yes |
| `generator_samples` | 0.37 s | no |
| `readings` (`energy.db`, in batches already) | 0.09 s | no |
| `infra_temp_samples` | 0.06 s | no |

The server's disk is shared with other test runs, so the same work took between 1 and 18 seconds. `measure.db` (`services/meter_history.py`) belongs to
METER-SETTINGS-2790. The small tables with an age limit were not measured.

## Where the time goes

Seen in the system calls of the writes that took longest (`/proc/self/task/*/syscall` and `wchan` every 20 ms), on a busy disk:

1. **The copy inside the commit.** A commit that finds 1,000 pages (4 MB, SQLite's default) in the WAL copies them into the database file, inside the write lock,
   and waits for the disk twice. That was the end of the long deletion, and it is what an ordinary write pays now and then with nothing deleted at all.
2. **Reading.** A deleted row changes about one page of its own, and most of these pages were not touched for a month; on a full disk queue 500 rows read
   2.7 MB in 2.1 s, inside the lock. At the real pace even 100 rows took up to 9.5 s.
3. **Writing the WAL over itself.** SQLite starts the WAL again from its head and writes frames of 4,120 bytes, so no page of the file is written whole and
   the kernel first reads the old one. Pages that were not used for 30 seconds are often out of memory on a busy machine: 132 of the 152 seconds in which
   small parts were stuck in a commit were this (`pwrite` on the WAL, `__wait_on_buffer`).
4. **The first write after the WAL started again** waits for the disk once (its head). SQLite needs that; it is not changed.

## What changed

1. **`smplwise/old_rows.py` (new).** A pass looks up the old rows without the write lock and deletes them in transactions of 100 rows, everybody else gets a turn
   in between, and what is left waits for the next pass, 30 seconds later. Right before each transaction the rows and their places in the indexes are read
   without the lock, and before the first one the WAL (`Database.read_wal`), so the deletion finds these pages in memory. A part that held the lock for more
   than 0.25 s ends its pass (`SLOW`): the disk has no room then, and many slow parts in a row were worse for everybody than one long deletion. When nothing is old, no write lock is taken at all (before: always). The
   `DELETE` repeats the age, because the newest value of a meter is one row that every reading replaces (HISTORY-SIZE-2790).
2. **`ha_history.prune_db`, `audit.prune_db`, `events_derive.prune`, `device_activity.prune_db`** use it. The device activity looks every 15 minutes as
   before, but goes on at the next pass while something is left. `ha_history.prune` and `audit.prune` on a connection are gone, and `prune_presence` takes the
   database; outside these modules only tests called them.
3. **A commit no longer copies the WAL (`db.WAL_COPY_PAGES`), for the app's own handle (`pool=True`) only.** Its limit is 80 MB, above the 64 MB at which the
   janitor cuts the WAL. The janitor copies every 30 seconds outside the lock as before, and now up to four times in a row (`db.COPY_AGAIN`), until nobody
   wrote meanwhile: only then SQLite starts the WAL again from its head. **This concerns every write of the main database, not only the deletion.** The other
   files (`energy.db`, `measure.db`, `water.db`) are not copied by the janitor and keep the default. The way back without a new version:
   `SW_DB_WAL_COPY_PAGES=1000`.

| Table | Rows a pass | Rows an hour | Pages a pass (measured, 20 passes: mean, most) |
|---|---|---|---|
| `ha_state_history` | 1,000 | 120,000 | 812, 1,059 |
| `audit_log` | 500 | 60,000 | 640, 654 |
| `events` | 300 | 36,000 | 621, 645 |
| `device_activity` | 300 | 36,000 | 573, 646 |

107 meters wrote 642 rows in 30 seconds before 2.79, so the state history keeps up with what those leave behind.

**What a person notices:** after shortening a retention setting the old rows no longer disappear within 30 seconds, but at the pace above: 100,000
audit rows take 1 hour 40 minutes.

## Measured after

The real pace: a pass every 30 seconds, five states of the feed a second, 10 minutes, 100,000 old rows and 50,000 that stay, fsync on. The columns of one line ran
**at the same time** on the same disk, which other test runs kept busy (it waited 22 to 91% of the time). Each cell: the longest time the deletion held
the lock; writes of the feed that waited more than 0.5 s / more than 2 s / were refused after 10 s.

| Run | Nothing deleted (code before) | Code before | Small parts only | and read before the lock | Final: and the WAL, and a slow part ends the pass |
|---|---|---|---|---|---|
| `events` 1 | 50 / 9 / 0 | 86.8 s; 46 / 18 / **8** | 9.6 s; 63 / 16 / 0 | | |
| `events` 2 | 49 / 16 / 0 | 38.7 s; 56 / 19 / **3** | 38.7 s; 64 / 44 / **6** | 19.2 s; 73 / 30 / **2** | |
| `events` 3 | 100 / 22 / 0 | 24.6 s; 83 / 20 / **2** | | 34.1 s; 85 / 35 / **9** | 9.7 s; 73 / 21 / 0 |
| history 1 | 28 / 1 / 0 | 18.8 s; 20 / 4 / **1** | 2.8 s; 23 / 3 / 0 | | |
| history 2 | 27 / 2 / 0 | 13.3 s; 28 / 6 / **1** | 7.1 s; 35 / 8 / 0 | 5.5 s; 32 / 8 / 0 | |
| history 3 | 62 / 15 / 0 | 1.9 s; 66 / 21 / 0 | | 8.2 s; 62 / 19 / 0 | 1.5 s; 48 / 11 / 0 |

Read from the disk inside the lock by the deletion, run 3: `events` 14.4 MB before the last step, 2.2 MB after it; history 15.5 and 0.8 MB.

In run 3 the final code refused nothing, and the feed had about as many long waits as with nothing deleted. **That is one run for each of two tables**; see "Still open".
It does not make a busy disk fast: with nothing deleted at all, single
writes of the feed waited up to 17 s there. On a disk that is busy all the time a pass is often cut short: 3,400 of 6,000 possible rows went in run 3 of `events`.

## What was tried and dropped

- 500 rows a transaction for up to one second, with a checkpoint after each or after five: each checkpoint waits for the disk, and so does the next writer, inside
  the lock. On a busy disk worse than before (a write waited up to 27.8 s).
- Small parts without the reading and without the stop: fine on a quiet disk (a part held the lock 1 to 17 ms), but on a busy one 54 slow parts in a row
  were worse than the one long deletion (run 2 of `events` above). Runs of a minute or two did not show it clearly.
- A limit of 4,000 pages for the copy: the count goes on while somebody writes during the copy, so a steady feed reached it and the commits copied again.
- 80 MB without the repeated copy: at 50 writes a second the janitor had to cut the WAL inside the lock 11 times in 7 minutes, and 3 writes were refused.
- **A mistake in the measuring, found on the way:** the scripts opened the database without the app's connection pool. The last connection to close then
  copies everything under an exclusive lock, and opening the file waited up to 10 seconds. The app never does that. Both scripts are corrected, and the
  ordinary write of HISTORY-SIZE-2790 was measured again (see the correction there). The times the deletion held the lock in "Measured before" do not
  contain the opening, but were taken without the pool.

## Giving the space back to the disk: closed

There is no way that does not block writing in a database that exists. Freed pages are used again by new rows, so the file stops growing but does not
shrink. Measured on a small invented database: `PRAGMA auto_vacuum=INCREMENTAL` on an existing file changes nothing (500 steps of
`incremental_vacuum(100)`: 9,696 KB before and after); it needs one full `VACUUM` first, and the second half of a `VACUUM` blocks every writer and cannot
be interrupted. A database that is created with it does shrink in steps (21 steps of 100 pages, at most 15 ms each, 9,708 to 1,648 KB), but that would help new
installations only and costs every write something that was not measured. Not done.

## Tests

On the test server, Python 3.12.3, one process, a copy of the backend identical to the commit (every blob compared):

- `test_old_rows_2800` (new, 26), `test_ha_history`, `test_timescrub_295`, `test_rbac_matrix`, `test_device_activity`, `test_events`, `test_history_size_2790`, `test_janitor`,
  `test_db_conn_pool`, `test_db_gate`, `test_db_locking`, `test_singletons_registered`, `test_sql_boundary_report`: **193 passed**.
- Red first: 18 of the new tests on the code before, all red; the other 8 (the repeated copy, the reading before the lock, the slow part, the WAL) red on the
  commit before their code. A look without the order of the age, which
  reads the whole table every 30 seconds, turns 4 tests red.
- The other 33 test files that name one of the changed modules: 968 passed, 3 skipped. 121 neighbouring files on an earlier commit of this branch (`efbd3ce0d` without
  its environment switch, before the reading and the stop): 3,212 passed, 3 skipped.
- The lock stress test, `SW_PERF=1 python -m pytest tests/test_db_lock_storm.py`: 1 passed.
- Backend lint (`scripts/gate/lint_backend.py --root .`): 0 findings.

NOT_RUN:

- the whole backend suite and the release gate; the entry check of the branch;
- a small computer, a database of a real site, and a backlog until its end at the real pace (the runs took 10 minutes);
- a power cut in the middle of a pass (by design the rows are found again: the deletion commits with `synchronous=NORMAL`).

## Still open (stopped on 23.12.2026 at the coordinator's request; the code is complete)

1. **Is the higher copy limit (`WAL_COPY_PAGES`, "What changed", 3) needed?** It concerns every write of the main database, and so far only the runs under stress (50
   writes a second, a pass every 3 seconds) speak for it. At the real pace it was never compared with SQLite's own limit. When it makes no difference
   there, it should go.
2. **A second run of the final code at the real pace, all four tables.** The audit log and the device activity were not measured at the real pace at all.

Both are one measurement, NOT_RUN: for each table these four at the same time, with fsync on, about 12 minutes a table. The first two on the code before
(`dcd083f29`, with this branch's `scripts/measure_old_rows.py`), the last two on this branch:

```
python scripts/measure_old_rows.py --tables events --old 100000 --young 50000 --seconds 600 --every 30 --feed 0.2 --alone 5 --idle
python scripts/measure_old_rows.py --tables events --old 100000 --young 50000 --seconds 600 --every 30 --feed 0.2 --alone 5
SW_DB_WAL_COPY_PAGES=1000 python scripts/measure_old_rows.py --tables events --old 100000 --young 50000 --seconds 600 --every 30 --feed 0.2 --alone 5
python scripts/measure_old_rows.py --tables events --old 100000 --young 50000 --seconds 600 --every 30 --feed 0.2 --alone 5
```

The same with `--tables history`, `audit` and `activity`.

## Release note (proposal)

- **English:** After the system was off for a while, or when you shorten how long history is kept, old records are now deleted in small steps in the
  background. Saving and device updates no longer wait for it. Deleting a large amount can take a few hours.
- **עברית:** אחרי שהמערכת הייתה כבויה, או אחרי קיצור של זמן שמירת ההיסטוריה, רשומות ישנות נמחקות עכשיו בצעדים קטנים ברקע. שמירה ועדכוני מכשירים לא מחכים למחיקה.
  מחיקה של כמות גדולה יכולה להימשך כמה שעות.

## Registry lines (for `management/*.json`; this row does not edit them)

```json
{
  "tasks.json": {
    "id": "HISTORY-DELETE-2800",
    "title": "What is past its time is deleted a little at every housekeeping pass, and a commit leaves the copy into the file to the housekeeping",
    "status": "IN_PROGRESS",
    "branch": "pilot/HISTORY-DELETE-2800",
    "evidence": "docs/changes/HISTORY-DELETE-2800.md"
  },
  "test_catalog.json": {
    "id": "AT-HISTORY-DELETE-2800-1",
    "title": "A large backlog of the state history, the audit log, the events and the device activity goes in transactions of 100 rows over several passes, and what they need is read before the lock; nothing is locked when nothing is old; the janitor copies the WAL, not a commit",
    "status": "NOT_RUN",
    "tests": ["smplwise_vms/backend/tests/test_old_rows_2800.py"]
  }
}
```
