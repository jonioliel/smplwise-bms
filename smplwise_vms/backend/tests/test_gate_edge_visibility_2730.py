"""GATE-EDGE-VISIBILITY-2730: what the operator can see of the residents' gate's public edge (docs/changes/GATE-EDGE-VISIBILITY-2730.md).

* a request line for every request the gate answers - the route TEMPLATE, status, duration and where the client address came from;
  never a path, a header, a body, an address, a link, a code or a phone number; sampled and capped like the tickets edge's line;
* counters in memory (the family's `PublicStats`): requests by class, refusals for rate, where the client address came from
  (a trusted proxy that sends no header means every client shares the proxy's bucket), malformed heads;
* a malformed head (too many headers, both framings) costs its network like any other unmatched request (the tickets edge's rule);
* the failure line of a route that raises is capped per minute - a path that fails on every request cannot fill the log;
* the health line "Shared networks at the residents' gate" tells, as an orange warning, about a proxy without the address header and
  about requests that failed inside the gate.

Every number, name and address is invented."""
from __future__ import annotations

import asyncio
import ipaddress
import logging

import pytest
from tenants_gate_world import PHONE_A, PREFIX, UNKNOWN, build_gate, net

REQUEST_LOG = "smplwise.tenants.gate"
FAILURE_MARK = "route failed"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def lines(caplog, mark: str = "gate request") -> list[str]:
    return [r.getMessage() for r in caplog.records if r.name.startswith("smplwise.tenants") and mark in r.getMessage()]


def raw_call(fam, headers: list[tuple[bytes, bytes]], *, method: str = "POST", path: str = f"/{PREFIX}/api/pair/start",
             peer: str = net(40)) -> int:
    """One request straight into the gate's ASGI app (the test client does not send a hand-made head); returns the status."""
    sent: list[dict] = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "method": method, "path": path, "raw_path": path.encode(), "query_string": b"", "headers": headers,
             "client": (peer, 50000), "server": ("test", 80), "scheme": "https"}
    asyncio.run(fam(scope, receive, send))
    return next(m["status"] for m in sent if m["type"] == "http.response.start")


# ================================================================ the request line

def test_the_gate_writes_a_request_line_with_the_route_template_only(g, caplog):
    caplog.set_level(logging.DEBUG)
    link = g.link()
    peer = net(41)
    r = g.start(PHONE_A, g.public(peer), link=link)
    assert r.status_code == 200
    r = g.public(peer).get(f"/{PREFIX}/no/such/page-ZZSECRET")
    assert r.status_code == 404
    shown = lines(caplog)
    assert shown, "the gate wrote no request line"
    text = "\n".join(shown)
    assert "method=POST" in text and "status=200" in text and "status=404" in text and "ms=" in text and "source=" in text
    assert "/api/pair/start" in text, "the route template"
    for secret in ("ZZSECRET", link, PHONE_A, PHONE_A.replace("-", ""), "2001:db8", "no/such"):
        assert secret not in text, f"{secret!r} must never reach the request line"
    assert text.count("\n") + 1 == len(shown)


def test_the_request_line_is_capped_per_minute_and_the_rest_is_counted(g, caplog):
    caplog.set_level(logging.INFO)
    fam = g.app.gate_family
    from smplwise.services.tenants import gate_app

    cap = gate_app.REQUEST_LINES_PER_MINUTE
    n = cap + 25
    for i in range(n):
        assert g.public(net(100 + i)).get(f"/{PREFIX}/nothing-{i}").status_code == 404  # every 4xx is a candidate line
    assert len(lines(caplog)) == cap
    assert fam.stats.snapshot()["counters"]["log_lines_suppressed"] == 25
    g.clock.advance(61)
    g.public(net(400)).get(f"/{PREFIX}/nothing-again")
    assert len(lines(caplog)) == cap + 1, "a new minute, a new budget"


def test_a_successful_request_is_sampled_not_written_every_time(g, caplog):
    caplog.set_level(logging.INFO)
    for i in range(30):
        assert g.public(net(500 + i)).get(f"/{PREFIX}/").status_code in (200, 304)
    assert len(lines(caplog)) <= 1, "one in a hundred 2xx lines is written"


# ================================================================ the counters

def test_the_gate_counts_its_requests_by_class_and_its_rate_refusals(g):
    fam = g.app.gate_family
    one = g.public(net(60))
    for i in range(3):
        assert one.get(f"/{PREFIX}/nope-{i}").status_code == 404
    link = g.link()
    codes = [g.start(UNKNOWN, g.public(net(61)), link=link).status_code for _ in range(25)]
    assert 429 in codes
    snap = fam.stats.snapshot()
    assert snap["requests"] >= 28
    assert snap["by_class"]["4xx"] >= 3 + codes.count(429)
    assert snap["by_class"].get("2xx", 0) >= codes.count(200)
    assert snap["rate_limited_24h"] == codes.count(429)


