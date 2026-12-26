# PLACE-DENY-2830: a deny on a place, for a holder of the whole installation

A deny binding on a floor, a building or a site takes the permissions of its role away there, also from a person whose other binding covers
the whole installation. The rule is one: `services/ha_scope.visible_floors`.

## The rule

| The person | The device | Result |
|---|---|---|
| holds the permission on the installation, no deny | any | as before |
| holds it on the installation, a deny on a place | stands in that place | not his |
| the same | stands in a room two floors share, one of them denied | not his |
| the same | on no map; its area belongs to the denied place through the home mapping, while the mapping counts | not his |
| the same | anywhere else, or nowhere | as before |
| holds it on a site, a building or floors, a deny on a place | a group, a scene, a script or an automation that reaches a device in that place | refused whole |
| the same | such an item, when it is not known what it drives | refused whole |
| holds it on a site or a building, a deny on a floor of it | stands on that floor on the map, whatever the home mapping says about its area | not his |
| the same | anything else | as before |
| holds it on a site, a building or floors, no deny | any | as before |

The alarm looks at the place where the panel itself stands: a room that two floors share widens or narrows no alarm permission.

A deny on a place that was deleted takes nothing. A deny takes only what its role gives. A second binding of another role still gives its own permissions there.

## Part 1: operating

`ha_scope.OPERATE`: device control, bulk control, locks, the alarm (arm, disarm, bypass), screens and speakers, and showing a camera on a screen.

- `ha_scope.refuse` writes the audited 403 of an action. The audit row names the place that decided; the answer names the installation, as
  for every other caller.
- A bulk action on an area or a floor leaves the denied devices out. The building as a whole is offered only to a holder of all of it: with several
  buildings, a deny in one of them closes it for the others too.
- A group of devices is operated only by whoever may operate every member, also through another group. The rule is part of the reach itself
  (`ha_scope._groups_out`), so every path has it: a tile, the map, a bulk action, the screens, a schedule, an automation. For a person whose
  permission is given on places, a member counts when a deny keeps it from him (`ha_scope.barred`), not when it only stands outside what he was given.
- A scene, a script or an automation that also drives a device of the denied place is refused whole, never run in part, from a tile, the map,
  the automations screen and a schedule alike. One function decides: `automation_scope.denied_place_reasons`. What it reaches through other
  items counts. When it is not known what it drives it is refused as well; a script that an administrator marked as allowed is not. The
  answer names no device; the audit row does.
- Turning an automation off asks the permission to manage it, as before, and nothing of what it drives.
- `test_a_new_way_to_send_an_action_has_to_join_the_rule` lists the places that send to a device; a new one fails it.

## Part 2: seeing and alerts

The same rule for every permission, no longer for the operating ones alone.

- Lists, the page of a device, its activity, the map's push socket and the search leave out what stands in the denied place. The search does not
  name a denied floor.
- One rule for what a plan shows (`ha_scope.map_hidden`): the map now and in the past, its marks, the time scrub, the structure, the preview of a
  version, the exported plan and a request that was opened on the map. A device that also stands in the denied place is on no other map; a body
  stays drawn, without the link. Its mark is not moved or removed. A circuit of the structure stays, without its state and its control.
- The map offers no control of a device that the server would refuse.
- Stored events, their surroundings and the alerts of rules about such a device are not shown and not sent (`ha_scope.events_hidden`). A
  notification of a schedule follows the devices it names.
- An automation, a script, a scene or a schedule that names such a device is not listed; one that names no device stays. A deleted one is
  removed for good only by whoever holds all its devices.
- What asks for the whole installation because the devices are not known stays with a holder of all of it.
- An action on a device he does not see answers as for a device that does not exist, where the route already did so (the alarm, screens,
  casting).

## What stays as it was

- A device that stands on no map and belongs to no place through the home mapping stays open. The access screen says so where a block on a site,
  a building or a floor is given (`data-deny-place-hint`); the product owner approved the sentence.
- An announcement on speakers is asked on the installation only (2.83).
- A script whose content is not held, while the automations module is off, keeps the rule of its tile.
- A scene of a device integration that does not say what it drives (a lighting bridge) follows the place of the scene itself.

## Verification

On the workstation (Windows, Python 3.12), 26.12, one process: `tests/test_place_deny_2830.py` 48 passed, `tests/test_place_grant_2830.py` 8 passed,
`tests/test_building_reach_round14.py` 8 passed. On the previous code the new tests fail, as they should.

Existing suites on the same server code: `test_devices.py` 64; `test_alarm.py` 38; `test_media_commands.py` 59; `test_cast_sessions.py` 35;
automations (`test_automations_scope.py`, `test_automations_access.py`, `test_fix_automation2_2570.py`) 33; schedules (`test_schedules_scope.py`,
`test_schedules_trash_runs.py`, `test_schedules_review.py`) 54; plans and history (`test_plan_geometry_binding.py`, `test_timescrub_295.py`,
`test_plan_package.py`, `test_plan_bakes.py`) 46; the map (`test_tickets_map_element.py`, `test_plan_anchor_scope_plns.py`,
`test_map_live_state_2820.py`) 52; search, rules, notifications and correlation (`test_search.py`, `test_rules.py`, `test_notify_sensors.py`,
`test_notify_schedule_hook.py`, `test_correlation.py`) 35; `test_door_automation_295.py` 93; events (`test_events.py`, `test_ha_events_list.py`,
`test_event_detail.py`, `test_event_windows.py`, `test_events_cache.py`, `test_spatial_search.py`) 29. All passed.

NOT_RUN: the test of the sentence in `frontend/tests/evidence-access-polish-2331.spec.ts`, and the full gate.

### Release note

- כללי החסימה לפי קומה, מבנה ואתר אחידים בכל המסכים ובהפעלת התקנים, אזעקה ומסכים. החסימה חלה על כל מה שנמצא במקום הזה.
  התקן שלא רשום במערכת איפה הוא נמצא לא ייחסם.
- The rules of a block by floor, building and site are the same on every screen and when devices, the alarm and screens are operated. The block
  applies to everything in this place. A device whose location is not recorded in the system is not blocked.
