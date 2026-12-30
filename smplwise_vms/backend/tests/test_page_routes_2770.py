"""PAGE-ACCESS-2770: the one table of the product's pages, permissions and API routes.

* `smplwise/page_catalogue.json` - every page, the permissions it asks for and the permissions of the actions it offers;
* `smplwise/page_routes.json` - every API route of the running application answers to a rule: the pages it serves, or `common`;
* `smplwise/services/page_routes.py` - the pure lookup that runs on every request.

The route list is the application's own (`create_app`), never a search in the sources. A failure names the file and the line to add.
docs/changes/PAGE-ACCESS-2770-ROUTES.md explains how to choose the pages of a new route."""
from __future__ import annotations

import ast
import inspect
import json
import re
import subprocess
import sys
import textwrap
import time
from pathlib import Path

import pytest
from conftest import create_app
from fastapi.routing import APIRoute, APIWebSocketRoute

import smplwise
from smplwise.services import page_routes as pr
from smplwise.services import presence

PKG = Path(smplwise.__file__).parent
CATALOGUE = json.loads((PKG / "page_catalogue.json").read_text(encoding="utf-8"))
ROUTES = json.loads((PKG / "page_routes.json").read_text(encoding="utf-8"))
ROLES = json.loads((PKG / "roles.json").read_text(encoding="utf-8"))
API = "/api/v1"
RECORDING_PAGES = {"#/investigate/playback", "#/investigate/playback/sync", "#/investigate/floors/f0/history", "#/investigate/exports"}
HOW = "docs/changes/PAGE-ACCESS-2770-ROUTES.md says how to choose the pages"


def walk(routes, base=""):
    """Every (path, route) of the application below /api/v1, WebSocket routes included."""
    for r in routes:
        inner = getattr(r, "original_router", None)  # FastAPI 0.141 includes a router lazily: its prefix is on the include context
        if inner is not None:
            yield from walk(inner.routes, base + (getattr(getattr(r, "include_context", None), "prefix", "") or ""))
        elif isinstance(r, (APIRoute, APIWebSocketRoute)) and (base + r.path).startswith(API + "/"):
            yield base + r.path, r


def methods_of(r) -> set[str]:
    return set(r.methods or ()) - {"HEAD"} if isinstance(r, APIRoute) else {"GET"}  # a WebSocket route is GET, as the gates see it


def app_routes(app) -> list[tuple[str, str]]:
    """Every (method, template below /api/v1) of the application."""
    return sorted({(m, p[len(API):]) for p, r in walk(app.routes) for m in methods_of(r)})


def concrete(template: str, value: str = "x0") -> str:
    return "/".join(value if s.startswith("{") else s for s in template.split("/"))


def look(method: str, template: str):
    return pr.rule_for(API + concrete(template), method=method)


@pytest.fixture(scope="module")
def app(tmp_path_factory):
    from conftest import Settings

    tmp = tmp_path_factory.mktemp("page_routes")
    s = Settings(data_dir=tmp / "data", www_dir=None, in_addon=False, trusted_proxies=("172.30.32.2",), dev_user="joni", bootstrap_admin_username="joni",
                 nvr_host="nvr-placeholder.test", nvr_http_port=80, nvr_user=None, nvr_password=None, go2rtc_url=None, log_level="warning",
                 max_upload_bytes=5 * 1024 * 1024, max_pdf_pages=5, max_render_px=800, preview_px=300)
    return create_app(s)


@pytest.fixture(scope="module")
def routes(app) -> list[tuple[str, str]]:
    return app_routes(app)


# ---------------------------------------------------------------- the routes

def test_the_sweep_sees_the_whole_application(routes):
    assert len(routes) > 2000
    assert ("GET", "/me/ws") in routes and ("GET", "/wall/ws") in routes  # the WebSocket routes are judged by the same table


def test_every_route_of_the_application_has_a_rule(routes):
    bare = [f"{m} {p}" for m, p in routes if look(m, p) is None]
    assert bare == [], (
        f"{len(bare)} API route(s) without a rule: a person whose pages are limited is refused them. Add to smplwise/page_routes.json, for each, "
        '{"path": "<prefix>", "pages": ["#/..."]} with every page that calls it, or {"path": "<prefix>", "common": "<why every screen needs it>"}. '
        f"{HOW}.\n" + "\n".join(bare))


def test_every_rule_decides_at_least_one_route(routes):
    used = {pr.entry_for(API + concrete(p), method=m) for m, p in routes}
    idle = [r for r in pr.entries() if r not in used]
    assert idle == [], ("rules of smplwise/page_routes.json that decide no route of the application (the route was removed or renamed, or a longer rule "
                        "always wins): remove or correct them\n" + "\n".join(f"{','.join(r.methods) or 'any'} {r.path}" for r in idle))


