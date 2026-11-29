# GATE-RUN2-FIX-2570 - wire ratchet after FIX-TK5-2573

## Why
FIX-TK5-2573 added `POST /tickets/rfqs/{rfq_id}/vendors/{vendor_id}/link/new` to the
2.57 train without a wire response model. `scripts/wire_ratchet.py` on the train head
(aaadfbb3d) reports `tickets_rfq 50->51`, so `test_wire_ratchet_2480.py` fails there.
Found by the RFQ-FIX6-2580 row; confirmed by the lead on a clean export of aaadfbb3d.

## Change
- `scripts/wire_ratchet_baseline.json`: `tickets_rfq` 50 -> 51, total 897 -> 898
  (`wire_ratchet.py --ratchet --allow-raise`).

## Reason for the raise (required by the ratchet)
The train is frozen for release; modelling the full RFQ answer is new work. The raise
is the documented single route above. Follow-up in 2.58: model that route (or the RFQ
detail answer it returns) and lower the baseline back to 50 or below.

## Tests
- `scripts/wire_ratchet.py` on aaadfbb3d: UP `tickets_rfq 50->51` before; in balance after.
- `smplwise_vms/backend/tests/test_wire_ratchet_2480.py` (PC): 3 failed / 4 passed before; 7 passed after.

# Gate run 2 (release/2570-train @ aaadfbb3d, --full, shards 4): the other 28 failures

Gate report: `gate_release-2570-train_aaadfbb3d.gate2.md` on the runner (31 test failures, 0 hard, 246 flaky).
Every failure below was reproduced or re-run on the PC at aaadfbb3d + this branch before any change.
No product code changed: every red here is a stale test or an environment crash. No door / lock / alarm
rule was weakened; the two door tests now assert the stricter rule in addition to what they asserted before.

## Table

