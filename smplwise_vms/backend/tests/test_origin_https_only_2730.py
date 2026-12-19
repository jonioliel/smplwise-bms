"""ORIGIN-HTTPS-ONLY-2730 (open question 3 of VENDOR-PORTAL-ORIGIN-CHECK-2730): the one Origin rule of the public listener's cookie
routes (public_http.cross_origin, used through public_http.foreign_origin by the residents' gate and by the vendor portal) counts an
`Origin` as the request's own only when its scheme is `https` and its hostname and port are the request's own (no port: 443).

Before this row the rule compared the hostname and the port only, each side with the default port of the Origin's own scheme, so an
`Origin` of the insecure scheme with the public hostname (`http://<the public hostname>`) counted as the page's own origin. The public
pages are served over HTTPS only; such an Origin is another origin, and it gets the answer every other origin gets: 403 `cross_site`,
before the limits, the body and any database read.

Unchanged, and tested here as such: a request with no `Origin` and no `Sec-Fetch-Site` (a client without fetch metadata - the
residents' app); `Sec-Fetch-Site`, which wins over the `Origin` when present; an `https` Origin of the request's own hostname and port;
and the add-on's own origin rule for its local and remote interface (remote_channel.csrf_ok), which accepts the request's own scheme.

Every hostname here is invented (`example.test`); every number is in the invented 050-000-xxxx block."""
from __future__ import annotations

from pathlib import Path

import pytest

from tenants_gate_world import COOKIE, PHONE_A, PREFIX, build_gate
from test_tickets_s5b_channel import env  # noqa: F401 - the slice 5b environment (fake ha-whatsapp, mapped account, WhatsApp on)
from test_tickets_vendor_portal import assigned, code_of, other, portal_on, session_of, start, uniform_404
from test_tickets_vendor_portal_more import on, techs, vendor_signed_in
from test_vendor_portal_origin_2730 import HOST, bodies, client, cross_site, live, post
from tickets_s4_world import PHONE_A as PORTAL_PHONE

GATE_HOST = "arx.example.test"  # the gate world's public test client asks for this hostname (tenants_gate_world.BASE)
PACKAGE = Path(__file__).resolve().parents[1] / "smplwise"


def insecure(host: str) -> list[str]:
    """Origins with the public hostname that are not its secure origin: the insecure scheme (with and without its default port, in
    capitals, with a trailing dot, with the secure port) and the other schemes a browser may serialise."""
    return [f"http://{host}", f"http://{host}:80", f"HTTP://{host.upper()}", f"http://{host}.", f"http://{host}:443",
            f"ws://{host}", f"wss://{host}", f"ftp://{host}"]


def secure(host: str) -> list[str]:
    return [f"https://{host}", f"https://{host.upper()}:443", f"https://{host}."]


# ================================================================ the rule


@pytest.mark.parametrize("origin", insecure("pub.example.test"))
def test_the_rule_refuses_another_scheme_with_the_public_hostname(origin):
    from smplwise.services.tickets.public_http import cross_origin, foreign_origin

    assert cross_origin(None, origin, "pub.example.test") == "origin_mismatch", origin
    assert foreign_origin([], [origin.encode()], [b"pub.example.test"]) is True, origin


@pytest.mark.parametrize("origin,host", [("http://pub.example.test", "pub.example.test:80"),
                                         ("http://pub.example.test:80", "pub.example.test:80"),
                                         ("http://pub.example.test:8443", "pub.example.test:8443")])
def test_the_rule_refuses_the_insecure_scheme_also_on_the_hosts_own_port(origin, host):
    """A Host with a port (not behind the tunnel): the insecure scheme on that very port is still not the secure origin."""
    from smplwise.services.tickets.public_http import cross_origin

    assert cross_origin(None, origin, host) == "origin_mismatch"


@pytest.mark.parametrize("origin", secure("pub.example.test"))
def test_the_rule_keeps_the_secure_origin(origin):
    from smplwise.services.tickets.public_http import cross_origin, foreign_origin

    assert cross_origin(None, origin, "pub.example.test") is None, origin
    assert foreign_origin([], [origin.encode()], [b"pub.example.test"]) is False, origin


