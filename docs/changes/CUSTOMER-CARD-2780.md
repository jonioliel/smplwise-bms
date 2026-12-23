# CUSTOMER-CARD-2780 - one customer behind the bills, the units and the residents

Status: **approved for development by the owner on 2026-12-22; behind a switch that is off** (`customers.enabled`). While it is off every
screen is the screen of today: no new entry, no new request, no row filled in by the upgrade. Two things change also with the switch off:
the number of residents of a unit is no longer cut in a mixed building, and three choices in the form of a resident card have their titles (see
the CHANGELOG lines).

Owner, 2026-12-22: the electricity accounts, the residents' app and the residents' management are about the same people; everything
about one customer - apartment, unit or rented floor - must be seen together, and a customer created on either side exists on both.
Decided the same day: the customer is the **apartment or the company**, not each person (a couple is one customer with two contacts);
the name of a unit's type is free (apartment, shop, floor, storage, parking, a hotel's room and so on).

## 1. The mockup

`#/mockup/customer-card/<card|place|accounts|match|app>` (lazy chunk, one route line in `shell/sw-app.ts`, no menu entry), from the
product's own components with invented data (`src/customer-card/fixtures.ts`). Query: `who`, `unit`, `part`, `dlg=bills|same`,
`where=one|some|floor|none`, `step`, `page=home|bill|receipt`, `data=demo|worst|empty`.

1. **Customer card** (`card-view.ts`): what he holds and since when, bills, consumption, contacts, inquiries, entry. Wide: six panels;
   tablet: two at a time; phone: a hub and one part. Units he left are listed after the current ones.
2. **The ways in**: a place in the building (`place-view.ts`) and the electricity customers (`accounts-view.ts`).
3. **One creation form, two doors** (`create-dialog.ts`): from the bills it asks where the customer is (one unit, several, a whole
   floor, no unit) and offers whoever is registered there; from the residents an empty unit gets a customer and his first contact
   together, and in a unit with a customer the person joins him. The unit's meter is offered for a new account.
4. **"Is it the same customer?"** (`same-dialog.ts`) before a second customer with the same phone, tax number or name is saved.
5. **First matching** (`match-view.ts`): suggestions with the facts that agree; the sure ones can be approved together.
6. **The residents' app** (`app-view.ts`): the last bill, the consumption and the receipt, inside the existing payments tab.

A place is written as its own type and number everywhere. Because the type is free, no sentence assumes its grammatical gender.

**How it joins the screens of today** (owner, 2026-12-22: combine the new with what exists; nothing that exists is lost or built twice):

- *Electricity, customers*: the page of today with the same sheet (`electricity/styles.ts`), tabs, search, key and cards. Added to a
  card: the unit and what is left to pay; added to the page: the filters "in debt" and "no unit", the matching key, and pages of cards
  instead of a page that scrolls.
- *The customer's side sheet of today* (name, number, tax number, address, phone, e-mail, notes, accounts, last bills, save, delete) stays
  as the form behind "edit"; the card is the wider view around it.
- *Residents*: the tree, the building picture and the people of a unit stay; above the people comes the unit's customer.
- *Meters*: every meter of a customer or a unit is a link to the one page of that meter (the meter-control row). No live value, graph or
  calibration is drawn here again.
- *Unit types* (UNIT-TYPES-2780): the same words and the same icon for each type; a whole floor, a storage room and a parking space are
  not a door. The eight lines of `components/icon-paths.ts` are that branch's own, so the two branches merge as one.

**One source of the mockup's data**: `fixtures.ts` keeps the plan of the building and the customers with what they hold; who is in a unit,
the colours of the picture, the counts of the tree, the vacancies and the proposals are all read from them
(`unitCustomer`, `reachOf`, `floorsOf`, `proposalsOf`). The unit test goes over every unit and every holding.

**A private identity number** is never on the card: it is only in the form of whoever may edit the customer. The number of a business is
shown. The server does the same (`tax_id` is absent for a reader who may not edit a private customer).

`frontend/tests/evidence-customer-card-today-2780.spec.ts` takes the "today" half of each pair from the real screens with the same
invented customers (`00a` customers, `00b` the side sheet, `00c` residents of a unit); the other half is `05`, `01` and `03`.

## 2. The server base

- **Migration 0263** (`customers`, `customer_holdings`, `customer_contacts`, `customer_not_same`); additive, no existing table changes. The numbers follow the order
  of release (it was 0261 before the meters went first): on this branch alone 0261 and 0262 are missing, so the test of an unbroken sequence
  (`test_migration_numbers_2750.py`) waits for the merge.
