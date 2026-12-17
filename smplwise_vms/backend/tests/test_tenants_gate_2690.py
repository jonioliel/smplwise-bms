"""TENANTS-GATE-2690: the residents' gate end to end - the listener and its two families, pairing, the device limits, cards in two
apartments, consent, sign-out, the operator's device routes, the module and gate switches, the key replacement, the janitor's
retention. The attack tests of the security document's map are in tests/test_tenants_gate_attacks_2690.py."""
from __future__ import annotations

import json
import threading

import pytest
from fastapi import APIRouter, Request
from fastapi.testclient import TestClient

from tenants_gate_world import API, PHONE_A, PHONE_B, PREFIX, UNKNOWN, build_gate, crid, net, set_switch


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _uniform(cl: TestClient):
    r = cl.get("/zz-no-family/x")
    return r.status_code, r.content


# ================================================================ the listener and the families

STATES = {(False, False): ("both_off", "ok"), (False, True): ("option_off", "warn"), (True, False): ("gate_off", "ok"), (True, True): ("open", "ok")}


@pytest.mark.parametrize("option,gate", sorted(STATES))
def test_gate_listener_needs_module_and_addon_option(settings, monkeypatch, option, gate):
    """Security review L6, owner rule (recommendation taken): the public listener opens for the gate only when Tenant Relations with its
    gate is switched on AND the add-on option of the public listener (`tickets_public`) is on. Otherwise the listener stays closed for
    the gate, and the health report says in one line why the gate is not active (a warning when the gate is on but cannot open)."""
    from smplwise.services import health_report
    from smplwise.services.tickets.public_runtime import RUNTIME

    g = build_gate(settings, monkeypatch, gate_on=gate, tickets_option=option)
    assert RUNTIME.wanted(g.db) is option, "the listener needs the add-on option, whatever the gate says"
    with g.db.connection(mode="read") as conn:
        check = health_report.tenants_gate_check(conn)
    state, status = STATES[(option, gate)]
    assert check is not None and check["id"] == "tenants_gate", check
    assert (check["meta"]["state"], check["status"]) == (state, status) and check["detail"], check
    if (option, gate) == (False, False):
        set_switch(g.db, "tenants.enabled", False)
        with g.db.connection(mode="read") as conn:
            assert health_report.tenants_gate_check(conn) is None, "nothing to say while Tenant Relations is off"


def test_health_warns_while_the_gate_prefix_clashes(settings, monkeypatch):
    """Security review L4 / delta review: the settings page refuses a reserved name and the tickets prefix (row CORE), but such a value
    can still be in the database (an older database, a restore). Written straight to the database: a reserved name is not used - the
    gate answers under the default prefix - and the health line warns `prefix_ignored`; the tickets prefix makes the gate answer
    nothing - `conflict`. Never "open", and the prefix is never named."""
    from smplwise.services import health_report
    from smplwise.services.tickets import links
    from smplwise.services.tickets import settings_doc as tickets_doc

    g = build_gate(settings, monkeypatch, tickets_option=True)

    def check():
        with g.db.connection(mode="read") as conn:
            return health_report.tenants_gate_check(conn)

    assert (check()["meta"]["state"], check()["status"]) == ("open", "ok")
    with g.db.connection(mode="read") as conn:
        pub = tickets_doc.read(conn)["public"]
    theirs = links.effective_prefix(pub["base_url"], pub["path_prefix"])
    fam = g.app.gate_family
    for prefix, state, serves in (("healthz", "prefix_ignored", "home"), ("Bad Prefix", "prefix_ignored", "home"), (theirs, "conflict", None)):
        set_switch(g.db, "tenants.gate.prefix", prefix)
        g.refresh()
        c = check()
        assert (c["meta"]["state"], c["status"]) == (state, "warn"), (prefix, c)
        assert c["detail"] and prefix not in c["detail"]
        home = fam.claims({"type": "http", "method": "GET", "path": "/home/api/building"})
        assert home is (serves == "home"), (prefix, "where the gate answers")
    set_switch(g.db, "tenants.gate.prefix", "home")
    g.refresh()
    assert check()["meta"]["state"] == "open"


def test_main_starts_listener_through_wanted():
    from pathlib import Path

    src = (Path(__file__).resolve().parents[1] / "smplwise" / "main.py").read_text(encoding="utf-8")
    assert "if settings.tickets_public:" not in src, "start-up no longer asks the add-on option alone (start() asks both families)"


