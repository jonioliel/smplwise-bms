# CUSTOMER-NEW-SPEC-2850 - the pictures of a new resident answer like the server

Tests only: no product code.

`evidence-customer-card-today-2780.spec.ts` runs only on request (`SW_EVIDENCE=1`), so nobody saw that its test "a new resident" has failed since 2.81. Since CUSTOMER-ROLE-MIXED-RIGHTS-2810 the server says who may put another customer in the place of the one a unit has
(`turns`), and the form no longer decides it from the permissions. The mocked answer always says yes, so a person who keeps only the residents got the two choices, and the test waited for the one line.

- The spec now answers `turns: false` for that person, as the server does.
- `tests/test_customer_new_resident_line_2850.py` asks the real route: the customer of the unit is in the answer for both kinds of person, for a new resident without a first day and with one before, on and after today, and the saved card joins that customer.
