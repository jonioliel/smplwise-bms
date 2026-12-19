# TENANTS-ERASE-SURVIVES-DEPARTURE-2730, TENANTS-FORMER-RESIDENT-REQUESTS-2730 and TENANTS-RESTORE-REPLAYS-REMOVAL-2730 - a resident who left

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-DEPARTED-2730`, from `origin/pilot/TENANTS-PRIVACY-PHONE-SWAP-2730` (`6b4352632`; not from the train - both branches change `services/tenants/privacy.py`, and this one builds on the watch week of a number change) |
| Rows | **TENANTS-ERASE-SURVIVES-DEPARTURE-2730** (review F6 finding M1 and question 5), **TENANTS-FORMER-RESIDENT-REQUESTS-2730** (M2, and L3 of the 2.71 review), **TENANTS-RESTORE-REPLAYS-REMOVAL-2730** (M4). The source is the review of the departed tenant's copy (F6, 18.12). The owner did not answer its questions 1-5, so the recommendations (a) hold (lead's prompt 18.12). One change note for the three rows, as the lead asked. |
| Status | **Built and pushed for the 2.73 train.** Red first (`c118fe246`: 19 tests, 18 failed and 1 guard passed against the base), then the fix (`cd0e56523`). On the PC: the privacy, backup and departure files and their neighbours in one run on `cd0e56523` - 861 tests, 859 passed, 1 skipped, 1 failed; the one failure was an older test that pinned the old answer (a copy recorded for an erased card: 404, now 409 `tenants_privacy_card_purged`), updated in the next commit and run again: 1 passed. Playwright evidence: not needed (no screen changed) and NOT_RUN; the full suite: NOT_RUN (the server was busy until about 22:30). |
| Migration | **None.** No column and no CHECK value was added. This matters because `privacy_schema.py` rebuilds `tenant_privacy_requests` from the 0249 and 0253 migration files only (a column added by a later file would be dropped by that rebuild - see the PHONE-SWAP note). A request that survives the purge, a former resident's request and a removal replayed after a restore all fit in the columns and values that exist. |
| Next step | 1. The lead merges the branch into the 2.73 train after PHONE-SWAP (this branch contains it). 2. The train's gate runs the NOT_RUN items in section Tests. 3. Registry: the three rows' status and evidence lines (in the agent's report; `management/*.json` was not edited here). 4. The owner's questions below (built as recommended). |

## The finding, in short

* **M1** - when a resident asked for an erasure in the app and nobody handled it before they left, the purge 30 days after the removal
  **withdrew** the request (`withdrawn_why = card_purged`). The purge clears the card's personal columns, but not the building's rows that
  point at it - the resident's inquiries and their messages, the delivery rows of the building's messages, the link sends - which an
  erasure deletes. So the resident who asked in time lost the erasure because they left. The open inquiries of a purged card also had no
  clock: the inquiries' retention counts from the closing, and nobody answers a resident who left.
* **M2** - a resident who left has no app any more, and the management could not record their request either: `POST
  /tenants/privacy/requests` answered 404 for a removed card (it read live cards only). A person who left could not get a copy or an
  erasure through the product.
* **L3 (2.71)** - an erasure recorded on a resident's behalf waits 7 days so the resident can say "I did not ask for this" on their page.
  If the card is removed during the wait, the page is gone.
* **M4** - a `replace` restore of an archive made **before** a resident left brought their card back as a live resident: the log is
  merged (append-only), and the restore already replays the erasures and purges it names, but not the removals. Their number could pair
  again, they were counted as a resident, and the purge clock did not run.

## What changed - TENANTS-ERASE-SURVIVES-DEPARTURE-2730 (owner rules 1a and 5a)

* `privacy.purge_card(why="left")` - the retention pass's purge of a resident who left, and a restore replaying such a purge - now
  withdraws only an open **copy** (nothing is left to copy). An open **erasure** stays open on the purged card. An erasure's own purge
  (`why="erased"`) is unchanged: it withdraws every other open request.
* New `privacy.erase_owed`, run by the hourly retention pass right after the purges (`retention.run`, step `erase_owed`, count
  `erased_owed`). It carries out an open erasure on a purged card with **the same steps as the management's erasure** (`erase_card`:
  the inquiries and their messages, the delivery rows, the link sends, the card's own payment reports, the card's columns) and closes
  the request `done` with the pass as the actor (`handled_by = retention`). The log and the audit are as for a manager's erasure
  (`privacy.erase` with the request id, audit `tenants.privacy.erase`). Each request runs in a savepoint of its own; one that fails is
  counted in the pass's `failed` and tried again by the next pass.
* **Which erasures the system carries out by itself:** only the resident's **own request from the app** that needs no second person
  and has no wait running. It uses the existing rule `_second_why(request, caller)` with no caller, which fails closed. So:
  * an erasure **recorded on the resident's behalf** (by a manager) stays open on the purged card until **another manager** carries it
    out - otherwise one manager could record an erasure "on the resident's behalf", remove the card, and get the resident's inquiries
    deleted without a second person;
  * an erasure asked **inside the watch week of a number change** (TENANTS-PRIVACY-PHONE-SWAP-2730) stays open too; the person who
    wrote the number still cannot carry it out (409 `tenants_privacy_second_manager`, `why: number_changed`);
  * an erasure whose wait is still running (`hold_until`) waits for it, then the rules above apply.
  The list of requests shows these as before: open, with the card's existing `removed` / `purged` flags set.
* **The watch columns of a purged card** (`phone_changed_at`, `phone_changed_by` - a time and a staff id, not the resident's data) are
  kept while the card has an open request, because the rule above needs them; they are cleared when the last open request is handled
  (carried out, declined) and always by an erasure. A purge with no open request clears them as before. `same_person_at` and
  `same_person_by` are cleared at the purge as before.
* **Open inquiries of a purged card** (owner rule 5a) are closed as "resident left" at the purge (`privacy.close_left_inquiries`:
  `state = closed`, `closed_by = system`, an `inquiry.closed` activity row with `why: resident_left`). From then on the inquiries'
  normal retention clock applies (`retention.inquiries_months` after the closing). The pass also sweeps cards purged by an earlier
  version (count `inquiries_left`), so an existing site's old open inquiries get the clock too.

## What changed - TENANTS-FORMER-RESIDENT-REQUESTS-2730 (owner rule 2a; review L3)

* `POST /api/v1/tenants/privacy/requests` also accepts the card of a **former resident**: a removed card (purged or not), or a card of
  a deleted apartment, floor or building (the retention pass counts it as removed at that deletion) - `privacy.former_card`.
  * **Who:** only a manager of the card's building (`tenants.manage` there). Anyone else - a viewer, a committee member, a manager of
    another building - gets the uniform 404, the same as for a card that does not exist (a former resident is the management's
    business; a viewer does not learn that such a card exists). A live card behaves as before (a viewer gets the audited 403).
  * **No wait and no notice:** the wait exists so that the resident can cancel on their page, and a former resident has no page. The
    request is written with `hold_until = NULL` and `notice = none` (`off` when the setting `privacy.behalf_notice` is off). The watch
    week of a number change still holds (a request inside it waits until the week ends).
  * **Still a second manager:** the request is recorded on the resident's behalf, so the one who recorded it cannot carry it out
    (409 `tenants_privacy_second_manager`), as for any recorded request. The limits of records on a resident's behalf apply.
  * **The log** says so: the `privacy.requested` row carries `former: true` beside `via: management`, `on_behalf`, `attested` and the
    channel.
  * **After the purge:** a copy is refused (409 `tenants_privacy_card_purged` - nothing personal is left to copy); an erasure can be
    recorded, and carrying it out erases what is left (the resident's inquiries and messages, delivery rows, link sends). Content-free
    activity rows are kept by design (the restore's replay depends on them) - see question 2.
  * An open request of that kind (asked in the app before leaving) is the answer, as before (`existing: true`).
* **Review L3** (a pending erasure recorded on the resident's behalf, then the card removed): the removal does not withdraw it, and the
  purge keeps it open (the rule above) for **another manager**. The resident cannot object on a page once they left, so the system never
  carries it out by itself; the second manager is the protection.

## What changed - TENANTS-RESTORE-REPLAYS-REMOVAL-2730

* `privacy.reconcile` (run by `after_restore` and by every hourly pass) now also replays removals: every card that the merged log has a
  `card.removed` row for and that is live again (not removed, not purged) is removed again (`remove_card_anyway`) with `removed_at` =
  the time of its **first** removal row. Its phones end again (the card hooks), its purge clock runs from the real removal, and the new
  `card.removed` row carries `why: restore` (actor: the restore, or the pass).
* This is safe because nothing in the module puts a removed card back: no code sets `tenant_cards.removed_at` to NULL; the import and
  the structure merge only touch live cards. A live card with a removal row is only ever a restore's.
* A `merge` restore keeps the removal (it never brings a removed card back) and counts nothing.
* The restore's answer gains the count: `tenants.removed` (`BackupRestoreBackupTenants.removed`), beside `phones_ended`, `erased`,
  `purged` and `failed`; its audit row too. The hourly pass reports `removed_again`.

## Wire and routes

* `BackupRestoreBackupTenants` gains `removed` (number). `frontend/src/api/generated/wire-backup.ts` regenerated
  (`scripts/gen_wire_types.py`). The file is imported nowhere in the frontend (it is in the "not imported" baseline of
  `unit-fix-fe2-2570.spec.ts`), and no screen shows the restore's tenant counts, so no screen changes.
* `POST /api/v1/tenants/privacy/requests`: no new field; a former resident's card is accepted (above). New refusal use: 409
  `tenants_privacy_card_purged` for a copy of a purged card (the code already existed).
* No new activity action: `card.removed` (with `why: restore`), `inquiry.closed` (with `why: resident_left`) and `privacy.requested`
  (with `former: true`) carry new detail values only.
* `retention.run`'s summary gains `removed_again`, `erased_owed`, `inquiries_left`.
* No migration (see the table above).

## Security document

`docs/security/TENANTS_RESIDENT_GATE.md` updated: section 10 (the log rows: an erasure by the retention pass, a former resident's
request, a removal replayed by a restore, an inquiry closed as resident left), section 11 ("Requests close with the card" rewritten;
new "A former resident" bullet; the retention pass and backup bullets), and residual risk 9 (a removal is replayed only while its log
row is kept - `retention.activity_months`).

## Tests

All on this PC. Nothing ran on the test server (it was busy until about 22:30; the lead's prompt).

| What | Result |
|---|---|
| Red tests at `c118fe246` (the base `6b4352632` plus the tests): `tests/test_tenants_privacy_departed_2730.py` (16 new) and the three changed pinned tests - `test_tenants_privacy_on_behalf_2710.py::test_a_removed_card_or_one_of_a_deleted_unit_or_building_is_a_former_resident` (was "answers the uniform not found"), `test_tenants_privacy_behalf_harden_2720.py::test_a_restore_does_not_bring_back_a_request_the_resident_said_they_did_not_ask_for` and `::test_the_restores_audit_row_counts_the_requests_given_the_legacy_wait` (the restore's answer keys gain `removed`) | **19 tests: 18 failed, 1 passed** (through `run_heavy.sh`). The one that passed is a guard that must hold before and after: a purge with no open request clears the watch columns. Each row has its red tests: M1 tests 1-6, M2/L3 tests 7-12 and the on_behalf test, M4 tests 13-16 and the two behalf_harden tests. |
| The new file against the fix (single file, before the neighbours) | 16 passed. This short run was started directly, not through `run_heavy.sh` (a slip; the combined run below went through it). |
| **Backend, one run** (`pytest -q`, through `run_heavy.sh`, 25 files): `test_tenants_privacy_departed_2730.py test_tenants_privacy_phone_swap_2730.py test_tenants_privacy_2690.py test_tenants_privacy_on_behalf_2710.py test_tenants_privacy_behalf_harden_2720.py test_tenants_gate_2690.py test_tenants_gate_attacks_2690.py test_tenants_inquiries_2690.py test_tenants_core_2690.py test_tenants_wa_2690.py test_tenants_multi_unit_2700.py test_tenants_residents_2690.py test_tenants_import_2690.py test_tenants_file_2690.py test_tenants_link_2690.py test_tenants_messages_2690.py test_tenants_answers_a_2690.py test_tenants_structure_2690.py test_backup.py test_backup_sensitive.py test_wire_routers_b_2450.py test_wire_route_coverage_2460.py test_wire_ratchet_2480.py test_wire_drift_2550.py test_routers_table_2440.py` at `cd0e56523` | **861 tests: 859 passed, 1 skipped, 1 failed** (the skip is an existing one). The failure: `test_tenants_privacy_on_behalf_2710.py::test_an_erasure_recorded_on_behalf_waits_for_another_manager_and_its_typed_word` ended by pinning the old answer for a copy recorded after the erasure (404; now 409 `tenants_privacy_card_purged`, the behaviour this row asks for). `test_wire_routers_b_2450.py` runs `scripts/gen_wire_types.py --check`: the regenerated file matches the models. |
| That one test, updated, run again (through `run_heavy.sh`) | **1 passed** |
| `ruff check` on the changed package files (`services/tenants/privacy.py`, `retention.py`, `backup_lists.py`, `routers/tenants_privacy.py`, `wire/backup.py`) and the new test file | clean. The two older test files show 17 existing `F811` findings (the shared fixture `g` redefined in the test arguments) - also at the base, not from this change; the gate lints the package only. |

**NOT_RUN** (for the train's gate on the server):

* Frontend `tsc --noEmit` (`tsconfig.json`, `tsconfig.tests.json`): this worktree has no `node_modules` link. The only frontend change is
  one added field in the generated `wire-backup.ts`, which nothing imports, so no type can break; `test_wire_routers_b_2450.py` (in
  the run above) runs `gen_wire_types.py --check` against the models.
* Playwright evidence: no screen changed (the dialog for a request on the resident's behalf still lists current residents - see
  question 3), so no picture is expected to change. The gate's usual pixel run covers it.
* The full backend suite (the gate), `npm run lint`, `npm run gate:unused-exports`.
* The runner watch, if it picks up the branch.

## Questions (built as recommended; the owner may change them)

1. **An erasure that needs a second person, after the purge.** Built: the system carries out by itself only the resident's own request
   from the app (no second person needed, no wait running). An erasure recorded on the resident's behalf, or asked inside the watch
   week of a number change, stays open on the purged card until another manager carries it out. Option b: the system carries out
   these too at the purge (faster, but one manager could then delete a resident's inquiries alone by recording an erasure and removing
   the card).
2. **What "the leftovers" of a purged card means.** Built: the resident's inquiries and their messages, the delivery rows of the
   building's messages and the link sends (the M1 list of the review). The content-free activity rows (who did what, when, no values)
   are kept until `retention.activity_months` - the restore's replay of erasures, purges and removals depends on them. Option b: an
   erasure of what is left also deletes the card's activity rows (then a restore of an older archive could bring the card back).
3. **The management screen for a former resident.** Built: the API only (`POST /tenants/privacy/requests` with the card's id); the
   dialog for a request on the resident's behalf still lists current residents, so the screens and their pictures did not change.
   Recommended follow-up row: the dialog gains a "former residents" choice (removed cards of the building, until the purge; after the
   purge, an erasure only) - it changes pixel baselines, so it needs the runner.
4. **A removal replayed past the log's period.** A removal is replayed only while its `card.removed` row is kept
   (`retention.activity_months`, 24 by default). An archive older than that, restored with `replace`, can still bring back a
   resident who left before the log row was deleted (residual risk 9). Option b: keep `card.removed` rows of purged cards as long as
   the archives are kept.
