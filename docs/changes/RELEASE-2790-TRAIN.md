# RELEASE-2790-TRAIN - the 2.79 train: one customer card, one number for the use of a building, a transformer ratio that can be corrected, and fixes

Prepared on 2026-12-23. Worktree `C:\cloude\wt-train-2790`, branch `pilot/TRAIN-2790`, on 2.78.0 as published (`v2.78.0`, `e7b0db713`). No
rebase, no force, no stash. No install, no site, meter or device contact.

**Marks.** `[FILL: ...]` is a fact that is not known yet. It is replaced by what a run printed, or by NOT_RUN with the reason. Before the release
`grep -n "\[FILL" docs/changes/RELEASE-2790-TRAIN.md` finds nothing.

## State and next step

* **In the train:** the rows of section 1. The registry holds them as REVIEW; every acceptance row is NOT_RUN until the gate.
* **Next step:** the rows of "Waiting" board or are taken out, then section 3 on the merged tree, then the full gate (section 6). [FILL: the state when the train is closed]
* **Migrations:** 0263 (customers), 0264 (unit types), 0265 (corrections of a transformer ratio), 0266 (a reporting time of one meter). The numbers follow the order
  of release, after 0262 of 2.78. **A gap would be skipped for ever on an installation**, because the backup compares the highest number: when a row with a
  migration does not board, the numbers after it move down before the train is closed. [FILL: the migrations that boarded, without a gap]
* **Going back to 2.78.0:** by restoring the backup taken before the upgrade. 2.78 must not run over this database once a transformer ratio was corrected (0265).
  Said in the CHANGELOG.
* **Off after the upgrade:** the customer card, behind its setting in Tenant Relations. The unit types work wherever Tenant Relations is in use.

## 1. Contents (merge order)

| # | Row | Branch head | Commit in the train |
|---|---|---|---|
| 1 | METER-READ-SPEED-2790 | `75e7f6704` | `014cae809` |
| 2 | HISTORY-SIZE-2790, then only its rule for new readings: nothing that is stored is thinned or rebuilt | `c5c54c0e9`, `ef168762c` | `1ca2c8995`, `dcd083f29` |
| 3 | METER-RESTORE-KEEP-2790 | `70d5a5986` | `8bbed4e74` |
| 4 | METERS-A11Y-EXTREME-2790: power given back, every floor of the tree, the page of the list | `68ff13391` | `b2a9838cf` |
| 5 | SMALL-FINDINGS-2790, then its document | `b05cbb449`, `0032ea7ce` | `cc85430f2`, `837c24234` |
| 6 | CAMERA-DENY-REST-2790 | `13ffc652a` | `f42ba55ed` |
| 7 | FLAKY-LOAD-2790 | `c2d9324e9` | `33a3c5745` |
| 8 | ELEC-ONE-PLACE-2790 with METER-TOTALS-2790 | `4ba5b6f60` | `fb02b5c4e` |
| 9 | SMALL-FINDINGS-ROW-2790 | `2c91bc398` | `74023d9c7` |
<!-- end of the contents -->

With them: the last test fixes of the 2.78 train (`31174acb5`), 2.78.0 as published (`3d3e698f8`), and two texts of the electricity that nothing used (`e7997d117`).

**Waiting.** A row leaves this table when it is merged, and stands above with its head and its commit.

| Row | Branch | Stands on |
|---|---|---|
<!-- waiting rows -->