def test_the_rule_is_otherwise_unchanged():
    from smplwise.services.tickets.public_http import cross_origin, foreign_origin

    assert cross_origin(None, "https://pub.example.test:8443", "pub.example.test:8443") is None, "the host's own port, https"
    assert cross_origin(None, "https://pub.example.test", "pub.example.test:443") is None
    assert cross_origin(None, "https://pub.example.test:8443", "pub.example.test") == "origin_mismatch", "another port"
    assert cross_origin(None, "https://pub.example.test", "pub.example.test:80") == "origin_mismatch", "another port"
    assert cross_origin(None, "https://arx.example.test", "pub.example.test") == "origin_mismatch", "another hostname"
    assert cross_origin(None, None, "pub.example.test") is None, "no Origin and no Sec-Fetch-Site: a client without fetch metadata"
    assert foreign_origin([], [], [b"pub.example.test"]) is False
    # Sec-Fetch-Site wins when present (the browser's own verdict; an `Origin: null` of a same-origin request is not refused)
    assert cross_origin("same-origin", "http://pub.example.test", "pub.example.test") is None
    assert cross_origin("same-origin", "null", "pub.example.test") is None
    assert cross_origin("same-site", "https://pub.example.test", "pub.example.test") == "cross_site"
    assert foreign_origin([b"same-origin", b"same-origin"], [], [b"pub.example.test"]) is True, "a repeated header"


def test_one_rule_for_the_gate_and_the_portal():
    """No other Origin or Referer check on the public listener's paths: the gate and the portal's edge read the `Origin` header in one
    place each and decide through public_http.foreign_origin."""
    from smplwise.services.tenants import gate_app
    from smplwise.services.tickets import public_http

    assert gate_app.foreign_origin is public_http.foreign_origin
    readers = set()
    for folder in ("services/tickets", "services/tenants"):
        for f in sorted((PACKAGE / folder).glob("*.py")):
            text = f.read_text(encoding="utf-8").lower()
            assert "b\"referer\"" not in text and "'referer'" not in text and "\"referer\"" not in text, f.name
            if "b\"origin\"" in text:
                readers.add(f.name)
    assert readers == {"public_http.py", "gate_app.py"}, readers


def test_the_add_ons_own_origin_rule_is_unchanged():
    """The add-on's local and remote interface keep their own rule (remote_channel.csrf_ok): the request's own scheme, so a local page
    over http on its own host and port passes, as before."""
    from smplwise.remote_channel import csrf_ok, csrf_reason

    local = [(b"origin", b"http://addon.example.test:8099"), (b"host", b"addon.example.test:8099")]
    assert csrf_ok({"scheme": "http"}, local) is True
    assert csrf_reason({"scheme": "http"}, local) is None
    tunnel = [(b"origin", b"https://arx.example.test"), (b"host", b"arx.example.test"), (b"x-forwarded-proto", b"https")]
    assert csrf_ok({"scheme": "http"}, tunnel) is True


# ================================================================ the residents' gate


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch, tickets_option=True)


def gate_refused(r) -> None:
    assert r.status_code == 403 and r.json() == {"code": "cross_site"}, (r.status_code, r.text)
    assert "set-cookie" not in r.headers, "a refusal sets no cookie"


def test_gate_session_exchange_refuses_another_scheme(g):
    p = g.pair(PHONE_A)
    cl = p["client"]
    before = cl.cookies.get(COOKIE)
    for origin in insecure(GATE_HOST):
        gate_refused(cl.post(f"/{PREFIX}/api/session", json={}, headers={"origin": origin}))
        assert cl.cookies.get(COOKIE) == before, ("the credential was not rotated", origin)
    for origin in secure(GATE_HOST):
        assert cl.post(f"/{PREFIX}/api/session", json={}, headers={"origin": origin}).status_code == 200, origin
    assert cl.post(f"/{PREFIX}/api/session", json={}).status_code == 200, "a client without fetch metadata: unchanged"


def test_gate_pair_verify_refuses_another_scheme_without_spending_the_try(g):
    cl = g.public()
    g.clock.advance(61)
    r = g.start(PHONE_A, cl)
    assert r.status_code == 200, r.text
    body = {"attempt": r.json()["attempt"], "code": g.code_for(PHONE_A), "device": {"kind": "browser"}}
    gate_refused(cl.post(f"/{PREFIX}/api/pair/verify", json=body, headers={"origin": f"http://{GATE_HOST}"}))
    assert cl.cookies.get(COOKIE) is None, "no browser was signed in"
    good = cl.post(f"/{PREFIX}/api/pair/verify", json=body, headers={"origin": f"https://{GATE_HOST}"})
    assert good.status_code == 200, good.text


