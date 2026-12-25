# JOBS-FAIL-SILENT-2820: work in the background that fails is told, and one item with an error costs the others nothing

Follows `WATER-ONE-METER-2811.md`, which is the first commit of this branch.

## 1. What a person sees

The health page has one more line, **Work in the background**, only while there is something to say: an orange warning, never the banner at the top. It appears after three failures
in a row, says since when, and says what does not happen, for example:

> Since 25.12, 09:12 the system has not managed to check for leaks, so no leak alert will be sent.

It speaks of leaks, the reading of the meters (water, electricity), the alerts of the electricity meters, the automatic bills (water, electricity) and the maintenance reminders. Every
other job in the background is in one sentence, by their number. When one meter, generator or elevator fails and the rest work, the line says how many, and names them to a system
administrator only. The names of the jobs themselves are nowhere. The line goes away when the work succeeds.

## 2. How it is known (`services/background_jobs.py`)

- `JOBS` keeps for every job, and for every item of a job that goes over items, when it last did its work, how often it failed since, and when that began. In memory: a restart
  begins again. No migration.
- The housekeeping pass (`services/janitors.run_steps`) counts every guarded step. A step with a clock of its own answers `None` while it is not due. That is
  no success, or the leak alerts, once in a quarter of an hour, would never reach three. The shared clock (`Every`) says so by itself: the deletion of the residents' data, the
  monthly report, the certificate of the recordings, the shift report, the reminders. The five that keep their own time are marked `idle`.
- An item that is no longer looked at (paused, deleted, its module is off) is forgotten, so the warning goes when the cause is gone. While the infrastructure is disconnected
  nothing is forgotten.
- The two readers of the meters count every minute, and so does the look at the electricity meters.
- The maintenance reminders swallowed their own error. Now it goes to the pass, which logs it, counts it and goes on.

## 3. One item for itself

| Place | Item |
|---|---|
| `water_runtime.evaluate` | a water meter, and each rule of it |
| `generator_alerts.evaluate` | a generator |
| `elevators_runtime.evaluate` | an elevator |
| `meter_alerts.changes`, `verdicts_of` | an electricity meter |
| `energy_sampler.tick`, `water_sampler.tick`, `EnergyStore.apply` | the reading of a meter |

- What an item wrote is taken back when it fails (a savepoint), it is in the log, and the others go on. It is told in the next look that works, once.
- **A water meter:** the night flow, the usual day and "not reporting" read for themselves. One that fails leaves its alert as it is, and a burst is told all the same. A stored alert
  whose details are damaged stops nothing.
- **A database that is held by another** is no error of one item: the pass ends at the first one, as before, and does not wait again for each.

### The readings, in two databases

The reading is counted in the database of the readings. What it proved about the limit of the meter is written after that in the main database, from the answer of the first.

- A reading that fails is taken back whole: the count, the last reading, the marks and the row itself. The meter is not in the answer, so nothing is written for it in the main one.
- Its use is not lost: the meter is a counter, and the next reading is counted from the last one that was kept. It is not counted twice, because nothing of the first try is left.
- The number a new meter has in the database of the readings is made with its first reading and kept in memory. When that is taken back the number is forgotten, or the next new meter
  would get the same one and the two would be one counter.
- `EnergyStore.apply` does this only for a caller that asks for the list `broken`: the two readers. For everybody else a poll is all or nothing, as before.

## 4. Limits

- Three failures in a row are 90 seconds for a job of every pass, three minutes for a reading, and 45 minutes for the leak alerts.
- The hourly deletion of old readings is counted with the other jobs. In the two bill jobs it shares the job with the bills: when only the deletion fails, the bills that succeed after
  it end the count.
- The deletion of pending people, the privacy of local users and the calendar catch their own error and log it, so they are always counted as work that was done. That is as before.
- The messages of the electricity meters are written together, after all of them were judged. An error there is an error of the whole look.
- When the clock of the server had run ahead, the readings of all the meters are moved back together. An error there, or when it is asked whether that has to
  be done, is an error of the whole poll.

## 5. Where this meets the other rows of 2.82

`services/water_runtime.py` meets METER-REPLAY-2820 at the rule "not reporting". The merge with the trial `5b2fb5d518` is ready: `pilot/JOBS-FAIL-SILENT-2820-ON-TRIAL`. The side of the trial
stays, with three changes: the last reading is read there for each meter for itself; a reading that failed closes no alert of old readings; and it opens none.

## 6. What ran

Nothing of this row yet, NOT_RUN: `tests/test_jobs_fail_silent_2820.py`, `tests/test_one_item_alone_2820.py` and the changed `tests/test_water_one_meter_2811.py` wait for the queue of the
workstation, and with their neighbours for the runner, after the gate of 2.81. What ran of the first commit is in `WATER-ONE-METER-2811.md`.

## Release notes

- **עברית:** דף הבריאות אומר מתי עבודה ברקע נכשלת שוב ושוב, ומה לא קורה בגלל זה: בדיקת נזילות, קריאת מונים, חשבונות אוטומטיים או תזכורות תחזוקה. תקלה במונה, בגנרטור או במעלית אחת לא עוצרת
  את ההתראות והקריאות של האחרים.
- **English:** The health page says when work in the background fails again and again, and what does not happen because of it: the leak check, the reading of meters, automatic bills or
  maintenance reminders. An error at one meter, generator or elevator does not stop the alerts and readings of the others.
