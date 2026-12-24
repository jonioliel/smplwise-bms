# METER-PLACE-EMPTY-2790 - an empty list of places says why, and leads to what is missing

## 1. What was wrong

"Place of the meter" offers the floors and the units that are defined in the product (`services/meter_places.py`, `Reader.offer`). On an
installation without a site, a building or a floor the list held one line, "No place", and nothing said why. The same list is in the second
step of the wizard that connects several meters.

## 2. What the person sees now

One piece, `frontend/src/electricity/place-gap.ts`, is drawn under the list in the dialog of one meter and above the rows of the wizard.

| What is missing | Who | Sentence | Button |
| --- | --- | --- | --- |
| no site or no building | may add | "There are no floors yet. Start with a site, then a building, then a floor. A floor does not need a plan." | "Sites and buildings" -> `#/explore/sites` |
| a building, no floor | may add | "There are no floors yet. Once a floor is added, it appears here. A floor does not need a plan." | "Add floors" -> the floors of the first building |
| no floor | may not add | "There are no floors yet. Ask the system administrator to add them." | none |
| no floor | on a phone where the structure is not edited (option of the mobile view, on by default) | "There are no floors yet. Floors are added on a computer." | none |
| floors, no units | the tenants module is off | "No units here, because the "Tenant Relations" module is off." | none |
| floors, no units | may see the residents | "There are no units yet. They are added in "Tenant Relations", on the "Building structure" tab." | none |
| floors, no units | may not see the residents | "Units are shown here only to people who may see the residents." | none |

* A list with floors and units is as it was.
* Without a floor the list itself is closed: there is nothing to choose.
* The line "a meter without a unit is shared" is drawn only when there are units.

## 3. The way back

`frontend/src/shell/way-back.ts` remembers the address the person left through the button. The screen of the sites and the one of the floors
show "Back to the meter" (or "Back to connecting meters") in their head, for this person only and only until another page is opened. It is held in
memory: a reload of the page forgets it.

The wizard keeps the meters that were chosen, their names and ratios while the person is away, and opens on the same step. A place that can be suggested now that there
are floors is suggested. The kept values are taken up once.

## 4. Permissions

* The list of the sites is asked only when no floor is defined, and only by a person who may open the page of the sites and holds
  `site.content.configure` or `system.configure` somewhere. So a person whose pages are limited gets no refused request, and
  `page_routes.json` did not change.
* Hiding the button is a courtesy. The server decides on every write, as before. No route and no wire model changed.

## 5. What was run

On the test server, 23.12.2026, base `a5cd8a401`. The invented building of the tests; no site, no real meter.

| What | Result |
| --- | --- |
| `meter-place-empty-2790`, the interface before the change (first form of the file) | 19 failed (no sentence), 1 passed (a full list says nothing) |
| the same file with the change, desktop project, four window sizes, Hebrew and English | 21 passed |
| `meters-easy-connect-2780`, `electricity-meters`, desktop | 37 passed |
| `electricity-meters`, `layout-electricity-meters`, `evidence-mobile-structure`, mobile | 26 passed, 2 skipped |
| `elec-existing-abilities-2780`, the electricity part, desktop / mobile / tablet | 17 / 17 / 17 passed |
| `electricity-meter-rename`, `evidence-mobile-structure`, `evidence-a11y-rows-2443`, `evidence-header-order-2620`, desktop | 154 passed |
| `layout-electricity-meters`, desktop | 1 passed (10.7 minutes; its first run was cut by a limit of 570 seconds of the runner script) |
| unit specs, all four parts | 7434 passed, 36 skipped, 1 failed: `unit-local-user-create-2438` line 213, a form this change does not touch, while the machine was under load; run again three times, 51 passed |
| `tsc` of the source and of the tests, eslint of the changed files | 0 errors |
| design ratchet, i18n ratchet, count forms, waits lint of the new file | 0 findings |

NOT_RUN: the full gate; a real installation; the other browsers (Firefox, Safari); `npm run build:addon` (the interface was built with `vite build`).

With several buildings and no floor in any of them the button opens the floors of the first one; the others are reached from there.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "METER-PLACE-EMPTY-2790", "title": "An empty list of places of a meter says why and leads to the sites or the floors, with one click back", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["METERS-EASY-CONNECT-2780"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/electricity/control", "#/explore/sites"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Without a floor the dialog and the wizard say why and, for who may add one, open the right screen", "With floors and without units they say where units are added, or that the module is off", "One click leads back to the open meter, and the wizard keeps what was typed", "Nothing scrolls on a desktop, a tablet and a phone, in Hebrew and in English"],
 "requirement_ids": ["R-METER-PLACE-EMPTY-2790-1"], "test_ids": ["AT-METER-PLACE-EMPTY-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/electricity/place-gap.ts", "frontend/src/shell/way-back.ts", "frontend/tests/meter-place-empty-2790.spec.ts", "docs/changes/METER-PLACE-EMPTY-2790.md"],
 "evidence": ["docs/changes/METER-PLACE-EMPTY-2790.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-PLACE-EMPTY-2790-1", "requirement_ids": ["R-METER-PLACE-EMPTY-2790-1"], "task_ids": ["METER-PLACE-EMPTY-2790"],
 "title": "A list of places without floors or units says why, leads to the right screen and back", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/meter-place-empty-2790.spec.ts tests/meters-easy-connect-2780.spec.ts --project=desktop"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 7. Line for the add-on's change log (written at the cut)

* Hebrew: "כשעוד לא הוגדרו קומות או יחידות, חלון "מיקום המונה" ואשף חיבור המונים מסבירים מה חסר, פותחים את המסך המתאים ומחזירים למונה בלחיצה אחת."
* English: "When no floors or units are defined yet, the place of a meter and the wizard that connects meters say what is missing, open the right screen and lead back to the meter in one click."
