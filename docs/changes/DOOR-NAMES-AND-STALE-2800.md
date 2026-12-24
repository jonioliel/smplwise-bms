# DOOR-NAMES-AND-STALE-2800 - a door opens over a live connection only; every door has one name everywhere

Written on `pilot/TRAIN-2790` (`ecf2f8d9b`), with `pilot/TRAIN-2800` (`1e7831abee`) merged in. Target release: 2.80. No migration, no new permission, no new route, no new setting.

## The rule

1. **A door opens only over a live WisKey connection, and with Arx's copy of the stations.** One rule in the one door path
   (`open_door`, `routers/access_control_door.py`) for both transports and for every caller: the stations screen, a notification, a
   devices tile, a map or home card, and an automation. Otherwise nothing is signed and nothing is sent, the person reads the same reason
   in both transports, and the audit log has the attempt and its outcome (`not_sent`, with the reason) and where the opening came from. The connection is tried again by itself every
   5 to 60 seconds, and the doors open again with it. The server opens a door also while an announcement plays and the copy of the
   stations waits to be read again.
2. **A call offers only the doors its station can open**, on the home screen as in the call banner (`offeredDoors` in
   `components/incoming-call-logic.ts`). The sentence of the call says only what is offered. On the home screen a question that is already open stays in its
   place; its "yes" waits while the door cannot be opened.
3. **The doors of a guest invitation are told apart.** A door without a name is "lock N" and its station, the number first; two
   doors of one name get their number, or their station when they are at two stations (`guestDoorLabel` in
   `access-control/door-question.ts`, on the rule of `askedDoor`). The server sends the lock's own name (empty when it has none) and
   lists a station with all its doors or not at all. Two stations that carry the very same name, with one unnamed lock each, still read
   alike: the name of one of them has to be changed.
4. **A numbered door is "מנעול N" ("Lock N")**, the word on the button that opens it, on every screen, in every language, and in the
   texts of the server.
5. **A long name can be read whole.** On "תחנות ודלתות" a card, a row and a door button say the whole name when pointed at, and the
   station's own page shows it whole in its heading, on a phone too.
6. **After a choice in the actions menu of a person the focus stays in the dialog** (`holdFocus` in `components/sw-dialog.ts`). It goes to
   the dialog itself, not to a field, so a phone does not open its keyboard.

## "Lock N": every place that changed

| Place | Before | Now |
|---|---|---|
| Access events: the door of an event | דלת 1 | מנעול 1 |
| Access check ("why did it not open"): the list of doors and the answer | כניסה · דלת 2 | כניסה · מנעול 2 |
| Weekly schedules: a door without a name | דלת 2 | מנעול 2 |
| A person's page: the doors at a station | דלת 1; דלתות 1, 2 | מנעול 1; מנעולים 1, 2 |
| A person's permission at a station | דלתות 1, 2 | מנעולים 1, 2 |
| Updating many people: which doors to add | the field "דלתות", with 1, 2, 1+2 | the field "מנעולים" |
| External access: the request form, the list, the approval | דלת 1 | מנעול 1 |
| Technical settings of a door; the installer's screen | דלת 1 | מנעול 1 |
| The live check of a station; the operations of the intercom | דלת 1 | מנעול 1 |
| Opening windows, emergency openings and their notices: a door without a name (server) | דלת 2 | מנעול 2 |
| The refusal for a number the station does not have (server) | לעמדה אין דלת במספר הזה | לעמדה אין מנעול במספר הזה |

Already "מנעול N" before this change: the stations screen, the call banner, the call on the home screen, the entry center.

The same words in English (Lock), Arabic (قفل) and Russian (Замок) where the string is translated. `unit-door-names-2800` keeps the old
word from coming back in the sources of the screens.

Left as they are, on purpose:

* **"ממסר N" (relay)** in the screens of the installer: the relay map, the mapping of locks, the relay inventory. There it is the physical
  output, and it is not always the door of the same number.
* **"דלת" without a number**: column headings, field labels and sentences ("the door will lock again").
* A name a person gave a lock, or WisKey sent, is shown as it is, also when it is "דלת 1".

## Verification

Fakes only: a scripted socket, a fake bridge, invented stations. No station, no WisKey and no door was touched.

