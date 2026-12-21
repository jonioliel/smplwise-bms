"""HEALTH-PUBLIC-LINES-2730: two health lines of the public surface read the last 24 hours and say "not known" when nothing was
compared (docs/changes/HEALTH-PUBLIC-LINES-2730.md; the internal review of the 2.73 public surface, two low findings).

* "Shared networks at the residents' gate": requests without the client-address header and requests that failed inside the gate count
  over the last 24 hours, not since the listener started; the header-less ones warn only as a share of the gate's requests (at least
  a tenth, and at least five), never for one stray request.
* "Public pages hostname": before the hostnames are compared after a start the line is neutral (`unknown`), not green; a warning
  that was seen is kept across a restart as one settings value - a state word and a time, never a hostname - and shown until the
  hostnames are compared again or its window ends.

Every number, name and address is invented (`example.test`, documentation addresses)."""
from __future__ import annotations

import ipaddress
import json

import pytest
from tenants_gate_world import PREFIX, build_gate, net
from test_public_origin_split_2730 import OPERATOR_HOST, PUBLIC_BASE, check, remote_request, set_base_url

SHARED_BASE = "https://arx.example.test/support"  # the public address on the operator's own hostname (the world's public client host)


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch, tickets_option=True)


def _networks(g):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.tenants_gate_networks_check(conn, family=g.app.gate_family)


def _trust(g, n: int) -> None:
    g.app.gate_family.trusted = lambda: (ipaddress.ip_network(f"2001:db8:{n:x}::/64"),)


def _kept(g) -> str | None:
    from smplwise.services import public_origin

    with g.db.connection(mode="read") as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (public_origin.REMEMBER_KEY,)).fetchone()
    return row[0] if row else None


# ================================================================ the gate's counters: the last 24 hours

def test_the_listener_counters_keep_a_24_hour_view_beside_the_totals():
    from smplwise.services.tickets.public_log import PublicStats

    now = [1_900_000_000.0]
    stats = PublicStats(lambda: now[0], recent=("client_trusted_no_header",))
    stats.request(200)
    stats.request(503)
    stats.bump("client_trusted_no_header")
    stats.bump("headers_too_large")
    snap = stats.snapshot()
    assert (snap["requests_24h"], snap["errors_24h"], snap["recent_24h"]) == (2, 1, {"client_trusted_no_header": 1})
    now[0] += 86401
    snap = stats.snapshot()
    assert (snap["requests_24h"], snap["errors_24h"], snap["recent_24h"]["client_trusted_no_header"]) == (0, 0, 0)
    assert snap["requests"] == 2 and snap["by_class"]["5xx"] == 1 and snap["counters"]["client_trusted_no_header"] == 1, \
        "the totals since the start are kept as they were"
    assert PublicStats(lambda: now[0]).snapshot()["recent_24h"] == {}, "the tickets edge keeps no extra series"


def test_a_stray_request_without_the_address_header_keeps_the_line_green(g):
    _trust(g, 0x75)
    g.public(net(0x75)).get(f"/{PREFIX}/probe")  # one probe from a trusted peer without the header, on a quiet gate
    one = _networks(g)
    assert (one["status"], one["meta"]["no_header"]) == ("ok", 1), one
    ordinary = g.public(net(0x76))
    for i in range(99):
        ordinary.get(f"/{PREFIX}/nothing-{i % 50}")
        if i == 49:
            g.clock.advance(61)  # the static window of one network: 120 a minute
    proxy = g.public(net(0x75))
    for i in range(4):
        proxy.get(f"/{PREFIX}/probe-{i}")
    few = _networks(g)
    assert (few["status"], few["meta"]["no_header"], few["meta"]["no_header_share"]) == ("ok", 5, 4), "5 of 104: under a tenth"


def test_requests_without_the_address_header_warn_as_a_share_and_for_24_hours(g):
    from smplwise.i18n import localize

    _trust(g, 0x75)
    proxy = g.public(net(0x75))
    for i in range(6):
        proxy.get(f"/{PREFIX}/nothing-{i}")
    ordinary = g.public(net(0x76))
    for i in range(10):
        ordinary.get(f"/{PREFIX}/nothing-{i}")
    c = _networks(g)
    assert (c["status"], c["meta"]["no_header"], c["meta"]["no_header_share"]) == ("warn", 6, 37), c
    he, en = localize(c["detail"], "he"), localize(c["detail"], "en")
    assert "37%" in he and "37%" in en and "24" in he and "24 hours" in en, en
    assert "since the listener started" not in en and "2001:db8" not in he + en
    g.clock.advance(86401)
    later = _networks(g)
    assert (later["status"], later["meta"]["no_header"]) == ("ok", 0), "a day later the line is green again, without a restart"