def test_a_rule_names_pages_or_a_reason_never_both():
    seen = set()
    for r in ROUTES["rules"]:
        assert set(r) <= {"path", "methods", "pages", "common"}, r
        assert ("pages" in r) != ("common" in r), f"page_routes.json {r['path']}: exactly one of `pages` / `common`"
        assert r["path"].startswith("/") and not r["path"].endswith("/") and "//" not in r["path"], r
        assert not r["path"].startswith(API), f"page_routes.json {r['path']}: written below {API}"
        if "common" in r:
            assert len(r["common"].strip()) >= 12, f"page_routes.json {r['path']}: say why every screen needs it"
        else:
            assert r["pages"] and len(set(r["pages"])) == len(r["pages"]), r
        for m in r.get("methods", ["GET"]):
            assert m in ("GET", "POST", "PUT", "PATCH", "DELETE"), r
        for m in r.get("methods", ["*"]):
            key = (re.sub(r"\{[^}/]+\}", "{}", r["path"]), m)
            assert key not in seen, f"page_routes.json: two rules for {key}"
            seen.add(key)


def test_every_page_of_a_rule_is_in_the_catalogue():
    known = {p["href"] for p in CATALOGUE["pages"]}
    unknown = sorted({(r["path"], h) for r in ROUTES["rules"] for h in r.get("pages", []) if h not in known})
    assert unknown == [], f"page_routes.json names pages that smplwise/page_catalogue.json does not have (use the page's `href`, not an `also`): {unknown}"


def test_every_page_has_a_route_or_a_written_reason():
    served = {h for r in ROUTES["rules"] for h in r.get("pages", [])}
    reasons = ROUTES["pages_without_routes"]
    bare = [p["href"] for p in CATALOGUE["pages"] if p["href"] not in served and not str(reasons.get(p["href"], "")).strip()]
    assert bare == [], f"pages no rule names: add them to the rules of the routes they call, or to `pages_without_routes` of page_routes.json with the reason. {HOW}: {bare}"
    assert sorted(set(reasons) & served) == [], "pages_without_routes names a page that has a rule: remove it there"
    assert sorted(set(reasons) - {p["href"] for p in CATALOGUE["pages"]}) == []


def test_the_longest_prefix_wins_and_a_rule_with_methods_before_one_without():
    deep = [r for r in pr.entries() if r.path.count("/") > 1]
    for r in deep:
        path = API + concrete(r.path)
        got = pr.entry_for(path, method=(r.methods or ("GET",))[0])
        assert got is not None and got.path.count("/") >= r.path.count("/"), r.path
        assert pr.entry_for(path + "/deeper/still", method=(r.methods or ("GET",))[0]) is not None, r.path


# ---------------------------------------------------------------- what a closed page must keep closed

def pages_of(method: str, path: str) -> set[str]:
    r = pr.rule_for(API + path, method=method)
    assert r is not None, f"{method} {path}: no rule"
    return set() if r.common else set(r.pages)


def is_common(method: str, path: str) -> bool:
    r = pr.rule_for(API + path, method=method)
    return r is not None and r.common


def test_what_every_screen_needs_is_common():
    for method, path in (("GET", "/me"), ("GET", "/me/ws"), ("PUT", "/me/prefs"), ("GET", "/health"), ("GET", "/brand/public"), ("GET", "/auth/sessions"),
                         ("GET", "/notifications"), ("GET", "/notifications/summary"), ("POST", "/csp-report")):
        assert is_common(method, path), f"{method} {path}"


# The first segment of every area whose data belongs to pages. A `common` rule under one of them needs a reason and a line here.
NEVER_COMMON = ("access", "access-control", "alarm", "analytics", "automations", "backups", "cameras", "cases", "doors", "energy", "events", "exports", "floors", "frigate",
                "generator", "identity", "incidents", "infra", "maintenance", "map-anchors", "media", "multimedia", "nvr", "playback", "plan-versions", "recorders",
                "recording-proof", "reports", "rules", "schedules", "search", "sites", "storage", "tickets", "views", "wall", "zones")


# The reviewed `common` rules inside those areas: module switches and routes with their own authentication, never a page's data.
COMMON_ALLOWED: frozenset[str] = frozenset()


def test_the_data_of_a_page_is_never_common():
    wrong = [r["path"] for r in ROUTES["rules"] if "common" in r and r["path"].split("/")[1] in NEVER_COMMON and r["path"] not in COMMON_ALLOWED]
    assert wrong == [], ("`common` rules inside an area of pages: a person whose pages are closed would still read them. Name the pages, or - when the answer holds no data "
                         f"of a page - add the path to COMMON_ALLOWED in this test: {wrong}")


