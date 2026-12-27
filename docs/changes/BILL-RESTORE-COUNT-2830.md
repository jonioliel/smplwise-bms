# BILL-RESTORE-COUNT-2830 - a restore says how many payments it deletes

Base: `pilot/BILL-PAYMENT-TELL-2830`. Electricity and water. No migration, no new permission.
A restore replaces the project with what the backup has. A payment that was recorded since, or whose bill was not issued yet in the backup, goes. Until now only a warning in the log said so.

## 1. What changes

- **Before**: the window of the restore says how many payments go, and of how much: "The restore deletes 2 payments (₪120.00) and one refund (₪20.00)." The restore cannot be pressed while it is counted. When the count
  failed the window says that, and the restore is open: a broken count must not close the way back.
- **After**: the message of the restore says what was really deleted, counted on the table before and after it.
- The same for a restore from a copy outside the machine; there the count comes with the preparation of the copy.
- A `merge` deletes no payment. When a payment of the backup was not added, because its bill is a draft today or is not there, the message says how many.
- The audit row of the restore has how many, never how much.

## 2. What counts

- Payments that are not cancelled. Money that went back to a customer is a number and a sum of its own; the two are never offset.
- A credit that came off a bill (BILL-CREDIT-NEXT-2830) is not money that was received, so it is not counted.
- An archive with the table: every payment of today that it does not have. An archive from before the table: every payment whose bill it does not have, or has as a draft. An archive from before the bills: none.

By hand (`tests/test_bill_restore_count_2830.py`): 40.00 of electricity, 5.00 that was cancelled and 30.50 of water after the backup: 2 payments, 70.50. An older backup with October issued and September a draft; then 100.00
of October, 40.00 of September and 80.00 of November were paid: 2 payments, 120.00, and the 100.00 stay.

## 3. The contract

- `GET /backups/{name}/restore-check` -> `{payments_lost}`, for a restore in the mode `replace`. Permission `backup.manage`. Reads only. 422 `invalid_backup` for a file that cannot be read.
- `payments_lost`: `{payments, amount, refunds, refunded}`. The sums are null to whoever may not see every kind of bill that is in them (`energy.manage` or `energy.bills`; `water.manage` or `water.bills`).
- The same field in the answer of both restores and of `POST /backups/offbox/restore/prepare` (there null when it could not be counted).
- `customers_left_out.payments` of a merge.
- The restore drill works on a copy, so it says nothing of this and writes no warning about it.

## 4. Limits

1. A payment that is recorded between the count and the restore is not in the first number. It is in the second.
2. The window says how many and how much, not which. The details are on the page of each bill, and in the safety backup that is written before the restore.
3. A bill of the kept tables whose customer the archive does not have goes with him; its payment is only in the second number.

## 5. What ran

`BILL-DATES-CHECK-2830.md`, section 6: the whole stack is tested on its top.
