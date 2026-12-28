# Electricity bill snapshot (CR-023 P2) — the immutable bill DTO

Owner: `pilot/elec-billing` (server billing). Consumers: `pilot/elec-pdf` (`render_bill_pdf`), `pilot/elec-ui-bills`
(bill page, preview). Status: **v1, stable for P2/P3/P4**; additive changes only (new optional keys). A breaking change
bumps `schema`.

## 1. What it is

When a bill is **issued**, the server freezes everything needed to show and print it into one JSON document, the
*snapshot*. It is stored in `energy_bills.snapshot_json` with `snapshot_sha256` and is never changed again (a correction is a
new bill with its own snapshot). A **draft** has the same shape, recomputed on every recalculation, with `bill.number = null`
and `bill.state = "draft"`. The PDF and the bill page read ONLY this document — never live tables — so an issued bill looks
the same in seven years.

- Encoding: JSON, UTF-8. All money, prices, kWh and readings are **decimal strings** (never floats): kWh `"776.20"` (2 places),
  readings `"12345.678"` kWh (3 places), unit price `"0.5430"` (4 places), money `"421.48"` (2 places), percent `"18"` or `"17.5"`.
- Dates are local calendar dates of the account's time zone (`YYYY-MM-DD`); instants are UTC ISO-8601 with `Z`.
- Hash: `snapshot_sha256 = sha256(canonical_json(snapshot))`, canonical = `json.dumps(obj, sort_keys=True,
  separators=(",", ":"), ensure_ascii=False).encode("utf-8")`. The PDF footer prints the first 12 hex characters.
- Hebrew texts that the server composes (notes, formula sentence) are ready to print; the renderer must escape them (plain
  text, never HTML).

## 2. Shape (v1)

