"""PAGE-ACCESS-2770: the one table of the product's pages, permissions and API routes.

* `smplwise/page_catalogue.json` - every page, the permissions it asks for and the permissions of the actions it offers;
* `smplwise/page_routes.json` - every API route of the running application answers to a rule: the pages it serves, or `common`;
* `smplwise/services/page_routes.py` - the pure lookup that runs on every request.

The route list is the application's own (`create_app`), never a search in the sources. A failure names the file and the line to add.
docs/changes/PAGE-ACCESS-2770-ROUTES.md explains how to choose the pages of a new route."""
from __future__ import annotations

import json
import re
import subprocess
import sys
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


def app_routes(app) -> list[tuple[str, str]]:
    """Every (method, template below /api/v1) of the application, WebSocket routes included (their method is GET, as the gates see it)."""
    def walk(routes, base=""):
        for r in routes:
            inner = getattr(r, "original_router", None)  # FastAPI 0.141 includes a router lazily: its prefix is on the include context
            if inner is not None:
                yield from walk(inner.routes, base + (getattr(getattr(r, "include_context", None), "prefix", "") or ""))
            elif isinstance(r, APIRoute):
                yield from ((m, base + r.path) for m in set(r.methods or ()) - {"HEAD"})
            elif isinstance(r, APIWebSocketRoute):
                yield "GET", base + r.path

    return sorted({(m, p[len(API):]) for m, p in walk(app.routes) if p.startswith(API + "/")})


def concrete(template: str, value: str = "x0") -> str:
    return "/".join(value if s.startswith("{") else s for s in template.split("/"))


def look(method: str, template: str):
    return pr.rule_for(API + concrete(template), method=method)


@pytest.fixture(scope="module")
def routes(tmp_path_factory) -> list[tuple[str, str]]:
    from conftest import Settings

    tmp = tmp_path_factory.mktemp("page_routes")
    s = Settings(data_dir=tmp / "data", www_dir=None, in_addon=False, trusted_proxies=("172.30.32.2",), dev_user="joni", bootstrap_admin_username="joni",
                 nvr_host="nvr-placeholder.test", nvr_http_port=80, nvr_user=None, nvr_password=None, go2rtc_url=None, log_level="warning",
                 max_upload_bytes=5 * 1024 * 1024, max_pdf_pages=5, max_render_px=800, preview_px=300)
    return app_routes(create_app(s))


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
    for method, path in (("GET", "/me"), ("GET", "/me/ws"), ("PUT", "/me/preferences"), ("GET", "/health"), ("GET", "/brand/public"), ("GET", "/auth/sessions"),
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

# asked by shell/nav.ts (TAB_PERMISSIONS) and held by no role of roles.json
NAV_ONLY = {"analytics.read"}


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
    assert sorted((set(owners) | set(unowned)) - all_permissions() - NAV_ONLY) == [], "names that roles.json does not have"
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
    for permission in ("rbac.assign", "rbac.roles.manage", "system.configure", "identity.local.manage", "users.ha_manage", "backup.manage"):
        settings_only = [h for h in cat.owners[permission] if not h.startswith(("#/system/", "#/screens"))]
        assert settings_only == [] or permission == "system.configure", f"{permission}: {settings_only}"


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
        if "{" in r.path or not r.common:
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
