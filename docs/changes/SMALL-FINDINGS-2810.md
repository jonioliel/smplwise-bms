# SMALL-FINDINGS-2810 - a guest is invited to any permitted door; four small corrections

Written on `pilot/TRAIN-2800` (`5abd46cbcd`) with `DOOR-NAMES-AND-STALE-2800` (`b4bf21db42`) merged in: the list of doors uses its words. Target release: 2.81.
No migration, no new permission, no new route, no new setting, no change of the command that opens a door.

## What was wrong, and the rule now

1. **A guest could be invited to the first three doors only** (home interface, אינטרקום > אורחים). The form showed three keys, whatever the
   number of the permitted doors, and the server's list ended at 24 doors.
   * Up to three doors: keys on the invitation, as before.
   * From four: one key that says the chosen door. It opens the list of all of them **inside the same sheet**: 8 to a page on a computer and
     a tablet, 4 on a phone, with the pager of the home interface. Nothing scrolls, and the sheet keeps its height while the list gets shorter.
   * With more than one page there is a search. Every word that is typed has to be in the name of the door or of its entrance.
   * What was typed in the invitation stays. The back key, Escape and a press outside the sheet go back to the invitation, not out of it. After
     a key press the focus goes to the chosen door, and back to the key of the door.
   * The server lists every door the person may invite to. The permission is checked for every station, as before, and again when the
     invitation is saved.
2. **The invitation did not say which lock.** Its details and the list of the guests named the station alone. They now say the door in the
   words it was chosen by ("מנעול 2 · כניסה 17"). A door that is not offered any more is the number of its lock and its station. In the
   details the hours have a line of their own, so a long name of a door never cuts them.
3. **The open key of the stations screen waited for an announcement to end.** While an announcement plays, the copy of the stations waits to be
   read again and is not fresh; the server opens a door then (DOOR-NAMES-AND-STALE-2800, rule 1), and only the screen refused. The key and its
   question now follow the live connection. A last-known copy (no live connection) still opens nothing, and calls, announcements and the
   maintenance follow the fresh copy as before.
4. **Somebody whose last day has passed was still counted** in the buildings list and in the structure editor until the nightly pass removed the
   card, while the residents page did not count them. One rule for every number of people: the card is not removed, and its last day, if it has one,
   is today or later (`_LIVES` in `services/tenants/store.py`). What a removal, a merge or the wizard asks about is every card that stands in the
   unit, as before: such a unit reads "occupied", and it is removed only with a target.
5. **The answer of a unit write, and the header of a resident's file, did not count residents who hold the unit as an extra unit**, so the two
   parts of one answer could say two numbers. Both now count as the editor does.
6. **What was typed in the name or the area of a unit while it was being saved was lost** when the answer came. The two fields are read-only
   until then; the focus stays where it is.

## Left as it is

* `GET /tenants/buildings/{id}/structure` (the picker of the messages) counts the cards that stand in the units: a message is sent by the
  cards, and the nightly pass is what ends them.
* The list of residents in the file of a unit is of its cards.

## Verification

VERIFICATION_TABLE

Pictures: `docs/design/evidence/SMALL-FINDINGS-2810/` (invented stations and names).

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2810", "title": "A guest is invited to any permitted door, and the invitation says which lock; four small corrections", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["DOOR-NAMES-AND-STALE-2800"], "chapters": [], "screens": ["#/home/intercom/guests", "#/wiskey/devices", "#/tenants/structure"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["A guest can be invited to every door the person may invite to, without scrolling, with a search when there is more than one page", "The invitation and the list of the guests say which lock", "The open key of a station follows the live connection, also while the copy waits for an announcement to end; a last-known copy opens nothing", "Whoever does not live in the building any more is in no total of people", "The answer of a unit write and the header of a resident's file count as the editor does", "Nothing typed in the name or the area of a unit is lost while it is saved"],
 "requirement_ids": ["R-SMALL-FINDINGS-2810-1"], "test_ids": ["AT-SMALL-FINDINGS-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/home/home-intercom.ts", "frontend/src/access-control/door-question.ts", "frontend/src/screens/wiskey-stations.ts", "frontend/src/tenants/tenants-structure.ts", "smplwise_vms/backend/smplwise/services/home_v3.py", "smplwise_vms/backend/smplwise/services/tenants/store.py", "docs/changes/SMALL-FINDINGS-2810.md"],
 "evidence": ["docs/design/evidence/SMALL-FINDINGS-2810"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2810-1", "requirement_ids": ["R-SMALL-FINDINGS-2810-1"], "task_ids": ["SMALL-FINDINGS-2810"],
 "title": "Every permitted door of a guest invitation; the open key over a live connection; one rule of who lives in a building; the fields of a unit while it is saved", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_small_findings_2810.py tests/test_guest_doors_2800.py tests/test_tenants_people_count_2800.py -q", "cd frontend && npx playwright test tests/evidence-small-findings-2810.spec.ts tests/evidence-tenants-structure-2690.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