def test_recordings_are_reached_from_the_recording_pages_and_their_reports_only(routes):
    """Decision 4: without the recording pages nothing plays, exports or cuts a frame out of a recording - from an event, a case or the home interface either."""
    for m, p in routes:
        if p.split("/")[1] == "playback" or p.startswith("/exports"):
            assert not is_common(m, p) and pages_of(m, p) <= RECORDING_PAGES, f"{m} {p}: {sorted(pages_of(m, p) - RECORDING_PAGES)}"


def test_a_live_only_person_reaches_no_other_area():
    """The template "live cameras only": one open page, and no other area answers."""
    wall = {"#/live/wall"}
    for method, path in (("GET", "/cameras"), ("GET", "/media/live/x/ws")):
        assert pages_of(method, path) & wall, f"{method} {path}: the camera wall needs it"
    for method, path in (("GET", "/events"), ("GET", "/cases"), ("GET", "/search"), ("GET", "/exports"), ("POST", "/playback/sessions"), ("GET", "/tickets"), ("GET", "/energy/meters"),
                         ("GET", "/access-control/people"), ("GET", "/identity/users"), ("GET", "/rules"), ("GET", "/devices/tree"), ("GET", "/alarm/panels"), ("GET", "/backups"),
                         ("GET", "/incidents"), ("GET", "/reports/building"), ("GET", "/tenants/units"), ("GET", "/calendar/events"), ("GET", "/multimedia/devices")):
        r = pr.rule_for(API + path, method=method)
        assert r is None or (not r.common and not set(r.pages) & wall), f"{method} {path}: open to a person who has the camera wall only"


# ---------------------------------------------------------------- the catalogue

def all_permissions() -> set[str]:
    return {p for r in ROLES["roles"] for p in r["permissions"]} | set(ROLES["sensitive_permissions_not_implied"])


def test_a_page_stands_once_and_every_address_is_canonical():
    cat = pr.catalogue()
    hrefs = [h for p in CATALOGUE["pages"] for h in (p["href"], *p["also"])]
    assert len(hrefs) == len(set(hrefs))
    assert set(cat.pages) == {p["href"] for p in CATALOGUE["pages"]}
    for p in CATALOGUE["pages"]:
        assert cat.canonical(p["href"]) == p["href"] and all(cat.canonical(a) == p["href"] for a in p["also"])
    assert cat.canonical("#/no/such/page") is None and cat.canonical("") is None


def test_every_permission_is_owned_by_a_page_or_has_a_reason():
    owners, unowned = pr.catalogue().owners, CATALOGUE["unowned"]
    lost = sorted(all_permissions() - set(owners) - set(unowned))
    assert lost == [], ("permissions of smplwise/roles.json that no page owns: a closed page cannot withdraw them. Add each to `uses` of the pages whose actions ask for it "
                        f"(smplwise/page_catalogue.json), or to `unowned` with the reason: {lost}")
    assert sorted(set(owners) & set(unowned)) == [], "a permission is both owned by a page and `unowned`"
    # SMALL-FINDINGS-2780: no exception. The catalogue repeats what the menu asks (shell/nav.ts), so a name no role can hold is caught here
    assert sorted((set(owners) | set(unowned)) - all_permissions()) == [], "names that roles.json does not have"
    assert all(len(str(v).strip()) >= 12 for v in unowned.values()), "every `unowned` permission carries its reason"


def test_uses_never_repeats_needs():
    for p in CATALOGUE["pages"]:
        own = [*p["needs"], *p.get("also_needs", [])]
        assert not set(own) & set(p["uses"]), f"{p['href']}: {sorted(set(own) & set(p['uses']))} stand in `needs` already"
        assert len(p["uses"]) == len(set(p["uses"])), p["href"]


def test_the_recordings_and_the_export_belong_to_their_pages_only():
    cat = pr.catalogue()
    assert set(cat.recordings) == RECORDING_PAGES
    assert set(cat.owners["video.playback"]) <= RECORDING_PAGES
    assert set(cat.owners["video.export"]) == {"#/investigate/exports"}
    home = cat.pages["#/home"]
    assert not {"video.playback", "video.export"} & {*home.needs, *home.also_needs, *home.uses}


# What only the system pages own, and the pages outside "system" whose own entry in shell/nav.ts asks for it.
SETTINGS_ONLY = {"system.configure": {"#/security/alarm"}, "rbac.assign": set(), "rbac.roles.manage": set(), "audit.read": set(), "identity.local.manage": set(),
                 "users.ha_manage": set(), "backup.manage": set(), "system.update": set(), "partner.manage": set(), "bridge.key.rotate": set()}