def test_gate_signout_refuses_another_scheme(g):
    p = g.pair(PHONE_A)
    g.session(p)
    r = p["client"].post(f"/{PREFIX}/api/signout", json={}, headers={"x-gate-session": p["session"], "origin": f"http://{GATE_HOST}"})
    gate_refused(r)
    assert g.device_row(p["device_id"])["state"] == "active", "the device was not ended"


def test_gate_checks_every_route_of_its_cookie(g, monkeypatch):
    """Security review of 2.73, L-5 (one rule): the gate checks the routes that READ its cookie as well as those that set it
    (COOKIE_IN | COOKIE_OUT), as the portal's edge derives its list from both of its sets. Today COOKIE_IN is inside COOKIE_OUT; a route
    added one day to COOKIE_IN alone (one that only reads the cookie) must be checked without another line."""
    from smplwise.services.tenants import gate_app

    p = g.pair(PHONE_A)
    g.session(p)
    cross = {"x-gate-session": p["session"], "sec-fetch-site": "cross-site"}
    assert p["client"].get(f"/{PREFIX}/api/me", headers=cross).status_code == 200, "a route of the session header: not checked"
    monkeypatch.setattr(gate_app, "COOKIE_IN", gate_app.COOKIE_IN | {"/r/api/me"})
    gate_refused(p["client"].get(f"/{PREFIX}/api/me", headers=cross))
    gate_refused(p["client"].get(f"/{PREFIX}/api/me", headers={"x-gate-session": p["session"], "origin": f"http://{GATE_HOST}"}))


# ================================================================ the vendor portal


def test_portal_cookie_routes_refuse_another_scheme(env):  # noqa: F811 - the fixture imported above
    on(env, rfqs=True, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    comp = techs(c, cookie)["companies"][0]["id"]
    for path, body in bodies(comp).items():
        for origin in insecure(HOST):
            cross_site(post(c, path, body, cookie, {"origin": origin}))
    assert live(c, cookie), "a logout of another scheme did not end the session"
    assert techs(c, cookie)["companies"][0]["requests"] == [], "no technician request was stored"


def test_portal_verify_of_another_scheme_spends_no_guess(env):  # noqa: F811
    """Five wrong guesses end the vendor's code: a page of the insecure scheme must not spend them."""
    portal_on(env)
    assigned(env)
    c, _ = client(env)
    assert start(c).status_code == 202
    code = code_of(env)
    for _ in range(6):
        cross_site(post(c, "/t/api/portal/verify", {"phone": PORTAL_PHONE, "code": other(code)}, headers={"origin": f"http://{HOST}"}))
    cross_site(post(c, "/t/api/portal/verify", {"phone": PORTAL_PHONE, "code": code}, headers={"origin": f"http://{HOST}"}))
    ok = post(c, "/t/api/portal/verify", {"phone": PORTAL_PHONE, "code": code}, headers={"origin": f"https://{HOST}"})
    assert ok.status_code == 200 and session_of(ok), ok.text


def test_portal_secure_origin_and_no_metadata_pass(env):  # noqa: F811
    on(env, rfqs=True, techs=True)
    assigned(env, env.s4.vendor["id"])
    c, _ = client(env)
    cookie = vendor_signed_in(env, c)
    for headers in [{"origin": o} for o in secure(HOST)] + [{}]:
        # an item that is not the session's: the app's own uniform 404 - the request reached the route
        uniform_404(post(c, "/t/api/portal/open", {"item": "0" * 24}, cookie, headers))
    r = post(c, "/t/api/portal/logout", {}, cookie, {"origin": f"https://{HOST}"})
    assert r.status_code == 200 and "Max-Age=0" in r.headers["set-cookie"], r.text
    assert not live(c, cookie)


def test_portal_off_answers_the_uniform_404_to_another_scheme(env):  # noqa: F811
    """The portal off (the environment's default): the uniform 404 as before, whatever the scheme."""
    c, _ = client(env)
    for path, body in bodies().items():
        uniform_404(post(c, path, body, None, {"origin": f"http://{HOST}"}))
