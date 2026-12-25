# WATER-ONE-METER-2811: an error at one water meter stops the alerts of no other meter

## 1. What was wrong

The leak alerts look at all the water meters once in a quarter of an hour, in one transaction (`services/water_runtime.py`, `evaluate`). An error at one meter ended the whole
look, and what had been found at the meters before it was taken back too. So as long as one meter had an error, no meter had an alert, and only the log of the server said so.
This is in 2.80.0 as well: this part of the file is the same there.

It was found by reading the code. No ordinary state of a meter was found that leads to such an error, and it was not seen at a site.

## 2. What it does now

- Each meter is judged for itself, on its own savepoint. When one has an error nothing of it is kept: no alert, no message, no count. The error is in the log, with the meter, and the
  other meters go on.
- The place up to which that meter was judged does not move, so the next look goes over the same time again. As before, up to one day back.
- The last reading is read for each meter for itself, for the same reason. The alerts that end because a meter was taken out of use are guarded in the same way.
- The answer of a look has one more number, `failed`. It is on no screen.

No migration, no setting, no change of a screen, no other rule and no other number of an alert.

## 3. Limits

- A meter that was never judged before, and has an error in its first look, begins at the last quarter of an hour of the next look.
- A meter that has an error in every look is told only in the log. That it is told on the health page, and that one rule of a meter does not hold up its other rules, is
  JOBS-FAIL-SILENT-2820.

## 4. What ran

On the workstation, on the code of `9a1425af65` (this document came after it, and changes no code):

- `tests/test_water_one_meter_2811.py`: 6 passed. Three meters, and the second one has the error: when its quarters of an hour are read, when its usual day is computed, when its
  last reading is read and when its message is made; that the next look finds its burst; and a meter that was taken out of use. The same six on the code before the change: none
  of them passed.
- `tests/test_water_alerts_s2.py`, the tests of the alerts that were there: 16 passed.

## Release notes

- **עברית:** שגיאה במונה מים אחד לא עוצרת יותר את התראות הנזילה של שאר המונים.
- **English:** An error at one water meter no longer stops the leak alerts of the other meters.