def test_administration_belongs_to_the_system_pages_only():
    """A shared window that offers an administrator's button does not make its page an owner: with the system pages closed the button is gone there too."""
    cat = pr.catalogue()
    for permission, asked in SETTINGS_ONLY.items():
        outside = {h for h in cat.owners[permission] if not h.startswith("#/system/") and h != "#/screens"}
        assert outside == asked, f"{permission} belongs to the system pages: {sorted(outside ^ asked)}"
        assert all(permission in cat.pages[h].needs for h in asked), f"{permission}: only a page whose `needs` ask for it"


# ---------------------------------------------------------------- the permissions of a page against what its routes really check

# An action, an administration or sensitive data: written by hand, and only for the pages that offer it themselves.
READS = frozenset("""access.admin.read access.events.read access.people.read access.read access.stations.read alarm.view calendar.view devices.read emergency.view energy.view
    entity.state.read events.read generator.view identity.directory.read insights.read maintenance.view map.read media.browse media.read notices.view presence.building.view
    presence.sensors.view reports.building reports.handover reports.shift schedule.view tenants.inbox tenants.inbox.committee tenants.payments.view tenants.view tickets.view
    video.live wall.view water.view""".split())

# A helper that hides the rows of ANOTHER area inside an answer. It asks for the permission; the page does not need it: with that area closed the rows are gone here too.
INCIDENTAL = {
    ("services.meter_places.Reader.__init__", "tenants.view"): "the unit a meter stands in; without it the floor alone",
    ("services.app_session._mfa_refused", "identity.directory.read"): "the second factor of the caller's own session",
    ("services.factor_reset.signs_in_remotely", "identity.directory.read"): "the second factor of the caller's own session",
    ("services.ha_user_auth.policy_refusal", "identity.directory.read"): "the second factor of the caller's own session, on every socket",
    ("services.ha_user_auth.factor_owed", "identity.directory.read"): "the second factor of the caller's own session, on every socket",
    ("services.automation_scope.entity_ok", "alarm.view"): "the alarm panel among the devices of an automation",
    ("services.automation_view._condition_readable", "alarm.view"): "the alarm panel in a condition of a dry run: without the permission the condition is not evaluated",
    ("services.automation_view._panel_view", "alarm.view"): "the alarm panel among the devices of an automation: without the permission its line is left out",
    ("services.schedule_view.is_visible", "alarm.view"): "the alarm panel among the devices of a schedule",
    ("services.schedule_view.catalog_payload", "alarm.view"): "the alarm panel among the devices of a schedule",
    ("services.schedule_view.media_reasons", "media.read"): "the media player among the devices of a schedule",
    ("services.tickets.device_context.readable_entity", "alarm.view"): "the alarm panel as the device of a ticket",
    ("services.ha_scope.alarm_hidden", "alarm.view"): "the alarm's own rows inside a list, a map or an event: without the permission they are left out, everywhere alike",
    ("services.wall_alarm.may_view", "alarm.view"): "the alarm beside the cameras of a wall display: without the permission nothing of it is shown",
    ("services.wall_alarm.panels", "alarm.view"): "the alarms an administrator may choose for a wall display: those the administrator may see",
    ("services.ha_scope.entity_allowed", "entity.state.read"): "a comparison with the permission its caller asks for, not a check of its own: the caller names it",
    ("services.ha_scope.map_item_hidden", "entity.state.read"): "the mark a ticket stands on: it only leaves out what the caller is not shown; the route keeps its own checks",
    ("routers.ha.get_entity", "alarm.view"): "the page of one of the alarm's own rows; every other device needs the reading of its state alone",
    ("routers.devices.device_activity_feed", "alarm.view"): "the alarm panel among the devices",
    ("routers.ha.ha_ws", "media.read"): "the media frames of the shared state channel",
    ("services.page_access_admin._place_of", "events.read"): "where the roles of the person on the card stand, not a check of the caller",
    ("services.page_access_admin._place_of", "video.live"): "where the roles of the person on the card stand, not a check of the caller",
    ("services.page_access_alarm.people", "alarm.view"): "how many people the notice after a restore is about, not a check of the caller",
    ("routers.cameras.list_cameras", "video.live"): "the flag `can_view_live` of a camera row",
    ("routers.rules._refuse", "entity.state.read"): "the refusal of a device that is not shown to the reader, for the audit: a rule is saved without the permission",
    ("routers.rules._closed", "entity.state.read"): "the devices a rule names: only what a denied place keeps from the reader is counted instead",
    ("routers.energy_billing._formed_of", "energy.view"): "the names of all the meters, beside the check of a formula; without it the meters of the caller's own buildings",
    ("routers.energy_billing.formula_check", "energy.view"): "what the meters counted, beside the check of a formula; without it the check alone",
    ("routers.search.search", "alarm.view"): "the hits of the global search are those of the open pages",
    ("routers.search.search", "entity.state.read"): "the hits of the global search are those of the open pages",
    ("routers.search.search", "video.live"): "the hits of the global search are those of the open pages",
    ("services.partner.core.create_token", "devices.read"): "a token never carries more than its maker holds",
    ("services.partner.core.create_token", "tickets.view"): "a token never carries more than its maker holds",
    ("services.partner.core.rotate_token", "devices.read"): "a token never carries more than its maker holds",
    ("services.partner.core.rotate_token", "tickets.view"): "a token never carries more than its maker holds",
    ("services.home_interface.site_wide_reads", "energy.view"): "what a home interface policy would show of other areas",
    ("services.home_interface.site_wide_reads", "water.view"): "what a home interface policy would show of other areas",
    ("services.viewing_report_doc.detail", "video.live"): "the viewing section of the building report",
    ("services.viewing_report._actions", "video.live"): "the name of an audit action that the report counts, not a permission it asks for",
    ("services.viewing_report._refused", "video.live"): "the name of an audit action that the report counts, not a permission it asks for",
    ("services.shared_spaces.station_visible", "access.read"): "an entry station as a member of a shared space",
    ("services.wiskey_camera.camera_access", "video.live"): "whether a station's picture can be asked for: a flag beside the call, the door and the ring",
    ("services.page_access_admin.document", "alarm.view"): "which pages show the alarm, for the choice of what closing its two pages does: names of pages, not a check of the reader",
    ("services.page_access_admin.document", "video.live"): "how many cameras the chosen person's own location lets in, not the reader's",
    ("services.customer_doors.Door.__init__", "energy.view"): "the billing part of a customer, for whoever has the bills",
    ("services.customer_doors.offers", "energy.view"): "the billing part of a customer, for whoever has the bills",
    **{("services.shifts.alerts._could_see", p): "what the chosen people of a team could see, not a check of the reader"
       for p in ("access.read", "alarm.view", "devices.read", "events.read", "generator.view", "water.view")},
    ("services.customer_doors.Door.__init__", "water.view"): "the billing part of a new customer, for whoever has the water's bills",
    ("services.customer_doors.offers", "water.view"): "the billing part of a new customer, for whoever has the water's bills",
}

