# FOLLOWUPS-2610 - the small follow-ups of the 2.60 review (L3, L4, L8) and the Akuvox read-only open questions 2 and 3

Row for 2.61. Base: `origin/release/2610-all` (ca1eadedd). Branch `pilot/FOLLOWUPS-2610`, worktree `C:\cloude\smplwise-fu2610`.
Sources: `private/planning/review_2600c.md` (L3, L4, L8) and `docs/changes/AKUVOX-READONLY-2610.md` sections 7-8 (open questions 2 and 3).

## What changed

| Item | Before | After |
|---|---|---|
| L3 - wall row and dropdown placement 3 | Reproduced on the PC (preview build, mocked API, `ui.tabs_mode=dropdown`, `ui.dd_place=3`, capsule): the wall kept its controls on the title's row (`data-actions=row`), leaving no gap after the title, and header-fit pushed the chips past every control - over the recorder pill at 1920 and over the brand corner at 1680. No fallback (`data-dd-fallback` stayed empty, `data-dd-fit` set), so the chips covered controls for good. Worse than the review's reasoned risk (a fallback). | header-fit publishes the chips' measured span plus a gap each side (`--sw-dd-span-room`) and sends `DD_ROOM_EVENT` (`sw-dd-title-room`) when it changes or when the route falls back. The shell exposes it as `--sw-dd-title-room` in placement 3 only. `sw-page actions-inline` subtracts it from the room of the title's row (`fitActions`) and, in the row mode, keeps it free as the title block's end margin, so the chips land between the title and the controls. When they do not fit (1440, 1680, 1920 with the brand corner) the controls take the full row under the title; at 2560 everything stays on one row. Nothing reserved before the first measurement (no px fallback): the chips stay hidden until `data-dd-fit`, and the measurement refits the page through the event. |
| L4 - no-change phone save | "שמור" in the phone editor with no change stored the generated phone layout; the area became "hand-arranged": the cameras-first order froze, the separate cards page was gone, the setting no longer applied. | `devices-layout.save()`: an unchanged GENERATED phone layout (no phone layout stored, a desktop layout stored, `!layoutDirty`) is not stored. The note says "לא היה שינוי: פריסת הטלפון נשארת אוטומטית." A changed phone layout is stored as before (it is hand-arranged on purpose). |
| L8 - wall and the dropdown size | The wall's desktop bar always uses the small controls (owner 09.12), the setting did not say so. | Help line under the size previews of "תצוגת לשוניות": "מסך הקיר במחשב משתמש תמיד בבקרות הקטנות, כדי שכולן ייכנסו בשורה אחת." (`data-dd-size-wall-note`, he + en). Honouring `lg` was not chosen: it breaks the one row. |
| Akuvox Q2 - stored automations / scenes | An item that unlocks a read-only station's WisKey lock was refused at save and run, but not flagged on the list. | `automation_view.build_item` adds the warning `station_read_only` ("פותח מנעול של עמדה בקריאה בלבד – לא יופעל") when any sensitive device step is a read-only lock (`automation_scope.read_only_lock`, the same judgement as every save / run path; cached per request). The card and the row show it as a "bad" chip (`itemChips`, `cardChips`), the scene card as its own line (`data-scene-read-only-lock`). Scripts are covered by the same list. |
| Akuvox Q2 - the run path (verified) | - | Arx refuses such an item twice: the door run guard (`door_run_guard`, CR-033 D9) refuses ANY WisKey door step of an Arx-started run first (`door_steps_unresolvable` / `door_step_not_converted`), and behind it `run_reasons` -> `grant_reasons` -> `read_only_lock` answers `station_read_only` (409 `intercom_station_read_only`) - the layer that holds once door steps are converted. Tested: run, enable and scene apply answer 409, nothing reaches Home Assistant; the rights layer answers `station_read_only` for the unlock and the scene, not for a lock action. |
| Wire drift found (Q2) | Under `SW_WIRE_STRICT=1`, `GET /automations` answered 500 once a listed editable item unlocked a read-only station's lock: the `station_read_only` read-only reason carries `stations` (a list), the list model allowed strings only (`AutomationsItemsItemReadOnly.reasons: list[dict[str, str]]`). Without strict mode the answer went out as built (drift). | `reasons: list[dict[str, str \| list[str]]]`; the detail model's `AutomationsItemReadOnlyReason` gains `stations: list[str]` (optional). Generated `wire-automations.ts` regenerated. |
| Akuvox Q3 - acceptance page | The pulse was hidden at a read-only station (`can_pulse` false) but the line read "אין לך הרשאה לפתוח דלתות בעמדה הזו". | Wire: `GET /wiskey-validation` station rows carry `read_only: bool` (required; judged for the local system administrator who could pulse, as `can_pulse`; false otherwise). The page shows "העמדה מחוברת לקריאה בלבד בגרסה הזו, ולכן אין פתיחת דלת עם עד." (`data-lv-pulse-read-only`) before the permission line. No new route: `contracts/API_INVENTORY.md` (routes only) unchanged; `wire-wiskey-validation.ts` regenerated. |

Texts: every new Hebrew string has its English entry (`msg/devices.ts`, `msg/system-b.ts`, `msg/api-automation.ts`). The backend warning
message is Hebrew like its siblings; the screens render the chip from the code.

## Files