- **`services/customers.py`**, `routers/customers.py`, `wire/customers.py`: `GET/POST /customers`, `GET/PATCH /customers/{id}`,
  `POST .../billing`, `POST/PATCH .../holdings`, `POST/DELETE .../contacts`, `GET/POST /customers/suggestions`.
- **The customer number** comes with the first account: until then the customer has a row of his own and no number;
  `POST .../billing` makes the billing customer. From then on the name and the details live only in `energy_customers`, so a change on
  either screen is the same change. An issued bill keeps its sealed copy.
- **One customer at a time in a place.** A whole floor covers its units, also one added later. Two in one place only with `together`.
- **A new tenant and the one before him**: a stay has a first and a last day; the bills stay with the customer they were issued to.
  An unknown first day is stored as unknown, and then no bill may be shown to a resident of that place. Showing bills in the
  residents' app is not part of this row; the rule is written and tested in `src/customer-card/model.ts` (`billsSeenBy`: his customer,
  and a period that starts on or after his first day).
- **A write of several steps** (a customer with his places and people, several answers together) is saved whole or not at all; the
  permissions are asked first, so that a denial stays in the log.
- **Permissions**: nothing new. The part of the residents follows `tenants.*` of each building (another building's part is only
  "there is more"); the billing part follows `energy.*` of the installation. Editing the details of a customer with a number needs
  `energy.manage`, as on the electricity screen.
- **Page access**: `/customers` serves the residents page and the electricity and water customers pages (`page_routes.json`).
- **Audit**: `customers.*` rows with the customer's id and field names, never a name or a number.
- **Privacy**: a purged resident leaves his customer; a private customer without a number goes with his last resident. The details of a
  billing customer stay with the bills.
- **Backup**: the four tables travel with the residents' tables; an older archive keeps the current rows.
- **A backup from before the customers, restored over customers that exist** (`services/customer_restore.py`, three calls in
  `backup.restore`): the billing customers, the units and the residents are then the archive's. What a customer points at and is not there
  any more is taken off - the billing customer, a stay in a unit or floor, a contact, an answer of the matching - with one audit row,
  `customers.restore.after`, that holds four counts and nothing else. His name and details, which lived in the billing customer, stay with
  him; they stay the bills' side's, so the building's manager is not shown what he was not shown before. The card says that the bills are
  not in the backup that was restored and offers the matching (`bills_lost` of `/parts`, `customers.bills_lost_at`), until he has a billing
  customer again. An inquiry is linked through its resident and its unit, so nothing of it is stored on the customer. A turnover and the days
  of an account are settings, and come back or go with the archive's settings.
- **A backup that is merged** (`leave_out`): when the billing customer of an archived customer belongs to another customer by now, the archived one
  stays out with his units and his people. Without it his units pointed at nobody and the whole merge was refused, with nothing restored.

## 3. The product (switch on)

| Screen | What is added |
|---|---|
| `#/infra/electricity/customers` | every customer of the bills with his place and what he owes, customers without an account, the way to the matching |
| `#/infra/electricity/customers/<billing customer id>`, `.../card/<customer id>` without an account | the customer card; `?edit=1` opens the form of before over it, with every field and action it had: what it saves is on the card at once, and removing the customer goes back to the list |
| `#/infra/electricity/customers/match` | the first matching of the customers that exist |
| `#/infra/electricity/customers/new`, `#/infra/water/customers/new` | the form of a new customer: who, where, whoever is registered there, an account on the meters of the place; a taken unit says who is there, and choosing it goes on in the turnover |
| `#/infra/electricity/accounts/new?customer=<billing customer id>` | the wizard starts with that customer |
| `#/tenants/residents` | the unit's customer over its residents; the customer's name in the list of units; `?building=&unit=&card=` opens a place; `.../customer/<customer id>` is the card |
| the form of a new resident | every field of today, and the customer behind him: joining the one of the unit, or a first one; another customer in his place goes on in the turnover |
| `#/tenants/inquiries?inquiry=<id>` | opens one inquiry |
| the residents settings | the switch, for whoever may configure the system |

- **The contract of the two doors** is `docs/changes/CUSTOMER-TWO-DOORS-2780.md`; the screens use it only through `customer-card/doors.ts`
  and `door-source.ts`. "Is it the same customer?" is asked around every save that can make a second customer, the account wizard included.
- **"Late"** is only by a stored due date; a bill without one is "to pay". Committee charges are read-only, for the days he held the
  place, and only for whoever may see the payments of that building. Inquiries are of his contacts, or of the unit while he held it.
