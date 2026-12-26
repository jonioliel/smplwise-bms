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

Not judged: the settings that say how places count (`/home/multi-building`, `/home/building-reach`, `/home/area-rule`), which are an administrator's; the
automatic mapping and the refresh from the home system, which are nobody's action.

The map offers no operation on a group with a member in a denied place (`ha_scope.out_of_reach`).

## Tests
`tests/test_place_guard_2830.py`: every route pressed by a person with a denied place and by a manager without one, a change that frees nothing, the audit
row, and a scan of the routers: a function that calls one of these writes without the comparison fails it.

Results: NOT_RUN.
