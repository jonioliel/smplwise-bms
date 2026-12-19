"""GATE-PUBLIC-HARDEN-2730: hardening of the residents' gate's public limits and of the administrator's join code
(docs/changes/GATE-PUBLIC-HARDEN-2730.md).

* GATE-JOIN-LINK-SHARE - one client network takes at most a share of a building's join window; IPv6 clients are counted by a wider
  prefix than their /64 for joining; the building's and the installation's join windows follow the per-network settings and are checked
  for consistency on every settings push; the health page tells when a building's or the installation's join window was full.
  GATE-JOIN-LIMITS-2730 changed the share's shape (two thirds of the building's hour) and the IPv6 prefix (/48); its own tests are in
  test_gate_join_limits_2730.py.
* GATE-LINK-READ-COUNT - the installation's building-link read window is counted only once the link was found (the edge reads it).
* GATE-JOIN-CODE-EDGES - the administrator's join code is spent only by the pairing that makes the device (a refusal after the match
  keeps it); the administrator is told when the number's pairing is paused or at its cap, instead of a code that cannot work.
* ADDON-OPTION-TEXT - the add-on option `tickets_public` is described as the public listener of the handler page AND the residents'
  page.

Every number, name and address is invented."""
from __future__ import annotations

import ipaddress
import json
from dataclasses import replace
from pathlib import Path

import pytest
from tenants_gate_world import API, PHONE_A, PREFIX, UNKNOWN, build_gate, net
from test_tenants_answers_a_2690 import _drain, _no_whatsapp, _refuse_whatsapp, join_code

ADDON = Path(__file__).resolve().parents[2]


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def v6(group: int, sub: int) -> str:
    """An address in the /64 number `sub` (0-255) of the /48 number `group`: one /48 holds 65,536 of these /64 networks."""
    return f"2001:db8:{group:x}:{sub:x}::7"


# ================================================================ GATE-JOIN-LINK-SHARE

def test_one_network_takes_at_most_a_share_of_a_buildings_join_window(g):
    link = g.link()
    one = g.public(net(200))
    codes = []
    for _round in range(3):
        codes += [g.start(UNKNOWN, one, link=link).status_code for _ in range(20)]
        g.clock.advance(601)
    assert codes == [200] * 40 + [429] * 20, "one network: two thirds of the building's hour (GATE-JOIN-LIMITS-2730), then it waits"
    r = g.start(PHONE_A, g.public(net(201)), link=link)
    assert r.status_code == 200, "a resident on another network of the same building still joins"
    assert g.start(UNKNOWN, g.public(net(202)), building="building_b").status_code == 200, "another building is not touched"


def test_ipv6_join_requests_are_counted_by_a_prefix_wider_than_the_64(g):
    link = g.link()
    codes = [g.start(UNKNOWN, g.public(v6(0x5a00, sub)), link=link).status_code for sub in range(20)]
    assert codes == [200] * 20
    r = g.start(UNKNOWN, g.public(v6(0x5a00, 200)), link=link)
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0, "another /64 of the same /48 is the same network for joining"
    assert g.start(UNKNOWN, g.public(v6(0x5b00, 0)), link=link).status_code == 200, "another /48 is another network"


def test_join_key_is_the_network_itself_for_ipv4_and_a_wider_prefix_for_ipv6():
    from smplwise.services.tenants import gate_limits

    assert gate_limits.join_key("192.0.2.0/24") == "192.0.2.0/24"
    assert gate_limits.join_key("unknown") == "unknown"
    wide = ipaddress.ip_network(gate_limits.join_key("2001:db8:5a00:17::/64"))
    assert wide.prefixlen == gate_limits.JOIN_V6_PREFIX < 64 and ipaddress.ip_network("2001:db8:5a00:17::/64").subnet_of(wide)