# (page, permission): a line of another area on the page; without the permission the line is not shown.
LEFT_OUT = {
    ("#/system/infra", "events.read"): "the events section of the test report",
    ("#/system/infra", "tickets.view"): "the tickets section of the test report",
    ("#/system/access", "energy.view"): "the meters named beside an area",
    ("#/system/unmapped", "energy.view"): "the list of the meters, which asks for it at its entrance: this page only adds one",
    ("#/tenants/inquiries", "devices.read"): "the device of a ticket opened from an inquiry",
    **{(f"#/infra/generator/{tab}", "devices.read"): "the device of a maintenance task" for tab in ("live", "alerts", "charts", "history", "log")},
    ("#/system/wizard", "events.read"): "the recorder's last events beside its cameras",
    **{(f"#/infra/{medium}/customers", p): "the inquiries on a customer's card" for medium in ("electricity", "water") for p in ("tenants.inbox", "tenants.inbox.committee")},
    ("#/system/security/nvr", "events.read"): "the recorder's last events beside its cameras",
    **{(f"#/infra/electricity/{tab}", "energy.view"): "the lists of accounts and customers, which the permission of this page opens as well" for tab in ("bills", "customers")},
}

# Decided by the choice itself (decision 4), never by the routes of a page.
RECORDINGS = {"video.playback", "video.export"}

# Asked in a way the scan below does not follow: the reason, and where the check stands.
NOT_SEEN = {
    "access.release": "the older name of access.doors.open: services/door_authority.py honours it through the role expansion",
    "analytics.review": "read from the table of services/frigate_control_svc.py",
    "camera.ptz": "read from the table of services/frigate_control_svc.py",
    "emergency.view": "asked by a method of `Viewer`, services/emergency/access.py",
    "emergency.manage": "asked by a method of `Viewer`, services/emergency/access.py",
    "shift.view": "asked by a method of `Rights`, services/shifts/rights.py",
    "customers.manage": "stands instead of energy.manage, water.manage and tenants.manage: the table of services/customer_rights.py",
}

# The same, on one page only: (page, permission) -> the reason, and the test that shows what is lost without the line in the catalogue.
NOT_SEEN_ON = {
    ("#/tenants/documents", "tenants.committee"): "asked by `Viewer.committee_bound`, services/tenants/access.py. It binds its holder, so a choice that withdrew it would show him "
                                                  "every document: test_tenant_documents_2820.py::test_a_choice_of_pages_never_frees_the_committee_of_its_rule",
}


