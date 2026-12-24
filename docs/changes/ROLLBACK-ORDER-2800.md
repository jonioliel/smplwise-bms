# ROLLBACK-ORDER-2800: the way back says the safe order

Branch `pilot/ROLLBACK-ORDER-2800`, on `926fd5609` of the 2.80.0 train. Texts and documents only: no migration, no route, no change of what is counted or billed. Found by the review of the upgrade from 2.79.0 to 2.80.

## What was wrong

The screen after a failed update, the page of the backups, the guides and the runbook all said: install the previous version, then restore the copy that was made before the update. After the
transformer ratio of a meter was corrected in 2.80 (METERS-RATIO-2790) that order is not safe. 2.79 multiplies the whole counter with the ratio of today, so the counter seems to jump. It waits for one or two
readings and then takes the jump as consumption. The restore brings the ratio back, and what was counted stays on the day: a restore does not replace the readings of the meters.

## What is said now

1. A full backup of the home system from before the update, when there is one: it brings the version and the data back together.
2. Otherwise **the data first**: the `auto-pre-upgrade` copy whose note is "before upgrade <previous> -> <current>" is restored with "Replace" in the version that runs now. The previous version is installed only after the restore has ended.
3. When the current version does not start at all, nothing can be restored in it: the previous version is installed, and the same copy is restored in it at once.

Where: the run of an update (`api/system-update-runs.ts`), the page of the backups (`screens/system-diagnostics-backup-view.ts`), both in Hebrew and in English; `docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md` (chapters 3 and 5, with
the rows of 2.80 to 2.79), the guide pages 60 and 83, `smplwise_vms/DOCS.md`, the map of the train (5a), and the CHANGELOG of 2.80. The CHANGELOG also says now that the electricity used at night in the monthly report is worked out with the calibration
of a meter and with a corrected ratio, so a report of an earlier month that is made again may change a little (METERS-RATIO-2790).

The way from 2.79 to 2.78 in the runbook is as it was: it was not run in the new order.

## The order was run before the texts were changed

On the test server, 24.12.2026, on invented data made by the code of `v2.79.0` (`274dab673`): 25 meters with 100 days of readings and 42 issued bills. "2.80" is `926fd5609` with its version set to 2.80.0. Every
start is the real one, with its copy and its migrations. A reading is a minute, and each meter uses half a kWh in it. "Too much" is what the stored days hold beyond what was used.

| Run | The meter whose ratio was corrected from 40 to 80 | Four other meters | Issued bills |
|---|---|---|---|
| **The new order:** 2.80, 10 readings, the correction, 10 readings, the copy restored in 2.80, 10 readings, then 2.79 with 12 readings, stopped, started again, 3 readings | 0 kWh too much at every step; the ratio is 40 again | 0 | the same |
| **The old order:** the same up to the correction, then 2.79 with 12 readings, the copy restored in 2.79, 12 readings | 2,251 kWh too much, and still there after the restore: a draft of December said 2,557 kWh, where the new order says 304 | 0 | the same |
| Nothing was corrected: 2.80, then 2.79 with 12 readings, the copy restored in 2.79, 12 readings | 0 at every step | 0 | the same |
| The copy restored in 2.80, and 2.80 goes on | 0 at every step | 0 | the same |

NOT_RUN: the same on a real installation; a restore through the page in a browser; 2.80 that does not start after a ratio was corrected in it (the third way above, after which the day of that meter has to be looked at).

## Checks

On the test server, 24.12.2026, on the texts of `9c043108b`.

| What | Result |
|---|---|
| Types of the interface and of the tests; eslint of the six files that changed | exit 0, exit 0 |
| Unit specs without a page: the new `unit-rollback-order-2800`, the names in the runbook, the settings index, every `unit-i18n-*` | 103 passed; 2 failed and 9 did not run because `docs/i18n` was not in the uploaded tree. With it, the two files again: 11 passed |
| The missing keys of the English and the count forms | exit 0 and the list did not change; exit 0, no finding |
| Browser, from the sources, desktop and phone: `evidence-system-update-apply`, `evidence-diagnostics-defects`, `evidence-backup-meters` | 128 passed, 9 skipped, 1 failed: the first test of `evidence-backup-meters` on the desktop did not find its switch within five seconds. That file alone, again: 4 passed |
| The pictures of the guidance after a failed update, with a backup that was confirmed and one that was not, on the phone | looked at: whole, in order |
| `git merge-tree` with the train at `65407ed50` | no conflict |

NOT_RUN: the full gate; the tablet; the pixel comparisons (no baseline holds these two texts, as far as a search of the specs shows); `GUIDE_ALL_HE.html` is not made again here, the train does it.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `ROLLBACK-ORDER-2800`: `status` `REVIEW`, `branch` `pilot/ROLLBACK-ORDER-2800`, `evidence` `docs/changes/ROLLBACK-ORDER-2800.md`.

`management/test_catalog.json`, row `AT-ROLLBACK-ORDER-2800-1`: title `The way back to the previous version says: restore the copy in the current version first, and only then install the previous one`; `status` `NOT_RUN` as a catalog
record; test files `frontend/tests/unit-rollback-order-2800.spec.ts`, `frontend/tests/evidence-system-update-apply.spec.ts`.
