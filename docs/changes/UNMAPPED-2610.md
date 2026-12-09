# UNMAPPED-2610 - "found but not yet mapped": one screen for what the modules found, with "add as..." and "ignore"

Branch `pilot/UNMAPPED-2610`, cut from `origin/release/2590-train` at `31b519b15`. Owner plan
`private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md` item 10 (wave C, 2.61; `versions_plan_2026-12-08_HE.md`, section 2.61).
No lab, Home Assistant, NVR, go2rtc or WisKey contact: fakes and the static demo only.

## 1. What the owner asked for, and where it is

| Plan item 10 | Where |
|---|---|
| one consolidated screen merging the per-module candidate lists | Settings > Found, not mapped (`הגדרות › נמצא ולא ממופה`, `#/system/unmapped`) |
| electricity / water meters, generator, intercom doors, home devices, temperature | the six sources of `services/unmapped.py` (below), one list, a chip per kind with its count |
| "add as..." (meter, home device, camera, door) | per row: one click through the module's OWN call for an electricity meter, a water meter, a generator and a door with the module's single-relay suggestion; a link to the module's screen when a choice is needed there (the area of a home device, the temperature unit, a manual door mapping) |
| "ignore" | per row; kept on the server (setting `setup.unmapped_ignored`), audited; "ignored (n)" shows them with "back to the list" |
| a counter on the getting-started list (`תחילת עבודה`) | the line "נמצא ועוד לא ממופה" with the open count and a link here; never part of the progress (found things come and go) |
| wall, elevators, camera scan | "more places to check" links (see the decision below) |

**Decision recorded (not a silent change):** the wall, elevator and camera-scan "candidates" are pick lists, not lists of things
found - the wall's is every user who is not a wall user yet, the elevators' is every binary sensor, the camera scan is an ONVIF job
the administrator starts (its results are not kept). Merging them would fill the screen with everything in the house, so they are
links on the side card instead, which is also what the plan's own text says for the camera scan. "Add as camera" is therefore the
link to the camera scan. To revisit if the owner wants them merged.

## 2. What changed

* **`services/unmapped.py` (new).** `collect(conn)`: the sources, each read the way its module reads it -
  `meter` (energy_meters.candidates, verdict ok / warning, not a meter yet), `water_meter` (water_meters.candidates, the same),
  `generator` (a registry device whose name / maker / model matches the module's GENERATOR_HINT, with entities, not a generator yet -
  the module's own detection registers the ones it can map itself), `door` (an intercom lock with no door mapping, with the module's
  single-relay suggestion), `device` (a device with controllable entities where neither the device nor any of its entities has an
  area), `temperature` (a temperature sensor or thermostat no temperature unit uses). At most 200 per kind. A source that raises is
  logged and named in `failed`; the others still answer. Names, areas, units and ids only - never a state or an attribute.
  `set_ignored(conn, keys, ignored)`: the ignore list (newest last, at most 2000); keys whose item no longer exists are dropped, but
  only when every source answered.
* **`GET /api/v1/setup/unmapped`** (wire `UnmappedList`, generated `frontend/src/api/generated/wire-unmapped.ts`) and
  **`PUT /api/v1/setup/unmapped/ignored`** `{keys: ["<kind>:<ref>"] (1..200), ignored: bool}` (wire `UnmappedIgnored`, 422 on an unknown
  kind or an empty ref; audited `setup.unmapped.ignore` with the kinds and the count) in `routers/setup.py`. Both need
  system.configure at the installation. The adds themselves are the modules' existing calls (`POST /energy/meters`,
  `POST /infra/water/meters`, `POST /generator/devices`, `PUT /intercom/door-map/{entity_id}`) with their own permission and audit.
* **Frontend**: `screens/system-unmapped.ts` (the screen: kind chips with counts, rows 8 a page - 5 on a phone - with `sw-pager`,
  "add as..." / the module link / "ignore", "ignored (n)", the failed sources, the links card), `api/unmapped.ts` (calls + pure
  helpers), `api/unmapped-demo.ts` (the static demo, loaded on demand), `i18n/unmapped.ts` + the English pack; the shell: settings tab
  `unmapped` (last in the row, system.configure, installation only), lazy screen, route, settings search entry; the getting-started
  list (`api/onboarding.ts` `buildChecklist(..., unmapped)`, `screens/system-onboarding.ts`): the counter line and its badge.
  Module look (settings stylesheet, chips, badges), no px literal.

## 3. Tests (real results)

Windows 11 PC, Python 3.12 (`.venv`), Node 24.21.0.