class Asked:
    """The permissions the code behind a function can ask for, each with EVERY function that names it (over-approximates, like
    tests/step_up_route_scan.py). ROUTE-SCAN-2830: with the first function alone, a check behind an exception of INCIDENTAL was not seen."""

    # asked on every request, whatever the route
    EVERYWHERE = ("smplwise.rbac", "smplwise.auth", "smplwise.services.support_windows", "smplwise.services.factor_policy", "smplwise.services.page_access", "smplwise.services.page_routes")
    SHARED = {"smplwise.services.home_interface.enforce", "smplwise.services.local_identity.factor_policy_required", "smplwise.services.partner.core.creator_gap",
              "smplwise.services.local_identity.remote_principal"}

    def __init__(self, known: set[str]):
        from step_up_route_scan import Scanner

        self.known, self.sc, self.memo = known, Scanner(known), {}

    def _table(self, v) -> set[str]:
        if isinstance(v, dict):
            v = [*v.values(), *v]
        if not isinstance(v, (tuple, list, set, frozenset)) or len(v) > 40:
            return set()
        out = {x for x in v if isinstance(x, str)} | {y for x in v if isinstance(x, (tuple, list, set, frozenset)) for y in x if isinstance(y, str)}
        return out & self.known if len(out & self.known) <= 8 else set()  # a longer one is a list of permissions, not a check

    def one(self, fn) -> tuple[str, set[str], list]:
        """One function alone: its name, the permissions it names, and what it leads to."""
        from step_up_route_scan import _ours, _unwrap

        fn = _unwrap(fn)
        if isinstance(fn, type):
            fn = fn.__dict__.get("__init__")
        if not inspect.isfunction(fn) or not _ours(fn) or fn.__module__ in self.EVERYWHERE or f"{fn.__module__}.{fn.__qualname__}" in self.SHARED:
            return "", set(), []
        if fn in self.memo:
            return self.memo[fn]
        out, below = set(), []
        self.memo[fn] = got = (f"{fn.__module__.removeprefix('smplwise.')}.{fn.__qualname__}", out, below)
        try:
            tree = ast.parse(textwrap.dedent(inspect.getsource(fn)))
        except (OSError, TypeError, SyntaxError):
            return got
        names, glb = self.sc._local_imports(fn, tree), fn.__globals__

        def value(v) -> None:
            if isinstance(v, str):
                if v in self.known:
                    out.add(v)
            elif inspect.isfunction(v) or isinstance(v, type):
                below.append(v)
            else:
                out.update(self._table(v))

        for cell in fn.__closure__ or ():
            try:
                value(cell.cell_contents)
            except ValueError:
                continue
        head = next((n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda))), None)
        defaults = {id(y) for d in ([*head.args.defaults, *(k for k in head.args.kw_defaults if k)] if head else []) for y in ast.walk(d)}
        for n in ast.walk(tree):
            if id(n) in defaults:
                continue  # the default of a parameter counts where the function is called without it
            if isinstance(n, ast.Call):
                called = _unwrap(self.sc._resolve(n.func, names, glb))
                if inspect.isfunction(called) and _ours(called):
                    given = {k.arg for k in n.keywords}
                    for i, q in enumerate(inspect.signature(called).parameters.values()):
                        if isinstance(q.default, str) and q.default in self.known and i >= len(n.args) and q.name not in given:
                            out.add(q.default)
            if isinstance(n, ast.Constant) and isinstance(n.value, str):
                value(n.value)
            elif isinstance(n, (ast.Name, ast.Attribute)) and isinstance(n.ctx, ast.Load):
                value(self.sc._resolve(n, names, glb))
        return got

    def of(self, *fns) -> dict[str, tuple[str, ...]]:
        """permission -> every function below `fns` that names it, the nearest first. A walk and not a recursion with a memory: two functions that
        call each other are read whole, whichever comes first."""
        out: dict[str, dict[str, None]] = {}
        todo, seen = list(fns), set()  # by the function and not by its name: each gate that a factory makes closes over a check of its own
        for fn in todo:  # grows while it is read
            if fn in seen:
                continue
            seen.add(fn)
            where, permissions, below = self.one(fn)
            for p in permissions:
                out.setdefault(p, {})[where] = None
            todo += below
        return {p: tuple(w) for p, w in out.items()}


@pytest.fixture(scope="module")
def checked(app) -> dict[tuple[str, str], dict[str, tuple[str, ...]]]:
    """(method, template) -> the permissions its code can ask for, each with every function that names it."""
    from smplwise import auth

    asked, out = Asked(all_permissions()), {}
    skip = {auth.current_principal, auth.current_principal_ro, auth._principal}
    for path, r in walk(app.routes):
        calls, todo = [r.endpoint], list(r.dependant.dependencies)
        while todo:
            d = todo.pop()
            if d.call is not None and d.call not in skip:
                calls.append(d.call)
                todo += d.dependencies
        got = asked.of(*calls)
        for m in methods_of(r):
            out[(m, path[len(API):])] = got
    return out


