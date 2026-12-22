# CUSTOMER-TURNOVER-UI-2780 - the screen of one customer leaving a unit and the next one entering

One dialog, `<customer-turnover-dialog>`, for the server action of `CUSTOMER-TURNOVER-2780`. Built on `CUSTOMER-CARD-2780`; the button on the
customer card is that row's.

## 1. How it is used

```ts
import { mayTurnOver } from './turnover-access';      // small: draws the button or not
await import('./turnover-dialog');                    // the dialog, fetched when it is opened
html`<customer-turnover-dialog .open=${open} customerId=${who} unitId=${unitOrFloor} @done=${...} @close=${...}></customer-turnover-dialog>`
```

| | |
|---|---|
| `customerId` | who leaves |
| `unitId` | the unit that passes on; the floor's id (or the holding's) when a whole floor is held |
| `done` | after a save `{kind: 'saved', turnover}` and after an undo `{kind: 'undone', id}`. The dialog stays open and shows the result, so the opener only reads its data again |
| `close` | the person is finished |
| `mayTurnOver()` | true for whoever holds both sides: `tenants.manage`, `energy.manage` and `energy.bills`. The server decides again, by building and with the water permissions |

Opened again for a stay that already ended, the dialog shows what was done (the drafts and the undo), or, when the place was left empty, asks
only who enters.

## 2. What the person sees

1. **Choose.** The last day (yesterday) and the first day of the next customer (the day after, until it is changed); a new customer, one
   that exists, or an empty unit. Residents who are registered in the place and are nobody's are offered to the next customer.
2. **Preview.** The handover in one line, with the days that belong to nobody. Beside it what the leaving customer gets (the final bill,
   marked as a draft that a person issues; who is signed out of the app) and what the next one gets (accounts, from when, from which
   reading, who enters). Nothing was written yet.
3. **Approve.** What an undo does not bring back is said just above the approval. A blocker locks it and says what to do. What is missing
   needs its own confirmation, or is filled: a manual reading through the existing form of the meter, or a resident linked to one of the
   two customers; then the preview is asked again.
4. **Done.** The drafts with a link to each, the new accounts, and one undo as long as the server allows it.

The screen decides by `code` and shows `text`. A code it does not know shows its text and is handled as the general case: a blocker leads
back to the choices, a missing one needs the confirmation.

## 3. Rules kept

- The save sends the `plan` that was looked at. After `turnover_changed`, `turnover_blocked`, `turnover_missing`, `customer_same` or
  `request_reused` the reason stays on the screen above a new preview, and nothing that was confirmed before counts for it.
- One request id for one plan: a save without an answer is sent again as the same request.
- A refusal of a resident card's rule (`tenants_...`) shows its text; the choices stay.
- The second press of a double click on the preview key approves nothing.
- The search among customers runs on the screen: no name is part of an address.
- Nothing is cut and nothing scrolls on a desktop and a tablet (long lists turn pages); on a phone the dialog is the usual sheet.
- No new tab row. The one dropdown (which place, when the customer does not hold this one) follows the tab settings.

## 4. Existing parts that were used, and two small additions

`sw-dialog`, `sw-segmented`, `sw-field`, `sw-checkbox`, `sw-pager`, `sw-state-panel`, the residents' and the customer card's style sheets,
and `<customer-same-dialog>` for "is it the same customer?". Optional properties were added to the two manual reading forms, so they open on
the moment the server asks for; without them nothing changes:

- `<elec-reading-dialogs>`: `presetWhen`.
- `<water-meter-card>`: `readingAt` (the form opens with the card, and the card closes with it) and the event `reading-saved`.

`turnover-demo.ts` (invented people) is fetched only by the development server with `?mockup=turnover`; the browser specs answer from it.

## 5. Not built

- The button on the customer card (CUSTOMER-CARD-2780).
- `customer-create-dialog.ts` was not used for the next customer: it is filled with the mockup's data and reports only a name, a phone and
  a tax number. The same fields with the same words are in this dialog.
- `customer-same-dialog.ts` reads "today" from the mockup's fixtures, so they are fetched with it. It should get the day as a property.
- The names of unit types that an administrator writes (UNIT-TYPES-2780): the place is named by its built-in kind until both rows meet.
- Arabic and Russian texts.

