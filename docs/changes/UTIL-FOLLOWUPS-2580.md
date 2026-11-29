# UTIL-FOLLOWUPS-2580 - water alert log retention and pages, VAT card scheduled rate and delete, water estimate label, HACCP threshold setting

Row for 2.58. Base: `origin/release/2570-train` (9e6ba5902). Branch `pilot/UTIL-FOLLOWUPS-2580`.
Source: the items FIX-UTIL-A-2570 left open (`docs/changes/FIX-UTIL-A-2570.md`, "Not done here") from
`docs/review/DEEP-REVIEW-2570-COMMS-UTILITIES.md` (branch `origin/review/DEEP2-2570-COMMS-UTILITIES`): CU2-27 b, CU2-28 b, CU2-28 d, and
the fixed 90 % of CU2-14. Each was confirmed at the base (the new tests fail there; section "Tests").

## What changed

| Item | Before | After |
|---|---|---|
| CU2-27 b retention | `water_alert_events` was never pruned. | New setting `water.alert_log_retention_days` (system.configure, 30-3650, default 730, read with water.view). The hourly water retention job removes rows that CLOSED before it, in batches of 2000; an open row is never removed. The check runs on a read connection, the write lock only when a row is due. The value lives in the `settings` table, which travels in the project backup (`backup._kept_setting` is false for it); a restored out-of-range value is clamped to the range. Card "יומן ההתראות" in תשתיות › מים › הגדרות › התראות (read-only without system.configure). |
| CU2-27 b paging | `GET /infra/water/events?state=all` loaded every row with joins, filtered by reach in Python, then sliced. | SQL keyset order `(opened_at DESC, id DESC)` with `LIMIT`; the router reads 500-row chunks until a page of visible rows is full. Additive: query `before` (cursor `opened_at|id`, 422 `validation` when malformed) and answer `next_cursor` (null on the last page); the KPI row gains `closed_7d` (additive). The alerts screen reads 100 rows per server page, the filter is the server's `state`, "התראות קודמות" loads the next page, and on a desktop the table is split into measured pages (`PageFit` + `sw-pager`, the installation's long-lists setting honoured). The tile "נסגרו השבוע" uses `closed_7d`. Poll: re-reads what is loaded (max 1000) and keeps older loaded rows (`water/alert-pages.ts`). |
| CU2-28 b VAT card | A scheduled (future) rate was shown nowhere and the rate in force was listed "until"; no delete. | `GET /energy/vat-rates` items carry `used` (additive; a numbered electricity or water bill used the rate; snapshots parsed once per request, `energy_billing.vat_ids_used`). The card (`electricity/vat-rows.ts`) shows the rate in force, the scheduled rates (chip "מתוכנן", nearest first) and the history (until the day before the next newer rate). An unused rate has "מחיקה" with the shared confirmation dialog; `DELETE /energy/vat-rates/{id}` (existing) is now audited with the rate and date, and its refusal (409 `tariff_in_use`, kept for existing clients) is audited `refused`. Demo backend follows (`deleteVat`, in-force rate by date). |
| CU2-28 d estimate | The running water amount (today's price and VAT on the volume so far) looked like a bill figure. | `GET /infra/water/accounts/{id}/status` carries `amount_estimate: true` with `amount_so_far` (additive; the open period is never billed yet - a bill is issued only after its period). The accounts list (tile, table, phone rows) and the account page mark the amount "הערכה" with a tooltip. The computation itself is unchanged (Decimal, half-up). |
| CU2-14 threshold | `HACCP_MIN_COVERAGE = 90` was a constant. | Installation setting `haccp_min_coverage` (int, 50-100, default 90) in the temperature defaults. `PUT /infra/temperature/settings` refuses a change of it without system.configure (the audited 403 of `require`); a manager saving other defaults with the value unchanged is not refused. The allowed audit row names the move (`details.configure`). `GET` adds `configure_keys` and `can_configure` (additive). The report's day verdict uses the setting. The field sits in its own group "דוח HACCP" (he / en / ar / ru), read-only with a note for a non-administrator. |

Time zones: unchanged rules - the alert instants are UTC text, the VAT "in force" is the installation's local today (IANA zone) on the server.
Money: no float on the wire; VAT rates and totals stay decimal text.

Texts: water he + en (the module has no ar / ru); electricity he + en (`tr`); temperature he / en / ar / ru. Backend refusal `סמן הדף אינו תקין.`
carries `message_en`; the setting label has its English in `error_text_tpl_en.json`.

## Files

Backend: `services/water_settings.py`, `services/water_sampler.py`, `services/water_meters_store.py`, `services/water_runtime.py`,
`routers/water.py`, `wire/water.py`, `services/water_billing.py`, `wire/water_billing.py`, `services/energy_billing.py`,
`routers/energy_billing.py`, `wire/energy_billing.py`, `services/temperature.py`, `services/temperature_report.py`,
`routers/temperature.py`, `wire/temperature.py`, `error_text_tpl_en.json`. Generated: `frontend/src/api/generated/wire-consumption.ts`,
`wire-temperature.ts`.
Frontend: `api/water.ts`, `screens/water/page-alerts.ts`, `page-settings.ts`, `page-accounts.ts`, `water/alert-pages.ts` (new),
`water/i18n.ts` + en pack, `electricity/vat-rows.ts` (new), `electricity/elec-settings.ts`, `api/electricity-billing.ts`,
`api/electricity-billing-mock.ts`, en pack of `msg/electricity`, `temperature/temp-settings.ts`, `i18n/temperature.ts` + en / ar / ru packs.
Tests: `smplwise_vms/backend/tests/test_util_followups_2580.py`, `frontend/tests/unit-util-followups-2580.spec.ts`,
`frontend/tests/evidence-util-followups-2580.spec.ts`, `frontend/tests/fixtures/temp-settings-2580.json`, `frontend/tests/wkwater-mocks.ts`
(additive: `history`, `settings`, keyset pages, `closed_7d`, `amount_estimate`).

## Tests

RESULTS_PLACEHOLDER
