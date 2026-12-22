# PAGE-ACCESS-2770 - page access and recorder access: decisions and the server / screen contract

Approved by the owner on 2026-12-22 (the mockup of `docs/changes/PAGE-ACCESS-2770.md`), target version 2.77.

## Decisions

1. The choice is set on a user and on a role. A user's own choice replaces the choices of his roles.
2. A closed page is not shown at all; its address answers the "no access" page with a link to the user's home page.
3. The detail level is the page (a tab of the menu, or a page of a tab).
4. "Without recordings" closes everything: playback, export, recording links, and a short clip from an event too.
5. A tick always means "open to the user", in "everything except" too.
6. A page chosen without the permission it needs carries a mark, and a button adds the permission. Nothing is added silently.
7. A recorder added after a list was chosen stays closed until somebody decides. "All recorders" includes new ones.
8. The choice only narrows. It never grants, and it never weakens a deny binding.
9. A system administrator (`rbac.is_system_admin`) is never limited. The `system_admin` role cannot carry a choice.
10. A new page is closed under "only", open under "except", and is marked "new" to the administrator until the choice is saved again.

## Model

Three modes: `perm` (by permission, the default), `only` (the open pages), `except` (the closed pages).
Rights of a recorder: `live`, `rec`, `exp`; `exp` implies `rec`. Cameras that belong to no recorder (Frigate, Home Assistant, door
stations; `cameras.recorder_id = camera_sources.STANDALONE`) stand on one line with the id `other`.

**Which choice applies.** The user's row when there is one. Otherwise each role the user holds is limited by that role's row alone, and the
user gets the union: a role without a row is not narrowed by another role's row.

**What a choice does on the server - three layers, all of them on every request:**

1. *Permissions.* Every permission is owned by the pages that use it (`needs` + `uses` in the catalogue). When every owning page is closed,
   the permission is withdrawn from the allow bindings the choice applies to. Deny bindings are read unchanged.
   `video.playback` is owned by the recording pages only and `video.export` by the exports page only (decision 4).
2. *Routes.* Every API route names the pages it serves, or `common`. When all its pages are closed: 403 `page_closed`, audited.
   This separates pages that share a permission. A route without a rule is refused to a limited user (fail closed).
3. *Cameras.* A camera is reached with a permission only when its recorder's line has the right the permission needs, and - when saved
   views are assigned - only when it is in one of them. `video.live` needs `live`, `video.playback` needs `rec`, `video.export` needs `exp`;
   every other permission on a camera needs any right on the line. A closed camera is reported like an explicit deny.

## Storage (migration 0260)

`page_access(subject_kind 'user'|'role', subject_id, mode, open_json, closed_json, home, views_json, rec_mode 'all'|'list', rec_all_json,
rec_each_json, decided_pages_json, decided_recorders_json, updated_at, updated_by)`, primary key `(subject_kind, subject_id)`.
Every write moves `permission_revision`, is audited with before and after, and ends what the change took away (`rbac_admin._terminate`).

## Shared files

`smplwise_vms/backend/smplwise/page_catalogue.json` - the one list of pages, checked by a backend test and by a frontend unit test:

```json
{"version": 1,
 "pages": [{"href": "#/investigate/playback", "also": [], "area": "security", "tags": ["recordings"],
            "needs": ["video.playback"], "installation_only": false, "uses": ["nvr.record.lock"]}],
 "unowned": {"permission.name": "why no page owns it"}}
```

- `href` equals the page's key in `frontend/src/page-access/model.ts pageAreas()`; `needs` equals `needOf(href)`.
- `uses`: the permissions of the actions offered on the page. A permission used by several pages is listed on each of them.
- Every permission of `roles.json` is owned by a page or stands in `unowned` with a reason.

`smplwise_vms/backend/smplwise/page_routes.json` - the route rules; the longest matching path prefix wins, a rule with `methods` before one without:

```json
{"version": 1,
 "rules": [{"path": "/events", "pages": ["#/investigate/events"]},
           {"path": "/me", "common": "every signed-in user: identity and own preferences"},
           {"path": "/cameras/{id}/ptz", "methods": ["POST"], "pages": ["#/live/wall"]}]}
```

`{x}` matches one path segment. `smplwise/services/page_routes.py` is pure (no database):

```python
@dataclass(frozen=True)
class Rule: common: bool; pages: tuple[str, ...]
def rule_for(path: str, root_path: str = "", method: str = "GET") -> Rule | None   # None: no rule (not an API route, or not mapped)
def catalogue() -> Catalogue   # .pages: dict[href, Page]; .owners: dict[permission, frozenset[href]]; .recordings: frozenset[href]; .canonical(href) -> href | None
```

`smplwise/services/page_access.py` (database) gives the rest of the server:

```python
def limits(conn, principal) -> Limits | None            # None: not limited (the fast path)
def open_pages(conn, principal) -> frozenset[str] | None # None: every page by permission
def source_right(conn, principal, recorder_id: str | None, permission: str) -> bool   # a recorder, or None / STANDALONE for "other"
def closed_recorders(conn, principal, permission: str) -> frozenset[str]              # recorder ids closed for this permission
def require_source(conn, principal, recorder_id, permission)                          # audited 403 `recorder_closed`
def enforce(conn, principal, path, request_id=None, *, root_path="", method="GET")   # called by auth.shared_steps
```