- **Replacing the customer of a unit** is CUSTOMER-TURNOVER-2780 (server) and CUSTOMER-TURNOVER-UI-2780 (the window, fetched when it is opened,
  `turnover.ts`). Its key is for whoever manages the residents, the accounts and the bills: in the card with one unit, else from the unit, and
  the title row of the units says so. The form of a
  new resident never ends a customer: "a new customer instead" opens the same dialog with the name, the phone and the date that were typed.
  Closing it returns to the form as it was; after it saved, the form says so and the resident's card is still to be created, unless he has one
  in the unit already. The form of a new customer opens it too, with everything
  that was typed: the units of the floor that are taken on the chosen day carry the name of their customer (one `preview` of the whole floor), so
  nobody fills in a form that would be refused; after it saved, the card of whoever came in opens.
- **A unit that several customers share** shows all of them, each with the way to his card and, for whoever may, his own key to replace him.
- **Permissions of the pages**: the inquiries on the card are a line of another area (`LEFT_OUT` in `test_page_routes_2770.py`); the customers
  pages ask for no new permission.
- **From a meter to its consumption**: the card draws the consumption of each meter (a day, a month, a year) and leads to the full consumption
  on the one page of that meter (`&part=use`).
- **A meter counts for each customer only in his own days** (`starts_on`, `ends_on` of a meter in `GET /customers/{id}/parts`). The chart asks
  the meter from the first midnight of those days to the last one, where the building is, so a month of a turnover is split between the two.
  A meter that ended says until when and has no way to its page, whose values belong to whoever came after. A meter that counted in two periods
  has a row for each (`askedOf` in `customer-card/model.ts`).
- **Initials** are those of the whole product (`components/avatar-initials.ts`); a business has the building. With the switch off the list
  keeps its two letters of today.
- **The way back**: the part that is open on a phone, and the tab on a tablet, are in the address (`?part=`), so Back goes from a part to the
  card and only then to the list, and whoever comes back from a bill is where he was. The list keeps its page, filter and search while a
  customer is open, in the memory of the page and never in the address: what is typed there is a name.
- **The focus** follows whoever works with a keyboard or a screen reader: from a part to the way back and again to its line, to the next
  pair after a matching, to the step of the form on a phone (which says its number), and to the first field that stops a save, with the reason
  beside it. Every box of the people of a customer is named after its person, and shows again what the server refused.
- **Long figures**: an eight-figure amount takes room from its neighbours or goes to the next line; it is never cut and never hides a name.
- **Tab rows** (the parts of the card on a tablet, the groups of the matching) follow the tab settings of the system.
- **Hebrew kept on purpose** (`docs/i18n/EN_RATCHET.json`, `keptTotal` 953 -> 960, a raise to review): six names of the three new tab rows in
  `i18n/nav-labels.ts`, a table that holds the four languages side by side, and one matcher of a company's legal suffix in
  `customer-card/model.ts`. Every one of them has its reason in the source; no text of a screen is outside the catalogues. At a merge with
  another row that raised the count, the number is the merged one.
- **`unit_name`** (UNIT-TYPES-2780): `placeText()` in `customer-card/words.ts` is the one place to take it from.

## 4. Not built

There is no entry (access) part and no messages part in the card yet; what a resident sees in the residents' app is the version after. Also not
built: the file import through the same path, following a unit that is merged into another, Arabic and Russian texts.

## 5. Tests

- `smplwise_vms/backend/tests/test_customers_2780.py` (committed before the code: 31 of 32 failed).
- `smplwise_vms/backend/tests/test_customer_parts_2780.py`: the bills, consumption, charges and inquiries of the card by permission and by days.
- `smplwise_vms/backend/tests/test_customer_restore_2790.py`: a backup of 2.76, 2.77 and 2.78 restored over customers that exist; every screen
  opens, what is gone is unlinked and counted, his details stay, and a form that was open before the restore is refused.
  PC, 2026-12-23: 12 passed at `83a8b36d7`; the nine of them that run for every version all failed on the code before the correction.
  A merge with a billing customer that changed hands: PC, 2026-12-23, failed before the correction (a foreign key error) and passed after it, with
  the merge test that was there (2 passed).
- `frontend/tests/customer-card-off-2780.spec.ts`: with the switch off the customers, the wizard, the residents and the inquiries are as today.
- `frontend/tests/customer-card-on-2780.spec.ts`: with it on the customers, the card, the form of before, the first matching, a new customer,
  a taken unit and the way to the turnover and back, the days of each customer on one meter, a unit two customers share and the switch in the settings, on the real screens; the pictures of them with `SW_EVIDENCE=1`. Three of its tests
  were written red (server, `ff7436e81`: 7 failed, 2 passed) for what the standing check of the merged branch found missing against 2.77: the
  card after its form saved, the way back after a customer was removed, and the details in a row of the list on a phone.
