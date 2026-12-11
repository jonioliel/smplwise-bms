# SMALL-FIXES-2631 - small fixes after 2.63.0 (the device test's door mark, demo rooms, a runner self-test step)

Branch `pilot/SMALL-FIXES-2631` from `origin/release/2630-all` (`0c348b87f`), worktree `C:\cloude\wt-smallfix-2631`. Target: after
2.63.0 (the next train). Not merged. No device, lab, recorder, station or home-system contact; the Ubuntu runner was not used.

## DRAFT CHANGELOG (doc only - the release assembly writes the real line)

- HE: בבדיקת אוטומציה או לוח זמנים על ההתקן, צעד שפותח דלת מסומן לפי תשובת העמדה כמו בכל מקום אחר: סימן הצלחה רק כשהעמדה אישרה את
  הפקודה (או אישרה והשלימה), "הפקודה התקבלה" בלבד מוצג בצבע ניטרלי עם סמל דלת, ותוצאה לא ידועה כתומה ולעולם לא כהצלחה. מצב הדגמה מציג
  חדרים למצלמות (ברשימת המצלמות ובעץ האזורים של קיר המצלמות).
- EN: In an automation / schedule device test, a step that opens a door is marked by the station's answer as everywhere else: the success
  mark only when the station accepted the command (or accepted and completed it), "the command was received" alone in a neutral tone with
  a door icon, and an unknown outcome amber, never as a success. Demo mode shows the cameras' rooms (the camera list and the camera wall's
  area tree).

## 1. The device test marks a door by its shared level (DOOR-RESULT-2630 known limit)

DOOR-RESULT-2630 (section 6) left: "The automation / schedule test dialog shows the level's words but keeps its own 'done' mark for
`received` too (its outcome model has only done / unknown / error)." So a door whose answer carried no station acknowledgement
(AKUVOX-UNLOCK-2621 review H1, `received`) still got the green check, and a failed door used the generic "the action" wording.

Now (`frontend/src/screens/automation-device-test-logic.ts`, `automation-ext-dialogs.ts` `<kav-device-test>`):

| door answer (`api/door-result.ts`) | step state (`data-kav-step-state`) | ring | line |
|---|---|---|---|
| `completed` | `done` | check, success colour (as before) | "פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: ..." |
| `accepted` | `done` | check, success colour (as before) | "פתיחה נשלחה · הפקודה התקבלה בעמדה" |
| `received` (no acknowledgement; no `release` - an older add-on) | `sent` (new) | the door icon in the plain grey ring (the notification dialog's `info` look), never the success colour | "פתיחה נשלחה · הפקודה התקבלה" |
| unknown (504 `door_outcome_unknown`, a dropped connection) | `unknown` | number, amber border (as before) | the door's own "לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת" |
| refused / not sent | `error` | number, red border (as before) | the server's sentence |

- `DeviceOutcome` gains `sent` (ranked done < sent < unknown < error, so a step with one `received` door is neutral, never done).
  `doorStepOutcome()` maps every shared door outcome; `restoreSettled()`: a restore whose door reports only `received` is over (nothing
  more to put back, nothing shown as done).
- A failed `lock.unlock` reads through `doorFailure(e, 'tile')` - the tile route's rule every door surface uses (`details.outcome` first,
  a 4xx a refusal, the rest unknown); the classification is the one the dialog already had (`physicalOutcome`), only the words follow
  the door surfaces. A plain (non-WisKey) lock's success keeps the dialog's own words and check (`doorOfRecord` returns null for it).
- No new control, text, colour or style rule; no scroll. The step's "שוב" button and the one-confirmation-per-press rule are unchanged.

## 2. Demo mode seeds the cameras' rooms

CAMWALL-FOLLOWUP-2631 section 3: "The backend's demo mode (CR-READY96, `services/demo_mode.py`) seeds no map anchors and no rooms". Now
`_seed` calls `seed_rooms()` (only from `build()`, i.e. only on the separate demo file):

- `_ROOMS` per dataset, the shape of the frontend demo wall (`frontend/src/fixtures/catalog.ts` `demoWallRooms` on that branch): rooms on
  the dataset's floors, one room on no floor, some cameras in no room.

  | dataset | rooms (floor) | cameras in no room |
  |---|---|---|
  | residential | כניסה (קומת קרקע), סלון ומטבח (קומת קרקע), חצר (none) | חניה |
  | office | כניסה ולובי (לובי), אולם עבודה (קומה 1), חדר ישיבות (קומה 1), מטבחון (קומה 2), חניון (none) | מחסן, גג, מעלית |
  | retail | כניסה וקופות (אולם מכירות), אולם מכירות (אולם מכירות), מחסן ורציף (מחסן), חניה (none) | מעבר ב |

