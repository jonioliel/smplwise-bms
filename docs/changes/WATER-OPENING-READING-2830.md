# WATER-OPENING-READING-2830 - an opening reading in the draft of a water bill, and a reading that changes nothing is not "saved"

Version 2.83. Branch `pilot/WATER-OPENING-READING-2830`, on `METER-OPENING-READING-2830` (24fd08ec31) and `WATER-METER-MID-MONTH-2820` (9498ade562).
The owner approved the words of part 2 on 2026-12-26, with a setting that turns the explanation on and off (part 3). The name of the setting and the line under it, and that it is on by default, were approved word for word on 2026-12-26 in the evening.

## 1. The card in the draft

- A draft of a water bill whose meter began reporting inside the period, or never did, shows the card "opening reading", as an electricity bill does.
  Whoever manages water types what the meter showed when the period began. The reading is saved for that moment and the bill is computed again.
- What it adds is asked first. An amount far above the ordinary, or one that nobody can compare yet, is shown, and the second press saves.
- When the bill could not be computed after the save, the next press only computes it. The reading is not sent twice.
- In the draft of a corrected bill it is offered by `OPENING-READING-CORRECTED-2830`. It is not offered to a meter that began reporting more than 62 days after the start of the period.
- The line at the head of the draft (`WATER-METER-MID-MONTH-2820`) says from when a meter is measured. What can be done is now the card on the same page, so
  the line no longer leads to the card of the meter.

## 2. A reading that changes nothing

| Where | Before | Now |
| --- | --- | --- |
| The opening reading in a draft, water and electricity: it would not change the bill, so it is not saved | Electricity said that it was kept for comparison | "The reading was not saved, and the bill did not change", and why |
| A manual reading in the card of a water meter: it is stored for comparison only | "The reading was saved" | "The reading was recorded for comparison only. The consumption and the bills did not change", and why. It stays in the form until the form is closed |

The reasons are the ones the server has (`ManualPlan.reason`): reported, outside_counter, no_counter_data, counter_events, implausible, billed,
already_measured. Before a water meter was added a reading that counts nothing is refused; the refusal now carries the reason (`details.reason`).

The calculation of bills is not changed, and there is no migration.

## 3. The setting

- Bill settings, on the page of the business: "Explain why a typed reading does not change the bill". One setting for electricity and water, on by default
  (`explain_unused_reading`).
- When it is off the draft still says that the reading was not saved, so that the button does not look dead, but not why. The form of a manual water reading
  closes as it did before.

## 4. Tests

| What | State |
| --- | --- |
| `tests/test_water_opening_reasons_2830.py`: each reason in its own situation, a recorded reading leaves the draft as it was, and the setting | NOT_RUN |
| `frontend/tests/water-opening-reading-2830.spec.ts`: each reason in the draft and in the card of the meter, and none of them when the bill did change | NOT_RUN |
| `frontend/tests/meter-opening-reading-2830.spec.ts`: each reason in an electricity draft (needs the Vite dev server) | NOT_RUN |
| `frontend/tests/bill-correction-paid-2810.spec.ts`: the setting on its page (needs the Vite dev server) | NOT_RUN |
| `frontend/tests/water-meter-mid-month-2820.spec.ts`, adapted to the card | NOT_RUN as adapted; the original passed at `8b51d515ce` |
| Types, eslint, text checks | NOT_RUN |
| Existing tests of water readings and bills | NOT_RUN |
