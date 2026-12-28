# PLACE-GUARD-2830 - one comparison for every change of place

Release 2.83. A write that changes where a device, an area or a floor stands is judged in one way: by the reach of the person who writes, before it and
after it. What a denied place keeps from him stays as it was; everything else is saved as before. A person without a denied place is never asked.

`services/place_guard.py`:
- `PlaceGuard(conn, principal)` before the first write and `.check()` after the last one. A refused write is rolled back whole and answered with an
  audited 403 (`place_kept`); the audit row names the device and the place, the answer names neither. `floor_id=` for a floor that moves as a whole: every
  permission that is denied on it counts, not those of devices alone.
- `would_free` for the area of a device, which is written in the home system: the same question on the mirror, taken back before the bridge is asked.
- `mark_frees` for a mark that is only drawn (the switch of a circuit in a draft), so that the editor names the circuits at the save.
- `building_scope.RemapGuard` holds one, whether the mapping counts for permissions or not.

## Routes
| Change | Where |
| --- | --- |
| a mark made or taken off | `routers/anchors.py` |
| the switch of a circuit: save, publish, an earlier structure, a plan version, an earlier version | `routers/plan_geometry.py`, `routers/plans.py`, `services/circuit_placement.py` |
| the area of a room, a room deleted or replaced | `routers/plan_area_links.py`, `routers/zones.py` |
| the links of a floor, the mapping applied or restored | `routers/catalog.py`, `routers/home_mapping.py` |
| the area of a device or a player | `routers/devices.py`, `routers/multimedia.py` |
| a shared room: made, ended, a member added or removed | `routers/zones.py` |
| a floor moved to another building; a floor or a building deleted | `routers/catalog.py`, `routers/tenants_structure.py` |
| the setting "the mark or the area decides" | `routers/home_mapping.py` |

A permission is asked only about the devices it is about (`Reach.concerns`): the alarm's about its panels and controls, the media's about players, unlocking
about doors, the water's about its meters.

Not judged: the two settings that say what an area gives (`/home/multi-building`, `/home/building-reach`), which take nothing off a denied place
(`AREA-RULE-2830.md`); the automatic mapping and the refresh from the home system, which are nobody's action.

The map offers no operation on a group with a member in a denied place (`ha_scope.out_of_reach`).

Open screens follow at once when the area of a device changes, also between two floors of one building (`building_scope.device_moved`, `registry_moved`).

## Tests
`tests/test_place_guard_2830.py`: every route pressed by a person with a denied place and by a manager without one, a change that frees nothing, the audit
row, and a scan of the routers: a function that calls one of these writes without the comparison fails it.

Results (27.12, workstation, one process per run):
- `test_place_guard_2830.py`: 39 passed. `test_area_rule_2830.py`: 28 passed. `test_place_deny_2830.py`: 48 passed; two of its expectations follow the rule
  of `AREA-RULE-2830.md` now.
- The new and changed cases of the three files on the commit before: 15 fail and 6 pass; the six are cases that did not change.
- `test_building_reach_round14.py`, `test_fix_mh01_2560.py`, `test_fix_sa4_2572.py`, `test_mb_safety_2500.py`, `test_mb_next_2500.py`, `test_mapping_assist_2330.py`:
  61 passed, 1 failed (`test_sa4_01`: the expectation that release 2.82 already changed; this branch stands on an earlier head).
- `test_routers_table_2440.py`, `test_i18n_sysnotes_2630.py`, `test_i18n_backend_2490b.py`, `test_i18n_errors_en_2520.py`, `test_quiet103.py`,
  `test_count_forms_2660.py`, `test_count_nouns_2670.py`: passed. `test_singletons_registered.py`: 1 failed, for four modules that release 2.82 already corrected.
- `test_shared_spaces.py`, `test_permcam63_shared_spaces.py`, `test_plan_circuits_search.py`: passed on the commit before, not run again.
- The rest of the suite, and the screens: NOT_RUN.
