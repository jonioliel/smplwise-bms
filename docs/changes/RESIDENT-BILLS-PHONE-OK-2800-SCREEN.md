# RESIDENT-BILLS-PHONE-OK-2800, the screen - the bills of the days before a new number, on the two cards (version 2.80)

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-PHONE-OK-UI-2800`, from the server's branch at `2db1da498` with `pilot/RESIDENT-BILLS-UI-2800` (`0b071dc97`) merged into it |
| Contract | `RESIDENT-BILLS-PHONE-OK-2800.md`, `BillsNewNumber`; nothing in it was changed |
| Data | every name and number in the tests and pictures is invented |

## What it shows

One row, the same on the resident's card and on his customer's card (there over his people, with the name of whose number it is):

| state | the row |
|---|---|
| `waiting` | how many bills wait for the word that it is the same resident; under `after_week`, the day on which they open by themselves |
| `withdrawn` | how many are closed: the confirmation was removed, or, when nobody removed it (a restored backup brought the number), until it is confirmed |
| `confirmed` | how many are open, who said it and when |
| `open` | how many opened by themselves, a week after the change |

* The buttons follow `may_confirm` and `may_withdraw` alone. `why_not` is said in words in the row, and there is no button then.
* Nothing is drawn when no number was replaced or no bill is of the days before it, for whoever may not see it (403), and while residents get no
  bills (404). Whoever manages no residents, has not their page or keeps no bills does not ask. A reading that failed says so, with "try again".
* The word is given after a question: which number came instead of which, when and by whom, how many bills it opens and of which days, that the
  card's earlier inquiries open too while the watch week runs, and that it must not be given when the number passed to another person. The question
  opens on "cancel".
* After a write the row shows the answer itself, and the next write carries its revision. A card that changed in the meantime is read again, and
  the refusal is said.
* In the watch week the resident's card offered the same word in its own row. When the new row offers it, or says why not, the other one keeps the date
  only: one word, one button.

## Files

`frontend/src/customer-card/new-number.ts` (the row), `new-number-words.ts` (what it says), `api/resident-bills.ts` (the three routes),
`tenants/residents-card.ts`, `customer-card/card-view.ts`, the English words. The words of the setting and of the log came with the server.