def test_gate_turned_on_later_needs_the_addon_option(settings, monkeypatch):
    """L6: with the add-on option off, switching the gate on never opens the listener; with the option on, the janitor starts a listener
    that is not running within one tick."""
    from smplwise.services.tickets import public_runtime
    from smplwise.services.tickets.public_runtime import RUNTIME

    g = build_gate(settings, monkeypatch, gate_on=False)
    monkeypatch.setattr(RUNTIME, "option_on", False)
    monkeypatch.setattr(RUNTIME, "listening", False)
    monkeypatch.setattr(RUNTIME, "_gate_start_at", -1e18)
    monkeypatch.setattr(RUNTIME, "settings", None)
    started: list[bool] = []
    monkeypatch.setattr(public_runtime.SERVER, "start", lambda app: started.append(True) or True)
    assert RUNTIME.start(g.db, settings) is False and started == [], "nothing wants the listener yet"
    set_switch(g.db, "tenants.gate.enabled", True)
    RUNTIME.janitor(g.db)
    assert started == [] and RUNTIME.listening is False, "the gate alone never opens the listener"
    monkeypatch.setattr(RUNTIME, "option_on", True)
    monkeypatch.setattr(RUNTIME, "_gate_start_at", -1e18)
    RUNTIME.janitor(g.db)
    assert started == [True] and RUNTIME.listening is True, "with the add-on option on, the listener starts within one janitor tick"


def test_gate_off_answers_uniform_404(settings, monkeypatch):
    g = build_gate(settings, monkeypatch, gate_on=False)
    cl = g.public()
    uniform = _uniform(cl)
    for method, path in (("GET", f"/{PREFIX}/"), ("GET", f"/{PREFIX}/api/building"), ("POST", f"/{PREFIX}/api/pair/start"),
                         ("POST", f"/{PREFIX}/api/session"), ("GET", f"/{PREFIX}/api/me"), ("GET", f"/{PREFIX}/d")):
        r = cl.request(method, path, json={"phone": PHONE_A} if method == "POST" else None, headers={"x-gate-building": "A" * 32})
        assert (r.status_code, r.content) == uniform, (method, path)


def test_module_off_answers_uniform_404_and_ends_pairings(g):
    p = g.pair(PHONE_A, kind="android")
    set_switch(g.db, "tenants.enabled", False)
    g.refresh()
    cl = g.public()
    uniform = _uniform(cl)
    assert (cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).status_code,) == (uniform[0],)
    r = g.exchange(p)
    assert (r.status_code, r.content) == uniform
    assert g.device_row(p["device_id"])["state"] == "revoked" and g.device_row(p["device_id"])["ended_reason"] == "switched_off"
    set_switch(g.db, "tenants.enabled", True)
    g.refresh()
    assert g.exchange(p).status_code == 401, "switching back on does not bring the pairing back"


def test_gate_switch_off_ends_pairings(g):
    p = g.pair(PHONE_A)
    g.put_settings(switches={"gate_enabled": False})
    assert g.device_row(p["device_id"])["ended_reason"] == "switched_off"


def test_tickets_family_hidden_when_only_gate_runs(settings, monkeypatch):
    g = build_gate(settings, monkeypatch, tickets_option=False)
    set_switch(g.db, "tickets.enabled", True)
    cl = g.public()
    uniform = _uniform(cl)
    for path in ("/support/", "/t/", "/p/v1/whoami", "/support/api/ticket"):
        r = cl.get(path)
        assert (r.status_code, r.content) == uniform, path
    assert g.start(UNKNOWN, cl).status_code == 200


def test_both_families_side_by_side(settings, monkeypatch):
    g = build_gate(settings, monkeypatch, tickets_option=True)
    set_switch(g.db, "tickets.enabled", True)
    cl = g.public()
    assert g.start(UNKNOWN, cl).status_code == 200
    r = cl.get("/support/")
    assert r.status_code == 200, "the tickets family still answers on its own prefix"


def test_prefix_setting_moves_the_family(g):
    link = g.link()
    g.put_settings(switches={"gate_prefix": "dayarim"})
    cl = g.public()
    r = cl.get("/dayarim/api/building", headers={"x-gate-building": link})
    assert r.status_code == 200, r.text
    assert cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": link}).status_code == 404


