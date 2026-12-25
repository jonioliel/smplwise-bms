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

## 2. Tests

| What | State |
| --- | --- |
| `tests/test_water_opening_reading_2830.py` (4) | NOT_RUN, neither red on the old code nor green on the new |
| Existing tests of water readings, meters and bills | NOT_RUN |