Backend: `services/automation_view.py`, `routers/wiskey_validation.py`, `wire/wiskey_validation.py`, `wire/automations.py`.
Generated: `frontend/src/api/generated/wire-automations.ts`, `wire-wiskey-validation.ts`.
Frontend: `components/sw-page.ts`, `components/page-actions-fit.ts`, `shell/header-fit.ts`, `shell/sw-app.ts`, `screens/devices-layout.ts`,
`screens/system-tabs-mode.ts`, `screens/scenes-panel.ts`, `screens/system-wiskey-validation.ts`, `api/automations.ts`,
`api/wiskey-validation.ts`, en packs `msg/devices.ts`, `msg/system-b.ts`, `msg/api-automation.ts`.
Docs: `docs/architecture/AUTOMATIONS_API.md` (warning code).
Tests: `smplwise_vms/backend/tests/test_followups_2610.py` (new), `frontend/tests/unit-followups-2610.spec.ts` (new),
`frontend/tests/evidence-camwall-one-row-2600.spec.ts` (placement 3 at 1440 / 1920 / 2560), `frontend/tests/evidence-area-cams-paging-2600.spec.ts`
(the no-change phone save, fixture backend), `frontend/tests/evidence-wiskey-live-validation-2390.spec.ts` (the read-only line).

## Results (PC, 09.12; the runner was busy)

| Lane | Command | Result |
|---|---|---|
| Types | `tsc --noEmit -p tsconfig.json`, `-p tsconfig.tests.json`, `-p tsconfig.scripts.json` | PASS (exit 0 each) |
| Lint | `eslint src --pass-on-unpruned-suppressions` | PASS (exit 0) |
| Design ratchet | `python scripts/design_ratchet.py` | PASS: no count above the baseline (px-literal 25508 vs baseline 25509; baseline not lowered) |
| Unused exports | `node scripts/unused-exports.mjs --enforce` | PASS (exit 0) |
| Wire types | `python scripts/gen_wire_types.py --check` | PASS (regenerated `wire-automations.ts`, `wire-wiskey-validation.ts`) |
| Entry bundle | `vite build` + `node scripts/bundle-budget.mjs --dir dist` | entry gzip 642,913 B (limit 670,000) |
| Unit (node) | `playwright test -c playwright.unit.config.ts` unit-followups-2610, unit-camwall-one-row-2600, unit-area-phone-cams-first-2600, unit-review-2600c-fixes, unit-akuvox-readonly-2610, unit-automations-list | 86 passed |
| Backend new | `SW_WIRE_STRICT=1 pytest tests/test_followups_2610.py` | 6 passed. Fail-before (the four backend sources at ca1eadedd, same tests): 5 failed (the list answered 500 under strict wire - the drift above; no `read_only` on the acceptance rows), 1 passed (the site-without-read-only guard, as it should) |
| Backend related | `SW_WIRE_STRICT=1 pytest` test_followups_2610, test_akuvox_readonly_2610 / _round2 / _round3 / _round3_handoff / _review / _ratchet, test_wiskey_live_validation_2390, test_automations_api, test_automations_scope, test_fix_automation3_2571, test_home_scene_manage_2500, test_wire_consumption_2450, test_wire_routers_b/c/d/e, test_wire_drift_2550, test_wire_ratchet_2480, test_wire_route_coverage_2460 | 728 passed, exit 0 |
| Evidence (preview build, `--workers=1`) | `evidence-camwall-one-row-2600` (desktop / tablet / mobile) | 11 passed, 22 skipped (project-bound). The three placement-3 tests are new; fail-before seen on the base build with the same mocked setup (chips over the recorder pill at 1920, over the brand corner at 1680, no fallback) |
| Evidence | `evidence-wiskey-live-validation-2390` (desktop / mobile) | every behaviour test passed, the new read-only test included (desktop + mobile). The 3 "classic is pixel-stable" tests x 2 projects FAILED only because the PC has no win32 baselines (Playwright wrote new ones; deleted, not committed) - the baselines are linux, runner only: NOT_RUN here |
| Evidence (fixture backend `devices_fake_ha.py`, `SW_LIVE=1 SW_DEVICES_FIXTURE=1`) | `evidence-area-cams-paging-2600 -g "FOLLOWUPS\|PHONE-CAMS-FIRST"` | 4 passed (the new no-change phone save on desktop, the three cameras-first phone tests). Fail-before of the new test: NOT_RUN (by the code the base PUTs the layout - the area screen has no extras) |
| Evidence | `evidence-automations-list` (all projects) | PASS (part of a 273-test run: no failure in this file) |
| Evidence | `dropdown-capsule`, `evidence-tabs-dropdown-settings` on the PREVIEW build | 24 failed - all `Failed to fetch dynamically imported module /src/shell/tabs-mode.ts`: these specs import source modules and need the Vite dev server, not the preview (harness, not product) |
| Evidence (Vite dev server, desktop) | `dropdown-capsule`, `evidence-tabs-dropdown-settings` | 41 passed |

Evidence PNGs the runs rewrote on the PC (`docs/design/evidence/CR-017/s3/*`, `docs/evidence/tabs-dropdown/*`) were reverted, not committed.

NOT_RUN: the tablet / mobile projects of the two dev-server specs, the runner gate and the linux pixel baselines (the acceptance page, the settings card "תצוגת לשוניות" now has one more line under
the size previews - its pixel baselines, if any cover it, need a refresh on the runner), the live lab, `scripts/api_inventory.py` (no route
changed), `ruff` (not installed in the repository venv).
