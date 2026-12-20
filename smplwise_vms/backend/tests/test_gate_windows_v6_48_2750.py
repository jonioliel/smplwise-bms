"""GATE-WINDOWS-V6-48-2750: the per-network windows of the residents' gate count an IPv6 client by a prefix, not by the listener's /64
(docs/changes/GATE-WINDOWS-V6-48-2750.md).

GATE-JOIN-LIMITS-2730 moved the join window (`start_net`) to the /48. The windows the page, the link read, the unknown link, the verify,
the exchange, the session, the body, the slow body and the download pay were still counted by the /64, so one host with a /48 could make
65,536 series each and fill the limiter's table. Review M3-1 (2026-12-20): the /48 is too wide for those windows - their values are set
for one household, and neighbours of one provider share a /48 - so they count by the /56 (a household's usual assignment: 256 series
for a /48, not 65,536), and only joining keeps the /48 (owner answer Q5: one carrier = one network). IPv4 stays the listener's /24.

Every address is a documentation address (2001:db8::/32, 192.0.2.0/24, 198.51.100.0/24)."""
from __future__ import annotations

from dataclasses import replace

import pytest
from tenants_gate_world import PREFIX, build_gate

JOIN_WINDOW = "start_net"
NET_WINDOWS = ("static_net", "link_read_net", "unknown_link_net", "start_net", "verify_net", "exchange_net", "session_net",
               "download_net", "body_net", "slow_body_net")
OTHER_WINDOWS = tuple(n for n in NET_WINDOWS if n != JOIN_WINDOW)
LIMIT = 3


def v6(group: int, house: int, sub: int = 0) -> str:
    """The /64 number `sub` (0-255) of the /56 number `house` (0-255) of the /48 number `group`, as the listener keys an IPv6 client."""
    return f"2001:db8:{group:x}:{(house << 8) | sub:x}::/64"


def peer(group: int, house: int, sub: int = 0) -> str:
    return f"2001:db8:{group:x}:{(house << 8) | sub:x}::7"


def limiter(name: str):
    from smplwise.services.tenants.gate_limits import GateLimiter, GateLimits

    now = [1_900_000_000.0]
    return GateLimiter(clock=lambda: now[0], limits=replace(GateLimits(), **{name: ((60.0, LIMIT),)}))


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


# ---------------------------------------------------------------- the key functions

def test_the_keys_are_one_pair_of_functions_for_every_window():
    from smplwise.services.tenants import gate_app, gate_download, gate_limits

    assert gate_limits.JOIN_V6_PREFIX == 48 and gate_limits.WINDOW_V6_PREFIX == 56
    assert gate_limits.net_key("192.0.2.0/24") == "192.0.2.0/24" and gate_limits.net_key("unknown") == "unknown"
    assert gate_limits.window_key("192.0.2.0/24") == "192.0.2.0/24" and gate_limits.window_key("unknown") == "unknown"
    assert gate_limits.net_key(v6(0x5a00, 1)) == gate_limits.net_key(v6(0x5a00, 9)) == "2001:db8:5a00::/48"
    assert gate_limits.net_key(v6(0x5b00, 1)) != gate_limits.net_key(v6(0x5a00, 1))
    assert gate_limits.window_key(v6(0x5a00, 1, 0)) == gate_limits.window_key(v6(0x5a00, 1, 77)) == "2001:db8:5a00:100::/56"
    assert gate_limits.window_key(v6(0x5a00, 1)) != gate_limits.window_key(v6(0x5a00, 2))
    assert gate_limits.join_key is gate_limits.net_key
    for sample in ("192.0.2.0/24", "unknown", v6(0x5a00, 1), "2001:db8:5a00::/48"):  # the pool and the slots stay by the /48
        assert gate_app._reading_key(sample) == gate_download._share_key(sample) == gate_limits.net_key(sample)  # noqa: SLF001


# ---------------------------------------------------------------- the limiter, window by window

@pytest.mark.parametrize("name", OTHER_WINDOWS)
def test_64s_of_one_56_are_one_network_and_two_56s_of_one_48_are_two(name):
    lim = limiter(name)
    for sub in range(LIMIT):
        lim.fail(name, v6(0x5a00, 1, sub))  # household A fills the window, from three /64s of its /56
    assert lim.over(name, v6(0x5a00, 1, 200)), "a /64 never seen before, of the same /56, finds the window full"
    assert not lim.over(name, v6(0x5a00, 2, 0)), "a neighbour household (another /56 of the same /48) is another network"
    assert not lim.over(name, v6(0x5b00, 1, 0)), "another /48 is another network"


