# PAGE-ACCESS-2770 - page access and recorder access per user (MOCKUP)

Status: **mockup, approved by the owner on 2026-12-22**. This document describes the mockup as it was approved. The real screen is in
`PAGE-ACCESS-2770-UI.md` and the server in `PAGE-ACCESS-2770-CONTRACT.md`; `#/mockup/page-access` and its invented data left the product, and the model
and the components stayed in `src/page-access/`.
Development starts only after the owner approves it. Plan: `private/planning/page-access/PLAN_PAGE_ACCESS_2026-12-21_HE.md`
(private), built on answer (a) to its four questions: the choice is set on a user and on a role and the user's wins; a blocked page is
not shown at all; the detail level is the page (a tab); "without recordings" blocks every recording, a short clip from an event too.

## What is built

One screen at an address no menu names, `#/mockup/page-access` (lazy chunk, `shell/lazy-screens.ts`; one route line in
`shell/sw-app.ts`), from the product's own components (sw-page, sw-card, sw-segmented, sw-chip-choice, sw-checkbox, sw-field,
sw-dialog, sw-pager, sw-state-panel, sw-scene) and invented data (`src/page-access/fixtures.ts`: five people and roles, four recorders,
one line of cameras without a recorder, four saved views). Query: `user`, `tab`, `area`, `q`, `dlg=views|need`, `pv=shut`.

1. **Pages** (`page-tree.ts`): three modes - all pages by permission / only the chosen pages / everything except the chosen pages.
   A tick always means "open to the user"; each mode keeps its own set, so switching back loses nothing. The modes differ only for a
   page nobody decided about (a new page): closed in "only", open in "except". The tree is every area of the navigation and every
   tab in it (`model.ts pageAreas()`, built from the arrays of `shell/nav.ts` themselves), searchable, a whole area or group in one box,
   home page picked from the open pages.
2. **Templates**: live cameras only; saved view only (a dialog picks one view or more); everything but recordings.
3. **Recorders** (`recorders.ts`): all recorders (one line, new recorders included) or a line for each; live, recordings, export per
   line (an export brings the recordings with it and leaves with them); the cameras without a recorder on a line of their own; the
   count per line is what the user's location lets in, with one sentence: a camera shows only when both the recorder and the
   location allow it. When the page choice closes the recordings, the two columns are off with a note.
4. **Show as the user** (`user-frame.ts`): the menu with only the areas that have an open page, the tabs of the home page's area, the
   home page itself; one open page means no menu. Under it: menu size, home page, cameras, where recordings and exports come from.
   It changes with every tick. Desktop: beside the card; tablet and phone: a third tab.
5. **Notices**: a chosen page whose permission is missing (a mark on the row, one line above the tree, "add permission" opens a
   dialog that names the pages, never a permission code); a new page not decided yet (open / keep closed); a system administrator
   cannot be blocked (everything locked and ticked); the role decides otherwise and the user's choice wins.
6. **No access page**: `#/mockup/page-access/denied` - a locked state panel with one button to the user's own home page; the preview
   can draw it too.

No control screen scrolls: the page list flows down columns into sheets with a pager (`model.ts flow()`), the phone drills from a
grid of areas into one area. Hebrew first, English pack, light and dark.

## What is not built

Saving, the server, the migration, enforcement of any kind, a menu entry, the role editor's own tab, an audit row, the per-user
saved-view list on the server, Arabic and Russian texts.

## What came up in the code that matters for development

**Pages that share one permission** (`TAB_PERMISSIONS`, `shell/nav.ts`) - a page choice can split them, a permission cannot:
- `video.live`: camera wall, saved views, camera health (and the old `#/system/devices`).
- `video.playback`: recordings, synchronised playback, history map.
- `events.read`: events, incidents, search, review (review also by `analytics.read`).
- `map.read`: sites, floor map. `media.read`: screens, players, groups.
- `devices.read`: building, synoptic map, elevators, temperature. `access.read`: every embedded WisKey tab and the intercom page.
- `tickets.manage`: overview, board (and handlers). `reports.building`: building report, recording certificates.
- `system.configure`: most settings pages.
- No permission at all: the live overview (`#/live`), `#/system/notifications`, the notice board, `#/home`. A page choice is the only
  thing that can close these.
