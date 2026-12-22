# PAGE-ACCESS-2770 - page access: the screens and the shell

The interface half of PAGE-ACCESS-2770. The binding contract is `PAGE-ACCESS-2770-CONTRACT.md`; `PAGE-ACCESS-2770.md` is the approved
mockup this was built from. Hiding here is a courtesy: the server refuses the routes of a closed page and drops its permissions by itself.

## The screen "page access"

`#/system/access/pages/<user|role>/<id>[?tab=recorders]` (`src/page-access/page-access-screen.ts`, a lazy chunk). Reached from the user's
drawer and from every role card in Settings > Users and permissions, or by its address. It belongs to the page `#/system/access`.

- Loads the document, edits a draft (`draft.ts`: document <-> draft, pure), saves with the revision. The mode, the search, areas and groups,
  the home page, the three templates, the saved view dialog, recorders and "show as the user" are the approved mockup.
- **409** (somebody saved in between): the saved version is shown, the administrator's own choice is one press away and back; saving
  uses the new revision. Nothing is lost.
- **Add permission**: one row, or a dialog for several. A choice that is not saved yet is saved first, and the dialog says so. The server's
  refusals are shown in its own words.
- **Back to the role / to the permissions**: asks first, then DELETE.
- Unsaved changes: leaving by a link, by the back button or by the picker asks; the browser's own back keeps the draft for this tab.
- A person the choice limits cannot give access to others (the server takes `rbac.assign` and `rbac.roles.manage` from him). The page of the
  users and roles is then marked "a limited person cannot give access to others", stays closed in the preview, is no home page, and no
  permission is offered for it. `draft.ts limiting()` is the server's rule: a mode of its own, saved views, a list of recorders, or a right
  closed for all recorders.
- 403, a missing person, a failed read, a system administrator, "you cannot change your own", a limited administrator: each has its state.
- A person whose roles carry a choice and who has none of his own: the roles' result, locked, with "a personal choice" that starts from it.

Marks (`GET /access/page-access`): "7 pages", "everything but recordings", "one saved view" under the user's name and on the role card. A failed
read of the marks does not touch the lists.

Small additions to the mockup: a back button in the head, the clear button and the legend at the end of the foot, and the two versions note.
The "mockup only" chip, `#/mockup/page-access` and the invented data left the product (`tests/page-access-fixtures.ts` holds the data).

## The choice in the shell

- `shell/page-gate.ts` (pure): `/me.page_access` -> which page an address belongs to (`EXACT`, `UNDER`; the longest match decides; an address
  no line names is closed to a limited person). A detail page belongs to its parent; second addresses (`also`) to their page; a saved view on
  the wall (`#/live/wall?view=`) to the saved views.
- `shell/nav.ts`: tabs, sections, areas, settings, search, landing, `security` / `live` / `infra` / `tickets` entries ask the gate and
  the permission. The person's home page comes before the installation's start screen.
- `shell/sw-app.ts`: a closed address is answered before any screen is made: no chunk, no API call, the address stays, one button to
  the person's home page. One open page: no rail, no bottom bar, no tabs, no search; the avatar moves to the corner. The wall display, the
  kiosk and the home interface are used only when their page is open. A change through `/me/ws` applies at once, on the page
  the person stands on too. A limited person's closed screens are not fetched in the background.
- `shell/closed-links.ts`: one stylesheet adopted by every shadow root hides `<a href>` to a closed page. A link whose words are the row's
  content (`data-content`: a customer's name, a home widget's row) stays as plain text.
- `shell/can-open.ts`: for buttons that move by script. `canOpen(PLAYBACK)` for "play the recording" in events, cases, incidents, the map, the
  camera, the wall and the room card; `mayPlay()` for a clip inside the event page; map, event, case, camera and settings buttons.
  A button that was not gated still ends on the "not open to you" page.
- Saved views: `listViews()` returns a limited person's own; a single one opens by itself; he is not offered to add one.

## Contract notes

1. `GET /views` also returns views the person created himself; the interface filters by `/me.page_access.views`.
2. A user's document names his roles but not their choices: the screen reads the roles' documents too.
3. The picker reads the lists of users and roles (there is no subject list in the contract).
4. `src/api/page-access.ts` is written by hand; the wire generator (`scripts/gen_wire_types.py`) has no page access family yet.
5. No page key was changed (`model.ts pageAreas()`).
6. `src/i18n/count-words.ts` got the words page and view (and the English "says", "sees"). The server's copy
   (`smplwise_vms/backend/smplwise/count_words.json`) is written by `node scripts/count_forms_check.mjs --sync`; it is outside this branch's area.

## Tests

- `unit-page-gate-2770`, `unit-page-draft-2770`, `unit-page-access-2770`: which page an address belongs to, the menu of a limited person, the document
  and the draft, the marks, the limiting rule.
- `page-access-screen-2770` (the screen against a made-up server that follows the contract), `page-access-live-2770` (the menu, a closed address, a
  live change, one page, the wall, the phone), `page-access-worst-2770` (long names, 24 recorders, 31 views, one of everything, 320 px).
- `evidence-page-access-2770` (`SW_EVIDENCE=1`): the pictures in `docs/design/evidence/PAGE-ACCESS-2770/`, invented data only.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "PAGE-ACCESS-2770-UI", "title": "Page access: the settings screen, the marks and the shell that follows /me.page_access", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["PAGE-ACCESS-2770"], "chapters": [], "screens": ["#/system/access/pages/<user|role>/<id>"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The approved mockup works against the API: load, save, cancel, 409 without losing the choice, back to the role or the permissions, add a permission", "A closed page is in no menu, search, link or shortcut; its address shows the no-access page and neither loads the screen nor calls its API", "One open page has no menu; a change through /me/ws applies at once, on the page the person stands on too", "Saved views and recordings follow the choice; no scroll on desktop, tablet and phone; Hebrew, English, light and dark"],
 "requirement_ids": ["R-PAGE-ACCESS-2770-UI-1"], "test_ids": ["AT-PAGE-ACCESS-2770-UI-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/page-access/*", "frontend/src/shell/page-gate.ts", "frontend/src/shell/can-open.ts", "frontend/src/shell/closed-links.ts", "docs/changes/PAGE-ACCESS-2770-UI.md"],
 "evidence": ["docs/design/evidence/PAGE-ACCESS-2770/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-PAGE-ACCESS-2770-UI-1", "requirement_ids": ["R-PAGE-ACCESS-2770-UI-1"], "task_ids": ["PAGE-ACCESS-2770-UI"],
 "title": "Page access screen and shell: save, conflict, closed address, live change, one page, phone, worst-case data", "kind": "browser",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-page-gate-2770.spec.ts tests/unit-page-draft-2770.spec.ts tests/unit-page-access-2770.spec.ts", "npx playwright test tests/page-access-screen-2770.spec.ts tests/page-access-live-2770.spec.ts tests/page-access-worst-2770.spec.ts"],
 "expected": "All tests pass on desktop, tablet and mobile", "status": "NOT_RUN", "notes": "Results of the branch are in the report of the agent; the lead records the run of the merged build.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
