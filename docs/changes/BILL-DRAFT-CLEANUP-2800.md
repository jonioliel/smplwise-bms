# BILL-DRAFT-CLEANUP-2800 - days whose bill was cancelled stay visible until they are billed or given up

Target 2.80. Branch `pilot/BILL-DRAFT-CLEANUP-2800`, base `49c8984ec` (`pilot/TURNOVER-SEAL-2790`, part of 2.79). Electricity and water: one ledger, one
rule, one part of the screen. Extends `docs/changes/DATA-RULES-2-2550.md` (2).

**No migration.** The API changes are additive (ADR-015). Permissions unchanged: `energy.bills` / `water.bills` decide about the days.

## What was wrong

A bill is cancelled and its days wait in a new draft that a person made, or in a correction. The retention removes a draft after
`energy.draft_retention_days` (30). The automatic pass had settled the period when it made the first bill, so nobody makes another one, and
the account warned only about days between two issued bills. When the cancelled bill was the first or the last one, its days were on no bill
and nothing said so. The behaviour is the same in 2.78.0.

## The rule now

1. **The draft stays.** A draft that a person made, or a correction, is not removed while it is the only one that bills days of a cancelled bill
   (`bill_ledger._waits`, `bill_gaps.only_draft`). As before, a correction whose bill still stands can go, and so can a draft of days that nobody billed.
2. **The account names the days.** From its first bill to its last one, issued or cancelled, every day that is on no bill and on no draft is a
   gap. `cancelled` says whether a bill of these days was cancelled. Two cancelled bills that follow each other are two gaps, so each gets a bill
   of its own period. Days outside the time of the account's customer are not named: no bill can be made for them there.
3. **Two ways to close it.** "Prepare a draft for these days" makes a draft of exactly these days and opens it. "No bill needed" asks why; the
   reason is kept with the days, who decided and when, in a quiet list at the end of the account page, with a way to bring the warning back.
4. **A turnover does not ask again** about days that were given up (`customer_turnover._holes`).

A draft whose days were given up is an ordinary draft again and is removed after 30 days.

## API

| call | |
|---|---|
| `GET /energy/accounts/{aid}/status`, `GET /infra/water/accounts/{aid}/status` | `billing_gaps: [{from, to, cancelled}]`; `days_given_up: [{from, to, reason, at, by}]` only for whoever may see the bills |
| `POST …/accounts/{aid}/days-without-bill` `{from, to, reason}` | 422 `reason_required` without a reason; 409 `gap_changed` when these are not the days of one gap any more |
| `DELETE …/accounts/{aid}/days-without-bill?from=&to=` | takes the decision back; 409 `gap_changed` when there is none |

Both answer `{billing_gaps, days_given_up}`. Kept in one settings row for each account that has such days
(`billing.given_up.<energy|water>.<account id>`). The audit rows (`account.days_given_up`, `account.days_taken_back`) name the days, never the reason.
Nothing is written into a bill: an issued bill stays as it was, to the byte.

## Files

`services/bill_gaps.py` (new: the gaps and the decisions), `services/bill_ledger.py` (`_waits`; `billing_gaps` moved out), `services/customer_turnover.py`,
`routers/energy_billing.py`, `routers/water_billing.py`, `wire/`, `frontend/src/electricity/bill-gaps.ts` (new, used by both account pages),
`elec-account-page.ts`, `screens/water/page-accounts.ts`, the two API clients, the electricity mock, English texts.

## Tests

Linux test server, 23.12, one copy of `49c8984ec` with this change. No full gate was run on this branch.

- Before the change: the six cases of the retention in `test_bill_draft_cleanup_2800.py` fail on v2.78.0 and on `49c8984ec`, with the same
  result, and six pass.
- `test_bill_draft_cleanup_2800.py`, `test_turnover_correction_2800.py`, the two `test_bill_ledger_*`, `test_data_rules_*` of billing and water,
  `test_turnover_seal_2790.py`, `test_energy_billing_api.py`, `test_water_billing_s3.py`: 170 of 172 passed. The other two compare the SQL trace of the
  retention, which now reads the bills of the account and the days that were given up; it was recorded again
  (`bill_ledger_b_sql_golden.json`) and then both ledger files and the new file passed (58).
- `test_customer_turnover_2780.py` and the neighbours of the bills (an account that passes on, corrections of customers, tariffs, opening
  readings, the home page): 276 of 277 passed. The other one changed on purpose: on an open account the draft that a person made after a cancelled bill now
  stays, where the automatic run used to make another one. After the change of the case the whole turnover file passed.
- The contracts (wire types and coverage, error envelopes, route table, client route cache): pass, except `test_count_forms_2660.py`, one case about a text
  of the customer corrections, which fails in the same way without this change.
- The static checks of the gate (`gen_wire_types --check`, the ratchets, `ruff`, unused exports, lazy tags): all 0. `tsc` for the app and the tests: 0 errors.
- Browser: `bill-gaps-2800.spec.ts` 15 passed (desktop, tablet, phone); `pixel-data-rules-2-2550.spec.ts` 12 passed with eight new baselines of the
  warning (before the update the eight failed and the four of the generator passed); `electricity-accounts`, `electricity-bills` and
  `evidence-wkwater-2331`: 49 passed, 1 skipped (desktop). Unit group: 96 passed, 4 skipped.