- Not in `TAB_PERMISSIONS` (their screens check for themselves): the infrastructure sub-pages (bills, customers, water settings) and
  the calendars page. The notice board and the calendars each have two addresses; schedules and automations are two pages behind one
  tab ("Skipper"). `#/system/audit/viewing` and `#/system/onboarding` have no tab at all and were added to the tree by hand.

**The page choice must reach the server for the recordings.** Hiding a page is UI only; a user who keeps `video.playback` or
`video.export` still gets a clip through the API (events, incidents, cases, evidence links, exports). Answer 4 ("without recordings
blocks a short clip too") therefore means: when the recording pages are closed, `effective_permissions()` (`services/rbac.py:443`)
must drop `video.playback` and `video.export` for that user, and `authorize()` (`:382`) must refuse them. The same holds for every
"closed" page whose permission is used by another page's API.

**Where a recorder limit has to be enforced.** Today the scope of a camera is its location chain only: camera, every floor it is
anchored on, building, site, installation (`rbac.py scope_chain()` line 185; `services/access.py _chains()` / `camera_scope()` line 70).
A recorder is not part of it. The two choke points:
- `services/access.py camera_scope()` (lists): an installation-wide grant returns `everything=True` today; with a recorder list it must
  return the ids of the allowed recorders' cameras instead, per right (`live` -> `video.live`, `rec` -> `video.playback`,
  `exp` -> `video.export`). `visible_camera_ids()` (line 168), `row_scope()` and `denied_cameras()` follow it.
- `services/rbac.py authorize()` for a `("camera", id)` target (single camera: `require_camera()`, `camera_allowed()`): the camera's
  `recorder_id` must be checked against the same list; a camera with no recorder follows the separate line.
- Callers of these helpers: 30 routers (anchors, cameras, camera_image_health, cases, events, evidence_links, exports, frames, frigate,
  frigate_control, incidents, mask_copy, media, nvr_privacy, nvr_settings, nvr_write, playback, playback_groups, recorder_reboot,
  recordings, recording_certificate, recording_proof, rules, search, self_heal, site_handover, tickets_map, views, wall, zones) and the
  services they use (47 files in all). Routers that name a recorder rather than a camera (`recorders`, `storage`) do not go
  through these helpers and need their own check against the list.
- Saved views are shown to every signed-in user (`routers/views.py`); "saved view only" needs a per-user list of views on the server.
- The next free migration number is to be taken at development time (the rules name 0272; this branch's tree ends at 0259).

## Tests

- `frontend/tests/unit-page-access-2770.spec.ts` (committed before the code): every tab of every list `shell/nav.ts` exports, and every
  address in `TAB_PERMISSIONS`, is a page of the tree (an exported list added later is checked without touching the spec); a page
  stands once, named; the mode rule; the three templates; the choice only narrows (the sample viewer's missing permissions); the
  sample data names real pages; the column flow loses nothing and never ends a column on a heading; search; the export rule; the
  mockup stays a lazy chunk and out of the menu.
- Screenshots (private, not committed): `private/planning/page-access/mockup/` - 19 pictures; a few are copied to
  `docs/design/evidence/PAGE-ACCESS-2770/`.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "PAGE-ACCESS-2770", "title": "Page access and recorder access per user: mockup for the owner's approval", "epic": "ACCESS",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": ["#/mockup/page-access"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A mockup screen outside the menu, lazy, from the product's components, with invented data: three modes, templates, home page, recorder lines, show-as-user, the notices and the no-access page; no scroll on desktop, tablet and phone; Hebrew, English, light and dark", "Every tab of shell/nav.ts is in the tree (unit spec)"],
 "requirement_ids": ["R-PAGE-ACCESS-2770-1"], "test_ids": ["AT-PAGE-ACCESS-2770-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/page-access/*", "frontend/src/i18n/page-access.ts", "docs/changes/PAGE-ACCESS-2770.md"],
 "evidence": ["2026-12-21: mockup built on pilot/PAGE-ACCESS-2770; waits for the owner's approval before any development"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-PAGE-ACCESS-2770-1", "requirement_ids": ["R-PAGE-ACCESS-2770-1"], "task_ids": ["PAGE-ACCESS-2770"],
 "title": "Page access mockup: the tree follows the navigation, the access rule, the column flow", "kind": "unit",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-page-access-2770.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-21; PASS on the PC at the branch head (see the report).",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
