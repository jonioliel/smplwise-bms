# BILL-ASK-ONCE-2820 - a step of a meter is asked in one bill

> **Taken back in 2.82, and not in its release notes.** The coordinator's rule for 2.82 is that whatever waited for a person in 2.81.0 waits, and that it comes before "asked once". This row does the
> opposite by its nature: of two bills that waited, one goes out. Together with `METER-REPLAY-2820` it also hid false numbers from which the meter came back after the end of the bill: 20 bills of 14
> frozen cases that waited in 2.81.0 did not wait. The bound is out of `bill_readings.read`, and `test_bill_ask_once_2820.py` asks for what 2.81.0 did. The cost: the office is sometimes asked twice.
>
> **For 2.83, `BILL-ASK-ONCE-2830`:** fewer needless questions, after they were measured. The narrow way that was proposed: only of a meter that stopped before the end of the bill, only for what is
> from there to the end (`asks_to < s.at < stop`), and never for false numbers or `old_numbers`. What follows is the row as it was.

Release 2.82, on top of `BILL-REMOVED-NEIGHBOUR-2820`; it does not need it. Electricity and water. No migration, no setting, no new text, and no bill counts anything else. Left for 2.82 by
`LATE-BILL-WORDS-2810`.

## 1. What was wrong

The bill of a silent meter stops at the beginning of the quarter hour of its last reading, and the next one goes on from there. A jump that was not counted, a counter that began again or a lower number
that stayed, in that quarter hour, was asked in the dialog of both bills. Whoever approved the first one gave a reason for something that is not in it.

## 2. What is done (`bill_readings.read`)

- Such a step is asked in the bill that has its moment: after the bill begins, up to where it stops. It is the rule by which the paper names it (`energy_consumption.meter_window`), so the dialog and the
  paper of one bill now say the same.
- The same holds for a small jump that is only told, for a counter that may have begun again, and for what was counted too much or taken off twice.
- **A held reading is always asked**, whatever the bill has.
- **A jump** that waits stays as it was: it is asked in each bill that has some of it.
- **A draft whose meter was silent and reports again** goes on asking about these minutes although it stopped before them: it has them as soon as it is computed again. Without this a draft
  would stop waiting by itself.

## 3. By hand

The first bill has the hours 0 to 240. Readings each hour, at 239:32 and 239:35. It stops at 239:30.

| At 239:32 | The first bill asked | It asks | The second bill asks |
|---|---|---|---|
| 1000 hours of use higher, not counted | 1000.53 (32 minutes since the reading before) | nothing | 1000.53 |
| Began again, at 6 minutes of use | 0.1 | nothing | 0.1 |
| Half of the number | the difference | nothing | the difference |
| The reading is held when the bill is issued | "held" | "held" | what it was |
| A bill of an earlier version, sealed up to 239:35 | asked | (issued) | nothing; until now again |

## 4. Known limits

- The last bill of somebody who leaves without a customer turnover stops there too (`SILENT-METER-QUARTER-2810`, section 3), and no bill asks about those minutes. Their energy is on no bill either.
- A jump that waited as "held" and was then counted leaves a draft that nobody computed again without its line, as since `SILENT-METER-QUARTER-2810`. The issue computes the draft again and asks.

## 5. What ran

- Before the fix (`0fbebf0274`, workstation, the electricity cases of a jump that was not counted and of a counter that began again only): four failed, all because the step was asked in the wrong bill too.
- After the fix (`dd07b37fd8`, test server): this file, `test_silent_meter_quarter_2810`, `test_bill_readings_2800` and `test_bill_jump_hour_2800`: 87 passed, none failed.
- All files of bills, water, turnovers and the false reading of a meter, on a test-only merge of the rows (`4c7baa2fb4`, test server), in three runs: 1,894 passed, 9 failed. `test_bill_[a-j]*`: 299 passed.
  `test_bill_[k-z]*`, `test_bills_*`, `test_late_bill_words*`, `test_meter_false_reading*`: 947 passed, 8 failed, all of `BILL-REMOVED-CHAIN-2820` (its document says why). `test_water_*`, `test_turnover_*`,
  `test_customer_turnover*`, `test_meter_level_memory*`, `test_silent_meter_quarter*`, `test_unbilled_quarter*`: 648 passed, 1 failed, the tile of `BILL-PAID-DIFFERENCE-2820`.
- The water cases were not run before the fix. The wide run was not repeated on the last head.
- The second limit of section 4 was read in the code and not measured.

## 6. Release notes

- **עברית:** אירוע חריג של מונה ברבע השעה שבו חשבון נעצר נשאל פעם אחת, בחשבון שהוא שייך אליו, ולא בשני חשבונות.
- **English:** Something unusual that a meter did in the quarter hour where a bill stopped is asked once, in the bill it belongs to, and not in two.
