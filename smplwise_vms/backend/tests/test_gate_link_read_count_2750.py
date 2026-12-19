"""GATE-LINK-READ-COUNT (AT-GATE-LINK-READ-COUNT-1): the installation's building-link read window counts a read only once the link
was found, so invented links cannot exhaust it (docs/changes/GATE-JOIN-LINK-SHARE.md).

The behaviour was delivered in 2.73.0 by GATE-PUBLIC-HARDEN-2730: the edge counts the network's own read window and only READS the
installation's; the route counts the installation's once the link resolved - the first screen (`GET /<prefix>/api/building`) and the
download offer (`GET /<prefix>/api/app/release`). This file holds the row's three cases through the listener:

* a found link - counted once per read, on both routes, in one installation window;
* an unknown link (well-formed or malformed) - spends nothing of the installation's window; it still pays the caller's network
  (its unknown-link window, after which that network waits);
* a flood of unknown links at the default limits - more invented reads in one minute than the whole installation's window, from many
  networks: none is refused by the installation's window, the window holds none of them, and a resident of a fresh network still opens
  the first screen and the download offer.

Found by this row and fixed on its branch: the download offer's "slow down" (429) carried its wait in the body only; it now carries it
in `Retry-After` too, as the first screen's does (and as GATE-PUBLIC-HARDEN-2730 section 2 says).

Every number, name and address is invented (documentation ranges)."""
from __future__ import annotations

from dataclasses import replace

import pytest
from tenants_gate_world import PREFIX, build_gate

HEADER = "x-gate-building"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def flood_net(n: int) -> str:
    """A client address of its own /48 (one network for every window of the gate)."""
    return f"2001:db8:{0x6000 + n:x}::7"


def _read(g, peer: str, link: str, route: str = "building"):
    path = f"/{PREFIX}/api/building" if route == "building" else f"/{PREFIX}/api/app/release"
    return g.public(peer).get(path, headers={HEADER: link})


# ================================================================ a found link

def test_a_found_link_is_counted_once_per_read_on_both_routes(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_all=((60.0, 4),))
    link = g.link()
    codes = [_read(g, "192.0.2.1", link).status_code, _read(g, "198.51.100.1", link, "release").status_code,
             _read(g, "203.0.113.1", link).status_code, _read(g, "2001:db8:7000::1", link, "release").status_code]
    assert codes == [200] * 4, "four found reads fill a window of four - each counted once, not at the edge and again in the route"
    for route in ("building", "release"):  # the same "slow down" on both routes: the wait in the body and in Retry-After
        r = _read(g, "2001:db8:7001::1", link, route)
        assert r.status_code == 429 and r.json()["code"] == "rate_limited", (route, r.text)
        assert "retry-after" in r.headers and int(r.headers["retry-after"]) == r.json()["retry_after_s"] > 0, (route, dict(r.headers))
    g.clock.advance(61)
    assert _read(g, "2001:db8:7002::1", link).status_code == 200, "the window is a minute"


# ================================================================ an unknown link

def test_an_unknown_link_spends_nothing_of_the_installations_window(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_all=((60.0, 2),))
    link = g.link()
    made_up = "Q" * len(link)  # well-formed, not a link of this installation
    for n in range(10):
        assert _read(g, flood_net(n), made_up).status_code == 404
        assert _read(g, flood_net(n), made_up, "release").status_code == 404
        assert _read(g, flood_net(n), "short").status_code == 404, "a malformed link is the uniform 404 too"
    assert [_read(g, flood_net(100 + n), link).status_code for n in range(2)] == [200, 200], "the window is untouched"
    assert _read(g, flood_net(102), link).status_code == 429, "and it still counts found links"


def test_an_unknown_link_still_pays_the_callers_network(g):
    link = g.link()
    made_up = "Q" * len(link)
    one = "198.51.100.23"
    assert [_read(g, one, made_up).status_code for _ in range(20)] == [404] * 20
    r = _read(g, one, link)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0, "after its unknown-link limit that network waits, real link or not"
    r = _read(g, one, link, "release")
    assert r.status_code == 429 and r.json()["code"] == "rate_limited", "the download offer too"
    assert "retry-after" in r.headers and int(r.headers["retry-after"]) == r.json()["retry_after_s"] > 0, dict(r.headers)
    assert _read(g, "198.51.100.99", link).status_code == 429, "the whole /24"
    assert _read(g, "203.0.113.23", link).status_code == 200, "another network is not touched"
    g.clock.advance(61)
    assert _read(g, one, link).status_code == 200, "a minute later the network reads again"


# ================================================================ a flood of unknown links

def test_a_flood_of_unknown_links_never_exhausts_the_installations_window(g):
    fam = g.app.gate_family
    assert fam.gate.limits.link_read_all == ((60.0, 300),), "the default installation window"
    link = g.link()
    made_up = "Q" * len(link)
    codes: list[int] = []
    for n in range(30):  # 30 networks x 20 invented reads in one minute = 600, twice the installation's window
        cl = g.public(flood_net(n))
        for i in range(20):
            path = f"/{PREFIX}/api/app/release" if i % 4 == 0 else f"/{PREFIX}/api/building"
            codes.append(cl.get(path, headers={HEADER: made_up}).status_code)
    assert len(codes) == 600 and set(codes) == {404}, "every invented read is the uniform 404 - none is refused by the installation"
    r = _read(g, "203.0.113.50", link)
    assert r.status_code == 200 and r.json()["building"], "a resident of a fresh network opens the first screen"
    assert _read(g, "203.0.113.51", link, "release").status_code == 200, "and the download offer"
    assert _read(g, flood_net(0), link).status_code == 429, "a flooding network pays for its own flood (its unknown-link window)"
    # the installation's window holds the two found reads only: with room for exactly two more, two more pass and the next waits
    fam.gate.limits = replace(fam.gate.limits, link_read_all=((60.0, 4),))
    assert [_read(g, peer, link).status_code for peer in ("198.51.100.60", "192.0.2.61")] == [200, 200]
    assert _read(g, "2001:db8:7100::1", link).status_code == 429
