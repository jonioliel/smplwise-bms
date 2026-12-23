# BILL-CORRECT-CUSTOMER-2800 - a draft has one customer, in the record and on the paper

Target 2.80. Branch `pilot/BILL-CORRECT-CUSTOMER-2800-DETAILS`, on `074a0f5c2` (the first part: whose a correction is) and on
`BILL-DRAFT-CLEANUP-2800`. Electricity and water, one rule in `services/bill_ledger.py`.

**No migration.** Two optional fields are added to a bill in the state of a draft. Permissions unchanged.

## What was wrong

An account can pass to another customer by an edit while the customers module is off.

- A correction of a bill that was issued before the edit was computed for the customer who has the account now. Fixed in `074a0f5c2`.
- An ordinary draft made before the edit and computed again after it (by a person, at issue, or after a price was corrected) kept the first customer in
  its record and printed the second one on the paper.
- A correction for a customer whose card was deleted lost the address, the telephone, the e-mail and the number that the first bill has.
- Nobody was told that the details on a correction are not the ones of the bill it corrects.

## The rule

1. **A draft stays with the customer it was made for**, whoever has the account today (`bill_ledger.owned`). The name of the account on the paper stays too,
   when the edit gave the account a new one. To bill the new customer, delete the draft and prepare a new one; the page says so.
2. **The details are of today**: address, telephone, e-mail and number come from his card, also in a correction. When the card was deleted they are
   the printed ones (`bill_ledger.details_of`).
3. **A draft of a correction lists what changed** in the details against the bill it corrects.
4. An issued bill is never touched, and neither are the bills of the customer who has the account now.

## API

On `GET …/bills/{bid}` and on every answer that carries a draft, electricity and water:

| field | when |
|---|---|
| `changed_details: [{field, was, now}]` | a draft that corrects a bill; empty when nothing changed |
| `account_customer: {id, name}` | a draft whose account belongs to another customer today |

## Files

`services/bill_ledger.py` (`owned`, `details_of`, `about_customer`), `services/energy_billing.py`, `services/water_billing.py`, both billing routers, `wire/`,
`frontend/src/electricity/bill-customer-note.ts` (new, on both bill pages), `elec-bill-page.ts`, `screens/water/page-bills.ts`, the electricity
mock, English texts.

## Known limit

There is no merge that moves bills from one billing card to another, so no case of a correction after such a merge exists. When one is
built, the correction has to follow the card that stays.

## Tests

@TESTS@
