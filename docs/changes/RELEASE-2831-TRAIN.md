# RELEASE-2831-TRAIN - the train of 2.83.1

A small correction release. Branch `pilot/TRAIN-2831`, on 2.83.0 (`375348d089`). No migration, no new package and no change of the bridge. Plain merges only.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | EMERGENCY-NEVER-WAITS-2850 | `63529606a1` | `8c49cbb887` |
| 2 | DISARM-NOT-CURRENT-2850 | `12071146db` | `2f7399a86e` |
| 3 | HA-CONNECT-HANG-2850 | `aad96ab193` | `c166f0bcb6` |
| 4 | UPGRADE-NOTICE-2850 | `6e1c1cdafa` | `53cfae3c0a` |
| 5 | BACKUP-KEEPS-RULES-2850 | `c60af04b6a`, `1f196a36b4` | `9b39a8cced` |
| 6 | TESTS-SILENT-STALE-2850 | `03c8f69131`, `38ca42c254` | `44eae48897`, `b55794e30f` |
<!-- end of the rows in the train -->

What each one is:

- EMERGENCY-NEVER-WAITS-2850: an emergency announcement, an emergency of the doors and disarming wait for nothing
- DISARM-NOT-CURRENT-2850: disarming works while the state on the screen is not current (document: DISARM-NOT-CURRENT-FIX.md)
- HA-CONNECT-HANG-2850: a connection to the platform that is taken and never answered has a limit
- UPGRADE-NOTICE-2850: the notices after an upgrade count from the right release
- BACKUP-KEEPS-RULES-2850: four choices of an installation are part of its backup
- TESTS-SILENT-STALE-2850: tests only: a date that is counted when the test asks, and no backend test starts in the last seconds of a day

## 3. The scope of the gate

Full.

## 5. Before the cut

An open line stops the publish (`rel2831.py rows`).

- [x] the owner approved this release (2026-12-28)
- [x] the owner approved DISARM-NOT-CURRENT-2850 (2026-12-28)
- [x] 2.83.0 is published, and this branch holds `v2.83.0`
- [x] the rows are registered

## 7. Checks so far

The documents of the rows say what ran on the workstation. The short checks and the full gate run on the test server after this commit; their results are section 8.
