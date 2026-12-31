# RELEASE-2871-TRAIN - the train of 2.87.1

Branch `pilot/TRAIN-2871`, made on `1dd9ec9386`, the head of 2.87.0 that is in its full gate. Plain merges only. Nothing of this branch is on GitHub before the publish.
The built interface under `smplwise_vms/www/` is the one of 2.87.0. The one of 2.87.1 is built on the server at the cut.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | SCREEN-FIXES-2880 | `5477856f80` | merge 2222ecfd2e |
<!-- end of the rows in the train -->

## 1. What each one is

- SCREEN-FIXES-2880: turning the device keeps the rows that were looked at on the shift screens; the editor of a schedule opens again after a save without an answer; the "now" screen of a shift always shows at least one person; "rings at night" is said only when something can ring

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0287 | SCHEDULE-AREA-TARGET-2850 | the last one of 2.87.0 |

None in this train yet. 0288 is of RESIDENT-DANGER-2880, and PLATFORM-PASSWORD-2870 moves to 0289 (decided on 2026-12-31).

## 3. Not in the train

Each waits for its own approval; none was merged. The all-buildings screen is not in this version.

| Row | Head when this was written | Note |
|---|---|---|
| STEADY-SPECS-2880 | `34730c0bbc` | |
| PAGE-KEEPS-ROW-2880 | `3ed7bec553` | can come alone |
| ROW-UNDER-FINGER-2880 | `9e79961da2` | holds PAGE-KEEPS-ROW-2880; only after the wider change it belongs to |
| TABLE-MARK-2880 | `9e79961da2` | the same commit as ROW-UNDER-FINGER-2880, and with it |
| OLD-ROWS-NO-PRESS-2880 | `b259e92fc7` | |
| RESIDENT-DANGER-2880 | `252faa1ad8` | a migration; waits for the owner too |

## 4. The scope of the gate

Not decided.

## 5. Before the cut

- [ ] 2.87.0 is published, and this branch holds `v2.87.0`
- [ ] every approved row is merged; the train is closed
- [ ] the rows are registered in `management/tasks.json` (after `v2.87.0` is in, so that the views of the registry are written once)
- [ ] the section of 2.87.1 in the changelog
- [ ] the guide, its known limits, and `GUIDE_ALL_HE.html`

## 6. The checks after each merge

The checks of SCREEN-FIXES-2880 on its own branch are in its document. On the merged tree:

| Check | Result |
|---|---|
| what the merge holds | against `5477856f80` only three specs differ, and they are those of `1dd9ec9386`; no file differs from both sides. So every file is one that ran on one of the two heads |
| spec lint of 21 specs, the design ratchet, the wire types, the viewport line, the marks of the unit specs; on a PC | PASS |
| `test_schedule_unknown_2830.py`, on a PC | 40 passed |

NOT_RUN on the merged tree: the types, the style and the unit specs of this row. They passed on `5477856f80`; the round before the gate runs them here.
