# Electricity billing API (CR-023 P2) — customers, accounts, formula, prices, bills

Owner: `pilot/elec-billing`. Consumers: `pilot/elec-ui-bills`, `pilot/elec-ui-meters` (account wizard, formula editor).
Meters, readings and series are the other server branch (`pilot/elec-server`, `docs/architecture/ELECTRICITY_INTERFACES.md`).
The bill document itself is `docs/architecture/ELECTRICITY_BILL_SNAPSHOT.md`.

All routes are under `/api/v1/energy`. JSON only (`Content-Type: application/json`, else 415). Bodies are closed (an unknown
field is 422). Errors use the common envelope `{code, user_message, retryable, correlation_id, details}`; `user_message` is
Hebrew and printable. Ids are 16-hex strings. Dates are local `YYYY-MM-DD` (the account's time zone); instants UTC ISO `Z`.
Money/kWh/prices are **decimal strings**.

## 1. Permissions

| Permission | Hebrew | Gives |
|---|---|---|
| `energy.view` | צפייה במונים ובצריכה | accounts (names, formula, period, kWh), customer name and number. **No money, no contact fields** |
| `energy.manage` | ניהול מונים, חשבונות, לקוחות ומחירים | create/edit customers, accounts, tariffs and VAT rates, billing settings and logo |
| `energy.bills` | חיובים: סכומים, לקוחות, הפקה וביטול | prices, amounts, customer contact fields, every bill action (create, recalculate, issue, sent, paid, correct, cancel), PDFs. Sensitive: never implied, a custom role must name it |

Default roles: `energy.view` operator, site_admin, system_admin; `energy.manage` and `energy.bills` site_admin, system_admin.
Installation scope only (v1). The permission is checked **before the body is read**; a refusal is 403 `forbidden` and is
audited. Money hiding is server-side: without `energy.bills` the keys listed as *money* below are absent (not null).

## 2. Common errors

| code | status | when |
|---|---|---|
| `forbidden` | 403 | missing permission (audited) |
| `unsupported_media_type` | 415 | body not JSON |
| `validation` | 422 | malformed body; `details.fields` |
| `not_found` | 404 | unknown id (or deleted) |
| `revision_conflict` | 409 | `base_revision` is not the current one; `details.current_revision` |
| `formula_invalid` | 422 | syntax error, unknown meter, meter × meter, division by a meter or by zero, empty; `details.errors[] = {code, message, pos}` |
| `formula_negative` | 422 | the formula gives a negative result for a period (`details.period`, `details.kwh`) |
| `formula_negative_gap` | 422 | the same, when a gap in the reports of a meter explains it (`details.meter`: `id`, `name`, `from`, `to`; `to` null: a late report of the days before the period) |
| `tariff_missing` | 422 | no price in force on a date of the period (`details.date`) |
| `tariff_definition_invalid` | 422 | EL5: a time-of-use definition is invalid (`details.errors[] = {code, path, message}`, `details.fields = ["definition.<path>"]`), or a stored one no longer parses |
| `tariff_kind_mixed` | 422 | EL5: a period has both a fixed-price version and a time-of-use version (cannot happen through the API: one kind per tariff) |
| `tou_needs_interval_data` | 422 | EL5: a time-of-use bill for a period whose quarter-hour data is beyond `energy.interval_retention_months` (only daily totals are left; `details.meter_id`) |
| `vat_missing` | 422 | no VAT rate in force on a date of the period (`details.date`) |
| `period_invalid` | 422 | from > to, longer than 366 days, before the account's first period, in the future for issue |
| `meter_not_reported` | 409 | issue, on the day of a turnover at an hour: a meter of the last bill did not report since that hour (`details.meters`, the names). From the next day on it is not asked (2.81) |
| `period_overlap` | 409 | the period overlaps an issued (not cancelled) bill of the account (`details.bill_id`, `details.number`) |
| `draft_exists` | 409 | a draft for exactly this period already exists (`details.bill_id`) |
| `bill_not_draft` | 409 | recalculate / delete / issue on a bill that is not a draft |
| `draft_stale` | 409 | issue: the fresh computation differs from the draft the user saw (a late reading; since 2.82 also `paid_before`: the previous bill was marked as paid meanwhile, or `paid_correction_to_pay` changed). The draft is updated in the same call; `details = {old_total, new_total, old_kwh, new_kwh, row_version}`; show the new draft and issue again with the new `row_version` |
| `rate_limited` | 429 | ELECBILL77: too many recalculations (10 per user, 30 per installation per minute) or PDF renders (20 / 60 per minute; a stored PDF is not counted). `retryable`, `details = {retry_after_s, scope: "user"\|"installation"}` |
| `recompute_in_progress` | 429 | ELECBILL77: the same bill is already being recalculated (`details = {retry_after_s, scope: "bill"}`) |
| `request_reused` | 409 | a `client_request_id` already used for another account |
| `number_taken` | 409 | (should not happen) the computed number is already in the ledger; retry |
| `bill_state` | 409 | the action is not allowed in the bill's current state (`details.state`) |
| `reason_required` | 422 | cancel without a reason |
| `customer_number_taken` | 409 | customer number already used (also by a deleted customer) |
| `customer_number_locked` | 409 | changing the number of a customer that has numbered bills |
| `customer_has_accounts` | 409 | deleting a customer with active accounts |
| `tariff_in_use` | 409 | deleting a tariff used by an active account, or a version / VAT rate used by an issued bill |
| `version_exists` | 409 | a tariff version or VAT rate with the same effective date exists |
| `pdf_unavailable` | 503 | the PDF renderer is not installed in this build (retryable: false) |
| `pdf_render_failed` | 503 | the renderer failed (retryable: true); the bill keeps its state |
| `pdf_timeout` | 503 | the render exceeded its time limit (retryable: true) |
| `pdf_page_limit` | 422 | the bill is longer than the page limit (40 pages; not retryable) |
| `pdf_too_large` | 422 | the PDF is larger than 10 MB (not retryable) |
| `logo_invalid` | 422 | not PNG/JPEG by magic bytes, larger than 1 MB, over 25 megapixels, unreadable; `details.code` = `logo_empty` / `logo_too_large` / `logo_type` / `logo_dimensions` / `logo_undecodable` (the PDF renderer's own logo rules, `bill_pdf_logo.sanitize_logo`) |

## 3. Customers (`customer card`, decision D2)

`Customer` = `{id, customer_number, name, revision, created_at, updated_at, account_count}` + contact (*money-class*, only with
`energy.bills` or `energy.manage`): `{address, phone, email, tax_id, notes}`.

| Method | Path | Permission | Body / query | Answer |
|---|---|---|---|---|
| GET | `/customers` | view, manage or bills | `q`, `limit` (≤500), `offset` | `{items: [Customer], total}` |
| GET | `/customers/next-number` | manage | – | `{customer_number: "0006"}` (next free, padded to `numbering.customer_digits`) |
| POST | `/customers` | manage | `{name, customer_number?, address?, phone?, email?, tax_id?, notes?}` | 201 `Customer` |
| GET | `/customers/{id}` | view, manage or bills | – | `Customer` + `accounts: [{id, name, status}]` + (bills) `bills: [BillSummary]` (last 24) |
| PATCH | `/customers/{id}` | manage | `{base_revision, ...fields}` | `Customer` |
| DELETE | `/customers/{id}` | manage | query `base_revision` | 204. Issued bills keep their snapshot copy |

Customer number: digits only, 1-9 digits, stored zero-padded to at least 4 (`"12"` → `"0012"`); unique for ever (a deleted
customer's number is not reused, so bill numbers never collide in meaning).

## 4. Accounts

`Account` = `{id, name, customer: {id, customer_number, name}, formula: {ast, text, sentence_he, meter_ids}, tariff: {id, name},
period_months (1|2), period_anchor_day (1-31; 29-31 are clamped to the month's last day), period_anchor_month (1-12, for 2-month
cycles: a month that opens a cycle), first_period_start, timezone, auto_mode ("off"|"draft"|"issue"), status ("active"|"paused"),
revision, created_at, updated_at, next_period: {from, to}, last_bill: BillSummary|null}`.
Money (bills only): `tariff.price`, `tariff.price_mode`. EL5: `tariff.kind` (`"fixed"` | `"tou"`); a time-of-use tariff has
`tariff.price = null` (its prices are per season and band).

| Method | Path | Permission | Body / query | Answer |
|---|---|---|---|---|
| GET | `/accounts` | view | `customer_id`, `q`, `status` | `{items: [Account]}` |
| POST | `/accounts` | manage | `{name, customer_id, formula: {text}|{ast}, tariff_id, period_months, period_anchor_day, period_anchor_month?, first_period_start, timezone?, auto_mode?}` | 201 `Account` |
| GET | `/accounts/{id}` | view | – | `Account` |
| PATCH | `/accounts/{id}` | manage | `{base_revision, ...}` | `Account` |
| DELETE | `/accounts/{id}` | manage | query `base_revision` | 204 (soft; issued bills stay; open drafts are deleted) |
| GET | `/accounts/{id}/periods` | view | `past` (0-24, default 6), `future` (0-6, default 1) | `{periods: [{from, to, end_exclusive, bill: BillSummary|null, state: "billed"|"draft"|"open"|"future"}]}`. In every list `after_payment: true` marks a bill that waits and corrects one that was marked as paid, so it is not to pay by its day (2.82, BILL-PAID-DIFFERENCE-2820); on any other bill it is absent |
| GET | `/accounts/{id}/history` | view | `past` (1-24, default 12) | `{periods: [{from, to, kwh: str\|null, status: "measured"\|"partial"\|"missing", source: "bill"\|"readings"\|null, bill: BillSummary\|null}], comparison: {current, previous, same_period_last_year} \| null}` - ENDED regular periods, oldest first; kWh from an issued bill of exactly that period, else computed from the readings (raw / quarter-hour / daily totals) with the account formula, so periods WITHOUT a bill have a number too; leading periods with no data are trimmed, gaps stay null (never invented). `comparison` is the chart series (same shape as `snapshot.history`) of the latest ended period. Money (`bill.total`) only with bills (owner round 6) |
| GET | `/accounts/{id}/status` | view | – | `{period: {from, to}, kwh_so_far, meters: [{meter_id, name, kwh, last_report_at, reporting}], notes}`; bills adds `amount_so_far` (estimate, never stored) |

Formula on save: syntax/meter errors are 422 `formula_invalid`. `timezone` defaults to the installation time zone.
`auto_mode` default `"draft"` (owner: automatic draft at the end of each period; `"issue"` also issues it).

## 5. Formula

AST nodes: `{"m": "<meter id>"}`, `{"n": "0.30"}` (number ≥ 0, decimal string), `{"op": "+"|"-"|"*"|"/", "args": [a, b]}`,
`{"neg": node}`. Text mode: meters in square brackets by name or id, numbers, `%` after a number (30% = 0.30), `+ - * /`,
parentheses, unary minus: `[לוח סטודיו] + 30% * [תאורת לובי]`, `([ראשי] - [מזגן]) / 2`. The formula must be **linear**: a
meter may be multiplied or divided by a constant, never by a meter (so the period split and later time-of-use stay exact).
Parsing is a hand-written recursive-descent parser (no eval); max 2,000 characters, 64 meters, depth 32.

| Method | Path | Permission | Body | Answer |
|---|---|---|---|---|
| POST | `/formula/check` | view or manage | `{formula: {text}|{ast}, period?: {from, to}, timezone?}` | always 200 for a well-formed body: `{ok, ast, text, sentence_he, meter_ids, coefficients: {meter_id: "1"}, errors: [{code, message, pos}], warnings: [{code, message}], preview: {period: {from, to}, meters: [{meter_id, name, kwh}], result_kwh, negative} | null}` — the preview period defaults to the last full calendar month |
| POST | `/formula/preset` | view or manage | `{preset: "sum"|"main_minus_subs"|"share", meter_ids: [...], main_meter_id?, percent?}` | `{ast, text, sentence_he}` |

Error codes inside `errors[]`: `syntax`, `unbalanced`, `unknown_meter`, `nonlinear`, `constant_term` (a bare number added to
meters, e.g. `[A] + 5`), `no_meter`, `too_many_meters`, `division_by_zero`, `empty`, `too_long`, and from the preview `negative`
and `period`. Warnings: `duplicate_meter`, `meter_not_reporting`. `pos` is the character offset in the text (null for AST input).

## 6. Tariffs and VAT (Settings › מחירים ומע״מ)

`Tariff` = `{id, name, currency: "ILS", kind: "fixed"|"tou", versions: [{id, effective_from, price, price_mode, created_at, definition?, definition_sha256?}], current: {...}|null, used_by: n}`.
A time-of-use version (EL5, docs/architecture/ELECTRICITY_TOU.md) carries `definition` (seasons, day types, bands, hours and a
price per season and band, in the version's `price_mode`) and `price: null`. One kind per tariff: a fixed tariff only takes
`price`, a TOU tariff only takes `definition` (422 `validation` otherwise).
Read: manage or bills. Write: manage.

| Method | Path | Body |
|---|---|---|
| GET | `/tariffs` | – → `{items: [Tariff]}` |
| POST | `/tariffs` | `{name, kind?: "fixed"|"tou", price?, definition?, price_mode?, effective_from}` (price: up to 4 decimals, > 0; mode default from settings; `definition` required for `tou`) |
| PATCH | `/tariffs/{id}` | `{name}` |
| DELETE | `/tariffs/{id}` | – (409 `tariff_in_use` while an active account uses it) |
| POST | `/tariffs/{id}/versions` | `{effective_from, price, price_mode, replace_version_id?, base?, confirm?}`. A date with no version adds one (201). A date that has a version, or `replace_version_id`, is a correction: `confirm: false` returns 200 `{applied: false, plan}` and writes nothing; `confirm: true` applies it and returns the tariff plus `{applied: true, plan}`. `plan = {kind: in_place or later_only, applies_from, old, new, message_he}`: when an issued/sent/paid/void bill used the price, the old version stays and the corrected one starts at the end of the last sealed period (`later_only`): on its last day itself, when that bill ends at the hour of a turnover, for the hours after it (2.81); a corrected price that no bill used is replaced on its own day, also when the date asked for was billed already (2.81); 409 `tariff_period_sealed` when a later version leaves no room, `version_exists` when the new date is another version's, `nothing_changed`, `revision_conflict` when `base` no longer matches. Audit `energy.tariff.version.correct` (old and new value). |
| DELETE | `/tariffs/{id}/versions/{version_id}` | – (409 when an issued bill used it, or it is the only version) |
| GET | `/vat-rates` | – → `{items: [{id, effective_from, rate_percent}], current}` |
| POST | `/vat-rates` | `{effective_from, rate_percent}` (0-50, up to 2 decimals) |
| DELETE | `/vat-rates/{id}` | – (409 when an issued bill used it) |

EL5 additions for time-of-use versions: `POST /tariffs/{id}/versions` takes `definition` instead of `price` on a TOU tariff; a
correction compares definitions, and its `base` carries `definition_sha256` (the hash the editor saw) instead of `price`.
`plan.old/new` carry `definition_sha256` (and `new.definition`).

| Method | Path | Permission | Body / query | Answer |
|---|---|---|---|---|
| GET | `/tou/templates` | manage or bills | – | `{items: [{id: "israel_household", name_he, source_he, definition}]}` - the Israeli household structure with EMPTY (null) prices; `source_he` says it is not verified against the Authority's text |
| POST | `/tou/check` | manage or bills | `{definition}` | always 200 for a well-formed body: `{ok, errors: [{code, path, message}], definition (normalised) \| null, definition_sha256 \| null, grid}`; `grid[season][day_type] = [{from, to, band}]` covering 00:00-24:00, also returned when only prices are missing |
| GET | `/calendar` | view, manage or bills | `year` (2000-2100, default this year) | `{year, revision, generator: "israel"\|"none", days: [{date, kind: "holiday"\|"holiday_eve"\|"regular", kind_he, name_he, source: "generated"\|"manual", generated: {...}\|null}], note_he}` - `generated` shows the computed entry a manual one replaces |
| PUT | `/calendar/days/{date}` | manage | `{kind, name_he?, base_revision?}` | the year view + `drafts_to_recalculate` (TOU drafts whose period contains the date). Audit `energy.calendar.day.set` |
| DELETE | `/calendar/days/{date}` | manage | query `base_revision?` | the year view + `drafts_to_recalculate`; 404 when the date has no manual entry. Audit `energy.calendar.day.remove` |
| PUT | `/calendar/settings` | manage | `{generator, base_revision?}` (query `year?` for the answer) | the year view. Audit `energy.calendar.generator` |

The special days are one settings document (`energy.calendar`, own route; the generic `/energy/settings` neither shows nor
accepts it) with its own `revision` (409 `revision_conflict`). Changing a day never touches an issued bill (its snapshot holds
the days it used); open drafts show the new day types after a recalculation.

## 7. Billing settings (Settings › פרטי העסק, numbering, payment)

`GET /billing-settings` (manage or bills), `PUT /billing-settings` (manage) with `{base_revision, ...any subset}`. The GET answer also
carries `pdf_engine: {configured, active, checked, detail, last_render_engine, slow_fallbacks, crash_fallbacks, fallback_after_s}` (which PDF engine this
installation really renders with; null while a test renderer is registered). Stored in the settings key `energy.billing`, registered
in the energy settings registry with its own route (ELECTRICITY_INTERFACES.md section 5). `silent: {tell}` (false as it comes; BILL-SUBTRACTED-SILENT-2820): whether the note
that a meter which the bill subtracts did not report, and when it last did, are on the customer's bill. The office always has them, and such a bill always waits for a person:

```json
{
  "revision": 3,
  "default_price_mode": "ex_vat",
  "payment_terms": {"mode": "net_days", "days": 14, "day_of_month": 15},
  "business": {"name": "", "registration_no": "", "address": "", "phone": "", "email": "", "accent_color": "#2767ed", "footer_note": ""},
  "numbering": {"customer_digits": 4, "format": "YYYY-MM-NNNN"},
  "auto": {"delay_hours": 6, "hold_climb": true},
  "logo": {"sha256": "...", "mime": "image/png", "width": 400, "height": 120} 
}
```
- `payment_terms.mode`: `"net_days"` → due = issue date + `days` (0-120); `"day_of_month"` → the first `day_of_month` (1-31,
  clamped to the month's last day) strictly after the issue date.
- `how_to_pay`: how a customer pays (`services/how_to_pay.py`), and `pay_confirm`: `ask` | `ask_and_tell` | `log`. A PUT that changes the payee, bank,
  branch, account, link or free words, or the fixed note `business.footer_note`, without `pay_confirmed` is answered 409 `pay_details_need_confirm` with
  `details.changes` and `details.confirm` (docs/changes/PAY-DETAILS-CONFIRM-2800.md, docs/changes/BILL-NOTE-OK-2810.md). `pay_on_paper` (true): a bill carries it from the day it is issued and prints it
  (ELECTRICITY_BILL_SNAPSHOT.md, part 8). `paid_correction_to_pay` (false): a correction of a bill that was marked as paid is issued as an ordinary bill
  to pay, with its day; the difference is said either way (part 9). `overpaid` (`next_bill` | `show`, since 2.83, water too): whether what was paid above a bill comes off the next one (part 10).
- `auto.delay_hours` (0-72): how long after a period ends the automatic draft is made (late readings arrive first).
- `auto.hold_climb` (true): an automatic electricity bill whose doubtful climbs of a meter are more than a tenth of it stays a draft (`waits_for` =
  `meter_climb`); false: it is issued, and its events say so (`climb_told`). Either key of `auto` can be sent alone; a change is in the audit log with the
  new value (docs/changes/ELEC-CLIMB-WARN-2810.md). Water has its own setting, `water.auto_bill_hold_climb`.
- No setting: an automatic bill whose formula takes a meter off stays a draft when that meter did not report until the end of the bill (`waits_for` =
  `meter_silent`, electricity and water). What it did not report was not taken off, so the bill may be too high; whoever issues it writes a reason
  (docs/changes/BILL-SUBTRACTED-SILENT-2820.md).

Logo: `PUT /billing-settings/logo` (manage) raw body `image/png` or `image/jpeg` (≤ 1 MB; checked by magic bytes, re-encoded
to PNG, max 800 px, metadata stripped) → `{logo}`; `DELETE /billing-settings/logo` → 204; `GET /billing-settings/logo` (manage
or bills) → the PNG.

## 8. Bills

`BillSummary` = `{id, account_id, account_name, customer: {id, customer_number, name}, number|null, revision, state, origin,
period: {from, to}, issue_date|null, due_date|null, kwh, total (money), replaces_bill_id|null, replaced_by_bill_id|null,
row_version, created_at, updated_at}`.
`Bill` = `BillSummary` + `{snapshot (§ snapshot doc), snapshot_sha256|null, sent: {at, how, note}|null, paid: {at, reference}|null,
void: {at, reason}|null, actions: ["recalculate","delete","issue","sent","paid","correct","void","pdf"], pdf: PdfState}`.
`sent.at` and `paid.at` are local DATES (`YYYY-MM-DD`, the account's time zone), not instants; the request bodies take the same date
(confirmed between the bills screen and the server at integration).
`PdfState` (owner round 6: a PDF failure is visible) = `{state: "stored"|"ready"|"failed"|"unavailable", error_code, failed_at, engine}`:
`stored` = the PDF of an issued bill is saved; `ready` = produced on request; `failed` = the last attempt failed (`error_code` one of the
pdf_* codes, `failed_at` UTC); `unavailable` = no PDF engine works on this installation. `engine` = `weasyprint` | `fpdf2` | null (the
engine of the last render or the self-check). Failures and the first stored PDF are also bill events (`pdf_failed`, `pdf`).

States: `draft` → `issued` → `sent` → `paid`; `void` (בוטל) from issued/sent (cancel with a reason, or automatically when a
correction is issued: reason "הוחלף ב-<number>"). A paid bill can only be corrected. Every action needs `energy.bills`.

| Method | Path | Body | Answer / notes |
|---|---|---|---|
| GET | `/bills` | query `account_id, customer_id, state, from, to, q (number or name), limit ≤ 500, offset` | `{items: [BillSummary], total, counts: {draft, issued, sent, paid, void}}` |
| POST | `/accounts/{id}/bills` | `{period?: {from, to}, client_request_id}` (no period = the last ended regular period) | 201 `Bill` (draft). The same `client_request_id` again → 200 with the same bill (double click). 409 `draft_exists`, `period_overlap`; 422 `formula_negative`, `tariff_missing`, `vat_missing`, `period_invalid` |
| GET | `/bills/{id}` | – | `Bill` |
| GET | `/bills/{id}/events` | – | `{items: [{at, action, actor: {kind, display_name}, details}]}` |
| POST | `/bills/{id}/recalculate` | `{row_version}` | `Bill` (draft recomputed) |
| DELETE | `/bills/{id}` | query `row_version` | 204 (draft only) |
| POST | `/bills/{id}/issue` | `{row_version, client_request_id, issue_date?}` (issue_date default today, not in the future, not before the period end) | `Bill` (number, snapshot sealed). Repeating with the same `client_request_id` → 200 with the same issued bill |
| POST | `/bills/{id}/sent` | `{at?, how: "email"|"hand"|"other", note?}` | `Bill` |
| POST | `/bills/{id}/paid` | `{at?, reference?, amount?, client_request_id?, row_version?}` | `Bill`. With `amount` a payment is written (since 2.83, water too) and the bill is `paid` when nothing is left; without it only the mark. 422 `validation`, `amount_required`; 409 `payment_already_written`, `bill_state` |
| POST | `/bills/{id}/payments/{pid}/cancel` | `{reason, row_version?, tell?}` (1-300 chars) | `Bill`. The payment stays in `Bill.payments` as cancelled; 409 `payment_cancelled`, `payment_is_credit`. `tell` (false): a message to the residents of the bill (docs/changes/BILL-PAYMENT-TELL-2830.md) |
| POST | `/bills/{id}/paid/cancel` | `{reason, row_version?, tell?}` | `Bill`. Takes back a mark that has no sum |
| POST | `/bills/{id}/correct` | `{client_request_id}` | 201 `Bill` (a new draft, revision + 1, same period, `replaces_bill_id`); 409 `bill_state` when a correction draft already exists (`details.bill_id`) |
| POST | `/bills/{id}/void` | `{reason}` (1-300 chars) | `Bill` |
| GET | `/bills/{id}/pdf` | query `copy=1` (watermark "העתק"); `lang=en` (the English translation, never stored, `<number>-en.pdf`) | `application/pdf`, file name `<number>.pdf` (draft: `draft-<id>.pdf`, watermark "טיוטה"; void: "בוטל"). Rendered by `services/bill_pdf.render_bill_pdf` in a worker thread (a plain `def` route). 503 `pdf_unavailable` / `pdf_render_failed` / `pdf_timeout`; 422 `pdf_page_limit` / `pdf_too_large` |
| GET | `/auto-runs` | query `account_id`, `limit` | `{items: [{account_id, period: {from, to}, status: "created"|"issued"|"skipped"|"failed", bill_id, error_code, attempts, updated_at}]}` |

`row_version` protects against two people acting on one bill at once (409 `revision_conflict`).

Rules: a draft may be made for any period, also a running one (a preview); **issue** needs the period to be over (422
`period_invalid` otherwise) and `issue_date` between the period end and today. A bill that ends at the hour of a turnover can be issued on
its last day, once the quarter of an hour of the turnover is over and its meters reported since (2.81). Issue recomputes the bill; if the numbers moved
it answers `draft_stale` (above). A correction keeps the period of the bill it replaces; when a later bill of the account
already exists, the correction keeps the original's per-meter end points (no energy billed twice). Draft retention:
`energy.draft_retention_days` (30); bill and PDF retention: `energy.bill_retention_years` (7) - the ledger of used numbers is
never pruned.

## 9. Automatic generation

A janitor step (every 5 minutes) finds, per active account with `auto_mode != "off"`, every regular period that ended at
least `auto.delay_hours` ago and has no bill yet (catching up after downtime, oldest first, at most 24 per account per pass),
computes it outside the write lock, then writes the draft in one short transaction keyed by `(account, period)` in
`energy_auto_runs` (idempotent; a second process or a restart never creates a second draft). `auto_mode = "issue"` issues it
in the same transaction. Failures (`formula_negative`, `tariff_missing`...) are recorded on the run with the error code and
retried after 6 hours, then after twice as long each time, 24 hours at most; the screen shows them (below). Every automatic act is audited with the actor "system". Periods before the
account's `first_period_start` or before the account was created are never generated.

**Notification (ELECBILL77, `docs/changes/CR-ELECBILL77.md`).** A new automatic draft (not an auto-issued bill, a manual draft, a
correction or a recalculation) raises one `energy.bill_draft` notification in the same transaction, to the holders of
`energy.bills`; the text is the period only.

**Bills that were not made (BILL-FAIL-SHOWN-2820, electricity and water).** `GET /energy/bills/not-made` and `GET /infra/water/bills/not-made`
(the permission of the bills, the buildings of whoever asks) return `{items: [{account_id, account_name, customer_name, period: {from, to}, periods,
reason, attempts, next_try_at}]}`: one item per account whose automatic generation failed, with its oldest missing days, how many such periods there
are (`periods`) and the error code of the last try (`reason`). Not listed: days a bill covers by now, days given up, an account that is paused,
deleted or without automatic bills. After the second failure of an account one `energy.bill_failed` / `water.bill_failed` notification per pass goes to
the people of the drafts: a count of accounts, no name.

**Live state (ELECBILL77).** `GET /energy/bills/state` (energy.bills) returns `{counts: {draft, issued, sent, paid, void},
bills_changed_at, auto: {runs: {created, issued, skipped, failed}, last_run_at, failed_waiting_retry}, revision}` and sets
`ETag: "<revision>"` with `Cache-Control: private, no-cache`; a request with a matching `If-None-Match` gets an empty `304`.
`revision` moves when any bill is created, edited, recalculated, issued, sent, paid, voided, deleted or gets its stored PDF, and when
an automatic run changes. `GET /energy/bills` carries the same `revision` field. No money in the state.

## 10. Status of this contract

Implemented on `pilot/elec-billing` (routes in `smplwise/routers/energy_billing.py`, inventory in `contracts/API_INVENTORY.md`),
tested with a fake readings store and a fake PDF renderer (`tests/test_energy_billing_api.py`, `tests/test_energy_billing_engine.py`).
Not built: notification "טיוטת חיוב מוכנה" through the notifications module, live `energy_bill_state` events on `/me/ws`
(the screens poll), rate limits on recalculate / PDF.

## 11. Audit actions

`energy.customer.create|update|delete` (field names only, no values), `energy.account.create|update|delete`,
`energy.tariff.create|update|delete`, `energy.tariff.version.create|delete`, `energy.vat.create|delete`,
`energy.billing_settings.update`, `energy.billing_settings.logo`, `energy.bill.draft|recalculate|delete|issue|sent|paid|correct|void|pdf`,
`energy.bill.auto_draft|auto_issue|auto_failed`, `energy.calendar.day.set|remove`, `energy.calendar.generator` (EL5). Refusals are
audited as `denied` with the permission as the action.
