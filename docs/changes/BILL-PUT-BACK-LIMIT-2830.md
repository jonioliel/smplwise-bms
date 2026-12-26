# BILL-PUT-BACK-LIMIT-2830 - a jump that is put back does not leave the other one on the bill

Release 2.83, on top of `BILL-REMOVED-CHAIN-2820` (`0df7a0b1cd`). Electricity and water. No migration, no setting, no new text.

## 1. What was wrong

Two jumps among the same false numbers were taken off a draft before the meter was back at its level. When it is back, what stays off is no more than the false numbers added, so one of the two
gives way to the other (`bill_removed.settled`), and the draft keeps only what is left of it, or nothing. When a person then put the other one back, the first one stayed as small as it had become.
The customer paid for hours that nobody used, and nothing said why. Found with a draft that was made in 2.80 and computed again in 2.82.

## 2. What is done

When a jump is put back, the removals of the same draft that are among the same false numbers are read again as a person decided them, and `settled` says how much of each stands now.

- What a person put back himself stays put back.
- The preview, the bill and its next computation say the same.
- The log of the bill has one more line, with the text that is there for a meter that was back at its level.
- An issued bill never changes, and neither does another draft.

## 3. By hand

One hour of use is 10 kWh or 50 L. False numbers from hour 225, back at 350: 126 were measured. 40 too many over the end of the first bill, half in each bill, and 20 at hour 300. The first bill is
issued without its half. The second has the hours 240 to 336.

| | Still from 320 | Still from 340 |
|---|---|---|
| Too much | 320 - 225 + 60 - 126 = 29 | 340 - 225 + 60 - 126 = 49 |
| Left for the second bill | 29 - 20 = 9 | 49 - 20 = 29 |
| The second bill, nothing taken off | 21 + 79 + 20 = 120 | 21 + 95 + 20 = 136 |
| Both jumps off, and the meter is back | 120 - 9 = 111 | 136 - 20 - 9 = 107 |
| The jump over the end is put back, until now | 120 | 136 - 9 = 127 |
| The same, now | 120 - 9 = 111 | 136 - 20 = 116 |

## 4. Known limits

- When the readings of those days are not kept any more nobody can see that the meter was back. What was decided stays as it is.
- When all of the other jump is off again, the line in the log still says that a part of it was set off already. The number in it is right.
- When the other bill is cancelled, what gave way to it does not come back by itself (`BILL-REMOVED-TWICE-2820`, section 4). It does when a jump of the same false numbers is put back.

## 5. What ran

NOT_RUN yet: `test_bill_put_back_limit_2830.py` before the fix (`382ee9d5c8`) and after it, and the files of bills that take jumps off. They wait in the queue of the workstation.

## 6. Release notes

- **עברית:** כשמחזירים לחשבון קפיצה של מונה שהורדה בטעות, קפיצה שגויה אחרת שהתקזזה מולה יורדת שוב מהחשבון, ולא נשארת על חשבון הלקוח.
- **English:** When a jump of a meter that was taken off a bill is put back, another false jump that had given way to it is taken off again, and is not left for the customer to pay.
