# WATER-LATE-METER-BILL-2820 - a sub meter that was added after the period began, in the bill of the main meter

Version 2.82. A test only; no product code. It belongs to `WATER-METER-MID-MONTH-2820` (9498ade562), which makes the water part of it work.

The bill has the main meter less a sub meter. The sub meter was added after the period began, so nothing of it was taken off until somebody typed what it showed
on the first day. Electricity took that reading, and water refused it. By hand: 2,400 and 1,440 kWh, 12.000 and 7.200 cubic metres.

`tests/test_late_meter_bill_2820.py`, each for electricity and water:

| Test | v2.81.1 | With the correction |
| --- | --- | --- |
| The opening reading before the issue | electricity passed, water failed as expected | passed (2) |
| Issued too high, cancelled and issued again, and the bill after it | electricity passed, water failed as expected | passed (2) |
| While the bill is issued the reading is refused, and a correction changes nothing | water passed; electricity was run only with a wrong expectation of the test, corrected in `de99bc47f8` | passed (2) at `de99bc47f8` |
| The numbers by hand | passed (2) | one passed; the output of the second one was cut |

The first two were run at `2fdc58df6f`. The commit after it changes only the expectation of the third.
