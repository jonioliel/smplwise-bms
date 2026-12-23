# METER-FALSE-READING-2790 - one false reading of a meter does not become energy

Release 2.79. Electricity and water; no migration, no new column, no new setting, and no reading that was stored before is changed.

## What was wrong

A meter, or the gateway in front of it, sometimes shows one false number: 0, a thousand times too much, half. In 2.78 the server looks every minute and the
gateway reads every five, so the **same** false reading was seen a second time a minute later, and that counted as its confirmation. A single 0 was taken for a
counter that began again, and the next true reading added the whole counter to the bill.

## What a reading does now

| The meter shows | Until another reading comes | Then |
|---|---|---|
| Less than before | Held. Nothing is counted and nothing is said | Back at its level: it was false, and the step is counted once. Goes on from the low number: the counter began again, and what it shows is counted. Another counter: nothing is counted for the step |
| More than the meter can measure in the time | Held | Back at its level: false. Goes on from there, in the time or at the pace of the jump itself: counted whole |
| The same number once more | Decides nothing, however long it stays | One exception: a jump of up to a tenth of the counter is counted when the time that passed explains it |
| A jump from exactly 0 with no such pace after it | Held | Not counted, and the bill says how much |
| `last_reset` changed | - | A restart only when the number is possible in the time that passed |

The exact rules: `docs/architecture/ELECTRICITY_INTERFACES.md`, section 4. One function, `energy_counter.process`, for both media.

**A healthy meter whose limit is too low** (a load of 3, 12, 20 or 50 times `max_kw`) is counted whole, as in 2.78. Its last reading may be counted one reading
later. A new meter near zero that looks a thousand times too high waits for up to six hours, longer when its load changes a lot, and is then counted whole.

**While a reading is held** the data of the meter ends at the last accepted reading. A bill whose period ends there says so, the rest is in the next bill once,
and the alert of a silent meter comes after the usual time. The alert is on the screen always; its message (the bell, mail) is off until somebody turns the kind on, as
in 2.78.

**The bill says every jump** that it includes and every one it does not, with the time and the amount, in the period that has its energy. More than five of a kind are
one sentence with their number and sum. If a counter begins again under a load above its limit, the readings that waited at that moment are not counted; the bill
says how much they were.

## What is still open

- A false value that goes on for several readings can still be counted, and the bill shows it. Row `METER-LEVEL-MEMORY-2800`.
- Going back to 2.78 while a reading is held: the file is read, and that reading is judged by 2.78 as it judges any other. Not worse than before the upgrade, and not protected.
- A clock of the server that jumps far ahead and comes back stops the count until the clock has passed that time. As in 2.78; a row of 2.80.

## Existing tests that changed

Six, each approved before it was changed. All of them expected a decision from the same reading seen twice, and now show the meter going on:
`test_energy_counter.py` (2), `test_energy_store.py`, `test_water_meters_s1.py`, `test_util3_replace_2571.py`, `test_meters_easy_connect_2780.py`. What is counted in them did not change.
`test_energy_counter.py::test_jump_that_persists_is_accepted` is as it was.