- A room is a home-platform area (`services/camera_rooms.py`), so the example gets the home platform's floors (`ha_floors`
  `demo-ha-floor-<i>`, one per demo floor, same names) linked to the demo floors (`home_floor_links`), the rooms as its areas (`ha_areas`
  `demo-area-<key>`, on their floor or on none), and each listed camera's room as a manual choice (`camera_rooms`) - the demo has no
  home-platform camera entity to work a room out from. Fixed ids, `INSERT OR IGNORE`: a second call changes nothing. The
  `new_installation` scenario (no camera) seeds no room; `cameras_offline` keeps every room.
- What a demo shows: `GET /cameras` lists `rooms` and each camera's `room_id`; the wall's tree / area filter get room rows. The demo
  cameras have no map anchors, so the list names no `floors` and each room's `floor_id` is `null` there (the server's rule: never a floor
  the caller was not given) - the tree shows the rooms as their own rows, like a site whose cameras are not on the map. The room editor
  (`GET /cameras/{id}/room`) groups the choices by the example's floors.
- Known limits (written into the module docstring): no map anchors (a separate row if wanted - it needs a demo plan image); the slice-1
  limit of demo mode applies - a home-platform registry refresh during a demo rewrites `ha_floors` / `ha_areas` in the demo file, after
  which the stored rooms are ignored (a manual area that is no longer known is dropped on read).

## 3. Other small items (the lead's item 3)

Picked (each small, safe, no owner decision):