def by_page(checked) -> dict[str, dict[str, dict[str, str]]]:
    """page -> permission -> every function that asks for it, with the first route open to the page that leads there; the exceptions of INCIDENTAL left out."""
    out: dict[str, dict[str, dict[str, str]]] = {h: {} for h in pr.catalogue().pages}
    for (m, p), got in sorted(checked.items()):
        r = look(m, p)
        for h in (r.pages if r is not None and not r.common else ()):
            for permission, places in got.items():
                for where in places:
                    if (where, permission) not in INCIDENTAL:
                        out[h].setdefault(permission, {}).setdefault(where, f"{m} {p}")
    return out


def test_the_scan_sees_a_check_behind_another_one():
    """ROUTE-SCAN-2830: the same permission asked by a helper first and by the route's own check after it; and two functions that call each other."""
    def helper(who):
        return "alarm.view" in who

    def own_check(who):
        return "alarm.view" in who and ("map.read" in who or back(who))

    def back(who):
        return "video.live" in who or own_check(who)

    def route(who):
        return helper(who) and own_check(who)

    def other(who):
        return back(who)

    for f in (helper, own_check, back, route, other):
        f.__module__, f.__qualname__ = "smplwise.made_here", f.__name__
    asked = Asked({"alarm.view", "map.read", "video.live"})
    got = asked.of(route)
    assert set(got["alarm.view"]) == {"made_here.helper", "made_here.own_check"}
    assert got["map.read"] == ("made_here.own_check",) and got["video.live"] == ("made_here.back",)
    assert {p: set(w) for p, w in asked.of(other).items()} == {"alarm.view": {"made_here.own_check"}, "map.read": {"made_here.own_check"}, "video.live": {"made_here.back"}}


def test_a_page_keeps_every_read_its_own_routes_ask_for(checked):
    """A person who has one page only keeps the permissions of that page. A read its routes ask for and the page does not name would empty the page."""
    cat, bare = pr.catalogue(), []
    for h, asked in by_page(checked).items():
        page = cat.pages[h]
        own = {*page.needs, *page.also_needs, *page.uses}
        for permission, places in asked.items():
            if permission in READS and permission not in own and (h, permission) not in LEFT_OUT:
                bare += [f"{h}: {permission} ({route}, in {where})" for where, route in places.items()]
    assert bare == [], ("reads that a page's routes ask for and the page does not name. Add the permission to `uses` of the page in smplwise/page_catalogue.json; when the page does not "
                        "need that route for its own content take the page out of the route's rule in smplwise/page_routes.json; when the answer only carries a row of another area add "
                        f"the function to INCIDENTAL, or the page to LEFT_OUT, in this test. {HOW}.\n" + "\n".join(bare))


def test_a_page_owns_only_what_one_of_its_routes_asks_for(checked):
    """The other direction: a permission nobody asks for on the page keeps it alive for a person who should have lost it."""
    cat, seen, idle = pr.catalogue(), by_page(checked), []
    for h, page in cat.pages.items():
        idle += [f"{h}: {p}" for p in page.uses if p not in seen[h] and p not in NOT_SEEN and p not in RECORDINGS and (h, p) not in NOT_SEEN_ON]
    assert idle == [], ("permissions in `uses` (smplwise/page_catalogue.json) that no route open to the page asks for: remove them there, add the page to the rule of the route that asks, "
                        "or - when the check is built in a way the scan does not follow - add the permission to NOT_SEEN (on every page) or NOT_SEEN_ON (on this page) in this test:\n" + "\n".join(idle))


def test_the_exceptions_are_still_needed(checked):
    asked = {(w, p) for got in checked.values() for p, places in got.items() for w in places}
    assert sorted(set(INCIDENTAL) - asked) == [], "INCIDENTAL names a function that no longer asks for the permission: remove it"
    cat, seen = pr.catalogue(), by_page(checked)
    assert sorted((h, p) for h, p in NOT_SEEN_ON if p in seen[h] or p not in cat.pages[h].uses) == [], "NOT_SEEN_ON: remove it"
    assert sorted((h, p) for h, p in LEFT_OUT if p not in seen.get(h, {}) or p in {*cat.pages[h].needs, *cat.pages[h].also_needs, *cat.pages[h].uses}) == [], "LEFT_OUT: remove it"


def test_the_wall_owns_the_live_picture_and_its_camera_list_only():
    """The owner's example, "live cameras only": nothing of events, entry control, recordings or administration comes with the wall."""
    page = pr.catalogue().pages["#/live/wall"]
    assert {*page.needs, *page.also_needs, *page.uses} == {"video.live", "map.read", "wall.view"}


# ---------------------------------------------------------------- the lookup

