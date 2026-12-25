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

The table is what the code should do; until the runs below are written it is not proven. The ratio itself needed no change of product code in this row. The tests say what is written
in the table, so that a later change cannot break it quietly.

## What was found beside it, and fixed

**The first day that is offered for a calibration.** A calibration begins at a midnight and never inside an issued bill. After a final bill that ends at an hour, the log of the meter
and the refusal both named the day of that bill as the first possible one, and that day was refused again with the same words. They now name the day after it
(`energy_calibration.first_free_day`). A bill that ends at a midnight gives the same day as before. It is a commit of its own.

## Tests

`smplwise_vms/backend/tests/test_turnover_ratio_same_day_2810.py`:

* before the final bill is issued, both pay by the right ratio, whichever was written down first;
* a draft from before the correction is computed again, and what was on the screen before it cannot be issued;
* the final bill is voided after the correction, with and without a second correction, also after the quarter hours of the days around it were deleted;
* two turnovers in one day;
* a meter that was silent at that hour, with a reading that was typed for it;
* a meter that was never replaced;
* a tariff of the hours of the day: each part is the consumption of its own hours, at the right ratio;
* the first day that is offered for a calibration after such a final bill is one that is accepted;
* the hour of the correction comes back from a backup, in a merge and in a full restore;
* twelve random days: a replacement at any quarter hour or none, a turnover at any minute. The two bills are counted a second time from the readings alone.

| What | Where | Result |
| --- | --- | --- |
| the file on this branch | | NOT_RUN yet |
| the file on the train of 2.80 without `METERS-RATIO-REST-2810` | | NOT_RUN yet |

NOT_RUN: the wide round of the server and the full gate. They wait for 2.80.

## For the merge

- First `pilot/METERS-RATIO-REST-2810`, then this branch.
- **No migration**, no new route, no change of the wire types, no screen.
- `docs/user-guide/GUIDE_ALL_HE.html` and `CHANGELOG.md` are the release train's. The line of this row for the 2.81 section of `smplwise_vms/CHANGELOG.md`:
  - אחרי חשבון סופי שנגמר באמצע היום, התאריך הראשון שמוצע לכיול של המונה הוא היום שאחריו, והוא מתקבל. - After a final bill that ends inside a day, the first date that is offered for a calibration of the meter is the day after it, and it is accepted.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, a new row `TURNOVER-RATIO-SAME-DAY-2810`:

* title: `A customer leaves on the day the transformer ratio changes`
* epic `ENERGY`, `dependencies`: `METERS-RATIO-REST-2810`, `TURNOVER-HOUR-AND-CARD-2800`
* acceptance: `In every order of the turnover, the final bill and the correction, an issued bill stays and the two customers together pay what was measured`
* `status`: `REVIEW`, `branch`: `pilot/TURNOVER-RATIO-SAME-DAY-2810`, `evidence`: `docs/changes/TURNOVER-RATIO-SAME-DAY-2810.md`

`management/test_catalog.json`, a new row `AT-TURNOVER-RATIO-SAME-DAY-2810-1`:

* title: `A turnover and a correction of the transformer ratio on one day, in every order`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_turnover_ratio_same_day_2810.py`
