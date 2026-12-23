"""RESIDENT-FIRST-DAY-2800: a resident card opens on its first day, and not before (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md).

The one rule is in gate_devices.cards_of_number (and gate_card_units.units_of_cards for an extra unit). Negative first: the day before
there is no pairing, no unit and no session for it, also for a phone that is connected through another building; a card without a first day
is not touched. The gate's clock is 17 March 2030 unless a test moves it; every name and number is invented."""
from __future__ import annotations

import datetime as dt
import re

import pytest
from tenants_gate_world import API, PHONE_B, PHONE_C, UNKNOWN, build_gate, net
from test_customer_turnover_2780 import w  # noqa: F401 - the world of the turnover is a fixture

DAY, BEFORE = "2030-03-20", "2030-03-19"
PHONE = "050-000-0188"


def at(day: str, hour: int = 10, minute: int = 0) -> float:
    """The instant of a local time of the site (Asia/Jerusalem, UTC+2 in these days)."""
    return (dt.datetime.fromisoformat(day) + dt.timedelta(hours=hour - 2, minutes=minute)).replace(tzinfo=dt.timezone.utc).timestamp()


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def units(g, phone: dict) -> list[str]:
    r = g.get(phone, "/api/me")
    assert r.status_code == 200, r.text
    return sorted(u["label"] for c in r.json()["cards"] for u in c["units"])


# ================================================================ the day before

def test_nobody_joins_before_the_first_day(g):
    g.card("a9", "נכנס בקרוב", PHONE, lives_from=DAY)
    g.clock.t = at(BEFORE)
    r = g.start(PHONE)
    other = g.start(UNKNOWN, g.public(net(5)))
    assert (r.status_code, sorted(r.json())) == (other.status_code, sorted(other.json())), "the answer of a number nobody has"
    assert g.code_for(PHONE) is None and g.wa.codes == []
    assert g.verify(r.json()["attempt"], "000000").status_code == 422


def test_the_database_is_asked_the_same_for_a_card_that_waits(g):
    """T1: neither the statements nor the answer tell a number that enters next week from one that nobody has."""
    from smplwise.services.tenants import gate_devices, store

    g.card("a9", "נכנס בקרוב", PHONE, lives_from=DAY)
    g.app  # the gate's clock  # noqa: B018
    g.clock.t = at(BEFORE)
    said: dict[str, list[str]] = {}
    for phone in (PHONE, UNKNOWN):
        with g.db.connection(mode="read") as conn:
            key = store.phone_key(conn, "972" + re.sub(r"\D", "", phone)[1:])
            conn.set_trace_callback(said.setdefault(phone, []).append)
            assert gate_devices.cards_of_number(conn, key, g.ids["building"]) == []
            conn.set_trace_callback(None)
        said[phone] = [re.sub(r"'[^']*'", "?", s) for s in said[phone]]
    assert said[PHONE] == said[UNKNOWN] != []


def test_a_phone_that_is_connected_in_another_building_sees_nothing_new_until_the_day(g):
    phone = g.pair(PHONE_C, building="building_b")
    g.session(phone)
    assert units(g, phone) == ["1"]
    g.card("a9", "בינה כץ", PHONE_C, lives_from=DAY)
    g.clock.t = at(BEFORE)
    g.session(phone)
    assert units(g, phone) == ["1"]
    g.clock.t = at(DAY)
    g.session(phone)
    assert units(g, phone) == ["1", "9"], "it opens by itself"


def test_an_added_unit_opens_on_its_own_day(g):
    eli = g.card_now("אלי מזרחי")
    phone = g.pair(PHONE_B)
    r = g.c.post(f"{API}/tenants/cards/{eli['id']}/units", json={"revision": eli["revision"], "unit_id": g.ids["a5"], "lives_from": DAY})
    assert r.status_code in (200, 201), r.text
    g.clock.t = at(BEFORE)
    g.session(phone)
    assert units(g, phone) == ["9"]
    g.clock.t = at(DAY)
    g.session(phone)
    assert units(g, phone) == ["5", "9"]


# ================================================================ the day, and a phone that waits for it

def test_the_day_begins_at_the_midnight_of_the_site(g):
    g.card("a9", "נכנס בקרוב", PHONE, lives_from=DAY)
    g.clock.t = at(BEFORE, 23, 59)
    g.start(PHONE)
    assert g.code_for(PHONE) is None
    g.clock.t = at(DAY, 0, 1)
    phone = g.pair(PHONE)
    g.session(phone)
    assert units(g, phone) == ["9"]


