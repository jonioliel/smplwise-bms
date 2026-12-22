# RELEASE-2780-TRAIN - the 2.78 train: every electricity meter on one screen, many meters connected in one action, and fixes

Prepared on 2026-12-22. Worktree `C:\cloude\wt-train-2780`, branch `pilot/TRAIN-2780`, on 2.77.0 as published (`v2.77.0`, `97669d080`). No
rebase, no force, no stash. No install, no site, meter or device contact.

## State and next step

* **In the train:** everything of section 1, the registry, the version 2.78.0.
* **Migrations:** 0261 (easy meter connection) and 0262 (meter control). The numbers follow the order of release: 0263 (customers) and 0264
  (unit types) belong to 2.79. A gap would be skipped for ever on an installation, because the backup compares the highest number.
* **Going back to 2.77.0:** it does not know a transformer ratio, so meters that were given one are paused first. Said in the CHANGELOG.

## 1. Contents (merge order)

| # | Row | Branch head | Commit in the train |
|---|---|---|---|
| 1 | SMALL-FINDINGS-2780 (findings 1, 2, 3, 4 and 6; finding 5 is SMALL-FINDINGS-ROW-2790) | `41c1fc9db` | `846b1c489` |
| 2 | TRUE-RESULTS-2780 | `30d209329` | `e87a63a84` |
| 3 | STATION-AKUVOX-NO-ACCOUNT-2780 | `2db7ff7be` | `d916a8c78` |
| 4 | ELEC-METERS-2780: METERS-EASY-CONNECT-2780 `e8ccaa589`, METER-CONTROL-SERVER-2780 `0362e4c85`, METER-CONTROL-2780 `ff9cdf28a` and the meters part of ELEC-ONE-PLACE-2780 | `062badbec` | `ae450be7c` |
| 5 | CAMERA-DENY-REPORTS-2780 | `6cf934f5d` | `be14f40fd` |
| 6 | METER-CONTROL-2780: its document and pictures, no code | `cf5c30379` | `ded5e30ce` |
| 7 | METER-CONTROL-SERVER-2780: the ordinary meters of a building without a main meter join the sum of the whole site when another building has a main (36 files, 1,652 passed, 1 skipped, 0 failed; one building alone is the same to the last field) | `c0d0e7453` | `7321b51af` |
| 8 | ELEC-ONE-PLACE-2780: longer waits in the check of the 123 abilities on a phone; the assertions are the same (21 passed, 1 skipped) | `f29cd1057` | `11f9ee4f4` |
| 9 | ELEC-ONE-PLACE-2780: a board that feeds other meters is not added to them in the totals of the meters page, marked as a main meter or not; until the diagram is read the total is a dash | `eb24af522` | `08e254cde` |

**Not in the train:** the customer rows (CUSTOMER-CARD, CUSTOMER-TWO-DOORS, CUSTOMER-TURNOVER and its screen, UNIT-TYPES) are 2.79; RESIDENT-BILLS is
2.80; GATE-SHORTER-2780 (the gate engine is not replaced before this gate). Found on the way and open for 2.79: ANNOUNCE-TARGET-2790 (an announcement
to all the stations goes to one floor when it is pressed while the places are still loading; the confirmation of a door does not say which door when a
station has two without a name; both are in 2.77.0 too), METER-READ-SPEED-2790, HISTORY-SIZE-2790, METER-RESTORE-KEEP-2790, SMALL-FINDINGS-2790.

**Entry checks.** The watcher of the test server was behind with earlier heads and cut the server part of three rows by its time limit, with no failure up
to the cut. The same checks were run by the rows themselves, through the queue, on the same code:

* Row 1: watcher green at `17fa634fc`; the final head: tsc of both projects, 1,776 server tests and the unit specs, 0 failed.
* Row 2: tsc of the source, the tests and the scripts, eslint, the build and its budget: 0; frontend only.
* Row 3: at `6519c3539`, with no code between it and the head: tsc of both projects; the 80 files the watcher chooses, 0 failed.
* Row 4: the four rows ran their own files and their neighbours' (server of the control: 57 files, 934 passed, 5 skipped, 0 failed; the 123 abilities of
  the electricity and water screens in three sizes: 123 of 123); the last round of the integrated branch was still in the queue when it was merged.