| CUSTOMER-CARD-2780 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790`; migration 0263 |
| CUSTOMER-TWO-DOORS-2780 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790` |
| CUSTOMER-TURNOVER-2780 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790` |
| CUSTOMER-TURNOVER-UI-2780 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790` |
| CUSTOMER-FIXUPS-2790 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790` |
| CUSTOMERS-2790 | `pilot/CUSTOMERS-2790` | The seven rows of the customers |
| CUSTOMER-REVIEW-2790 | `pilot/CUSTOMER-REVIEW-2790` | CUSTOMERS-2790 |
| CUSTOMERS-SPEED-2790 | `pilot/CUSTOMERS-SPEED-2790` | CUSTOMERS-2790, METER-READ-SPEED-2790 |
| UNIT-TYPES-2780 | `pilot/CUSTOMERS-2790` | The customers: boards with the six other rows of `pilot/CUSTOMERS-2790`; migration 0264 |
| METERS-RATIO-2790 | `pilot/METERS-RATIO-2790` | METER-RESTORE-KEEP-2790; migration 0265 |
| METER-SETTINGS-2790 | `pilot/METER-SETTINGS-2790` | HISTORY-SIZE-2790; migration 0266 |
| BILL-PAPER-2790 | `pilot/BILL-PAPER-2790` | CUSTOMER-TURNOVER-2780 |
| ANNOUNCE-TARGET-2790 | `pilot/ANNOUNCE-TARGET-2790` | nothing else |
<!-- end of the waiting rows -->

**Not in the train:** RESIDENT-BILLS and its screen (2.80), the deletion of old history (2.80).
[FILL: every row that did not board, with the reason]

**Entry checks.** What the rows ran themselves, on their own branches; the full lists are in their documents:

* METER-READ-SPEED-2790, test server: its 14 tests, 288 of the electricity and its bills (1 skipped), 162 of the water, 716 of the meters, the report and the page
  access, all passed; lint 0.
* HISTORY-SIZE-2790, test server, the commit that boarded: 100 passed; 337 passed, 1 skipped (the opt-in stress test); lint 0.
* METER-RESTORE-KEEP-2790, test server: its 8 tests; with every file that restores a backup 93 files, 2,130 passed, 3 expected failures, 0 failed.
* METERS-A11Y-EXTREME-2790, the first three fixes, test server: 4 of 4 failed on the code before and passed after; the screens of meter control that were there: 23
  of 23. [FILL: the lint and the types, from its document]
* SMALL-FINDINGS-2790, test server: 64 unit tests, 52 of the withheld fields, 342 and 632 neighbours on the server side, 274 unit neighbours, 34 in a browser, all passed;
  the build and the types: 0 errors. The browser screens that did not run are listed in its document.
* CAMERA-DENY-REST-2790, test server: its 16 tests, 327 of the denies and permissions (1 skipped), 169 of the messages and reports, all passed; 767 read answers for
  five people have the same content as before. 87 neighbouring files: NOT_RUN on the branch.
* FLAKY-LOAD-2790: the original failing test fails with the old worker and passes with the new one under the same load; 28 unit tests passed, 4 skipped; types and lint 0.
  Four of its load runs are NOT_RUN and named in its document.
* ELEC-ONE-PLACE-2790 with METER-TOTALS-2790, test server: the server side on the merge with this train 26 files, 645 passed; on the desktop 11 of the one number, 22 of the
  abilities of 2.77 and 67 of the home page and the meters page passed; types, lint and build 0. The tablet and the phone after the merge: NOT_RUN on the branch.
* SMALL-FINDINGS-ROW-2790: the pixel pictures that hold the state row are refreshed on the test server and looked at. [FILL: the run and how many pictures changed]
* [FILL: the watcher's entry check of each head, and the rows that boarded later]

## 2. Conflicts and their resolution

One so far: METER-RESTORE-KEEP-2790 and HISTORY-SIZE-2790 each added a first line to the change log of `docs/architecture/ELECTRICITY_INTERFACES.md`. Both sides
stayed. The other merges up to row 9 have an empty `git show --remerge-diff`. [FILL: the merges after row 9]

Known before the merge, from the rows' documents:

* **METERS-RATIO-2790 with ELEC-ONE-PLACE-2790:** `spotOf` and `spotText` moved from `api/electricity-meters` to `electricity/unit-name.ts`. The import of the second row is taken
  without the two names, and the new import line stays.
* **METERS-RATIO-2790 with METER-SETTINGS-2790:** both add a button to the same card. Both stay: the reporting time, the transformer ratio, the replacement.
* **METERS-RATIO-2790 with BILL-PAPER-2790:** the same row of the table of the meters in `bill_pdf_html.py`. The recorded pages of twelve bills are written again on
  purpose, and the difference is read; the numbers in them are never written again.
* **`GUARDED_MIGRATIONS`:** both sides are kept. The two checks that the sequence has no gap are red on the branch of 0265 until 0263 and 0264 are in the same tree.
* Generated files (the wire types, the API inventory, the built UI, the guide) are made again on the merged tree and never merged by hand.

## 3. Checks (real runs, test server)

| Check | At | Result |
|---|---|---|
| `tsc` of the source and of the tests | [FILL: commit] | [FILL] |
| `eslint` on the changed files of `src` and `tests` | [FILL: commit] | [FILL: files, exit code] |
| The spec lint over every changed spec | [FILL: commit] | [FILL] |
| The unit specs without a page, and the tab specs, on the merged tree | [FILL: commit] | [FILL: passed, failed, skipped] |
| `npm run build:addon`, with the budgets | [FILL: commit] | [FILL: exit code, input files, stamp] |
| `scripts/count_forms_check.mjs` | [FILL: commit] | [FILL: findings, texts] |
| `scripts/design_ratchet.py`, `scripts/gen_wire_types.py --check` | [FILL: commit] | [FILL] |
| `scripts/project_status.py` | [FILL: commit] | [FILL] |
| `scripts/api_inventory.py` | [FILL: commit] | [FILL: routes] (2,184 in 2.78.0) |
| The migrations 0263 to 0266 over a database of 2.78.0, with a restart in the middle of each | [FILL: commit] | [FILL] |
| The bills of a database of 2.78.0 before and after the upgrade | [FILL: commit] | [FILL] |
| `scripts/release_check.py` | [FILL: the commit with the built UI] | [FILL] |

## 4. An independent review before the gate

[FILL: who read what, at which commit, and a table: fault, outcome. NOT_RUN when there was none]

## 5. NOT_RUN before the gate

* The browser suites on the merged tree: each row ran its own and its neighbours' on its branch; the gate runs them all.
* A real meter, a real gateway, a real site, a real customer and a small computer. Everything was tested on invented data only.
* Four load runs of FLAKY-LOAD-2790. A green gate shows that those tests still pass, and not that the failure under load is gone.
* [FILL: what the last merges leave open]

## 6. The release gate and the publish ([FILL: date])

* **Run 1, full:** [FILL: run id] at [FILL: commit], [FILL: start to end UTC, minutes]. Backend [FILL: passed, failed]. Browser suites: preview [FILL], dev [FILL],
  fixture [FILL], visual [FILL], pixel [FILL]; tsc, build, build_resident, fe_static, release_check, requirements and addon_build [FILL].
* **The failures, one line each:** [FILL: spec, cause, fix and its commit; or "none"]
* **Run 2, targeted (`--after` run 1), when needed:** [FILL: run id, commit, times, result, what was run again and what was not; or "not needed"]
* **What changed after the full run:** `git diff [FILL: commit of run 1] [FILL: gated commit]` holds [FILL: which folders; nothing under `smplwise_vms/` and `frontend/src`, or
  what was run again for it].
* **Registry:** [FILL: the rows of this train are REVIEW with the gated commit and a release evidence line; their acceptance rows are PASS; RELEASE-2790-TRAIN is DONE]
* `release/2790-all` starts at the release commit; tag `v2.79.0`, `main` and the add-on branch follow by the publish script. [FILL: the release commit]
