"""GATE-JOIN-LINK-SHARE (AT-GATE-JOIN-LINK-SHARE-1): one client network cannot fill a building's join window by itself
(docs/changes/GATE-JOIN-LINK-SHARE.md).

The behaviour was delivered in 2.73.0 by GATE-PUBLIC-HARDEN-2730 (the share, the consistency check, the health sentence) and reshaped
by GATE-JOIN-LIMITS-2730 (the share is two thirds of the building's hour; IPv6 joining by the /48). The tests of those rows hold the
share's numbers with IPv6 test networks only (`tenants_gate_world.net` is IPv6). This file holds the row's acceptance through the
listener for each clause:

* IPv4 - one /24 is one network for the network's own join window and for its share of a building's hour; another /24 is another
  network; IPv4 is never widened;
* IPv6 grouping - the share of a building is counted per /48 (not only the network's ten-minute window): many /56 and /64 networks of
  one /48 together get one network's share;
* the settings check - the settings refuse a set whose join windows break the rules and save nothing; the gate itself refuses to apply
  such a set and keeps the windows in use;
* the health line - "Shared networks at the residents' gate" turns orange on a share refusal and on a network at its own limit, by
  count only (never an address or a link), in Hebrew and English, and is green again after 24 hours.

Every number, name and address is invented (documentation ranges)."""
from __future__ import annotations

import json
import logging
from dataclasses import replace

import pytest
from tenants_gate_world import API, PHONE_A, UNKNOWN, build_gate


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _networks(g):
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.tenants_gate_networks_check(conn, family=g.app.gate_family)


def _shown(check) -> str:
    from smplwise.i18n import localize

    return json.dumps(localize(check, "he"), ensure_ascii=False) + json.dumps(localize(check, "en"))


# ================================================================ IPv4

def test_ipv4_one_24_is_one_network_for_the_join_limit_and_for_its_share_of_a_building(g):
    link = g.link()
    a, b = g.public("192.0.2.10"), g.public("192.0.2.200")  # two homes behind one /24: one network
    first = [g.start(UNKNOWN, a if i % 2 else b, link=link).status_code for i in range(20)]
    assert first == [200] * 20, "the /24 joins the setting's value in ten minutes"
    r = g.start(UNKNOWN, b, link=link)
    assert r.status_code == 429 and r.json()["code"] == "rate_limited", "both addresses count in one /24"
    assert g.start(UNKNOWN, g.public("198.51.100.7"), link=link).status_code == 200, "another /24 is another network"
    g.clock.advance(601)
    second = [g.start(UNKNOWN, a if i % 2 else b, link=link).status_code for i in range(20)]
    assert second == [200] * 20, "eleven minutes later the /24 goes on: its share of the building's hour is 40"
    g.clock.advance(601)
    r = g.start(UNKNOWN, a, link=link)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 600, "the /24 waits for its share's hour"
    assert g.start(PHONE_A, g.public("203.0.113.9"), link=link).status_code == 200, "the building keeps room for its other networks"
    assert g.start(UNKNOWN, g.public("192.0.2.77"), building="building_b").status_code == 200, "another building is not touched"
    check = _networks(g)
    assert check["status"] == "warn" and check["meta"]["share_full"] == 1 and check["meta"]["networks"] == 1, check["meta"]
    assert check["meta"]["buildings_full"] == 0 and check["meta"]["installation_full"] is False, "the building's own hour had room"
    shown = _shown(check)
    assert "192.0.2" not in shown and "198.51.100" not in shown and link not in shown, "a count only - never an address or a link"


def test_ipv4_join_keys_are_the_listeners_24_and_never_widened():
    from smplwise.services.tenants import gate_limits

    for raw in ("192.0.2.0/24", "192.0.3.0/24", "198.51.100.0/24"):
        assert gate_limits.join_key(raw) == raw
    h = "cd" * 32
    assert gate_limits.share_key(h, "192.0.2.0/24") != gate_limits.share_key(h, "192.0.3.0/24"), "two /24 are two shares"
    assert gate_limits.share_building(gate_limits.share_key(h, "192.0.2.0/24")) == h


# ================================================================ IPv6 grouping

def v6_56(n: int) -> str:
    """An address in the /56 number `n` (0-255) of the /48 2001:db8:5d00::/48."""
    return f"2001:db8:5d00:{n << 8:x}::7"


