# RELEASE-2770-TRAIN - the 2.77 train: page access and recorder access, a picture or live video on the station cards

Prepared on 2026-12-22. Worktree `C:\cloude\wt-train-2770`, branch `pilot/TRAIN-2770`, on 2.76.0 as published (`v2.76.0`, `1c6492407`). No
rebase, no force, no stash. No install, no site or device contact.

## State and next step

* **In the train:** everything of section 1, the registry, the version 2.77.0. The full gate and its targeted re-run are in section 6: green at `8eafb4bee`.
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
| 5 | RESIDENT-SAME-PERSON-2780 | `806631ff1`; its final change note `de53e9acf` | `8c4e50fe9`, `6bdaff9a6` |
| 6 | SCREEN-FIXES-2780 | `37af35e1e` | `d0e3316f7` |
| 7 | ACCESS-NAMES-AUTOMATIONS-2780 | `3887a1039` | `9ccdeaa7f` |

**Not in the train:** STATION-AKUVOX-NO-ACCOUNT-2780 (a red case of its own and its neighbours' run cut: 2.78), GATE-SHORTER-2780 (the gate
engine is not replaced before this gate), and the rows of 2.78 under way: UNIT-TYPES, CUSTOMER-CARD, METERS-EASY-CONNECT, METER-CONTROL (a mockup).

**Entry checks** (`push_status.json`, tsc and the changed backend tests of the exact head): rows 1 to 4 green. Row 5 green at its code
commit `17b92a492`; its head adds words, one spec, pictures and documents. Rows 6 and 7 boarded on their own runs on the test server, listed
in their change notes, because the watcher was still busy with earlier heads; tsc and eslint were run on the merged tree instead (section 3).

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
| - `test_ha_sync_1000`, `test_ingest_lock_bound`, `test_camwall_snapshot_sec2590`: bounds of time on a loaded machine | `bb1bed28b` | passed alone or measured below |
| The five groups that were cut, and the neighbours of the last fix, 35 groups | `72af8342b` | 4,806 passed, 1 failed, 4 skipped: `test_release_check`, because the UI was not built yet |
| `test_ha_sync_1000`, alone; `test_ingest_lock_bound`, alone | `bb1bed28b`; `6bdaff9a6` | 1 passed; 6 passed |
| `scripts/release_check.py` | `2f5d2ae0a` | ready; only the tag is missing |
| `test_camwall_snapshot_sec2590`, the 128 snapshots, by turns with 2.76.0 at the same load (26 to 38 on 16 cores) | `bd934e3ae` / `bb1bed28b` | `/me` 4.01, 3.69, 3.46 s on 2.76.0; 3.71, 3.56, 3.49 s here: over the bound of 1 s on both under that load, and no slower than before |
| `scripts/design_ratchet.py`, `scripts/count_forms_check.mjs` | `367f608ba` | no count above the baseline; 0 findings in 53,091 texts |
| `tsc` of the app; eslint on every changed file of `src` and `tests` | `367f608ba` | exit 0; exit 0 |
| `scripts/api_inventory.py` | `6bdaff9a6` | 2,172 routes (2,167 in 2.76.0) |
| `scripts/project_status.py --write` | at each registry commit | PASS |

## 4. Train commits

| Commit | What |
|---|---|
| `41d3d808e` | release: 2.77.0 - version and CHANGELOG |
| `b8d94d28c` | chore(registry): the rows that board, with the views |
| `bb1bed28b` | fix(merge): the spacing tokens, the API inventory |
| `7e61b451c`, `367f608ba`, `d94f02fef` | the registry and the CHANGELOG of rows 5, 6 and 7 |
| `2f5d2ae0a` | build: `npm run build:addon` on the test server at `6bdaff9a6` (www `7a71a1b5`, www-public `e34d5e08`, www-resident `b8df82b0`) |
| this commit | docs(changes): this document |

## 5. NOT_RUN before the gate

* The browser suites on the merged tree: each row ran its own and its neighbours' on its branch; the gate runs them all.
* A real phone, a real site, a real recorder or station.

## 6. The release gate and the publish (2026-12-22)

* **Run 1, full:** tr2770r1 (`release_gate2 --full`, 3 backend shards, 10 Playwright slots) at `41c165cc5`, 14:46:34 to 18:01:49 UTC, 195 min:
  0 hard failures, 13 failed, 0 quarantined, 2 flaky (`layout-alarm-stats-2670.spec.ts:162` desktop and `evidence-wiskey-people.spec.ts:411` desktop:
  failed once, passed alone). Browser suites: preview 33,780 passed, dev 1,193, fixture 323, visual 72, pixel 537; every backend shard passed;
  tsc, build, build_resident, fe_static 4, release_check, requirements and addon_build passed.
* **The 13 failures are four specs, and none is a defect of the product:**

  | Spec | Cause | Fix |
  |---|---|---|
  | `unit-i18n-en-ratchet-2490` (3 sizes) | the key scanner read an example `tr('...')` inside a comment of `read-back.ts` as a text without English | `scripts/i18n_missing_keys.mjs` skips comment lines; `55e90ca11` |
  | `evidence-camera-screen-2630` (2) | the spec's person had no `map.read`; since 2.77 the map is offered only to who may open it | the spec gives the permission, and a new case holds that without it the map is not offered; `55e90ca11` |
  | `pixel-mfa-screens-2510` (5 pictures) | the page access tab and the names of permissions changed these screens on purpose | the baselines are the runner's own pictures of run 1; `55e90ca11` |
  | `unit-no-native-dialogs` (3) | a method named `confirm` whose parameter is a function was read as the browser's dialog | the rule for a declaration takes parentheses inside the parameters, with a case each way; `8eafb4bee` |

  `git diff 41c165cc5 8eafb4bee` holds nothing under `smplwise_vms/backend/smplwise` or `frontend/src`: the built UI is the one run 1 checked.
* **Run 2, targeted** (`--after` run 1: the files of the failed tests, everything the fixes touch, and the core): tr2770r2 at `8eafb4bee`, 18:03:58 to 18:18:17 UTC, 14 min: PASS, 0 failed, 0 flaky, 0 quarantined; backend 5,428 passed (197 of 1,432 files), preview 1,077, dev 18, fixture 1, pixel 6; tsc, build, build_resident, fe_static 4, release_check, requirements and addon_build passed; the four specs of run 1 ran and passed in every size.
* Registry: the eight rows of this train stay REVIEW with commit `8eafb4bee` and a release evidence line; their acceptance rows are PASS;
  RELEASE-2770-TRAIN is DONE; TENANTS-RESIDENT-KEY-2730 stays IN_PROGRESS (two USB copies of the key, then the first package).
* `release/2770-all` starts at the release commit; tag `v2.77.0`, `main` and the add-on branch follow by the publish script.
