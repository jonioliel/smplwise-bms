# RESIDENT-BILLS-2790 - a resident's electricity and water bills in the residents' app (server)

## State and next step

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-2790`, from `pilot/CUSTOMER-CARD-2780` (`431c552f0`, merged at `e72a7ffa4`), with `pilot/CUSTOMER-TURNOVER-2780` (`7bdf2514a`, at `5fbf2d4e5`) and `pilot/CUSTOMER-FIXUPS-2790` (`7a7d02da2`, at `ccd2bc310`); the 2.79 train merged at `71412b244`, its version commit (`30aaeb8e3`) at `c95074b25`, and `pilot/BILL-CORRECT-CUSTOMER-2800-ONLY` (`074a0f5c2`, the same change as here) at `bbd818457`, `pilot/BILL-CORRECT-CUSTOMER-2800-DETAILS` (`f29619916`) at `d01ceac08`; target version 2.80 (the row keeps its name) |
| Commits | contract `cd1e20cd4`; red tests `4ce5d7f30`; code `f43e74fdf`; red tests of water and its file `574ef3e6d`, code `01e0c8d19`; one place in two contracts `aafd2f449`; a corrected paid bill and unbilled days: red tests `45b4ebc72`, code `46cc6823d`; readings, what was paid, the last day: red tests `f243ea6ad`, code `f16967807`; the mount beside the residents' requests `6dd2969ec`; whose days and place, and a new number: red tests `e56ea7f34` and `3d12ea27a`, code `58b799b0b`; the last day of a mark: red test `4435ae6d4`, code `7839f6c25`; who is told about the mark: red tests `6a7d790a3`, code `2212c16c8`; the unit of a bill: contract `40e3f7445`, red tests `1f1bb107b`, code `89021737c`, two homes `74fbe6ca8` and `63e564789`; an account that changed hands: red tests `50da2a2dc`, code `f1ccb1877`, one function `ba594378c`; the unit held on the days of a bill, closing after leaving, how to pay, whose a correction is: contract `01f9920c3`, red tests `1462e64bf`, code `93bbdeede`, words `97dbebd7d`; a contact that a merge adds again: red tests `069d20e50`, code `387455f7e`; limits of a person: red tests `3f9d005cb`, code `2d1bf8d01`; one rule for the past of an account `d3c2e7538` |
| Status | server only, off by default; the switch stays off for the installations until the review of the final head. What ran on it, and what did not: the table under Tests |
| Data | no migration: a report is an event of the bill's own log |
| Next step | an independent review of this branch; the residents' screens are RESIDENT-BILLS-UI-2800; the tab of the customer card (section "The tab of the customer card") waits to be assigned |

## The rules

1. **Off until the installation turns it on.** `bills.enabled` (Tenant Relations settings, group Payments; the system administrator; not
   per building, as billing is not split by building). It works only on top of `customers.enabled` and of the module.
2. **Only a person marked "receives bills"** (`sees_bills`) at a customer that has a billing customer, and only that customer's bills.
   Marking a person so asks for `energy.bills` besides the right to edit the contact; taking the mark away does not.
   The mark belongs to the number it was given for: a new number on the card ends it, in the same transaction, and whoever keeps the bills marks
   the person again. The same number written otherwise changes nothing; a confirmation that it is the same person does not bring the mark back.
   The card says whether it is marked (`TenantCardDetail.sees_bills`, the management's only), and the editor says so before a new number is saved.
   Whoever does not see bills is not told who receives them (null, the customer card's own rule); the editor then says only what the rule is.
3. **Only issued bills** (issued, sent, paid). A draft and a cancelled bill do not exist here.
4. **Only a bill whose whole period is inside the stay.** The stay begins on the later of the customer's entry to a place and the person's
   own first day there (the date on the card, else the day the card was made - the payments tab's rule), and ends on the earliest of the
   customer's exit, the one on the card and the mark's own last day (`customer_contacts.bills_until`, CUSTOMER-TURNOVER-2780; included). A place
   nobody dated opens nothing.
   **The mark never opens more than the days and the places the person shared with the customer**, whatever it still says: the card has to be of
   the place (its home unit or an extra unit). The gate works this out by itself on every request.
   A unit that was merged into another is the unit it became, and two periods of one place that follow each other are one stay.
   A new number on the card may be another person's: the days until it was written stay closed until another manager confirms that it is the same
   person. The other history of a card opens by itself after its watch week; bills do not.
   **Every bill a resident sees says which unit it is of** (`places`, with the unit's name), and it is the unit of the days of the bill, not of today:
   * the customer held one unit on those days: it is that unit's bill, also when the meter has no place, or stands today in a unit he did not
     have by then (the meter was moved there later);
   * he held several: every meter of the bill has to have a place (METERS-EASY-CONNECT-2780), in units that were this person's on all those days.
     A bill of several of them names each. A meter that a whole floor shares is of no unit, and beside his own it changes nothing;
   * a meter in a unit he had already left before those days, or in a neighbour's beside his own: the bill is not shown.
   What nobody can say the unit of is not sent, and the office is told how many bills those are, why, and by which meter.
   **Whoever left a unit sees nothing of it from the day after**, his own days included. An installation may allow some more days
   (`bills.days_after_leaving`, 0 to 180, 0 at first; the system administrator): then he sees the bills of his stay, the final one too, and
   nothing of a later day. It is counted for each unit, so whoever left one home and lives in another keeps the other.
5. **Everything else is one answer**: the uniform 404 of the gate, the same bytes for a bill of somebody else, a bill of other days, a
   draft, an id that does not exist and an installation that keeps it off. Whoever has no bills at all gets it from the list as well.
6. **"I paid" is a report.** It marks nothing. Whoever keeps the bills approves it with the bill's own paid mark, or declines it, and then it may
   be reported again. A receipt appears only on a bill marked paid. How it was paid is shown only when the approved report said it, and
   the office wrote no reference of its own.
7. **One person.** A request and its answer belong to the session's person (`docs/changes/RESIDENT-SAME-PERSON-2780.md`). The answer does
   not say which person of the household reported.
8. **What never leaves**: notes, the payment reference, the identity number of anybody (the resident's own included), ids of the customer,
   the account and the meters.
9. **The log says who opened a bill** and its file, once a day for a person and a bill, by ids only. In a resident's file these rows are read by
   whoever keeps the bills of that kind; to anybody else the file does not say that the person receives bills.
10. **A bill corrected after it was paid is not a bill to pay.** The ledger cancels the paid bill and issues the correction without the
    payment, so `state` says `corrected_after_payment`: no due date, nothing to report, and `corrected` says what was paid and when. It
    holds for a correction of a correction, and only for a payment of the same customer. The management's paid mark on the correction ends it.
11. **The first days of a new resident that wait for a bill are told** (`unbilled`): periods that were over when his account was opened, which
    the automatic run never makes, until a bill of them is issued. Only whole periods inside his own stay, only of an active account that
    begins within 62 days of the entry (an older customer may have been billed outside the system), and without a word on why.
12. **An account tells only what it measured for this customer.** A billing account may move to another customer or begin to count other
    meters. Its readings speak of today's customer from the day after such an edit, and never of days that were sealed for somebody else. A
    sealed bill is his consumption, and a bar of his chart, only when it is in his own name. The day before that is not told as a day
    that waits for a bill either.
13. **A corrected bill stays of the customer it was made for**, whoever has the account by now: the draft, its paper and the new number. His address and
    identity number on it are today's. The same change goes into 2.80 before this branch, alone (BILL-CORRECT-CUSTOMER-2800). A bill whose
    paper names another customer than its row is shown to nobody.
14. **How to pay** is written once for the installation, in the billing settings (`how_to_pay`: free text, payee, bank, branch, account, link, telephone;
    each may be empty), by whoever manages them (`energy.manage`). A resident gets it only inside a bill of his that is to pay - not in the list, not on
    a paid, a corrected or an empty bill - and always today's text, also on an old bill: it is never sealed and never printed. The link is one
    https address of a named host, without a user name or a password. A change has a row of its own in the audit log
    (`energy.billing_settings.how_to_pay`): who, when, which fields, the last three digits of the account and the host of the link before and after.
15. **A mark does not outlive the number it was given for in a restore either.** An archive from before the customers brings its own cards and leaves the
    customers as they are; a card that has another number after it loses its mark (`bill_marks_ended` in the audit row of the restore). A merge
    adds a contact who is not one today without the mark, and its answer says how many (`customers_left_out.marks`); a card that comes in with
    the merge brings its own.

## The routes

On the residents' gate (`services/tenants/gate_bills.py`), models in `wire/tenants_resident.py`, examples in
`contracts/examples/resident-bills.example.json`:

| Route | Answer |
|---|---|
| `GET /api/bills` | `ResidentBills`: `since` (the first day of the stay), `until` (its last day, once it is over), the bills newest first (at most 120, `more`), the latest id of each kind, the days that wait for a bill (`unbilled`) |
| `GET /api/bills/{kind}/{id}` | `ResidentBill`: the bill, its lines, the first and last reading of each meter (without its name), before VAT, VAT, how to pay it while it is to pay |
| `GET /api/bills/{kind}/{id}/file` | the PDF. 409 `file_unavailable` / `file_failed`, 429 `rate_limited` |
| `GET /api/bills/usage` | `ResidentUsage`: for each kind and unit 13 calendar months at most, each with the days it covers and whether every day was measured |
| `POST /api/bills/{kind}/{id}/report` | `{client_request_id, means?}` -> `ResidentBillReported`: the bill as it is now |

For the management (`routers/resident_bills.py`, pages: the electricity and the water bills): `GET /resident-bills/reports` - what waits,
the oldest first, only of the kinds the caller keeps (`energy.bills`, `water.bills`); `POST /resident-bills/{kind}/{id}/decline`. Approving
is `POST /energy/bills/{id}/paid` or `POST /infra/water/bills/{id}/paid`, as today. `GET /resident-bills/hidden` (`BillsHiddenList`): by customer and kind,
how many issued bills of a marked person's own days nobody is shown because of their unit, the reason (`no_place`: a meter has no unit;
`other_unit`: a meter stands in a unit that was not his on those days) and those meters. What only leaving closed is not there.

## How it is built

* `services/resident_bills.py` computes no money: a bill is read as it was sealed, consumption by `energy_billing.period_kwh` and
  `water_billing.period_m3` (the number of a sealed bill for exactly that month, else the readings). It knows no operator.
* `services/tenants/gate_bills.py` decides whose bills and which days in which unit (`stays`), from the database, on every request;
  `resident_bills._shares` is the one place that says which units a bill is of, for a bill, its file, consumption and the days without a bill.
* **`places`** (on a bill, on consumption, on the days without a bill): a list of `{id, name, kind}`, never empty, the home first, of units of his own
  card - the `id` he already has in `GET /api/me`. Consumption is one item for a kind and a unit, or for the units one account counts together.
* **Readings are not sealed in anybody's name**, so consumption uses them only while the meters surely stand in his unit, or while the customer never
  held another place. Otherwise a month is told by a sealed bill or not at all (`quantity: null`).
* **How to pay** is `services/how_to_pay.py`, a section of the billing settings document: no new table, and a backup carries it. An archive from
  before it brings none, and a link that would be refused today is not sent. The rule of a link is one for the payments page and for the
  bills (`services/tenants/model.https_link`).
* **The file.** Its chart shows periods of the stay only. When nothing has to be left out the stored PDF is sent as it is, else the file is
  drawn from the sealed snapshot; the money, the lines and the short id in the footer are the sealed bill's either way. The stored PDF is
  now read in one place (`energy_billing.stored_pdf`).
* **Water has a file too**, from the same renderer: `services/bill_pdf_model.py` reads the water snapshot (cubic metres, three places, the
  lines as they were sealed) and both layouts print its unit. The page of an electricity bill is byte for byte what it was (21 samples).
  A water file is drawn on each request; the water screens of the management still print from the browser.
* Limits a minute: 10 files a person (a number, with all its phones), 60 an installation, 2 drawn at once and one of them for a person;
  consumption 20 a person, 60 an installation. The gate's own windows come before them.
* **The day an account changed** (`services/account_span.py`): `edited` keeps it when a save of a billing account really changes its customer
  or its formula (one settings row, `billing.account_since.<energy|water>.<account id>`), in both media and with the customer card on or off.
  `since` is the one place of the rule, for whoever shows the past of an account: the later of that day and the end of the last period sealed
  on it for another customer. An account that changed before this version is read from the audit log. `fields` of `energy.account.update` and
  `infra.water.account.update` now names only what changed; until now it named every field the form sent.
* Two new words in the bill's log, `resident_reported` and `resident_report_declined`, shown in the electricity and the water bill screens; four
  in the resident's activity, `bill.opened`, `bill.file`, `bill.reported`, `bill.report_declined` (also in the audit log).

## Known limits

1. A bill that crosses the entry or the exit is not shown at all: it carries days of somebody else.
2. When the card is removed at the exit the phone is signed out, so the last bill has to reach the person another way.
3. A person whose customer holds several units sees only the bills whose meters have a place; the office is told of the others. A card that
   moved, or that a unit was taken off, keeps nothing of the former place: the card does not remember it.
4. A report does not notify the management by itself; it waits in the list.
5. A customer without a billing customer, or a person nobody dated and nobody marked, sees nothing.
6. **The payment of a corrected bill is not carried over, and there is no credit.** The app only avoids asking for the money twice. The full
   solution (a credit note, and the payment moved to the correction) changes the ledger and waits for the owner's decision. Until then the
   file of the correction still prints its full amount and its due date.
7. Where a meter stands is not dated. A meter that moved to a unit the same customer already had takes the bills of its former unit along, and there
   they are shown only if he had it on their days.
8. After the watch week a new number cannot be confirmed as the same person any more, so the bills of the days before it stay closed; the office
   sends them as a file. The same holds for a number that was changed before this version, and for the first number written on a card that had
   none. A decision about it is waited for (RESIDENT-BILLS-PHONE-OK-2800).
9. A report that waited on a bill does not follow it into a correction: the corrected bill is to pay again, and may be reported again.
10. For an account that was last saved before this version, the log does not say whether the customer or the formula of the form was a new
    one, so its readings count from the day after that save. Days before it are told by the bills in the customer's own name.
11. After an account changed its meters the chart of an older file, too, leaves out the bars that come from readings before that day. The
    stored PDF and the management's copy stay as they are.

## The screen (a proposal, not built)

The page's entry has 384 B left of its 45,056 (`unit-resident-2690.spec.ts`), so the bills are **a part of their own**, as committee mode is:

* `section-bills.ts` in the entry: registers one home part (`feature: 'bills'`), asks `GET /api/bills` through `ctx.api` once the page is
  drawn, and on a 404 draws nothing. On an answer it loads the rest with `import('./bills')`. Estimated, not measured: 250-350 B gzip; if it
  does not fit, the request moves into the part and the entry only holds the import.
* `bills.ts`, the part: the two cards of the home, the bill, "I paid", the receipt, the list and the chart. Proposed ceiling: 8 KiB gzip.
  The size test needs one more allowed name beside `committee-*` (`bills-*`) and that ceiling.
* The tab bar is full (five tabs), so there is no new tab: the cards stand on the home, and the bill and the receipt open under Payments.
* The words are in the part, not in `text.ts`; Arabic and Russian go with the language packs, which load only when chosen.
* State belongs to the page's generation and the device; every answer asks `live(ctx)` first; "I paid" is sent through the one door
  (`ask`) with a request id kept until it is answered. The part clears itself on `leave(ended)`. The file is taken as bytes and its object URL is
  revoked when the screen closes. Nothing of the bills is saved for offline use.
* The means appears in the receipt only when the answer has it. "Save" and "share" are made from the receipt on the phone.

| Key | Hebrew | English | Arabic (preliminary) | Russian (preliminary) |
|---|---|---|---|---|
| to pay | לתשלום | To pay | للدفع | К оплате |
| paid | שולם | Paid | مدفوع | Оплачено |
| to the bill | לחשבון | Open the bill | إلى الفاتورة | К счёту |
| to the receipt | לקבלה | Receipt | إلى الإيصال | К квитанции |
| all bills | כל החשבונות | All bills | كل الفواتير | Все счета |
| I paid | שילמתי | I paid | دفعتُ | Я оплатил(а) |
| corrected after payment | החשבון תוקן אחרי ששולם. ההנהלה תעדכן אם נשאר הפרש. | This bill was corrected after it was paid. The management will let you know if there is a difference. | تم تصحيح الفاتورة بعد دفعها. ستُعلمكم الإدارة إذا بقي فرق. | Счёт исправлен после оплаты. Управление сообщит, если осталась разница. |
| not billed yet | הימים {from} עד {to} עוד לא חויבו. החשבון עליהם יוכן בנפרד. | {from} to {to} have not been billed yet. A separate bill will be made for them. | الأيام من {from} إلى {to} لم تُحاسب بعد. ستُعد لها فاتورة منفصلة. | За дни с {from} по {to} счёт ещё не выставлен. Он будет подготовлен отдельно. |
| waiting | דיווחתם ששילמתם. ממתין לאישור. | You reported a payment. Waiting for approval. | أبلغتم عن الدفع. بانتظار الموافقة. | Вы сообщили об оплате. Ожидает подтверждения. |
| declined | התשלום לא אושר. אפשר לדווח שוב. | The payment was not approved. You can report it again. | لم تتم الموافقة على الدفع. يمكن الإبلاغ مرة أخرى. | Оплата не подтверждена. Можно сообщить ещё раз. |
| file | קובץ החשבון | Bill file | ملف الفاتورة | Файл счёта |
| file failed | הקובץ לא נפתח. נסו שוב בעוד רגע. | The file did not open. Try again in a moment. | لم يُفتح الملف. حاولوا مرة أخرى بعد قليل. | Файл не открылся. Попробуйте чуть позже. |
| your consumption | הצריכה שלכם | Your consumption | استهلاككم | Ваше потребление |
| no data | אין נתונים לחודש הזה | No data for this month | لا توجد بيانات لهذا الشهر | Нет данных за этот месяц |
| since | החשבונות מוצגים מיום הכניסה, {date}. | Bills are shown from the day you moved in, {date}. | تُعرض الفواتير من يوم الدخول، {date}. | Счета показаны со дня въезда, {date}. |
| received | התשלום התקבל | Payment received | تم استلام الدفعة | Платёж получен |
| receipt note | זהו אישור תשלום. הוא אינו חשבונית מס. | This confirms the payment. It is not a tax invoice. | هذا تأكيد للدفع، وليس فاتورة ضريبية. | Это подтверждение оплаты, а не налоговый счёт. |

## The tab of the customer card ("what the resident sees")

It is not in 2.79 (taken out by CUSTOMERS-2790, `3d378603f`) and is meant for 2.80. **Proposed: the agent of the residents' bill screens
(RESIDENT-BILLS-UI-2800) brings it back; not assigned yet, it waits for the lead to open it as a row of its own.** Agreed between the two rows:

1. It draws the server's answer and works out nothing by itself: the rules of the mockup (`billsSeenBy`, `useSeenBy`) know neither the
   place, nor the last day of a mark, nor a new number.
2. Whoever does not see bills does not get the tab, as `sees_bills` and `bills_until` are null for that caller.
3. It is built from the product's own components and imports nothing of `frontend/src/resident/`: the residents' page's sheet and
   icons stay out of the product's bundle.

Missing on the server: a read for the staff of what one contact sees. The same calculation as the gate's (`stays`) and the same models
(`ResidentBills`, `ResidentUsage`) are enough. It is written with that row, not here.

## Tests

* `smplwise_vms/backend/tests/test_resident_bills_2790.py` (world: `resident_bills_world.py`), negative first.
* `smplwise_vms/backend/tests/test_bill_pdf_water_2790.py`: the page and the file of a water bill, and that an electricity bill did not change.
* Results, all on the test server on 22-23.12:

| What | On | Result |
|---|---|---|
| red: the rules | `4ce5d7f30` | 48 errors at the setup, at the setting that did not exist |
| red: water and its file | `574ef3e6d` | 6 failed, 5 passed |
| red: a corrected paid bill, unbilled days | `45b4ebc72` | 15 failed, 53 passed |
| red: readings, what was paid, the last day | `f243ea6ad` | 6 failed (the six tests that read the new fields) |
| `test_resident_bills_2790`, `test_bill_pdf_water_2790` | `f16967807` | 77 passed |
| the gate's attack tests | `f16967807` | 76 passed |
| the gate | `e72a7ffa4` | 46 passed |
| page routes, router SQL, wire ratchets, singletons | `6dd2969ec` | 205 passed |
| page access sweep | `f16967807` | 30 passed |
| tenants core, the resident's file; payments, committee | `57c53d9cc` | 70 and 65 passed |
| billing, the bill ledger, water billing, time of use | `57c53d9cc` | 115 passed |
| the bill's PDF, its pipeline, diagnostics, opening readings | `46cc6823d` | 119 passed, 1 skipped (add-on image only), 3 failed: the water file's expected text, corrected in `b341a161a` and green above |
| customers, customer parts, two doors | `f16967807` | 114 passed, 1 failed: `test_only_a_stored_due_date_makes_a_bill_late` of CUSTOMER-CARD-2780 reads the server's UTC date and fails between midnight and 02:00; it passed at 23:14 |
| types of the application; unit specs that read the changed words | `e72a7ffa4` | `tsc` clean; 115 passed |
| red: the unit of a bill | `1f1bb107b` | 7 failed |
| red: an account that changed hands | `50da2a2dc` | 9 failed, 1 passed (the guard: bills in his own name stay in the chart) |
| `test_resident_bills_2790`, `test_bill_pdf_water_2790` | `ba594378c` | 108 passed, 1 failed: the test named under Status |
| the gate's attack tests | `ba594378c` | 76 passed |
| page access sweep; page routes, router SQL, wire ratchets, singletons; generated types | `89021737c` | 30 passed; 211 passed; no difference |
| water billing, time of use; the bill's PDF, its pipeline, diagnostics, opening readings | `ba594378c` | 41 passed; 116 passed, 1 skipped |
| billing, the bill ledger | `ba594378c` | 72 passed, 2 failed: the recorded statements of the retention, recorded again on CUSTOMERS-2790 (`5a233c943`), which is not merged here yet |
| customers, customer parts, two doors, corrections, restore | `89021737c` | 175 passed, 4 failed: three corrected on CUSTOMERS-2790 (`5a233c943`); `test_taking_apart_needs_both_sides` looks for the digits `0001` in an answer with a random id |
| the turnover | `89021737c` | 130 passed, 1 failed: it reads a document that was not in the test tree |
| red: the unit held on the days of a bill, closing after leaving, how to pay | `1462e64bf` | 82 failed, 74 passed |
| red: a contact that a merge adds again | `069d20e50` | 2 failed |
| red: the limits of a person, an erased resident's contact | `3f9d005cb` | 4 failed |
| `test_resident_bills_2790`, `test_resident_bills_office_2790`, `test_bill_pdf_water_2790`, the review's matrix | `2d1bf8d01` | 169 passed |
| the gate's attack tests; the gate | `2d1bf8d01` | 76 and 46 passed |
| billing, the bill ledger; water billing, time of use; the bills of 2.79 (`paper`, `history`, `number restore`, `totals`) | `2d1bf8d01` | 74, 41 and 35 passed |
| the bill's PDF, its pipeline, diagnostics, opening readings | `2d1bf8d01` | 116 passed, 1 skipped (add-on image only) |
| page access sweep; page routes, router SQL, wire ratchets, singletons; generated types | `2d1bf8d01` | 30 passed; 211 passed; no difference |
| customers, customer parts, two doors, corrections, customer restore and its merge | `2d1bf8d01` | 263 passed |
| the turnover | `2d1bf8d01` | 131 passed |
| tenants core, the resident's file, structure; payments, committee | `2d1bf8d01` | 103 and 65 passed |
| privacy: `2690`, `behalf_harden`, `departed`, `departed_followups`, `notice_link` | `2d1bf8d01` | 125 passed |
| backup | `387455f7e` (before the version commit) | 113 passed, with the customer restore |
| `test_resident_bills_2790`, `test_resident_bills_office_2790`, `test_bill_pdf_water_2790`, the review's matrix | `2b77b91c8` | 169 passed |
| the gate's attack tests; the gate | `2b77b91c8` | 76 and 46 passed |
| billing, the bill ledger; water billing, time of use; the bills of 2.79 | `2b77b91c8` | 74, 41 and 35 passed |
| the details of a corrected bill, the clean-up of drafts, the past of an account, the data rules of both kinds | `2b77b91c8` | 55 passed |
| the bill's PDF, its pipeline, diagnostics, opening readings | `2b77b91c8` | 116 passed, 1 skipped (add-on image only) |
| page access sweep; page routes, router SQL, wire ratchets, singletons; generated types | `2b77b91c8` | 30 passed; 211 passed; no difference |
| customers, customer parts, two doors, corrections, customer restore and its merge | `2b77b91c8` | 263 passed |
| the turnover, its correction and its seal | `2b77b91c8` | 171 passed |
| tenants core, the resident's file, structure; payments, committee | `2b77b91c8` | 103 and 65 passed |
| privacy, all eight files | `2b77b91c8` | 205 passed |
| backup, restore safety; the restore of an erased resident, a site's deletion with customers, a corrected bill's customer | `2b77b91c8` | 89 and 42 passed |
| the application: types, lint of the changed files, build, unit specs | `2b77b91c8` | clean; 99 passed |
| the residents' editor at three sizes | `2b77b91c8` | 9 passed, 3 failed at 1024 x 768: the warning of a new number opened a scroll |
| the residents' editor at three sizes; build | `2b77b91c8` with the correction for a low screen (the commit after it) | 12 passed; clean |

* Not run at all: the full gate.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "RESIDENT-BILLS-2790", "title": "A resident's electricity and water bills in the residents' app: bills, file, consumption by month, \"I paid\" (server, off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "RESIDENT-SAME-PERSON-2780"], "chapters": [], "screens": [], "owner_role": "backend",
 "requires_hardware": false,
 "acceptance": ["Off by default; a person marked to receive bills gets only the issued bills whose whole period is inside the stay, and everything else is one uniform answer", "A report marks nothing paid; the receipt follows the management's own mark; opening a bill is logged; files are limited", "Consumption by month from the entry to the exit, never a number of other days"],
 "requirement_ids": ["R-RESIDENT-BILLS-2790-1", "R-RESIDENT-BILLS-2790-2"], "test_ids": ["AT-RESIDENT-BILLS-2790-1", "AT-RESIDENT-BILLS-2790-2"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/resident_bills.py", "smplwise_vms/backend/smplwise/services/tenants/gate_bills.py", "smplwise_vms/backend/smplwise/routers/resident_bills.py", "docs/changes/RESIDENT-BILLS-2790.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BILLS-2790-1", "requirement_ids": ["R-RESIDENT-BILLS-2790-1"], "task_ids": ["RESIDENT-BILLS-2790"],
 "title": "A resident's bills on the gate: who sees which bill, the file, consumption, the report, limits and the log", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_resident_bills_2790.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-RESIDENT-BILLS-2790-2", "requirement_ids": ["R-RESIDENT-BILLS-2790-2"], "task_ids": ["RESIDENT-BILLS-2790"],
 "title": "The file of a water bill from the electricity bill's renderer; an electricity bill did not change", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit", "WeasyPrint and poppler-utils"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_pdf_water_2790.py smplwise_vms/backend/tests/test_bill_pdf.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
