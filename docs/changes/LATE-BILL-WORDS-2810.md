# LATE-BILL-WORDS-2810 - a later bill that is issued first does not repeat what an earlier draft already took off

Release 2.81. Electricity and water. No migration, no setting, no new text. What a bill counts is as it was, and so is an issued bill. What can still be taken off a bill by hand changes in two
cases (section 2, "The limit"), and with it the amount of a bill that somebody takes it off.

## 1. What was wrong

A meter showed false numbers with a jump in them, and was back at its own level in the next period. Somebody took the jump off the draft of the first period. When the bill of the next
period was issued before that draft, its dialog and its paper said "up to 638.40 kWh more than it measured were counted", about what was off the draft already.

`bill_removed.elsewhere` asked only the issued bills what they had taken off.

## 2. What is done

Drafts are asked too (`bill_readings.Elsewhere`: `issued` and `drafts`). What a draft took off is deducted from what is told as counted too much.

- **Nothing is ever "missing" because of a draft.** An issued bill that took off more than was too much is told (`taken_twice`). A draft is computed again before it is issued and
  then takes off no more than that (`settled`), so its part is counted up to zero and not below.
- **A draft that corrects a bill that stands is not asked.** It begins with the same removals, and they would count twice.
- **The same rule of whose bill it is**: the bills of the account, and only when it has none there, whoever had the meter before.

**What follows for the approval.** `overcounted` is a line that waits for a reason when it is above a hundredth of the bill. When all of it is off the draft there is no such line, so the
later bill is issued without that question, exactly as when the earlier bill was issued first. If the draft is changed afterwards, nobody is left without a word: the jump is in the days of the
draft, and waits there for a person again. The same holds when the draft is deleted and made again.

**The limit.** What is still too much is also how much of a jump can be taken off (`Jump.most`), so asking the drafts moves an amount there. Found in the review of this row:

- **One jump over the end of a bill** is one removal, and each bill has its own part of it. What another bill, a draft or an issued one, took off the same steps leaves no less of it here
  (`elsewhere(..., steps)`). Without this the draft's removal was counted against the second bill: 18 hours could be taken off it and not 38, so 9 of its own and not 19, 100 kWh too much at
  10 kWh an hour. For issued bills 2.80 has that fault too, and it is corrected here as in BILLS-TOGETHER-2810.
- **Two different jumps among the same false numbers** share what was too much. What is off the draft for one of them is not offered again for the other: until now the later bill could take off
  all of it although the draft had, and together more than was too much. If the draft then puts its jump back, or is deleted, all of it is offered again.

## 3. By hand

One hour of use is 10 kWh or 50 L. False numbers from hour 225, a jump of 20 at 236, back at 243; the first bill ends at 240. 242 - 225 + 20 = 37 were counted, 243 - 224 = 19 measured: 18
too much.

| Taken off the draft of the first bill | The second bill (always 239 hours) said | It says |
|---|---|---|
| nothing | 18 too much | 18 too much |
| 10 | 18 too much | 8 too much |
| 18 | 18 too much | nothing |
| 20, before it was known that 18 are the most | 18 too much | nothing, and not "2 are missing" |

The limit, with false numbers from 225 and back at 350: 349 - 225 + 40 = 164 were counted, 350 - 224 = 126 measured, 38 too much.

| 40 hours too many | Taken off the draft of the first bill | Can be taken off the second |
|---|---|---|
| one jump between 239 and 241, half in each bill | 40, so 20 there | 38, so 19 here |
| two of 20, at 230 and at 300 | the 20 of the first | 18 of the other |

## 4. Tests

`tests/test_late_bill_words_2810.py`, electricity and water. See section 5 for what ran.

## 5. What ran

On the PC, 24.12:

- Base 962b3f9180, the new tests that repeat the finding: 4 FAILED as expected (18 hours told as too much where 8 are left, and where nothing is left). The guard of a correction
  that is not issued yet passed there too, as it should: 2 passed.
- c086bab366, `tests/test_late_bill_words_2810.py`: 14 passed.
- b2f3785ccd with the tests of the limit: `over_the_end` 4 FAILED as expected (18.0 kWh and 0.9 m3 offered where 38.0 and 1.9 belong, next to a draft and next to an issued bill). The guard,
  two different jumps that share one excess, passed there too, as it should: 2 passed.
- The final code, the whole file in two parts: 6 passed (the limit), 14 passed (the rest).

On the runner, 24.12, cf744bcf4d: the file itself 20 passed, `test_bill_*_2800.py` passed, ruff on the changed files clean. The wide round (every bill, energy, water, meter, turnover, resident bill and wire test) was cut by its limit of 50 minutes and finished in a second part.
2164 and 1005 tests, no failure.

NOT_RUN: screens, which this row does not change.

## Left for 2.82

Found in the second review, and not of this row:

- `settled` does not count what another bill took off: 40 can stay off where 38 were too much, when two different jumps share one excess and the counter is back only later.
- What a neighbour on the same meter took off is taken as the larger of the accounts, so the removals of different accounts can be mixed up.
- An event without parts (a small jump, or one that was not counted) in the quarter hour where a bill stopped is told in both bills.

## 6. Merging with BILLS-TOGETHER-2810

Its commit 12e9d99b10 corrects the limit for issued bills in the same lines. Four places conflict, one in `bill_readings.py` (the signature of `read`) and three in `bill_removed.py` (the signature of
`elsewhere`, that of `taken`, and its body). **Take the side of this row in all four**: it has the `steps` of that commit, for issued bills and for drafts, and returns `Elsewhere` and not a list.
`apart` and `most` in `bill_readings.read` are the same in both and merge by themselves. A caller of `elsewhere` or `left` that expects a list would have to change; there is none there.

## 7. Release notes

- **עברית:** חשבון מאוחר שהונפק לפני חשבון מוקדם לא אומר יותר "נספרו יותר מדי" על קפיצה שכבר הורדה בטיוטה של החשבון המוקדם. קפיצה שנמצאת על סוף החשבון אפשר להוריד במלואה בשני החשבונות, ומה שכבר הורד בטיוטה לא מוצע שוב להורדה.
- **English:** A later bill that is issued before an earlier one no longer says that too much was counted because of a jump that was already taken off the draft of the earlier one.
  A jump over the end of a bill can be taken off both bills as far as it was too much, and what is off a draft already is not offered again.
