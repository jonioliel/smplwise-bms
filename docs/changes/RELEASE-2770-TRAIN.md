# RELEASE-2770-TRAIN - the 2.77 train: page access and recorder access, a picture or live video on the station cards

Prepared on 2026-12-22. Worktree `C:\cloude\wt-train-2770`, branch `pilot/TRAIN-2770`, on 2.76.0 as published (`v2.76.0`, `1c6492407`). No
rebase, no force, no stash. No install, no site or device contact.

## State and next step

* **In the train:** everything of section 1, the registry, the version 2.77.0. The UI build and the full gate follow the last row.
* **Migration:** 0260 (`page_access`, one new table). 0261 to 0263 are reserved for rows of 2.78.
* **Going back to 2.76.0:** it does not know the page and recorder limits; a person who was limited sees there everything his permissions
  open, until the system is upgraded again. Said in the CHANGELOG.

## 1. Contents (merge order)

| # | Row | Branch head | Commit in the train |
|---|---|---|---|
| 1 | PAGE-ACCESS-2770, with PAGE-ACCESS-2770-SWEEP and PAGE-ACCESS-2770-UI (merged into its branch) | `d917f2944` | `fed18becd` |
| 2 | NUMBER-CHANGE-CLOCK-TEST-STATE-2770 | `0d3d084b9` | `1a40c4bcb` |
| 3 | TENANTS-RESIDENT-KEY-2730 (the tools and the public fingerprint; no package) | `b1823a267` | `107793e76` |
| 4 | STATION-LIVE-TOGGLE-2770 | `9906e1688` | `fc22a01fd` |

## 2. Conflicts and their resolution

* Text conflicts only in `PROJECT_BOARD.html`, `management/STATUS.md` and `management/test_catalog.json` (row 4). The registry was merged by row id:
  the rows as released in 2.76.0 plus the new row, requirement and acceptance test; the views regenerated.
* **One conflict of count, found by the ratchet, not by git:** each branch stood inside `scripts/design_ratchet.py`, the two together were
  20 px literals over it (25526 against 25506). `bb1bed28b`: the station picture and the two entry screens read the spacing token of the same
  value; 25499 now, nothing moves on the screen, the baseline is not raised.

## 3. Checks (real runs, test server)

| Check | At | Result |
|---|---|---|
| The whole backend suite, 64 groups | `bfe6d7442` (row 1 before its last fixes) | 49,919 passed, 5 failed, 34 skipped, 31 errors; five groups were cut by the time limit and are repeated below |
| - the 31 errors: `test_bridge_keyrot_harness_295` depended on the order of the run (the same on 2.76) | fixed `f7ee21707` | 34 passed |
| - `test_plan_package_pln2`: the bound of the DXF depended on the length of a date | fixed `93db902ef` | passed |
| - `test_page_access_sweep_2770`: two reads on two different seconds | fixed `d917f2944` | 30 passed, three times |
| - `test_ha_sync_1000`, `test_ingest_lock_bound`, `test_camwall_snapshot_sec2590`: bounds of time on a loaded machine | `bb1bed28b` | see section 4 |
| The five groups that were cut, and the neighbours of the last fix, 35 groups | `72af8342b` | see section 4 |
