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
