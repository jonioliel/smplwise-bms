"""PUBLIC-ORIGIN-SPLIT-2730 (security review F1 of 2.71, finding H1 with L3): the public pages and the operator's interface on one
hostname share one browser origin, so the separate listener (a port) isolates nothing a browser sees.

1. The public hostname is the existing setting: the host of the public pages' address (`public.base_url`, the same address the
   residents' links and the tickets links are built from). No new setting.
2. The health report says, as an orange warning (never the banner), while the residents' gate is open: no public address is set; the
   public address is the hostname the operator's remote interface answered on; or the public pages answered on that hostname. It
   never names a hostname. With the gate off nothing changes: no line at all.
3. Defence in depth (L3): the gate's cookie routes refuse a browser request whose fetch metadata says it came from another origin.

Every hostname here is invented (`example.test`)."""
from __future__ import annotations

import asyncio
import dataclasses
import json
from pathlib import Path

import pytest

from tenants_gate_world import COOKIE, PHONE_A, PREFIX, build_gate, set_switch

PUBLIC_BASE = "https://pub.example.test/support"
OPERATOR_HOST = "arx.example.test"  # the world's public test client uses this host (tenants_gate_world.BASE)
ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch, tickets_option=True)


def set_base_url(g, value: str) -> None:
    from smplwise.services.tickets import settings_doc as tickets_settings

    with g.db.connection() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (tickets_settings.SETTING_KEY,)).fetchone()
        doc = json.loads(row[0]) if row else {}
        doc.setdefault("public", {})["base_url"] = value
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (tickets_settings.SETTING_KEY, json.dumps(doc)))


