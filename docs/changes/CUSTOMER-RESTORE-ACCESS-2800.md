# CUSTOMER-RESTORE-ACCESS-2800 - three rules of the customers

Branch `pilot/CUSTOMER-RESTORE-ACCESS-2800`, on the 2.79.0 release commit (`30aaeb8e3`). One commit for each rule. No migration, no route, no
setting.

## 1. CUSTOMER-RESTORE-CONTACT-2800: who was taken off a customer stays off

After a merge the people of a customer who is here are the ones of today, with what each of them may see today. A resident who is here and is
not on the customer's card stays off it. A resident who is not here comes in with his place at the customer. The answer, the log and the
sentence on the backup screen count who stayed off (`contacts`): `services/customer_restore.py` `_Merge.removed`.

## 2. BILLS-PAGE-ACCESS-2800: the pages of the bills, also in the customer's card

A customer is reached from the residents' page and from the pages of the bills. When the pages of the bills are closed to somebody
(PAGE-ACCESS-2770), the card, the list, the unit, the search and the forms answer him as they answer whoever has no permission of the bills,
and a write that belongs to the bills is refused with `page_closed`, in the log like every closed page.

- The rule is the one of the bills' own route (`page_routes.json`: `/energy/bills`, `/infra/water/bills`): open while one of the pages it serves
  is open. The electricity and the water are asked apart.
- The meters and the consumption follow the route of the meters.
- One place asks: `services/customers.py` `Reach.holds` and `Reach.needs`, over `BillsViewer.bills_open`. `services/page_access.py` `routes_open`
  gives the answer of the route layer without refusing.
- The screens: `frontend/src/electricity/access.ts` `billsAccess`, for a customer's card and the turnover.

## 3. CUSTOMER-ERASE-FORMER-2800: an erased resident also leaves the customer he was in before

A resident who is erased, or purged after he left, leaves his customers, and a private customer without bills goes with his last resident. The
same holds for a private customer that was made from his card, or that he was in before, when it has no bills, carries his name, and has his
number or a log row that he was taken off it (`services/customers.py` `_former`). With nobody in it, it goes with him. With somebody else in
it, it stays with its places, takes the name of who stays, and the other details are cleared.

What the erasure does not clear: a customer with bills keeps the name and the details on the bills' own customer card, and the bills that were
issued keep them as they were printed. The window that confirms the erasure says so in one sentence (`frontend/src/tenants/tenants-privacy.ts`).

Not touched: a business, whatever has bills, a customer that carries another name by now, one that only has the same name (also when who
stays in it has that name), and one that was made after the resident was erased.

## Checks

Each rule had a test that failed on the code before it. On the PC, on `30aaeb8e3` with the three rules:

| What | Result |
|---|---|
| `tests/test_customer_restore_removed_2800.py` | 4 passed |
| `tests/test_customer_page_access_2800.py` | 7 passed |
| `tests/test_customer_erase_former_2800.py` | 17 passed |
| `tests/test_restore_erased_2790.py` | 7 passed |
| `tests/test_customers_2780.py`, `tests/test_customer_doors_2780.py` | 33 and 66 passed |
| Unit specs of the screens (restore message, page access, customers, turnover, privacy, languages) | 207 passed |
| Types, count forms, waits in specs, design ratchet, wire types | clean |
| The other customer, page access, restore and privacy tests | NOT_RUN yet |
| The screens in a browser, a full gate | NOT_RUN |
