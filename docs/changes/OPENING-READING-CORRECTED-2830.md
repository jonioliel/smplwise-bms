# OPENING-READING-CORRECTED-2830 - the opening reading of a meter, after the bill was issued

Version 2.83. Branch `pilot/OPENING-READING-CORRECTED-2830`, on `WATER-OPENING-READING-2830`. Electricity and water.
The owner, 2026-12-26: yes, by a corrected bill. The two refusals about another bill of the same time were approved word for word on 2026-12-26 in the evening.

## What changes

A meter that began reporting inside the period leaves its bill without the first days. After the bill was issued, nobody could type what the meter showed when the
period began: the days were billed, so the reading was not counted, and a corrected bill came to the same sum.

- The draft of a corrected bill shows the card "opening reading". The reading is counted, and the draft is computed again.
- The issued bill stays as it was sealed until the corrected one is issued. The difference is settled as for every corrected bill.
- An opening reading that was typed wrong can be changed from the same card. The one before it is marked as replaced, both in one step.
- When the days are in another issued bill too (a main meter less a sub meter, and the customer of the sub meter; or the bill of the next period), the reading is
  not saved until that bill is being corrected as well. The screen says which bill, by its number only to whoever may see the bills.
- A bill that ends where the reading begins does not stand in the way, and a bill of other days is not changed.
- Without an open correction the days stay billed, as before.
- When the correction is deleted the reading stays, because it is what the meter showed. The issued bill keeps its sum, and the next correction has the reading.

`services/opening_reading.py` decides, for both media. The request says that it comes from a corrected bill (`corrected_bill`), and the answer has `other_bill`.
A water bill says `manual` for an opening reading that was typed for its first moment, as an electricity bill does. There is no migration.

## Beside the payments and the credit of 2.83

Nothing is added here: the corrected bill takes over the money of the one before it, as every correction does (`BILL-PAID-AMOUNT-2830`, `BILL-CREDIT-NEXT-2830`).

- A part was paid: the corrected bill asks for the new sum less what was received.
- More was paid than the new sum: the difference is owed back to the customer, and says so.
- A credit from another bill paid it: what the smaller bill does not need goes back to the bill it came from.
- Until the corrected bill is issued, and when its draft is deleted, the money stays on the bill that was issued.

`tests/test_opening_reading_paid_2830.py`, each for electricity and water.

## Tests

| What | State |
| --- | --- |
| `tests/test_opening_reading_corrected_2830.py`, each for electricity and water: 2,400 to 1,440 kWh and 12.000 to 7.200 cubic metres, a replaced reading, two bills with the same days, the boundary, the next bill, a deleted correction | NOT_RUN |
| `tests/test_late_meter_bill_2820.py` | NOT_RUN |
| `frontend/tests/water-opening-reading-2830.spec.ts`: the card in a corrected bill | NOT_RUN |
| `frontend/tests/meter-opening-reading-2830.spec.ts`: the card in a corrected electricity bill (needs the Vite dev server) | NOT_RUN |
| Types, eslint, text checks | NOT_RUN |
| Existing tests of readings and bills | NOT_RUN |