```jsonc
{
  "schema": "arx.energy.bill_snapshot/1",
  "doc": {                                   // what the document is (legal status, decision D8)
    "title_he": "חשבון צריכת חשמל ודרישת תשלום",
    "subtitle_he": "אינו חשבונית מס",
    "is_tax_invoice": false
  },
  "bill": {
    "id": "a1b2c3d4e5f60718",
    "number": "2026-10-0001",                // null in a draft; see §4
    "revision": 1,                           // 2, 3... for corrections
    "replaces": null,                        // {"bill_id": "...", "number": "2026-10-0001"} on a correction
    "state": "issued",                       // the state at sealing: "draft" | "issued" (later states live on the row, not here)
    "origin": "manual",                      // "manual" | "auto"
    "issue_date": "2026-11-02",              // null in a draft
    "due_date": "2026-11-16",                // null in a draft (the draft shows the expected due date in "expected_due_date")
    "expected_due_date": "2026-11-16",       // what the due date would be if issued today (drafts and issued)
    "payment_terms": {"mode": "net_days", "days": 14, "day_of_month": null},
    "issued_at": "2026-11-02T08:12:00Z",     // null in a draft
    "issued_by": {"kind": "user", "display_name": "יוני"}   // {"kind": "system"} for automatic issue; null in a draft
  },
  "period": {
    "from": "2026-10-01",                    // first day, inclusive
    "to": "2026-10-31",                      // last day, inclusive (what the bill prints: "מ-01.10.2026 עד 31.10.2026")
    "end_exclusive": "2026-11-01",
    "days": 31,
    "timezone": "Asia/Jerusalem",
    "start_utc": "2026-09-30T21:00:00Z",
    "end_utc": "2026-10-31T22:00:00Z"        // DST-correct: a 31-day period may be 743 or 745 hours long
  },
  "business": {                              // Settings › פרטי העסק at the moment of sealing
    "name": "נכסי הדוגמה בע״מ", "registration_no": "510000000", "address": "...", "phone": "...", "email": "...",
    "accent_color": "#2767ed",
    "footer_note": "התשלום בהעברה בנקאית לפי פרטי ההסכם.",
    "logo": {"sha256": "<64 hex>", "mime": "image/png", "width": 400, "height": 120}   // or null; bytes by hash, §5
  },
  "customer": {                              // the customer card at the moment of sealing
    "id": "...", "customer_number": "0001", "name": "...", "address": "...", "phone": "...", "email": "...", "tax_id": "..."
  },
  "account": {
    "id": "...", "name": "סטודיו אורן - קומה 1",
    "tariff": {"id": "...", "name": "תעריף כללי"},
    "formula": {
      "ast": {"op": "-", "args": [{"m": "<meter id>"}, {"m": "<meter id>"}]},
      "text": "[לוח ראשי] - [מזגן לובי]",            // meters by their names at sealing
      "sentence_he": "לוח ראשי פחות מזגן לובי"
    }
  },
  "meters": [                                // one entry per meter in the formula, in formula order
    {
      "meter_id": "...", "name": "לוח ראשי",
      "coefficient": "1",                    // d(result)/d(meter): "1", "-1", "0.30"... (the formula is linear, §3)
      "start": {"at": "2026-09-30T21:00:00Z", "reading_kwh": "12345.678", "kind": "interpolated"},
      "end":   {"at": "2026-10-31T22:00:00Z", "reading_kwh": "13121.878", "kind": "reading"},
      // kind: "reading" (a real reading within 15 minutes of the boundary), "interpolated" (by time between two readings),
      //       "carried" (the start is where the previous bill of this account stopped for this meter), "last_report"
      //       (the meter did not report up to the end; the end is its last report), "first_reading" (BILL-start-reading,
      //       2026-10-11: a meter that started reporting inside the period - the start is its FIRST stored reading, at that
      //       reading's own instant `at`; nothing before it was measured or billed), "manual" (the opening is an
      //       administrator's audited manual reading at the period start, EL6 head_gap), "none" (no reading known -
      //       reading_kwh is null)
      // reading_kwh may be null whenever the store has no value for that instant: printed "לא נקלט" (never 0.00 or a bare "-")
      // Arithmetic: consumption_kwh = end.reading_kwh - start.reading_kwh unless a reset / replacement (note meter_reset) or
      // a calibration change (note reading_difference) lies inside the window. Notes opening_first_reading / opening_unknown
      // say where an opening that is not a plain reading came from.
      "consumption_kwh": "776.20",           // what is billed for this meter in this bill (before the coefficient)
      "contribution_kwh": "776.20",          // coefficient x consumption
      "carried_in_kwh": "0.00",              // part of consumption_kwh that happened before the period (a late report)
      "resets": [{"at": "2026-10-12T03:12:00Z"}],           // counter resets / replacements inside the window
      "last_report_at": "2026-10-31T21:58:00Z",
      "reported_to_end": true                // false: "מונה לא מדווח מאז ..." note, the rest goes to the next bill
    }
  ],
  "lines": [                                 // one charge line per price segment (tariff version x VAT rate), §3
    {
      "from": "2026-10-01", "to": "2026-10-31",
      "kwh": "776.20",
      "price_entered": "0.5430", "price_mode": "ex_vat",    // as typed in Settings ("ex_vat" | "inc_vat")
      "unit_price_ex_vat": "0.5430",                        // 4 places; for inc_vat the rounded derived price
      "amount_ex_vat": "421.48",
      "vat_rate_percent": "18",
      "vat_amount": "75.87",
      "total": "497.35",
      "tariff_version_id": "...", "vat_rate_id": "..."
    }
  ],
  "totals": {
    "currency": "ILS",
    "kwh": "776.20",
    "amount_ex_vat": "421.48",
    "vat_amount": "75.87",
    "total": "497.35",                       // the amount to pay
    "vat_breakdown": [{"rate_percent": "18", "base": "421.48", "vat": "75.87"}],
    "price_mode_note_he": null               // "המחיר נקבע כולל מע״מ" when any line was entered including VAT
  },
  "notes": [                                 // data notes, ready to print, in this order
    {"code": "meter_not_reporting", "meter_id": "...", "at": "2026-10-28T09:40:00Z",
     "text_he": "המונה מזגן לובי לא מדווח מאז 28.10.2026 09:40. הצריכה שלאחר מכן תחויב בחיוב הבא."},
    {"code": "allocated_by_time", "meter_id": "...", "text_he": "הצריכה של לוח ראשי בין 30.10.2026 08:00 ל-02.11.2026 09:00 חולקה לפי זמן בגבול התקופה."},
    {"code": "carried_in", "meter_id": "...", "text_he": "כולל 12.40 קוט״ש מהתקופה הקודמת שדווחו באיחור."},
    {"code": "meter_reset", "meter_id": "...", "at": "...", "text_he": "כולל איפוס של המונה לוח ראשי ב-12.10.2026 03:12. נספרו 3.00 קוט״ש שהוא הראה אחריו."},  // or by how much it went down and stayed
    {"code": "jump_counted", "meter_id": "...", "at": "...", "text_he": "הצריכה כוללת קפיצה של 41.00 קוט״ש במונה לוח ראשי ב-12.10.2026 08:19."},
    {"code": "jump_not_counted", "meter_id": "...", "at": "...", "text_he": "המונה לוח ראשי קפץ ב-12.10.2026 08:19 ב-150002.00 קוט״ש. ההפרש לא נספר ולא חויב."},
    {"code": "reset_in_doubt", "meter_id": "...", "at": "...", "text_he": "המונה לוח ראשי הראה ב-12.10.2026 08:19 מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, 3.90 קוט״ש לא נספרו ולא חויבו."},
    {"code": "overcounted", "meter_id": "...", "at": "...", "text_he": "המונה לוח ראשי הראה מספרים שגויים וחזר לרמה שלו ב-12.10.2026 09:19. עד אז נספרו 9.00 קוט״ש יותר ממה שהוא מדד."},
                                             // one of each kind when there are more than five: how many, between which times, and their sum
    {"code": "final_not_counted", "meter_id": "...", "at": "...", "text_he": "בהחלפת המונה לוח ראשי ב-12.10.2026 לא נספרו ולא חויבו 500.00 קוט״ש: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד."},
    {"code": "period_split", "text_he": "התקופה פוצלה ב-15.10.2026 בגלל שינוי מחיר או שיעור מע״מ."}
  ],
  "history": {                               // owner round 3: the consumption chart; computed at generation, never invented
    "current": {"from": "2026-10-01", "to": "2026-10-31", "kwh": "776.20"},
    "previous": [                            // up to 12 previous periods of the same length, oldest first
      {"from": "2026-09-01", "to": "2026-09-30", "kwh": "701.10", "status": "measured", "source": "bill"},
      {"from": "2026-08-01", "to": "2026-08-31", "kwh": null, "status": "missing", "source": null}
    ],
    "same_period_last_year": {"from": "2025-10-01", "to": "2025-10-31", "kwh": "690.00", "status": "partial", "source": "readings"}
    // or null when the account did not exist then
  },
  "rounding": {"rule": "half_up", "kwh_places": 2, "unit_price_places": 4, "money_places": 2,
               "order": "per_line_then_sum", "vat": "per_line"},
  "meta": {"engine": "arx.energy.billing/1", "software_version": "0.1.157", "computed_at": "2026-11-02T08:12:00Z"}
}
```