def test_ipv6_the_share_of_a_building_is_counted_per_48(g):
    link = g.link()
    n = iter(range(256))
    first = [g.start(UNKNOWN, g.public(v6_56(next(n))), link=link).status_code for _ in range(20)]
    assert first == [200] * 20, "twenty /56 networks of one /48"
    g.clock.advance(601)
    second = [g.start(UNKNOWN, g.public(v6_56(next(n))), link=link).status_code for _ in range(20)]
    assert second == [200] * 20, "twenty more, eleven minutes later: forty in the hour"
    g.clock.advance(601)
    r = g.start(UNKNOWN, g.public(v6_56(next(n))), link=link)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 600, "a new /56 of the same /48 finds the /48's share full"
    r = g.start(UNKNOWN, g.public("2001:db8:5d00:ffff::9"), link=link)
    assert r.status_code == 429, "so does another /64 of it"
    assert g.start(PHONE_A, g.public("2001:db8:5d01::7"), link=link).status_code == 200, "another /48 is another network"
    check = _networks(g)
    assert check["status"] == "warn" and check["meta"]["share_full"] == 1 and check["meta"]["networks"] == 0, check["meta"]
    assert "2001:db8" not in _shown(check) and link not in _shown(check)


def test_ipv6_share_keys_group_by_the_48():
    from smplwise.services.tenants import gate_limits

    h = "ef" * 32
    same = {gate_limits.share_key(h, raw) for raw in ("2001:db8:5d00:17::/64", "2001:db8:5d00:ff00::/64", "2001:db8:5d00:ab00::/56")}
    assert same == {f"{h}/2001:db8:5d00::/48"}
    assert gate_limits.share_key(h, "2001:db8:5d01::/64") == f"{h}/2001:db8:5d01::/48"


# ================================================================ the settings check

def test_the_settings_refuse_an_inconsistent_set_and_save_nothing(g, monkeypatch):
    from smplwise.services.tenants import gate_limits

    fam = g.app.gate_family
    before = g.c.get(f"{API}/tenants/settings").json()
    real = gate_limits.join_windows
    monkeypatch.setattr(gate_limits, "join_windows", lambda a, b: {**real(a, b), "start_link_net": ((3600.0, 10_000),)})
    r = g.c.put(f"{API}/tenants/settings", json={"revision": before["revision"], "values": {"gate.join_per_10min": 30}})
    assert r.status_code == 422 and "gate.join_per_10min" in r.text, r.text
    after = g.c.get(f"{API}/tenants/settings").json()
    assert after["revision"] == before["revision"] and after["values"]["gate.join_per_10min"] == 20, "nothing was saved"
    g.refresh()
    assert fam.gate.limits.start_net == ((600.0, 20), (86400.0, 100)) and fam.gate.limits.start_link_net == ((3600.0, 40),)


def test_the_gate_keeps_its_join_windows_when_a_set_fails_the_check(g, monkeypatch, caplog):
    """The gate runs the same check before it applies a set: a derivation that broke a rule (here a share above two thirds of the
    building's hour) keeps the join windows in use, and says so in the log - the settings would have refused it first."""
    from smplwise.services.tenants import gate_app

    fam = g.app.gate_family
    kept = (fam.gate.limits.start_net, fam.gate.limits.start_link_net, fam.gate.limits.start_link, fam.gate.limits.start_all)
    real = gate_app.join_windows
    monkeypatch.setattr(gate_app, "join_windows", lambda a, b: {**real(a, b), "start_link_net": ((3600.0, 10_000),)})
    with caplog.at_level(logging.WARNING):
        g.put_settings({"gate.join_per_10min": 30, "gate.join_per_day": 150})
    assert (fam.gate.limits.start_net, fam.gate.limits.start_link_net, fam.gate.limits.start_link, fam.gate.limits.start_all) == kept
    assert any("share_above_two_thirds" in rec.getMessage() for rec in caplog.records), [r.getMessage() for r in caplog.records]
    link = g.link()
    one = g.public("192.0.2.40")
    assert [g.start(UNKNOWN, one, link=link).status_code for _ in range(21)] == [200] * 20 + [429], "the windows in use still hold"


def test_a_consistent_raised_set_is_applied_to_every_join_window(g):
    fam = g.app.gate_family
    g.put_settings({"gate.join_per_10min": 40, "gate.join_per_day": 300})
    lim = fam.gate.limits
    assert lim.start_net == ((600.0, 40), (86400.0, 300))
    assert lim.start_link == ((3600.0, 120),) and lim.start_link_net == ((3600.0, 80),) and lim.start_all == ((3600.0, 600),)
    from smplwise.services.tenants import gate_limits

    assert gate_limits.join_problem(lim) is None


# ================================================================ the health line

def test_the_health_line_is_green_when_quiet_and_again_after_a_day(g):
    quiet = _networks(g)
    assert quiet["status"] == "ok" and quiet["meta"]["share_full"] == 0 and quiet["meta"]["networks"] == 0
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, start_link_net=((3600.0, 2),))
    link = g.link()
    one = g.public("192.0.2.50")
    assert [g.start(UNKNOWN, one, link=link).status_code for _ in range(3)] == [200, 200, 429]
    assert _networks(g)["meta"]["share_full"] == 1
    g.clock.advance(86401)
    later = _networks(g)
    assert later["status"] == "ok" and later["meta"]["share_full"] == 0, "the line reads the last 24 hours"