| failure | class | what changed | evidence (PC) |
|---|---|---|---|
| `test_wire_ratchet_2480.py` x3 | stale baseline | see the first part of this note (`tickets_rfq` 50 -> 51) | 3 failed -> 7 passed |
| `test_fake_doorwin_closed_rule_sr1.py::test_ha_lock_service_sites_are_pinned` | stale pin | FIX-AUTOMATION3-2571 (CD3-20) added `lock.open` as a KEY of two guard tables that ADD a check: `automation_ops.SCENE_STEP_UP` (a scene member's `lock.open` asks the `door.open` step-up) and `automation_scope.GRANT_FOR` (a `lock.open` step needs `door.unlock`). Reviewed against CR-033 / SR-1: never a call, nothing is sent by that name. Both pinned with the reason | failed (2 extra sites) -> passed |
| `test_intercom_adapter.py::test_the_reads_never_hold_the_write_lock_while_wiskey_answers` | stale count | FIX-SA5-2573 (SA5-07) added `GET` / `PUT /access-control/parity/checklist` to the reads router. The GET is on the read connection (checked like every read); the PUT stores the administrators' ticks (a setting) on the write connection by design and never asks WisKey. The test now checks the GET routes (25 + 1 + 1 + 3) and pins the one non-GET route by name | `31 == 29` failed -> passed |
| `test_no_ip_literals.py::test_no_unlisted_private_ip_literals` | stale test data | `test_fix_vd4_2572.py`: the pinned music address is never connected (mock transport), now the RFC 5737 `192.0.2.50`. `test_fix_core3_2571.py`: the mail SSRF guard test needs real link-local / mapped and LAN literals (it proves which are refused and which allowed), so the file is allowlisted with that reason | failed (2 files) -> passed |
| `test_gate_hygiene.py::test_no_test_asks_the_machine_for_today` | stale test | `test_tickets_tk4_2572.py:172` used `dt.date.today()` for the payment date; now `hygiene.installation_day()` | failed -> passed; `test_tickets_tk4_2572.py` passes |
| `test_wxd10_door_jobs.py::test_wxd10a_disable_and_list_then_undo_restores_exactly_that_item` | stale test (the product is stricter, correctly) | FIX-AUTOMATION3-2571 (CD3-21): re-enabling judges the item's closure, and its `lock.unlock` asks `door.unlock`, which is granted by name and never implied by the administrator roles. The test now asserts that the undo is REFUSED without the grant (403 `grant_required`, the item stays off, the record stays handled, the refusal is audited), then grants `door.unlock` and asserts the undo as before; the audit list gained the refused row | 403 `grant_required` failed -> passed |
| `test_wiskey_door_enable.py::test_d10a_enabling_an_automation_with_a_door_step_is_refused_disabling_is_not` | stale test (same rule) | with the editor block set to `allowed`, enabling 8101 (a script that unlocks a WisKey door) is now refused for lack of `door.unlock`; the test asserts that refusal, grants `door.unlock`, then asserts the enable as before. The door-block refusals before it are unchanged | 403 failed -> passed |
| `unit-cx-parse-action-2450.spec.ts:53` (3 projects) | stale record (intended behaviour change) | FIX-AUTOMATION3-2571 (CD3-19) made a locked step's effects the union of `target` / `entity_id` / `data.entity_id` (Home Assistant merges them; the backend twin `automation_model.step_entity_union` agrees). One recorded input, `{action: light.turn_on, data: {entity_id: light.a}}`, now has effects `["light.a"]` instead of `"unknown"` in the 3 contexts. Re-recorded with `SW_CX_RECORD=1`; the diff is exactly those 3 lines | failed -> passed; all 15 `unit-cx-*` specs pass |
| `home-simple-2421.spec.ts:147`, `home-wall-night-2500.spec.ts:186` | stale test | the installation radios are controlled (FIX-FE-2570 FE-02, FIX-MH4-2572 MH4-10: drawn `live()` from the saved settings): a press only asks and the radio moves when the saved answer re-renders it. Once a "saved" message shows, the next press re-renders before the answer, so `locator.check()` (which reads the state at once) failed on the 2nd radio. The specs click and then wait for `toBeChecked()`; the saved bodies are asserted as before | failed (`kiosk_exit:none` / `wall_night_dim:strong`) -> both whole files pass (desktop) |
| `evidence-fix-automation2-2570.spec.ts:44`, `evidence-tickets-create-assign.spec.ts:43`, `layout-messaging-accounts.spec.ts:36`, `layout-playback-grid-2443.spec.ts:41` / `:71`, `unit-fix-fe3-2571-ui.spec.ts:149` | environment (time limit under memory pressure) | none | every one passed on the PC (desktop, 3 workers, no retry) - run (1) below; the only failures of that run were the two radio specs |
| `layout-st7-ui.spec.ts:56`, `layout-tickets-tabs.spec.ts:81` x4, `smoke-skinfound-297.spec.ts:91` / `:138`, `unit-fix-fe3-2571-ui.spec.ts:100` / `:204` / `:261` | environment crash ("Target crashed" / "Page crashed") | none | the runner's kernel log shows 113 out-of-memory kills of `chrome-headless` between 13:25 and 14:04 UTC, inside the gate window (other jobs ran on slot B). Alone on the PC (desktop): all passed - `layout-st7-ui.spec.ts:56` 8/8, `layout-tickets-tabs.spec.ts:81` 4/4, `smoke-skinfound-297.spec.ts` 3/3; the `unit-fix-fe3-2571-ui.spec.ts` ones in the run above |

## Tests run (PC, Windows, Python 3.12 venv, Node 24, Playwright 1.63)
- Backend: the 6 failing tests before the change: 6 failed. After: `test_fake_doorwin_closed_rule_sr1.py test_intercom_adapter.py test_no_ip_literals.py test_gate_hygiene.py test_wxd10_door_jobs.py test_wiskey_door_enable.py test_tickets_tk4_2572.py test_fix_vd4_2572.py test_fix_core3_2571.py test_wire_ratchet_2480.py test_fix_automation3_2571.py`: 317 passed, 0 failed (exit 0).
- Frontend: `unit-cx-parse-action-2450.spec.ts` failed before, passed after; all 15 `unit-cx-*` specs passed (unit config). `tsc --noEmit -p tsconfig.tests.json`: clean.
- UI (preview of a local build of this branch, desktop project): (1) before the change, the gate-failed tests of 7 files (`home-simple-2421.spec.ts:147`, `home-wall-night-2500.spec.ts:186`, `evidence-fix-automation2-2570.spec.ts:44`, `evidence-tickets-create-assign.spec.ts:43`, `layout-messaging-accounts.spec.ts:36`, whole `layout-playback-grid-2443.spec.ts` and `unit-fix-fe3-2571-ui.spec.ts`; `--retries=0`): 26 passed, 2 failed (the two radio specs), 4 skipped (the FE3 shots); (2) after the change, `home-simple-2421.spec.ts` + `home-wall-night-2500.spec.ts` whole files, `layout-st7-ui.spec.ts:56`, `layout-tickets-tabs.spec.ts:81`, `smoke-skinfound-297.spec.ts`: 32 passed, 0 failed; (3) `unit-cx-parse-action-2450.spec.ts` in all 3 projects: 3 passed.
- NOT_RUN: the tablet / mobile projects of the UI specs on the PC; the runner (the targeted gate re-run is the lead's).
