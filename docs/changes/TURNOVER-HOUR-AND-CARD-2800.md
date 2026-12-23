# TURNOVER-HOUR-AND-CARD-2800: a resident card for whoever enters, and the day and the hour of a turnover

Status: the first part (the resident card, and the first day of a card) is written. The second part (the hour) is not in this document yet.

## 1. The resident card of whoever enters

Until 2.79 a turnover registered the next customer, and somebody then had to register the same person again as a resident. Now the window
of the turnover does both, unless the person who fills it in says no.

* `next.resident` of the request (docs/changes/CUSTOMER-TURNOVER-2780.md has the whole contract). Without the key nothing changes: a client
  of 2.79 gets the same answers.
* A person gets a card with his name, his telephone and the first day of the stay. A business gets one only when somebody typed who is
  registered.
* One telephone has one card in a building. When a card of the building has the same telephone, or belongs to the same customer (also by
  his mail), no second one is made: the window offers to link it. A linked card gets the place and keeps the units it had.
* A card belongs to one building. A card in another building is mentioned only to a person who reads that building. About a telephone that
  is registered in a building he does not read, nothing at all is different: not the answer, not its status, not the statements of the
  database.
* It is saved with the turnover or not at all. An undo erases a card that nobody changed or used since; otherwise it stays, with its
  customer, and the answer says so (`card_kept`).
* Whoever may not edit the residents of the building gets no card, no proposal and no word about one.

The turnover sends no message, makes no join code, connects no telephone and marks nobody as receiving bills.

Code: `services/turnover_card.py`, with `customer_doors.register_person` for the card itself (the same function the customers' screen uses).

## 2. RESIDENT-FIRST-DAY-2800: a card opens on its first day

A resident card can have a first day (`lives_from`). Until now the residents' app did not look at it. Now a card whose first day has not
come reaches nothing in the app: nobody can join with it, and a phone that is connected through another card does not see its unit until
that day. The rule is in one place, `gate_devices.cards_of_number`, and in `gate_card_units.units_of_cards` for an extra unit.

* The day is the site's calendar day, from its midnight.
* A card without a first day, or whose day has come, is as it was.
* A phone that has only cards that wait stays paired. The page says "not open yet" with the day, keeps nothing of the place before, and
  opens by itself on that day.
* The management sees the card and the phones as before, and can end them. A join code cannot be made before the day (409
  `tenants_join_code_early`).
* docs/security/TENANTS_RESIDENT_GATE.md section 5.2 has the rule.

**For the release notes:** this is true for every resident card with a first day in the future, also one that was registered on the
residents' screen before the upgrade.

Not changed: messages of the building go to its residents also before their first day, and so does the link to the app when somebody sends
it. A copy of the person's own data names an extra unit that waits.

## Tests

`tests/test_turnover_card_2800.py`, `tests/test_resident_first_day_2800.py`, `frontend/tests/customer-turnover-2780.spec.ts`,
`unit-customer-turnover-2780.spec.ts`, `unit-resident-2690.spec.ts`, `evidence-resident-2690.spec.ts`. Results are added when they ran.