## API

All under `/access/page-access`. Writing for a user needs full authority (`rbac_admin.full_authority`); for a role `rbac.roles.manage` at
the installation. A person who is limited himself cannot write (403 `page_access_limited_actor`), nobody writes his own choice (403 `page_access_own`), and a
system administrator cannot carry one (409 `page_access_admin`).
Both writes pass the step-up gate like every permission change. `kind` is `user` or `role`.

**After the independent review (22.12).** `revision` is the installation's permission revision of the save: it never repeats, also not after a
clear (0 = no row). "Add permission" stands only where the person has that kind of access already: a camera permission follows the cameras he
watches live, another one the roles of its own family; when that is not one clear place, 409 `place_unclear` and nothing is written. An
Arx-only user holds one role: `can_add_permission` is false (409 `local_user_one_binding`). It ends when the role it follows ends. A role that somebody else holds by now is never
widened: the person gets a new one. `clear` takes the added role back. An assigned view must be shared or the administrator's own, and only
somebody who may set access adds a camera to an assigned view (403 `view_limits`); a camera that leaves it is closed at once. A backup from
before the feature keeps the current choices. `cases.manage` and `rules.manage` joined the permissions a custom role can carry: without them "add
permission" could not serve their two pages.

**A limited person hands out no access.** A choice that closes anything withdraws `rbac.assign` and `rbac.roles.manage` always, whatever pages
are open (`page_access.GRANTING`): otherwise a second role, which carries no choice, would give him or anybody else what was closed. The
pages of people and permissions are therefore closed to him even when they are chosen; the screen says so and offers no "add permission".

`GET /access/page-access` ->

```json
{"subjects": [{"kind": "user", "id": "u1", "mode": "only", "open": 5, "recordings": false, "views": 0, "recorders": "list", "limited": true}], "revision": 12}
```

`GET /access/page-access/{kind}/{id}` ->

```json
{"subject": {"kind": "user", "id": "u1", "name": "...", "admin": false, "roles": [{"id": "viewer", "name": "...", "scope_name": "...", "choice": true}]},
 "own": true,
 "access": {"mode": "only", "open": ["#/live/wall"], "closed": [], "home": "#/live/wall", "views": ["v1"]},
 "recorders": {"mode": "list", "all": {"live": true, "rec": true, "exp": true}, "each": {"nvr-1": {"live": true, "rec": false, "exp": false}, "other": {"live": true, "rec": false, "exp": false}}},
 "new_pages": ["#/live/shift"], "new_recorders": ["nvr-3"],
 "permissions_any": ["video.live"], "permissions_installation": [],
 "sources": [{"id": "nvr-1", "name": "...", "model": "...", "cameras": 64, "in_place": 48}, {"id": "other", "name": null, "model": null, "cameras": 9, "in_place": 5}],
 "views": [{"id": "v1", "name": "...", "cameras": 4, "shared": true}],
 "revision": 12, "updated_at": "...", "updated_by": "...", "can_edit": true, "can_add_permission": true}
```

`own: false` means there is no row: `access` is `perm` and `recorders` is all / full. When a role's choice applies, `roles[].choice` says so.
`permissions_*` are what the subject holds before any page choice (they answer "the permission is missing").
`in_place` counts the cameras the subject's location lets in, before the recorder limit.

`PUT /access/page-access/{kind}/{id}` with `{"access": {...}, "recorders": {...}, "revision": 12}` -> the GET document.
409 `stale_revision` when somebody else changed it; 422 for an unknown page, view or recorder, a home page that is not open, or `only` with no page (`details.fields`: `access.open`,
`access.home`, `access.views`, `recorders.each`). `revision` is 0 when there is no row.
`DELETE` the same path -> the GET document without a row (back to the role, or to the permissions).
`POST /access/page-access/{kind}/{id}/permissions` with `{"pages": ["#/investigate/events"]}` -> `{"added": ["events.read"], "document": {...}}`.
For a user: a custom role of his own ("page permissions") bound where his roles are bound; for a custom role: added to the role;
for a built-in role 409 `builtin_role`. The saved choice must be `only` and hold the pages (the one mode where a page can be chosen without its permission), so nothing but them
opens. 409 `page_not_open`, `nothing_missing`, `system_page` (only a system administrator holds it), `whole_installation_needed` (the page asks
over the whole installation and the person is bound to a part of it: nothing is widened silently), `no_place`.

`GET /me` gains `page_access`: `null` when the person is not limited, otherwise

```json
{"open": ["#/live/wall"], "home": "#/live/wall", "recordings": false, "views": ["v1"], "sources_limited": true}
```

`open` holds canonical hrefs that are open by the choice and by permission; it is `null` when every page is open by permission (a choice that
sets only a home page, saved views or recorders). `views` is `null` when the person is not limited to saved views. `permissions_any`, `permissions_installation` and
`permissions_fingerprint` already reflect the choice, so `/me/ws` announces a change at once.

Errors: 403 `page_closed` (`details.pages`), 403 `recorder_closed` (`details.recorder_id`).