- **GATE-MEM-2630 section 7, step 3** (RELEASE-2630-ALL section 6.1: "Two did not run there as section 7 writes them (a gap in the note,
  not in the tooling)"): the runbook now runs `selftest_gate_mem_2630.py` and `selftest_engine_sync.py` from the install checkout
  (`~/work/install-2630/scripts/gate`) - part W of the first reads `release_gate.sh` next to itself and the installer puts that file in
  `~` only (`engine_sync.py` `"release_gate.sh": ["release_gate.sh"]`); the second is in no install set. Doc only; no gate tool changed
  (the runner's drift check compares tools, not notes).
- **A failed door in the device test** words its line like every door surface (section 1, folded into item 1's commit).
- `docs/changes/DOOR-RESULT-2630.md` section 6: the closed limit is marked closed.

Left (not small, not safe here, or an owner / design call):

- A converted automation / schedule run that opens a door (`door_run_guard.open_plan_doors`) still reports per-door "sent"; the run
  answer's `doors` is not read by any screen today - wording it needs a new result view (a row of its own).
- On the phone wall the "הנתונים אינם עדכניים" chip of a stale tile covers most of its "דמו" badge (RELEASE-2630-ALL section 6.1
  observation) - where the two go is a look decision, and it moves the freshly refreshed `live-wall-ready-*-mobile` baselines.
- Demo map anchors (rooms on floors in the camera list) - needs a demo plan image and asset rows; a separate row.
- The three per-request release notes of `intercom_sync.py` as catalogue notes - already done on `pilot/I18N-SYSNOTES-2631`.
- I18N-SYSNOTES-2630 open questions (bill notes, answer-time notes), HEADER-ORDER-2620's always-stacked wall, WALL-ROOMS-2630's
  "entity area equal to the recorder's" limit, CAMWALL-REDESIGN-2630's 1920 title row / drawer scroll: owner or design decisions.
- DOOR-RESULT-2630: no mocked-backend browser spec for the entry centre and the devices tiles / map door line (test-only, more than an
  hour with the tile and map mocks); `evidence-wiskey-actions` still needs SW_LIVE.

## 4. Files

| File | Change |
|---|---|
| `frontend/src/screens/automation-device-test-logic.ts` | `sent`, `doorStepOutcome`, `restoreSettled` |
| `frontend/src/screens/automation-ext-dialogs.ts` | a door step by its level; a failed door through `doorFailure(e, 'tile')`; the door icon for `sent` |
| `frontend/tests/unit-small-fixes-2631.spec.ts` | new (Node): every vector of `fixtures/akuvox_unlock_2621.json`, success and error; source guards |
| `frontend/tests/evidence-small-fixes-2631.spec.ts` | new (mocked backend, the editor's own styles adopted): four door steps, computed ring colours |
| `docs/design/evidence/SMALL-FIXES-2631/` | `device-test-door-levels-{desktop,mobile}.png` |
| `smplwise_vms/backend/smplwise/services/demo_mode.py` | `_ROOMS`, `seed_rooms`, docstring limits |
| `smplwise_vms/backend/tests/test_demo_rooms_2631.py` | new |
| `docs/changes/GATE-MEM-2630.md` | section 7 step 3 |
| `docs/changes/DOOR-RESULT-2630.md` | section 6: the limit closed |
| `management/tasks.json`, `requirements.json`, `test_catalog.json` + regenerated views | the row `SMALL-FIXES-2631` (REVIEW) |

## 5. Tests (PC, 2026-12-11; Node 24.21.0, venv Python 3.12; the workstation shared with other agents)

| check | command | result |
|---|---|---|
| unit (item 1) | `npx playwright test -c playwright.unit.config.ts tests/unit-small-fixes-2631.spec.ts tests/unit-physical-confirm-2540.spec.ts tests/unit-door-result-2630.spec.ts` | **25 passed** (5 new) |
| unit (touched neighbours) | same config: `unit-sw-tabs-2460` (scans the dialog), `unit-i18n-en-ratchet-2490`, `unit-small-fixes-2631` | **24 passed** |
| evidence (item 1) | `vite build`, then `SW_BASE_URL=http://127.0.0.1:4631/ SW_SHOTS=1 npx playwright test tests/evidence-small-fixes-2631.spec.ts --project=desktop --project=mobile --project=tablet` | **2 passed, 1 skipped** (tablet: the spec is desktop + phone, like 2540's) |
| evidence regression | same preview: `evidence-physical-confirm-2540`, `evidence-door-result-2630`, `--project=desktop --project=mobile` | **38 passed**; the DOOR-RESULT-2630 evidence pictures that spec rewrites were restored (`git checkout`) |
| backend (item 2) | venv, `SW_WIRE_STRICT=1`, `-p no:xdist`: `test_demo_rooms_2631`, `test_readiness_96` (demo mode), `test_wall_rooms_2630`, `test_fleet_report_215`, `test_readyfleet_295`, `test_akuvox_readonly_round3_2610`, `test_db_conn_pool` | **160 passed**, exit 0 (`test_demo_rooms_2631` alone: 6 passed) |
| backend fail-before | `test_demo_rooms_2631` with the base `demo_mode.py` (stashed) | red: `test_every_dataset_has_rooms_like_the_frontend_demo[office]`, `[retail]`, `test_seeding_the_rooms_again_changes_nothing` among the failures (only the last lines were printed) |
| ruff F | `python -m ruff check --select F smplwise tests/test_demo_rooms_2631.py` (Python312) | All checks passed |
| backend i18n | `scripts/i18n_backend_errors.py`; `scripts/i18n_system_notes.py` | without English 0; system notes 46 sites in 14 modules (= the release) |
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 (after the last spec edit) |
| lint | `npm run lint` | exit 0 |
| unused exports | `node scripts/unused-exports.mjs --enforce` | OK (unreferenced 46, file-local 52 = baseline) |
| i18n ratchet | `node scripts/i18n_missing_keys.mjs --ratchet` (repo root) | exit 0: missing 20, identical 3, hebrew 0, gap 4, placeholder 1, hard-coded 0 -> 0; `EN_RATCHET.json` unchanged |
| design ratchet | `scripts/design_ratchet.py` | no count above the baseline (color 1984, px 25500, undefined-token 0, native-dialog 3, native-select 262, native-table 58, hand-switch 160, scroll-container 13) |
| build + entry budget | `npx vite build`; `node scripts/bundle-budget.mjs --dir dist --enforce` | exit 0; entry **650,777 B gzip** (19,223 under 670,000), raw 2,236,625 B; deny-list 0 mock modules |
| registry | `scripts/project_status.py --write` | PASS, 917 tasks, 1031 requirements (the script wrote CRLF on Windows; converted back to LF before the commit) |

The evidence spec mounts `<kav-device-test>` in a shadow root that adopts the automation editor's own finalized styles
(`customElements.get('automation-builder').elementStyles`) on a host with the editor's glass attributes, so the ring colours it
compares are the product's.

NOT_RUN: the full backend suite and the full unit lane (only the files above); `tsconfig.scripts.json` (no script changed);
`gen_wire_types.py` / `api_inventory.py` (no route or wire change); the device-test evidence on tablet (the spec's own skip); the pixel
lane and the release gate (the runner - not used, by instruction); a demo on a real add-on; anything on a door, station, recorder or the
lab.

## 6. Pixel baselines (Linux) that will need a runner refresh

None expected. No `toHaveScreenshot` spec opens the device test (`pixel-physical-confirm-2540` shoots the NVR pulse only; scan of the
pixel specs for `kav-device-test` / `device-test`: none), and the demo rooms are backend-only (the visual matrix runs the frontend demo,
no backend demo mode). The evidence pictures above are evidence only, not baselines.

## 7. Rollback

Revert the branch's commits. No migration, setting, route or wire change. A demo started after a revert has no rooms again (the demo
file is rebuilt on every start); nothing of it reaches the real database.
