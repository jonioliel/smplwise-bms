# TENANTS-PRIVACY-BEHALF-HARDEN-2720 - the remaining findings of the third review of a request recorded on a resident's behalf

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-BEHALF-HARDEN-2720`, from `v2.71.0` (`57d805184`) |
| Source | The third review of row TENANTS-PRIVACY-ON-BEHALF (2.71), findings M2, M3, L1, L2, L3 and L5 (M1 was closed in 2.71; L4 is not in this row). Task card `management/tasks/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md` |
| Status | **Built, pushed for the 2.72 train.** Red first (`185b8c99f`: 13 tests, 10 failed and 3 pins passed against the 2.71.0 code), then the fix (`c9f42fb8d`). On the PC the fix ran once with its neighbours: 296 of 298 passed; the 2 failures are below (one a setup error in this row's test, fixed in `c9f42fb8d` but **not re-run**; one an upload timing test this row does not touch). Every number in "Tests" is from a real run |
| Migration | **None.** L3 is a start-up step (`startup_steps.ensure_tenants_privacy_schema`), not a migration: a database that ran an earlier text of 0253 recorded the number, so no migration file can reach it |
| Next step | 1. run on the test server (backend dir): `tests/test_tenants_privacy_behalf_harden_2720.py tests/test_tenants_privacy_on_behalf_2710.py tests/test_tenants_privacy_2690.py tests/test_tenants_core_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_routers_table_2440.py tests/test_report_uptime_2650.py` - expected all green, 298 tests; 2. the train merges this branch (row TENANTS-PRIVACY-PHONE-SWAP-2730 builds on it; see "Merge notes"); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## What changed

All in the backend; no route, wire model, setting or screen changed.

### M2 - the limits are the person's, not one card's

`services/tenants/privacy.py`: `_cards_of(card)` names the cards a limit counts - every card that holds the card's number (a removed
card too: its number stays until the card is purged), or the card alone when it has no number (never every card without a number).
The block after "I did not ask for this", the cap of 3 records on the resident's behalf per kind in 30 days, and the one WhatsApp
notice in 24 hours (`_notice_way`) all count over those cards. Removing the card and adding it again with the same number, or a second
card on the same number, starts nothing afresh. A card is purged (its number cleared) only by the retention pass after
`retention.former_resident_days` or by an erasure - after that the number is no longer linked to its earlier cards.

### M3 - a restore keeps the resident's answer, the block and the cap

* `privacy.withdraw_again` (run first by `privacy.after_restore`): a restore replaces the requests but merges the activity log. An open
  request recorded on the resident's behalf whose card has the resident's own `privacy.withdrawn` row (`why: not_requested`, a resident
  actor, the same kind) at or after the request's `created_at` is withdrawn again - with the time and the device of that answer (the
  earliest), and a `privacy.withdrawn` row with the restore as the actor. As `reconcile` does for erasures.
* `_within_limits` reads the block and the cap from the activity log - the resident's own "I did not ask for this" rows and the
  management's `privacy.requested` rows with `via: management` - instead of the request rows. So a restore of an archive made before the
  records (the requests are gone) resets neither. The 2.69 and 2.70 log rows carry `via` too, so earlier records count as before.
* The one-a-day WhatsApp notice still reads `whatsapp_at` on the request rows (known limit 1).

### L1 - every refusal of a protection leaves a trace

A new activity action `privacy.refused` (audited by the `privacy.` prefix), detail `{kind, why}`:
* `why: resident_cancelled` and `why: behalf_limit` - a record on the resident's behalf refused by the block or the cap (409, nothing
  else written);
* `why: second_manager`, with `request`, and `hold_until` while the wait runs - the manager who recorded a request trying to carry it
  out. This is how the recorder's own early attempt is now logged: the check order is unchanged (the recorder still gets 409
  `tenants_privacy_second_manager`, before the wait is looked at).
Interpretation recorded: "every 409 refusal" was read as every refusal of the protections (the wait, the block, the cap, the second
manager). The 409s of a state that moved (`moved`, `not_open`, `not_ready`, `card_purged`) are races with another screen, not refusals
of a protection, and stay unlogged.

### L2 - the restore's audit row counts the legacy wait

`backup_lists.after_restore`: the audit row `tenants.restore.after` adds `held` (requests given the legacy wait by `hold_legacy`) and
`withdrawn` (M3). The restore's answer keeps its four counts (`BackupRestoreBackupTenants` unchanged). The screen's wording for a legacy
row (`notice: none`) was not changed (open question 2).

### L3 - a database that ran an earlier text of 0253

`services/tenants/privacy_schema.py` + the start-up step `ensure_tenants_privacy_schema` (after `ensure_shared_spaces_schema`; the order
test `test_routers_table_2440.py` lists it). On every start the step only reads the table's columns and stored definition. When the
table has 0253's columns but not `whatsapp_at` or not the current notice words, it rebuilds the table in one write transaction (all or
nothing; a failure is logged and never blocks the start):
* the table, its CHECKs and its four indexes are made again from the migration files themselves (`*_tenants_privacy.sql`,
  `*_tenants_privacy_behalf.sql`, found by name whatever their number) - exactly what a fresh installation has;
* rows are copied; the earlier notice words are mapped: `app` -> `page`, `whatsapp` -> `whatsapp_queued` (never confirmed),
  `app_whatsapp` -> `page_whatsapp_queued`, `failed` -> `whatsapp_failed`; such a row gets `whatsapp_at` = its `created_at`;
* `hold_legacy` gives an open erasure recorded on the resident's behalf before 0253 the legacy wait, as the released 0253 does.
No released installation is affected (2.70 -> 2.71 ran the released 0253); this is for the lab, the test server or a trial install that
ran a round-2 pilot build. Whether such a database exists was not checked.

### L5 - an early attempt is logged once a day

`privacy._trace`: `privacy.erase_held` and `privacy.refused` are written once per person (`actor_ref`), card, action and detail
(`kind`, `why`, `request`, `hold_until` - an absent key must be absent) a day, UTC, by the log's own clock. Every attempt is still
refused with the same answer. The `erase_held` detail is unchanged (`{kind, hold_until}`; one open erasure per card, so the card and
its `hold_until` name the request).

### Files

`services/tenants/privacy.py` (`_cards_of`, `_within_limits`, `_refused`, `_trace`, `_notice_way`, `before_erase`, `fulfil`,
`withdraw_again`, `after_restore`), `services/tenants/privacy_schema.py` (new), `services/tenants/backup_lists.py` (`after_restore`'s
audit row), `services/tenants/activity.py` (`privacy.refused`), `startup_steps.py` (the step), `docs/security/TENANTS_RESIDENT_GATE.md`
(section 10's table, section 11), tests: `tests/test_tenants_privacy_behalf_harden_2720.py` (new), `tests/test_routers_table_2440.py`
(the start-up order).

## Tests

All runs on the PC (Python 3.12, the shared venv), through the shared heavy-job queue.

| Run | Code | What | Result |
|---|---|---|---|
| Red | `185b8c99f` (2.71.0 code) | `test_tenants_privacy_behalf_harden_2720.py` | **13: 10 failed, 3 passed** (the three pins: a card without a number, a merge restore, the legacy wait run twice) |
| 1 | the fix (before `c9f42fb8d`'s test-setup line) | the row's file and its neighbours: `test_tenants_privacy_behalf_harden_2720.py`, `test_tenants_privacy_on_behalf_2710.py`, `test_tenants_privacy_2690.py`, `test_tenants_core_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_routers_table_2440.py`, `test_report_uptime_2650.py` | **298: 296 passed, 2 failed** - see below |
| 2 | `c9f42fb8d` | `test_tenants_privacy_behalf_harden_2720.py` + the one upload test | **NOT_RUN** - cancelled in the queue at the train's request; the train runs the list in "Next step" on the test server |

The two failures of run 1:
1. `test_a_restore_of_an_archive_older_than_the_records_keeps_the_block_and_the_cap` (this row's test): a setup error in the test.
   The manager's role was granted after the archive was made; role bindings are in the archive, so the restore took the role away and
   the next record answered 404 (no access) instead of reaching the limits. The role is now granted before the archive, as in the
   review's scenario. No code change.
2. `test_tenants_gate_attacks_2690.py::test_an_upload_route_with_a_small_cap_still_reads_as_an_upload` (2.69, the gate's upload
   reader; this row touches nothing it uses): got 408 instead of 200. The test sleeps 1.0 s against deadlines of 0.2 s / 1.5 s; run 1
   ran beside another heavy job. Not re-run on the PC (run 2 was cancelled), so not shown to be a flake: the test server's run decides.

Not run (NOT_RUN):
* the full backend suite, the frontend lanes (no frontend file changed), lint (`ruff` is not installed in the PC's venv; `py_compile`
  of the changed files passed);
* the runner's entry check and any gate (they run after the push, by push_watch);
* anything on the test server or the lab: the L3 rebuild was run only on a temporary database in the test (a pilot round-2 0253 text),
  never on a real database that ran a pilot build.

## Known limits

1. **The one-a-day WhatsApp notice after a restore.** It still reads `whatsapp_at` on the request rows. A restore of an archive made
   before a notice lets one more WhatsApp notice go to that number within the 24 hours. The block and the cap do not reset.
2. **An archive made on a pilot round-2 database** carries the earlier notice words; restoring it on this version meets the current
   CHECK. Not checked what the restore does with such a row.
3. **The audit row of a refusal says `allowed`**, as `privacy.erase_held` did in 2.71 (`activity.record` writes every audited action as
   allowed); the action name says it was refused.
4. **No label** for `privacy.notice`, `privacy.erase_held` and `privacy.refused` in the resident file's activity log (screen
   `frontend/src/tenants/file-words.ts` and the export `services/tenants/file.py` `ACTION_WORDS`): the raw action is shown, as for the
   two 2.71 actions. A backend-only row; left for a screen row.
5. Review finding L4 (a retention of one month against the 30-day window) is not in this row; the limits now read the activity log,
   whose retention follows the same setting.
6. A purged card's number is cleared, so after the retention purge of a removed card (or an erasure) its earlier records no longer
   count for a new card on that number.

## Merge notes

* Row TENANTS-PRIVACY-PHONE-SWAP-2730 builds on this branch and changes `privacy.py` after it. The changes here are local:
  `_within_limits` takes the card and the actor (was the card id), two helpers (`_cards_of`, `_trace`), and `after_restore` returns two
  more counts.
* `startup_steps.AFTER_MIGRATE` gains one step; another row that adds a step there edits the same tuple and the order test.
* No migration. Migrations of 2.72 start at 0254 (numbers set at merge) - none here.

## Registry lines (for `management/*.json`; not edited by this row)

* tasks.json, row `TENANTS-PRIVACY-BEHALF-HARDEN-2720`: state `review`, branch `pilot/TENANTS-PRIVACY-BEHALF-HARDEN-2720`, head (see
  the report), change note `docs/changes/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md`.
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_privacy_behalf_harden_2720.py` (13 tests, tier M, security), linked to
  `AT-TENANTS-PRIVACY-BEHALF-HARDEN-2720-1`.

## Release note line

* he: קשרי דיירים: הקשחה של בקשת פרטיות שנרשמה בשם דייר. המגבלות חלות על הדייר לפי המספר שלו ולא רק לפי הכרטיס; שחזור גיבוי לא מבטל את "לא ביקשתי" ולא מאפס את המגבלות; כל דחייה של ההגנות נרשמת ביומן ובביקורת, פעם ביום לכל מנהל.
* en: Tenant Relations: hardening of a privacy request recorded on a resident's behalf. The limits follow the resident's number, not
  only the card; a backup restore keeps "I did not ask for this" and does not reset the limits; every refusal of these protections is
  logged and audited, once a day per manager.
