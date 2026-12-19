"""VENDOR-PORTAL-ORIGIN-CHECK-2730 (follow-up 2 of PUBLIC-ORIGIN-SPLIT-2730; security review F1 of 2.71, finding L3 - the vendor
portal's part): the vendor portal's routes that read or set its session cookie AND change state refuse a browser request of another
origin, with the rule and the answer of the residents' gate (public_http.cross_origin; 403 `cross_site`).

- Checked: every method but GET on a route of the portal cookie (public_http.PORTAL_SESSION_ROUTES | PORTAL_COOKIE_SETTERS): today
  `verify`, `open`, `logout`, `rfqs/open`, `techs` (POST) and `techs/cancel`. PUT / PATCH / DELETE have no portal route: the uniform
  404 whatever the origin (no route enumeration), and the rule covers them the day one is added.
- Not checked: GET (read-only; a page of another origin cannot read the answer - no CORS); `start` (no cookie; any client can send it
  directly); every route of a link token (a header, never an ambient credential).
- Same origin passes; a request with neither `Sec-Fetch-Site` nor `Origin` passes (a non-browser client has no ambient cookie a page
  could use) - as on the gate.
- The refusal comes right after the route is matched: before the limits (a page of another origin cannot spend the portal's windows
  of the vendor's own network, nor burn his code with wrong guesses), the body and any database read. It pays the static window a
  scan pays (full -> 429), closes the connection when a body was not read and sets no cookie.
- The portal off: the same request gets the uniform 404 it got before (nothing changes for an installation without the portal), and
  it is refused even while the edge's copy of the switch lags behind the setting (fail closed).

Every hostname here is invented (`example.test`); every number is in the invented 050-000-xxxx block."""
from __future__ import annotations

import itertools
import re

import pytest

from test_tickets_s5b_channel import env  # noqa: F401 - the slice 5b environment (fake ha-whatsapp, mapped account, WhatsApp on)
from test_tickets_vendor_portal import (assigned, code_of, jar, other, portal_on, session_of, signed_in, start, uniform_404)
from test_tickets_vendor_portal_more import NEW_TECH, on, techs, vendor_signed_in
from tickets_s4_world import PHONE_A

HOST = "pub.example.test"  # the public pages' own hostname
OPERATOR = "arx.example.test"  # the operator's interface on a sibling hostname of the same site
CROSS = [{"sec-fetch-site": "cross-site"}, {"sec-fetch-site": "same-site"}, {"sec-fetch-site": "none"},
         {"origin": "https://evil.example.test"}, {"origin": f"https://{OPERATOR}"}, {"origin": "null"},
         {"origin": f"https://{HOST}/x"}, {"origin": f"https://{HOST}:8123"}, {"origin": f"https://{HOST}.evil.example.test"},
         {"origin": "https://[bad"}]
SAME = [{"sec-fetch-site": "same-origin"}, {"origin": f"https://{HOST}"}, {"origin": f"https://{HOST.upper()}:443"},
        {"sec-fetch-site": "same-origin", "origin": f"https://{HOST}"}, {}]
CHECKED = {("POST", "/t/api/portal/verify"), ("POST", "/t/api/portal/open"), ("POST", "/t/api/portal/logout"),
           ("POST", "/t/api/portal/rfqs/open"), ("POST", "/t/api/portal/techs"), ("POST", "/t/api/portal/techs/cancel")}
_NETS = itertools.count(1)


def client(env, host: str = HOST):
    """A public client of its own network (the portal's windows are per /24) that asks for `host` (behind the tunnel: the hostname the
    browser asked for). The cookie is always sent by hand (`jar`), never kept."""
    from fastapi.testclient import TestClient

    from smplwise.services.tickets.public_runtime import RUNTIME

    app = RUNTIME.build_app(env.s4.db)
    return TestClient(app, client=(f"198.18.{next(_NETS)}.1", 50000), base_url=f"https://{host}"), app


def post(c, path: str, body: dict, cookie: str | None = None, headers: dict | None = None):
    r = c.post(path, json=body, headers={**(jar(cookie) if cookie else {}), **(headers or {})})
    c.cookies.clear()
    return r


def cross_site(r) -> None:
    assert r.status_code == 403 and r.content == b'{"code":"cross_site"}', (r.status_code, r.text)
    assert "set-cookie" not in r.headers, "a refusal sets no cookie"
    assert r.headers.get("connection") == "close", "the body was not read: the connection closes"


def live(c, cookie: str) -> bool:
    return c.get("/t/api/portal/items", headers=jar(cookie)).status_code == 200


