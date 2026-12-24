# TURNOVER-RATIO-SAME-DAY-2810 - a customer leaves on the day the transformer ratio changes

Branch `pilot/TURNOVER-RATIO-SAME-DAY-2810`, on top of `pilot/METERS-RATIO-REST-2810` (`a783aa7e3d`). For 2.81.

The other rows of 2.81 begin at the train of 2.80. This one does not, because the fix it needs is there already: `e8103f895a` of `METERS-RATIO-REST-2810`. **Merge that row first;**
what this one adds is then its own commits only.

## The question

A place passes to another customer at an hour of the day, and the transformer ratio of its meter changes on the same day: a new meter was put in and its ratio was forgotten, or the
ratio of the meter that was there is corrected from that day. Who pays for what, in every order of the turnover, the final bill and the correction?

## What happens in 2.80, and with `METERS-RATIO-REST-2810`

| The order | 2.80 | With `METERS-RATIO-REST-2810` |
| --- | --- | --- |
| the correction, the turnover, the final bill | right | the same |
| the turnover, the correction, the final bill | right; the draft of who left is computed again | the same |
| the turnover, the final bill, the correction | refused until the next day: who entered pays too little for the rest of that day, unless the final bill is voided | the correction begins where the final bill ends. The bill does not change, and who entered pays by the right ratio from his first minute |
| then the final bill is voided | - | the correction stays where it began. The same correction again begins at the replacement, and the new final bill is right |
| two turnovers in one day | refused, as above | the correction begins where the last bill that was issued ends |

The table is what the code should do; until the runs below are written it is not proven. No product code changes in this row so far. Its tests say what is

## Tests

`smplwise_vms/backend/tests/test_turnover_ratio_same_day_2810.py`:

* before the final bill is issued, both pay by the right ratio, whichever was written down first;
* a draft from before the correction is computed again, and what was on the screen before it cannot be issued;
* the final bill is voided after the correction, with and without a second correction, also after the quarter hours of the days around it were deleted;
* two turnovers in one day;
* a meter that was silent at that hour, with a reading that was typed for it;
* a meter that was never replaced;
* a tariff of the hours of the day: each part is the consumption of its own hours, at the right ratio;
* the hour of the correction comes back from a backup, in a merge and in a full restore;
* twelve random days: a replacement at any quarter hour or none, a turnover at any minute. The two bills are counted a second time from the readings alone.

| What | Where | Result |
| --- | --- | --- |
| the file on this branch | | NOT_RUN yet |
| the file on the train of 2.80 without `METERS-RATIO-REST-2810` | | NOT_RUN yet |

NOT_RUN: the wide round of the server and the full gate. They wait for 2.80.