- `frontend/tests/customer-card-care-2780.spec.ts`: Back and the focus, the list as it was left, why a form does not save, the names of the
  boxes, a refusal that is seen, an eight-figure amount at 360 and 768 pixels, a customer with a one-letter name and nothing else, and the card after a
  restore that lost his bills.
- `frontend/tests/unit-customer-card-2780.spec.ts`: the rules of `model.ts`, the names of places, the lazy mockup.
- `frontend/tests/evidence-customer-card-mockup-2780.spec.ts` (`SW_EVIDENCE=1`): the pictures of the mockup and, on each of them, that nothing is cut; demo, worst-case and empty data. `evidence-customer-card-today-2780.spec.ts`: the real
  screens, today and with the switch on, with the same customers and the same figures.
- `docs/design/evidence/CUSTOMER-CARD-2780/`: 25 pictures of the real screens at `112d0b186` in three sizes, with invented customers (the card, a
  customer who left, the list, a new customer, a taken unit, the first matching, the residents, a second person in a unit).

### Results (test server, 2026-12-23)

| Part | Commit | Result |
| --- | --- | --- |
| Server: customers, parts, doors, turnover, page routes, residents, backup, restore, migrations (22 files) | `8e18f00d5` | 480 passed (16 of them ran twice), 3 failed: the sequence of the migrations, until 0261 and 0262 are merged |
| `test_customer_restore_2790.py`, the two merge tests (PC) | `8f6d6b727` | 2 passed |
| `unit-*` of the card, the turnover, the tabs, the names and the English | `8e18f00d5` | 72 passed |
| `unit-*` of the forms, the residents, the tabs and the page access that were there | `8f6d6b727` | 58 passed |
| `customer-card-care-2780.spec.ts`, three sizes | `8f6d6b727` | 33 passed, 3 for other sizes |
| `evidence-tenants-residents-2690.spec.ts`, three sizes | `8f6d6b727` | 51 passed |
| `page-access-screen-2770.spec.ts`, desktop and phone | `8f6d6b727` | 46 passed |
| `electricity-accounts`, `-bills`, `-meters`, `layout-electricity` (four widths), three sizes | `8f6d6b727` | 186 passed, 9 skipped |
| Types of the app and the tests, eslint, build; ruff, wire check, design ratchet, i18n, keys, lazy tags, unused exports, bundle budget | `112d0b186` | pass |
| `customer-card-on-2780.spec.ts`, three sizes, Hebrew, English and dark | `112d0b186` | 102 passed, 6 for other sizes |
| `customer-card-off-2780.spec.ts`, three sizes | `112d0b186` | 12 passed |
| `evidence-customer-card-today-2780.spec.ts`, three sizes, Hebrew and English | `112d0b186` | 21 passed |

Not run on this branch: the server tests again after `8e18f00d5` (`backup.restore` and `customer_restore.py` changed in `8f6d6b727`; they run on
`pilot/CUSTOMERS-2790` and on the merged branch), `customer-turnover-2780.spec.ts` and the restore tests of the meters beside those of the customers (both run on
`pilot/CUSTOMERS-2790`), the pictures of the mockup after the last changes, the meter page opened from the card (it is not on this branch).

### Pixel baselines

Not refreshed here. May change also with the switch off: the residents screen of a mixed building (the count of a unit comes first), the form of a
resident (three titles) and the Tenant Relations settings page (one more switch).

## CHANGELOG lines (for the release)

### חדש - Added
- כרטיס לקוח (כבוי כברירת מחדל): כל מה שקשור ללקוח אחד במקום אחד, היחידות שלו, אנשי הקשר, החשבונות, הצריכה והפניות, עם קישורים מהחשמל, מהמים וממסך הדיירים. לקוח חדש מהחשבונות או מהדיירים נשמר פעם אחת ומופיע בשני הצדדים. ההפעלה היא בהגדרות קשרי הדיירים, וכיבוי מחזיר את המסכים של קודם בלי לאבד נתונים. - Customer card (off by default): everything about one customer in one place - the units, contacts, bills, consumption and inquiries, with links from the electricity, the water and the residents screens. A customer made from the bills or from the residents is saved once and is on both sides. It is turned on in the Tenant Relations settings; turning it off brings the previous screens back and loses no data.

