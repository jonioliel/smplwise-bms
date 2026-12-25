# COUNT-BY-TYPE-2810 - "2 residents and 1 business" in the lists

Owner decision 24.12: a count in a list says residents or businesses by the type of the units, and it can be changed in the settings.
Base: `release/2800-all`. Target release: 2.81. No migration, no new permission, no new route.

## The rule

| The list holds | Hebrew | English |
|---|---|---|
| homes only | `2 דיירים`, `דייר אחד` | `2 residents`, `1 resident` |
| shops and offices only | `2 עסקים`, `עסק אחד` | `2 businesses`, `1 business` |
| both | `2 דיירים ועסק אחד`, `2 דיירים ו־3 עסקים` | `2 residents and 1 business` |

* A shop or an office is a business, whatever the type is called: a whole floor and the administrator's own types follow what they behave
  like. An apartment and a room are a resident's.
* A unit that does not tell (the neutral "unit", a storeroom, a parking space, a vacant unit without a type) follows the site: a business on
  a commercial site, a resident on a residential or a mixed one.
* A person counts once. His home unit decides; an extra unit decides only when the home unit is not among the results.
* The count is of all the pages, not of the page that is shown.

One rule on each side: `is_business` in `services/tenants/vocabulary.py`, `frontend/src/tenants/people-count.ts`.

## The setting

Settings, Tenant Relations, unit types: "ספירה ברשימות" ("Counts in lists") stands above the list of the types. `count.words`: `by_type`
(the default) or `one_word`, for the whole installation, changed by the management. One word means the site's word: residents, or businesses
on a commercial site. That page has no save key, so the choice is stored at once, alone. The session carries it (`/me`,
`modules.tenants_count`).

## Where

* The residents' screen: the line over the results (it said "2 כרטיסים מתאימים") and the line of each unit on a floor.
* The file of a unit: how many live there.
* The structure editor: the number of people of a unit, in the picture and in the list (it said "2 כרטיסים").

Left as they are: messages about an action on cards ("2 כרטיסים הועברו"), which are about the cards; the tree's bare numbers; and the lines that
name no count ("אין דיירים"), which follow the site.

## CHANGELOG lines (for the release)

### שונה - Changed
- קשרי דיירים: ספירה ברשימות אומרת "2 דיירים", "עסק אחד" או "2 דיירים ועסק אחד", לפי סוג היחידות. אפשר לבחור מילה אחת לכולם בהגדרות, בעמוד סוגי היחידות. - Tenant Relations: a count in a list says "2 residents", "1 business" or "2 residents and 1 business", by the type of the units. One word for everyone can be chosen in the settings, on the unit types page.

## Verification

All of it on the test server.

| What | On | Result |
|---|---|---|
| `test_count_by_type_2810.py` | the code before (`62ab29e078`, with the test file of `223e455a5b`) | 9 failed, as they should |
| `test_count_by_type_2810.py`, `test_tickets_naming.py` | `223e455a5b` | passed |
| the server tests of the tenants, the unit types, the customers and the session | `ff94f9eb70` | 2 failed: `test_tenants_residents_2690.py` compared a whole empty answer, without the new field; corrected |
| `test_tenants_residents_2690.py`, `test_count_by_type_2810.py` | `345561d1fd` | passed |
| the server tests that scan the source | `223e455a5b` | passed |
| `evidence-count-by-type-2810.spec.ts`, three sizes | the code before | 9 failed, as they should |
| the same | `ff94f9eb70` | 9 passed |
| `evidence-tenants-residents-2690`, `evidence-tenants-multi-unit-2700`, `evidence-tenants-file-2690`, `customer-card-off-2780`, three sizes | `ff94f9eb70` | 121 passed, 2 skipped |
| `evidence-tenants-structure-2690`, `evidence-unit-types-2780`, `evidence-tenants-floor-fit-by-height-2750`, `customer-review-structure-2790`, three sizes | `223e455a5b` | 109 passed, 60 skipped, 2 failed: the loading / error states of floor-fit on a phone, over the time limit. Alone on `345561d1fd` one of the two passed; on the base `647109dc58` both fail on the same server |
| 330 unit specs of the tenants, the unit types, the count forms, the languages and the navigation, with `unit-count-by-type-2810.spec.ts` | `13200233d9` | passed |
| types (app and tests), eslint, ruff, the wire types, the API inventory, the design and language ratchets, the count forms | `345561d1fd` | clean, no rise |

`GUIDE_ALL_HE.html` is not built again here; it is built with the other guide pages of the version.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "COUNT-BY-TYPE-2810", "title": "A count of people says residents or businesses by the type of the units, or one word for everyone (a setting)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["UNIT-TYPES-2780", "TENANT-COUNT-2800"], "chapters": [], "screens": ["#/tenants/residents", "#/tenants/structure", "#/system/tenants"], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The line over the results names residents, businesses or both, by the type of the units, in Hebrew and in English, and one reads as one", "A unit that does not tell follows the site", "The setting count.words puts one word in its place, is stored at once and is on the unit types page", "Nothing scrolls on a phone, a tablet and a computer"],
 "requirement_ids": ["R-COUNT-BY-TYPE-2810-1"], "test_ids": ["AT-COUNT-BY-TYPE-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/tenants/vocabulary.py", "smplwise_vms/backend/smplwise/services/tenants/residents.py", "frontend/src/tenants/people-count.ts", "frontend/src/tenants/system-tenants.ts", "docs/changes/COUNT-BY-TYPE-2810.md"],
 "evidence": ["docs/changes/COUNT-BY-TYPE-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-COUNT-BY-TYPE-2810-1", "requirement_ids": ["R-COUNT-BY-TYPE-2810-1"], "task_ids": ["COUNT-BY-TYPE-2810"],
 "title": "The words of a count of people by the type of the units, and the setting", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_count_by_type_2810.py tests/test_tenants_board_2690.py tests/test_tenants_people_count_2800.py -q", "cd frontend && npx playwright test tests/evidence-count-by-type-2810.spec.ts && npx playwright test -c playwright.unit.config.ts tests/unit-count-by-type-2810.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
