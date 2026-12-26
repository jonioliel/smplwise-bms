# BILL-SUBTRACTED-SILENT-2820: a meter that is taken off and did not report

Base `92bf523bc9` (`pilot/METER-CATCH-UP-HOLD-2820-ON-TRIAL`). Electricity (one price, and a price by the hour) and water. No migration.

## What was wrong

A formula such as "the main meter less the tenant's". When the meter that is taken off does not report until the end of the period, what it measured after
its last report is not known and is not taken off, so the bill is too high. Main 1,000 kWh, the other 400, 0.60 a kWh before VAT: 708.00 instead of 424.80.

- An automatic bill was issued like that by itself.
- Whoever issued one by hand was not asked anything.
- Its note said "the usage after that will be billed in the next bill", which is true of a meter that is added. Of one that is taken off it is the
  other way round: this bill has too much.

## What it does now

1. **The automatic bill waits.** It stays a draft by the same way as every unusual reading (`before_issue.hold`), with a reason of its own,
   `waits_for: meter_silent`. The notice, the list, the page of the bill and its history say it. There is no setting that sends it by itself.
2. **By hand it is approved with a reason**, as an unusual reading is: a line of its own (`subtracted_silent`) in the issue window, electricity and water.
3. **The note says what is true**: the meter is subtracted, it has not reported since then, and so the bill may be too high. Also for a meter that never
   reported, and in the last bill of a customer, where there is no next bill. A meter that is added keeps its note.
   **Who reads it** is a choice of its own beside that of a completion, one for electricity (`silent.tell`) and one for water (`water.bill_tell_silent_meter`). As it comes: the
   staff only, by the decision of the lead of 2026-12-25 after the words of the owner that the communication fault is perhaps not for the customer. A completion keeps its choice and
   its default. The page of the bill always has the note, marked "for the staff only". What the customer receives (the file in both languages, and that of the residents' application) then has
   neither the note, nor the general sentence that the file prints when a note is missing, nor when the meter last reported (`bill_catch_up.silent_hidden`).
   The answers of the residents' application never had notes. There is one file of a bill, so there is no file of the office. The choice of the moment of the issue is sealed.
4. **No amount changes, and nothing is guessed.** How much is missing is not known, and it is not said.
5. A draft stops waiting by itself, or for this, once the meter has reported past the end of the bill; the issue computes the amount again, as always. Not when that was its first reading ever (6).
6. **A meter whose first reading is after the beginning of the bill** (found by a review of `521cbfa941`). The first reading does not say what the meter measured before it, so that is not taken off, and
   it does not matter that the meter reports by now. Such a bill waits for a person as well, with a line of its own (`subtracted_opening`: since when there are readings, and that the bill can be issued
   if the meter was installed then), and one note of its own in place of "nothing before it was billed", which is true of a meter that is added. Who reads the note is the choice of 3,
   and the card in the settings says that it is of this case too (the owner approved the note on 2026-12-26 and asked that the settings can change it). A
   meter that was really added during the bill is asked about once: the next bill has a reading before it. Nothing is asked when every meter that is added began then too, because nothing was counted before.

The rule is after the computation, so one price and a price by the hour are the same. A virtual meter is in no bill: an account takes a copy of its formula, and every meter
that comes out with a minus, also inside brackets, is covered.

## The next bill, when the meter reports again

Checked, and not changed, for a meter that had reported before. The next bill goes on from the last report of the meter, so it takes off all of what was missing. By hand, in hours of use: 200 (instead of 144), then
88 (instead of 144): 288 together, which is right. The customer pays too much first and gets it back in the next bill.

- `carried_in` ("includes ... of the meter from an earlier period") now also says that the meter is subtracted, with the sentence that is there for that.
- If the customer changed in between, the credit goes to nobody: `bill_unbilled` tells that (UNBILLED-CHANGE-2820).
- **A credit larger than the next bill** makes its result negative, and it is refused, as before. It says now which meter reported late and since when, and that
  the earlier bill is to be corrected first.
- **A meter that had never reported does not bring anything back.** Its first reading is where the measuring begins, so what it used before stays in the bill that was issued. By hand: 240 and 154 instead of
  144 and 144. By the code, and written as tests that did not run yet: an opening reading
  that is typed before the bill is issued puts it right (144 and 144). After that it is only kept as a record, because a manual reading changes no use inside an issued bill (`billed_until`), so a correction
  alone is as high as the first bill. Cancel the bill, type the reading and make the bill again: 144 and 144. That is possible until the next bill of the meter is issued, and not for a paid bill.
  Water takes a reading from the day the meter was added to the system only; electricity up to 62 days before it.
- A correction of the first bill, before the next one is issued, puts both right (tested: 144 and 144). After the next one was issued it changes nothing, because that one has the credit.

## A band below zero after a gap (second commit)

A meter that is taken off was silent for a while and came back. What it measured then is divided by time, so one band of a price by the hour can be negative although
the whole is not. By hand: 38.75 in the peak less 77.5 is -38.75, and the whole bill is 609.15.

- The bill is refused, as before, and no energy is moved between the bands.
- The answer has a code of its own, `formula_negative_gap`, with the meter and its days, and does not send anybody to correct the formula. Only when the
  whole bill is not negative, or when it is negative just because of a late report; otherwise it is `formula_negative` as it was.
- A short gap does not explain a large minus: what the gaps that touch the part have, each by the coefficient of its meter, has to be at least the minus. The meter with the most of it
  is named. That is needed and not a proof, so the words are "may".
- The automatic run keeps this code on its row. The list "bills that were not made" and its notification are of `BILL-FAIL-SHOWN-2820`.

## Limits

- A sensor that goes on sending the same old number is not silent for the system, so nothing here sees it. When the number moves after the end of the bill, this bill was too high and
  nothing said so. `METER-CATCH-UP-HOLD-2820` tells only about the bill in which it moves. Proposed for 2.83: tell it when the number of a meter that is taken off did not move
  for more than a day while that of the main meter did.
- A meter that was taken off the wall and stays in the formula is asked about in every bill. The way out is to correct the formula.
- A bill that was issued before this version stays as it is.
- **A long time of silence that is allowed.** A meter can have a time of its own after which it counts as silent, up to 14 days (`OWN_STALE_RANGE`). One of 7 days that last reported 6 days before the end of the bill counts
  as reporting: no note, no waiting, and an automatic bill goes out. By hand: 0.4 of 144 hours, 57.6 kWh, about 40.78 with VAT at 0.60. The next bill gives it back; after a final bill nobody does.
  Proposed for 2.83: in a final bill a meter that is taken off is measured by the general time.
- From 2.83 (`OPENING-READING-CORRECTED-2830`) an opening reading can also be entered in the draft of a corrected bill, and then its sum moves. In this version it cannot.
- With "the staff only" the next bill still tells the customer "includes ... from an earlier period that was reported late" (`carried_in`), so he can learn there that a meter was late.

## Merge notes

- `METER-CATCH-UP-HOLD-2820` (`68b688eedd`) and `METERS-DIRTY-DATA-2820` with `METER-REPLAY-2820` (`f47f72844c`) are merged into this branch, so the three rows enter together. In `bill_readings.read`:
  a completion that is only told counts neither for the bill nor for its own meter; the lines keep the four parts of their key; what is not in the bill at all becomes `old_numbers`; and the two kinds
  of this row wait whatever the amounts are. The bound of `BILL-ASK-ONCE-2820` is taken out (its document says why): do not bring it back from another branch. In `notify_channels.dispatch` the people of the shift come first, and then whoever was rung already is left out.
- `read` calls `_read` twice: by the rules of this version, and when numbers of a meter were taken for old ones, by those of 2.81.0. `first` and `hold_catch_up` go to both, so an ordinary
  completion, which the owner chose to let go alone, goes alone there too. That is the one intended exception to "what waited in 2.81.0 waits". It is only for a jump that the first reading told as a completion, by meter
  and time: a jump that only the rules of 2.81.0 see waits. What `store.as_2810` gives has the quarter hours of the real store, because `meter_gaps.stops` looks for the days without a move in them.
  `tests/test_bill_two_readings_2820.py` holds this. The narrow rule was found by reading and is tested with a provider that is made up: no readings of a real store were found that need it.
  Limit: when 2.81.0 sees the same completion at another moment, the bill waits even if the site chose to let it go. Only in a bill that also has old numbers.
- `BILL-VOID-AFTER-PAID-2820` adds `payment_marked` to the same lists of `waits_for`: keep both, and regenerate
  `frontend/src/api/generated/wire-consumption.ts`.
- `BILL-FAIL-SHOWN-2820` (from `5a3e1da13b`) knows `formula_negative_gap` already and takes its words from `ERROR_TEXT` here. `BILL-DAYS-NOT-BILLED-2820` changes the same file, `bills-not-made-text.ts`: keep
  `formula_negative_gap` in `SAID`.

## Checks

| What | Where | Result |
|---|---|---|
| "An automatic bill waits for a person", electricity, on the code before the change, and on the new one | the workstation | failed as expected (the bill was issued); passed |
| "A band below zero", on the code before the change | the workstation | failed as expected (`formula_negative`) |
| The three test files of this row on `b11e00dbfb` | the test server | 7 failed: mistakes of the tests, which are corrected in `6b38b686b4` |
| ruff, and `gen_wire_types.py --check` on `521cbfa941` | the test server | clean |
| A first reading after the beginning of the bill, on `521cbfa941`, electricity and water | the workstation, by the reviewer who found it | wrong as reported: the draft stopped waiting and was issued without a reason at 240 hours instead of 144; an automatic bill was issued by itself; an opening reading after the issue was only a record, and the correction stayed at 240 |
| Ten tests that `6b38b686b4` corrected or that this change touches (never reported, the reason, reports again, the band, the automatic run, the residents' application) | the workstation, while the last texts were edited | 10 passed |
| The new cases of 6, on `b7263a0157` | the workstation | 10 passed; 2 failed after the check itself, by a mistake of the test (the answer of the list has no snapshot), which is corrected |
| A late first reading: all twelve cases, on `b7263a0157` and the corrected ones on `2fd37ede22` | the workstation | 12 passed |
| The new case of a draft that waits for two things, electricity and water, without the correction in `before_issue.settle` and with it (`6c47ade2be`) | the workstation | 2 failed as expected; 2 passed |
| The test files of this row, of the catch-up and of the stops as in 2.81.0, on `69a9de1f71` | the test server | 398 passed, 3 failed: mistakes and old expectations of two tests, no fault of the product |
| `test_meter_replay_2820.py`, `test_meters_dirty_data_2820.py`, `test_meter_replay_alerts_2820.py` on `69a9de1f71` | the test server | 298 passed |
| The two tests that `82faa1162d` corrects, with the rest of `test_bill_removed_taker_2810.py`, on `82faa1162d` | the test server | passed |
| Reading 20 waiting drafts again, against 2.81.0, on `f47f72844c` (before the merge into this branch), by the author of `METER-REPLAY-2820` | the workstation | median of 4 passes: 8.55 s of processor time against 8.1 s; this version asked about all 20 by itself, so 2.81.0 was not computed for any |
| The near files, ruff, the wire check, the types, eslint, the unit tests and the screens | on the joint tree of 2.82 | NOT_RUN |