def test_the_lookup_follows_the_api_normalisation_of_the_other_gates():
    for path, root in ((f"{API}/events", ""), (f"/arx{API}/events", "/arx"), (f"/arx{API}/events", "/arx/"), ("/api/hassio_ingress/tok" + API + "/events", "/api/hassio_ingress/tok"),
                       (f"{API}/events", "/arx"), ("/healthz", ""), ("/", ""), ("", ""), (f"{API}//events", ""), (f"{API}/a/../events", ""), (f"{API}/./events", ""), (API, ""),
                       (f"{API}/events\\x", ""), (f"{API}/ev\x00ents", ""), (f"/other{API}/events", "/arx")):
        assert pr.api_route_of(path, root) == presence.api_route_of(path, root), (path, root)


def test_the_mount_prefix_is_stripped():
    want = pr.rule_for(f"{API}/events")
    assert want is not None and not want.common
    assert pr.rule_for(f"/arx{API}/events", "/arx") == want
    assert pr.rule_for(f"/api/hassio_ingress/token{API}/events", "/api/hassio_ingress/token") == want
    assert pr.rule_for(f"/arx{API}/events") is None  # an unknown prefix is not an API route of ours


def test_an_address_written_differently_never_opens_another_rule():
    events, me = pr.rule_for(f"{API}/events"), pr.rule_for(f"{API}/me")
    assert me is not None and me.common and events is not None and not events.common
    assert pr.rule_for(f"{API}/events/") == events  # a slash at the end is the same route
    for bad in (f"{API}/me/../events", f"{API}/me/./x", f"{API}//me", f"{API}/me//x", f"{API}/me\\..\\events", f"{API}/me/%2e%2e/../events", f"{API}/ME", f"{API}/Events", "/API/v1/me",
                f"{API}/me%2F..%2Fevents", f"{API}/me%2Fws", f"{API}/meters", f"{API}/me-x", f"{API}/no-such-area", f"{API}/", f"{API}/%6de"):
        r = pr.rule_for(bad)
        assert r is None, f"{bad!r} -> {r}"
    # an encoded slash inside an id stays inside the id's own rule
    assert pr.rule_for(f"{API}/events/a%2F..%2F..%2Fme") == pr.rule_for(f"{API}/events/abc")


def test_a_method_is_compared_as_the_server_does():
    assert pr.rule_for(f"{API}/events", method="get") == pr.rule_for(f"{API}/events", method="GET") == pr.rule_for(f"{API}/events", method="HEAD")
    assert pr.rule_for(f"{API}/events", method="") == pr.rule_for(f"{API}/events")


def test_a_parameter_never_escapes_the_rule_of_its_route(routes):
    """The router takes the first route that matches; the table must give the same rule whatever the caller writes in place of an id: a value that equals
    the name of a more open neighbour (`/cases/settings` for `/cases/{id}`) is judged as that neighbour only when the router sends it there too."""
    fixed = {(m, p) for m, p in routes if "{" not in p}
    wrong = []
    for r in pr.entries():
        if "{" in r.path or not r.rule.common:
            continue
        for m, p in routes:
            if "{" not in p or p.count("/") != r.path.count("/"):
                continue
            if not all(a.startswith("{") or a == b for a, b in zip(p.split("/"), r.path.split("/"))):
                continue
            base = look(m, p)
            if base is not None and not base.common and pr.entry_for(API + r.path, method=m) == r and (m, r.path) not in fixed:
                wrong.append(f"{m} {p} asked as {r.path} is answered as common")
    assert wrong == []


def test_the_lookup_is_fast():
    """It runs on every request of a limited person: far below a database read."""
    paths = [f"{API}/me", f"{API}/cameras/0f3a5b/ptz", f"{API}/tickets/0f3a5b/visits/11/confirm", f"{API}/access-control/stations/s1/doors/2/open", f"{API}/no/such/route/at/all"]
    best = 1.0
    for _ in range(7):
        t0 = time.perf_counter()
        for _ in range(400):
            for p in paths:
                pr.rule_for(p, "", "POST")
        best = min(best, (time.perf_counter() - t0) / (400 * len(paths)))
    assert best < 60e-6, f"{best * 1e6:.1f} us"  # target 20 us on the runner; three times that is the limit of a loaded machine


def test_the_module_is_pure():
    """No database, no router: the lookup is importable by itself (the gates run before anything else is known)."""
    code = "import sys; import smplwise.services.page_routes as p; p.catalogue(); p.rule_for('/api/v1/me'); print(sorted(m for m in sys.modules if m in ('sqlite3', 'fastapi', 'smplwise.db')))"
    out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, cwd=str(PKG.parent), timeout=120)
    assert out.returncode == 0 and out.stdout.strip().endswith("[]"), out.stdout + out.stderr[-800:]