| Check | Result |
|---|---|
| Fail before: `tests/test_unmapped_2610.py` on the base with only `services/unmapped.py` added (the routes in `routers/setup.py` stashed) | 6 tests: 6 FAILED. Without the service file the module does not import. |
| Pass after: `tests/test_unmapped_2610.py` | 6 passed |
| Related backend suite (`SW_WIRE_STRICT=1`): unmapped, setup wizard, onboarding, backend i18n (2490 a/b/c, runtime errors 2520), singletons registered, wire ratchet, wire route coverage, GET routes on the read connection, routers table | 873 passed, 0 failed, 0 skipped (1280 s) |
| Node unit specs `unit-unmapped-2610` (7) + `unit-i18n-en-ratchet-2490` + `unit-nav-labels-2436` + `unit-i18n-lang-packs-2443` (`--workers=1`) | 29 passed; `unit-onboarding-2530` + `unit-unmapped-2610`: 14 passed |
| `tsc --noEmit -p tsconfig.json`, `npm run typecheck`, ESLint on the changed files | exit 0 |
| Design ratchet | no count above the baseline (px literals 25510, the base's) |
| ruff, the full ESLint run, Playwright evidence / pixel specs, the full gate | NOT_RUN on the PC (runner) |

## 4. Limits, rollback

* The list is what the mirror of the home system holds now; it is read on opening (no background job). A source's own limits apply
  (the electricity / water candidate lists read up to 200 sensors).
* "Add as..." from the screen uses the item's name as the module's display name; renaming is done in the module afterwards.
* Rollback: revert the branch. The setting `setup.unmapped_ignored` stays unread (harmless).

## 5. Review fixes (Fable 09.12)

Branch `pilot/UNMAPPED-FIX-2610`, cut from `origin/pilot/UNMAPPED-2610` at `c2bb55f10`. The review is
`private/planning/review_2600_fable.md`, finding 15.

### Finding 15 (low): large sites

| item | before | now |
|---|---|---|
| the cut | each source was cut at 200 BEFORE registered meters and ignored items were taken out: on a site with more than 200 candidates of a kind the rest never appeared, could not be reached by ignoring the first 200, and the open count understated | each source reads up to `SCAN_MAX` (5000) candidates; the meters a module already uses are dropped by the source and the ignored items by `collect` BEFORE the answer is cut to `MAX_PER_KIND` (200) open items per kind (ignored ones are sent apart, also at most 200 per kind). `open` / `ignored` count every item read |
| `truncated` | - | per kind in `counts` (`wire/unmapped.py` `UnmappedCount.truncated`, generated TS): true when the kind's open items were cut, or its source stopped at `SCAN_MAX`. The screen shows a note for the cut kinds of the current filter ("only the first items are shown for: ...; adding or ignoring them brings the next ones"; `data-unmapped-truncated`) |
| local update after an add / ignore | `applyLocal` recounted the shown list, which understates a cut kind | the server's counts are moved by the items that changed (`withCounts` builds the counts of a complete list - the demo store) |
| `PUT /setup/unmapped/ignored` | `set_ignored` ran all six sources inside the write transaction (SQLite's single write lock held while every module was read) | the route checks the permission and reads the alive keys on the request's READ connection first (`unmapped.alive_keys`), then opens the write transaction only for the setting and the audit row (`set_ignored(..., alive=)` reads no source). Pruning is skipped when a source failed or stopped at `SCAN_MAX` (its items beyond may still exist); before the fix an ignored key beyond the 200 cut could also be pruned as "gone" |

### Tests (PC, 09.12)

| check | result |
|---|---|
| Fail before: the 4 new tests with the fix's backend files restored to `c2bb55f10` | 4 FAILED, on behaviour: registered meters and ignored items took the 200 places before the cut, no `truncated`, the sources were read inside the write transaction, pruning ran although a source stopped at `SCAN_MAX` |
| `test_unmapped_2610.py` (10: the row's 6 + 4 new) and the related suites `test_setup_wizard`, `test_onboarding_2530`, `test_audited_refusals_sa2_04`, `test_error_contract_inventory_2490`, `test_mfa_stepup_gates_2490`, `test_request_strict_f123_2520`, `test_singletons_registered`, `test_get_routes_read_conn`, `test_routers_table_2440`, `test_wire_consumption_2450`, `test_wire_ratchet_2480`, `test_wire_routers_b/c/d/e` (`SW_WIRE_STRICT=1`) | 1305 passed, 2 FAILED |
| The 2 failures | `test_audited_refusals_sa2_04::test_ratchet_services_unaudited_403s_only_go_down` (`ha_client.py`) and `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed` (`PUT /home/shades/{entity_id}/favourites`): both fail the same way on the row's base `c2bb55f10` (checked in a clean worktree); this fix touches neither file. Inherited from the row's base, not from the fix |
| `tsc --noEmit` (`tsconfig.json` and `tsconfig.tests.json`) | exit 0 |
| ESLint on the changed files | exit 0 |
| `unit-unmapped-2610.spec.ts` (+1: the truncated note and the delta counts) + `unit-onboarding-2530.spec.ts` + `unit-i18n-en-ratchet-2490.spec.ts`, `--workers=1` | 21 passed |
| design ratchet | OK |
| Frontend fail-before | NOT_RUN (the new helpers do not exist before the fix, so the spec cannot load) |
| ruff, pixel / evidence suites, the full gate | NOT_RUN (PC only, no runner) |
