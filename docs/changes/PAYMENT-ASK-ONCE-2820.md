# PAYMENT-ASK-ONCE-2820 - a demand for payment is opened once

## The finding
A demand for payment (Tenant Relations, "תשלומים") had no way to be known again. When the answer was lost on the way and the treasurer pressed again, the
building had two demands and every apartment two rows. By hand: 250.00 for 3 apartments is 3 rows and 750.00; sent twice it was 6 rows and 1,500.00.
The code is in the installed 2.80.

## What it does now
- An open form has one id (`client_request_id`) for as long as it is open. It goes with the preview and with the demand, and stays over failures and edits.
- The id is kept with the demand itself, in the same write that opens it, with a SHA-256 of what was asked for. So it is known after the system was started again.
- The same id and the same content: 200 and the demand that is there, as it stands now. No second demand, row, activity line or audit line.
- The same id with other content: 409 `tenants_charge_already_opened`, and nothing is written. The form says that the demand was opened by the previous try with the
  details sent then, and the list is read again.
- The id is looked for before the fields are checked: a due date that was allowed then may be out of the window now.
- The whole demand is one write. The system stopped in the middle: nothing is left, and the next try opens it.
- Two presses at the same moment stand in line (one writer at a time); the second gets the first one's demand. A unique index stands behind it.
- A request without an id works as before.

## The warning
The preview lists in `same` the demands of this building that ask some of the same units for the same: title, prices, currency and due date (open or closed), and a
monthly one that is open, whatever its first day was. The 5 newest. The screen says so above the amounts and does not stop anything. The demand that this same form opened is not in the list.

Two people, or two forms, at the same time: both previews were empty, so nobody was warned. The demand is therefore sent with the ones that were seen (`same_seen`), and
one that was opened since is answered 409 `tenants_charge_same_now` inside the same write, with nothing written. The screen reads the preview again, says it, and one
more press opens another. Without `same_seen` nothing is asked, as before. It is no part of what the id was used for: the same form is the same demand whatever was seen.

## The data
`*_tenant_charge_request.sql`: two columns on `tenant_charges` (NULL in every row from before) and a unique index over the rows that have an id. A site that has two
alike already is upgraded and both stay; they are not joined or deleted. Both columns are listed as internal in the residents' copy of their data. The number of the
migration is given for this branch; the numbers before it belong to other branches, so the test of an unbroken sequence fails here and is settled at the merge.

## Limits
- A demand that was deleted after its answer was lost is opened again by the next press of the same form.
- The form closed after a lost answer, and a new one opened: another id. The warning in the preview is what stands there.

## Checks
NOT_RUN yet: the tests were written before the code; the results are added here when they ran.

## On the assembled version of 2.82

- The full trial round of the assembled version (`7689dbf6c6`, 26.12) ran every backend file: no failure in `test_bill_ask_once_2820.py` and `test_payment_ask_once_2820.py`.
- ruff, eslint and the types of the tests on the assembled version (`57f6a9dee`): no finding.
