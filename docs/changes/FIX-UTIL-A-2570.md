# FIX-UTIL-A-2570 - readiness, temperature, water and electricity findings of the second COMMS-UTILITIES review

Source: `docs/review/DEEP-REVIEW-2570-COMMS-UTILITIES.md` (branch `origin/review/DEEP2-2570-COMMS-UTILITIES`, reviewed at v2.56.0).
Base: `origin/pilot/FIX-COMMS-2570` (f7f91d216), by the lead's exception (it changed the generator files and is being merged into the train).
Every finding below was confirmed at the base before the fix (the new tests fail there; section "Tests").

## Medium

| Id | What was wrong | Fix |
|---|---|---|
| CU2-04 | Emergency readiness decided view / manage / row detail with "permission held anywhere": a manager bound to one floor could mark items not applicable, raise thresholds and read the contact list. | `services/emergency/access.py`: `Viewer.held` = `effective_permissions(..., INSTALLATION)` (an installation-wide deny included). Refusals stay audited (`reason = no_installation_binding`). `/module` `can.*` follows the same rule, so the tab is not offered to a floor-scoped user. |
| CU2-05 | E02b said "the building is on the mains" while mains was reported down and no generator carried the load; stale values counted. | `engine.e02b`: mains = off and not carrying is **red** `no_mains` ("no mains and the generator is not carrying") plus a banner; only fresh, available values count; green needs a fresh mains = on and no mains = off; otherwise unknown. Hebrew text fixed ("מצב אספקת החשמל מהרשת לא נקרא"). English: `EN_SUMMARY.no_mains`, `banner_no_mains` (he + en; ar / ru fall back to Hebrew as the module does). |
| CU2-06 | A temperature excursion escalated to ALARM while the reading was already back inside the band (within the hysteresis). | `temperature_runtime.evaluate`: the alarm timer counts only the minutes OUTSIDE the band (`detail.outside_from` / `outside_s`; paused inside, never reset, so a unit oscillating on the line still alarms); an alarm's escalation chain waits while the reading is inside. Rows opened before the change start their stretch at `started_at`. |
| CU2-07 | Water manual readings and their undo had no "already billed" guard and no undo window. | `water_billing.billed_until` (electricity's rule: the end of the last issued / sent / paid bill whose snapshot holds the meter). The reading route passes it (inside a billed span: `record` / `billed`, never allocated); the undo route refuses after 24 h (`undo_window_passed`) and when the span the reading split is billed (`reading_billed`). |
| CU2-08 | Editing an electricity tariff dropped a rename and posted a version with the same price dated today (later bills split at today). | Client (`electricity/tariff-edit.ts`, `elec-settings.ts`): nothing changed -> nothing written; only the name -> `renameTariff` (PATCH) only; a value change -> the version request with the new name inside it. Server (`routers/energy_billing.py`, additive): `VersionCreate.name` is written in the same transaction and only when the change is written (never by a preview or before a refusal); a version identical to the one in force on that date is refused `409 nothing_changed`. Mock follows the server. |

## Low (same modules)

| Id | Fix |
|---|---|
| CU2-14 | HACCP day verdict `partial` ("נתונים חלקיים" / "Partial data", ar / ru too) when the data covers less than 90 % of the day and nothing was out of band; PDF and dialog show it greyed like `none`. The 90 % is a constant (`HACCP_MIN_COVERAGE`) - see open question 2. |
| CU2-15 | E19: a never-read recorder clock is unknown (`clock_unread`), not green. E18: a marked emergency camera that was disabled or deleted counts as offline (red, critical). |
| CU2-16 | E01 ages the ledger test from the latest done record's `performed_on` (local date vs the ledger's local today); `last_done_at` only when no record has a date. |
| CU2-17 | Emergency janitor: at most every 5 minutes, module check and the pass on a READ connection, the write lock only when a history row is due. |
| CU2-18 | Temperature evaluator: one SAVEPOINT per unit; a unit that raises is rolled back alone and logged (`failed` counter). Maintenance reminders not touched (not in this row's files). |
| CU2-22 | HACCP report capped at 3,000 unit-days (`422 report_too_large`, he + en). |
| CU2-23 | Water customer create / patch replies carry contact fields only with `water.bills` (as the GET). |
| CU2-24 | Water version correction: moving the date earlier into a span an issued bill of the tariff covers is refused (`tariff_period_sealed`); optional `base` (values the editor saw) -> `revision_conflict` on a mismatch. Additive. |
| CU2-25 | Water abnormal-consumption baseline uses only days covered >= 90 % (DST-aware day length). |
| CU2-26 | Water sampler: a fresh stop event per thread, so OFF then ON during a tick restarts sampling. |
| CU2-27 a, c | Water retention keeps the quarter-hours of open draft bills (electricity's rule); the tariff listing parses the sealed set once per request. |
| CU2-28 a, c | A typed "1,500" (thousands comma) is refused `ambiguous_comma` instead of read as 1.5; an electricity logo upload / removal keeps the unsaved business fields and terms. |
| CU2-33 | `test_emergency_readiness_295`: the verdict assertion is now the real one (`not_ready`). |

Not done here (recorded for the lead): CU2-27 b (water alert log retention / SQL paging), CU2-28 b (VAT card hides a scheduled
rate; no delete) and d (estimate label) - UI / schema work beyond a fix row; the "refuse a correction older than the kept data" half of
CU2-27 a. Maintenance reminders' isolation (CU2-18 second half) and insights / maintenance lows belong to the other rows.

No look changes beyond a new grey "partial" day word in the HACCP table and a red E02b row / banner in the existing styles, so no
compare page and no pixel baselines.

## Tests

New: `tests/test_util_a_emergency_2570.py`, `tests/test_util_a_temperature_2570.py`, `tests/test_util_a_water_2570.py`,
`tests/test_util_a_electricity_2570.py`, `frontend/tests/unit-tariff-edit-2570.spec.ts`.

Runner, slot B (jobs `p2570_fixutila_t1.sh`, `p2570_fixutila_t2.sh`, `SW_WIRE_STRICT=1`, one pytest process per file):

| Run | Result |
|---|---|
| BEFORE (base f7f91d216 + the new tests) | emergency 7 failed; temperature 6 failed; water 10 failed; electricity 2 failed, 1 passed (the rename-alone regression test, passes before and after by design); unit spec `unit-tariff-edit-2570` fails to load (module missing) |
| AFTER (this branch) | emergency 7 passed; temperature 6 passed; water 10 passed; electricity 3 passed |
| AFTER, affected existing files | `test_emergency_readiness_295` 22, `test_readiness_96` 21, `test_active_user_rest_2438` 15, `test_infra_temperature` 59, `_phase3` 41, `_report` 15, `test_temprep_295` 11, `test_tempreport_297` 18, `test_tempreport_2310_security` 12, `test_wire_temperature_2450` 1, `test_water_meters_s1` 19, `test_water_alerts_s2` 15, `test_water_billing_s3` 20, `test_data_rules_water_2540` 4, `test_data_rules_2_water_2550` 2, `test_energy_billing_api` 37, `test_energy_tou_billing` 21, `test_energy_manual_readings` 14, `test_tariff_names_en_2440` 6, `test_i18n_errors_en_2520` 9, `test_janitor` 12, `test_singletons_registered` 4, `test_comms_utilities_fix_2570` 6 - all passed, 0 failed |
| Frontend | `tsc -p tsconfig.json` pass, `tsc -p tsconfig.tests.json` pass, eslint (changed files) pass; unit specs (tariff-edit, electricity billing / readings, emergency, temperature x2, water billing, i18n cal-elec lint / completeness, ar-ru completeness, en ratchet, lang packs, tariff names) 108 passed |

`scripts/i18n_backend_errors.py`: 0 refusal texts without English (two added to `error_text_en.json`). `ruff check` on the changed files: pass.

NOT_RUN: browser specs (evidence / layout / pixel - no look change that needs them; electricity-accounts tariff dialog spec left to the
train gate), the full backend suite (only the files above), lab.