### History entries (the chart)
- `status`: `"measured"` (every meter of the formula had data for the whole period), `"partial"` (some data, not all — the
  value is a lower bound and the chart should mark it), `"missing"` (no data: `kwh` is null — draw no bar).
- `source`: `"bill"` (taken from an issued, not cancelled bill of this account for exactly that period — the billed kWh),
  `"readings"` (computed from the long-term daily totals of the readings store), or null when missing.
- `previous` is oldest first; leading periods without any data (before the meters existed) are dropped, gaps in the middle
  stay as `missing` entries. Comparison windows follow the account's own cycle (same start day, same length in months).
- A first bill ever has `previous: []` and `same_period_last_year: null` → no chart. The renderer omits the chart when no
  entry has a value, and omits individual bars that are null.
- A correction (revision 2+) **copies** `history` from the snapshot it replaces (same period, same comparison).

## 3. Arithmetic (normative; the renderer prints, never recomputes)

1. The period is split at every date where the tariff version or the VAT rate changes (owner round 2, Q4 = b). Each piece
   becomes one line.
2. Per meter, consumption is taken from its readings; energy between two readings that straddle a boundary is allocated
   **by time** (owner round 2, Q5 = b). A meter that has not reported up to the period end is billed up to its last reading,
   and the next bill starts exactly where this one stopped ("carried"), so nothing is lost or billed twice.