* Row 5: its three files 77 passed; the 15 neighbours all green. `test_get_routes_read_conn` (831 tests) was run in parts, each part to its end or to the
  time limit, together all 831, 0 failed.

## 2. Conflicts and their resolution

None: git merged the five branches without a question (`git show --remerge-diff` of each merge is empty). Between themselves the four meter rows met in two
places, an import in the routes of the meters and the document of the API, and both sides stayed; that was settled on `pilot/ELEC-METERS-2780`.

## 3. Checks (real runs, test server)

| Check | At | Result |
|---|---|---|
| `tsc` of the tests (it holds the sources) | `a2c3bacea` | exit 0; after it only a word list, a document and pictures changed, and `tsc` of the app ran again in the build |
| `eslint` on the 154 changed files of `src` and `tests` | `ded5e30ce` | exit 0 |
| `npm run build:addon`, with the budgets | `ded5e30ce`; again at `08e254cde` after row 9 | exit 0; exit 0; 2,533 input files, stamp `120f5921ab7d` |
| `scripts/count_forms_check.mjs` | `a2c3bacea`, then `ded5e30ce` | 10 findings in the texts of the meters ("1 phases"), then 0 in 53,843 texts; `ff4f167dc` |
| `scripts/design_ratchet.py`, `scripts/gen_wire_types.py --check`, `scripts/project_status.py` | `ded5e30ce` | exit 0, 0, 0 |
| `scripts/api_inventory.py` | `ded5e30ce` | 2,184 routes (2,172 in 2.77.0) |
| `scripts/release_check.py` | the commit with the built UI | ready; only the tag and the gate itself are missing |
| The list of the meters (`GET /energy/meters`), 107 meters and 31 days, by turns with 2.77.0 on a loaded server | `45f1c4aff` / `97669d080` | median 2,417 ms / 2,186 ms, least 1,365 / 1,536: no slower than 2.77.0, and slow in both; METER-READ-SPEED-2790 brings it to 141 ms |

## 4. An independent review of the meters before the gate

A reviewer who took no part in the work read `d445cf73b` against 2.77.0 and proved every finding by a run on invented data. Nothing that blocks
the release and no change in the arithmetic of the meters of 2.77.0. Nine faults:

| # | Fault | Outcome |
|---|---|---|
| 1 | the 24 hour chart had no hours on its axis at most hours of the day | fixed, and tested at the 24 hours, four widths and the two days the clock changes |
| 2 | a damaged history file stopped the electricity pages, and the backup when it is set to hold the history | fixed: the file is set aside, a warning is logged, everything else goes on |
| 3 | a number typed from the face of a meter with a ratio was stored without the ratio | fixed: a typed number is the number on the meter, and the server applies the ratio in all five places |
| 4 | a disabled diagnostic sensor stopped the counting of its meter | fixed |
| 5 | a replacement with a new source kept the sensors of the old device (by the API only; no screen sends it) | fixed |
| 6 | a main meter that feeds others and has no place of its own took the building's load away | fixed: it is the top of the tree |
| 7 | several main meters without a diagram, and the monthly building report, counted a main meter twice | fixed: no sum and a request to set the diagram; the report leaves a main meter out |
| 8 | restoring a 2.77 backup on 2.78 clears the diagram and the measurement sensors, and says they were kept | METER-RESTORE-KEEP-2790, for 2.79 |
| 9 | "use today" showed 0 when no meter had a value | fixed: empty, with a dash and the reason |

## 5. NOT_RUN before the gate

* The browser suites on the merged tree: each row ran its own and its neighbours' on its branch; the gate runs them all.
* Specs that failed once on a loaded server and not again, so the gate may meet them: `evidence-wiskey-stations.spec.ts:575` (tablet; its cause is
  ANNOUNCE-TARGET-2790), `pixel-wiskey-people-writes` "photo ready" (mobile), `layout-wiskey-messaging.spec.ts:303` (domus light), and two pictures of the
  residents' page that end with "Unable to capture screenshot" (23 of 24 here, 22 of 24 on 2.77.0).
* A real meter, a real gateway, a real site, a small computer. The meters were tested on invented data only.