def test_the_join_windows_are_consistent_for_every_setting_in_range():
    """The consistency check of the join windows, over the whole range of the per-network settings: a network's ten-minute limit fits
    in its share of a building's window, the share is at most two thirds of the building's window (GATE-JOIN-LIMITS-2730), and one
    building's window is at most a fifth of the installation's."""
    from smplwise.services.tenants import gate_limits
    from smplwise.services.tenants import settings_doc as sd

    lo10, hi10 = sd.SCHEMA["gate.join_per_10min"].lo, sd.SCHEMA["gate.join_per_10min"].hi
    lod, hid = sd.SCHEMA["gate.join_per_day"].lo, sd.SCHEMA["gate.join_per_day"].hi
    for per_10 in range(lo10, hi10 + 1):
        for per_day in {max(lod, per_10), hid}:
            limits = replace(gate_limits.GateLimits(), **gate_limits.join_windows(per_10, per_day))
            assert gate_limits.join_problem(limits) is None, (per_10, per_day)
            share = max(n for _w, n in limits.start_link_net)
            building = limits.start_link[0][1]
            num, den = gate_limits.NET_SHARE
            assert per_10 <= share < building and share * den <= building * num
            assert building * gate_limits.LINK_SHARE <= limits.start_all[0][1]
    assert gate_limits.join_problem(gate_limits.GateLimits()) is None, "the defaults are the windows of the default settings"
    assert replace(gate_limits.GateLimits(), **gate_limits.join_windows(20, 100)) == gate_limits.GateLimits()
    bad = replace(gate_limits.GateLimits(), start_link_net=((3600.0, 60),))
    assert gate_limits.join_problem(bad) == "share_above_two_thirds"
    bad = replace(gate_limits.GateLimits(), start_all=((3600.0, 60),))
    assert gate_limits.join_problem(bad) == "building_above_fifth"
    bad = replace(gate_limits.GateLimits(), start_net=((600.0, 41), (86400.0, 100)))  # one above the default share (40)
    assert gate_limits.join_problem(bad) == "network_above_share"


def test_the_building_and_installation_windows_follow_the_network_setting(g):
    fam = g.app.gate_family
    assert fam.gate.limits.start_link == ((3600.0, 60),) and fam.gate.limits.start_link_net == ((3600.0, 40),)
    assert fam.gate.limits.start_all == ((3600.0, 300),)
    g.put_settings({"gate.join_per_10min": 50, "gate.join_per_day": 200})
    assert fam.gate.limits.start_net == ((600.0, 50), (86400.0, 200))
    assert fam.gate.limits.start_link == ((3600.0, 150),) and fam.gate.limits.start_link_net == ((3600.0, 100),)
    assert fam.gate.limits.start_all == ((3600.0, 750),)
    link = g.link()
    one = g.public(net(210))
    assert [g.start(UNKNOWN, one, link=link).status_code for _ in range(51)] == [200] * 50 + [429], \
        "a raised network limit is not cut by the building share"


def test_the_settings_refuse_a_set_whose_join_windows_are_inconsistent(g, monkeypatch):
    """The settings run the same consistency check before they save: a later change of the derivation that broke a rule is refused
    (and the gate keeps its windows)."""
    from smplwise.services.tenants import gate_limits

    real = gate_limits.join_windows
    monkeypatch.setattr(gate_limits, "join_windows", lambda a, b: {**real(a, b), "start_link_net": ((3600.0, 1000),)})
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": {"gate.join_per_10min": 30}})
    assert r.status_code == 422 and "gate.join_per_10min" in r.text, r.text


