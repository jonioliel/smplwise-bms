"""TENANTS-ANSWERS-A-2690: the owner's answers of 16.12 for the gate, the app link, WhatsApp and the residents' page
(docs/changes/TENANTS-ANSWERS-A-2690.md). For every new setting: the default, the range, and that a change takes effect.

Q5 join limits per client network (settings, wider defaults, the health counter) - Q6 the install invitation needs marketing consent
on a commercial or mixed site - Q17 a resident's WhatsApp to the management is off by default, the opt-out word is never stopped -
Q18 invitations per card per day - Q19 sending again to those who did not install - Q34 the page name - Q35 the first screen (our
logo, the developer's logo, the site name) - Q48 WhatsApp reminders - Q55 the tracking table - Q56 phones waiting for approval -
Q57 the request timeouts - Q58 the administrator's one-time join code for a number that refused WhatsApp - Q2 no resident ever sees
another resident's number on any gate route.

Every number, name and address is invented."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path
from typing import Any

import pytest
from tenants_gate_world import API, BASE, PHONE_A, PHONE_B, PHONE_C, PREFIX, UNKNOWN, build_gate, crid, net


SETTINGS = f"{API}/tenants/settings"
PHONE_D = "050-000-0104"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def put_raw(g, values: dict[str, Any]):
    rev = g.c.get(SETTINGS).json()["revision"]
    return g.c.put(SETTINGS, json={"revision": rev, "values": values})


def values(g) -> dict[str, Any]:
    r = g.c.get(SETTINGS)
    assert r.status_code == 200, r.text
    return r.json()["values"]


# ================================================================ the settings: defaults, ranges, owners

INTS = {  # key: (default, lowest, highest, owner)
    "gate.join_per_10min": (20, 5, 200, "sys"),
    "gate.join_per_day": (100, 20, 2000, "sys"),
    "gate.tracking_size": (20000, 5000, 200000, "sys"),
    "gate.request_ms": (3000, 2000, 10000, "sys"),
    "gate.slow_request_ms": (1500, 1000, 5000, "sys"),
    "gate.upload_s": (30, 10, 120, "sys"),
    "pairing.pending_max": (3, 1, 20, "mgmt"),
    "invite.per_card_day": (1, 1, 10, "mgmt"),
    # Q17: these two already existed (row WA); they stay settings with the question's ranges
    "messages.whatsapp_ceiling_pct": (70, 20, 75, "sys"),
    "pairing.code_allowance_day": (120, 10, 1000, "sys"),
}
BOOLS = {"messages.whatsapp_inbound": False, "messages.whatsapp_reminders": False, "invite.resend": True, "page.show_our_logo": True,
         "page.show_developer_logo": True, "page.show_site_name": True}


def test_every_new_setting_has_its_default_range_and_owner(g):
    now = values(g)
    schema = {r["key"]: r for r in g.c.get(SETTINGS).json()["schema"]}
    for key, (default, lo, hi, who) in INTS.items():
        assert now[key] == default, key
        assert (schema[key]["min"], schema[key]["max"], schema[key]["who"]) == (lo, hi, who), key
        for bad in (lo - 1, hi + 1):
            if bad == 0 and schema[key]["zero_ok"]:
                continue
            r = put_raw(g, {key: bad})
            assert r.status_code == 422, (key, bad, r.text)
    for key, default in BOOLS.items():
        assert now[key] is default and schema[key]["type"] == "bool", key
        assert put_raw(g, {key: "yes"}).status_code == 422, key
    assert now["gate.tracking_full"] == "shared_slow" and schema["gate.tracking_full"]["choices"] == ["shared_slow", "drop_oldest"]
    assert put_raw(g, {"gate.tracking_full": "forget"}).status_code == 422
    assert now["page.name"] == "" and schema["page.name"]["type"] == "text" and schema["page.name"]["max_len"] == 40
    assert put_raw(g, {"page.name": "x" * 41}).status_code == 422
    assert put_raw(g, {"page.name": "{x}"}).status_code == 422


def test_the_settings_take_their_lowest_and_highest_values(g):
    lows = {k: lo for k, (_d, lo, _h, _w) in INTS.items()}
    g.put_settings(lows)
    assert {k: values(g)[k] for k in lows} == lows
    highs = {k: hi for k, (_d, _l, hi, _w) in INTS.items()}
    g.put_settings(highs)
    assert {k: values(g)[k] for k in highs} == highs


def test_cross_rules_of_the_gate_settings(g):
    r = put_raw(g, {"gate.join_per_10min": 50, "gate.join_per_day": 40})
    assert r.status_code == 422 and "gate.join_per_day" in r.text, "a day holds at least ten minutes"
    r = put_raw(g, {"gate.slow_request_ms": 4000, "gate.request_ms": 3000})
    assert r.status_code == 422 and "gate.slow_request_ms" in r.text, "a slow network never waits longer than a normal one"


def test_a_management_holder_cannot_change_a_system_key(g):
    mgr = g.bind("omer", "tenants_manager")
    rev = g.c.get(SETTINGS).json()["revision"]
    r = g.c.put(SETTINGS, json={"revision": rev, "values": {"gate.join_per_10min": 30}}, headers=mgr)
    assert r.status_code == 403
    r = g.c.put(SETTINGS, json={"revision": rev, "values": {"invite.per_card_day": 2}}, headers=mgr)
    assert r.status_code == 200, r.text


# ================================================================ Q5: join limits per client network, and the health counter

def test_q5_join_limit_per_network_is_wider_by_default(g):
    link = g.link()
    cl = g.public(net(70))
    codes = [g.start(UNKNOWN, cl, link=link).status_code for _ in range(21)]
    assert codes == [200] * 20 + [429], "20 join requests in ten minutes from one network, the 21st waits"


def test_q5_the_join_limit_follows_the_setting(g):
    g.put_settings({"gate.join_per_10min": 5, "gate.join_per_day": 20})
    link = g.link()
    cl = g.public(net(71))
    assert [g.start(UNKNOWN, cl, link=link).status_code for _ in range(6)] == [200] * 5 + [429]
    g.put_settings({"gate.join_per_10min": 8, "gate.join_per_day": 20})
    other = g.public(net(72))
    assert [g.start(UNKNOWN, other, link=link).status_code for _ in range(9)] == [200] * 8 + [429]
    # the day: 20 a day, ten minutes apart
    day = g.public(net(73))
    out = []
    for _ in range(21):
        out.append(g.start(UNKNOWN, day, link=link).status_code)
        g.clock.advance(601)
    assert out == [200] * 20 + [429]


def test_q5_health_counts_networks_that_reached_the_join_limit(g):
    from smplwise.services import health_report

    fam = g.app.gate_family
    with g.db.connection(mode="read") as conn:
        quiet = health_report.tenants_gate_networks_check(conn, family=fam)
    assert quiet["status"] == "ok" and quiet["meta"]["networks"] == 0
    g.put_settings({"gate.join_per_10min": 5, "gate.join_per_day": 20})
    link = g.link()
    for n in (80, 81):
        cl = g.public(net(n))
        for _ in range(6):
            g.start(UNKNOWN, cl, link=link)
    with g.db.connection(mode="read") as conn:
        check = health_report.tenants_gate_networks_check(conn, family=fam)
    assert check["status"] == "warn" and check["meta"]["networks"] == 2
    from smplwise.i18n import localize

    shown = json.dumps(localize(check, "he"), ensure_ascii=False)
    assert "2 רשתות" in shown and "2001:db8" not in shown, "a count only - never an address"
    g.clock.advance(86401)
    with g.db.connection(mode="read") as conn:
        assert health_report.tenants_gate_networks_check(conn, family=fam)["meta"]["networks"] == 0, "the last 24 hours"


def test_q5_no_health_line_while_the_module_is_off(g):
    from smplwise.services import health_report
    from tenants_gate_world import set_switch

    set_switch(g.db, "tenants.enabled", False)
    with g.db.connection(mode="read") as conn:
        assert health_report.tenants_gate_networks_check(conn, family=g.app.gate_family) is None


# ================================================================ Q55: the tracking table

def test_q55_tracking_table_size_and_behaviour_follow_the_settings(g):
    from smplwise.services.tenants import gate_limits

    fam = g.app.gate_family
    assert fam.gate.limits.max_keys == 20000 and fam.gate.limits.when_full == "shared_slow"
    g.put_settings({"gate.tracking_size": 5000, "gate.tracking_full": "drop_oldest"})
    assert fam.gate.limits.max_keys == 5000 and fam.gate.limits.when_full == "drop_oldest"
    assert fam.gate.limits.start_net == ((600.0, 20), (86400.0, 100)), "the other limits are kept"
    assert gate_limits.GateLimits().max_keys == 20000


def test_q55_full_table_shared_slow_keeps_every_live_window():
    from smplwise.services.tenants.gate_limits import OVERFLOW, GateLimiter, GateLimits

    t = [1000.0]
    lim = GateLimiter(lambda: t[0], GateLimits(max_keys=10))
    for i in range(10):
        assert lim.admit("static", [("static_net", f"n{i}")]) is None
    assert lim.admit("static", [("static_net", "newcomer")]) is None
    assert ("static_net", "newcomer") not in lim._hits and ("static_net", OVERFLOW) in lim._fixed, "the shared slow series"
    assert ("static_net", "n0") in lim._hits, "nothing live is forgotten"


def test_q55_full_table_drop_oldest_forgets_the_least_recent_series():
    from smplwise.services.tenants.gate_limits import GateLimiter, GateLimits

    t = [1000.0]
    lim = GateLimiter(lambda: t[0], GateLimits(max_keys=10, when_full="drop_oldest"))
    for i in range(10):
        assert lim.admit("static", [("static_net", f"n{i}")]) is None
    assert lim.admit("static", [("static_net", "newcomer")]) is None
    assert ("static_net", "newcomer") in lim._hits and ("static_net", "n0") not in lim._hits
    assert len(lim._hits) == 10


def test_q55_the_default_size_holds_a_complex_of_a_thousand_residents():
    """1,000 residents x 2 phones x 2 networks (home Wi-Fi and cellular) = 4,000 live per-network series of the long join window,
    which may take a quarter of the table (LONG_SHARE): 20,000 / 4 = 5,000 >= 4,000; the short windows of the same phones fit the rest."""
    from smplwise.services.tenants.gate_limits import LONG_SHARE, GateLimits

    residents, phones, networks = 1000, 2, 2
    assert GateLimits().max_keys // LONG_SHARE >= residents * phones * networks


# ================================================================ Q57: the request timeouts

def test_q57_timeouts_reach_the_page_and_the_gate(g):
    from smplwise.services.tenants import gate_app

    from smplwise.wire.tenants_resident import ResidentBuilding

    r = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()})
    assert r.status_code == 200, r.text
    assert r.json()["timeouts"] == {"request_ms": 3000, "slow_ms": 1500, "upload_ms": 30000}
    ResidentBuilding.model_validate(r.json())  # the generated page type, key for key
    fam = g.app.gate_family
    assert fam.deadlines(upload=False, slow=False) == (gate_app.DEADLINE_S, gate_app.IDLE_S)
    assert fam.deadlines(upload=False, slow=True) == (gate_app.PENALTY_DEADLINE_S, gate_app.PENALTY_IDLE_S)
    assert fam.deadlines(upload=True, slow=False) == (gate_app.MULTIPART_DEADLINE_S, gate_app.MULTIPART_IDLE_S)
    g.put_settings({"gate.request_ms": 6000, "gate.slow_request_ms": 3000, "gate.upload_s": 60})
    assert fam.deadlines(upload=False, slow=False) == (6.0, 4.0)
    assert fam.deadlines(upload=False, slow=True) == (3.0, 2.0)
    assert fam.deadlines(upload=True, slow=False) == (60.0, 10.0)
    r = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()})
    assert r.json()["timeouts"] == {"request_ms": 6000, "slow_ms": 3000, "upload_ms": 60000}
    p = g.pair(PHONE_A)
    g.session(p)
    assert g.get(p, "/api/me").json()["timeouts"] == {"request_ms": 6000, "slow_ms": 3000, "upload_ms": 60000}


def test_q57_a_short_setting_cuts_a_slow_body(g, monkeypatch):
    """The read deadline of a JSON body follows `gate.request_ms` (the module constants are the defaults it scales)."""
    import asyncio

    from smplwise.services.tenants import gate_app

    fam = g.app.gate_family
    monkeypatch.setattr(gate_app, "DEADLINE_S", 0.2)
    monkeypatch.setattr(gate_app, "IDLE_S", 0.2)
    assert fam.deadlines(upload=False, slow=False) == (0.2, 0.2)
    g.put_settings({"gate.request_ms": 6000})
    assert fam.deadlines(upload=False, slow=False) == (0.4, 0.4), "twice the default, twice the wait"
    assert asyncio  # the end-to-end slow body is covered by test_tenants_gate_attacks_2690 (it patches the same constants)


# ================================================================ Q34 / Q35: the first screen

def test_q34_q35_first_screen_defaults(g):
    r = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()})
    body = r.json()
    assert body["page_name"] == "" and body["show_site_name"] is True
    assert body["logos"] == {"ours": True, "developer": None}, "no developer logo uploaded yet"
    text = r.text
    for card in g.cards.values():
        assert card["name"] not in text


def _upload_logo(g, png: bytes | None = None) -> str:
    from smplwise.services import brand_assets as ba

    data = png or _png()
    with g.db.connection() as conn:
        ba.put(conn, "light", ba.normalise(data), "test")
    with g.db.connection(mode="read") as conn:
        return ba.logo_files(conn)["light"]


def _png() -> bytes:
    import io

    from PIL import Image

    im = Image.new("RGBA", (320, 80), (14, 48, 84, 255))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def test_q35_the_developer_logo_through_the_gate(g):
    name = _upload_logo(g)
    assert re.fullmatch(r"[0-9a-f]{16}\.png", name)
    face = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).json()
    assert face["logos"]["developer"] == name
    r = g.public(net(90)).get(f"/{PREFIX}/logo/{name}")
    assert r.status_code == 200 and r.headers["content-type"] == "image/png" and r.content[:4] == b"\x89PNG"
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert "img-src 'self'" in r.headers.get("content-security-policy", "")
    # a stamp that is not the stored one, a malformed name, another kind: the uniform 404
    for bad in ("0123456789abcdef.png", name.replace(".png", ".svg"), "../brand.png", "x.png"):
        assert g.public(net(91)).get(f"/{PREFIX}/logo/{bad}").status_code == 404, bad
    g.put_settings({"page.show_developer_logo": False})
    face = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).json()
    assert face["logos"]["developer"] is None
    assert g.public(net(92)).get(f"/{PREFIX}/logo/{name}").status_code == 404, "switched off: not served"


def test_q34_q35_the_settings_change_the_first_screen(g):
    g.put_settings({"page.name": "קהילת הדקל", "page.show_our_logo": False, "page.show_site_name": False})
    face = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).json()
    assert face["page_name"] == "קהילת הדקל" and face["logos"]["ours"] is False and face["show_site_name"] is False
    assert face["organization"] == "", "the site name is not sent when it is switched off"


def test_q35_the_logo_route_is_in_the_closed_table(g):
    table = g.app.gate_family.route_table()
    assert ("GET", "/r/logo/{name}", "page") in table


# ================================================================ Q56: phones waiting for approval

def _approval_world(g):
    g.put_settings({"pairing.approval": True, "pairing.devices_per_phone": 1})
    first = g.pair(PHONE_A)
    assert first["state"] == "active"
    return first


def _again(g, n: int) -> dict[str, Any]:
    """Another phone of Dana's number: the management lifts the number's code caps first (three codes an hour)."""
    r = g.c.post(f"{API}/tenants/cards/{g.cards['דנה לוי']['id']}/pairing/resume")
    assert r.status_code == 200, r.text
    return g.pair(PHONE_A, client=g.public(net(n)))


def _refused_newcomer(g, n: int):
    g.c.post(f"{API}/tenants/cards/{g.cards['דנה לוי']['id']}/pairing/resume")
    g.clock.advance(61)
    r = g.start(PHONE_A, g.public(net(n)))
    return g.verify(r.json()["attempt"], g.code_for(PHONE_A), g.public(net(n)))


def test_q56_default_waiting_cap_is_the_device_limit_but_at_least_three(g):
    _approval_world(g)
    assert [_again(g, 100 + i)["state"] for i in range(3)] == ["pending_approval"] * 3
    v = _refused_newcomer(g, 110)
    assert v.status_code == 409 and v.json()["code"] == "device_limit"


def test_q56_the_waiting_cap_follows_the_setting_and_zero_is_no_limit(g):
    _approval_world(g)
    g.put_settings({"pairing.pending_max": 1})
    assert _again(g, 120)["state"] == "pending_approval"
    v = _refused_newcomer(g, 121)
    assert v.status_code == 409 and v.json()["code"] == "device_limit"
    g.put_settings({"pairing.pending_max": 0})
    assert [_again(g, 130 + i)["state"] for i in range(4)] == ["pending_approval"] * 4, "0 = no limit"


def test_q56_waiting_cap_function():
    from smplwise.services.tenants import gate_devices

    assert gate_devices.waiting_cap(2) == 3 and gate_devices.waiting_cap(5) == 5
    assert gate_devices.waiting_cap(2, 6) == 6 and gate_devices.waiting_cap(2, 1) == 2
    assert gate_devices.waiting_cap(2, 0) is None


# ================================================================ Q6 / Q18 / Q19: the app invitation

@pytest.fixture()
def lw(settings, monkeypatch, tmp_path):
    """The link world of test_tenants_link_2690 (its package, its page bundle, the public address): Dana (A-5) and Dafna (A-5) consent
    to WhatsApp; Eli did not answer."""
    from test_tenants_link_2690 import TEST_PIN, set_base_url, stage

    from smplwise.services.tenants import app_release, link_send, wa

    app_release.reset_cache_for_tests()
    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", TEST_PIN)
    world = build_gate(settings, monkeypatch)
    monkeypatch.setattr(wa, "estimate", lambda conn, count, **kw: {"count": int(count), "mapped": True, "minutes": int(count)})
    folder = tmp_path / "downloads"
    stage(folder)
    monkeypatch.setattr(app_release, "DOWNLOADS_DIR", folder)
    page = tmp_path / "www-resident"
    page.mkdir()
    (page / "index.html").write_text("<!doctype html><title>Arx</title>", encoding="utf-8")
    monkeypatch.setattr(link_send, "PAGE_DIR", page)
    set_base_url(world, BASE)
    link_send.reset_for_tests()
    dana = world.cards["דנה לוי"]
    world.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "wa_consent": "yes"})
    world.card_now("דנה לוי")
    world.card("a5", "דפנה רון", PHONE_D, wa_consent="yes", marketing_consent="yes")
    yield world
    app_release.reset_cache_for_tests()


def lpreview(g, **body) -> dict[str, Any]:
    r = g.c.post(f"{API}/tenants/link/send/preview", json=body if "card_id" in body else {"building_id": g.ids["building"], **body})
    assert r.status_code == 200, r.text
    return r.json()


def lsend(g, **body) -> dict[str, Any]:
    p = lpreview(g, **body)
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"], **body})
    assert r.status_code == 200, r.text
    return r.json()


def people(p: dict[str, Any], group: str) -> set[str]:
    return {x["name"] for x in p[group]}


def reasons(p: dict[str, Any]) -> dict[str, set[str]]:
    return {c["reason"]: {x["name"] for x in c["people"]} for c in p["cannot"]}


def test_q6_residential_site_needs_no_marketing_consent(lw):
    p = lpreview(lw)
    assert people(p, "gets") == {"דנה לוי", "דפנה רון"}
    lsend(lw)
    assert {m.publishing for m in lw.wa.messages} == {False}, "no change for a residential site"


@pytest.mark.parametrize("kind", ["commercial", "mixed"])
def test_q6_commercial_or_mixed_site_needs_marketing_consent(lw, kind):
    lw.put_settings({"site.kind": kind})
    p = lpreview(lw)
    assert people(p, "gets") == {"דפנה רון"}
    assert reasons(p)["marketing_consent"] == {"דנה לוי"}, "the reason is live, also in the send preview"
    lsend(lw)
    assert [m.card_id for m in lw.wa.messages] == [lw.cards["דפנה רון"]["id"]]
    assert lw.wa.messages[0].publishing is True, "sent as a publishing message: the opt-out line and the consent check at the send"


def test_q18_invitations_per_card_per_day(lw, monkeypatch):
    from smplwise.services.tenants import link_send

    lsend(lw)
    assert reasons(lpreview(lw))["sent_recently"] == {"דנה לוי", "דפנה רון"}, "default: one a day"
    lw.put_settings({"invite.per_card_day": 2})
    p = lpreview(lw)
    assert people(p, "again") == {"דנה לוי", "דפנה רון"} and "sent_recently" not in reasons(p)
    lsend(lw)
    assert reasons(lpreview(lw))["sent_recently"] == {"דנה לוי", "דפנה רון"}, "the second of the day was the last"
    monkeypatch.setattr(link_send, "_now", lambda: dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=2))
    assert "sent_recently" not in reasons(lpreview(lw))


def test_q19_sending_again_follows_the_setting(lw, monkeypatch):
    from smplwise.services.tenants import link_send

    lsend(lw)
    monkeypatch.setattr(link_send, "_now", lambda: dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=2))
    p = lpreview(lw)
    assert people(p, "again") == {"דנה לוי", "דפנה רון"} and p["recipients"] == 2 and p["again_sends"] is True
    lw.put_settings({"invite.resend": False})
    p = lpreview(lw)
    assert people(p, "again") == {"דנה לוי", "דפנה רון"}, "still listed"
    assert p["recipients"] == 0 and p["again_sends"] is False, "but not sent again"
    p = lpreview(lw, card_id=lw.cards["דנה לוי"]["id"])
    assert p["recipients"] == 1, "the card's own key sends it again on purpose"


# ================================================================ Q48: WhatsApp reminders

def test_q48_reminders_by_whatsapp_are_off_by_default_and_a_setting(g, monkeypatch):
    from test_tenants_messages_2690 import MSG, map_whatsapp, send

    from smplwise.services import messaging_accounts as ma

    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))
    eli = g.card_now("אלי מזרחי")
    r = g.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"], "wa_consent": "yes"})
    assert r.status_code == 200, r.text
    map_whatsapp(g)
    m = send(g)["message"]
    assert g.cards["אלי מזרחי"]["id"] in {x.card_id for x in g.wa.messages}
    rp = g.c.post(f"{MSG}/{m['id']}/remind/preview", json={}).json()
    assert rp["by_whatsapp"] == 0, "default: no reminder by WhatsApp"
    g.put_settings({"messages.whatsapp_reminders": True})
    rp = g.c.post(f"{MSG}/{m['id']}/remind/preview", json={}).json()
    assert rp["by_whatsapp"] >= 1
    before = len(g.wa.messages)
    r = g.c.post(f"{MSG}/{m['id']}/remind", json={"revision": m["revision"], "token": rp["token"]})
    assert r.status_code == 200, r.text
    assert any(x.card_id == g.cards["אלי מזרחי"]["id"] for x in g.wa.messages[before:])
    m2 = r.json()["message"]
    rp = g.c.post(f"{MSG}/{m['id']}/remind/preview", json={}).json()
    assert rp["by_whatsapp"] == 0, "at most two WhatsApp messages per message (the message and one reminder)"
    assert m2


# ================================================================ Q17: a resident's WhatsApp to the management

def test_q17_resident_inbound_decision(g):
    from smplwise.services.tenants import wa

    with g.db.connection(mode="read") as conn:
        assert wa.resident_inbound(conn, "972500000101", "המעלית תקועה") == "off", "default: a resident cannot reach the management"
        assert wa.resident_inbound(conn, "972500000101", "הסר") == "opt_out", "the opt-out word is never stopped"
        assert wa.resident_inbound(conn, "972500000101", " STOP ") == "opt_out"
        assert wa.resident_inbound(conn, "972500000999", "שלום") == "not_resident"
        assert wa.resident_inbound(conn, None, "שלום") == "not_resident"
    g.put_settings({"messages.whatsapp_inbound": True})
    with g.db.connection(mode="read") as conn:
        assert wa.resident_inbound(conn, "972500000101", "המעלית תקועה") == "allowed"


def test_q17_by_default_a_resident_message_opens_no_inquiry(g):
    from tickets_world import MAINT

    from smplwise.services.tickets import access as tickets_access
    from smplwise.services.tickets import intake, messaging
    from smplwise.services.tickets.keyring import KEYS

    assert g.c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200
    doc = g.c.get(f"{API}/tickets/settings").json()
    r = g.c.put(f"{API}/tickets/settings", json={"revision": doc["revision"], "intake": {"enabled": True, "whatsapp": True,
                                                                                           "default_department": MAINT}})
    assert r.status_code == 200, r.text
    r = g.c.post(f"{API}/tickets/intake/known", json={"display_name": "דנה לוי", "phone": "0500000101", "org": "דירה 5"})
    assert r.status_code in (200, 201), r.text
    now = dt.datetime(2026, 12, 16, 9, 0, tzinfo=dt.timezone.utc)

    def accept(digits: str, text: str) -> tuple[str, str | None]:
        _kid, key = KEYS.current(create=True)
        with g.db.connection() as conn:
            assert tickets_access.module_on(conn)
            return intake.accept(conn, key=key, digits=digits, content=text, account_key=None, now=now, rt=messaging.RUNTIME)

    assert accept("972500000101", "המעלית תקועה בקומה 3") == ("intake_resident_off", None)
    assert g.rows("SELECT COUNT(*) AS n FROM ticket_intake_drafts")[0]["n"] == 0, "no inquiry by default"
    assert accept("972500000102", "שלום") == ("intake_resident_off", None), "an unlisted resident gets no reply either"
    assert g.rows("SELECT COUNT(*) AS n FROM ticket_intake_unlisted")[0]["n"] == 0
    reason, _draft = accept("972500000101", "הסר")
    assert reason != "intake_resident_off", "the opt-out word is not stopped by this check"
    g.put_settings({"messages.whatsapp_inbound": True})
    reason, draft = accept("972500000101", "המים חמים מדי בדירה")
    assert reason in ("intake_draft", "intake_coalesced") and draft, "turned on: handled as usual"
    assert doc


# ================================================================ Q58: the administrator's one-time join code

def _refuse_whatsapp(g, name: str = "דנה לוי") -> dict[str, Any]:
    assert g.app.gate_family is not None  # the gate (and its clock) exist before the code is made, as on a running site
    card = g.card_now(name)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "wa_consent": "no"})
    assert r.status_code == 200, r.text
    return g.card_now(name)


def join_code(g, card_id: str, headers: dict | None = None):
    return g.c.post(f"{API}/tenants/cards/{card_id}/join-code", json={}, headers=headers or {})


def test_q58_only_the_system_administrator_produces_a_join_code(g):
    card = _refuse_whatsapp(g)
    mgr = g.bind("omer", "tenants_manager")
    assert join_code(g, card["id"], mgr).status_code == 403
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    body = r.json()
    assert re.fullmatch(r"\d{6}", body["code"]) and body["minutes"] == 30 and body["expires_at"]
    eli = g.cards["אלי מזרחי"]
    r = join_code(g, eli["id"])
    assert r.status_code == 409 and r.json()["code"] == "tenants_join_code_not_needed", "only for a number that refused WhatsApp"


def test_q58_the_code_is_stored_hashed_logged_and_never_sent_by_whatsapp(g):
    card = _refuse_whatsapp(g)
    sent_before = len(g.wa.codes) + len(g.wa.messages)
    code = join_code(g, card["id"]).json()["code"]
    rows = g.rows("SELECT * FROM tenant_join_codes")
    assert len(rows) == 1 and code not in json.dumps(rows), "never stored in plain text"
    assert rows[0]["code_hash"] and rows[0]["created_by"] and rows[0]["used_at"] is None
    acts = g.rows("SELECT action, detail_json FROM tenant_activity WHERE action = 'pair.join_code'")
    assert len(acts) == 1 and code not in json.dumps(acts)
    audits = g.rows("SELECT * FROM audit_log WHERE action = 'tenants.pair.join_code'")
    assert len(audits) == 1 and code not in json.dumps(audits)
    assert len(g.wa.codes) + len(g.wa.messages) == sent_before, "never sent by WhatsApp"


def _no_whatsapp(g) -> None:
    """The WhatsApp side as it answers a number that refused: nothing is sent (`not_sent / no_consent`), the attempt ends undelivered."""
    from smplwise.services.tenants import wa

    g.wa.default, g.wa.reason = wa.NOT_SENT, "no_consent"


def _drain() -> None:
    from smplwise.services.tenants import gate_pairing

    gate_pairing.DISPATCH.drain()


def test_q58_the_resident_pairs_with_the_join_code_once(g):
    card = _refuse_whatsapp(g)
    code = join_code(g, card["id"]).json()["code"]
    _no_whatsapp(g)
    cl = g.public(net(140))
    r = g.start(PHONE_A, cl)
    assert r.status_code == 200
    _drain()
    assert g.rows("SELECT state FROM tenant_pair_attempts ORDER BY created_at DESC LIMIT 1")[0]["state"] == "undelivered"
    v = g.verify(r.json()["attempt"], code, cl)
    assert v.status_code == 200, v.text
    assert v.json()["state"] == "active"
    assert g.rows("SELECT used_at FROM tenant_join_codes")[0]["used_at"], "used once"
    g.clock.advance(61)
    cl2 = g.public(net(141))
    r = g.start(PHONE_A, cl2)
    v = g.verify(r.json()["attempt"], code, cl2)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid", "a used code is a wrong code"
    assert _refuse_whatsapp(g)["wa_consent"] == "no", "the refusal stays: the code does not lift it"


def test_q58_the_join_code_is_short_lived_and_only_for_its_number(g):
    card = _refuse_whatsapp(g)
    code = join_code(g, card["id"]).json()["code"]
    cl = g.public(net(150))
    r = g.start(PHONE_B, cl)  # Eli's number: the code is not his
    assert g.verify(r.json()["attempt"], code, cl).status_code == 422
    g.clock.advance(31 * 60)
    r = g.start(PHONE_A, g.public(net(151)))
    v = g.verify(r.json()["attempt"], code, g.public(net(151)))
    assert v.status_code == 422 and v.json()["code"] == "code_invalid", "expired after 30 minutes"


def test_q58_the_join_code_passes_the_reveal_window(g):
    card = _refuse_whatsapp(g)
    g.put_settings({"privacy.phone_search_per_minute": 2})
    assert [join_code(g, card["id"]).status_code for _ in range(3)] == [200, 200, 429]
    assert len(g.rows("SELECT id FROM tenant_join_codes WHERE used_at IS NULL")) <= 2


def test_q58_the_join_code_and_the_numbers_reveal_count_in_one_window(g):
    """RELEASE-2690-TRAIN (ANSWERS-A's merge note on row FILE): the join code passes row FILE's one per-user window of reveals - a
    number shown on the card and a join code count together; past the window the code is refused with FILE's sentence and nothing is
    made."""
    card = _refuse_whatsapp(g)
    g.put_settings({"privacy.phone_search_per_minute": 2})
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/phone/reveal", json={}).status_code == 200
    assert join_code(g, card["id"]).status_code == 200
    r = join_code(g, card["id"])
    assert r.status_code == 429 and r.json()["code"] == "rate_limited", r.text
    assert r.json()["details"]["retry_after_s"] > 0
    assert "קודים" in r.json()["user_message"], "FILE's sentence of the reveals' window (numbers and codes)"
    assert len(g.rows("SELECT id FROM tenant_join_codes")) == 1, "the refused one made no code"
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/phone/reveal", json={}).status_code == 429, "the same window, full"


def test_q58_a_new_code_replaces_the_previous_one(g):
    card = _refuse_whatsapp(g)
    first = join_code(g, card["id"]).json()["code"]
    second = join_code(g, card["id"]).json()["code"]
    live = g.rows("SELECT id FROM tenant_join_codes WHERE used_at IS NULL AND replaced_at IS NULL")
    assert len(live) == 1
    cl = g.public(net(160))
    r = g.start(PHONE_A, cl)
    if first != second:
        assert g.verify(r.json()["attempt"], first, cl).status_code == 422
    assert g.verify(r.json()["attempt"], second, cl).status_code == 200


# ================================================================ Q2: no resident sees another resident's number

def _traces(phone: str) -> list[str]:
    d = re.sub(r"\D", "", phone)  # 0500000102
    local = d[1:]
    return [d, "972" + local, "+972" + local, phone, local, f"{d[:3]}-{d[3:]}"]


def test_q2_no_gate_route_shows_another_residents_number(g):
    """Dana is paired. Every route of the gate's closed table is called as her (GET with the ids her own answers carry, writes with a
    minimal body). No answer carries Eli's or Bina's number in any form; her own number may appear only where it is hers."""
    eli_card = g.card_now("אלי מזרחי")
    g.c.patch(f"{API}/tenants/cards/{eli_card['id']}", json={"revision": eli_card["revision"], "wa_consent": "yes"})
    g.pair(PHONE_B, client=g.public(net(170)))  # Eli has a phone too
    p = g.pair(PHONE_A, client=g.public(net(171)))
    g.session(p)
    others = [t for phone in (PHONE_B, PHONE_C) for t in _traces(phone)]
    ids: set[str] = set()
    seen: list[str] = []
    visited: set[tuple[str, str]] = set()

    def collect(obj: Any) -> None:
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in ("id", "device_id", "card_id", "message_id", "inquiry_id", "charge_id") and isinstance(v, str):
                    ids.add(v)
                collect(v)
        elif isinstance(obj, list):
            for v in obj:
                collect(v)

    def call(method: str, path: str) -> None:
        headers = {"x-gate-session": p["session"], "x-gate-building": g.link()}
        cl = p["client"]
        if method == "GET":
            r = cl.get(f"/{PREFIX}{path}", headers=headers)
        else:
            r = cl.request(method, f"/{PREFIX}{path}", json={"client_request_id": crid()}, headers=headers)
        seen.append(r.text)
        try:
            collect(r.json())
        except ValueError:
            pass

    table = sorted(g.app.gate_family.route_table(), key=lambda r: (r[0] != "GET", r[1]))  # reads first, then writes
    for _round in range(2):
        for method, template, _kind in table:
            ext = template[len("/r"):]
            holes = re.findall(r"\{(\w+)\}", ext)
            fills = [None] if not holes else sorted(ids) or ["ffffffffffffffff"]
            for fill in fills[:4]:
                path = re.sub(r"\{\w+\}", fill or "", ext) if holes else ext
                call(method, path)
                g.clock.advance(0.5)  # inside the gate's per-device read budget
                visited.add((method, template))
    assert visited == {(m, t) for m, t, _k in table}, "every route was called"
    blob = "\n".join(seen)
    for trace in others:
        assert trace not in blob, f"another resident's number leaked: {trace}"


def test_the_page_assets_and_the_logo_route_take_a_file_name(g, tmp_path):
    """The gate's `{name}` segment is a file name (the page's hashed assets carry a dot: before this they never matched a route);
    a name that starts with a dot or holds a slash still matches nothing."""
    fam = g.app.gate_family
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abcdef12.js").write_text("export {};", encoding="utf-8")
    fam.shell_dir = tmp_path
    r = g.public(net(180)).get(f"/{PREFIX}/assets/index-abcdef12.js")
    assert r.status_code == 200 and r.text == "export {};"
    for bad in ("..%2Findex-abcdef12.js", ".index-abcdef12.js", "x/index-abcdef12.js"):
        assert g.public(net(181)).get(f"/{PREFIX}/assets/{bad}").status_code == 404, bad
    assert fam.match("GET", "/r/logo/0123456789abcdef.png") is not None
    assert fam.match("GET", "/r/logo/../x.png") is None


# ================================================================ Q61: the residents' app is "SmplWise Resident"

def test_the_residents_app_is_named_smplwise_resident_in_every_language_and_its_package_is_unchanged():
    root = Path(__file__).resolve().parents[3]
    res = root / "mobile" / "android-shell" / "app" / "src" / "resident" / "res"
    he = (res / "values" / "strings.xml").read_text(encoding="utf-8")
    en = (res / "values-en" / "strings.xml").read_text(encoding="utf-8")
    assert '<string name="resident_app_name" translatable="false">SmplWise Resident</string>' in he
    assert "resident_app_name" not in en  # one name for every language, in English in the Hebrew interface too
    gradle = (root / "mobile" / "android-shell" / "app" / "build.gradle.kts").read_text(encoding="utf-8")
    assert 'applicationId = "com.smplwise.resident"' in gradle  # the package never changes (Q61: not touched)
    page = (root / "frontend" / "src" / "resident" / "download-page.ts").read_text(encoding="utf-8")
    assert "title: { he: 'SmplWise Resident', en: 'SmplWise Resident' }" in page  # the download page, both languages