def bodies(company: str = "a" * 24) -> dict[str, dict]:
    return {"/t/api/portal/verify": {"phone": PHONE_A, "code": "123456"}, "/t/api/portal/open": {"item": "a" * 24},
            "/t/api/portal/logout": {}, "/t/api/portal/rfqs/open": {"item": "a" * 24},
            "/t/api/portal/techs": {"company": company, "action": "add", "name": "יוסי כהן", "phone": NEW_TECH},
            "/t/api/portal/techs/cancel": {"item": "a" * 24}}


# ================================================================ which routes


def test_the_checked_routes_are_the_cookie_routes_that_change_state():
    from smplwise.services.tickets.public_http import ROUTES, portal_origin_checked

    assert {(r.method, r.template) for r in ROUTES if portal_origin_checked(r)} == CHECKED
    assert set(bodies()) == {t for _m, t in CHECKED}


# ================================================================ refused


def test_every_state_changing_cookie_route_refuses_another_origin(env):
    on(env, rfqs=True, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    comp = techs(c, cookie)["companies"][0]["id"]
    for path, body in bodies(comp).items():
        for headers in CROSS:
            cross_site(post(c, path, body, cookie, headers))
    assert live(c, cookie), "logout of another origin did not end the session"
    assert techs(c, cookie)["companies"][0]["requests"] == [], "no technician request was stored"


def test_the_prefix_path_is_checked_like_the_t_path(env):
    portal_on(env)
    assigned(env)
    c, app = client(env)
    cookie = signed_in(env, c)
    for prefix in {app.edge.prefix, "t"}:
        cross_site(post(c, f"/{prefix}/api/portal/logout", {}, cookie, {"sec-fetch-site": "cross-site"}))
    assert live(c, cookie)


def test_a_refused_verify_spends_no_guess_and_no_window(env):
    """A page of another origin in the vendor's own browser is on his network: before this row its wrong guesses ended his code
    (5 guesses) and filled the network's verify window (30 in 10 minutes)."""
    portal_on(env)
    assigned(env)
    c, _ = client(env)
    assert start(c).status_code == 202
    code = code_of(env)
    for _ in range(31):
        cross_site(post(c, "/t/api/portal/verify", {"phone": PHONE_A, "code": other(code)}, headers={"sec-fetch-site": "cross-site"}))
    cross_site(post(c, "/t/api/portal/verify", {"phone": PHONE_A, "code": code}, headers={"origin": "https://evil.example.test"}))
    ok = post(c, "/t/api/portal/verify", {"phone": PHONE_A, "code": code}, headers={"sec-fetch-site": "same-origin"})
    assert ok.status_code == 200 and session_of(ok), ok.text


def test_a_refused_technician_cancel_leaves_the_request_pending(env):
    on(env, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    comp = techs(c, cookie)["companies"][0]["id"]
    made = post(c, "/t/api/portal/techs", bodies(comp)["/t/api/portal/techs"], cookie, {"sec-fetch-site": "same-origin"})
    assert made.status_code == 201, made.text
    rid = made.json()["request"]["id"]
    cross_site(post(c, "/t/api/portal/techs/cancel", {"item": rid}, cookie, {"sec-fetch-site": "same-site"}))
    assert techs(c, cookie)["companies"][0]["requests"][0]["state"] == "pending"
    assert post(c, "/t/api/portal/techs/cancel", {"item": rid}, cookie, {"sec-fetch-site": "same-origin"}).json() == {"ok": True}


def test_the_refusal_pays_the_static_window(env):
    portal_on(env)
    assigned(env)
    c, _ = client(env)
    cookie = signed_in(env, c)
    answers = [post(c, "/t/api/portal/logout", {}, cookie, {"sec-fetch-site": "cross-site"}) for _ in range(125)]
    assert {r.status_code for r in answers[:100]} == {403}
    limited = answers[-1]
    assert limited.status_code == 429 and limited.json()["code"] == "rate_limited" and limited.headers.get("retry-after"), limited.text
    assert live(c, cookie)


# ================================================================ passed


def test_same_origin_and_a_client_without_fetch_metadata_pass(env):
    on(env, rfqs=True, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    for headers in SAME:
        # an item that is not the session's: the app's own uniform 404 - the request reached the route
        uniform_404(post(c, "/t/api/portal/open", {"item": "0" * 24}, cookie, headers))
        uniform_404(post(c, "/t/api/portal/rfqs/open", {"item": "0" * 24}, cookie, headers))
        uniform_404(post(c, "/t/api/portal/techs/cancel", {"item": "0" * 24}, cookie, headers))
    r = post(c, "/t/api/portal/logout", {}, cookie, {"origin": f"https://{HOST}"})
    assert r.status_code == 200 and "Max-Age=0" in r.headers["set-cookie"], r.text
    assert not live(c, cookie)


def test_get_stays_open_and_start_is_unchanged(env):
    on(env, rfqs=True, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    cross = {"sec-fetch-site": "cross-site", "origin": "https://evil.example.test"}
    for path in ("/t/api/portal/config", "/t/api/portal/items", "/t/api/portal/rfqs", "/t/api/portal/techs"):
        r = c.get(path, headers={**jar(cookie), **cross})
        assert r.status_code == 200, (path, r.text)
    r = post(c, "/t/api/portal/start", {"phone": "050-000-0099"}, headers=cross)
    assert r.status_code == 202 and r.json() == {"code": "sent_if_registered"}, "start carries no cookie: unchanged"


@pytest.mark.parametrize("method", ["PUT", "PATCH", "DELETE"])
def test_put_patch_delete_have_no_portal_route_whatever_the_origin(env, method):
    portal_on(env)
    assigned(env)
    c, _ = client(env)
    cookie = signed_in(env, c)
    for path in bodies():
        for headers in (CROSS[0], CROSS[3], SAME[0], SAME[4]):
            uniform_404(c.request(method, path, json={}, headers={**jar(cookie), **headers}))
    assert live(c, cookie)


def test_every_method_but_get_is_checked_on_a_cookie_route(tmp_path):
    """The rule is by method: a PUT / PATCH / DELETE added to a cookie route one day is checked without another line of code."""
    from fastapi import APIRouter
    from fastapi.responses import JSONResponse

    from smplwise.services.tickets.public_http import ROUTES, RouteRule
    from tickets_public_fakes import build_world

    path = "/t/api/portal/logout"
    router = APIRouter()
    for m in ("PUT", "PATCH", "DELETE"):
        router.add_api_route(path, lambda: JSONResponse({"ok": True}), methods=[m])
    extra = tuple(RouteRule(m, re.escape(path), path, "portal_read") for m in ("PUT", "PATCH", "DELETE"))
    w = build_world(tmp_path, routers=(router,), rules=ROUTES + extra)
    w.app.edge.set_portal(True)
    c = w.client(base_url=f"https://{HOST}")
    for m in ("PUT", "PATCH", "DELETE"):
        bad = c.request(m, path, headers={"sec-fetch-site": "cross-site"})
        assert bad.status_code == 403 and bad.content == b'{"code":"cross_site"}', (m, bad.text)
        assert c.request(m, path, headers={"origin": "https://evil.example.test"}).status_code == 403
        assert c.request(m, path, headers={"sec-fetch-site": "same-origin"}).status_code == 200
        assert c.request(m, path).status_code == 200


# ================================================================ a hostname of its own (PUBLIC-ORIGIN-SPLIT-2730)


def test_on_a_dedicated_hostname_the_operator_hostname_is_another_origin(env):
    """The rule compares with the request's own hostname, as on the gate: with the public pages on a hostname of their own, a page of
    the operator's interface (a sibling hostname, `same-site`) is refused; the hostnames themselves are the deployment's (the health
    line of PUBLIC-ORIGIN-SPLIT-2730 says when they are shared)."""
    portal_on(env)
    assigned(env)
    c, _ = client(env, HOST)
    cookie = signed_in(env, c)
    for headers in ({"sec-fetch-site": "same-site"}, {"origin": f"https://{OPERATOR}"}, {"origin": f"https://{OPERATOR}:8123"}):
        cross_site(post(c, "/t/api/portal/logout", {}, cookie, headers))
    assert live(c, cookie)
    shared, _ = client(env, OPERATOR)  # one hostname for both: the same origin by definition - what the health line warns about
    assert post(shared, "/t/api/portal/open", {"item": "0" * 24}, cookie, {"origin": f"https://{OPERATOR}"}).status_code == 404
    cross_site(post(shared, "/t/api/portal/open", {"item": "0" * 24}, cookie, {"origin": f"https://{HOST}"}))


# ================================================================ the portal off


def test_with_the_portal_off_the_answer_is_the_uniform_404_as_before(env):
    c, _ = client(env)
    for path, body in bodies().items():
        for headers in (CROSS[0], CROSS[3], SAME[0], SAME[4]):
            r = post(c, path, body, headers=headers)
            uniform_404(r)
            assert "set-cookie" not in r.headers


def test_refused_while_the_edges_switch_lags_behind_the_setting(env):
    """Fail closed: the portal is on in the settings but the running edge has not heard yet (until the janitor's next tick). Another
    origin is still refused - with the answer of the portal off - and never reaches the route."""
    portal_on(env)
    assigned(env)
    c, app = client(env)
    cookie = signed_in(env, c)
    app.edge.set_portal(False)
    uniform_404(post(c, "/t/api/portal/logout", {}, cookie, {"sec-fetch-site": "cross-site"}))
    assert live(c, cookie), "the route never ran: the session is alive"
    r = post(c, "/t/api/portal/logout", {}, cookie, {"sec-fetch-site": "same-origin"})
    assert r.status_code == 200, "the same origin reaches the route (the app reads the setting itself)"
