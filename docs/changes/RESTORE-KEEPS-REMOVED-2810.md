# RESTORE-KEEPS-REMOVED-2810 - what was taken off since a backup stays off when it is restored

What a restore brings back follows what was removed since the backup was made. No migration, no setting, no new permission.
Base: MAIL-BY-PERSON-2800, BILL-DRAFT-CLEANUP-2800, CUSTOMER-RESTORE-CONTACT-2800.

## 1. The rule

**The recipients of the outgoing mail.** After a full restore, with the users or without them, the list is the one of the backup, and:

| An address of the backup's list | After the restore |
|---|---|
| on today's list, or a person's own today | a recipient |
| left the list with its person since (MAIL-BY-PERSON-2800) | stays out |
| its person comes with the backup and is not known here | a recipient, by the permissions of that person |
| it cannot be known whether it left | waits for an administrator, and gets no notification until then |

- An address that waits is not among the recipients: no part of the product mails it. The settings of the outgoing mail show it with two buttons,
  approve and remove, that count when the form is saved. `GET /notify/email` and the `email` of `GET /notify/settings` list it in `waiting`;
  `PUT /notify/email` approves whatever is named in `recipients`, takes off what a sent `waiting` leaves out, and adds nothing to it.
- The administrators are told how many addresses wait, without the addresses, until none does; and as before when no address is left.
- An address that waits leaves with its person like a recipient.
- A merge leaves the list of today as it is. The restore drill settles the list and tells nobody.

**Days that need no bill.** A merge does not bring back, for an account that is here, a decision "no bill needed" that is not here today. An
account that is not here comes in with its decisions. A full restore brings the decisions of the backup, as before.

**A user whose personal data was deleted** (`privacy.local_purge`). After a restore or a merge, with the users or without them, such a user is
what they were before it: no name, address or notes, no sign-in, no live grant, and no name on what they left. Who was deleted is known from the
accounts and from the log. The log has a row for each user the backup had something of (`by`: `restore`), with counts only. A user who was only
taken off comes back with the users of the backup, as before.

The answer of a restore and its row in the log count the first two: `mail_recipients` (`left`, `waiting`), and `given_up` in `customers_left_out`. The
screen says them at the end of the restore.

**The digits of a new number.** `GET /resident-bills/new-number/{card_id}` and its two actions give the last digits of the numbers only to who may
see the numbers of the residents of the building (`tenants.phones`, or a committee that sees them); for others `number` and `number_before` are null,
and the question on the screen says when the number was written and by whom.

Files: `services/notify_mail_restore.py` (new), `services/local_privacy.py`, `services/tenants/new_number.py`, `wire/resident_bills.py`, `services/notify_mail_people.py`, `services/notify_email.py`, `services/notify_settings.py`,
`services/backup.py`, `services/customer_restore.py`, `routers/backup.py`, `routers/backup_offbox.py`, `wire/backup.py`, `wire/notifications.py`,
`frontend/src/screens/system-notifications.ts`, `frontend/src/components/notify-logic.ts`, `frontend/src/api/backup.ts`.

## 2. Tests

`tests/test_restore_keeps_removed_2810.py`: each row of the table with a real archive and a mail server, in both scopes; approving and removing;
the notice; the drill; the log; a user whose data was deleted; the decisions of electricity and of water.
`tests/test_resident_bills_new_number_2800.py`: the digits. `frontend/tests/unit-restore-mail-2810.spec.ts` and one test in
`frontend/tests/evidence-notifications.spec.ts`: the form, and the end of the restore. What ran is in section 5.

## 3. Change log line

- he: אחרי שחזור מגיבוי, משתמש שפרטיו נמחקו נשאר מחוק. כתובת מייל שיצאה מרשימת הנמענים יחד עם המשתמש שלה לא חוזרת אליה, וכתובת שלא ידוע אם הוסרה מחכה לאישור מנהל. כתובת של משתמש פעיל שהוסרה ידנית מהרשימה חוזרת עם הגיבוי. מיזוג גיבוי לא מחזיר החלטה "אין צורך בחיוב" שבוטלה.
- en: After a restore, a user whose personal data was deleted stays deleted. A mail address that left the recipients with its user since the backup does not come back, and one that may have been removed waits for an administrator. The address of an active user that was taken off the list by hand comes back with the backup. Merging a backup does not bring back a cancelled "no bill needed" decision.

