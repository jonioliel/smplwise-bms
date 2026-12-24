# LATE-BILL-WORDS-2810 - a later bill that is issued first does not repeat what an earlier draft already took off

Release 2.81. Electricity and water. Words only: no amount changes. No migration, no setting, no new text.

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

## 3. By hand

One hour of use is 10 kWh or 50 L. False numbers from hour 225, a jump of 20 at 236, back at 243; the first bill ends at 240. 242 - 225 + 20 = 37 were counted, 243 - 224 = 19 measured: 18
too much.

| Taken off the draft of the first bill | The second bill (always 239 hours) said | It says |
|---|---|---|
| nothing | 18 too much | 18 too much |
| 10 | 18 too much | 8 too much |
| 18 | 18 too much | nothing |
| 20, before it was known that 18 are the most | 18 too much | nothing, and not "2 are missing" |

## 4. Tests

`tests/test_late_bill_words_2810.py`, electricity and water. See section 5 for what ran.

## 5. What ran

On the PC, 24.12:

- Base 962b3f9180, the new tests that repeat the finding: 4 FAILED as expected (18 hours told as too much where 8 are left, and where nothing is left). The guard of a correction
  that is not issued yet passed there too, as it should: 2 passed.
- c086bab366, `tests/test_late_bill_words_2810.py`: 14 passed.

NOT_RUN: the neighbouring bill and meter tests, ruff, types, screens. They wait for the runner.

## 6. Release notes

- **עברית:** חשבון מאוחר שהונפק לפני חשבון מוקדם לא אומר יותר "נספרו יותר מדי" על קפיצה שכבר הורדה בטיוטה של החשבון המוקדם. הסכומים לא משתנים.
- **English:** A later bill that is issued before an earlier one no longer says that too much was counted because of a jump that was already taken off the draft of the earlier one.
  No amount changes.
