# METER-OPENING-READING-2830 - an opening reading that is right, in electricity and in water

## 1. Water: an opening reading of before the meter was added (first commit, may be released on its own)

A water meter that is added in the middle of a month measures from that moment. In electricity a person could type what the meter showed at the start of
the month; in water every time before the meter was refused, so the first bill could not begin where the month begins.

- `POST /infra/water/meters/{id}/manual-readings` takes a reading of up to 62 days before the meter was added, the rule electricity has
  (`energy_calibration.HEAD_BACKDATE_S`). The form in the card of the meter already allows such a date.
- Before the meter only an opening reading that counts is accepted: not above the first reading of the meter, not more than it can measure, and not inside
  a bill that was issued. Anything else is refused with a message on the time, and nothing is stored.
- A meter that has not reported yet is told so: the opening reading can be typed after its first report.
- Taking the reading back works as for any other reading.
- The first life of a counter covers what was before it. A replaced meter is not affected: its later lives begin where they began.

Bills are not changed by themselves: a draft takes the opening reading in when it is calculated again.

## 2. What a typed reading adds is said before it is saved

A digit that was read wrong in an opening reading put hundreds of kWh into a bill, and nothing was said before the save.

- The dry run of a manual reading (electricity and water) also answers `use`: how much is counted because of the reading, between which moments, what an
  ordinary day of the meter is, and what is ordinary for that length of time. It is null when the reading counts nothing, and is not in the answer of a save.
- More than three times the ordinary is `unusual`. It is the rule, and the 30 days, that the final reading of a replaced meter is judged by. An opening
  reading is judged by the days after it, because nothing was measured before it.
- With fewer than three measured days there is nothing to compare with, and that is said.
- A reading that divides a gap adds nothing to the total. It is said only when one of the two parts is far above the ordinary.
- Nothing is refused because of this. The form shows the number, the button says that the reading is right, and the second press saves. Another value
  starts again. An ordinary reading is saved with one press, as before.

| Form | What it says |
| --- | --- |
| The opening reading in a draft (`electricity/elec-bill-page.ts`) | How much is added to the bill; when the meter does not count once in the account, or the time does not end inside the period, how much is added to the meter |
| A manual reading of an electricity meter (`electricity/meter-readings.ts`) | The same beside the live answer, also when nothing is unusual. A save that is quicker than the answer waits for it |
| A manual reading of a water meter (`water/meter-card.ts`) | The same, in cubic metres |

## 3. Water: a new group of meters does not look as if it covered a whole month

- A water meter says from when it is measured (`measured_from`): when it was added, or its opening reading when it has one. The meters that the form of
  a group may name say it too (`/customers/account-choices?medium=water`).
- In the form of a new group, the first period starts at the first of the month, or where the latest of the chosen meters starts. The form says which
  meter that is, and that an opening reading makes an earlier start possible.
- A date that a person chose stays. When it is before the meter is measured, the form says that what was used before is not in the bill.
- Groups and bills that exist are not changed: the form of an existing group keeps its date.

The calculation of bills (`energy_billing.py`, `water_billing.py`, `bill_ledger.py`) is not changed.

## 4. Tests

| What | State |
| --- | --- |
| `tests/test_water_opening_reading_2830.py` (4) | passed at `8b51d515ce` of `WATER-METER-MID-MONTH-2820`, as its document says; NOT_RUN on the head of this branch, and not red on the old code |
| `tests/test_meter_opening_reading_2830.py` (8) | NOT_RUN, neither red on the old code nor green on the new |
| `frontend/tests/meter-opening-reading-2830.spec.ts` (10) | NOT_RUN |
| `tests/test_customer_role_2800.py`, `frontend/tests/unit-fix-fe4-2572-ui.spec.ts` (one check each adapted) | NOT_RUN |
| Types, generated types, eslint, text checks | NOT_RUN |
| Existing tests of readings, meters, water and bills | NOT_RUN |