def remote_request(settings, host: str, path: str = "/arx/api/v1/me") -> None:
    """One request through the remote channel's middleware (remote access on), with this Host."""
    from smplwise.remote_channel import RemoteChannel

    async def inner(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    async def send(_m):
        return None

    mw = RemoteChannel(inner, dataclasses.replace(settings, remote_access=True))
    scope = {"type": "http", "method": "GET", "path": path, "root_path": "", "query_string": b"", "headers": [(b"host", host.encode())]}
    asyncio.run(mw(scope, None, send))


def check(g):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.public_origin_check(conn)


# ================================================================ what is observed

def test_hostname_normalises_and_refuses_junk():
    from smplwise.services import public_origin

    assert public_origin.hostname("Arx.Example.TEST:443") == "arx.example.test"
    assert public_origin.hostname(b"arx.example.test.") == "arx.example.test"
    assert public_origin.hostname("[2001:db8::1]:8099") == "2001:db8::1"
    for junk in (None, "", " ", "a b", "x" * 300, "ex ample.test", "arx.example.test/path", "user@arx.example.test", "\x00"):
        assert public_origin.hostname(junk) is None, junk


def test_the_remote_channel_notes_the_operator_hostname(settings):
    from smplwise.services import public_origin

    assert public_origin.OPERATOR.hosts() == set()
    remote_request(settings, "ARX.example.test:443")
    assert public_origin.OPERATOR.hosts() == {OPERATOR_HOST}


def test_a_refused_remote_request_notes_nothing(settings):
    """Remote access off: the channel answers 404 - nothing is served there, so the hostname is not the operator's interface."""
    from smplwise.remote_channel import RemoteChannel
    from smplwise.services import public_origin

    async def inner(scope, receive, send):
        raise AssertionError("never reached")

    sent: list = []

    async def send(m):
        sent.append(m)

    mw = RemoteChannel(inner, dataclasses.replace(settings, remote_access=False))
    scope = {"type": "http", "method": "GET", "path": "/arx/", "root_path": "", "query_string": b"", "headers": [(b"host", b"arx.example.test")]}
    asyncio.run(mw(scope, None, send))
    assert sent[0]["status"] == 404
    assert public_origin.OPERATOR.hosts() == set()


def test_a_local_request_is_not_the_remote_interface(settings):
    from smplwise.services import public_origin

    remote_request(settings, "ingress.example.test", path="/api/v1/me")
    assert public_origin.OPERATOR.hosts() == set(), "Ingress / local requests are not the remote interface"


def test_the_public_listener_notes_its_hostname(g):
    from smplwise.services import public_origin

    g.public().get("/zz-nothing/x")
    assert OPERATOR_HOST in public_origin.PUBLIC.hosts()


def test_the_registry_is_bounded():
    from smplwise.services import public_origin

    for n in range(public_origin.MAX_HOSTS + 10):
        public_origin.PUBLIC.note(f"h{n}.example.test", now=1000.0 + n)
    hosts = public_origin.PUBLIC.hosts(now=1000.0 + public_origin.MAX_HOSTS + 10)
    assert len(hosts) == public_origin.MAX_HOSTS
    assert "h0.example.test" not in hosts and f"h{public_origin.MAX_HOSTS + 9}.example.test" in hosts, "the oldest goes first"


# ================================================================ the verdict

def test_verdicts():
    from smplwise.services import public_origin as po

    t0 = 2_000_000_000.0
    assert po.verdict("", now=t0) == "no_public_host"
    assert po.verdict("http://pub.example.test", now=t0) == "no_public_host", "only an https address is a public address"
    assert po.verdict(PUBLIC_BASE, now=t0) == "not_compared", "the remote interface was not used since the start"
    po.OPERATOR.note(OPERATOR_HOST, now=t0)
    assert po.verdict(PUBLIC_BASE, now=t0) == "separate"
    assert po.verdict("https://arx.example.test/support", now=t0) == "shared"
    assert po.verdict("https://ARX.example.test", now=t0) == "shared"
    po.PUBLIC.note(OPERATOR_HOST, now=t0)
    assert po.verdict(PUBLIC_BASE, now=t0) == "public_on_operator_host", "an old route still sends the public pages to that hostname"
    assert po.verdict(PUBLIC_BASE, now=t0 + po.PUBLIC_WINDOW_S + 1) == "separate", "the last 24 hours only"
    assert {"no_public_host", "shared", "public_on_operator_host"} == set(po.WARN)


# ================================================================ the health line

def test_no_line_while_the_gate_is_off(settings, monkeypatch):
    """Default: an installation whose gate is off sees no change - no line, whatever the hostnames."""
    from smplwise.services import public_origin

    g = build_gate(settings, monkeypatch, gate_on=False, tickets_option=True)
    public_origin.OPERATOR.note(OPERATOR_HOST)
    set_base_url(g, "https://arx.example.test/support")
    assert check(g) is None
    set_switch(g.db, "tenants.enabled", False)
    assert check(g) is None
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        report = health_report.build(g.settings, conn, probe=False)
    assert "public_origin" not in {c["id"] for c in report["checks"]}


def test_no_line_while_the_listener_is_not_open(settings, monkeypatch):
    g = build_gate(settings, monkeypatch, tickets_option=False)  # the gate is on, the add-on option is off: tenants_gate says why
    assert check(g) is None


def test_warns_without_a_public_address(g):
    c = check(g)
    assert c["id"] == "public_origin" and c["status"] == "warn" and c["meta"]["state"] == "no_public_host", c


def test_warns_on_a_shared_hostname(g):
    from smplwise.i18n import localize

    remote_request(g.settings, OPERATOR_HOST)
    set_base_url(g, "https://arx.example.test/support")
    c = check(g)
    assert (c["status"], c["meta"]["state"]) == ("warn", "shared"), c
    for lang in ("he", "en"):
        shown = json.dumps(localize(c, lang), ensure_ascii=False)
        assert "example.test" not in shown, "a hostname is never shown"
        assert c["detail"] and localize(c["detail"], lang)


def test_ok_on_a_dedicated_hostname(g):
    set_base_url(g, PUBLIC_BASE)
    # HEALTH-PUBLIC-LINES-2730: not compared yet is a neutral state, not green
    assert (check(g)["status"], check(g)["meta"]["state"]) == ("unknown", "not_compared")
    remote_request(g.settings, OPERATOR_HOST)
    assert (check(g)["status"], check(g)["meta"]["state"]) == ("ok", "separate")


def test_warns_while_the_public_pages_answer_on_the_operator_hostname(g):
    set_base_url(g, PUBLIC_BASE)
    remote_request(g.settings, OPERATOR_HOST)
    g.public().get("/zz-nothing/x")  # an old tunnel route: the public listener answered on the operator's hostname
    c = check(g)
    assert (c["status"], c["meta"]["state"]) == ("warn", "public_on_operator_host"), c


def test_the_line_is_an_orange_warning_never_the_banner(g):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        report = health_report.build(g.settings, conn, probe=False)
        summary = health_report.summary(g.settings, conn)
    line = next(c for c in report["checks"] if c["id"] == "public_origin")
    assert line["level"] == "warning"
    assert "public_origin" not in {i["id"] for i in summary["items"]}, "the top-bar summary (the banner's source) does not carry it"


# ================================================================ the gate takes the hostname of the public address

@pytest.mark.parametrize("address", ["https://pub.example.test", "https://pub.example.test/support"])
def test_the_residents_link_uses_the_hostname_of_the_public_address(g, address):
    """The gate serves under its own prefix at the hostname's root. An address saved with the tickets path (the 2.5.4 form
    `https://<host>/support`, still valid) used to give `<host>/support/<gate prefix>/d#...` - the tickets prefix, the uniform 404."""
    from smplwise.services.tenants import link_send

    set_base_url(g, address)
    with g.db.connection() as conn:
        assert link_send.base_url(conn) == "https://pub.example.test"
        url = link_send.page_url(conn, g.settings.data_dir, g.ids["building"])
    assert url.startswith(f"https://pub.example.test/{PREFIX}/d#"), url
    r = g.c.get(f"/api/v1/tenants/buildings/{g.ids['building']}/link")
    assert r.status_code == 200 and r.json()["url"].startswith(f"https://pub.example.test/{PREFIX}/d#"), r.text


# ================================================================ L3: Origin on the gate's cookie routes

def paired_browser(g):
    p = g.pair(PHONE_A)
    assert p["credential"], "the browser holds the gate's cookie"
    return p


CROSS = [({"sec-fetch-site": "cross-site"}, "cross_site"), ({"sec-fetch-site": "same-site"}, "cross_site"),
         ({"sec-fetch-site": "none"}, "cross_site"), ({"origin": "https://evil.example.test"}, "origin_mismatch"),
         ({"origin": "null"}, "origin_mismatch"), ({"origin": "https://arx.example.test/x"}, "origin_mismatch")]


@pytest.mark.parametrize("headers,why", CROSS)
def test_session_exchange_refuses_another_origin(g, headers, why):
    from smplwise.services.tickets.public_http import cross_origin

    p = paired_browser(g)
    cl = p["client"]
    before = cl.cookies.get(COOKIE)
    r = cl.post(f"/{PREFIX}/api/session", json={}, headers=headers)
    assert r.status_code == 403 and r.json()["code"] == "cross_site", r.text
    assert "set-cookie" not in r.headers
    assert cl.cookies.get(COOKIE) == before, "the credential was not rotated"
    assert cross_origin(headers.get("sec-fetch-site"), headers.get("origin"), "arx.example.test") == why
    ok = cl.post(f"/{PREFIX}/api/session", json={}, headers={"sec-fetch-site": "same-origin"})
    assert ok.status_code == 200, ok.text


def test_same_origin_and_no_metadata_pass(g):
    p = paired_browser(g)
    cl = p["client"]
    assert cl.post(f"/{PREFIX}/api/session", json={}, headers={"origin": "https://arx.example.test"}).status_code == 200
    assert cl.post(f"/{PREFIX}/api/session", json={}, headers={"origin": "https://ARX.example.test:443"}).status_code == 200
    r = cl.post(f"/{PREFIX}/api/session", json={}, headers={"origin": "https://arx.example.test:8123"})
    assert r.status_code == 403, "another port of the same hostname is another origin (a home system beside the pages)"
    assert cl.post(f"/{PREFIX}/api/session", json={}).status_code == 200, "a client without fetch metadata (the residents' app)"


def test_the_app_exchange_without_metadata_still_works(g):
    p = g.pair(PHONE_A, kind="android")
    assert g.exchange(p).status_code == 200


def test_pair_verify_refuses_another_origin_without_spending_the_try(g):
    cl = g.public()
    g.clock.advance(61)
    r = g.start(PHONE_A, cl)
    code = g.code_for(PHONE_A)
    attempt = r.json()["attempt"]
    body = {"attempt": attempt, "code": code, "device": {"kind": "browser"}}
    bad = cl.post(f"/{PREFIX}/api/pair/verify", json=body, headers={"sec-fetch-site": "cross-site"})
    assert bad.status_code == 403 and bad.json()["code"] == "cross_site" and "set-cookie" not in bad.headers
    good = cl.post(f"/{PREFIX}/api/pair/verify", json=body, headers={"sec-fetch-site": "same-origin"})
    assert good.status_code == 200, good.text


def test_signout_refuses_another_origin(g):
    p = paired_browser(g)
    g.session(p)
    r = p["client"].post(f"/{PREFIX}/api/signout", json={}, headers={"x-gate-session": p["session"], "sec-fetch-site": "cross-site"})
    assert r.status_code == 403 and r.json()["code"] == "cross_site"
    assert g.device_row(p["device_id"])["state"] == "active", "the device was not ended"


def test_other_gate_routes_are_unchanged(g):
    """Only the cookie routes: a route of the session header (no ambient credential) answers as before."""
    p = paired_browser(g)
    g.session(p)
    r = p["client"].get(f"/{PREFIX}/api/me", headers={"x-gate-session": p["session"], "sec-fetch-site": "cross-site"})
    assert r.status_code == 200, r.text


# ================================================================ the guides

def test_guides_name_no_site_and_teach_a_dedicated_hostname():
    tunnel = (ROOT / "docs" / "ops" / "CLOUDFLARE_SETUP_HE.md").read_text(encoding="utf-8")
    gate = (ROOT / "docs" / "ops" / "TENANTS_GATE_SETUP_HE.md").read_text(encoding="utf-8")
    for text in (tunnel, gate):
        assert "smplwise.com" not in text, "generic wording: no site name"
        assert "example.com" in text
        assert "שם מארח ייעודי" in text
        assert "שם המארח של הדפים הציבוריים" in text, "the health line the guide refers to (its Hebrew label)"
