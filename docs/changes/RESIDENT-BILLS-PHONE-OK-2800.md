# RESIDENT-BILLS-PHONE-OK-2800 - the bills of the days before a new number on a resident's card

## State and next step

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-PHONE-OK-2800`, from `pilot/RESIDENT-BILLS-2790` (`2b77b91c8`); target version 2.80 |
| Status | server and contract; the screen is another row's |
| Data | no migration: the two columns of the card that say it is the same person (migration 0255) hold it |

## The rules

1. **A new number on a card may be another person's.** The bills of the days before it are closed to it until the office confirms that it is
   the same resident. It may be confirmed at any time, also long after the watch week.
2. **The setting** `bills.new_number` (Tenant Relations settings, group Payments; the system administrator; the whole installation):
   `office` - the default, rule 1; `after_week` - they open by themselves when the watch week of the number is over, like the other history of the
   card. In the week itself, and after a confirmation was taken back, only the office opens them. A change is audited, from and to.
3. **Who confirms:** whoever manages the residents of the building and also keeps every kind of bills that is on, and did not write the number. When
   it is not known who wrote it, nobody does. A refusal is audited.
4. **It may be taken back** by whoever may give the mark "receives bills", also by the one who wrote the number. From then on the days are closed under
   both settings, until it is confirmed again.
5. **It is said of one number.** The next number on the card begins again. So does an erasure.
6. **After a restore** what was said of a number stays as it was just before it, when the card still has that number; when the archive brings
   another number back, a confirmation the archive has of it is dropped. A card that was not here before the restore comes as the archive has it.
7. The mark "receives bills", the days of the stay and every other rule of RESIDENT-BILLS-2790 stay as they are: a confirmation opens nothing by
   itself without the mark.

## The contract (`wire/resident_bills.py`, `BillsNewNumber`)

| Route | For whom | What |
|---|---|---|
| `GET /resident-bills/new-number/{card_id}` | manages the residents of the building and keeps bills | the state, for the resident's card and the customer's card |
| `POST /resident-bills/new-number/{card_id}/confirm` `{"revision": 7}` | rule 3 | the state after it |
| `POST /resident-bills/new-number/{card_id}/withdraw` `{"revision": 7}` | rule 4 | the state after it |

```json
{"card_id": "0123456789abcdef", "revision": 7, "rule": "office", "state": "waiting", "opens_on": null, "changed_at": "2026-12-01T08:00:00Z",
 "changed_by": "Example Manager", "number": "02", "number_before": "01", "said_at": null, "said_by": null, "receives_bills": true,
 "bills": {"count": 2, "first": "2026-10-01", "last": "2026-11-30"}, "may_confirm": true, "may_withdraw": false, "why_not": null}
```

Refusals: 409 `tenants_card_moved` (the card changed: read again), `tenants_same_person_none` (nothing to confirm), `tenants_same_person_changer`,
`tenants_same_person_not_confirmed` (nothing to take back); 403 without a permission; 404 for a card of another building, one that does not exist,
and while the installation keeps residents' bills off. Each has a sentence in Hebrew and English.