3. Per line: the formula (linear) is applied to the meters' consumption in that piece → `kwh` rounded half-up to 2 places.
   - `ex_vat`: `amount_ex_vat = round(kwh × price, 0.01)`; `vat_amount = round(amount_ex_vat × rate / 100, 0.01)`;
     `total = amount_ex_vat + vat_amount`.
   - `inc_vat`: `total = round(kwh × price, 0.01)`; `amount_ex_vat = round(total / (1 + rate / 100), 0.01)`;
     `vat_amount = total − amount_ex_vat`; `unit_price_ex_vat = round(price / (1 + rate / 100), 0.0001)` (display only).
4. Totals are the sums of the rounded line values (`kwh`, `amount_ex_vat`, `vat_amount`, `total`). No re-rounding.
5. Golden example: 776.20 kWh × 0.5430 = 421.48; VAT 18% = 75.87; total 497.35.

## 4. Bill number

`YYYY-MM-CCCC[/S][-R]` — `YYYY-MM` = year and month of the period's LAST day; `CCCC` = the customer number (at least 4
digits, zero padded); `/S` = running suffix (2, 3...) when another bill with the same `YYYY-MM-CCCC` was already numbered
(two bills of one account ending in the same month, or a customer with several accounts); `-R` = revision on a correction
(`2026-12-0001-2`, `2026-12-0001/2-2`). Not a gapless series; a cancelled number is never reused.

## 5. Rendering contract (for `pilot/elec-pdf`)

```python
def render_bill_pdf(snapshot: dict, *, logo: bytes | None = None, watermark: str | None = None) -> bytes
```
- `snapshot`: exactly this document (parsed JSON).
- `logo`: the logo bytes whose sha256 equals `snapshot.business.logo.sha256` (PNG or JPEG, re-encoded by the server, max
  800 px); `None` when there is no logo or it is unavailable.
- `watermark`: `None` (issued / sent / paid), `"draft"` ("טיוטה"), `"void"` ("בוטל"), `"copy"` ("העתק").
- The billing API calls it through a seam (`services/energy_billing_pdf.py`); if the keyword arguments are not supported it
  falls back to `render_bill_pdf(snapshot)`. A render failure is `pdf_render_failed` (503, retryable); the bill stays issued.
- The server stores the first PDF of an issued bill (`/data/energy/bills/<yyyy>/<bill_id>.pdf`, `pdf_sha256`) and serves that
  file afterwards; drafts and watermarked copies are rendered on demand and not stored.

## 6. Time-of-use additions (EL5; additive, `schema` stays `/1`)

A bill of a time-of-use tariff (docs/architecture/ELECTRICITY_TOU.md) has the same shape plus optional keys. A fixed-price
bill has none of them, and a renderer that ignores them still prints a correct bill (one line per band, same totals).

