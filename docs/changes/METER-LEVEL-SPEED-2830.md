# METER-LEVEL-SPEED-2830: what grows with two years of readings, and the hourly deletion

Version 2.83. Electricity and water. Branch `pilot/METER-LEVEL-SPEED-2830` on `pilot/TRIAL-2810` (`925480bf55`). No migration, no change of a bill, an answer or a text.

`METER-LEVEL-SPEED-2810` (in 2.81) made the look at one plain reading cheap. The question here was whether a consumption or a bill goes over all the readings instead of the time it asks about.

## The answer

From reading the code. The times were not measured.

| What | What it reads | Grows with two years of data |
| --- | --- | --- |
| A consumption, of any length | the quarter hours, or the days, of one meter in the window: a range of the key | no |
| The events, the jumps and the climbs of a bill | the raw readings of one meter in the time of the bill, and a week around it for the climbs | no |
| When a counter was back at its level (`returns`) | the raw readings of one meter from the beginning of the bill until now | no: they are kept for 90 days, or 366 at most |
| The hours on nobody's bill (`bill_unbilled`) | every earlier issued bill of the installation, for each meter; only for the first bill of whoever entered | yes, but only there |
| Whether a price or a VAT rate was used | every bill with a number; when the prices are edited or listed | yes, but not in a bill |
| **The deletion of old readings, once an hour** | **every raw reading, quarter hour and day of every meter** | **yes** |

So the calculation is bounded already, and was not touched. The deletion is not.

## The cause

The keys of the three tables begin with the meter. The deletion asked for "older than" without a meter, and the database has no way to that but to read the whole table. It does it inside the
transaction that deletes, so no reading can be stored meanwhile. When little or nothing is old it reads the most, because nothing stops it before the end.

By the numbers of `energy_settings.estimate`, 300 meters with the retention as it is delivered have about 22.8 million quarter hours after 26 months, some 550 MB, and up to 39 million raw
readings when every meter changes every minute. All of that was read every hour.

## The change

`EnergyStore.prune` looks meter by meter: the meters that have a row in the table are found by one step in the key for each, and of each only the old rows are read. The meters come from the
table itself and not from `meter_map`, so rows of a meter that is not in the map go as before. What is deleted, what is kept for drafts, split days and typed readings, the size of a batch and
the order of the tables are the same.

## Tests

`tests/test_prune_reach_2830.py`:

- the deletion of 2.82, copied, and the new one on two equal stores, four random walks of five meters over 34 days with jumps, restarts, days of silence and the night the clock goes back. After
  each of four deletions every row that is left is the same, and 40 random consumptions and lists of odd steps are;
- twenty times the rows that stay, and the same number of steps in the database. The old deletion has to need more, which shows that the count sees it.

| What | Result |
| --- | --- |
| The new tests | NOT_RUN |
| The tests of the store, the retention, the bills and the water meters | NOT_RUN |
| The time of one deletion with 300 meters and 26 months, before and after | NOT_RUN |
| ruff | NOT_RUN |

## Seen and not changed

- One check of a bill reads the raw readings of its month several times for each meter: events, steps, both again for the odd steps, returns, climbs. It grows with the length of the bill, not with
  the age of the installation. Told to METER-QUERIES-2830, which measures first; the code of the bills needs a yes of its own.
- `EnergyStore.counts` counts all the rows whenever the settings of the meters are opened. It only reads, so nothing waits for it.
- `meter_history` was not checked.