def test_health_tells_when_a_buildings_or_the_installations_join_window_was_full(g):
    from smplwise.i18n import localize
    from smplwise.services import health_report

    fam = g.app.gate_family
    with g.db.connection(mode="read") as conn:
        quiet = health_report.tenants_gate_networks_check(conn, family=fam)
    assert quiet["status"] == "ok" and quiet["meta"]["buildings_full"] == 0 and quiet["meta"]["installation_full"] is False
    fam.gate.limits = replace(fam.gate.limits, start_link=((3600.0, 4),), start_link_net=((3600.0, 2),), start_all=((3600.0, 20),))
    link = g.link()
    codes = [g.start(UNKNOWN, g.public(net(220 + n)), link=link).status_code for n in range(5)]
    assert codes == [200] * 4 + [429]
    with g.db.connection(mode="read") as conn:
        check = health_report.tenants_gate_networks_check(conn, family=fam)
    assert check["status"] == "warn" and check["meta"]["buildings_full"] == 1 and check["meta"]["installation_full"] is False
    assert check["meta"]["networks"] == 0, "no network reached its own limit"
    shown = json.dumps(localize(check, "he"), ensure_ascii=False)
    assert "בניין" in shown and link not in shown and "2001:db8" not in shown, "a count only - never a link or an address"
    assert "building" in json.dumps(localize(check, "en"))
    fam.gate.limits = replace(fam.gate.limits, start_link=((3600.0, 60),), start_link_net=((3600.0, 40),), start_all=((3600.0, 5),))
    link_b = g.link("building_b")
    codes = [g.start(UNKNOWN, g.public(net(230 + n)), link=link_b).status_code for n in range(2)]
    assert codes == [200, 429]
    with g.db.connection(mode="read") as conn:
        check = health_report.tenants_gate_networks_check(conn, family=fam)
    assert check["meta"]["installation_full"] is True and check["status"] == "warn"
    g.clock.advance(86401)
    with g.db.connection(mode="read") as conn:
        later = health_report.tenants_gate_networks_check(conn, family=fam)
    assert later["meta"]["buildings_full"] == 0 and later["meta"]["installation_full"] is False, "the last 24 hours"


# ================================================================ GATE-LINK-READ-COUNT