@pytest.mark.parametrize("kind", ["browser", "android"])
def test_a_phone_whose_only_card_waits_stays_paired_and_is_told_the_day(g, kind):
    """His day is moved forward after he connected: nothing is open, and the phone he has opens on the day without a new code."""
    card = g.card("a9", "נכנס בקרוב", PHONE)
    phone = g.pair(PHONE, kind=kind)
    session = g.session(phone)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "lives_from": DAY})
    assert r.status_code == 200, r.text
    g.clock.t = at(BEFORE)
    assert g.get(phone, "/api/me", session).status_code == 401, "an open session ends"
    r = g.exchange(phone)
    assert (r.status_code, r.json()["code"], r.json()["first_day"]) == (403, "not_yet", DAY)
    assert g.exchange(phone).status_code == 403, "asked again: the same, and nothing is used up"
    listed = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["devices"]
    assert [d["state"] for d in listed] == ["active"], "the management sees it"
    g.clock.t = at(DAY)
    g.session(phone)
    assert units(g, phone) == ["9"]


def test_the_management_can_end_a_phone_that_waits(g):
    card = g.card("a9", "נכנס בקרוב", PHONE)
    phone = g.pair(PHONE)
    g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "lives_from": DAY})
    g.clock.t = at(BEFORE)
    assert g.c.request("DELETE", f"{API}/tenants/devices/{phone['device_id']}").status_code == 200
    g.clock.t = at(DAY)
    assert g.exchange(phone).status_code == 401


def test_a_card_that_is_removed_before_its_day_never_opens(g):
    card = g.card("a9", "נכנס בקרוב", PHONE)
    phone = g.pair(PHONE)
    card = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "lives_from": DAY}).json()["card"]
    g.clock.t = at(BEFORE)
    assert g.c.request("DELETE", f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"]}).status_code == 200
    g.clock.t = at(DAY)
    r = g.exchange(phone)
    assert (r.status_code, r.json()["code"]) == (401, "device_ended")


def test_a_join_code_is_not_made_before_the_day(g):
    card = g.card("a9", "נכנס בקרוב", PHONE, lives_from=DAY, wa_consent="no")
    g.app  # the gate's clock  # noqa: B018
    g.clock.t = at(BEFORE)
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/join-code", json={})
    assert (r.status_code, r.json()["code"]) == (409, "tenants_join_code_early") and "20.03.2030" in r.json()["user_message"]
    g.clock.t = at(DAY)
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/join-code", json={}).status_code == 200


# ================================================================ what does not change

@pytest.mark.parametrize("first", [None, "2020-01-01", "2030-03-17"])
def test_a_card_without_a_day_and_one_whose_day_has_come_work_as_before(g, first):
    g.card("a9", "גר כאן", PHONE, **({"lives_from": first} if first else {}))
    phone = g.pair(PHONE)
    g.session(phone)
    assert units(g, phone) == ["9"]


# ================================================================ with a turnover

def turn(w, expect: int = 201, **more) -> dict:  # noqa: F811
    body = {"starts_on": "2026-09-20", "ends_on": "2026-09-14", "leaving": None, **more}
    plan = w.preview(**body)["plan"]
    return w.ask("POST", w.url(), {**w.body(**body), "plan": plan, "accept_missing": True, "client_request_id": "t" * 32}, expect=expect)


def test_who_enters_next_week_opens_next_week(w):  # noqa: F811
    w.g.app  # the gate's clock  # noqa: B018
    w.g.clock.t = at("2026-09-17") - 3600
    turn(w, next={"name": "גל לדוגמה", "phone": PHONE, "resident": {}})
    w.g.start(PHONE)
    assert w.g.code_for(PHONE) is None
    w.g.clock.t = at("2026-09-20") - 3600
    phone = w.g.pair(PHONE)
    w.g.session(phone)
    assert units(w.g, phone) == ["5"]


def test_a_turnover_that_is_undone_before_the_day_opens_nothing(w):  # noqa: F811
    """Also for a phone that is connected in another building, which would have seen the new place on that day."""
    w.g.clock.t = at("2026-09-17") - 3600
    phone = w.g.pair(PHONE_C, building="building_b", client=w.g.public(net(7)))
    done = turn(w, next={"name": "בינה כץ", "phone": PHONE_C, "resident": {}})
    w.g.session(phone)
    assert units(w.g, phone) == ["1"]
    w.undo(done)
    w.g.clock.t = at("2026-09-20") - 3600
    w.g.session(phone)
    assert units(w.g, phone) == ["1"]
