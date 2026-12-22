# CUSTOMER-TURNOVER-UI-2780 - the screen of one customer leaving a unit and the next one entering

One dialog, `<customer-turnover-dialog>`, for the server action of `CUSTOMER-TURNOVER-2780`. Built on `CUSTOMER-CARD-2780`; the button on the
customer card is that row's.

## 1. How it is used

Through `turnover.ts` of CUSTOMER-CARD-2780: `canTurnover()` draws the key or not, and `turnoverDialog({unitId, customerId, start, close})`
fetches the dialog when it is opened.

| | |
|---|---|
| `customerId` | who leaves |
| `unitId` | the unit that passes on; the floor's id (or the holding's) when a whole floor is held |
| `start` | optional `{name, phone, startsOn, kind, taxId, email}`: what another form already knows about who enters. Read once, when the dialog opens. With `startsOn` the last day is the day before it, unless the customer already left. An empty field keeps the usual start |
| `done` | after a save `{kind: 'saved', turnover}` and after an undo `{kind: 'undone', id}`. The dialog stays open and shows the result, so the opener only reads its data again. `turnover.next` is who entered (`{id, name}`), or null when it could not be found. A save is told once: when who entered is known, and at the latest when the dialog is closed |
| `close` | the person is finished |

Whoever does not hold both sides (`tenants.manage`, `energy.manage` and `energy.bills`) gets a sentence and no request is sent. The server
decides again, by building and with the water permissions.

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
   two customers; then the preview is asked again. An issued bill in the way is opened from here, and after it was cancelled the same choices
   are checked again; a paid one leaves only another day.
4. **Done.** The drafts with a link to each, the new accounts, and one undo as long as the server allows it. A turnover told late: the days of
   who entered that no automatic run makes (`opened[].by_hand`) are shown with a key that drafts a bill for exactly these days, through the
   existing new bill of the account.

Two customers in one unit: the form says which of them is replaced and who stays. A customer who holds the whole floor, opened from one of its
units: the dialog says that only the whole floor can pass on, and nothing is chosen for the person.

On a phone each step starts at its top, and while something is missing the way to it stands beside the locked key.

The screen decides by `code` and shows `text`. A code it does not know shows its text and is handled as the general case: a blocker leads
back to the choices, a missing one needs the confirmation.

## 3. Rules kept

- The save sends the `plan` that was looked at. After `turnover_changed`, `turnover_blocked`, `turnover_missing`, `customer_same` or
  `request_reused` the reason stays on the screen above a new preview, and nothing that was confirmed before counts for it.
- One request id for one plan: a save without an answer is sent again as the same request.
- A refusal of a resident card's rule (`tenants_...`) shows its text; the choices stay.
- The second press of a double click on the preview key approves nothing.
- The search among customers runs on the screen: no name is part of an address.
- Nothing scrolls on a desktop and a tablet (long lists turn pages); on a phone the dialog is the usual sheet. A name longer than its place is
  shortened at its end, also when its direction is not the screen's, and has its whole text as a title.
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
- The creation form of a customer was not used for the next customer: it creates at once, and here nothing may be saved before the approval.
  The same fields with the same words are in this dialog.
- No resident card is created for who enters. Cards that exist in the unit are linked; the form of a new resident goes on after the turnover.
- The names of unit types that an administrator writes (UNIT-TYPES-2780): the place is named by `placeText()` of the customer card, so it follows that function.
- Arabic and Russian texts.


## 6. CHANGELOG line (for the release)

### חדש - Added
- החלפת לקוח ביחידה (עם כרטיס הלקוח, כבוי כברירת מחדל): דייר או עסק יוצא, והבא נכנס, בפעולה אחת. לפני השמירה רואים מה יקרה: טיוטת החשבון הסופי, הקריאה שממנה הבא מתחיל, הימים שבין השניים, ומי מתנתק מהאפליקציה. מה שחסר נאמר ליד האישור, ואפשר לבטל כל עוד אף חשבון לא הופק. - A unit passes to the next customer (with the customer card, off by default): a resident or a business leaves and the next one enters, in one action. Before anything is saved you see what will happen: the draft of the final bill, the reading the next one starts from, the days between the two, and who is signed out of the app. What is missing is said beside the approval, and one undo is there as long as no bill was issued.