| Where, on what | What | Result |
|---|---|---|
| Runner, `84270c4ce` merged into the train (run by the builder of the train) | `test_intercom`, `test_door_live_session_2800`, `test_feed_session_pin_2450`, `test_guest_doors_2800`, `test_wiskey_door_path` | passed |
| PC, before the train was merged in (`06beb1e0b` with the heading and the Russian sentence) | `vite build` | passed |
| PC, the same | `evidence-door-names-2800`, desktop, tablet, mobile | 13 passed, 2 skipped (the keyboard test runs on the desktop only) |
| PC, the same | all unit specs, in four parts (two of them before the Russian sentence was changed) | 7,505 passed, 36 skipped, 1 failed: `unit-public-rfq` (the vendor's quote, not touched here), which passed when it ran by itself |
| PC, the same | 15 neighbouring browser specs, desktop | 307 passed, 8 skipped |
| PC, `b4bf21db4` | `vite build` | passed |
| PC, `b4bf21db4` | `unit-door-names-2800` | 9 passed |
| PC, `b4bf21db4` | `evidence-door-names-2800`, desktop, tablet, mobile | 13 passed, 2 skipped (the same reason) |
| Runner, `84270c4ce` (the code of `b4bf21db4`) | `test_station_actions_2780`, `test_wiskey_installer_technical`, `test_wiskey_live_validation_2390`, `test_wiskey_background` | 107 passed |
| Runner, the same | `test_security_review_wxd_fixes`, `test_wxd11_t19_fake_ha_context`, `test_bridge_key_pause_295`, `test_home_interface_doors_2421`, `test_wire_consumption_2450`, `test_wire_drift_2550` | 74 passed |
| Runner, the same | akuvox: `open_2620`, `open_doors_2620`, `contract_2631`, `unlock_2621`, `readonly_2610` | first run 239 passed, 2 failed: the partial copy had no fixture files; `unlock_2621` and `readonly_2610` again with the files: 165 passed |
| Train of 2.80 with this row (run by the builder of the train) | `test_intercom_adapter`, `test_wiskey_door_tech`, `_gate`, `_overrides`, `test_notify_channels`, `test_wxd10_door_jobs`, `test_i18n_errors_en_2520`, `test_page_routes_2770`, `test_mfa_stepup_gates_2490` | passed |
| Train, `f311fef91` (run by its builder) | build, types, lint, wire types, ratchets; all unit specs; the door, call, station and home screens in three sizes | clean; 7,608 passed; 680 passed |
| Train (run by its builder) | the committed pictures | 623 passed; 8 differ by the word of a numbered door only and are recorded again on the train; `pixel-time-correct-2540` failed on a wait of 5 seconds under load and runs again there |
| Runner, tests-first commit `a7549f085d` | `test_door_live_session_2800` | red as intended: 3 failed, 19 passed |
| Runner, `e5d3ff6ee` with the tests of the head | `test_guest_doors_2800` | red as intended: 3 failed |
| Runner, the same | `unit-door-names-2800` | does not load there: it imports functions this row adds, so no test of it ran |
| `e5d3ff6ee` | `evidence-door-names-2800`, red | NOT_RUN |
| PC, head of the branch | `tsc` (application and tests), `eslint` | NOT_RUN: the line of the PC did not reach them; types and lint ran on the train only |

The 15: `evidence-announce-target-2790`, `evidence-incoming-call`, `evidence-wiskey-stations`, `evidence-akuvox-readonly-2610`,
`home-v3-p1`, `evidence-wiskey-people-writes`, `evidence-wiskey-people-native`, `a11y-dialog-focus-2310`, `modal-stack-b-2442`,
`evidence-access-events`, `evidence-access-schedules`, `evidence-wiskey-access-diag`, `evidence-wiskey-door-tech`,
`evidence-wiskey-installer`, `evidence-intercom-ops`.

Pictures: `docs/design/evidence/DOOR-NAMES-AND-STALE-2800/`, from the PC round.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "DOOR-NAMES-AND-STALE-2800", "title": "A door opens over a live connection only; every door has one name on every screen", "epic": "ACCESS",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": ["#/wiskey/devices", "#/wiskey/people", "#/home/intercom"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["A door opens only over a live WisKey connection and with the copy of the stations, by one rule for both transports and every caller; otherwise nothing is signed or sent, and the attempt and its outcome are audited", "A call on the home screen offers only the doors its station can open", "The doors of a guest invitation are told apart", "A numbered door is 'lock N' on every screen and in every language", "A long station name can be read whole", "After a choice in the actions menu of a person the focus stays in the dialog"],
 "requirement_ids": ["R-DOOR-NAMES-AND-STALE-2800-1"], "test_ids": ["AT-DOOR-NAMES-AND-STALE-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/routers/access_control_door.py", "smplwise_vms/backend/smplwise/services/intercom_sync.py", "smplwise_vms/backend/smplwise/services/home_v3.py", "frontend/src/access-control/door-question.ts", "frontend/src/components/incoming-call-logic.ts", "frontend/src/components/sw-dialog.ts", "docs/changes/DOOR-NAMES-AND-STALE-2800.md"],
 "evidence": ["docs/design/evidence/DOOR-NAMES-AND-STALE-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-DOOR-NAMES-AND-STALE-2800-1", "requirement_ids": ["R-DOOR-NAMES-AND-STALE-2800-1"], "task_ids": ["DOOR-NAMES-AND-STALE-2800"],
 "title": "A door opens over a live connection only, by the app's own connection; one word for a numbered door; doors told apart; long names; the focus", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_door_live_session_2800.py tests/test_guest_doors_2800.py tests/test_intercom.py tests/test_feed_session_pin_2450.py -q", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-door-names-2800.spec.ts", "cd frontend && npx playwright test tests/evidence-door-names-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
