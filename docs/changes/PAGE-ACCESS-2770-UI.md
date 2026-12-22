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