```jsonc
"account": {"tariff": {"id": "...", "name": "תעו״ז ביתי", "kind": "tou"}},   // "fixed" on a fixed-price bill
"lines": [                                   // one line per price piece x season x band, in time order of the season, bands in the tariff's order
  {"from": "2026-07-01", "to": "2026-07-31", "kwh": "132.00",
   "price_entered": "1.6895",                // the band price of that season, as typed (mode on the line, as before)
   "price_mode": "ex_vat", "unit_price_ex_vat": "1.6895", "amount_ex_vat": "223.01", "vat_rate_percent": "18",
   "vat_amount": "40.14", "total": "263.15", "tariff_version_id": "...", "vat_rate_id": "...",
   "season": {"id": "summer", "name_he": "קיץ"}, "band": {"id": "peak", "name_he": "פסגה"},
   "hours": "132.00"}                        // clock hours of the period in this band and season (DST days count 23 / 25)
],
"tou": {
  "engine": "arx.energy.tou/1",
  "classification": "local_wall_clock_quarter_hour",
  "names": {"seasons": {"summer": "קיץ"}, "day_types": {"weekday": "ימי חול"}, "bands": {"offpeak": "שפל", "peak": "פסגה"}},
  "versions": [{"tariff_version_id": "...", "effective_from": "2026-01-01", "price_mode": "ex_vat",
                "definition": {/* the full definition used, ELECTRICITY_TOU.md section 2 */}, "definition_sha256": "<64 hex>"}],
  "special_days": [{"date": "2026-04-22", "kind": "holiday", "kind_he": "חג", "name_he": "יום העצמאות", "source": "generated"}],
  "calendar": {"generator": "israel"},
  "by_band": [{"band": {"id": "peak", "name_he": "פסגה"}, "kwh": "132.00", "amount_ex_vat": "223.01", "total": "263.15", "hours": "132.00"}],
  "daily": [{"date": "2026-07-01", "season": "summer", "day_type": "weekday", "kwh": "24.00",
             "bands": [{"band": "offpeak", "kwh": "18.00"}, {"band": "peak", "kwh": "6.00"}],
             "special": null}]              // {"kind", "name_he"} on a holiday or its eve
},
"meta": {"tou_engine": "arx.energy.tou/1"}
```

Arithmetic (normative, §3 still holds): every line is rounded on its own and the totals are the sums of the rounded lines.
`tou.by_band` sums the rounded lines per band. `tou.daily` is informational: every value is rounded on its own, energy
carried from the previous bill is not inside it, so its sums may differ from the lines by a few hundredths or by the carried
energy. New note codes: `tou_special_days` (the holidays and eves of the period), `tou_spread_gap` / `tou_spread_gap_more` (a
reporting gap of 2 hours or more whose energy was spread by time over more than one band). The renderer prints a band line as
"צריכת חשמל - {band} ({season})" (+ the date range when the period has more than one price piece) and the daily table after
the notes. Limits in the PDF model: 96 charge lines, 400 daily rows, 8 bands.

## 7. A note's language-neutral form (I18N-SYSNOTES-2631; additive, `schema` stays `/1`)

Every note the server writes from this version on carries, beside its `text_he`, the optional key `text_i18n`: the note's catalogue
key and params (`smplwise/sysnote.py` `pack`, catalogue `smplwise/sysnote_text.py`, family `bill`). The same holds for the water bill's
snapshot.

```jsonc
{"code": "meter_not_reporting", "meter_id": "...", "at": "2026-10-28T09:40:00Z",
 "text_he": "המונה מזגן לובי לא מדווח מאז 28.10.2026 09:40. הצריכה שלאחר מכן תחויב בחיוב הבא.",
 "text_i18n": {"k": "note.bill.not_reporting", "p": {"name": "מזגן לובי", "since": {"k": "note.bill.since", "p": {"at": "28.10.2026 09:40"}}}}}
```

- `text_he` is unchanged, byte for byte: the bill paper and the PDF print it (both are Hebrew documents), and the hash covers it.
- `text_i18n` is used only when it renders exactly the stored `text_he` (a guard against an edited document); a note without it (a bill
  computed before this version) is matched against the catalogue's `bill` templates, and anything they do not explain is shown as stored.
