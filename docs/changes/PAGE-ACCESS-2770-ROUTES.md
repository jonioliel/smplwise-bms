# PAGE-ACCESS-2770-ROUTES - the one table of the product's pages, permissions and API routes

Part of page access (PAGE-ACCESS-2770, version 2.77; the shared contract is `PAGE-ACCESS-2770-CONTRACT.md`). This part answers two questions
for the enforcement in `services/page_access.py`:

- which pages does a request serve (`page_routes.json`): a request is open when **any** of the pages of its rule is open to the person;
- which permissions does a page keep alive (`page_catalogue.json`): a permission is withdrawn when **every** page that owns it is closed.

## Files

| File | What it holds |
| --- | --- |
| `smplwise_vms/backend/smplwise/page_catalogue.json` | the 121 pages in the order of the menu, and `unowned`: the permissions no page owns, each with its reason |
| `smplwise_vms/backend/smplwise/page_routes.json` | the rules (path prefix, optional methods, pages or a `common` reason), and `pages_without_routes` with a reason for each |
| `smplwise_vms/backend/smplwise/services/page_routes.py` | the pure lookup: `catalogue()`, `rule_for(path, root_path, method)`; also `entry_for`, `is_api`, `api_route_of`, `entries` |
| `smplwise_vms/backend/tests/test_page_routes_2770.py` | the table against the running application and against what its code checks |
| `frontend/tests/unit-page-catalogue-2770.spec.ts` | the catalogue against the page tree the screen draws (`src/page-access/model.ts`, `shell/nav.ts`) |