## 7. Tests

Run on 2026-12-22 on the development PC; the built frontend is the source of `0cd370793` (what came after it is one comment, tests and
documents).

| what | result |
|---|---|
| `tests/customer-turnover-2780.spec.ts`: every code of the contract, what is sent, every state; desktop, tablet and phone | 98 passed (69, 14 and 15). What is sent does not depend on the size, so those tests run on the desktop only (112 skipped) |
| `tests/unit-customer-turnover-2780.spec.ts` with 12 neighbouring unit specs (the customer card, unused exports, modal stack, tokens, menus, accessibility, readings, water billing, entry chunk, lazy tags) | 118 passed, 8 skipped |
| `tests/evidence-customer-turnover-2780.spec.ts` (54 pictures; it also checks that nothing scrolls on a desktop and a tablet) | 9 passed |
| `tests/electricity-readings.spec.ts`, desktop | 6 passed |
| `tests/unit-i18n-*` | 98 passed: 97 in one run, and the one that bundles the public pages, the TV board and the service worker alone with a longer limit (`--timeout=300000`); on the loaded PC it did not end within its 30 s |
| Type check of the application (`tsconfig.json`) | clean |
| Type check of the tests | the specs of this row are clean. One error in `tests/customer-card-wire.ts` (97), of CUSTOMER-CARD-2780. The whole `tsconfig.tests.json`: NOT_RUN to its end (over 10 minutes on the PC, waiting in the server's queue) |
| ESLint on the files of this row | clean |
| `tests/customer-card-on-2780.spec.ts`, `tests/customer-card-off-2780.spec.ts` | 42 tests, run with the turnover in the build; what fell on time was run again. With the switch off all pass. With it on two tests are red, one on the desktop and both on the tablet (see below); the way from the form of a new customer to the turnover: 3 passed, one in each size |
| Entry chunk budget, phone skip list | within the budget, clean |

Open, in files of CUSTOMER-CARD-2780, seen only now that the turnover is in the build:

- Desktop, the card of a company with several units: the line that says how to turn one of them over takes a row, so two units are on the first
  page and not three.
- Tablet: that test counts four rows, and the consumption chart of a person's card was not drawn within 5 s, twice, on a loaded PC. Not
  explained yet.


## 8. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CUSTOMER-TURNOVER-UI-2780", "title": "The screen of a unit passing from one customer to the next: choose, preview, approve, drafts and one undo", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TURNOVER-2780"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A preview in plain words before anything is saved; the final bill is marked as a draft that a person issues", "Every blocker, missing, permanent and undo code of the contract shows its sentence and what can be done; a code the screen does not know shows its sentence and breaks nothing", "Nothing scrolls on a desktop and a tablet; Hebrew and English, light and dark; whoever holds one side of the permissions only gets no request sent"],
 "requirement_ids": ["R-CUSTOMER-TURNOVER-UI-2780-1"], "test_ids": ["AT-CUSTOMER-TURNOVER-UI-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/customer-card/turnover-dialog.ts", "frontend/src/customer-card/turnover-logic.ts", "frontend/src/api/customer-turnover.ts", "docs/changes/CUSTOMER-TURNOVER-UI-2780.md"],
 "evidence": ["docs/design/evidence/CUSTOMER-TURNOVER-UI-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-TURNOVER-UI-2780-1", "requirement_ids": ["R-CUSTOMER-TURNOVER-UI-2780-1"], "task_ids": ["CUSTOMER-TURNOVER-UI-2780"],
 "title": "The turnover dialog against the server's contract: every code, every state, what is sent, three sizes", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-customer-turnover-2780.spec.ts", "npx playwright test tests/customer-turnover-2780.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