def test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone(settings, monkeypatch):
    g = build_gate(settings, monkeypatch, tickets_option=True)
    set_switch(g.db, "tickets.enabled", True)
    # merged with CORE c9e71a42d: the settings now refuse the tickets prefix when saved; the edge still guards a stored clash (the
    # tickets prefix moved onto the gate's later), so the value is stored directly here
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "switches": {"gate_prefix": "support"}})
    assert r.status_code == 422 and r.json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": "tickets"}], r.text
    set_switch(g.db, "tenants.gate.prefix", "support")
    g.refresh()
    cl = g.public()
    assert cl.get("/support/").status_code == 200
    assert cl.get("/support/api/building", headers={"x-gate-building": g.link()}).status_code == 404
    assert g.app.gate_family.conflict == "tickets", "the clash is visible"


def test_settings_page_refuses_a_reserved_or_tickets_prefix(settings, monkeypatch):
    """L4, closed by row CORE: the settings page refuses, when saved, a residents' page prefix that is a reserved name (the gate's own
    words and the tickets listener's) or the tickets prefix - so only an older database or a restore can still hold one (above)."""
    g = build_gate(settings, monkeypatch, tickets_option=True)
    for prefix, code in (("healthz", "reserved"), ("api", "reserved"), ("support", "tickets")):
        rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
        r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "switches": {"gate_prefix": prefix}})
        assert r.status_code == 422, (prefix, r.status_code, r.text)
        assert r.json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": code}], (prefix, r.text)
    assert g.c.get(f"{API}/tenants/settings").json()["switches"]["gate_prefix"] == "home", "nothing was saved"


def test_page_shell_served_without_store(g):
    cl = g.public()
    for path in (f"/{PREFIX}/", f"/{PREFIX}/d"):
        r = cl.get(path)
        assert r.status_code == 200 and r.headers["content-type"].startswith("text/html"), path
        assert "frame-ancestors 'none'" in r.headers["content-security-policy"]
        assert r.headers["cache-control"] == "no-store"


# ================================================================ pairing and the session

def test_android_pairing_end_to_end(g):
    p = g.pair(PHONE_A, kind="android")
    assert p["credential"].startswith("arxr1_")
    sess = g.session(p)
    me = g.get(p, "/api/me").json()
    assert me["cards"][0]["name"] == "דנה לוי" and me["cards"][0]["building"] == "מבנה א"
    assert me["device"]["id"] == p["device_id"] and me["device"]["kind"] == "android"
    assert sess and g.card_now("דנה לוי")["phone_confirmed"] is True
    rows = g.rows("SELECT action, actor_kind, actor_ref FROM tenant_activity WHERE action LIKE 'pair.%' ORDER BY id")
    assert [r["action"] for r in rows] == ["pair.started", "pair.completed"]
    assert rows[1]["actor_kind"] == "resident" and rows[1]["actor_ref"] == p["device_id"]


def test_android_pairing_needs_a_key(g):
    r = g.start(PHONE_A)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), kind="android")
    assert v.status_code == 422
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), kind="android", key="AAAA")
    assert v.status_code == 422


def test_browser_pairing_off_setting(g):
    g.put_settings(switches={"gate_browser": False})
    r = g.start(PHONE_A)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), kind="browser")
    assert v.status_code == 403 and v.json()["code"] == "browser_off"
    assert g.pair(PHONE_A, kind="android", client=g.public(net(120)))["state"] == "active"


def test_browser_pairing_total_lifetime(g):
    b = g.pair(PHONE_A)
    for _ in range(3):  # days 25, 50, 75: in use, never idle
        g.clock.advance(25 * 86400)
        assert g.exchange(b).status_code == 200
    g.clock.advance(25 * 86400)  # day 100: past the 90-day total lifetime of a browser pairing
    assert g.exchange(b).status_code == 401 and g.device_row(b["device_id"])["ended_reason"] == "expired"


def test_one_number_two_apartments_gets_both(g):
    g.card("b1", "דנה לוי ב", PHONE_A)
    p = g.pair(PHONE_A)
    g.session(p)
    cards = g.get(p, "/api/me").json()["cards"]
    assert sorted(c["building"] for c in cards) == ["מבנה א", "מגדל הדקל"]
    assert g.card_now("דנה לוי ב")["app"]["devices"] == 1


