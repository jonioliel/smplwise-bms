# TENANT-COUNT-2800 - a person who holds several units is counted once

A resident card may hold extra units in its building (TENANTS-MULTI-UNIT). The tree of the residents screen added up the counts of the units,
so somebody with two units was two people on a floor and in the building, while "residents now" beside it counted him once.

## The rule

A person is counted once in every total: on a floor, in the building, in the results of a search. Who holds units on two floors is on both
floors, and once in the building, so the floors may add up to more than the building. A unit still shows everybody who is in it.

A person is a resident card, as in the messages (`services/tenants/audience.py`): two people who share a number are two. Extra units are of
one building only; whoever is in two buildings has a card in each. There is no total over several buildings on any screen, and the tree of
the residents has no wings.

## Where it is counted

One place: `store.people` (`services/tenants/store.py`), from (floor, card) pairs. The screens show what the server counted and add nothing up.

| Screen | Before | Now |
| --- | --- | --- |
| Residents, the tree | the units of the floor and of the building added up in the browser | `floors[].cards` and `counts.cards` of `GET /tenants/buildings/{id}/residents` |
| Residents, "N matching cards" of a search | the rows, one per unit of a person | `people` of `POST /tenants/buildings/{id}/cards/search`; the pages still go by the rows (`total`) |
| Building structure, the residents of the open floor | the units added up in the browser | `floors[].cards` of `GET /tenants/buildings/{id}/structure/editor` |
| `cards` of the same answer (not shown on a screen) | the units added up | each person once |
| Residents, "former residents" | somebody whose last day has passed and whose card was not removed yet, once for every unit | each person once (`counts.former`) |
| The place view of the customer card (2.79) | its own sum over the tree of the residents | the same tree, with its people given to it |

Counted once already, and not changed: the list of the buildings, "residents now" and its percentages, the recipients of a message, the
invitations to the app. A charge is counted by units on purpose.

Found beside it, not changed here: after a unit is added, renamed or merged, the `unit` of the answer counts only the cards at home in it
(`router_store.live_card_count`), without those who hold it as an extra unit. The structure in the same answer is right.

Also not changed: somebody whose last day has passed is still counted in the list of the buildings and in the structure editor until his card is
removed, and not in the tree of the residents, so those two numbers may differ until then. As in 2.79.

## Tests

- `smplwise_vms/backend/tests/test_tenants_people_count_2800.py`: two units on one floor and one on another; the tree, the editor, the
  buildings and the search; the units' own counts stay; a former resident with three units is one.
- `frontend/tests/unit-tenants-residents-2690.spec.ts`: the tree shows the server's counts and does not add up the units.
- The answers in the screen tests of the residents and of the structure have the new fields.
- `frontend/tests/evidence-tenants-structure-2690.spec.ts`, the area of a unit: the test cleared the field while the first save was still
  running, and the answer wrote the field again. It waits for the end of the save now.
- `frontend/tests/evidence-tenants-lobby-poster-2750.spec.ts`: the test read the counter of the requests at the moment of the press. It waits
  for the request now.

### Results (2026-12-23 and 24, over 2.79.0)

Red first, on the PC: the two tests of the count on the code before (4 people for 2, no `people` in the search), and the former residents (3 for 1).

| Checks | Where | Commit | Result |
| --- | --- | --- | --- |
| The count, several units, residents, structure, core (5 files) | test server | `14f5a790c` | 127 passed |
| Import, unit types, messages, demo, statistics, lobby poster, payment by size | test server | `62c4cb5a2` | 273 passed |
| The wire, the routes, the texts | test server | `62c4cb5a2` | 706 passed; the generated types match |
| Unit specs of the residents' area and of the customer card | test server | `62c4cb5a2` | 210 passed |
| Build, bundle budget, types of the tests, eslint, ruff, design, i18n, unused exports, lazy tags | test server | `62c4cb5a2` | clean |
| Screens, phone | test server | `62c4cb5a2` to `14f5a790c` | 71 and 151 passed |
| Screens, tablet | test server | `14f5a790c` | 71 and 120 passed |
| Screens, desktop | test server | `62c4cb5a2` to `14f5a790c` | 71 and 128 passed, 2 failed: the two tests below |
| The two spec files after their fix, desktop | test server | `bf335bd04` | 16 passed |

The two failures on the desktop were the timing of the tests, and both are in 2.79.0 too:

- The area of a unit: with the answer of the first save 0.7 seconds late, the old test fails 5 of 5 on the build of 2.79.0 and on this one; the
  test as it is now passes 5 of 5.
- The lobby poster: the old test failed 3 of 25 on 2.79.0 and 11 of 25 here. The test as it is now passes 40 of 40 on each.

The screens' source did not change after `62c4cb5a2`. NOT_RUN on this branch: the full gate, the pixel baselines, and the screens on the merged
tree of 2.80.

## CHANGELOG lines (for the release)

### תוקן - Fixed
- דיירים ועסקים, עץ הבניין (קשרי דיירים): מי שמחזיק בכמה יחידות נספר פעם אחת בקומה ופעם אחת בבניין. קודם הוא נספר פעם אחת לכל יחידה. כך גם במספר הדיירים לשעבר, במספר התוצאות של חיפוש ובמספר הדיירים של קומה במסך מבנה הבניין. - Residents, the building tree (Tenant Relations): somebody who holds several units is counted once on a floor and once in the building. Before, he was counted once for every unit. The same goes for the former residents, for the number of results of a search and for the residents of a floor in the building structure screen.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "TENANT-COUNT-2800", "title": "A person who holds several units is counted once on a floor, in the building and in a search", "epic": "TENANTS",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": ["#/tenants/residents", "#/tenants/structure"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["Somebody with two units on one floor and one on another is one person on each floor and one in the building", "A unit still shows everybody who is in it", "One function on the server counts; no screen adds up the counts of the units"],
 "requirement_ids": ["R-TENANT-COUNT-2800"], "test_ids": ["AT-TENANT-COUNT-2800"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/tenants/store.py", "frontend/src/tenants/residents-logic.ts", "docs/changes/TENANT-COUNT-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-TENANT-COUNT-2800", "requirement_ids": ["R-TENANT-COUNT-2800"], "task_ids": ["TENANT-COUNT-2800"],
 "title": "A person who holds several units is counted once on every level", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_tenants_people_count_2800.py", "npx playwright test -c playwright.unit.config.ts tests/unit-tenants-residents-2690.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "PASS", "notes": "Test server, 2026-12-24: 127 backend tests with the count at 14f5a790c; 210 unit specs at 62c4cb5a2.",
 "commit": "14f5a790c", "environment": "test server", "evidence": ["docs/changes/TENANT-COUNT-2800.md"], "executed_at": "2026-12-24"}
```