### תוקן - Fixed
- כרטיס דייר, עריכה ויצירה (קשרי דיירים): לשלוש בחירות יש עכשיו כותרת: "תפקיד", "שפת ההודעות" ו"הסכמה לוואטסאפ". - The form of a resident card (Tenant Relations): three choices now have their titles: "Role", "Message language" and "WhatsApp consent".
- דיירים ועסקים, רשימת היחידות של הקומה (קשרי דיירים): בבניין מעורב מספר הדיירים והעסקים ביחידה מוצג ראשון ותמיד נראה. קודם הכותרת נחתכה, ודווקא המספר נעלם. - Residents, the list of a floor's units (Tenant Relations): in a mixed building the number of residents and businesses of a unit comes first and is always shown. Before, the heading was cut and the number was the part that disappeared.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CUSTOMER-CARD-2780", "title": "One customer behind the bills, the units and the residents: the customer card, the first matching, one creation form (off by default)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["PAGE-ACCESS-2770"], "chapters": [], "screens": ["#/infra/electricity/customers", "#/infra/electricity/customers/match", "#/infra/electricity/customers/new", "#/infra/water/customers/new", "#/tenants/residents", "#/system/tenants", "#/mockup/customer-card"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["A mockup outside the menu, lazy, from the product's components, with invented data: the customer card, the ways in, one creation form with two doors, the same-customer question, the first matching, the residents' app; desktop, tablet and phone; Hebrew and English; nothing cut", "The server base behind customers.enabled (off): one customer at a time in a place, one copy of the details, nothing linked without an answer, permissions of both sides, audit, erasure, backup", "The real screens behind the same switch: the card with his units, people, bills, consumption and inquiries, the list, the form of before, the matching, the new customer from both sides; with the switch off the screens are as they were", "A backup from before the customers, restored over customers that exist, leaves no customer without a name or pointing at what is gone"],
 "requirement_ids": ["R-CUSTOMER-CARD-2780-1", "R-CUSTOMER-CARD-2780-2", "R-CUSTOMER-CARD-2780-3"], "test_ids": ["AT-CUSTOMER-CARD-2780-1", "AT-CUSTOMER-CARD-2780-2", "AT-CUSTOMER-CARD-2780-3"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/customer-card/*", "smplwise_vms/backend/smplwise/migrations/0263_customers.sql", "smplwise_vms/backend/smplwise/services/customers.py", "smplwise_vms/backend/smplwise/services/customer_parts.py", "smplwise_vms/backend/smplwise/services/customer_restore.py", "smplwise_vms/backend/smplwise/routers/customers.py", "smplwise_vms/backend/smplwise/routers/customer_parts.py", "docs/changes/CUSTOMER-CARD-2780.md"],
 "evidence": ["docs/design/evidence/CUSTOMER-CARD-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-CARD-2780-1", "requirement_ids": ["R-CUSTOMER-CARD-2780-1"], "task_ids": ["CUSTOMER-CARD-2780"],
 "title": "Customer card mockup: a resident sees only his own bills, one customer is recognised, a place has its own type and number", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-customer-card-2780.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22. On the branch, test server, 2026-12-23: passed at 8e18f00d5, in a run of 72 unit tests. To run on the merged branch.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-CUSTOMER-CARD-2780-2", "requirement_ids": ["R-CUSTOMER-CARD-2780-2"], "task_ids": ["CUSTOMER-CARD-2780"],
 "title": "Customers on the server: permissions of both sides, periods, one copy of the details, the first matching, erasure, backup", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customers_2780.py smplwise_vms/backend/tests/test_customer_parts_2780.py smplwise_vms/backend/tests/test_customer_restore_2790.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22. On the branch, test server, 2026-12-23: passed at 8e18f00d5; the two merge tests of the restore passed on the PC at 8f6d6b727. To run on the merged branch.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-CUSTOMER-CARD-2780-3", "requirement_ids": ["R-CUSTOMER-CARD-2780-3"], "task_ids": ["CUSTOMER-CARD-2780"],
 "title": "Customer card on the real screens: with the switch on, with it off, and the way through it with Back, a keyboard and long values", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "SW_BASE_URL of its preview"],
 "procedure": ["npx playwright test tests/customer-card-on-2780.spec.ts tests/customer-card-off-2780.spec.ts tests/customer-card-care-2780.spec.ts --workers=2"],
 "expected": "All tests pass on desktop, tablet and phone, in Hebrew and English, light and dark", "status": "NOT_RUN", "notes": "Registered 2026-12-23. On the branch, test server, 2026-12-23: on 102 passed and off 12 passed at 112d0b186, care 33 passed at 8f6d6b727. To run on the merged branch.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