def test_the_gate_tells_where_the_client_address_came_from(g):
    fam = g.app.gate_family
    fam.trusted = lambda: (ipaddress.ip_network("2001:db8:70::/64"),)
    proxy = g.public(net(0x70))
    for i in range(3):
        proxy.get(f"/{PREFIX}/nothing-{i}")  # a trusted proxy that sent no address header
    proxy.get(f"/{PREFIX}/nothing", headers={"cf-connecting-ip": "2001:db8:71::9"})  # one that did
    g.public(net(0x72)).get(f"/{PREFIX}/nothing")  # an ordinary client
    counters = fam.stats.snapshot()["counters"]
    assert counters["client_trusted_no_header"] == 3
    assert "client_header" not in counters and "client_peer" not in counters, "only the cases that need a look are counted"


def test_a_route_that_fails_is_counted_as_a_5xx(g):
    fam = g.app.gate_family

    async def boom(scope, receive, send):
        raise RuntimeError("secret-detail-ZZ")

    fam.api = boom
    assert g.public(net(80)).get(f"/{PREFIX}/").status_code == 500
    snap = fam.stats.snapshot()
    assert snap["by_class"]["5xx"] == 1 and snap["last_5xx_at"] is not None


# ================================================================ a malformed head costs its network

def test_a_head_with_too_many_headers_is_counted_and_costs_its_network(g):
    fam = g.app.gate_family
    many = [(f"x-h{i}".encode(), b"1") for i in range(70)]
    peer = net(90)
    for _ in range(121):  # the unmatched-request window is 120 a minute
        assert raw_call(fam, many, peer=peer, method="GET", path=f"/{PREFIX}/") == 431
    counters = fam.stats.snapshot()["counters"]
    assert counters["headers_too_large"] == 121
    assert raw_call(fam, [], peer=peer, method="GET", path=f"/{PREFIX}/nothing") == 429, "the refusals spent the network's window"
    assert raw_call(fam, [], peer=net(91), method="GET", path=f"/{PREFIX}/nothing") == 404, "another network is not touched"


def test_both_framings_at_once_is_counted_and_costs_its_network(g):
    fam = g.app.gate_family
    both = [(b"content-length", b"2"), (b"transfer-encoding", b"chunked")]
    peer = net(92)
    for _ in range(121):
        assert raw_call(fam, both, peer=peer) == 400
    assert fam.stats.snapshot()["counters"]["invalid_requests"] == 121
    assert raw_call(fam, [], peer=peer, method="GET", path=f"/{PREFIX}/nothing") == 429


# ================================================================ the failure line is capped

def test_the_failure_line_of_a_failing_route_is_capped_per_minute(g, caplog):
    caplog.set_level(logging.WARNING)
    fam = g.app.gate_family
    from smplwise.services.tenants import gate_app

    async def boom(scope, receive, send):
        raise RuntimeError("secret-detail-ZZ")

    fam.api = boom
    cap = gate_app.FAILURE_LINES_PER_MINUTE
    total = cap + 30
    for i in range(total):
        assert g.public(net(600 + i)).get(f"/{PREFIX}/").status_code == 500
    written = lines(caplog, FAILURE_MARK)
    assert len(written) == cap, "a path that fails on every request writes at most the cap a minute"
    assert all("RuntimeError" in w and "secret-detail-ZZ" not in w for w in written), "the type and the place, never the message"
    assert fam.stats.snapshot()["counters"]["failure_lines_suppressed"] == 30
    g.clock.advance(61)
    assert g.public(net(900)).get(f"/{PREFIX}/").status_code == 500
    after = lines(caplog, FAILURE_MARK)
    assert len(after) == cap + 1 and "30" in after[-1], "the next line says how many were held back"


# ================================================================ the health line

def _check(g, fam):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.tenants_gate_networks_check(conn, family=fam)


def test_health_warns_about_a_proxy_that_sends_no_address_header(g):
    from smplwise.i18n import localize

    fam = g.app.gate_family
    quiet = _check(g, fam)
    assert quiet["status"] == "ok" and quiet["meta"]["no_header"] == 0 and quiet["meta"]["route_errors"] == 0
    fam.trusted = lambda: (ipaddress.ip_network("2001:db8:75::/64"),)
    for i in range(6):  # HEALTH-PUBLIC-LINES-2730: a share of the last day's requests, and at least five
        g.public(net(0x75)).get(f"/{PREFIX}/nothing-{i}")
    check = _check(g, fam)
    assert check["status"] == "warn" and check["meta"]["no_header"] == 6
    he = localize(check, "he")
    assert "כותרת" in str(he) and "2001:db8" not in str(he)
    assert "header" in str(localize(check, "en"))


def test_health_warns_about_requests_that_failed_inside_the_gate(g):
    fam = g.app.gate_family

    async def boom(scope, receive, send):
        raise RuntimeError("x")

    fam.api = boom
    g.public(net(85)).get(f"/{PREFIX}/")
    check = _check(g, fam)
    assert check["status"] == "warn" and check["meta"]["route_errors"] == 1
