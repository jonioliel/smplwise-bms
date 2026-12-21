"""GATE-JOIN-LIMITS-2730: the shape of one client network's share of a building's join window, its refusals on the health page, and
IPv6 joining counted by the /48 (docs/changes/GATE-JOIN-LIMITS-2730.md; the internal review of the 2.73 public surface, M-1 and M-2).

* At the default settings one network joins 20 in ten minutes (its own limit) and 40 an hour per building (two thirds of the
  building's 60): it never fills a building's hour by itself, and the residents of one cellular carrier are not stopped at 20 an hour.
* A refusal by the share is remembered per building for 24 hours, like a full building or installation window, and the health line
  "Shared networks at the residents' gate" says so in one sentence and where the limit is raised.
* IPv6 joining counts a client by its /48, the prefix the shared reading pool already uses.

Every number, name and address is invented."""
from __future__ import annotations

import json
from dataclasses import replace

import pytest
from tenants_gate_world import PHONE_A, UNKNOWN, build_gate, net


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def v6_56(group: int, n: int) -> str:
    """An address in the /56 number `n` (0-255) of the /48 number `group`: one /48 holds 256 /56 networks."""
    return f"2001:db8:{group:x}:{n << 8:x}::7"


def _networks(g):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.tenants_gate_networks_check(conn, family=g.app.gate_family)


# ================================================================ M-1: the share's shape

def test_one_network_joins_twenty_in_ten_minutes_and_forty_in_an_hour_per_building(g):
    link = g.link()
    one = g.public(net(500))
    assert [g.start(UNKNOWN, one, link=link).status_code for _ in range(20)] == [200] * 20, "the setting's value in ten minutes"
    assert g.start(UNKNOWN, one, link=link).status_code == 429, "the network's own ten-minute limit"
    g.clock.advance(601)
    second = [g.start(UNKNOWN, one, link=link).status_code for _ in range(20)]
    assert second == [200] * 20, "eleven minutes later the same network goes on: its share of the building's hour is 40, not 20"
    g.clock.advance(601)
    r = g.start(UNKNOWN, one, link=link)
    assert r.status_code == 429 and r.json()["code"] == "rate_limited", "40 an hour: two thirds of the building's 60"
    assert int(r.headers["retry-after"]) > 600, "it waits for the share's hour, not for a ten-minute window"
    assert g.start(PHONE_A, g.public(net(501)), link=link).status_code == 200, "the building keeps room for its other networks"
    assert g.start(UNKNOWN, g.public(net(502)), building="building_b").status_code == 200, "another building is not touched"


def test_the_default_share_is_two_thirds_of_the_buildings_hour():
    from smplwise.services.tenants import gate_limits

    limits = gate_limits.GateLimits()
    assert limits.start_link_net == ((3600.0, 40),) and limits.start_link == ((3600.0, 60),)
    joins = gate_limits.join_windows(20, 100)
    assert joins["start_link_net"] == ((3600.0, 40),), "20 in ten minutes is the network's own window; 40 an hour per building"
    assert gate_limits.join_windows(50, 200)["start_link_net"] == ((3600.0, 100),), "a raised setting: two thirds of 150"


# ================================================================ M-1: a share refusal is remembered and shown

def test_a_share_refusal_is_remembered_per_building_and_said_on_the_health_page(g):
    from smplwise.i18n import localize

    quiet = _networks(g)
    assert quiet["status"] == "ok" and quiet["meta"]["share_full"] == 0
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, start_link_net=((3600.0, 2),))
    link = g.link()
    for n in (520, 521):  # two networks of one building, each at its share: one building
        cl = g.public(net(n))
        assert [g.start(UNKNOWN, cl, link=link).status_code for _ in range(3)] == [200, 200, 429]
    check = _networks(g)
    assert check["status"] == "warn" and check["meta"]["share_full"] == 1, "counted per building, never per network"
    assert check["meta"]["networks"] == 0 and check["meta"]["buildings_full"] == 0, "neither the network's own limit nor the building's"
    he = json.dumps(localize(check, "he"), ensure_ascii=False)
    en = json.dumps(localize(check, "en"))
    assert "רשת אחת" in he and "הגדרות" in he, he
    assert "one network" in en and "share" in en and "Settings" in en, en
    assert link not in he + en and "2001:db8" not in he + en, "a count only - never a link or an address"
    other = g.public(net(530))
    assert [g.start(UNKNOWN, other, building="building_b").status_code for _ in range(3)] == [200, 200, 429]
    assert _networks(g)["meta"]["share_full"] == 2, "a second building"
    g.clock.advance(86401)
    later = _networks(g)
    assert later["meta"]["share_full"] == 0 and later["status"] == "ok", "the last 24 hours"


def test_the_shares_memory_holds_no_network():
    """What the limiter remembers of a share refusal is the building link's hash only - never the network part of the share's key."""
    from smplwise.services.tenants import gate_limits

    now = [1_900_000_000.0]
    lim = gate_limits.GateLimiter(clock=lambda: now[0])
    lim.limits = replace(lim.limits, start_link_net=((3600.0, 1),))
    key = gate_limits.share_key("ab" * 32, "2001:db8:5a00:17::/64")
    assert lim.admit("pair_start", [("start_link_net", key)]) is None
    assert lim.admit("pair_start", [("start_link_net", key)]) is not None
    assert lim.join_windows_full()["shares"] == 1
    remembered = {k for seen in lim._window_full.values() for k in seen}
    assert remembered == {"ab" * 32}, remembered


# ================================================================ M-2: IPv6 joining by the /48

def test_ipv6_joining_counts_a_48_as_one_network(g):
    link = g.link()
    codes = [g.start(UNKNOWN, g.public(v6_56(0x5c00, n)), link=link).status_code for n in range(20)]
    assert codes == [200] * 20, "twenty /56 networks of one /48"
    r = g.start(UNKNOWN, g.public(v6_56(0x5c00, 200)), link=link)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0, "another /56 of the same /48 is the same network for joining"
    assert g.start(UNKNOWN, g.public(v6_56(0x5c01, 0)), link=link).status_code == 200, "another /48 is another network"


def test_join_key_is_the_48_the_prefix_of_the_reading_pool():
    from smplwise.services.tenants import gate_app, gate_limits

    assert gate_limits.JOIN_V6_PREFIX == 48
    assert gate_limits.join_key("2001:db8:5a00:17::/64") == "2001:db8:5a00::/48"
    assert gate_limits.join_key("2001:db8:5a00:ff00::/64") == "2001:db8:5a00::/48"
    assert gate_limits.join_key("2001:db8:5a01::/64") == "2001:db8:5a01::/48"
    assert gate_limits.join_key("2001:db8::/32") == "2001:db8::/32", "a wider network stays as it is"
    assert gate_limits.join_key("192.0.2.0/24") == "192.0.2.0/24" and gate_limits.join_key("unknown") == "unknown"
    for raw in ("2001:db8:5a00:17::/64", "2001:db8:77:ff00::/64", "192.0.2.0/24"):
        assert gate_limits.join_key(raw) == gate_app._reading_key(raw), "joining and the reading pool count a client alike"