## 4. For the register

`management/tasks.json`:

```json
{"id": "RESTORE-KEEPS-REMOVED-2810", "title": "Restore: a mail address and a no-bill decision that were removed since the backup stay removed", "epic": "OPS",
 "phase": "V2", "dependencies": ["MAIL-BY-PERSON-2800", "BILL-DRAFT-CLEANUP-2800"], "chapters": [],
 "screens": ["#/system/notifications", "#/system/diagnostics"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["An address that left the recipients with its person does not come back with a full restore, with or without the users", "An address nobody can know about gets no notification until an administrator approves it", "A merge does not bring back a decision that was taken back", "A user whose personal data was deleted stays deleted after a restore and after a merge"],
 "requirement_ids": ["R-RESTORE-KEEPS-REMOVED-2810-1"], "test_ids": ["AT-RESTORE-KEEPS-REMOVED-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/notify_mail_restore.py", "smplwise_vms/backend/smplwise/services/customer_restore.py", "docs/changes/RESTORE-KEEPS-REMOVED-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESTORE-KEEPS-REMOVED-2810-1", "requirement_ids": ["R-RESTORE-KEEPS-REMOVED-2810-1"], "task_ids": ["RESTORE-KEEPS-REMOVED-2810"],
 "title": "The recipients of the outgoing mail and the days that need no bill after a restore and after a merge", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_restore_keeps_removed_2810.py", "npx playwright test tests/unit-restore-mail-2810.spec.ts tests/evidence-notifications.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 5. What ran

As of 2026-12-24 11:55, on the base `410e93cf92`.

| Run | At | Result |
|---|---|---|
| `test_restore_keeps_removed_2810`, `test_notify_mail_people_2800`, `test_notify_email`, `test_i18n_sysnotes_2630`, `test_customer_restore_merge_2790`, `test_backup`, `test_offbox_restore`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_router_sql_ratchet_2620` | `40bce189ad` (before the deleted users and the digits) | passed |
| Types of the app, types of the tests, lint of the changed files, unused exports, build | `f6c58e2ae0` to `8db55b1fa6` | passed |
| `unit-restore-mail-2810`, `unit-notify-center`, `unit-wiskey-notif-2443`, `unit-i18n*` | build of `8db55b1fa6` | 130 passed, 1 failed: `unit-i18n-cal-elec-lint` on two files of the bills that this row does not touch; corrected on the train after this base (`1dad684c39`) |
| `evidence-notifications`, three sizes | build of `8db55b1fa6` | 92 passed, 7 skipped, 3 failed. The new test passed in the three sizes. "retention, outgoing mail" on the tablet and the phone: its check of the lines was corrected on the train after this base (`8db287876f`). "a folded camera row" on the tablet: did not open in 5 seconds on a busy computer, to be run again |
| `test_restore_keeps_removed_2810` | `0b07686917`, on a workstation | without the change 26 of 31 failed, on what the restore does. With it 30 passed and 1 failed: the test expected a log row from a merge, which brings nothing of a deleted user who is here and so has nothing to log. The expectation was corrected; the 5 cases of deleted users passed after it |
| On the server, on `pilot/CUSTOMERS-MERGE-2810` with the other customers' rows: `test_resident_bills_new_number_2800` without the change (must fail) and with it; `test_local_privacy`, `test_backup_sensitive`, `test_backup`, `test_offbox_restore`, `test_backup_drill`, `test_setting_callers_2440`, `test_restore_erased_2790`, `test_customer_restore_removed_2800`, `test_bill_draft_cleanup_2800`, `test_customer_restore_merge_2790`, `test_notify_mail_people_2800`; `gen_wire_types.py --check`; the types again, `unit-bills-new-number-2800` | the head | NOT_RUN |
