# TENANTS-NUMBER-CHANGE-CLOCK-2750 - the hide rule after a number change orders the rows of the change's own second

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-NUMBER-CHANGE-CLOCK-2750`, from `origin/release/2730-all` (`935d17395`) |
| Row | **TENANTS-NUMBER-CHANGE-CLOCK-2750** (registered as BACKLOG in `18d6f8662` on `pilot/TRAIN-2740-REGISTRY`; P3, backend). The source is the residual risk that TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 recorded after its flaky test. |
| Status | **Ready for the train.** Red `1c9efb3a5` (9 of 10 new tests failed on the base code), green `3318d5a95` (622 of 623 tests of the row's file and its neighbours passed; the one failure is a migration contiguity test - the provisional number's gap - and it passes with the train's number). Both runs on the test server (section Tests). |
| Migration | **0271 - PROVISIONAL** (the lead's number; the train gives the final one). Four nullable INTEGER columns, no backfill. On this branch alone the migrations have a gap (0256-0270), so the contiguity checks fail here and pass on the integrated train (section Tests). |
| Next step | 1. The lead merges the branch into its train and gives the migration its final number (rename the file; decide whether it joins `db.GUARDED_MIGRATIONS`). 2. The train's gate runs the NOT_RUN items in section Tests. 3. Registry: the lines at the end (`management/*.json` was not edited here). 4. The owner's questions below (built as recommended). |

## The finding

The watch week after a number change (TENANTS-PRIVACY-PHONE-SWAP-2730) hides a card's earlier history from the phone of its new
number, and the copy that phone asks inside the week holds only what came since the change (TENANTS-NUMBER-CHANGE-HISTORY-2730). Both
compare the row's time with the change's time - `created_at < phone_changed_at` (`gate_number_watch.hidden_sql`, `hidden`) and
`>=` in the copy's limits - and both times are whole seconds (`db.now_iso`). A row the previous holder made in the very second the
management changed the number was therefore not "before" the change: the new phone listed it, and its limited copy held it.
TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 met it as a flaky test (`test_the_new_phone_does_not_see_the_previous_holders_privacy_requests`),
made the test deterministic and recorded the residual risk: a request - or an inquiry - of the previous holder in the change's second.

## What changed

### The choice: an order stamp beside the time, used only inside the change's second

* **Why not finer times in the existing columns.** Every `*_at` column is an ISO text compared as text all over the module and shown
  on the wire. A finer text (`...:00.123456Z`) sorts *before* the whole-second text of the same second (`.` < `Z`), so mixing old and
  new rows would misorder exactly the second this row is about, and every comparison with `now_iso()` elsewhere would need checking.
  Rewriting the old rows to the new format is the backfill the row rules out.
* **Why not a sequence table.** A global counter would order the rows across tables too, but it needs a table of its own and a write
  on every insert, for a tie that only matters inside one second.
* **Built: an order stamp.** A new INTEGER column beside the time of the change and of each holder row the rule compares: microseconds
  since the epoch, strictly increasing within the process (`gate_number_watch.order_stamp`: a clock stepped back never orders a later
  write before an earlier one). It is taken on the write connection, inside the write lock (`BEGIN IMMEDIATE`), so the stamps follow
  the order of the writes. The time columns, the wire and the screens are unchanged.
* **The comparison** (`gate_number_watch.before`, and the same rule in SQL in `hidden_sql`): a row is before the change when its second
  is earlier; in the change's own second, unless both stamps are known and the row's is the later one. A row or a change without a
  stamp counts as before the change there - it fails closed, like the rest of the rule (a row without a date was already hidden). In
  practice an unknown order in that second can only be between rows written before this migration (the upgrade restarts the add-on,
  so no new row shares a second with an old one): the new number's phone cannot have paired, asked or paid in the second of the change,
  so such a row belongs to the previous holder (or the management acting for them). Every other second is decided by the whole seconds
  exactly as before, so the older rows keep their meaning with no backfill.
* The stamp decides only a tie. A test or a tool that re-dates a row moves its time, not its stamp; the stamp can never move a row to
  another second.

### The rows that carry a stamp

| Table | Column | Written by |
|---|---|---|
| `tenant_cards` | `phone_changed_us` | `store.update_card` with `phone_changed_at` (a new number on an existing card); cleared with it (`privacy._forget_watch`); `privacy.fill_watch_from_log` (a change made before 0255) writes none |
| `tenant_privacy_requests` | `created_us` | `gate_privacy_data.ask_one` - the app's request and the management's record on the resident's behalf |
| `tenant_inquiries` | `created_us` | `gate_inquiry_store.insert_inquiry` (the app) |
| `tenant_payment_reports` | `reported_us` | `gate_payments_store.insert_report` (the resident's "I paid") |

These are the holder's own rows that the rule compares. The demo seed writes none (its rows are dated in the past).

### Where the rule reads them

* `gate_number_watch.hidden_since` answers `{card id: Cut(at, us)}` (the change's time and stamp); `hidden_sql(since, card col, time col,
  stamp col)` and `hidden(row, since)` take either a `Cut` or a bare time (a caller without the stamp - the rule then treats the
  change's second as unknown order for a stamped table).
* The resident's request list and the home screen's count of requests on their behalf (`gate_privacy_data.requests_of`, `/r/api/me`),
  the inquiry list, one inquiry by id (conversation, reply, photo - `gate_inquiries._mine`) and the limits of new inquiries
  (`gate_inquiry_store.check_new_inquiry`, which counts only what the phone sees).
* The limited copy (`gate_privacy_data.build_copy`): it reads the card's `phone_changed_us` beside the `limited_from` time it is given
  (a time that is not the card's last change gets no stamp - unknown order); the inquiries, payment reports and privacy requests
  sections read their row's stamp under a private key (`_order`) that the limit uses and that is removed before the allow-list check -
  a stamp is never in a copy (the allow-list check would refuse the copy if one stayed). The section limit functions now receive the
  `Cut` (`since.at` is the time they compared before).
* **Unchanged on purpose:** the messages to residents, the app-link sends and the card's own dates (`marketing_consent_at`,
  `link_sent_at`) carry no stamp and keep the whole-second rule (a message the management sends in the change's second is shown, as
  before); the activity rows and the consent answers keep "strictly after the change" (the rows the change itself writes are the
  previous holder's), which already counts their whole second as before.

## Migration 0271 (provisional)

`0271_tenants_number_clock.sql`: four `ALTER TABLE ... ADD COLUMN ... INTEGER` (nullable, no default, no UPDATE). Backward compatible
(`scripts/migration_downgrade_check.py`: a new nullable column on tables older code writes with named columns). Rollback: leave the
columns; the older version ignores them and compares whole seconds again. Backup: the columns travel with their rows (the restore
writes the archive's columns it knows); an archive from before 0271 restores them empty - unknown order, fails closed in the change's
second only. The copy's allow-list lists them as excluded (`EXCLUDED_COLUMNS`).

## Wire and routes

No route, no wire model, no frontend file, no setting. No activity action, no refusal code.

## Tests

New file `smplwise_vms/backend/tests/test_tenants_number_change_clock_2750.py` (10 tests). The rows of "the change's second" are made
by re-dating the row's time to the card's `phone_changed_at` (its stamp is left as written), so the tests do not depend on the clock:

1. the previous holder's copy request, declined, in the change's second - not in the new phone's list (no kind, date or reason)
   until another manager confirms the same person;
2. guard: the new phone's own request and one the management records on its behalf in that second are its own (listed, and counted
   on the home screen);
3. an inquiry of the previous holder in that second - not in the list, not reachable by id (404);
4. the unopened inquiries of that second do not count against the new phone's limit (no `inquiry_limit`);
5. the new phone's limited copy leaves out the previous holder's payment report and privacy request of that second, keeps its own;
6. a row without a stamp (written as before this row: no `created_us`) dated in the change's second counts as before the change
   (hidden); one dated a second later is after it (listed) - the whole seconds decide as before;
7. a change from before the stamps (`fill_watch_from_log`, no `phone_changed_us`) counts every row of its second as before it;
8. the change and the holder's rows carry increasing stamps; a copy never holds a stamp (`_us` / `_order`); the fill from the log
   writes no stamp; forgetting the watch clears it;
9. the rule itself (`before`, `order_stamp`, `Cut`, `hidden_sql` with and without a stamp column - the messages' SQL is unchanged);
10. the migration: exactly the four `ALTER TABLE ... ADD COLUMN ... INTEGER`, a rollback note, applied once, old rows empty.

`test_tenants_privacy_phone_swap_review_2730.py`: one docstring updated (the dates of `_dated` stay - they test the whole seconds).

**Where it ran.** The row started on the PC's heavy-command queue (`run_heavy.sh`); the PC was full (16 jobs waiting), so on the
lead's update of 20.12 01:05 the waiting ticket (not started) was withdrawn and **both runs ran on the test server**, each commit in
its own detached worktree, through the server's own queue (`~/work/slotb.sh`), with the repository's `.venv` (Python 3.12) there; no
gate was running. The worktrees and outputs were removed afterwards.

**Red** (`1c9efb3a5`: the new tests on the base code): 10 tests - **9 failed, 1 passed**. The one that passed is the guard (test 2:
the new phone's own rows were already shown). The others failed for the finding: the previous holder's declined copy request and
inquiry of the change's second were listed, the inquiry limit answered 409 `inquiry_limit`, the copy held the previous holder's
payment report and request, rows of the change's second without stamps were shown (tests 6 and 7), and `phone_changed_us`,
`order_stamp` and the migration file did not exist (tests 8-10).

**Green** (`3318d5a95`, one run): the row's file and its neighbours - `test_tenants_number_change_clock_2750`,
`test_tenants_number_change_history_2730`, every `test_tenants_privacy_*` (`_2690`, `_behalf_harden_2720`, `_departed_2730`,
`_departed_followups_2730`, `_notice_link_2730`, `_on_behalf_2710`, `_phone_swap_2730`, `_phone_swap_review_2730`), every
`test_tenants_pay*` (`_pay_by_size_2730`, `_payments_2690`), and the files that read the same paths: `test_tenants_inquiries_2690`,
`_messages_2690`, `_gate_2690`, `_gate_attacks_2690` (the gate's import allow-list), `_core_2690`, `_demo_2730`,
`_answers_b_pay_2690`, `_answers_b_inbox_2690`, `test_backup`, `test_backup_sensitive`, `test_router_sql_ratchet_2620`,
`test_migration_downgrade_check`, `test_migration_numbers_2730`: **623 tests - 622 passed, 1 failed**. All 10 tests of the new file
passed. The one failure is
`test_tenants_privacy_2690.py::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous` - the gap 0256-0270 of the
provisional number (expected on this branch).

**The migration number** (same server run): with `0271` the contiguity checks fail as expected - `test_migrations_263_upgrade`,
`test_wiskey_s5_migration_upgrade`, `test_water_meters_s1::test_migration_numbers_contiguous`, `test_release_check` (10 tests: 6
passed, 4 failed, each on the gap) and `scripts/release_check.py` (only `migrations contiguous` failed). With the file renamed to
`0256` for the check (what a train's numbering gives on this base; renamed back afterwards, the tree clean): those four files plus
the 2690 contiguity test, the new migration test and `test_migration_numbers_2730` - **17 passed**, and `scripts/release_check.py`
**passed** (`migrations contiguous: 256 files`; `migrations downgrade-safe since the previous release: v2.72.0 -> this tree: 3
migration(s) added, 3 backward-compatible, 0 not`).

Also (PC): `ruff check` on every changed Python file - passed.

**NOT_RUN** (for the train's gate):

* The full backend suite: `python -m pytest -q` from `smplwise_vms/backend`.
* The contiguity checks with the train's final number (they passed here with 0256 on this base only).
* Frontend checks (`tsc --noEmit`, `npm run lint`) and Playwright: no frontend file, wire model, route or screen changed.

## Questions (built as recommended; the owner may change them)

1. **A row whose order in the change's second is not known** (written before this version, or a change filled from the log). Built:
   **a) it counts as before the change** - hidden from the new phone for the week and left out of its limited copy (fails closed; the
   new phone cannot have made a row in that second). b) The old rule for such rows (shown, kept in the copy) - only the rows written
   from this version on would be ordered.
2. **The management's messages and link sends in the change's second.** Built: **a) unchanged** - they carry no stamp and keep the
   whole-second rule (a message sent in the very second of the change is shown to the new phone). b) Stamp them too (two more columns),
   so a message sent in that second just before the change is hidden as well.

## Registry lines (management/*.json not edited)

- `tasks.json`: TENANTS-NUMBER-CHANGE-CLOCK-2750 (registered as BACKLOG in `18d6f8662`) -> REVIEW, branch
  `pilot/TENANTS-NUMBER-CHANGE-CLOCK-2750` (from `origin/release/2730-all` `935d17395`), migration 0271 provisional (the train
  renumbers it), target the next train, evidence: this note's section Tests.
- `test_catalog.json`: new file `smplwise_vms/backend/tests/test_tenants_number_change_clock_2750.py` (10 tests, backend, tier M,
  area tenants privacy / number watch); changed: `test_tenants_privacy_phone_swap_review_2730.py` (a docstring only).