def test_number_change_keeps_device_while_another_card_holds_it(g):
    second = g.card("b1", "דנה לוי ב", PHONE_A)
    p = g.pair(PHONE_A)
    g.session(p)
    first = g.cards["דנה לוי"]
    r = g.c.patch(f"{API}/tenants/cards/{first['id']}", json={"revision": first["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200
    assert g.device_row(p["device_id"])["state"] == "active"
    cards = g.get(p, "/api/me").json()["cards"]
    assert [c["id"] for c in cards] == [second["id"]], "the session resolves the live cards again"


def test_device_limit_release_oldest(g):
    a = g.pair(PHONE_A, client=g.public(net(130)))
    g.clock.advance(3600)
    b = g.pair(PHONE_A, client=g.public(net(131)))
    g.session(b)
    g.clock.advance(3600)
    c = g.pair(PHONE_A, client=g.public(net(132)))
    assert c["state"] == "active"
    assert g.device_row(a["device_id"])["ended_reason"] == "limit", "the one seen longest ago is released"
    assert g.device_row(b["device_id"])["state"] == "active"


def test_device_limit_refuse(g):
    g.put_settings(values={"pairing.at_limit": "refuse"})
    g.pair(PHONE_A, client=g.public(net(133)))
    g.pair(PHONE_A, client=g.public(net(134)))
    g.clock.advance(61)
    cl = g.public(net(135))
    r = g.start(PHONE_A, cl)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), cl)
    assert v.status_code == 409 and v.json()["code"] == "device_limit"
    assert len(g.rows("SELECT id FROM tenant_devices WHERE state = 'active'")) == 2


def test_device_limit_holds_under_parallel_pairing(g):
    g.put_settings(values={"pairing.at_limit": "refuse", "pairing.devices_per_phone": 1})
    attempts = []
    for n in range(3):
        cl = g.public(net(140 + n))
        r = g.start(PHONE_A, cl)
        code = g.code_for(PHONE_A)
        attempts.append((cl, r.json()["attempt"], code))
        g.clock.advance(61)
    # caps: one per minute is honoured by the clock; only the first three of the hour are real
    results: list[int] = []

    def go(cl, att, code):
        results.append(g.verify(att, code, cl).status_code)

    threads = [threading.Thread(target=go, args=a) for a in attempts]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    assert results.count(200) == 1, results
    assert len(g.rows("SELECT id FROM tenant_devices WHERE state = 'active'")) == 1


def test_consent_after_first_sign_in(g):
    g.card("b1", "דנה לוי ב", PHONE_A)
    p = g.pair(PHONE_A)
    g.session(p)
    me = g.get(p, "/api/me").json()
    assert me["consent"] == {"asked": True, "answer": None}
    r = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": crid()})
    assert r.status_code == 200, r.text
    assert g.card_now("דנה לוי")["wa_consent"] == "yes" and g.card_now("דנה לוי ב")["wa_consent"] == "yes"
    assert g.get(p, "/api/me").json()["consent"] == {"asked": False, "answer": "yes"}
    rows = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'consent.changed'")
    assert len(rows) == 2


def test_consent_question_management_only(g):
    g.put_settings(values={"privacy.consent_question": "management_only"})
    p = g.pair(PHONE_A)
    g.session(p)
    assert g.get(p, "/api/me").json()["consent"]["asked"] is False
    r = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": crid()})
    assert r.status_code == 404



def test_me_says_whether_the_resident_may_change_consent(g):
    """`/api/me` `consent_editable` (owner choice a, for the residents' page): true while the resident may change their own WhatsApp
    consent, false while the management keeps it (`privacy.consent_question` = management_only) or the module / the gate is off. It
    comes from the same decision as `POST /api/consent`, so the field and the route never disagree; the answer matches the wire model
    (`wire/tenants_resident.py`, exact keys) the generated types are written from."""
    from smplwise.services.tenants import gate_app
    from smplwise.wire.tenants_resident import ResidentMe

    p = g.pair(PHONE_A)
    g.session(p)

    def editable_now() -> bool:
        me = g.get(p, "/api/me").json()
        ResidentMe.model_validate(me)
        with g.db.connection(mode="read") as conn:
            assert gate_app.consent_editable(conn) is me["consent_editable"], "the field is the route's decision"
        return me["consent_editable"]

    def route_allows() -> bool:
        r = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": crid()})
        assert r.status_code in (200, 404), r.text
        return r.status_code == 200

    assert editable_now() is True and route_allows() is True
    g.put_settings(values={"privacy.consent_question": "management_only"})
    assert editable_now() is False and route_allows() is False
    assert g.get(p, "/api/me").json()["consent"]["asked"] is False
    g.put_settings(values={"privacy.consent_question": "after_first_sign_in"})
    assert editable_now() is True and route_allows() is True
    for key in ("tenants.gate.enabled", "tenants.enabled"):  # the gate off, then the module off: no answer at all, and false
        set_switch(g.db, key, False)
        with g.db.connection(mode="read") as conn:
            assert gate_app.consent_editable(conn) is False, key
        assert g.get(p, "/api/me").status_code == 404 and route_allows() is False
        set_switch(g.db, key, True)


def test_signout_ends_this_device(g):
    p = g.pair(PHONE_A)
    g.session(p)
    r = g.post(p, "/api/signout", {"client_request_id": crid()})
    assert r.status_code == 200
    assert "max-age=0" in r.headers["set-cookie"].lower()
    assert g.device_row(p["device_id"])["state"] == "signed_out"
    assert g.get(p, "/api/me").status_code == 401
    rows = g.rows("SELECT action FROM audit_log WHERE action = 'tenants.device.signed_out'")
    assert rows


def test_undelivered_code_marks_attempt(settings, monkeypatch):
    from smplwise.services.tenants import gate_pairing, wa
    from tenants_wa_fake import FakeTenantsWa

    g = build_gate(settings, monkeypatch)
    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    g.wa = fake
    r = g.start(PHONE_A)
    gate_pairing.DISPATCH.drain()
    fake.settle(fake.codes[0].handle, wa.UNDELIVERED, "deadline")
    assert g.rows("SELECT state FROM tenant_pair_attempts")[0]["state"] == "undelivered"
    v = g.verify(r.json()["attempt"], fake.codes[0].code)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid", "a code that never left is never accepted - and looks like a decoy"
    detail = json.loads(g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'pair.started'")[0]["detail_json"])
    assert detail["outcome"] == "undelivered"


def test_code_sender_failure_is_a_decoy_outside(settings, monkeypatch):
    from smplwise.services.tenants import gate_pairing
    from tenants_wa_fake import FakeTenantsWa

    g = build_gate(settings, monkeypatch)
    g.wa = FakeTenantsWa.install(monkeypatch, default="not_sent", reason="channel_unavailable")
    a = g.start(PHONE_A)
    u = g.start(UNKNOWN, g.public(net(150)))
    gate_pairing.DISPATCH.drain()
    assert a.status_code == u.status_code == 200
    assert g.rows("SELECT state FROM tenant_pair_attempts WHERE card_found = 1")[0]["state"] == "undelivered"


def test_code_lifetime_setting(g):
    g.put_settings(values={"pairing.code_minutes": 3})
    r = g.start(PHONE_A)
    assert r.json()["expires_in"] == 180
    g.code_for(PHONE_A)
    assert g.wa.codes[0].minutes == 3


# ================================================================ the operator's device routes

def test_operator_lists_devices_without_secrets(g):
    p = g.pair(PHONE_A, kind="android")
    card = g.cards["דנה לוי"]
    r = g.c.get(f"{API}/tenants/cards/{card['id']}/devices")
    assert r.status_code == 200, r.text
    body = r.json()
    d = body["devices"][0]
    assert d["id"] == p["device_id"] and d["kind"] == "android" and d["state"] == "active"
    text = r.text
    assert p["credential"] not in text and "public_key" not in text and "phone_key" not in text
    assert body["pairing"]["paused"] is False


def test_operator_device_routes_need_manage(g):
    p = g.pair(PHONE_A)
    card = g.cards["דנה לוי"]
    committee = g.bind("ruth", "tenants_committee", "building", g.ids["building"])
    other = g.bind("omer", "tenants_manager", "building", g.ids["building_b"])
    r = g.c.get(f"{API}/tenants/cards/{card['id']}/devices", headers=other)
    assert r.status_code == 404, "a card of a building the caller cannot see"
    r = g.c.delete(f"{API}/tenants/devices/{p['device_id']}", headers=other)
    assert r.status_code == 404
    assert g.device_row(p["device_id"])["state"] == "active"
    r = g.c.delete(f"{API}/tenants/devices/{p['device_id']}", headers=committee)
    assert r.status_code == 403, "the committee sees the card but may not end its phones"
    assert g.c.get(f"{API}/tenants/cards/{card['id']}/devices", headers=committee).status_code == 200
    assert g.device_row(p["device_id"])["state"] == "active"


def test_operator_routes_off_with_module(g):
    p = g.pair(PHONE_A)
    set_switch(g.db, "tenants.enabled", False)
    card = g.cards["דנה לוי"]
    assert g.c.get(f"{API}/tenants/cards/{card['id']}/devices").status_code == 404
    assert g.c.delete(f"{API}/tenants/devices/{p['device_id']}").status_code == 404


def test_operator_refuses_pending_device(g):
    g.put_settings(values={"pairing.approval": True})
    g.pair(PHONE_A)
    second = g.pair(PHONE_A, client=g.public(net(160)))
    card = g.cards["דנה לוי"]
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/devices/approve", json={"device_id": second["device_id"], "approve": False})
    assert r.status_code == 200
    assert g.device_row(second["device_id"])["ended_reason"] == "refused"
    other = g.pair(PHONE_B, client=g.public(net(161)))
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/devices/approve", json={"device_id": other["device_id"], "approve": True})
    assert r.status_code == 404, "a device of another number is not this card's"


def test_device_counter_on_card(g):
    assert g.card_now("דנה לוי")["app"]["devices"] == 0
    g.pair(PHONE_A)
    assert g.card_now("דנה לוי")["app"] == {"state": "paired", "link_sent_at": None, "devices": 1}
    listed = g.c.get(f"{API}/tenants/units/{g.ids['a5']}/cards").json()["cards"]
    assert listed[0]["app"]["devices"] == 1


# ================================================================ links, keys, retention

def test_building_link_stable_until_replaced(g):
    from smplwise.services.tenants import gate_links

    a = g.link()
    assert a == g.link() and len(a) == 32
    assert g.link("building_b") != a
    new = gate_links.replace_link(g.db, g.settings.data_dir, g.ids["building"], actor_ref="test")
    assert g.link() == new != a


def test_operator_link_route(g):
    # row LINK's security review H1: one pair of routes for the building link - the link row's (`GET .../link`, and `POST .../link/replace`
    # behind `tenants.configure`); this row's `gate-link` pair is gone
    for method in ("get", "post"):
        assert getattr(g.c, method)(f"{API}/tenants/buildings/{g.ids['building']}/gate-link").status_code in (404, 405)
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/gate-link/replace").status_code in (404, 405)
    r = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link")
    assert r.status_code == 200, r.text
    url = r.json()["url"]  # None in this world (no https public address); the link row's tests check the address itself
    assert url is None or ("#" in url and "?" not in url)
    before = g.link()
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace").status_code == 200
    assert g.link() != before


def test_key_replacement_ends_everything(g):
    from smplwise.services.tenants import gate_crypto

    p = g.pair(PHONE_A, kind="android")
    old_link = g.link()
    gate_crypto.replace_key(g.db, g.settings.data_dir)
    g.rebuild()
    assert g.exchange(p).status_code == 401
    assert g.device_row(p["device_id"])["ended_reason"] == "key_replaced"
    assert g.link() != old_link
    assert g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": old_link}).status_code == 404


def test_retention_janitor(g):
    from smplwise.services.tenants import gate_devices

    p = g.pair(PHONE_A)
    g.start(UNKNOWN, g.public(net(170)))
    g.c.delete(f"{API}/tenants/devices/{p['device_id']}")
    g.clock.advance(25 * 3600)
    with g.db.connection() as conn:
        out = gate_devices.retention(conn, g.clock())
    assert out["attempts"] == 2
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_pair_attempts")[0]["n"] == 0
    g.clock.advance(31 * 86400)
    with g.db.connection() as conn:
        out = gate_devices.retention(conn, g.clock())
    assert out["devices"] == 1
    assert not g.rows("SELECT id FROM tenant_devices")


def test_rate_limit_writes_one_audit_row_per_window(g):
    cl = g.public(net(180))
    cap = g.app.gate_family.gate.limits.start_net[0][1]  # TENANTS-ANSWERS-A-2690 Q5: a setting (default 20 in ten minutes)
    for _ in range(cap + 3):
        g.start(UNKNOWN, cl)
    g.app.gate_family.gate.flush_audit(g.db)
    rows = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.gate.rate_limited'")
    assert len(rows) == 1
    d = json.loads(rows[0]["details_json"])
    assert d["kind"] == "pair_start" and d["count"] == 3 and "2001:db8" not in rows[0]["details_json"]


def test_pair_attempt_rows_hold_no_number(g):
    g.start(PHONE_A)
    g.code_for(PHONE_A)
    row = g.rows("SELECT * FROM tenant_pair_attempts")[0]
    flat = json.dumps(row)
    assert "972500000101" not in flat and "0500000101" not in flat
    assert set(row) >= {"id", "attempt_hash", "building_id", "phone_key", "card_found", "code_hash", "tries", "state", "client_kind"}


def test_wire_family_registered():
    from pathlib import Path

    gen = (Path(__file__).resolve().parents[1] / "scripts" / "gen_wire_types.py")
    if not gen.exists():
        gen = Path(__file__).resolve().parents[3] / "scripts" / "gen_wire_types.py"
    assert "(\"tenants_devices\",)" in gen.read_text(encoding="utf-8")



def test_device_id_is_always_a_valid_resident_actor():
    """A device id is the actor of every resident row; the activity log refuses an actor with a run of seven digits (it could be a phone
    number). An opaque hex id has such a run about one time in six, so device ids are drawn without one."""
    import re

    from smplwise.services.tenants import activity, gate_devices

    ids = [gate_devices.new_device_id() for _ in range(3000)]
    assert all(re.fullmatch(r"[0-9a-f]{16}", i) for i in ids) and len(set(ids)) == len(ids)
    assert not [i for i in ids if re.search(r"\d{7}", i)]
    for i in ids[:50]:
        activity.Actor("resident", i)  # the shape the rows of later rows use


def test_later_row_router_plugs_in(settings, monkeypatch):
    """A later row (MSG, INBOX, PAY, LINK, PRIVACY) adds a gate router through CORE's registry: its session routes learn the resident
    only through gate_app.resident(); a public package route (`download`) has its own per-network limit; a pairing or exchange kind is
    refused when the table is built."""
    from smplwise.services.tenants import gate_app, registry

    router = APIRouter()

    @router.get("/api/messages")
    def messages(request: Request) -> dict:
        with request.app.state.family.db.connection(mode="read", label="test.gate.messages") as conn:
            who = gate_app.resident(request, conn)
        return {"cards": who.card_ids}

    @router.get("/download/file")
    def package(request: Request) -> dict:
        return {"ok": True}

    router.gate_rules = {("GET", "/download/file"): {"kind": "download"}}
    monkeypatch.setattr(registry, "GATE_ROUTER_MODULES", ("gate_messages",))
    monkeypatch.setattr(registry, "gate_routers", lambda: [router])
    g = build_gate(settings, monkeypatch)
    p = g.pair(PHONE_A)
    g.session(p)
    assert g.get(p, "/api/messages").json() == {"cards": [g.cards["דנה לוי"]["id"]]}
    assert "messages" in g.get(p, "/api/me").json()["features"]
    anon = g.public(net(200))
    r = anon.get(f"/{PREFIX}/api/messages")
    assert r.status_code == 401 and r.json()["code"] == "session_required"
    from smplwise.services.tenants.gate_limits import GateLimits

    n = GateLimits().download_net[0][1]  # row LINK sized the per-network download budget (its review M4)
    assert [anon.get(f"/{PREFIX}/download/file").status_code for _ in range(n + 1)] == [200] * n + [429]
    bad = APIRouter()

    @bad.post("/api/pair/again")
    def again() -> dict:
        return {}

    bad.gate_rules = {("POST", "/api/pair/again"): {"kind": "exchange"}}
    monkeypatch.setattr(registry, "gate_routers", lambda: [bad])
    with pytest.raises(ValueError):
        gate_app.build_inner(g.app.gate_family)
