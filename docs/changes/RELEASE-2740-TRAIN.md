# RELEASE-2740-TRAIN - the 2.74 train: Tenant Relations 1B (the committee and permissions screen, the step-up on committee actions, the WisKey door-grants contract), the resident import template and the launch kit; the public pages' cookies move to `__Host-`; every sign-in that replaces a live session ends it

Prepared on 2026-12-19 and 2026-12-20. Local branch `train/2740-all` (worktree `C:\cloude\wt-train-2740`; `frontend\node_modules`
is a junction to the main checkout, removed only with `cmd /c rmdir`), on `18d6f8662` (the lead's registry commit for the 2.74 rows,
on the 2.73 head `935d17395`). Every branch merged with `--no-ff`, no rebase, no force; pushed to `pilot/TRAIN-2740` only (not
`release/2740-all`, not `main`). Phase 1 ran on the PC only (the test server ran 2.73's full gate). From 20.12 ~00:40 the lead allowed
the train's heavy jobs on the test server (the PC was full): the UI job and the backend job ran there in their own worktree
(`~/work/train2740-<sha>`, through `~/work/slotb.sh`, no gate, no Home Assistant or go2rtc contact), removed afterwards (section 5).
No install, no site or device contact. Not built (`build:addon` waits until every branch is in), not tagged, not published, no gate
started. No status in `management/*.json` changed (the registry changes are the lead's BACKLOG rows, section 4).

## State and next step

**Every branch is in** (rows 1 to 12, `main` at 2.73.0, the registry audit's document), then the version commit (2.74.0 and the
CHANGELOG), the registry commit (the audit's changes, the train's rows to REVIEW) and three follow-up rows; pushed to
`pilot/TRAIN-2740`; the UI built at `2fec5f442` and committed (`3b86a19da`): `build:addon`, `bundle-budget` and `release_check` green
("ready for the owner's approval"; only the tag FAIL, made at the publish). **Next:** the lead's preparation of the full gate (the
engine install of section 7 from the merged checkout on the test server, `slot.priority`, an empty queue), then the gate on his word.

## 1. Contents (merge order)

| # | Row | Branch head | Merge commit | Base of the row branch |
|---|---|---|---|---|
| 1 | TENANTS-COMMITTEE-SCREEN-2740 | `5f65b409c` | `52567aab1` | `6e65fd33c` (2.71) |
| 2 | TENANTS-COMMITTEE-STEPUP-2740 | `8adcc4ebe` | `513266949` | `5f65b409c` (row 1's head) |
| 3 | TENANTS-WISKEY-GRANTS-CONTRACT-2740 | `fc422e40c` | `76e4e401a` | `6e65fd33c`, with `8449ef1a9` (2.72) merged in |
| 4 | COOKIE-HOST-PREFIX-PUBLIC-2740 (with the design note COOKIE-HOST-PREFIX-2740, `fcd7c5a48`) | `7fefabc96` | `19785c99f` | `fcd7c5a48` on `9df7e5103` (PUBLIC-ORIGIN-SPLIT-2730), with `d645b3ba2` (VENDOR-PORTAL-ORIGIN-CHECK-2730) merged in |
| - | the lead's registry commit (two BACKLOG rows for 2.75: TENANTS-RESIDENT-LANG-AR-RU-2750, TENANTS-LOBBY-QR-2750) | `69bbf9aaf` | `25b0ac3e1` | `18d6f8662` |
| 5 | AUTH-REPLACE-GAPS-2740 | `4ec74c9ab` | `de4c37256` | `cf488ea49` (AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730) |
| 6 | TENANTS-IMPORT-TEMPLATE-2740 | `9ccd54d81` | `2935738de` | `d04f0ab37` (TENANTS-IMPORT-AREA-COLUMN-2730) |
| 7 | TENANTS-LAUNCH-KIT-2730 (documents only) | `dbe9237d1` | `a61e8f993` | `8449ef1a9` (2.72) |
| - | phase 2, part A: `main` as published (2.73.0, tag `v2.73.0` on `2b63ede0a`) | `3d189c7b5` | `7567da20f` | - |
| 8 | TENANTS-UNIT-KIND-PARKING-2740 (phase 2, after its green entry check on the runner) | `0d43653a2` | `3c3457d3d` | `6ceda1edb` (`release/2730-all` with PAY-BY-SIZE, the import's area column and the same-file units) |
| - | REGISTRY-DELIVERED-AUDIT-2740 (one document; its registry changes are applied in the release commit, section 7) | `03bd18f4f` | `9cb8063b0` | `71e591bf5` (this train) |
| 9 | TENANTS-COMMITTEE-SCHEDULES-2740 (after its re-check; the lead's go 20.12) | `fe5418dc8` | `f58d9ec92` | `5f65b409c` (row 1's head) |
| 10 | TENANTS-COMMITTEE-STEPUP-2740, the second re-check (RS1, RS2; `63abba77e` red, `5388b20fe` fix) - over row 2 | `b905f8d6d` | `7a84c45aa` | `8adcc4ebe` (row 2's head) |
| 11 | TENANTS-COMMITTEE-MODE-2740 (the links LK1 to LK10; `5e4ea85df` red, `d1489647a` code, `db08eeb55` results) | `db08eeb55` | `e0f57cc13` | `faf3c9dc0` (an earlier STEPUP head); merge bases with the train `5f65b409c` (row 1) and `8449ef1a9` (2.72) |
| 12 | GATE-ANCHOR-FILES-2740 | `fc4b0f473` | `f1f413bd0` | `80716b1b7` (this train) |

Every head was checked against the lead's list on `origin` before its merge (all seven matched; fetched again before rows 5 to 7: no
change). Every base is in the train (the merge base of each branch with the train is the base above), so each merge brought only its
row's commits. Row 2 holds row 1 and was merged after it, as the lead ordered (before MODE).

**The registry commit (`69bbf9aaf`).** The lead asked for it during phase 1: `regrows.py` with `rows_1912h.json` (exit 0, 1092
tasks), `py -3.12 scripts/project_status.py --write` (exit 0: 1092 tasks, 1208 requirements), the 1082 task cards that differed only
in their line ends checked out again (the six files with a real change and the two new task cards kept). It was made on `18d6f8662`
with a temporary index (`read-tree`, `update-index`, `write-tree`, `commit-tree`) so it is a fast-forward of `18d6f8662`, pushed to
`pilot/TRAIN-2740-REGISTRY` (`18d6f8662..69bbf9aaf`, no force), and merged into the train after row 4 (no conflict: no merged row
changes `management/` or `PROJECT_BOARD.html`).

**2.73.0 as published (phase 2, part A, `7567da20f`).** Since the train's base `935d17395`, `main` holds the publish commit
`2b63ede0a` (the registry and documents after the green full gate tr2730r2: 31 rows to REVIEW, RELEASE-2730-TRAIN registered and DONE,
the CHANGELOG date, section 9 of `RELEASE-2730-TRAIN.md`) and its merge into `main`; no code, test or build file. The registry
conflicts were resolved by record, not by text (section 2). Pushed to `pilot/TRAIN-2740` (`4b42b89a3..7567da20f`, no force).

**Row 8, PARKING (`3c3457d3d`).** No textual conflict (git merged `wire-tenants.ts`, `importer.py`, `model.py`, `wire/tenants.py` and
the structure words). Its migration became 0257 (section 3). `scripts/gen_wire_types.py` on the merged tree (the branch's merge note:
regenerate, never edit by hand) rewrote nothing, and `--check` passes. IMPORT-TEMPLATE's help names no list of kinds, so nothing was
added there (the branch's note asked to look). Its change note records the train's number and the merge
(`docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md`, the migration row and section 6).

**Row 9, SCHEDULES (`f58d9ec92`, then `b5fd0eb95`).** The branch's own entry check failed only on its provisional migration sequence
(0258 with no 0256 / 0257 on its base); the train's entry check after the merge is the proof (section 5). Its migration keeps 0258
(section 3). Three text conflicts (section 2). `scripts/api_inventory.py` on the merged tree: 2164 routes (the train's 2154 + the ten
schedule routes); `gen_wire_types.py --check` clean with nothing rewritten. The re-check's two notes were then done in their own commit
`b5fd0eb95`: **RS3** - STEPUP's route-list test lists SCHEDULES' seven write routes, six in "asks" (expose, change and withdraw an item
go through `_exposer`, approve, decline and undo through `_approver`, both calling `step_up.guard`; the scanner finds the guard in each)
and the dry run `POST /tenants/committee/items/preview` in "does not ask" (it writes nothing; the exposing asks); the filter is
unchanged. Without the lines the test fails naming exactly the seven routes; with them it passes. STEPUP's new head (`b905f8d6d`) adds to that test the rule that a route put in "asks" needs its own behaviour
test; exposing, approving and declining have theirs in SCHEDULES' file, so the train adds one for the other three (its own commit, after
the documents' first commit: changing and withdrawing an item and a manager's undo answer 403 `step_up_required` with step-up on, and
nothing moves - PC, 1 passed). **R2** - a comment next to the two
tables in `backup_lists.PROJECT` (their order is load-bearing: the restore inserts in list order and the requests' insert trigger skips a
request whose item is absent) and a new test that restores a real archive onto a freshly migrated database (the item and its applied
request come back); with the two tables swapped the test fails, as shipped it passes. **R1** (an unknown outcome on a schedule that
was off and is now on) is the follow-up row TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 (section 4). **R3** (a database that ran an earlier
build of the branch keeps the old tables) is repeated in the migration's header; before the lab test such tables are dropped.

**Rows 10 to 12 (20.12, the lead's order: STEPUP, MODE, ANCHOR-FILES).** STEPUP's new head had its entry check (ok, 00:46);
MODE's code head `d1489647a` had its entry check (ok, 00:43) and the lead reported its server results green (red 13 of 28, all 16 of
the reviewer's mutations and R1 to R5 caught, green 49 tests in the row's file, 26 unit specs); `db08eeb55` on it is documents only.
GATE-ANCHOR-FILES had no entry check on the watcher (not in its state or its queue); as the lead allowed for MODE, the train's entry
check after the merge covers it, and its own test and `tests/test_gate_always_run.py` passed on the merged tree (PC, 30 passed - the new
test file needs no always-run entry). STEPUP: one conflict (section 2). MODE: five conflicts (section 2); its 0254 committee file is
the train's 0256 (git followed the rename) and it adds no migration; `api_inventory.py` after it: 2164 routes, no change (MODE's
routes are the gate's, outside `/api/v1`); `gen_wire_types.py --check` clean; section 15 of `docs/security/TENANTS_RESIDENT_GATE.md`
is whole (identical to the branch's, checked by `diff`). The lead's note for MODE was done in `a8626080e`: `committee.app_links` in
CR-TENANTS-1B section 4.4 and in the SCREEN change note (a later key, not that row's); that note also said a stored
`phase1b.committee_schedules` True is read as `immediate`, while the code (`settings_doc.LEGACY`) and the CR say `approval` since
security review F5 F2 - the line was corrected. ANCHOR-FILES changes engine files: the engine install before the gate (section 7).
MODE's pictures `18-links-setting-*` were taken again at `2fec5f442` (section 5) and replaced in this document's commit.

**The release commits.** `36f327ac7`: 2.74.0 in `config.yaml`, the `Dockerfile` label and `__version__`, the bilingual CHANGELOG
section (dated 2026-12-20, the planned publish day; question 5), the API inventory (header only: 2.74.0, 2164 routes).
`c2b56de36`: the registry (section 7, item 2). `2fec5f442`: one more BACKLOG row the lead sent.

## 2. Conflicts and their resolution

All conflicts were text conflicts (a generated header, adjacent additions, two constants). No logic conflict was found; nothing was
invented. Each resolution is also written in its merge commit's message.

| Merge | File | Conflict | Resolution |
|---|---|---|---|
| TENANTS-COMMITTEE-SCREEN-2740 (`52567aab1`) | `contracts/API_INVENTORY.md` | the generated header line (the branch said 2.70.0 / 2151 routes) | the train's line kept; the seven committee route lines merged by themselves; the file is regenerated after the merges (`4b42b89a3`, section 4) |
| TENANTS-COMMITTEE-SCREEN-2740 (`52567aab1`) | `services/tenants/backup_lists.py` `after_restore` | the train's counts (the answer's counts with `removed`, read from `privacy.after_restore`) and its audit details (`held`, `withdrawn`, `watched`) against the branch's committee step after the re-erasure (`committee.after_restore`: every live membership suspended, or ended when its card is gone or elsewhere) and its two audit counts | both kept: the train's counts, then `committee.after_restore` (still after the re-erasure, whose card hook ends an erased or departed card's membership first), then one audit row with the train's details and `committee_suspended` / `committee_ended`; the answer's counts unchanged (its wire model); the docstring names the new counts |
| TENANTS-IMPORT-TEMPLATE-2740 (`2935738de`) | `contracts/API_INVENTORY.md` | the generated header line (the branch said 2.71.0 / 2146 routes) | the train's line kept; the template's route line merged by itself; regenerated in `4b42b89a3` |
| `main` at `3d189c7b5` (`7567da20f`) | `management/requirements.json`, `test_catalog.json` (and `tasks.json`, merged by git); the generated `PROJECT_BOARD.html`, `management/STATUS.md`, `TRACEABILITY.md` | the 2.73 publish's records (31 rows to REVIEW, RELEASE-2730-TRAIN added) beside the train's ten new records (the lead's 2.74 / 2.75 rows of `18d6f8662` and `69bbf9aaf`) | rebuilt by record id against the merge base `935d17395` (the lead's rule): main's records as main has them, then the train's ten new ones. The train changed no record main has, and no record changed on both sides; against `main` the three files only add lines (+380, +160, +250), and `tasks.json` equals git's own merge. The three views regenerated: `py -3.12 scripts/project_status.py --write`, exit 0 (1093 tasks, 1209 requirements); the task cards that differed only in their line ends checked out again |
| TENANTS-COMMITTEE-SCHEDULES-2740 (`f58d9ec92`) | `services/tenants/backup_lists.py` | the train's 0256 comment against the branch's 0254 one with the two new tables after it; in `after_restore` the train's audit comment (held / withdrawn / watched, committee counts) against the branch's `committee_items.after_restore` step | the train's comment with the branch's two tables (`tenant_committee_items`, `tenant_committee_changes`, in that order); the branch's step after `committee.after_restore`, then the train's audit row unchanged |
| TENANTS-COMMITTEE-SCHEDULES-2740 (`f58d9ec92`) | `tests/test_tenants_gate_attacks_2690.py` | the gate's per-file import allowances: the train's `request_line` for `gate_app.py` (GATE-EDGE-VISIBILITY-2730) against the branch's `committee_items` for its new `gate_committee_items.py` | both kept, each for its own file |
| TENANTS-COMMITTEE-SCHEDULES-2740 (`f58d9ec92`) | `contracts/API_INVENTORY.md` | the generated header line (the branch said 2.70.0 / 2161 routes) | regenerated on the merged tree: 2.73.0 / 2164 routes |
| TENANTS-COMMITTEE-STEPUP-2740 second re-check (`7a84c45aa`) | `tests/test_tenants_committee_stepup_2740.py` `ASKS` | the branch's new reason for the phone approval ("one approved already asks nothing") against the train's seven SCHEDULES lines after the old reason | both: the branch's line, then the train's lines; the train's comment now names the SCHEDULES behaviour tests the branch's new rule asks for (a route in ASKS needs one) |
| TENANTS-COMMITTEE-MODE-2740 (`e0f57cc13`) | `services/tenants/backup_lists.py` (three hunks) | the branch carries only row SCREEN's older lines (no `removed` count, no SCHEDULES step, the audit counts written one by one) | the train's side in all three: 2.73's `removed`, SCHEDULES' `committee_items.after_restore`, the audit's held / withdrawn / watched counts; MODE adds nothing of its own to the file |
| TENANTS-COMMITTEE-MODE-2740 (`e0f57cc13`) | `tests/test_tenants_core_2690.py` | the gate modules list: SCHEDULES' `gate_committee_items` against MODE's `gate_committee` | both, in the registry's order (`gate_committee`, `gate_committee_items`) - git's recorded resolution, checked against `registry.GATE_ROUTER_MODULES` |
| TENANTS-COMMITTEE-MODE-2740 (`e0f57cc13`) | `tests/test_tenants_gate_attacks_2690.py` | the per-file import allowances: SCHEDULES names its modules in full (`per_file`), MODE by short name in a new `per_file_tenants` with its own never-in-the-common-list check | both kept; the tenants import check accepts either form (one condition, commented) |
| TENANTS-COMMITTEE-MODE-2740 (`e0f57cc13`) | `docs/security/TENANTS_RESIDENT_GATE.md` | 2.73's item 12 at the end of section 14 against MODE's new section 15 | item 12, then section 15 unchanged |
| TENANTS-COMMITTEE-MODE-2740 (`e0f57cc13`) | `contracts/API_INVENTORY.md` | the generated header line | regenerated on the merged tree: 2164 routes, no change |
| AUTH-REPLACE-GAPS-2740 (`de4c37256`) | `services/local_identity.py` | the pending cookie's two names: row 4 reads them from `smplwise/cookie_names.py` (`ARX_PENDING`, `ARX_PENDING_PLAIN`, the same values), this row keeps the literals and adds `PENDING_PATH = "/api/v1/auth/"` | both kept: the names from `cookie_names`, then `PENDING_PATH` with its comment. The row's new `pending_id_of` / `pending_cookie` and its router calls use these constants, so row 4's list of cookie names (`cookie_names.ALL`, which its test checks against every place that sets a cookie) needs no new name |

Merged without a conflict but checked by reading:

* **Row 1 against 2.72 and 2.73** (the branch is cut from 2.71): `services/tenants/settings_doc.py` (the eight `committee.*` keys and
  the `LEGACY` read of `phase1b.committee_schedules` beside 2.73's `page.privacy_notice_url` and gate keys), `model.py` (19
  permissions on the merged tree, as the row's test expects), `registry.py` (the gate router modules and the device-end hook),
  `gate_devices.py`, `gate_privacy_data.py` (the committee copy part beside 2.73's new export columns), `activity.py`, `retention.py`,
  `wire/tenants.py` and `frontend/src/api/generated/wire-tenants.ts` (`gen_wire_types.py --check` exit 0 after the merges).
  **The card hook against 2.73's paths:** a resident who left (DEPARTED, `privacy.remove_card_anyway`) and a removal replayed after a
  restore go through `registry.card_event(..., "removed", ...)`, and a number change (PHONE-SWAP, NUMBER-CHANGE-HISTORY) through
  `store.update_card`'s `phone_changed`, so the committee's hook ends or suspends the membership there too; the only paths that end a
  phone outside `gate_devices.end` (the gate key replacement, the restore) are the two the row's note names (the trigger still revokes
  the approval). No 2.73 path writes `tenant_devices.state` elsewhere.
* **Row 4 against 2.73's gate:** `services/tenants/gate_app.py` - the Origin check over `COOKIE_IN | COOKIE_OUT` (ORIGIN-HTTPS-ONLY),
  the request line and counters (EDGE-VISIBILITY, HEALTH-PUBLIC-LINES) and the `public_http` import with `foreign_origin` stay; the
  single `set_cookie` field became the `set_cookies` list on every path (pairing, session, sign-out); no caller of the old field is
  left. `services/tickets/public_http.py`, `services/ha_user_auth.py`, the two operator guides and `smplwise_vms/DOCS.md` merged by
  themselves.
* **Row 6:** `services/tenants/importer.py` - `FIELDS` is now `tuple(COLUMN_NAMES)`; on the merged tree it is the same 14 fields in
  the same order as before (`building` ... `extra_units`, `area`).
* Rows 3 and 7 add files only (77 and 6 new files; row 7 adds one line to `docs/privacy/README.md`). Row 7's documents hold no IP
  address (searched).

## 3. Migration numbering

Only row 1 adds a migration (rows 2 to 7: none - their change notes and diffs). 2.73 ends at 0255.

| Number | File | Row |
|---|---|---|
| 0254 | `0254_tenants_pay_by_size.sql` | TENANTS-PAY-BY-SIZE-2730 (2.73) - unchanged |
| 0255 | `0255_tenants_number_watch.sql` | TENANTS-PRIVACY-PHONE-SWAP-2730 (2.73) - unchanged |
| **0256** | `0256_tenants_committee.sql` (two tables, four indexes, two triggers; every statement `IF NOT EXISTS`) | TENANTS-COMMITTEE-SCREEN-2740 - renamed from its branch's 0254 |
| **0257** | `0257_tenants_unit_kind_parking.sql` (`tenant_units` rebuilt with the wider kind check; every row and column kept) | TENANTS-UNIT-KIND-PARKING-2740 - renamed from its branch's 0259 (phase 2) |
| **0258** | `0258_tenants_committee_items.sql` (two tables, six triggers; every statement `IF NOT EXISTS`) | TENANTS-COMMITTEE-SCHEDULES-2740 - keeps its branch's number (the lead) |
| - | - | MODE adds no migration (its branch: none) |

`1d9f2ff4f` (the renumbering): `git mv` of the file; its `NUMBER` header; the comments that named the number
(`services/tenants/committee.py` twice, `retention.py`, `backup_lists.py` twice); `docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md` (the
migration row, the server section, the merge note, the registry line) and `docs/changes/CR-TENANTS-1B-2740.md` section 6 (one line under
the table of provisional numbers; the table itself is left as the design wrote it). Searched before: every mention of 0254 and of the
file name in code, tests, scripts and documents. No code reads the number (the runner applies the files in order); no test names the
committee file; `release_check` and the security documents name no committee migration (`docs/security/` has no mention of it). After
the change: 256 files, `0001` to `0256`, no two on one number.

**Guarded (`be68a4e96`).** A database that ran a pilot build of row 1 records 254 for the committee tables. On the train its 0254 (the
amount by size) is skipped and RELEASE-2730-TRAIN's 0254 guard adds those six columns; 0256 runs again over tables that are there; so
that history starts even without a new guard. As RELEASE-2730-TRAIN section 3 advised, `"0256"` joined `db.GUARDED_MIGRATIONS` for the
other case: a database that recorded 256 for another file (a later row's pilot numbered the same way) gets the committee tables, their
indexes and triggers from the start-up guard. `tests/test_migration_numbers_2740.py` (new, five tests): the real numbers 0254 / 0255 /
0256, no two files on one number and 0256 guarded; the committee pilot as 0254 starts through `create_app` with every row's columns,
tables, indexes and triggers (idempotent); the same history step by step (the runner adds 255, 256 and later; the guard exactly the
six amount-by-size columns); a database that recorded 256 for another file gets the committee tables from the guard; the normal
history. **Red first** (PC, the single file, direct, at `1d9f2ff4f` with the test file): **2 failed, 3 passed** - the list test (0256
not guarded) and the recorded-256 test (the guard created nothing); **green** after the guard: **5 passed** (146 s).

**0257 (PARKING, `3c3457d3d`).** `git mv` from 0259; its `NUMBER` header; `MIGRATION` (and its comment) at the top of
`tests/test_tenants_unit_kind_parking_2740.py` and the comment of `services/tenants/model.py`; nothing else reads the number. **Not
guarded**, as the row's decision 3 asks (the guard repairs `CREATE TABLE` and `ADD COLUMN`; a rebuild is neither, and running it twice
rebuilds the same table). Checked on the merged schema: neither the committee tables (0256) nor SCHEDULES' item tables (0258, on its
branch) point at `tenant_units`, so the rebuild's `DROP` runs no delete action on them, and no trigger names `tenant_units`. On the
committee pilot's history the runner now also runs 0257, whose rebuild writes `tenant_units` with `area_centi` (NULL where the table had
none), so the guard adds the other five columns of 0254: `tests/test_migration_numbers_2740.py` says exactly that (the branch made the
same change to `test_migration_numbers_2730.py`, merged as it is). After the merge: 257 files, `0001` to `0257`, no two on one number.

**Backward compatibility** (`scripts/migration_downgrade_check.py --from v2.72.0`, the rule `release_check` applies from the previous
release tag): **PASS** - 0254 and 0255 compatible; 0256 "not compatible" (its two triggers sit on `tenant_devices` and `tenant_cards`,
tables older code writes) and it carries the rollback note the rule requires ("older code never reads these tables; committee mode does
not exist there, so nothing they hold grants anything"). After a rollback the triggers only write the committee tables, which older
code never reads. **From `v2.73.0`** (after part A of phase 2; the tag fetched into this checkout): `--from v2.73.0` PASS, one
migration added (0256, the note). `release_check` takes the newest tag below the version in `config.yaml`: with 2.73.0 there (until
the version commit) it compares from `v2.72.0`; its own function with 2.74.0 picks `v2.73.0` and answers ok ("v2.73.0 -> this tree:
1 migration(s) added, 0 backward-compatible, 1 not (0256_tenants_committee.sql [note])"). So it finds `v2.73.0` once the version
commit says 2.74.0 (section 7). After row 8, `--from v2.73.0`: **PASS**, two added - 0256 and 0257 both "not compatible", both with
their note (0257's: a unit of kind `parking` breaks the older version's structure answers; before a rollback give every parking unit
another kind, and look at the demands by kind that name an amount for parking).

**0258 (SCHEDULES, `f58d9ec92`).** The number stays; only its `NUMBER` header changed (final, not provisional; it repeats re-check
R3: a lab or developer database that ran an earlier build of the branch keeps its old tables under `IF NOT EXISTS`, so they are
dropped before this build runs). Not guarded: the number did not move, so a database that ran the branch recorded 258 for this same
file (the R3 case above, which a guard of missing tables would not repair either). It points at no `tenant_units` row (checked at PARKING). After the merge: 258 files, `0001` to `0258`,
no two on one number. `--from v2.73.0`: **PASS**, three added - 0256 and 0257 "not compatible" with their notes, 0258 compatible
(note: older code never reads these tables; nothing they hold changes a schedule by itself).

## 4. Train commits

| Commit | What |
|---|---|
| `52567aab1`, `513266949`, `76e4e401a`, `19785c99f`, `de4c37256`, `2935738de`, `a61e8f993` | merge: rows 1 to 7 (section 1) |
| `69bbf9aaf`, `25b0ac3e1` | chore(registry): the lead's two BACKLOG rows, and its merge into the train (section 1) |
| `1d9f2ff4f` | fix(merge): the committee migration is 0256 (section 3) |
| `be68a4e96` | fix(merge): 0256 guarded, with `tests/test_migration_numbers_2740.py` (section 3) |
| `7567da20f` | merge: `main` at `3d189c7b5` (2.73.0 published; phase 2, part A) - **pushed** |
| `f3f9e5859` | fix(merge): the committee tab's static i18n gates - the English ratchet and the count forms (section 5) |
| `3c3457d3d` | merge: TENANTS-UNIT-KIND-PARKING-2740, migration 0259 -> 0257 (sections 1, 3) |
| `4b42b89a3` | fix(merge): the API inventory after rows 1 to 7 - 2154 routes (the train's 2146 + the seven committee routes + `GET /api/v1/tenants/import/template`); only the header line changed. The version stays 2.73.0 until the release commit (phase 2) - **pushed** |
| `65c4d9df1` | docs(changes): the PARKING change note (the migration row, the train merge note) and CR-TENANTS-1B section 6 (0256 / 0257 / 0258) |
| `80716b1b7` | chore(registry): TENANTS-EN-LAYOUT-PHONE-2750 (the lead's BACKLOG row) |
| `f3257392a` | chore(registry): GATE-ANCHOR-FILES-2740 (the lead's BACKLOG row) |
| `0e3cb58f9` | fix(merge): two exports the merged committee files did not need (`settingOn`, `CommitteePanel`) - the unused-exports gate (section 5) |
| `ef00e4b94` | fix(merge): the import template goes through the module's cell guard (`export_cells.cell` / `row`), with a new test (section 5). Its message says "same bytes for every name the old check allowed"; that is exact except for a building name that starts with a full-width sign or a format character (`＝`, `‏=`, `​+`, `＠`): the old check let those through and the template now leaves the building cell empty, as the module's other exports do |
| `71e591bf5` | fix(merge): two lists the merged rows did not name each other in - the cookie emitters' known places (`routers/remote.py`) and `tests/gate_always_run.json` (two package walks) (section 5) |
| `9cb8063b0` | merge: REGISTRY-DELIVERED-AUDIT-2740 (one document) |
| `f58d9ec92` | merge: TENANTS-COMMITTEE-SCHEDULES-2740, 0258 kept (sections 1 to 3) |
| `b5fd0eb95` | fix(merge): the SCHEDULES re-check's RS3 (STEPUP's route lists) and R2 (the restore order: comment and empty-database test) (section 1) |
| `99ede24cd` | chore(registry): TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 (re-check R1) and GATE-WINDOWS-V6-48-2750 (GATE-JOIN-LINK-SHARE question 3a), both TENANTS / P3 / backend / BACKLOG; 1097 tasks, 1213 requirements |
| `15d1e2039` | docs(changes): this document, its first commit |
| `b996edb19` | fix(merge): the behaviour test of SCHEDULES' three "asks" routes that had none (section 1) |
| `7a84c45aa` | merge: TENANTS-COMMITTEE-STEPUP-2740 second re-check `b905f8d6d` (row 10) |
| `e0f57cc13` | merge: TENANTS-COMMITTEE-MODE-2740 `db08eeb55` (row 11) |
| `a8626080e` | docs(merge): `committee.app_links` in CR-TENANTS-1B and the SCREEN change note; that note's `phase1b.committee_schedules` line corrected |
| `f1f413bd0` | merge: GATE-ANCHOR-FILES-2740 `fc4b0f473` (row 12) |
| `36f327ac7` | release: 2.74.0 - the version, the bilingual CHANGELOG section, the API inventory (2164 routes) |
| `c2b56de36` | chore(registry): the audit's changes, the train's 13 rows to REVIEW, two BACKLOG rows (section 7) |
| `2fec5f442` | chore(registry): TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 (BACKLOG) |
| `3b86a19da` | fix(merge): the UI built at `2fec5f442` for 2.74.0 - stamp 2465 inputs, sha256 `385277cae944...`; trees www `d8e83881`, www-public `e34d5e08` (unchanged since 2.73), www-resident `d8c69192`. The last commit that touches code or a build input |
| this commit | docs(changes): this document after the build; MODE's three `18-links-setting-*` pictures taken again (its change note says so) |

## 5. Checks (real runs)

Every number is from a real run. "PC" means this PC, either direct (a quick command) or one test file. "Server" means the test
server, in the train's own worktree `~/work/train2740-<sha>` through `~/work/slotb.sh`, with no gate and no Home Assistant or go2rtc
contact. The worktree, its scripts and outputs and the temporary folders were removed afterwards; nothing of the train is left there.

| Check | Where, at | Result |
|---|---|---|
| `tests/test_migration_numbers_2740.py` - red, then green (section 3) | PC, `1d9f2ff4f` / `be68a4e96` | 2 failed, 3 passed; then 5 passed (146 s) |
| `scripts/gen_wire_types.py --check` | PC direct, after rows 1 to 7, after PARKING, after SCHEDULES | exit 0 each time (nothing rewritten) |
| `scripts/api_inventory.py` | PC, after rows 1 to 7 / after SCHEDULES | 2154 / 2164 routes (the header line and the new routes only) |
| `scripts/migration_downgrade_check.py --from v2.73.0` | PC direct, after PARKING / after SCHEDULES | PASS (section 3) |
| `scripts/count_forms_check.mjs`, `scripts/i18n_missing_keys.mjs` (the committee tab's findings, `f3f9e5859`) | PC direct, after the fix | 52639 texts, 0 findings; hard-coded literals 0, kept 953, the `msg/tenants-committee` gap empty |
| ruff (the repository's rules) on `smplwise/` and every changed test | PC direct, after each fix | clean |
| **UI job 1** | server, `f3257392a` | tsc (app, tests, scripts) 0; eslint 0; **unused exports FAIL: 2** (`settingOn`, `CommitteePanel` - exported, used only in their files; fixed in `0e3cb58f9`); i18n split dry run 0; unit specs 65 passed; design ratchet ok; spec waits 0 |
| **UI job 2** | server, `0e3cb58f9` | all of job 1 green; unit specs 65 passed (the English ratchet, count forms, count nouns, PARKING, committee, core, import template, structure, language packs) |
| **Backend job 1** (54 files, the merged rows' tests and their neighbours, 3 shards) | server, `0e3cb58f9` | **1418 passed, 1 skipped, 4 failed** - (a) `test_tenants_core_2690` cell guard: the import template wrote its rows past the module's cell guard - fixed in `ef00e4b94` (with a new test; red on a full-width `＝` name first); (b) `test_cookie_host_prefix_public_2740`: `routers/remote.py` sets the pending second-step cookie (AUTH-REPLACE-GAPS) and was not in the known places - listed in `71e591bf5`; (c) `test_migration_downgrade_check` "skips without git": only because the run's temporary folder was inside the git worktree - passes with it outside (PC, below); (d) `test_release_check`: the UI-bundle stamp only (until `build:addon`) |
| The import template file + the core guard test | PC, `ef00e4b94` | 31 passed |
| The cookie test + `test_migration_downgrade_check.py` | PC, `71e591bf5` (temporary folder outside git) | 30 passed |
| **Backend job 2**: the gate tools' tests (`tests/test_gate*.py`, `gate_always_run.json` included) and the fixed files | server, `71e591bf5` | first run: errors only (the temporary folder's parent was not created); re-run: **gate tools 385 passed**; **fixed files 135 passed, 1 failed** - `test_release_check`, the UI-bundle stamp only |
| `scripts/release_check.py` | PC, `ef00e4b94` | the only failing check is "shipped UI bundle built from these sources (www/build-stamp.json)" - expected until `build:addon`; version 2.73.0 until the release commit |
| STEPUP's route-list test with SCHEDULES (RS3) | PC, one test, at `b5fd0eb95` and without its new lines | without: fails naming exactly the seven routes; with: 1 passed |
| The restore onto an empty database (R2) | PC, one test | 1 passed; with the two tables swapped in the list: fails (the request is skipped) - the list restored after |
| Changing, withdrawing and undoing ask for step-up (the behaviour test of the three "asks" routes) | PC, one test | 1 passed |
| **The train's entry check** (the watcher on the server) | `0e3cb58f9`, `ef00e4b94` | ok, ok |
| **The train's entry check** after SCHEDULES and the last merges (a migration changed: the full backend tier) | the watcher | not yet run when this was written (the watcher was busy with other branches); the lead's full gate is the proof |
| STEPUP `b905f8d6d`, MODE `d1489647a` entry checks | the watcher | ok (00:46), ok (00:43) |
| `api_inventory.py`, `gen_wire_types.py --check` after MODE | PC, `e0f57cc13` | 2164 routes, no change; clean |
| GATE-ANCHOR-FILES' test + `tests/test_gate_always_run.py` | PC, the merged tree before `f1f413bd0` | 30 passed |
| ruff on `smplwise/` and the changed tests; `count_forms_check.mjs`; `i18n_missing_keys.mjs` | PC direct, `f1f413bd0` | clean; 52647 texts, 0 findings; hard-coded literals 0, kept 953 |
| **UI job 3** | server, `2fec5f442` | tsc app / tests / scripts 0 / 0 / 0; eslint (the train's changed `src` files) 0; unused exports OK (no export outside the baseline); i18n split dry 0; **unit specs 107 passed** (the committee, core, import template, structure, parking, the English ratchet, count forms and nouns, language packs, the residents' page and its committee mode); design ratchet: no count above the baseline; spec waits 0 findings in 8 files |
| Evidence `evidence-tenants-committee-2740`, three sizes, on `npm run build` | server, `2fec5f442` | **18 passed**; MODE's `18-links-setting-*` replaced from `committee-desktop`, `committee-tablet`, `powers-mobile` (checked by eye: the LK9 sub-line); SCREEN's own pictures the run rewrote restored |
| **The build** (`build:addon`, `bundle-budget --enforce`, `release_check`) | PC through the limiter, `2fec5f442` | exit 0; OK (447 .js files, 0 debug maps); "ready for the owner's approval" - the only FAIL the v2.74.0 tag, the nightly / full-gate check NOT_CHECKED on a PC. Committed `3b86a19da` |

## 6. NOT_RUN

* The full gate (the lead runs it on the server after the build).
* The whole backend suite on this PC (never on the PC); the train's entry check after SCHEDULES runs the full backend tier.
* The committee settings page (twelve `committee.*` keys) in a browser: no pixel or evidence run in any row or in the train (question 3).
* Any Playwright evidence run of the merged screens in the train: none was needed by a conflict (the rows' own runs are in their change
  notes); the gate's browser suite covers them.
* The residents' page evidence (`playwright.resident.config.ts`) after MODE's last fixes: not run in the train (MODE's note lists it);
  the gate's browser suite covers the page.
* Nothing on an installation, the lab, Home Assistant, go2rtc or WisKey.

## 7. Phase 2 and the release (the next steps)

1. On the lead's message: merge TENANTS-COMMITTEE-MODE-2740 (after STEPUP, as planned), TENANTS-COMMITTEE-SCHEDULES-2740,
   TENANTS-UNIT-KIND-PARKING-2740 and the 2.73 publish commit from `main`, each head checked against the lead's; a new migration takes
   the next free number after 0256 in merge order, with its `NUMBER` header, `db.GUARDED_MIGRATIONS` when its pilot recorded another
   number, and `tests/test_migration_numbers_2740.py` extended.
   **The lead's note for SCHEDULES (finding RS3 of the re-check):** STEPUP's route ratchet (`tests/test_tenants_committee_stepup_2740.py`,
   review S3: every committee write route is in one of its two lists) fails by design when SCHEDULES joins - it adds seven write routes
   under `/tenants/committee/items` and `/changes`. The fix at that merge: list each new route in one of the two lists - "asks the
   step-up" (exposing and approving, which call the gate) or "does not ask, because ..." (the rest, each with its reason). The test's
   filter of committee write routes is **not** narrowed. **Done** at `b5fd0eb95` (section 1). New heads of STEPUP (findings RS1, RS2:
   `b905f8d6d`) and of MODE (the links, LK1 to LK10: `d1489647a`) merge when the lead says.
2. The version commit (2.74.0 in `config.yaml`, `Dockerfile`, `smplwise/__init__.py`), the bilingual CHANGELOG section, the API
   inventory again.
   **The registry** (done in `c2b56de36`, its own commit after the version commit, as the lead asked; the lead, 20.12; `docs/changes/REGISTRY-DELIVERED-AUDIT-2740.md`, merged as documents
   at `9cb8063b0`, applied only then so the registry does not conflict twice): the six rows already on `main` - GATE-JOIN-LINK-SHARE,
   GATE-LINK-READ-COUNT, ADDON-OPTION-TEXT, TENANTS-PRIVACY-FORMER-TENANT, HEADER-ORDER-WARMUP-2631, PIXEL-NOTICE-DARK-2631 - to
   REVIEW with the audit's evidence; RELEASE-2620-ALL, RELEASE-2630-ALL, RELEASE-2631-ALL, RELEASE-2632-ALL to DONE (their tags exist;
   the lead's decision over the audit's REVIEW); the nine rows the audit found delivered by this train to REVIEW with the train's other
   rows; T070 closed (T068 and T071 stay); CR-BRIDGE-STRUCT-2440 closed (its premise does not hold); GATE-JOIN-LINK-SHARE's acceptance
   says /48 instead of /56. Then `project_status.py --write`.
   **The gate engine:** GATE-ANCHOR-FILES-2740 changes engine files (`scripts/gate/gate_entry.py`, `release_gate2.sh`); before the
   2.74 gate the engine is installed on the test server from the merged commit (`engine_sync.py install --src <checkout> --apply
   --suffix .bak_2012`, its change note section 6) - the lead does it as part of the gate's preparation.
3. **Done:** `npm run build:addon`, `bundle-budget`, `release_check`, the build committed with `git add -A smplwise_vms/www
   smplwise_vms/www-public smplwise_vms/www-resident` only (`3b86a19da`, section 5).
4. The full gate on the server (the lead).

## 8. Open questions (the recommendation first)

1. The cookie test's fixtures carry ruff F811 findings (a fixture name imported and redefined) on the row's branch: (a) leave them,
   they are not in the repository's enforced rules (recommended); (b) a cleanup row for 2.75.
2. 0256's rollback note does not name its two triggers: (a) leave it - after a rollback the triggers only write the committee tables,
   which older code never reads (section 3) (recommended); (b) extend the note.
3. The committee settings page has no browser run anywhere: (a) the lead runs its pixel and evidence check before the gate
   (recommended); (b) the gate's browser suite alone.
4. T070 and CR-BRIDGE-STRUCT-2440: the lead decided to close them, but the registry has no closed state for a row that was not
   delivered. **Answered (the lead, 20.12): (a)** - both stay BACKLOG with the decision in their evidence.
5. The CHANGELOG's date is 2026-12-20, the planned publish day: (a) the publish commit corrects it if the publish moves (recommended).

## 9. Gate run tr2740r2: the full gate's seven failures and their fixes

The lead's full gate of 2.74 on `c96831794` (its report `gate_pilot-TRAIN-2740_c96831794.gate2.md` on the test server, 195 min):
**FAIL** with 0 hard failures, **7 test failures**, 0 quarantined and 1 flaky. Fixed on 2026-12-20 in a separate worktree
(`C:\cloude\wt-fix-2740` on `pilot/TRAIN-2740` itself; `frontend\node_modules` a junction to the main checkout), pushed to
`pilot/TRAIN-2740` without force. The red runs used a second, detached worktree at `c96831794` (`C:\cloude\wt-fix-2740-red`, removed
afterwards) with only the new or changed tests copied in. The test server was only read (the gate's report and logs); nothing ran
there. The targeted re-run is the lead's: `~/gate2/release_gate2.sh pilot/TRAIN-2740 --after
~/smplwise-results/gate_pilot-TRAIN-2740_c96831794.json`.

| # | Failure (gate) | Cause | Fix |
|---|---|---|---|
| 1-3 | `unit-fix-fe2-2570.spec.ts:227` FE2-14 on desktop, tablet and phone: "a new generated family nobody imports" - `wire-tenants-committee-items` | 2.74 ships only the server side of the committee's schedule values (TENANTS-COMMITTEE-SCHEDULES-2740); the client and panel that import the family are TENANTS-COMMITTEE-SCHEDULES-UI-2750, in 2.75 | **test only:** the family joins `NOT_IMPORTED_BASELINE` for one version, with a note that 2.75 takes it off. Not chosen: keeping the generator from writing it - a change to `scripts/gen_wire_types.py` and its `--check` for one version that 2.75 would undo, while the router already declares the wire models |
| 4 | `evidence-tenants-unit-kind-parking-2740.spec.ts:236` on the phone, English: "the parking pill adds no row and no height" (`{main: 883, rows: 2}` against `{main: 843, rows: 1}`) | the check was a stand-in. The English floor editor on the phone **scrolls** at 2.74, with five kinds and with six: the red run here measured the shell **102 px** too tall (the figure TENANTS-EN-LAYOUT-PHONE-2750 measured on the PC and on the server). The row only proved that parking adds nothing, and on the server's fonts the sixth pill does add a pill row, so the stand-in failed there. The defect behind it is real: a control screen that scrolls, against the owner's rule | **product fix, the minimum of TENANTS-EN-LAYOUT-PHONE-2750 for this screen:** its English copy (`mode.edit` "Edit", `mode.import` "Import a file", the lead `sub`, the floor note `who`; Hebrew not touched, no new key, the placeholders as in Hebrew) and the English management guide's two "Import a file". The spec takes EN-LAYOUT's change (the helper removed, the phone runs the full `noScroll()`). The three files are byte for byte EN-LAYOUT's (`209e4a99e`, `7c7541250`), so the 2.75 train, which has EN-LAYOUT, merges them without a conflict. EN-LAYOUT's layout rules (the segmented key minimum on the structure screen and the payment form, the quick start's `.foot.ends`, the title block's basis) stay in 2.75: they fix other states and move Hebrew layouts. The shipped UI is rebuilt (`build:addon`) and the CHANGELOG has a bilingual "Fixed" line |
| 5 | `test_router_sql_ratchet_2620.py`: `routers/tenants_committee_items.py: execute 1 > baseline 0`, `sql 1 > baseline 0` | `GET /tenants/committee/changes` built and ran its statement in the router | the statement and its builder moved verbatim to `services/tenants/router_store.py` (`committee_changes_page`; the CR-ROUTER-SQL-2450 pattern: same text, same arguments, the connection the route hands it); the router calls it with `CHANGES_PAGE + 1` as before. No behaviour change |
| 6-7 | `test_error_envelope_family678_2520.py::test_the_ratchet_baseline_holds_and_records_these_families_at_zero` and `test_error_contract_inventory_2490.py::test_the_inventory_runs_on_the_real_code`: "tenants: 1 legacy 422 sites (baseline 0)", shape `field` | the same route refused an unknown `state` with `ApiError(422, "invalid", ..., details={"field": "state"})` | `field_error("מצב לא מוכר.", ["state"], code="invalid")`: the one field-error envelope of ADR-019, `details.fields == ["state"]`; the status, the code and the text unchanged. The legacy `details.field` is not kept: nothing reads it - the 2.74 UI does not call the route, the 2.75 schedule-values panel (SCHEDULES-UI) and RELAY-ACK do not list the changes, and no test of a 2.74 or 2.75 branch checks the key |

**A regression test for the route** (findings 5 to 7): `tests/test_tenants_committee_changes_list_2740.py` - an unknown state is the
field-error envelope naming `state` (red on the base), and the listing keeps newest first, the state filter and `before` paging
(green on the base and after the move).

**Flaky, for the record (not changed here):** `evidence-resident-committee-2740.spec.ts:332` on desktop failed once in the gate and
passed alone. At line 358 it waits for "הגעתם למכסת ההודעות" after the preview press of a second message; the compose view said
"כתבו כותרת." instead, so the press reached a compose view whose title was still empty - the title's `fill()` and the view's opening
raced under the gate's load. A candidate for a small 2.75 test row (wait for the title's value before the press); quarantine only if it
repeats.

### Train commits of this run

| Commit | What |
|---|---|
| `d5d27f68a` | fix(merge): FE2-14 lists `wire-tenants-committee-items` until 2.75 imports it (test only) |
| `bb1081ea5` | test(merge): red - `GET /tenants/committee/changes`, its listing and its unknown-state 422 (the new test file) |
| `727b9f3a8` | fix(merge): the listing's SQL moves to `services/tenants/router_store.py` |
| `a8439f649` | fix(merge): the unknown state is the ADR-019 field-error envelope |
| `59b8da1b6` | test(merge): red - the English floor editor on the phone keeps the full no-scroll rule (EN-LAYOUT's spec change) |
| `7c3beeec4` | fix(merge): the English structure screen fits the phone (EN-LAYOUT's copy and the guide) |
| `59fc6b929` | fix(merge): the UI rebuilt at `7c3beeec4` for the copy fix (`build:addon`; stamp 2465 inputs, sha256 `0ebdd086dfd0...`; www only, www-public and www-resident unchanged) |
| this commit | docs(changes): this section; the CHANGELOG's "Fixed" line |

### Checks (real runs, all on this PC through the heavy-job limiter unless marked direct)

| Check | Where, at | Result |
|---|---|---|
| **Red, backend:** the router SQL ratchet, the two error-contract tests and the new listing test (4 files, 27 tests) | PC, the base `c96831794` + the new test | **4 failed, 23 passed** - exactly the gate's three (`execute 1 > baseline 0`; `tenants: 1 legacy 422 sites`; `'field'` in the 422 shapes) and the new envelope test (`KeyError: 'fields'`); the listing test passed |
| **Red, UI:** `npm run build`, then `evidence-tenants-unit-kind-parking-2740.spec.ts` on the phone with EN-LAYOUT's spec change | PC, the base `c96831794` | build exit 0; **1 failed, 3 passed** - the English floor editor: "the shell does not scroll", **102 px** (`mainY`) |
| **Red, UI:** FE2-14 (`unit-fix-fe2-2570.spec.ts`, the base spec) | PC, the base | **1 failed, 10 passed** - "a new generated family nobody imports" (`wire-tenants-committee-items`), the gate's failure |
| ruff (the repository's rules, `F`) on the two changed modules and the new test | PC direct, `a8439f649` | clean |
| **Green, backend:** the four files above + `test_tenants_committee_schedules_2740.py`, `test_tenants_committee_stepup_2740.py`, `test_get_routes_read_conn.py`, `test_sql_boundary_report.py`, `test_whats_new_2640.py`, `test_release_notes_marker.py` (10 files; the last two read the CHANGELOG line of this commit) | PC, `7c3beeec4` + this commit's CHANGELOG line | **991 passed** (43 min 47 s on the loaded PC) |
| **The build:** `npm run build:addon`; `bundle-budget --dir ../smplwise_vms/www --enforce` | PC, `7c3beeec4` | exit 0; OK (gzip 699000, -18049; raw 2396000, -71815; 0 debug maps) - committed `59fc6b929` |
| `tsc --noEmit -p tsconfig.tests.json` (the app's `tsc` ran in the build); `eslint` on the changed source file | PC, `7c3beeec4` | exit 0; exit 0 |
| `scripts/count_forms_check.mjs`; `scripts/i18n_missing_keys.mjs` | PC, `7c3beeec4` | 52645 texts, 0 findings; hard-coded Hebrew 0, kept 953 (its one placeholder finding is the known `tickets/rfq-text` one) |
| **Green, UI:** `evidence-tenants-unit-kind-parking-2740.spec.ts`, desktop, tablet and phone, against the **shipped bundle** (`vite preview --outDir ../smplwise_vms/www`) | PC, `7c3beeec4`, 1 worker | **12 passed** (1.5 min) - the phone's English floor editor keeps the full no-scroll rule |
| **Green, UI unit:** FE2-14 (`unit-fix-fe2-2570`), `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-tenants-structure-2690`, `unit-tenants-unit-kind-parking-2740` | PC, `7c3beeec4` | **42 passed** |
| `scripts/release_check.py` | PC, after the build | both bundle checks ok (the shell cache `arx-shell-2.74.0`; the stamp = this checkout's inputs); "ready for the owner's approval" |

### NOT_RUN

* The targeted gate re-run on the server (the lead's; command above) - the proof for the release, on Linux and the gate's fonts.
* `evidence-tenants-structure-2690.spec.ts` (the screen's Hebrew evidence, nine tests): not run here to keep the PC's queue short - the
  change is English copy only and Hebrew is not touched; the targeted re-run covers it. Command:
  `SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-structure-2690.spec.ts --workers=1`.
* No pixel baseline was checked or changed on the PC (the copy changes only English screens; no pixel spec of this screen in English is
  known); if one changes, it is refreshed on the server.
* The whole backend suite and the whole UI suite (never on the PC).
* Nothing on an installation, the lab, Home Assistant, go2rtc or WisKey.

### For the 2.75 train

* FE2-14: take `wire-tenants-committee-items` off `NOT_IMPORTED_BASELINE` in the merge that brings SCHEDULES-UI (the test's second check
  fails until it does).
* The English copy, the guide and the parking spec are EN-LAYOUT's bytes: merging this head into the 2.75 train should leave those three
  files without a conflict; EN-LAYOUT's change note can say that its copy part shipped in 2.74.
* `routers/tenants_committee_items.py`: the 2.75 rows (RELAY-ACK, RESET, UI) change other parts of the file; the changed lines here (the
  `field_error` import, the `router_store` import, the listing) are apart from theirs. A later row that adds SQL to the router uses the
  store too.
* The unknown-state 422 now answers `details.fields`; nothing in 2.75 reads `details.field` there.
* The rebuilt `www` trees and `build-stamp.json` conflict with any 2.75 build commit as usual: the 2.75 train rebuilds after its merges.

## 10. The full gates, the fixes and the publish (2026-12-20)

- **tr2740r1** (the full gate, tier L, PW_SLOTS=10) started at 05:30 UTC on `c96831794` (the last line of section 4, "this commit"),
  with the gate engine installed from it (`.bak_2012` backups; section 7, item 2). Its last good reading was at 05:41 UTC in the
  playwright-pool stage. The test server then froze: the previous boot's journal stops at once at 05:52:43 UTC, and the server
  stayed off the network until the owner powered it on (up at 10:57 UTC). The kernel log shows no OOM, no hung task and no disk
  error, so the cause is not known (a hard freeze or a power cut). No result of tr2740r1 is used.
- **tr2740r2** (`release_gate2.sh pilot/TRAIN-2740 --full`, SHARDS=3 PW_SLOTS=8: two Playwright slots fewer, because the freeze's
  cause is unknown) on the same commit `c96831794`, after `~/gate_clean.sh` and with the engine matching `engine_sync`: from 11:02
  UTC, 195 min, **FAIL**: 0 hard, 7 failed, 1 flaky (`evidence-resident-committee-2740.spec.ts:332 [desktop]`). The seven: FE2-14 at
  the three sizes (the generated family `wire-tenants-committee-items` that nothing imports), `parking-2740:236` on the phone in
  English (one more line in the legend), `router_sql_ratchet` (`routers/tenants_committee_items.py` runs SQL directly in the route),
  and `error_envelope_family678` and `error_contract_inventory` (one 422 of the `details.field` kind in tenants). Report:
  `gate_pilot-TRAIN-2740_c96831794.gate2.md` on the runner.
- **The fixes:** section 9, the eight train commits `d5d27f68a` to `25b565e5c` on `pilot/TRAIN-2740` (no registry row of their own;
  red first, then green on the PC). FE2-14 lists `wire-tenants-committee-items` in `NOT_IMPORTED_BASELINE` until 2.75 imports it
  (test only); the committee changes listing's SQL moves to `services/tenants/router_store.py` and its unknown state answers the
  ADR-019 field-error envelope (`details.fields`), with the new test `tests/test_tenants_committee_changes_list_2740.py`; the
  English structure screen fits the phone (the copy and the full no-scroll spec of TENANTS-EN-LAYOUT-PHONE-2750), the UI rebuilt
  (`59fc6b929`) and a bilingual "Fixed" line in the CHANGELOG.
- **tr2740r3** (targeted; `release_gate2.sh pilot/TRAIN-2740 --after gate_pilot-TRAIN-2740_c96831794.json`, SHARDS=3 PW_SLOTS=6; the
  anchor check (TR-09) against the full run at `c96831794` ok: 8 commits, 3 product files changed) on `25b565e5c`: 18:55:28 to
  19:10:26 UTC (15 min), **PASS**: 0 hard, 0 failed, 0 flaky; the selection: backend 237 of 1,405 files, frontend 123 of 1,630
  specs, pixel 2 of the 78 mapped; backend 6,372 passed, preview 2,709, visual 72, dev 18, pixel 5, fixture 1; requirements, tsc,
  build, build_resident, release_check and addon_build each passed once, fe_static three times; ruff 0 findings; 0 quarantined.
  Report: `gate_pilot-TRAIN-2740_25b565e5c.gate2.md` on the runner.
- In tr2740r3 the files of the seven failures of tr2740r2 (`unit-fix-fe2-2570`, `evidence-tenants-unit-kind-parking-2740` and the
  three backend tests) were selected, and none failed. The flaky test of tr2740r2 (`evidence-resident-committee-2740.spec.ts:332`,
  desktop) was not selected; section 9 records its probable cause (the title's fill and the preview's opening race under load), a
  candidate for a small 2.75 test row.
- GATE-ANCHOR-FILES-2740 had no entry check of its own, and the train's entry check after SCHEDULES had not run when section 5 was
  written; as the lead allowed (section 1), tr2740r2 at `c96831794` and tr2740r3 at `25b565e5c` are their proof.
- Release commit, on `25b565e5c`: the registry, the CHANGELOG and this section. **The registry:** the 13 rows merged on the train
  (rows 1 to 12 of section 1, with the design note COOKIE-HOST-PREFIX-2740 in row 4 and the change request TENANTS-1B-CR-2740 in row
  1): 13 are REVIEW since the registry commit `c2b56de36` and keep it; all get commit `25b565e5c` and a release evidence line, and
  their 13 acceptance rows go to PASS at `25b565e5c`. `RELEASE-2740-TRAIN` goes to DONE, with its acceptance row PASS. **The
  CHANGELOG:** the date of 2.74.0 is already the real publish day, 2026-12-20 (question 5), so this commit does not change it.
  `release/2740-all` starts at the release commit (pushed without force); tag `v2.74.0`, `main` and the add-on branch follow by the
  publish script.
