# GUIDES-2790 - the guide pages of 2.79, in Hebrew and in English

Base: `pilot/CUSTOMER-REVIEW-2790` at `3fb2f603d` (it has the train at `eb3c6aa06`, the customers and TURNOVER-SEAL-2790). Text only: no code,
no migration, no setting. One row for every guide page of 2.79; what a page says about a row goes with that row when it moves to another
version (the table below).

| Page (he, en) | About | What this branch changed |
|---|---|---|
| `53-meter-control` | the meters, reporting time, how long the data is kept, one number for one meter | nothing here: METER-SETTINGS-2790 and METER-TOTALS-2790 brought their parts to the train. The section on correcting a transformer ratio is on METERS-RATIO-2790 and goes with it to 2.80 |
| `54-customers` | the customer card | the name of one button (`דייר ליחידה`) |
| `55-customer-turnover` | a unit passes from one customer to the next | a draft over the last day stops it; days on no bill are named, a line for each stretch; a draft is checked again when it is issued; the key on a phone; a backup that is restored after a turnover |
| `56-unit-types` | the types of the units | a restored older backup gets its types by the rule of the update (the page said "Apartment until a type is set") |
| `57-station-announcements` | new: where an announcement goes, and which door opens | the whole page (ANNOUNCE-TARGET-2790) |

Hebrew only: a pointer in `50-wiskey`, a paragraph in `60-backup`, a row in the index, one item in `91-known-limits`.

## Checks

- Every quoted name of a button, a field or a message on the pages 53 to 57 was looked up in the code, in the language of the page: 53 on
  METERS-RATIO-2790 `6ae799ef7`, 57 and the others on `3fb2f603d`. All were found; what a lookup cannot find is examples and headings.
- The rules of a restore were read in `services/customer_restore.py` and `services/backup.py`, the rules of a draft in
  `services/customer_turnover.py` and `services/bill_ledger.py`.
- NOT_RUN: nothing was checked on a running system, and there are no screenshots.
- `GUIDE_ALL_HE.html` is not built on this branch. After the last guide page is merged: `python scripts/build_guide.py`, then
  `python scripts/build_guide.py --check`.

## Register rows

The row is registered on `pilot/RELEASE-DOCS-2790` with the other rows of 2.79.
