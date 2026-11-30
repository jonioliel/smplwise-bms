# RELEASE-2580-TRAIN - the 2.58.0 train (assembly)

Branch `release/2580-train`, worktree `C:\cloude\smplwise-2580train`, cut from `release/2570-train` at `703b0f898` (2.57 is waiting
for its release gate; 2.58 is re-merged onto `v2.57.0` later - expected). Assembled on the PC only: the runner was down, nothing ran
on it. No tag, no `main`, no `addon` branch, no install, no lab / Home Assistant / device / WisKey contact.

## 1. Merge log

`--no-ff`, in the lead's order, one merge commit each (`merge: RELEASE-2580-TRAIN - <ROW>`); WIRE-ACCESS-2580 squashed (owner's choice).

| # | row | head | merge commit | conflicts | notes |
|---|---|---|---|---|---|
| 1 | `pilot/GATE-ENGINE-2580` | `2e92a1aee` | `9c8f7a1eb` | none | gate tooling (CD5-01 anchor, heavy backend shards, CD5-07 install set) |
| 2 | `pilot/WIRE-ACCESS-2580` (squash) | `64a1b445d` | `761eef1ee` | `frontend/tests/unit-fix-fe2-2570.spec.ts` `NOT_IMPORTED_BASELINE`: the row's shrunk list taken, minus `wire-building-presence` (the train already imports it in `api/building-presence.ts`) | wire ratchet baseline lowered `access_control_door` 1 -> 0 (total 898 -> 897, `wire_ratchet.py --ratchet`, only that router changed) |
| 3 | `pilot/CAL-MINE-SPECS-2580` | `394a9dcba` | `0de3a6aaf` | none | calendar `mine`, sessions / remote sign-in spec data |
| 4 | `pilot/CAL-BILL-FIX6-2580` (not `pilot/CAL-BILL-2580`) | `684039c8a` | `085c9daa4` | none | migration `0229_cal_sync_error.sql` (contains CAL-BILL-2580's commits) |
| 5 | `pilot/FE5-2580` | `7248fd41f` | `4bcb1143e` | 4 files, see 2.1 | FE5-01..07 |
| 6 | `pilot/WA4-2580` | `8e08a030a` | `53449e401` | none (the expected line in `system-wiskey-validation.ts` auto-merged: `askWitness` = awaiting OR `result_unknown`, read through) | WA4-01..04, 06..11 |
| 7 | `pilot/PLAYBACK-DST-2580` | `5e3888dcd` | `9488e69d6` | none | VD2-04 / VD2-10 follow-ups |
| 8 | `pilot/UTIL-FOLLOWUPS-2580` | `c18d74193` | `0d763e4be` | 7 files, see 2.2 | CU2-27 b, CU2-28 b / d, CU2-14 threshold |
| 9 | `origin/pilot/SCHED-NESTED-2580-v2` (not `pilot/SCHED-NESTED-2580`) | `5fed5a982` | `1f01167e3` | 3 files, see 2.3 | only CU2-20 (insights holds) is new; the schedule part was already on the train (stricter) |
| 10 | `pilot/RFQ-FIX6-2580` | `c80d3260a` | `48a23e9a0` | none | contains RFQ-SERVER-LIST-2580 (`4260426c6`, `102f600a2`); not merged separately |
| 11 | `pilot/SMALLFIX-SAFETY-2580` | `6ed887162` | `be3bc43da` | none | six small safety fixes |

Skipped: none.

## 2. Conflicts and resolutions

### 2.1 FE5-2580 against FIX-FE4-2572's installation-zone water screens (manual merge)

- `screens/water/page-usage.ts` `usageBars`: the train's zoned hours / day keys (`zonedParts`, `zonedDayKey`) and `inNight(rules | null,
  zone)` kept; FE5-06's `DayTotals` folding taken (`addHour`: an hour without a reading adds nothing; `isGapDay` -> a gap bar and the
  "no reading" title; `partialNote` in the title). The night part of the title stays omitted when the night window is unknown to the
  viewer (FE4-08). Leak days: FE5-06's `LEAK_EVENT_KINDS` (night flow + burst) keyed with the train's `zonedDayKey(..., waterZone())`.
  Imports: the train's (`elapsedDays`, `viewerNight`, `NightWindow`) + `LEAK_EVENT_KINDS`; `DEFAULT_RULES` / `LeakRules` no longer used.
- `screens/water/page-meters.ts`: the train's `viewerNight` rules in the first load; FE5-06's every-refresh `nightFlows` call keeps the
  train's zone argument.
- `water/ui.ts`: both imports (`zonedUntil`, `chart-dir`).
- `tests/test_doorwin_api.py`: the train's FIX-SA5-2573 / SA5-05 403 for a viewer wins; FE5's `can` pin for that viewer no longer applies
  (the `can.calendar` key is still pinned by `tests/test_fe5_2580.py`).

### 2.2 UTIL-FOLLOWUPS-2580

- `services/water_billing.py`: the train's CU4-17 `amount_so_far` (`_amount_like_bill`, the bill's own rounding) kept; UTIL's additive
  `amount_estimate: True` added after it.
- `services/water_sampler.py`: the retention keeps the train's CU5-01 `keep_readings=manual` / `kept_manual` and adds UTIL's alert-log
  pruning (`alerts_removed`, `alerts_before`, `prune_alert_log`).
- `api/water.ts` `events()`: one options object `{ kind, limit, before }` returning `EventsPage` - FE5-06's `leakEvents` asks by kind,
  UTIL's keyset paging uses `before` / `next_cursor`; the route accepts all three.
- `screens/water/page-accounts.ts`: UTIL's estimate mark on the amount tile and the train's partial-period line on both tiles.
- `screens/water/page-alerts.ts`: both imports (`waterZone`, `alertsPagesCss`).
- `water/i18n.ts` and the en pack: both key groups.

### 2.3 SCHED-NESTED-2580-v2 against the stricter 2.57 schedule rules

FIX-AUTOMATION3-2571 (on 2.57) had already taken this row's schedule code and test (`8788769e5`: "schedule code of d9a5b606e already in,
identical") and then tightened it (R6RA-02 save step-up, R6RA-06 an unreadable marked script asks both step-ups, R6AD-08 empty entity,
`aops.step_up_actions`, `door.unlock` granted by name in the fixtures). Resolved to the train's side: `services/schedule_ops.py` and the
add/add `tests/test_sched_nested_2580.py` (ours). New from the row: CU2-20 in `services/insights_delivery.py` (the `HOLD_*` constants
next to the train's `CLAIM_STALE_S`; `channel_down` / `rate_limited` return `held` after CAL-BILL-2580's CU4-16 pacing reserve; the
claimed row is re-queued `held` by `_finish` as the `retry` path did), `tests/test_insights_hold_2580.py`, the change note.

## 3. Migrations

On the train: `... 0226`, `0227`, `0228_door_emergency_attempt_by.sql` (2.57), `0229_cal_sync_error.sql` (CAL-BILL-FIX6-2580). No other
row adds a migration (`migrations/` and `migrations_energy/` checked for every row); no duplicate number.

## 4. PC checks (real results)

Windows 11 PC, Python 3.12 (`C:\cloude\smplwisebms\.venv`), Node 24.21.0; measured at `be3bc43da` (all rows merged) and, for the three
fixed files, again after their fix. Backend: one pytest process per file, `-p no:cacheprovider`, `SW_WIRE_STRICT=1`, no xdist (not installed).

| Check | Result |
|---|---|
| Backend: the 24 backend test files the rows touched (`git diff --name-only 703b0f898..HEAD -- '*test*'`) + migrations (`test_migrations`, `test_migration_downgrade_check`, `test_migrations_263_upgrade`) + the resolved areas (`test_doorwin_api`, `test_sched_nested_2580`, `test_wire_ratchet_2480`, `test_fix_automation3_2571`, `test_fix_cu5_2573`, `test_fix_fe4_2572_water`, `test_util3_delivery_2571`, `test_util3_billing_2571`, `test_water_alerts_s2`, `test_water_billing_s3`, `test_insight215_slice3`, `test_wire_consumption_2450`, `test_schedules_api`, `test_util_a_water_2570`) - 41 files | 483 passed, 1 failed (`test_insights_hold_2580::test_account_pacing_is_a_hold_too`, merge-caused, fixed in `2ef311c80`; the file re-run after the fix: 5 passed). Migrations: 35 passed |
| `scripts/wire_ratchet.py` | ok, 897 unmodelled = baseline 897 (after the `access_control_door` 1 -> 0 ratchet) |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `scripts/gate/selftest_gate_engine_2580.py`, `selftest_engine_sync.py` (fake data only) | SELFTEST PASSED (both) |
| ruff (rule set F, `smplwise_vms/backend/pyproject.toml`) on the package `smplwise/` | All checks passed |
| ruff F on the 95 changed backend `.py` files | 10 findings, all in row test files (not merge-caused, not in the blocking package lane): `test_tickets_rfq_server_list_2580.py` 7x F811 (pytest fixture `s4` imported and used as a parameter) + 2x F841; `test_util_followups_2580.py` F401 `pytest`. Changed Python outside the backend (gate scripts): clean |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `npm run typecheck` (tests + scripts) | exit 0 |
| `npm run lint` (eslint) | exit 0 |
| Node unit lane, full (`playwright test -c playwright.unit.config.ts --workers=3`, node-only specs; the project has no vitest) | 5875 tests: 5839 passed, 34 skipped, 2 failed - `unit-fe5-2580-ui.spec.ts` FE5-06 refresh (merge-caused, fixed `85fc78094`) and `unit-door-windows-events.spec.ts` canManage pin (stale pin vs FE5-01, fixed `9ef92e302`); both files re-run after the fixes: 17 passed |
| `node scripts/unused-exports.mjs --enforce` | exit 1 - 5 file-local exported types outside the baseline, from the rows (not merge-caused, not fixed here): `EventsPage` (`api/water.ts`, UTIL-FOLLOWUPS), `VatItem` / `VatCard` (`electricity/vat-rows.ts`, UTIL-FOLLOWUPS), `RepeatedHourOption` / `RepeatedHourChoice` (`screens/repeated-hour.ts`, PLAYBACK-DST) |
| Changed JSON files (6) | all parse |

Train fixes (each its own commit, test only):

| commit | fix |
|---|---|
| `85fc78094` | FE5-06's meters refresh spec set no night window; on the train the window starts unknown (FE4-08 `rules: null`) - the spec now sets the window the first load reads |
| `9ef92e302` | `unit-door-windows-events.spec.ts` pinned `.canManage=${d.can.manage}`; FE5-01 made the holidays follow `can.calendar ?? can.manage` |
| `2ef311c80` | `test_insights_hold_2580.py`'s fake pacing gate had only `check()`; on the train the sender calls `reserve()` (CAL-BILL-2580 CU4-16) |

## 5. NOT_RUN

- The release gate on the runner (runner down) - full backend suite, evidence / layout / pixel Playwright suites, page-unit lane
  (`SW_UNIT_PAGES=1`, includes `unit-rfq-list-screen-fix6-2580.spec.ts`), bundle budget, production build.
- Pixel baselines: FE5-07 turns the English water / electricity charts left-to-right - English-interface baselines of them need a
  refresh on the runner.
- Any lab / Home Assistant / WisKey / device check (each row's own lab list stays open).

## 6. Open follow-ups

1. `unused-exports --enforce` fails on 5 row exports (section 4): drop the `export` keyword of the 5 file-local types, or
   `--update-baseline` with a reason - the gate's `gates` script runs it. Recommended: drop `export` (types only, no behaviour).
2. Row test files carry pyflakes findings (section 4); the blocking lane covers the package only, so nothing fails - tidy later.
3. 2.58 is re-merged onto `v2.57.0` after the 2.57 gate (the 2.57 gate fixes must reach this train; re-run the PC checks then).
4. The release gate on the runner (full backend, evidence / layout / pixel, page-unit lane) once it is back; English chart baselines
   (FE5-07) refreshed there.
5. Open questions the rows carry (WA4-2580 stored door events table; each row's lab-check list) stay with the lead / owner.
6. Version files, CHANGELOG, registry (`management/`), UI rebuild: not done on this assembly (the 2.57 practice does them at freeze).
