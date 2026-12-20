"""GATE-WINDOWS-V6-48-2750: every per-network window of the residents' gate counts an IPv6 client by its /48 (docs/changes/GATE-WINDOWS-V6-48-2750.md).

GATE-JOIN-LIMITS-2730 moved the join window (`start_net` and a network's share of a building's hour) from the listener's /64 to the /48.
The windows the page, the link read, the unknown link, the verify, the exchange, the session, the body, the slow body and the download
pay were still counted by the /64: one host with a /48 holds 65,536 of them and could fill the limiter's table. They now share the
one key function `gate_limits.net_key`. IPv4 stays the listener's /24.

Every address is a documentation address (2001:db8::/32, 192.0.2.0/24)."""
from __future__ import annotations

from dataclasses import replace

import pytest
from tenants_gate_world import PREFIX, build_gate

NET_WINDOWS = ("static_net", "link_read_net", "unknown_link_net", "start_net", "verify_net", "exchange_net", "session_net",
               "download_net", "body_net", "slow_body_net")
LIMIT = 3


def v6(group: int, sub: int) -> str:
    """The /64 number `sub` of the /48 number `group` (as the listener keys an IPv6 client)."""
    return f"2001:db8:{group:x}:{sub:x}::/64"


def peer(group: int, sub: int) -> str:
    return f"2001:db8:{group:x}:{sub:x}::7"


def limiter(name: str):
    from smplwise.services.tenants.gate_limits import GateLimiter, GateLimits

    now = [1_900_000_000.0]
    return GateLimiter(clock=lambda: now[0], limits=replace(GateLimits(), **{name: ((60.0, LIMIT),)}))


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


# ---------------------------------------------------------------- the one key function

def test_net_key_is_one_function_for_every_window_and_the_reading_pool_and_the_download_slots():
    from smplwise.services.tenants import gate_app, gate_download, gate_limits

    assert gate_limits.net_key("192.0.2.0/24") == "192.0.2.0/24" and gate_limits.net_key("unknown") == "unknown"
    assert gate_limits.net_key(v6(0x5a00, 1)) == gate_limits.net_key(v6(0x5a00, 9)) == "2001:db8:5a00::/48"
    assert gate_limits.net_key(v6(0x5b00, 1)) != gate_limits.net_key(v6(0x5a00, 1))
    assert gate_limits.join_key is gate_limits.net_key
    for sample in ("192.0.2.0/24", "unknown", v6(0x5a00, 1), "2001:db8:5a00::/48"):
        assert gate_app._reading_key(sample) == gate_download._share_key(sample) == gate_limits.net_key(sample)  # noqa: SLF001


# ---------------------------------------------------------------- the limiter, window by window

@pytest.mark.parametrize("name", NET_WINDOWS)
def test_two_64s_of_one_48_are_one_network_in_every_window(name):
    lim = limiter(name)
    for sub in range(LIMIT):
        lim.fail(name, v6(0x5a00, sub))  # counted by a failure
    assert lim.over(name, v6(0x5a00, 200)), "a /64 never seen before, of the same /48, finds the window full"
    assert not lim.over(name, v6(0x5b00, 0)), "another /48 is another network"


@pytest.mark.parametrize("name", [n for n in NET_WINDOWS if n not in ("unknown_link_net", "slow_body_net")])
def test_admitted_requests_of_different_64s_of_one_48_share_the_window(name):
    lim = limiter(name)
    assert [lim.admit("k", [(name, v6(0x5a00, sub))]) for sub in range(LIMIT)] == [None] * LIMIT
    assert lim.admit("k", [(name, v6(0x5a00, 300))]) is not None, "the fourth /64 of the /48 waits"
    assert lim.admit("k", [(name, v6(0x5b00, 300))]) is None, "another /48 does not"
    assert len([k for k in lim._hits if k[0] == name]) == 2, "one series per /48, not one per /64"  # noqa: SLF001


@pytest.mark.parametrize("name", NET_WINDOWS)
def test_ipv4_is_still_counted_by_the_24(name):
    lim = limiter(name)
    for _ in range(LIMIT):
        lim.fail(name, "192.0.2.0/24")
    assert lim.over(name, "192.0.2.0/24")
    assert not lim.over(name, "198.51.100.0/24"), "another /24 is another network"
    assert [k for k in lim._hits if k[0] == name] == [(name, "192.0.2.0/24")], "the key is the /24 itself, unchanged"  # noqa: SLF001


def test_many_64s_of_one_48_cannot_fill_the_limiters_table():
    lim = limiter("static_net")
    for sub in range(2000):
        lim.admit("static", [("static_net", v6(0x5a00, sub))])
    assert len([k for k in lim._hits if k[0] == "static_net"]) == 1  # noqa: SLF001


# ---------------------------------------------------------------- through the gate

def test_the_page_window_counts_the_48(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, static_net=((60.0, 5),))
    codes = [g.public(peer(0x5a00, sub)).get(f"/{PREFIX}/nothing{sub}").status_code for sub in range(5)]
    assert 429 not in codes
    assert g.public(peer(0x5a00, 99)).get(f"/{PREFIX}/nothing-more").status_code == 429, "a sixth /64 of the same /48"
    assert g.public(peer(0x5b00, 0)).get(f"/{PREFIX}/nothing-more").status_code != 429, "another /48"


def test_the_unknown_link_window_counts_the_48(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, unknown_link_net=((60.0, 3),))
    made_up = "Z" * len(g.link())
    codes = [g.public(peer(0x5a00, sub)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": made_up}).status_code
             for sub in range(3)]
    assert codes == [404] * 3
    r = g.public(peer(0x5a00, 77)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": made_up})
    assert r.status_code == 429, "every link request of the /48 waits, from a /64 it never used"
    assert g.public(peer(0x5b00, 0)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).status_code == 200


def test_the_link_read_window_counts_the_48(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_net=((60.0, 3),))
    link = g.link()
    codes = [g.public(peer(0x5a00, sub)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code
             for sub in range(3)]
    assert codes == [200] * 3
    assert g.public(peer(0x5a00, 77)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 429
    assert g.public(peer(0x5b00, 0)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 200