The lookup: the longest matching prefix wins; at the same depth a written segment wins over `{x}`; a rule with `methods` is tried before one
without; HEAD is GET; a WebSocket is GET. An address that is not written the way the router reads it (`..`, `//`, `\`, another letter case)
has no rule. No rule means refused for a limited person. A person whose pages are not limited never reaches the table.

## How a page is chosen (the rules of this table)

1. **A route belongs to a page only when the page needs it to show its own content.** That a shared window or a shared API object can reach
   the route from the page is not a reason.
2. **`uses` - reads:** every read permission the routes of the page ask for, so the page is not empty for a person who has only that page.
3. **`uses` - actions, administration and sensitive data** (`rbac_admin.SENSITIVE`, `*.manage`, `*.configure`, `*.assign`, `*.edit`,
   `*.import`, `nvr.*`, `sources.*`, doors): written by hand, only for a page that offers the action itself. An action that is reachable
   only through a shared window belongs to its home page. When that page is closed the button is gone in the shared window too.
4. **`system.configure`, `rbac.assign`, `rbac.roles.manage`, `audit.read`** belong to the system pages and the audit page. The one exception is
   `#/security/alarm`, whose own menu entry accepts `system.configure`.
5. **Recordings:** `video.playback` belongs to the four recording pages, `video.export` to `#/investigate/exports`. No other page owns them.
6. **`common`** only for what every screen needs before any page is known (the session, `/me`, notifications of the bell, brand, texts,
   health). Never for a page's data. No exception exists today (`COMMON_ALLOWED` in the test is empty). The state of a module (on or off) comes
   in `/me`, so `/tickets/module`, `/maintenance/module` and their like belong to pages.

## Adding a page

1. Add it to the menu and to `src/page-access/model.ts`. Run the unit test below: it prints the exact line to add to `page_catalogue.json`.
2. Fill `uses` by the rules above.
3. Add the page to the rules of the routes it calls in `page_routes.json`, or to `pages_without_routes` with the reason.

## Adding a route

`test_every_route_of_the_application_has_a_rule` names it. Often a prefix rule already covers it: check that the prefix's pages are right for
the new route, because the test cannot know that. Otherwise add, in the block of its area:

```json
{"path": "/area/thing", "methods": ["GET"], "pages": ["#/area/page"]}
```

If its code asks for a read permission the page does not name yet, `test_a_page_keeps_every_read_its_own_routes_ask_for` names the page, the
route and the function. Three answers are possible: the page needs it (add it to `uses`); the page does not need the route (take the page out
of the rule); the answer only carries a row of another area (add the function to `INCIDENTAL`, or the page to `LEFT_OUT`, in the test).

A route that does not go through `auth.current_principal` (a WebSocket, a route with its own token) is not reached by the enforcement by
itself and has to call it.

## Adding a permission

`test_every_permission_is_owned_by_a_page_or_has_a_reason` names it: add it to `uses` of the page that offers it, or to `unowned`.

## Decisions that were not clear

Each was decided by the rules above. What a limited person loses is written so it can be changed.

| Subject | Decision | What it means |
| --- | --- | --- |
| The camera wall alone | `video.live`, `map.read`, `wall.view` and nothing else | the event marks on the tiles (`GET /events`) and the plan slide of the wall mode (`GET /floors/{id}/map`) are not shown |
| The live overview `#/live` | owns `events.read` | it shows the last events and their count itself; "live cameras only" is therefore the wall or the saved views, not the overview |
| The single-camera screen | has no page of its own; `#/live` | manual recording and PTZ are owned by `#/live`; the camera's settings (picture text, schedule, smart events, reboot) by `#/system/security/cameras` |
| Global search `/search` | `#/investigate/search` only | its hits are those of the open pages |
| A case | `#/investigate/cases` does not own `video.playback` / `video.export` | preserving a clip and sending an evidence link need an open recording page / the exports page |
| The export button on the playback page | needs `#/investigate/exports` | the contract gives `video.export` to the exports page only; with the playback page alone the button is refused |
| "Add to a case", "open an incident", "open a ticket" from another screen | their home pages | the button is gone when the home page is closed; the home screen, temperature, maintenance and tenant inquiries offer a ticket themselves |
| The floor map inside a ticket | not opened for the ticket pages | `map.read` stays for the name of the place; the plan needs a map page |
| The list of people (`GET /identity/users`, `/access/groups`, `/access/roles`) | also the calendar, temperature, the notification settings and the infrastructure settings | they choose recipients and members |
| The building page's own administration (layout, a live camera of the platform) | needs `system.configure` / `sources.configure` | a person with the building page and no system page cannot change them |
| The emergency-door bar on the building page | `#/wiskey/door-windows` | not shown without that page |
| "Check now" and the reference picture in camera health | `system.configure` is not owned by `#/investigate/health` | the page reads the state; these two need a system page |
| The recorder report of who watched | `#/system/audit/viewing` does not own `video.playback` | see limitation 3 |
| `#/wiskey/schedules` | `also_needs: access.read`, installation only | `needOf` says `access.stations.read`, `tabAllowed` says `access.read`; the page asks both |
| Handlers | owns `access.people.manage`, `access.people.sensitive`, `access.external.grant` | the page itself connects a handler to an entry-control person |
| Entry-control settings | owns `access.doors.open` | the validation screen sends the test pulse itself |

## Limitations

1. The wall has no event marks for a wall-only person (above). A narrow route for the marks (camera ids and a time, no event data) would solve
   it; it does not exist today.
2. Screens that call a route of a closed page get 403 `page_closed`. The screen has to treat it as "not shown", not as an error.
3. The building report, the shift report, the emergency readiness view and the viewing report hide the sections whose permission is withdrawn. That is the
   existing behaviour of those reports for a person without the permission.
4. The check of `uses` reads the code (`tests/step_up_route_scan.py` helpers), it does not run it. It over-approximates; permissions asked in a way it cannot
   follow stand in `NOT_SEEN` with the place of the check.
5. `analytics.read` stood in `shell/nav.ts` only, not in `roles.json`, and opened nothing on the server. Removed by SMALL-FINDINGS-2780: every permission
   of the catalogue is one a role can hold.

## Beyond the contract

`page_routes.json` has `pages_without_routes`; the module also exports `entry_for`, `entries`, `is_api` and `api_route_of`. `rule_for` returns `None` for an
address outside the API and for an API route without a rule; `is_api` tells them apart.

## Tests

```
cd smplwise_vms/backend && python -m pytest tests/test_page_routes_2770.py tests/test_page_access_2770.py -q
cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-page-catalogue-2770.spec.ts --workers=1
```

Results on 22.12, code at `4b73374c4` (the core of `pilot/PAGE-ACCESS-2770` at `f2f65a9b7` merged in):

| What | Where | Result |
| --- | --- | --- |
| `test_page_routes_2770.py`, `test_page_access_2770.py` | test server | 112 passed, 1 skipped (the core's own skip: the saved-views test covers that case) |
| `test_routers_table_2440.py`, `test_mfa_stepup_gates_2490.py` | test server | 31 passed |
| `unit-page-catalogue-2770.spec.ts` | PC | 4 passed |
| `unit-page-access-2770.spec.ts` | PC, at `80ba05abb` | 11 passed |
| eslint on the new spec, `tsc` (application and tests) | PC | clean |
| red first: `test_page_routes_2770.py` at `0bb1ea17f` (the new tests on the first table) | test server | 8 failed, 19 passed |

An earlier run of the first line was cut off when the server's disk was full; it is not counted.

NOT_RUN here: the full backend suite, the browser specs and the release gate; no screen was opened as a limited person, so "the page is not empty" rests on the
code scan, not on a browser.

## Rollback

Revert the commits of this branch together with the enforcement (`services/page_access.py` reads both files). No data and no migration here.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

- `tasks.json`: `PAGE-ACCESS-2770-ROUTES` - "Page access: the one table of pages, permissions and API routes, and the tests that keep it whole" - version 2.77,
  depends on `PAGE-ACCESS-2770`, state REVIEW, branch `pilot/PAGE-ACCESS-2770-ROUTES`, change note `docs/changes/PAGE-ACCESS-2770-ROUTES.md`.
- `test_catalog.json`: `AT-PAGE-ACCESS-2770-ROUTES` - "Every API route answers to a rule, every permission to a page, and a page keeps exactly what its routes ask
  for" - `tests/test_page_routes_2770.py` (backend, tier M) and `frontend/tests/unit-page-catalogue-2770.spec.ts` (unit), fixtures only (no device, no site).
