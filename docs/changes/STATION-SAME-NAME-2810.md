# STATION-SAME-NAME-2810 - two stations of one name say their building

Owner decision 24.12: when two stations have the same name, the building is shown too. Base: `release/2800-all`. Target release: 2.81.
No migration, no new permission, no new route, no new setting, no change of the command that opens a door.

## The rule

* Two or more stations with one name (letter case and outer spaces aside): each is shown as "כניסה ראשית (בניין הדקל)". A station whose name is
  the only one of its kind keeps it as it is.
* The building is the one the station is placed in: Settings, connections, the card "מיקום תחנות". A station that is placed in a site only, or nowhere, keeps
  its name.
* A shown name has 64 characters at most. The station's own name is shortened before its building.
* Names that are still alike, because the building is the same or there is none, are listed at the top of that card with what to do: place each
  one in its building, or give one of them another name in WisKey. Arx does not rename a station, so the card sends to the place that does.

The copy that is read from WisKey stays as it was sent. `services/station_names.py` holds the rule and `services/intercom_sync.py` serves the
shown names, so every reader says the same: the stations screen, the home interface, the doors and their settings, an incoming call, the call
log, notifications, schedules, access and the capacity pages. An answer in which WisKey repeats a station's own name is read the same way.

On the stations screen the building has a line of its own on a card, and is the first of the small line of a row, so a long name does not cut it.

## Left as it is

* The WisKey inventory export: its rows carry no station id, so they keep the names of WisKey.
* The preview of an import: these stations are not in the system yet.
* Records that were written before: they keep the words they were written in.

## CHANGELOG lines (for the release)

### שונה - Changed
- עמדות: כששתי עמדות נושאות אותו שם, מוצג גם שם הבניין. אם גם הבניין זהה, ההגדרות מבקשות לשנות את השם של אחת מהן ב־WisKey. - Stations: when two stations have the same name, the building is shown too. If the building is the same as well, the settings ask to rename one of them in WisKey.

## Verification

All of it on the test server.

| What | On | Result |
|---|---|---|
| `test_station_same_name_2810.py` | the code before (`05e31211be`) | 5 failed and 7 errors, as they should (the errors: the module of the rule is not there) |
| `test_station_same_name_2810.py`, `test_guest_doors_2800.py` | `8522a3d14c` | passed |
| the server tests of the intercom and of access | `8522a3d14c` | passed |
| the server tests of the doors, the notifications, the stations and their neighbours | `a9dfca03cf` | passed (on `8522a3d14c` the new call-log test failed beside other files: it read rows of an earlier file; corrected) |
| the server tests of WisKey, the wire types and the home interface | `a9dfca03cf` | one failed: `test_wiskey_m12_s3_maintenance.py`, `test_the_fence_is_held_across_the_callers_start_up_commit[commit]`, a thread that was not up in 2 seconds. The row does not touch that code; the file passed alone on `9923637f5a` |
| the server tests that scan the source | `a9dfca03cf` | passed |
| `evidence-station-same-name-2810.spec.ts`, three sizes | the code before | 9 of 12 failed, as they should (the other 3 pin what does not change) |
| the same | `cf61494b01` | 12 passed |
| `evidence-wiskey-stations`, `layout-wiskey-stations`, `evidence-wxunblk` | `cf61494b01` | 149 passed, 37 skipped |
| `pixel-wiskey-stations.spec.ts` | `cf61494b01` | 17 passed, 10 skipped: no picture changed |
| the unit specs of the door settings, the stations and the languages | `cf61494b01` | 150 passed |
| types (app and tests), eslint, ruff, the wire types, the API inventory, the design and language ratchets, the count forms | `cf61494b01` | clean, no rise |

The other pictures under test (`pixel-*`) and the screens of the calls and the home interface: NOT_RUN on this branch.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "STATION-SAME-NAME-2810", "title": "Two stations of one name say their building, and the settings ask for another name where it does not help", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["DOOR-NAMES-AND-STALE-2800"], "chapters": [], "screens": ["#/wiskey/devices", "#/system/setup", "#/home/intercom"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["Two stations of one name are shown with their building wherever a station is named", "A name that is the only one stays as it is", "The building of a long name is not cut on the stations screen", "Names that stay alike are listed where the stations are placed, with what to do"],
 "requirement_ids": ["R-STATION-SAME-NAME-2810-1"], "test_ids": ["AT-STATION-SAME-NAME-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/station_names.py", "smplwise_vms/backend/smplwise/services/intercom_sync.py", "frontend/src/screens/system-doors.ts", "frontend/src/screens/wiskey-stations-css.ts", "docs/changes/STATION-SAME-NAME-2810.md"],
 "evidence": ["docs/changes/STATION-SAME-NAME-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-STATION-SAME-NAME-2810-1", "requirement_ids": ["R-STATION-SAME-NAME-2810-1"], "task_ids": ["STATION-SAME-NAME-2810"],
 "title": "The building beside a name two stations share, in every reader of the served copy; the request for another name", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_station_same_name_2810.py -q", "cd frontend && npx playwright test tests/evidence-station-same-name-2810.spec.ts && npx playwright test -c playwright.unit.config.ts tests/unit-door-settings.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