def test_the_join_window_still_counts_the_48():
    lim = limiter(JOIN_WINDOW)
    for house in range(LIMIT):
        lim.fail(JOIN_WINDOW, v6(0x5a00, house))  # three /56s of one /48
    assert lim.over(JOIN_WINDOW, v6(0x5a00, 200)), "another /56 of the same /48 is the same network for joining"
    assert not lim.over(JOIN_WINDOW, v6(0x5b00, 0)), "another /48 is another network"


@pytest.mark.parametrize("name", [n for n in OTHER_WINDOWS if n not in ("unknown_link_net", "slow_body_net")])
def test_admitted_requests_share_a_window_by_the_56(name):
    lim = limiter(name)
    assert [lim.admit("k", [(name, v6(0x5a00, 1, sub))]) for sub in range(LIMIT)] == [None] * LIMIT
    assert lim.admit("k", [(name, v6(0x5a00, 1, 250))]) is not None, "the fourth /64 of the /56 waits"
    assert lim.admit("k", [(name, v6(0x5a00, 2, 0))]) is None, "the neighbour household does not"
    assert len([k for k in lim._hits if k[0] == name]) == 2, "one series per /56, not one per /64"  # noqa: SLF001


def test_admitted_joins_of_two_56s_of_one_48_share_the_window():
    lim = limiter(JOIN_WINDOW)
    assert [lim.admit("k", [(JOIN_WINDOW, v6(0x5a00, house))]) for house in range(LIMIT)] == [None] * LIMIT
    assert lim.admit("k", [(JOIN_WINDOW, v6(0x5a00, 250))]) is not None
    assert len([k for k in lim._hits if k[0] == JOIN_WINDOW]) == 1  # noqa: SLF001


@pytest.mark.parametrize("name", NET_WINDOWS)
def test_ipv4_is_still_counted_by_the_24(name):
    lim = limiter(name)
    for _ in range(LIMIT):
        lim.fail(name, "192.0.2.0/24")
    assert lim.over(name, "192.0.2.0/24")
    assert not lim.over(name, "198.51.100.0/24"), "another /24 is another network"
    assert [k for k in lim._hits if k[0] == name] == [(name, "192.0.2.0/24")], "the key is the /24 itself, unchanged"  # noqa: SLF001


def test_many_64s_of_one_host_cannot_fill_the_limiters_table():
    lim = limiter("static_net")
    for sub in range(2000):
        lim.admit("static", [("static_net", v6(0x5a00, 1, sub % 256))])
        lim.admit("static", [("static_net", v6(0x5a00, 1 + sub // 256, sub % 256))])
    held = [k for k in lim._hits if k[0] == "static_net"]  # noqa: SLF001
    assert len(held) <= 8, "2,000 /64s of one /48 make a handful of series (one per /56), not 2,000"


# ---------------------------------------------------------------- through the gate

def test_the_page_window_counts_the_56(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, static_net=((60.0, 5),))
    codes = [g.public(peer(0x5a00, 1, sub)).get(f"/{PREFIX}/nothing{sub}").status_code for sub in range(5)]
    assert 429 not in codes
    assert g.public(peer(0x5a00, 1, 99)).get(f"/{PREFIX}/nothing-more").status_code == 429, "a sixth /64 of the same /56"
    assert g.public(peer(0x5a00, 2, 0)).get(f"/{PREFIX}/nothing-more").status_code != 429, "the neighbour household"
    assert g.public(peer(0x5b00, 0, 0)).get(f"/{PREFIX}/nothing-more").status_code != 429, "another /48"


def test_the_unknown_link_window_counts_the_56(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, unknown_link_net=((60.0, 3),))
    made_up = "Z" * len(g.link())
    codes = [g.public(peer(0x5a00, 1, sub)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": made_up}).status_code
             for sub in range(3)]
    assert codes == [404] * 3
    r = g.public(peer(0x5a00, 1, 77)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": made_up})
    assert r.status_code == 429, "every link request of the /56 waits, from a /64 it never used"
    neighbour = g.public(peer(0x5a00, 2, 0)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()})
    assert neighbour.status_code == 200, "the neighbour household is not held"


def test_the_link_read_window_counts_the_56(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_net=((60.0, 3),))
    link = g.link()
    codes = [g.public(peer(0x5a00, 1, sub)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code
             for sub in range(3)]
    assert codes == [200] * 3
    assert g.public(peer(0x5a00, 1, 77)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 429
    assert g.public(peer(0x5a00, 2, 0)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 200
    assert g.public(peer(0x5b00, 0, 0)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 200