def test_a_request_that_failed_inside_the_gate_warns_for_24_hours_not_until_a_restart(g):
    from smplwise.i18n import localize

    fam = g.app.gate_family
    real = fam.api

    async def boom(scope, receive, send):
        raise RuntimeError("x")

    fam.api = boom
    assert g.public(net(85)).get(f"/{PREFIX}/").status_code == 500
    fam.api = real
    c = _networks(g)
    assert (c["status"], c["meta"]["route_errors"]) == ("warn", 1), c
    en = localize(c["detail"], "en")
    assert "24 hours" in en and "since the listener started" not in en, en
    g.clock.advance(86401)
    later = _networks(g)
    assert (later["status"], later["meta"]["route_errors"]) == ("ok", 0), later


# ================================================================ the public hostname line: neutral before a comparison

def test_before_the_hostnames_are_compared_the_line_is_neutral_not_green(g):
    set_base_url(g, PUBLIC_BASE)
    c = check(g)
    assert (c["status"], c["meta"]["state"]) == ("unknown", "not_compared"), c
    assert c["meta"]["last_warning"] is None
    remote_request(g.settings, OPERATOR_HOST)
    assert (check(g)["status"], check(g)["meta"]["state"]) == ("ok", "separate"), "compared: green"


def test_a_warning_is_kept_across_a_restart_as_a_state_word_and_a_time(g):
    from smplwise.i18n import localize
    from smplwise.services import public_origin
    from smplwise.services.tickets.public_runtime import RUNTIME

    remote_request(g.settings, OPERATOR_HOST)
    set_base_url(g, SHARED_BASE)
    assert check(g)["meta"]["state"] == "shared"
    RUNTIME.janitor(g.db)  # the janitor tick keeps the warning
    raw = _kept(g)
    assert raw and "example.test" not in raw and "arx" not in raw, "never a hostname"
    doc = json.loads(raw)
    assert set(doc) == {"state", "at"} and doc["state"] == "shared" and isinstance(doc["at"], int)
    public_origin._reset()  # a restart: the hostnames seen are memory only
    c = check(g)
    assert (c["status"], c["meta"]["state"], c["meta"]["last_warning"]) == ("warn", "not_compared", "shared"), c
    for lang in ("he", "en"):
        shown = json.dumps(localize(c, lang), ensure_ascii=False)
        assert "example.test" not in shown and "arx." not in shown, "a state word only - never a hostname"
    assert "restart" in localize(c["detail"], "en")


def test_the_kept_public_pages_warning_is_shown_after_a_restart(g):
    from smplwise.services import public_origin

    set_base_url(g, PUBLIC_BASE)
    remote_request(g.settings, OPERATOR_HOST)
    g.public().get("/zz-nothing/x")  # an old tunnel route: the public listener answered on the operator's hostname
    assert check(g)["meta"]["state"] == "public_on_operator_host"
    assert public_origin.remember(g.db, PUBLIC_BASE) == "stored"
    public_origin._reset()
    c = check(g)
    assert (c["status"], c["meta"]["last_warning"]) == ("warn", "public_on_operator_host"), c


def test_a_comparison_that_finds_separate_hostnames_drops_the_kept_warning(g):
    from smplwise.services import public_origin

    remote_request(g.settings, OPERATOR_HOST)
    assert public_origin.remember(g.db, SHARED_BASE) == "stored"
    assert public_origin.remember(g.db, SHARED_BASE) is None, "the same warning again within the hour: no write"
    assert public_origin.remember(g.db, PUBLIC_BASE) == "cleared", "the hostnames are apart now"
    assert not _kept(g)
    assert public_origin.remember(g.db, PUBLIC_BASE) is None, "nothing kept, nothing to clear"
    public_origin._reset()
    set_base_url(g, PUBLIC_BASE)
    assert check(g)["status"] == "unknown"


def test_a_kept_warning_counts_for_its_own_window_only():
    from smplwise.services import public_origin as po

    t0 = 2_000_000_000.0
    shared = json.dumps({"state": "shared", "at": int(t0)})
    assert po.remembered(shared, t0 + po.OPERATOR_WINDOW_S - 1) == ("shared", t0)
    assert po.remembered(shared, t0 + po.OPERATOR_WINDOW_S + 1) is None, "a week, as an operator hostname counts"
    other = json.dumps({"state": "public_on_operator_host", "at": int(t0)})
    assert po.remembered(other, t0 + po.PUBLIC_WINDOW_S - 1) == ("public_on_operator_host", t0)
    assert po.remembered(other, t0 + po.PUBLIC_WINDOW_S + 1) is None, "24 hours, as the public pages' answers count"
    assert po.remembered(shared, t0 - 10) is None, "a time in the future is not trusted"
    for junk in (None, "", "x", "[]", '{"state": "separate", "at": 1}', '{"state": "no_public_host", "at": 1}',
                 '{"state": "shared", "at": "1"}', '{"state": "shared", "at": true}', '{"state": "shared"}'):
        assert po.remembered(junk, t0) is None, junk
