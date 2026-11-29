# FIX-UTIL3-2571 - utilities and communications findings of the third COMMS-UTILITIES review

Source: `docs/review/DEEP-REVIEW-2571-COMMS-UTILITIES.md` (branch `origin/review/DEEP3-2571-COMMS-UTILITIES`, reviewed at 39135709a).
Base: `origin/release/2570-train` (831da0898). Owner recommendations: "all a" (lead's row list). Every finding below was confirmed at the
base before the fix: the new tests fail there (section "Tests").

## Medium

| Id | What was wrong | Fix |
|---|---|---|
| CU3-03 | Meter replacement (electricity and water): the typed "final reading" became billable consumption with no plausibility check, no preview and no undo. | `EnergyStore._plan_final` / `plan_final` (shared by electricity and water): above the meter's power / flow cap since the last report -> **422 `implausible`**; far above the recent daily use (mean of the well-covered days of the last 30: more than max(3 x the expected use of the gap, one typical day)) or after a counter reset / jump of the last 7 days (possibly the swap itself: it would count twice) -> **409 `replacement_needs_confirm`** with the preview, accepted with the new optional `confirm: true` (additive). A counter whose latest reading is not one clean reading (held step, mismatch) or a final reading below it: the reading is kept for comparison, nothing is added. New read-only routes `POST /energy/meters/{id}/replace/preview` and `POST /infra/water/meters/{id}/replace/preview` (wire `EnergyReplacePreview` / `WaterReplacePreview`): what it adds, from when, the typical day, the warnings. The final reading is kept as a manual reading of the closed counter life (`effect_reason` `replacement_final` / `replacement_kept`, read_at = replacement - 1 s), so the existing undo route takes its energy back (`EnergyStore.undo_epoch_final`) within 24 h while nothing billed depends on it (`reading_billed`, `undo_window_passed`); the closed counter life then shows no end reading. No migration. Screens: the replacement dialog previews first ("בדיקה לפני החלפה"), shows the warnings and needs a ticked "בדקתי את הקריאה, להחליף בכל זאת" for an outlier; the final reading appears in the readings list ("קריאה סופית"). |
| CU3-04 | Voiding a bill and drafting the period again (instead of "correct") billed again what the next bill already carried. | `bill_ledger.end_caps`: a fresh bill of a period whose sealed successor carried quantity from it ends each such meter where the successor's window starts (electricity and water share the code). The golden statement trace of `end_caps_not_correction` gains the one new SELECT (updated on purpose in `tests/fixtures/bill_ledger_b_sql_golden.json`). |
| CU3-06 | Monthly report: the doors and waste sections read the 30-day state history; missing days read as "nothing happened". | `building_report.history_cover`: `history_from` / `has_history` on the two sections; the PDF and the text summary say "partial: state history only from ..." or "no state history for this month (kept 30 days)" (he + en), and the doors section shows no "0 of 0" table then. The preview screen says the same. |
| CU3-07 | Notice TV: one non-200 bus-times answer ended the refresh chain until the board changed. | `pollTransit` schedules the next read in `finally`; failed reads in a row back off (`transitRetryMs`: the cadence doubled per failure, at most 5 minutes). |
| CU3-08 | Alarm (and elevators) screens kept the last read as current when the server / the platform link was down. | Full alarm screen: after 2 failed reads in a row or with `sync.connected === false` the hero says "not current" with the reason, the tone turns grey and arm / disarm / bypass are disabled (`alarmStale`). Home alarm: a down link reads like a failed read ("אין קשר כרגע. מוצג המצב האחרון שנקרא.") and its buttons are disabled then. Elevators: a failed refresh shows the stale badge "אין קשר לשרת · מוצג המצב האחרון" (he, en, ar, ru) and the cards use the existing stale look. |

## Low (same modules)

| Id | Fix |
|---|---|
| CU3-09 | Insights delivery: the claim's reason is `claimed` (nothing has left); `_begin_send` commits `unknown_outcome` just before the hand-over, conditional on the claim. A restart in between leaves `claimed`, which `_recover` (every pass) returns to `retry` after 15 minutes (one attempt counted) - provably not sent, so never a duplicate and never a loss. `unknown_outcome` rows are never resent; the delivery card now says how many may not have arrived ("כדאי לבדוק עם הנמען ולשלוח את הדוח ידנית"). |
| CU3-10 | E02b: no mains with neither load role read is red `no_mains_load_unknown` ("אין חשמל מהרשת; לא נקרא אם הגנרטור נושא את העומס"), banner too; "not carrying" only when a fresh load value says so. |
| CU3-14 | A generator event told late after a mute: ONE notification for the newest unacknowledged row, its name followed by "happened at DD.MM HH:MM; delayed by a mute" (installation zone; the count when several), Hebrew and English (`_i18n`). |
| CU3-15 | Verified on the runner, see "Tests" (no code change). |
| CU3-16 | Backdated replacement (API only): refused inside a billed span (409 `replace_billed`) and, with an explicit instant, at or before the counter's latest reading (422 `replace_before_last_reading`). |
| CU3-24 (energy) | The monthly report's energy section counts a meter retired during or after the month. |
| CU3-33 | The two `// i18n-keep` lines inside the time-of-use editor's template no longer render as text (the marks moved into the JS expressions). |
| CU3-34 | Tariff edit: the same price from a date before every version is a new version (`versionInForce` returns null), not "nothing" closed as if saved. |
| CU3-35 | Water forms: "today" is the local date in the installation zone (`todayInZone`), not the UTC date. |
| CU3-36 | Water accounts tiles: when some statuses are missing (first 60 accounts, a failed read) the tile says "חלקי: n מתוך m חשבונות". |
| CU3-37 | Water meter card: a failed refresh keeps the open alerts / readings and says "לא ניתן לרענן כרגע. מוצג המצב האחרון שנקרא." |

## Fourth review on this branch (`docs/review/DEEP-REVIEW-2572-COMMS-UTILITIES.md`, read at 39787dd1c)

| Id | Fix |
|---|---|
| CU4-10 | The undo of a replaced meter's final reading compares with what the sealed bills billed of THIS meter (`energy_calibration.billed_through` / `water_billing.billed_through`: the latest `meters[].end.at` of the meter in issued / sent / paid snapshots), not the period end - a meter silent before the last period end can be undone (manual readings keep the old rule). |
| CU4-11 | A meter silent longer than the raw retention (its cursor row pruned, nothing older kept) counts its last gap at the replacement again (cap and daily-use judgement unchanged); the span's start row is written back for the undo, and the electricity undo also takes the start from the main database (`span_from`, `system_raw_wh`). |
| CU4-12 | Home alarm: arm / disarm stay usable; "no connection, last state shown" after two failed reads in a row (the full screen's rule) or with the platform link down (`homeAlarmRead`); while not current the panels are re-read on their own (`alarmRetryMs`: 5 s doubling to 1 min). |
| CU3-24 (rest) | A running month in the monthly report is compared with the same number of days of the previous month / last year; "F" and "℉" sensors are converted to Celsius (`temperature.is_fahrenheit`). The feed parts (zero-length events, UNTIL in UTC) are in `calendar_sync/ics.py`, which FIX-CAL3-2571 changes - left to that row. |
| CU3-35 / CU4-17 | The water forms' "today" uses the installation zone (`time.zone` through the shared settings cache, `water/site-zone.ts`), the product default zone only until it is read. |

Not done here (other rows' areas or beyond a fix row): CU3-01, 02, 05, 11, 12, 13, 17, 18, 22 (calendar - FIX-CAL3-2571), CU3-19, 20, 21, 23,
CU3-24 temperature / feed parts, CU3-25..32, 38..42.

Look changes: the two replacement dialogs (preview block), the alarm hero (stale note + tag), the elevators badge text, the report preview
note, the water tiles / card notes. Compare page: `private/planning/fix_util3_2571_compare_2026-11-29.html`.

## Tests

New backend: `tests/test_util3_replace_2571.py` (8), `test_util3_billing_2571.py` (1), `test_util3_report_2571.py` (2),
`test_util3_delivery_2571.py` (2), `test_util3_power_2571.py` (2). New frontend: `tests/unit-fix-util3-2571-logic.spec.ts` (node),
`tests/unit-fix-util3-2571-ui.spec.ts` (the real components bundled with esbuild on a mocked page; screenshots with `SW_SHOTS_DIR`).

RESULTS: see below (filled from the runner logs).