- The screens do not read `text_i18n`: the bill's answer carries, outside the sealed snapshot, `notes[]` = `{code, text_he, text,
  meter_id?, at?}` with `text` in the reader's interface language (`ui.lang`); `GET /energy/accounts/{id}/status` gives its notes the same
  `text`. A renderer that ignores `text_i18n` still prints a correct bill.

### The last bill of an account (CUSTOMER-TURNOVER-2780, electricity and water)

When a unit passes to the next customer, the last bill of who leaves is told apart by its words only, and no key is added to the snapshot:

- `doc.title_he` is "חשבון סופי לצריכת חשמל ודרישת תשלום" (water: "חשבון סופי לצריכת מים ודרישת תשלום");
- the first note is `final_bill`, with the last day that is charged;
- the note `meter_not_reporting` keeps its code, `meter_id` and `at`, and says by which reading the account was closed. There is no next bill.

A regular bill is the same to the letter as before (`tests/fixtures/regular_bill_2780_golden.json`), and a bill that was issued keeps the
words it was issued with.

## 8. How to pay (BILL-PAPER-HOW-TO-PAY-2800, electricity and water; additive, `schema` stays `/1`)

```jsonc
"how_to_pay": {"text": "...", "payee": "...", "bank": "...", "branch": "...", "account": "...", "link": "https://...", "phone": "..."}
```

- What the billing settings said on the day the bill was issued (a draft is computed again when it is issued). It is covered by the seal, so it
  never changes afterwards, whatever is written in the settings.
- The key is absent when nobody wrote how to pay, when the setting `pay_on_paper` is off, when nothing is to pay, and, unless it was issued as one to pay (part 9), on a correction of a bill
  that was paid. Every bill issued before this version is without it. A renderer prints nothing then.
- Printed right after the sum: one line with where to transfer, one with the payment site and the telephone, then the free words. An empty field is
  not named; numbers and the address are laid out from left to right; the address is text, not a link.

## 9. A correction of a bill that was marked as paid (BILL-CORRECTION-PAID-2810, electricity and water; additive, `schema` stays `/1`)

```jsonc
"paid_before": {"number": "2026-11-0007", "total": "743.40", "on": "2026-12-09", "difference": "-283.20"}
```

- The last bill of the line that was marked as paid, of the same customer: its number, its sum and the day of the mark. The mark holds no sum of its
  own, so a renderer says "the previous bill was marked as paid" and never "you paid". `difference` is the total of this bill less that sum: below 0
  is to refund, above 0 is to add.
- It is said and nothing more: `totals` are the ones of this bill, no other bill changes and no payment is made.
- The key is absent on every other bill, and on every bill that was issued before this version. A renderer prints it as before then.
- Printed right after the sum. The sum is then called the total of the bill and not a sum to pay, and the day to pay by is left out.
- With `to_pay` the note `paid_before` says that only the difference is settled. Since 2.82 it has `text_in` too, the sentence in the four languages of the residents' page, which shows the
  sealed words and not the ones of today. A bill of 2.81 has only `text_he` and `text_i18n`.
- `"part": true` (since 2.83, BILL-PAID-AMOUNT-2830) is there when no bill before it was paid in full. `total` is then what was received, `difference` above 0 is what is left to pay, by the
  day of the bill, and a renderer says "received" and not "marked as paid".
- `"to_pay": true` is there only when the setting `paid_correction_to_pay` was on when the bill was issued and `difference` is not zero. The bill is then an ordinary one to pay: the
  sum is the total to pay, with its day and with how to pay (part 8). The line of the marked bill and the difference stay. Any other value, or no key, is
  the form above. Such a bill has the note `paid_before` first in `notes`: only the difference is settled, and how much. A renderer prints it beside the
  sum and not among the other notes.

## 10. A credit that comes off the bill (BILL-CREDIT-NEXT-2830, since 2.83, electricity and water; additive, `schema` stays `/1`)

```jsonc
"credit": {"items": [{"bill_id": "...", "number": "2026-10-1007", "amount": "10.00"}], "total": "10.00", "to_pay": "414.80"}
```

- What was received above other bills of the same customer and kind, and comes off this one, the oldest first. In a draft it is what is expected; it is sealed with what was taken at the issue.
- `totals` are the ones of the whole bill, VAT included. `to_pay` is their total less `total`, and never below `"0.00"`.
- A renderer calls the sum "the total of the bill", prints a line for each item and then what is to pay. The day to pay by is left out when `to_pay` is `"0.00"`.
- The key is absent on every other bill. It does not change after the issue: what is right today is in `Bill.payments`, and `Bill.credit_moved` says that the two differ.
