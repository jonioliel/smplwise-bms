# TURNOVER-WAITING-DRAFT-2820 - the last bill waits because its automatic issue went wrong

Release 2.82, on the 2.81 trial tree `40b7cb16ac`. Electricity and water. No migration, no setting. The owner approved the sentence as it is on 25.12.2026.

## 1. What was wrong

A customer left before, and his last bill is still a draft because something unexpected went wrong in the automatic issue (`before_issue.AUTO_FAILED`). Who enters the next customer later saw that bill
in the turnover window with its sum, and no word that it waits. For an unusual reading there is a sentence (`final_waits`), and it would not be true here.

## 2. What is done

`missing` of a turnover has a new code, `final_failed`, with the bill, so the window opens the draft from it as it does for `final_waits`. As every line there, it is confirmed before saving, and it
does not hold the turnover. When a reading waits too, only the reading is told, as on the bill itself.

> **עברית:** החשבון הסופי של "{name}" מחכה לאישור: בהפקה האוטומטית הייתה תקלה. ההחלפה לא מחכה לו.
>
> **English:** The final bill of "{name}" is waiting for approval: something went wrong in the automatic issue. The turnover does not wait for it.

The words are the ones of the bills screen (`waitsText`) and of `final_waits`.

## 3. Known limit

A last draft that waits because its days are on another bill (`billed_days`) is not told in the turnover (`customer_turnover._final`). `final_waits` speaks of an unusual reading and would not be
true, so it needs a sentence of its own, which nobody approved yet. No money is lost by it: the draft waits, and the list of bills and the bill itself say why. Read in the code, not measured.
The same holds for `payment_marked` of `BILL-VOID-AFTER-PAID-2820`.

## 4. What ran

- `550b72e07e`, test server: the files of the turnovers and of the bills that wait, 143 passed, none failed. Types, types of the tests and eslint clean, 21 unit tests of the screen passed.
- All files of bills, water, turnovers and the false reading of a meter, on a test-only merge of the rows (`4c7baa2fb4`, test server), in three runs: 1,894 passed, 9 failed. `test_bill_[a-j]*`: 299 passed.
  `test_bill_[k-z]*`, `test_bills_*`, `test_late_bill_words*`, `test_meter_false_reading*`: 947 passed, 8 failed, all of `BILL-REMOVED-CHAIN-2820` (its document says why). `test_water_*`, `test_turnover_*`,
  `test_customer_turnover*`, `test_meter_level_memory*`, `test_silent_meter_quarter*`, `test_unbilled_quarter*`: 648 passed, 1 failed, the tile of `BILL-PAID-DIFFERENCE-2820`.
- NOT_RUN: pictures of the turnover window with the new sentence. It is drawn by the row that `final_waits` already has.

## 5. Release notes

- **עברית:** מסך החלפת הלקוח אומר כשהחשבון הסופי מחכה לאישור בגלל תקלה בהפקה האוטומטית.
- **English:** The turnover window says when the final bill is waiting for approval because its automatic issue went wrong.
