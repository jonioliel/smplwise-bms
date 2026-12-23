# RESTORE-ERASED-2790 - whoever was erased does not come back with any restore

Branch `pilot/RESTORE-ERASED-2790`, one commit on the 2.79 train at `7fe7b947f`. No migration, no route, no setting; one sentence on the backup
screen.

The rule: a resident who was erased, or purged after he left, does not come back with a restore of an earlier backup.

- **A backup that replaces everything:** the log says who was erased, and the restore erases him again (`services/tenants/privacy.py`
  `reconcile`, `services/customers.py` `forget_card`).
- **A backup that is merged:** what the archive says about him stays out: inquiries with their messages and the records of their pictures (the
  pictures are in no backup), messages to him, link sends, payment reports, extra units, privacy requests, a committee membership, and his
  place at a customer who is here (`services/tenants/backup_lists.py` `leave_out_erased`, before the rows are written).
- **A customer who comes in with the archive** loses him as customers do when he is erased (`services/customer_restore.py` `forget_again`): a
  private customer without bills does not come in without him, and one with somebody else in it takes that name.
- **What was issued stays:** a bill keeps its paper and its sum, and a customer with bills keeps his details with them, by law.
- **A customer who is here** is not changed by the merge, and a merge of a backup since which nobody was erased is what it was.

The answer of the restore, its log row and the message on the backup screen say how many cards stayed out, never whose (`customers_left_out`,
`residents`). The customers and the places that did not come in with them are counted beside it, as in CUSTOMERS-2790.

## Checks (23.12.2026, the test server; the tree is `7fe7b947f` with this commit)

| Check | Result |
|---|---|
| `tests/test_restore_erased_2790.py` | PASS, 7 of 7 |
| Restore of the customers: `test_customer_restore_2790.py`, `test_customer_restore_merge_2790.py` | PASS, 35 |
| Residents: the five `test_tenants_privacy_*` files, `test_tenants_core_2690.py`, the two `test_tenants_committee_*` files | PASS, 294 |
| Meters, bills and the backup: `test_meter_restore_keep_2790.py`, `test_bill_number_restore_2790.py`, `test_energy_api.py`, `test_water_meters_s1.py`, `test_backup.py`, `test_backup_sensitive.py`, `test_restore_safety.py`, the three `test_secfix_restore_*` files, `test_offbox_restore.py` | PASS, 160 |
| The message and the translations: `unit-restore-left-out-2790.spec.ts` and the i18n unit specs | PASS, 144 |
| Types of the tests, eslint of the changed files, spec lint, wire types, design ratchet, count forms | PASS |
| The backup screen in a browser, a real 2.78.0 archive, the full gate | NOT_RUN here |
