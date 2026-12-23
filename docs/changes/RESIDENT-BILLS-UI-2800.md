# RESIDENT-BILLS-UI-2800 - a resident's electricity and water bills on the residents' page (version 2.80)

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-UI-2800`, cut from `origin/pilot/TRUE-RESULTS-2780` at `30d209329` |
| Server | `pilot/RESIDENT-BILLS-2790` (`docs/changes/RESIDENT-BILLS-2790.md`): the routes, who sees which bill, the file, the report. Merged here up to `b5c93cdfc`, with the 2.79.0 version commit (`30aaeb8e3`) under it |
| Status | the owner approved the screens on 23.12; nothing appears on an installation until the server's setting is on |
| Data | every bill, name and number in the tests and pictures is invented |

## What the resident sees

* **Home**: a card "Electricity and water" with what is to pay, by when, and a bill that was corrected; one press opens the bill. When
  everything is paid it shows the newest bill of each kind.
* **The payments tab**: the same card above the committee's rows. The bar at the bottom already holds its five tabs, so the bills are not
  a tab of their own; when the committee keeps no payments on the page, the card is the whole tab.
* **One bill**: the amount and the last day to pay, "I paid" (tells the management and nothing more), the file, and the details: period,
  previous and current reading, consumption, each line as quantity x price, VAT, total, number.
* **A paid bill** carries the management's confirmation: when, how much, how and in whose name. It says that it is not a tax invoice.
* **All bills**: to pay now, days that were not billed yet, and the previous ones twelve at a time.
* **My consumption**: for each kind the last whole month and how it compares with the month before it, the months as bars (solid: billed;
  outlined: not billed yet), and a press on a bar tells its month. Two months are compared only when both were measured on every day.
* **Corrected after it was paid**: what was paid and when, the right amount, and that nothing is to pay for now. No "I paid" there.

The page collects no money and has no pay button.

**How to pay** (`how_to_pay`, sent only with a bill that is to pay): a card on the opened bill with what the management filled - payee, bank,
branch, account, payment site, phone - and then its own words with their lines. It is shown as it was written, not translated. The site is a
link only when its address is https, it is named by its host, and it opens outside the page without a referrer (`noticeLink`, the page's one
way to make a link). Nothing of it is on a paid bill, on one corrected after it was paid, or on one with nothing to pay.

**The units** (`places`, never empty): `{id, name, kind}` on a bill, on days not billed yet and on a consumption; two or more when one account
counts several units of the same person. Up to three are written by name ("Apartment 5 and Parking 12"), from four on the first two and how
many more. An opened bill always says its unit; the lists do for a person of more than one unit (the page's head says the unit of whoever
has one). He may pick one unit, and a bill of two is found under each. A unit is its `id`: two units may carry one name.

## What the office sees

* **How to pay** (settings of the bills, business details, `electricity/how-to-pay.ts`): the same seven fields, all optional, edited by whoever may
  edit these settings and read by whoever keeps the bills. A save sends them only when one of them changed, and the screen says who changed
  them last and when. The link is refused beside its field unless it is an https address of a named site: no name before the site, no
  spaces, up to 200 characters - the rule of the residents' page, so what is saved is shown.
* **Over the list of the bills**, electricity and water (`customer-card/resident-bills-desk.ts`): what residents reported as paid, the oldest first,
  each confirmed or refused after a question. Confirming is the bill's own paid mark (`POST .../paid`) on the day of the report; refusing is
  `POST /resident-bills/{kind}/{id}/decline`. Under it, closed: the bills no resident is shown because nobody can say which of his units
  they are of, with the reason and a link to each meter that needs its unit. Nothing waits: nothing is drawn.
* **Residents' settings**: how many days after leaving a resident still sees his bills (`bills.days_after_leaving`, 0 to 180, 0 by default).

All of it is drawn only where the residents' module and the customer card are both on (`residentBillsOn`); elsewhere the screens are as they
were and nothing is asked of the server.

## States

| state | what is drawn |
|---|---|
| the module is off, or the person gets no bills (the gate's uniform 404) | nothing: the page as it was; no part is loaded |
| the gate does not answer | home: a retry row only on a phone that knows there are bills; the payments tab: always |
| no connection | one line, only on a phone that knows there are bills. Of the bills themselves nothing is saved, only that there are some |
| no bill was issued yet | the card says when the first one appears |
| a bill that was cancelled or replaced since the list was read | "This bill is no longer available", and the list is read again |
| a stay that is over | the bills of the stay, from which day until which day; nothing is said to be on its way |
| a number, a day or a sum that did not come or cannot be read | "No data", or no row; never a zero, `NaN` or an empty date |
| a bill of zero, or one that gives money back | "Nothing to pay"; no "I paid" and nothing about how to pay |
| the gate has no consumption for the person | the consumption screen says that there is none yet |
| the residents' app | the file is offered in a browser only: the app keeps no file of the page |

## Rules the code keeps

* What is in memory belongs to one person: the page's generation and the device. Every answer checks it before it is used, and a sign-out
  empties it at once (RESIDENT-SAME-PERSON-2780). Leaving the tab closes the open bill and lets the file's address go.
* Totals are written as the gate sent them; the page adds nothing up.
* Only `application/pdf` is handed to the browser as a file, under a name made of the bill's number.
* The part's own rules are one constructable sheet made of the page's tokens. A bar's height is a step (`data-h`), since no element may
  carry a style.

## What the page loads

The bills are a part of their own (`bills`, ceiling 10 KiB gzip), loaded only after the gate answered that this person has bills. To make
room without raising the entry's ceiling (45,056 B when this row began; the 2.79 train has 46,080 B since, which this row does not need), the download page (`/<prefix>/d`) became a part of its own (`download-page`, ceiling
8 KiB): nobody who opens the residents' page needs it. Weight, gzip:

| | before | now |
|---|---|---|
| the entry (js + css) | 45,028 | 41,278 |
| `bills` | - | 10,007 |
| `download-page` | in the entry | 5,167 |
| `lang-ar` / `lang-ru` | 10,857 / 11,677 | 12,343 / 13,223 |

## Files

`frontend/src/resident/`: `section-bills.ts` (in the entry: asks, the card's place, the states without the part), `bills.ts` and
`bills-logic.ts` (the part), `section-download.ts` (in the entry: the download page's address), `download-page.ts` (unchanged but for its
mount), `section-payments.ts` (three lines), `dom.ts` (`saveFile`), `api.ts` (types), `lang-ar.ts`, `lang-ru.ts`.

`frontend/src/`: `api/resident-bills.ts`, `customer-card/resident-bills-desk.ts`, `customer-card/switch.ts`, `electricity/how-to-pay.ts`, `electricity/elec-settings.ts`,
`electricity/elec-bills-list.ts`, `screens/water/page-bills.ts`, `api/electricity-billing.ts` and its mock, the words in `i18n/`.

## Tests

Each part was red first (`d343efc46`, `5a02fece8`, `11c5cb052`, `c8bbed07c`, `441d0e3e5`). Results of 23.12, invented data only:

| what | where | result |
|---|---|---|
| `playwright.resident-bills.config.ts`: the built page on two phones, a tablet and a desktop, four languages, dark, the worst case at 200% | PC, on the merged code | 52 passed, 4 skipped ("today", needs `SW_BILLS_TODAY`); after the last fix the states and both worst cases on the four, 12 passed; on the last code (`2d49f82a8`) the smallest phone and the desktop, 26 passed, 2 skipped |
| `resident-bills-desk-2800`, `how-to-pay-2800`, the billing settings of `electricity-accounts` (desktop, tablet, mobile) | PC | 30 passed |
| the same desk over the water bills, in the whole app (dev server, three sizes) | PC | 3 passed |
| the unit specs of the residents' page, the residents' module, the customers, electricity, water and i18n, with this row's 42 and 4 | PC, on the last code | 630 passed, 1 skipped (no built operator bundle here) |
| the neighbours on the built page: `resident`, `lang`, `same-person`, `frame-redraw`, `inbox` | PC, on the last code | 60, 18, 12, 12 and 12 passed |
| the four of the committee | PC, on the last code | 39, 6, 27 and 15 passed |
| types: the app, and the test files of this branch with all they import | PC, on the last code | no error |
| lint of the 33 files this branch changed | PC | 0 errors |
| design ratchet, unused exports, i18n keys | PC, on the last code | no count above its baseline; no new unused export; none of the 20 keys that lack an English text is of this row |

What the server does (who sees which bill, the file, the report, how to pay, the hidden bills) is tested on its own branch.

## Open

* A changed account number or payment link is logged and named on the settings screen; nobody is asked to confirm it a second time.
* How to pay is not printed on the bill's paper: the paper keeps its own fixed note.
* A bill's file inside the Android app needs a change of the app (the owner approved it for the app's next version).

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "RESIDENT-BILLS-UI-2800", "title": "A resident's electricity and water bills on the residents' page: the card, one bill, all bills, consumption by month", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-2790", "RESIDENT-SAME-PERSON-2780"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A resident who has bills sees what is to pay and by when on the home screen, opens a bill with its readings, lines and file, and sees the consumption month by month; whoever has none sees the page as it was", "A bill corrected after it was paid says what was paid, the right amount, and asks for nothing", "A bill that is not paid says how to pay as the management wrote it, and the settings say who changed it last", "The office confirms or refuses a payment a resident reported, and sees which bills no resident is shown and why", "The bills are loaded only for whoever has some; the page's first load stays under 45,056 B gzip", "Nothing of a bill is saved on the phone or drawn for the next person on it"],
 "requirement_ids": ["R-RESIDENT-BILLS-UI-2800-1", "R-RESIDENT-BILLS-UI-2800-2", "R-RESIDENT-BILLS-UI-2800-3"], "test_ids": ["AT-RESIDENT-BILLS-UI-2800-1", "AT-RESIDENT-BILLS-UI-2800-2", "AT-RESIDENT-BILLS-UI-2800-3"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/resident/bills.ts", "frontend/src/resident/bills-logic.ts", "frontend/src/resident/section-bills.ts", "frontend/src/resident/section-download.ts", "frontend/src/electricity/how-to-pay.ts", "frontend/src/customer-card/resident-bills-desk.ts", "docs/changes/RESIDENT-BILLS-UI-2800.md"],
 "evidence": ["docs/design/evidence/RESIDENT-BILLS-UI-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BILLS-UI-2800-1", "requirement_ids": ["R-RESIDENT-BILLS-UI-2800-1"], "task_ids": ["RESIDENT-BILLS-UI-2800"],
 "title": "The residents' bills on the page: what is to pay, one bill, the list, the consumption, every state, the change of person, the parts' weight", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "npm run build:resident"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-resident-bills-2800.spec.ts tests/unit-resident-2690.spec.ts tests/unit-resident-lang-2750.spec.ts tests/unit-resident-same-person-2780.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-RESIDENT-BILLS-UI-2800-2", "requirement_ids": ["R-RESIDENT-BILLS-UI-2800-2"], "task_ids": ["RESIDENT-BILLS-UI-2800"],
 "title": "The built page with bills on four sizes, in four languages, light and dark, with the worst realistic data, under the gate's headers", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "npm run build:resident"],
 "procedure": ["npx playwright test -c playwright.resident-bills.config.ts --workers=1"],
 "expected": "All tests pass (\"today\" is skipped without SW_BILLS_TODAY)", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": ["docs/design/evidence/RESIDENT-BILLS-UI-2800/"], "executed_at": null}
```

```json
{"id": "AT-RESIDENT-BILLS-UI-2800-3", "requirement_ids": ["R-RESIDENT-BILLS-UI-2800-3"], "task_ids": ["RESIDENT-BILLS-UI-2800"],
 "title": "The office's side: how to pay in the settings, the payments residents reported, the bills no resident is shown", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "the Vite dev server (SW_BASE_URL)"],
 "procedure": ["npx playwright test tests/how-to-pay-2800.spec.ts tests/resident-bills-desk-2800.spec.ts --project=desktop --project=tablet --project=mobile", "npx playwright test -c playwright.unit.config.ts tests/unit-how-to-pay-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