def test_unknown_links_never_spend_the_installations_link_read_window(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_all=((60.0, 5),))
    made_up = "Z" * len(g.link())
    for n in range(8):
        r = g.public(net(300 + n)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": made_up})
        assert r.status_code == 404
        r = g.public(net(320 + n)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": made_up})
        assert r.status_code == 404
    link = g.link()
    r = g.public(net(340)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link})
    assert r.status_code == 200, "the first screen still opens"
    r = g.public(net(341)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": link})
    assert r.status_code == 200, "the download offer still answers"


def test_a_found_link_still_counts_in_the_installations_link_read_window(g):
    fam = g.app.gate_family
    fam.gate.limits = replace(fam.gate.limits, link_read_all=((60.0, 3),))
    link = g.link()
    codes = [g.public(net(350 + n)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code for n in range(3)]
    assert codes == [200, 200, 200]
    r = g.public(net(360)).get(f"/{PREFIX}/api/building", headers={"x-gate-building": link})
    assert r.status_code == 429 and r.json()["code"] == "rate_limited" and int(r.headers["retry-after"]) > 0
    r = g.public(net(361)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": link})
    assert r.status_code == 429


# ================================================================ GATE-JOIN-CODE-EDGES

def test_a_refusal_after_the_match_keeps_the_join_code_browser_off(g):
    card = _refuse_whatsapp(g)
    code = join_code(g, card["id"]).json()["code"]
    _no_whatsapp(g)
    g.put_settings(switches={"gate_browser": False})
    cl = g.public(net(400))
    r = g.start(PHONE_A, cl)
    _drain()
    v = g.verify(r.json()["attempt"], code, cl)
    assert v.status_code == 403 and v.json()["code"] == "browser_off"
    assert g.rows("SELECT used_at FROM tenant_join_codes")[0]["used_at"] is None, "the code is spent only by a pairing that made a device"
    g.put_settings(switches={"gate_browser": True})
    g.clock.advance(61)
    r = g.start(PHONE_A, cl)
    _drain()
    v = g.verify(r.json()["attempt"], code, cl)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text
    assert g.rows("SELECT used_at FROM tenant_join_codes")[0]["used_at"], "now it is used"


def test_a_refusal_after_the_match_keeps_the_join_code_device_limit(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    g.put_settings({"pairing.devices_per_phone": 1, "pairing.at_limit": "refuse"})
    first = join_code(g, card["id"]).json()["code"]
    cl = g.public(net(410))
    r = g.start(PHONE_A, cl)
    _drain()
    v = g.verify(r.json()["attempt"], first, cl)
    assert v.status_code == 200, v.text
    device = v.json()["device_id"]
    r = join_code(g, card["id"])
    assert r.status_code == 200, "the number's one-a-minute cap right after a try does not refuse a code (it ends at once)"
    second = r.json()["code"]
    g.clock.advance(61)
    other = g.public(net(411))
    r = g.start(PHONE_A, other)
    _drain()
    v = g.verify(r.json()["attempt"], second, other)
    assert v.status_code == 409 and v.json()["code"] == "device_limit"
    live = g.rows("SELECT id FROM tenant_join_codes WHERE used_at IS NULL AND replaced_at IS NULL")
    assert len(live) == 1, "refused at the device limit: the second code is kept"
    assert g.c.delete(f"{API}/tenants/devices/{device}").status_code == 200
    g.clock.advance(61)
    r = g.start(PHONE_A, other)
    _drain()
    v = g.verify(r.json()["attempt"], second, other)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text


def _pause(g, phone: str) -> None:
    """Three attempts of the number end with five wrong tries each (the number's pause)."""
    bad = g.public(net(420))
    for _ in range(3):
        g.clock.advance(61)
        r = g.start(phone, bad)
        _drain()
        for _ in range(5):
            g.verify(r.json()["attempt"], "000000", bad)
    _drain()


def test_the_administrator_is_told_when_the_number_is_paused(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A)
    assert g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["pairing"]["paused"] is True
    r = join_code(g, card["id"])
    assert r.status_code == 409 and r.json()["code"] == "tenants_join_code_paused", r.text
    assert r.json()["details"]["until"], "when it ends"
    assert "מושהה" in r.json()["user_message"]
    assert not g.rows("SELECT id FROM tenant_join_codes"), "no code that cannot work is made"
    from smplwise.services.tenants.text import join_msg

    assert "paused" in join_msg("paused", until="10:00").render("en")
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/pairing/resume", json={}).status_code == 200
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    g.clock.advance(61)
    cl = g.public(net(421))
    s = g.start(PHONE_A, cl)
    _drain()
    v = g.verify(s.json()["attempt"], r.json()["code"], cl)
    assert v.status_code == 200, v.text


def test_the_administrator_is_told_when_the_number_is_at_its_cap(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    cl = g.public(net(430))
    for _ in range(3):  # the resident's own tries: three starts in an hour, no code leaves (the number refused WhatsApp)
        g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    r = join_code(g, card["id"])
    assert r.status_code == 409 and r.json()["code"] == "tenants_join_code_paused", r.text
    assert not g.rows("SELECT id FROM tenant_join_codes")
    g.clock.advance(3600)
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    s = g.start(PHONE_A, cl)
    _drain()
    assert g.verify(s.json()["attempt"], r.json()["code"], cl).status_code == 200


def test_a_paused_check_spends_no_reveal(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    g.put_settings({"privacy.phone_search_per_minute": 1})
    _pause(g, PHONE_A)
    assert [join_code(g, card["id"]).status_code for _ in range(3)] == [409, 409, 409]
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/phone/reveal", json={}).status_code == 200, "the reveal window is untouched"


# ================================================================ ADDON-OPTION-TEXT

def test_the_tickets_public_option_names_the_residents_page():
    import yaml

    cfg = yaml.safe_load((ADDON / "config.yaml").read_text(encoding="utf-8"))
    port = cfg["ports_description"]["18093/tcp"]
    assert "tickets" in port and "residents" in port and "tickets_public" in port
    lines = (ADDON / "config.yaml").read_text(encoding="utf-8").splitlines()
    at = lines.index("  tickets_public: false")
    above = []
    for ln in reversed(lines[:at]):
        if not ln.lstrip().startswith("#"):
            break
        above.append(ln)
    assert "residents" in " ".join(above), "the comment above the option names the residents' page"
    first = next(i for i, ln in enumerate(lines) if ln.startswith("# CR-038:"))
    last = next(i for i in range(first, len(lines)) if "`tickets_public`" in lines[i])
    assert "residents" in " ".join(lines[first:last + 1]), "the comment of the listener's port names the residents' page"
    for doc, word in (("DOCS.md", "residents' page"), ("DOCS_HE.md", "דף הדיירים")):
        text = (ADDON / doc).read_text(encoding="utf-8")
        bullet = text[text.index("`tickets_public` ("):]
        bullet = bullet[: bullet.index("\n   - `")]
        assert word in bullet, doc
