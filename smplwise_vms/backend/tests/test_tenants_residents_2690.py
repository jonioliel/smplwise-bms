"""TENANTS-RESIDENTS-2690 (docs/changes/TENANTS-RESIDENTS-2690.md; design docs/changes/CR-TENANTS-2690.md sections 7, 8.1, 12, 13
"Cards"): the two reads the residents screen needs and the core does not answer - the building's residents picture (how each unit can
be reached, the counts, the per-apartment phone limit) and one paged, filtered list of the building's cards (search, role, channel,
consent, status with the former residents).

Negative first: module off = the uniform 404 before any permission check or body check; a user without `tenants.view` and a holder
of another building get 404 and never a row; a list never carries a full number and follows the committee setting; a phone search
matches a whole number only and only for a caller who sees numbers (no probing digit by digit); the reads write nothing except a search
by a whole number (logged, limited per user); the search travels in a POST body. Then the
filters, the status of former residents (removed, purged, moved out), paging, the counts with a fake paired-device counter (the gate
row registers the real one), parity with the core's own card view, worst-case data. Fakes only: no device, phone or network."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
PHONE = "050-1234567"
DIGITS = "972501234567"


# ---------------------------------------------------------------- fixtures and helpers

@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ב"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    empty = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ריק"}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"], building_empty=empty["id"])
    world = {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}
    world["u_a2"] = unit(world, ids["floor2"], "5")
    world["u_a2b"] = unit(world, ids["floor2"], "6")
    world["u_a3"] = unit(world, ids["floor3"], "9")
    world["u_vac"] = unit(world, ids["floor3"], "10", kind="vacant")
    world["u_b1"] = unit(world, ids["floor_b1"], "1")
    return world


def turn_on(w, on: bool = True) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     ("true" if on else "false",))


def unit(w, floor_id: str, label: str, kind: str = "apartment") -> str:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w["db"].connection() as conn:
        return store.create_unit(conn, floor_id=floor_id, label=label, kind=kind, actor=SYSTEM)["id"]


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def card(w, unit_id: str, name: str = "דנה כהן", phone: str | None = PHONE, expect: int = 201, **extra) -> dict:
    body = {"unit_id": unit_id, "name": name, "role": extra.pop("role", "tenant"), **({"phone": phone} if phone is not None else {}), **extra}
    r = w["c"].post(f"{API}/tenants/cards", json=body)
    assert r.status_code == expect, r.text
    return r.json()["card"] if expect == 201 else r.json()


def put_settings(w, body: dict) -> None:
    rev = w["c"].get(f"{API}/tenants/settings").json()["revision"]
    r = w["c"].put(f"{API}/tenants/settings", json={"revision": rev, **body})
    assert r.status_code == 200, r.text


def overview(w, building: str | None = None, user: str | None = None, expect: int = 200) -> dict:
    r = w["c"].get(f"{API}/tenants/buildings/{building or w['ids']['building']}/residents", headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def search_path(w, building: str | None = None) -> str:
    return f"{API}/tenants/buildings/{building or w['ids']['building']}/cards/search"


def cards(w, building: str | None = None, user: str | None = None, expect: int = 200, **params) -> dict:
    """One page of the list: POST .../cards/search with the filters in the body (review M2)."""
    r = w["c"].post(search_path(w, building), json=params, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def counts_of(w) -> tuple[int, int]:
    with w["db"].connection(mode="read") as conn:
        return (conn.execute("SELECT COUNT(*) FROM tenant_activity").fetchone()[0], conn.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0])


def fake_devices(monkeypatch, paired: dict[str, int]) -> None:
    """The gate row registers the real paired-device counter (services/tenants/registry.py); here a fake one."""
    from smplwise.services.tenants import registry

    monkeypatch.setattr(registry, "_DEVICE_COUNTER", [lambda conn, ids: {i: paired.get(i, 0) for i in ids}])


# ---------------------------------------------------------------- negative first

@pytest.mark.parametrize("user", [None, "olga", "nobody"])
def test_module_off_is_the_uniform_404_before_any_check(w, user):
    bind(w["c"], w["settings"], "olga", "tenants_manager", "installation", "*")
    b = w["ids"]["building"]
    for path in (f"/tenants/buildings/{b}/residents", "/tenants/buildings/nope/residents"):
        r = w["c"].get(f"{API}{path}", headers=h(user))
        assert r.status_code == 404, (path, r.text)
        assert r.json()["code"] == "not_found", (path, r.text)
    for body in ({}, {"limit": 0, "status": "bad"}, {"zzz": 1}, b"{not json"):
        kw = {"content": body, "headers": {**h(user), "content-type": "application/json"}} if isinstance(body, bytes) else {"json": body, "headers": h(user)}
        r = w["c"].post(search_path(w), **kw)
        assert r.status_code == 404 and r.json()["code"] == "not_found", (body, r.text)


def test_a_caller_without_tenants_view_and_an_unknown_building_get_404(w):
    turn_on(w)
    card(w, w["u_a2"])
    for role in ("viewer", "operator", "site_admin", "notices_manage"):
        user = f"u-{role.replace('_', '')}"
        bind(w["c"], w["settings"], user, role, "installation", "*")
        for r in (w["c"].get(f"{API}/tenants/buildings/{w['ids']['building']}/residents", headers=h(user)),
                  w["c"].post(search_path(w), json={}, headers=h(user))):
            assert r.status_code == 404, (role, r.text)
            # the card itself, in any form it could leak: its name, the masked number, the whole number (a bare "67" also turns up
            # inside the answer's random request id now and then)
            assert "דנה" not in r.text and "•67" not in r.text and "··67" not in r.text, (role, r.text)
            assert DIGITS not in r.text and "0501234567" not in r.text and not {"rows", "units", "counts"} & set(r.json()), (role, r.text)
    overview(w, "nope", expect=404)
    cards(w, "nope", expect=404)


def test_a_building_scoped_holder_never_receives_a_row_of_another_building(w):
    turn_on(w)
    card(w, w["u_a2"])
    card(w, w["u_b1"], name="יוסי לוי", phone="052-7654321")
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", w["ids"]["building"])
    mine = cards(w, user="mara", status="all")
    assert [r["name"] for r in mine["rows"]] == ["דנה כהן"]
    for r in (w["c"].get(f"{API}/tenants/buildings/{w['ids']['building_b']}/residents", headers=h("mara")),
              w["c"].post(search_path(w, w["ids"]["building_b"]), json={}, headers=h("mara"))):
        assert r.status_code == 404 and "יוסי" not in r.text
    # a unit or a floor of another building as a filter finds nothing (never that building's rows)
    assert cards(w, user="mara", unit_id=w["u_b1"])["rows"] == []
    assert cards(w, user="mara", floor_id=w["ids"]["floor_b1"])["rows"] == []


def test_a_list_never_carries_a_full_number_and_follows_the_committee_setting(w):
    turn_on(w)
    card(w, w["u_a2"])
    put_settings(w, {"values": {"privacy.phones_masked": "shown"}})
    for user, role in (("mara", "tenants_manager"), ("kobi", "tenants_committee")):
        bind(w["c"], w["settings"], user, role, "building", w["ids"]["building"])
        r = w["c"].post(search_path(w), json={}, headers=h(user))
        assert r.status_code == 200
        # the number in any longer form than its mask (short digit runs such as "4567" also turn up inside random ids now and then)
        assert DIGITS not in r.text and "0501234567" not in r.text and "1234567" not in r.text, user
        assert r.json()["rows"][0]["phone_masked"] == "•" * 6 + "67", user
        assert overview(w, user=user)["sees_phones"] is True
    put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": False}}})
    assert cards(w, user="kobi")["rows"][0]["phone_masked"] is None
    assert overview(w, user="kobi")["sees_phones"] is False
    assert cards(w, user="mara")["rows"][0]["phone_masked"].endswith("67"), "the management keeps its permission"


def test_a_phone_search_matches_a_whole_number_only_and_only_for_a_caller_who_sees_numbers(w):
    turn_on(w)
    card(w, w["u_a2"])
    card(w, w["u_a3"], name="אחר", phone="052-7654321")
    for q in ("0501234567", "+972 50-123-4567", "972501234567", "050 123 4567"):
        assert [r["name"] for r in cards(w, q=q)["rows"]] == ["דנה כהן"], q
    for q in ("1234567", "4567", "67", "05012345", "97250123"):
        assert cards(w, q=q)["rows"] == [], f"no partial digits ({q}): a search must not probe a masked number"
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    assert len(cards(w, user="kobi", q="0501234567")["rows"]) == 1, "the committee sees numbers by default"
    put_settings(w, {"buildings": {w["ids"]["building"]: {"committee.phones": False}}})
    assert cards(w, user="kobi", q="0501234567")["rows"] == [], "a caller who may not see numbers cannot find a card by one"


def test_the_reads_write_nothing_except_a_search_by_number(w):
    """Changed on purpose by the review (M1): a list is not a reveal and writes nothing - but a search by a WHOLE number confirms a
    number, so it writes one sensitive activity row and its audit row (test_a_search_by_a_whole_number_is_logged_without_the_number)."""
    turn_on(w)
    a = card(w, w["u_a2"])
    put_settings(w, {"values": {"privacy.phones_masked": "shown"}})
    before = counts_of(w)
    overview(w)
    cards(w, q="דנה", status="all")
    cards(w, q="4567")
    cards(w, unit_id=a["unit_id"])
    assert counts_of(w) == before, "no activity row and no audit row: a list is not a reveal"
    cards(w, q="0501234567", status="all")
    assert counts_of(w) == (before[0] + 1, before[1] + 1), "a search by a whole number is logged once"


def test_bad_parameters_are_a_422(w):
    turn_on(w)
    for params in ({"limit": 0}, {"limit": 101}, {"offset": -1}, {"status": "gone"}, {"role": "king"}, {"channel": "sms"}, {"consent": "maybe"},
                   {"q": "x" * 81}, {"limit": "10"}, {"q": 5}, {"zzz": 1}):
        r = w["c"].post(search_path(w), json=params)
        assert r.status_code == 422, (params, r.text)


# ---------------------------------------------------------------- search, filters, status, paging

def test_search_by_name_and_by_unit_label(w):
    turn_on(w)
    card(w, w["u_a2"], name="דנה כהן")
    card(w, w["u_a2b"], name="Dana Levi", phone="052-1111111")
    card(w, w["u_a3"], name="משה דיין", phone=None)
    assert [r["name"] for r in cards(w, q="כהן")["rows"]] == ["דנה כהן"]
    assert [r["name"] for r in cards(w, q="dana")["rows"]] == ["Dana Levi"], "case-insensitive in Latin letters"
    assert [r["name"] for r in cards(w, q="9")["rows"]] == ["משה דיין"], "a unit label matches the whole label"
    assert [r["name"] for r in cards(w, q="  כהן  ")["rows"]] == ["דנה כהן"], "spaces around the words are ignored"
    assert len(cards(w, q="")["rows"]) == 3


def test_filters_role_channel_consent_floor_and_unit(w, monkeypatch):
    turn_on(w)
    a = card(w, w["u_a2"], name="בעלת דירה", role="owner", wa_consent="yes")
    b = card(w, w["u_a2"], name="חבר ועד", role="committee_chair", phone="052-2222222")
    card(w, w["u_a3"], name="שוכר", phone=None)
    fake_devices(monkeypatch, {b["id"]: 1})
    names = lambda **p: sorted(r["name"] for r in cards(w, **p)["rows"])  # noqa: E731
    assert names(role="owner") == ["בעלת דירה"]
    assert names(role="committee_any") == ["חבר ועד"]
    assert names(channel="app") == ["חבר ועד"]
    assert names(channel="wa") == ["בעלת דירה"], "WhatsApp only: consent yes, a number, no paired phone"
    assert names(channel="none") == ["שוכר"]
    assert names(consent="yes") == ["בעלת דירה"]
    assert names(consent="unknown") == ["חבר ועד", "שוכר"]
    assert names(floor_id=w["ids"]["floor3"]) == ["שוכר"]
    assert names(unit_id=w["u_a2"]) == ["בעלת דירה", "חבר ועד"]
    row = next(r for r in cards(w)["rows"] if r["id"] == b["id"])
    assert row["channel"] == "app" and row["app"] == {"state": "paired", "link_sent_at": None, "devices": 1}
    assert next(r for r in cards(w)["rows"] if r["id"] == a["id"])["channel"] == "wa"


def test_status_current_former_and_all_with_removed_purged_and_moved_out_residents(w, monkeypatch):
    from smplwise.services.tenants import residents

    turn_on(w)
    monkeypatch.setattr(residents, "today", lambda conn: "2026-12-15")
    now = card(w, w["u_a2"], name="גרה כאן")
    coming = card(w, w["u_a2"], name="נכנסת", phone=None, lives_from="2027-01-01")
    leaving = card(w, w["u_a2b"], name="עוזב", phone=None, lives_until="2026-12-31")
    left = card(w, w["u_a2b"], name="עזב", phone="052-3333333", lives_until="2026-12-01")
    gone = card(w, w["u_a3"], name="הוסרה", phone="052-4444444")
    purged = card(w, w["u_a3"], name="נמחק", phone=None)
    assert w["c"].delete(f"{API}/tenants/cards/{gone['id']}?revision={gone['revision']}").status_code == 200
    assert w["c"].delete(f"{API}/tenants/cards/{purged['id']}?revision={purged['revision']}").status_code == 200
    with w["db"].connection() as conn:  # row PRIVACY's purge: the personal columns cleared, the tombstone kept
        conn.execute("UPDATE tenant_cards SET name = '', phone = '', phone_key = '', purged_at = '2026-12-14T00:00:00Z' WHERE id = ?", (purged["id"],))
    by = lambda **p: {r["id"]: r for r in cards(w, **p)["rows"]}  # noqa: E731
    current = by()
    assert set(current) == {now["id"], coming["id"], leaving["id"]}, "the default is the current residents"
    assert current[coming["id"]]["status"] == "incoming" and current[leaving["id"]]["status"] == "leaving" and current[now["id"]]["status"] == "current"
    former = by(status="former")
    assert set(former) == {left["id"], gone["id"], purged["id"]}
    assert former[gone["id"]]["removed"] is True and former[gone["id"]]["removed_at"] and former[gone["id"]]["phone_masked"] is None
    assert former[gone["id"]]["app"] == {"state": "none", "link_sent_at": None, "devices": 0}
    assert former[purged["id"]]["name"] == "" and former[purged["id"]]["removed"] is True, "a purged card is only 'former resident'"
    assert former[left["id"]]["removed"] is False and former[left["id"]]["status"] == "former"
    assert len(by(status="all")) == 6
    assert [r["name"] for r in cards(w, status="former", q="הוסרה")["rows"]] == ["הוסרה"]
    assert cards(w, status="former", q="0524444444")["rows"] == [], "a removed card is never found by its number"
    ov = overview(w)
    assert ov["counts"]["former"] == 3 and ov["counts"]["cards"] == 3


def test_paging_is_stable_and_carries_the_total(w):
    turn_on(w)
    for i in range(23):
        card(w, w["u_a2"] if i % 2 else w["u_a3"], name=f"דייר {i:02d}", phone=None)
    first = cards(w, limit=10)
    assert first["total"] == 23 and first["offset"] == 0 and first["limit"] == 10 and len(first["rows"]) == 10
    second = cards(w, limit=10, offset=10)
    third = cards(w, limit=10, offset=20)
    assert len(third["rows"]) == 3
    ids = [r["id"] for r in first["rows"] + second["rows"] + third["rows"]]
    assert len(set(ids)) == 23, "every card once"
    assert cards(w, limit=10, offset=40)["rows"] == [] and cards(w, limit=10, offset=40)["total"] == 23
    floors = [r["floor_level"] for r in first["rows"] + second["rows"] + third["rows"]]
    assert floors == sorted(floors, reverse=True), "the top floor first, as the building picture reads"


def test_unit_labels_sort_naturally_inside_a_floor(w):
    turn_on(w)
    u10 = unit(w, w["ids"]["floor2"], "12")
    u2 = unit(w, w["ids"]["floor2"], "2א")
    for u, n in ((u10, "בדירה 12"), (u2, "בדירה 2א"), (w["u_a2"], "בדירה 5")):
        card(w, u, name=n, phone=None)
    labels = [r["unit_label"] for r in cards(w, floor_id=w["ids"]["floor2"])["rows"]]
    assert labels == ["2א", "5", "12"]


# ---------------------------------------------------------------- the residents picture of a building

def test_overview_reach_per_unit_and_counts_with_a_fake_device_counter(w, monkeypatch):
    turn_on(w)
    app = card(w, w["u_a2"], name="עם אפליקציה")
    card(w, w["u_a2"], name="שותפה", phone="052-5555555", wa_consent="yes")
    card(w, w["u_a2b"], name="וואטסאפ", phone="052-6666666", wa_consent="yes")
    card(w, w["u_a3"], name="בלי ערוץ", phone=None)
    with w["db"].connection() as conn:
        conn.execute("UPDATE tenant_cards SET link_sent_at = '2026-12-10T08:00:00Z', link_sent_count = 1 WHERE name = 'בלי ערוץ'")
    fake_devices(monkeypatch, {app["id"]: 2})
    ov = overview(w)
    assert ov["building_id"] == w["ids"]["building"]
    reach = {u["id"]: u for u in ov["units"]}
    assert reach[w["u_a2"]]["reach"] == "app" and reach[w["u_a2"]]["cards"] == 2 and reach[w["u_a2"]]["phones"] == 2
    assert reach[w["u_a2b"]]["reach"] == "wa"
    assert reach[w["u_a3"]]["reach"] == "none" and reach[w["u_a3"]]["phones"] == 0
    assert reach[w["u_vac"]]["reach"] == "empty" and reach[w["u_vac"]]["cards"] == 0
    assert w["u_b1"] not in reach
    assert ov["counts"] == {"units": 4, "cards": 4, "app": 1, "wa": 2, "none": 1, "link_sent": 1, "former": 0}
    assert ov["limits"] == {"phones_per_unit": 4, "devices_per_phone": 2}
    # the flags of a management-company user (the system administrator holds every tenants permission, the committee marker too)
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", w["ids"]["building"])
    mine = overview(w, user="mara")
    assert mine["can_manage"] is True and mine["committee"] is False and mine["sees_phones"] is True
    assert mine["units"] == ov["units"] and mine["counts"] == ov["counts"]


def test_overview_limits_follow_the_building_override_and_the_committee_flags(w):
    turn_on(w)
    put_settings(w, {"buildings": {w["ids"]["building"]: {"pairing.phones_per_unit": 2, "pairing.devices_per_phone": 3}}})
    assert overview(w)["limits"] == {"phones_per_unit": 2, "devices_per_phone": 3}
    assert overview(w, w["ids"]["building_b"])["limits"] == {"phones_per_unit": 4, "devices_per_phone": 2}
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    ov = overview(w, user="kobi")
    assert ov["committee"] is True and ov["can_manage"] is False


def test_an_empty_building_answers_zeros(w):
    turn_on(w)
    ov = overview(w, w["ids"]["building_empty"])
    assert ov["units"] == [] and ov["counts"] == {"units": 0, "cards": 0, "app": 0, "wa": 0, "none": 0, "link_sent": 0, "former": 0}
    assert cards(w, w["ids"]["building_empty"]) == {"total": 0, "people": 0, "businesses": 0, "offset": 0, "limit": 20, "rows": []}


def test_a_row_is_the_core_card_view_plus_its_place(w, monkeypatch):
    turn_on(w)
    a = card(w, w["u_a2"], wa_consent="yes", lives_from="2026-01-01")
    fake_devices(monkeypatch, {a["id"]: 1})
    core = w["c"].get(f"{API}/tenants/units/{w['u_a2']}/cards").json()["cards"][0]
    row = cards(w)["rows"][0]
    for key, value in core.items():
        assert row[key] == value, key
    assert row["unit_label"] == "5" and row["floor_id"] == w["ids"]["floor2"] and row["floor_name"] == "קומה 2" and row["floor_level"] == 2


def test_worst_case_long_hebrew_names_and_a_full_apartment(w):
    turn_on(w)
    put_settings(w, {"buildings": {w["ids"]["building"]: {"pairing.phones_per_unit": 20}}})
    long_name = "אלכסנדרה־מרגריטה בן־שושן אבוטבול־רוזנבלום ממשפחת החשמונאים הגדולה"[:80]
    for i in range(20):
        card(w, w["u_a2"], name=f"{long_name[:70]} {i:02d}", phone=f"050-00000{i:02d}")
    card(w, w["u_a2"], name="עשרים ואחת", phone="050-0000099", expect=409)
    ov = overview(w)
    u = next(x for x in ov["units"] if x["id"] == w["u_a2"])
    assert u["cards"] == 20 and u["phones"] == 20
    page = cards(w, unit_id=w["u_a2"], limit=100)
    assert page["total"] == 20 and all(len(r["name"]) <= 80 for r in page["rows"])
    # the numbers themselves, in either form (a bare "972" also turns up inside a random hexadecimal id now and then)
    blob = json.dumps(page, ensure_ascii=False)
    assert "9725000000" not in blob and "0500000" not in blob, "no number in the list"


# ---------------------------------------------------------------- review fixes (docs/changes/TENANTS-RESIDENTS-2690.md "Review fixes")

def test_the_search_travels_in_a_body_and_never_in_the_address(w):
    """M2: the search text (a name or a phone number) is never part of a request line, which access logs and proxies keep."""
    from fastapi.routing import APIRoute, iter_route_contexts

    turn_on(w)
    card(w, w["u_a2"])
    r = w["c"].post(f"{API}/tenants/buildings/{w['ids']['building']}/cards/search", json={"q": "דנה"})
    assert r.status_code == 200 and [x["name"] for x in r.json()["rows"]] == ["דנה כהן"], r.text
    old = w["c"].get(f"{API}/tenants/buildings/{w['ids']['building']}/cards", params={"q": "0501234567"})
    assert old.status_code in (404, 405), old.text
    seen = []
    for ctx in iter_route_contexts(w["c"].app.router.routes):
        route = ctx.original_route
        if isinstance(route, APIRoute) and route.endpoint.__module__.startswith("smplwise.routers.tenants"):
            seen.append(ctx.path)
            assert "q" not in {p.name for p in route.dependant.query_params}, ctx.path
    assert any(p.endswith("/cards/search") for p in seen)


def test_a_search_by_a_whole_number_is_logged_without_the_number(w):
    """M1: a search by a whole number confirms a number, so it writes a sensitive activity row and its audit row (building, hit or not,
    never the number) before the answer; a name search and partial digits write nothing."""
    turn_on(w)
    card(w, w["u_a2"])
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    before = counts_of(w)
    assert len(cards(w, user="kobi", q="050-1234567")["rows"]) == 1
    assert cards(w, user="kobi", q="0501234568")["rows"] == []
    with w["db"].connection(mode="read") as conn:
        acts = [dict(r) for r in conn.execute("SELECT * FROM tenant_activity WHERE action = 'search.phone' ORDER BY id")]
        auds = [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action = 'tenants.search.phone' ORDER BY rowid")]
    assert counts_of(w) == (before[0] + 2, before[1] + 2)
    assert [json.loads(a["detail_json"]) for a in acts] == [{"hit": True}, {"hit": False}]
    assert {a["class"] for a in acts} == {"sensitive"} and {a["building_id"] for a in acts} == {w["ids"]["building"]}
    assert {a["actor_kind"] for a in acts} == {"user"} and len(auds) == 2
    blob = json.dumps(acts + auds, ensure_ascii=False, default=str)
    for digits in ("1234567", "1234568", "4567"):
        assert digits not in blob, digits
    after = counts_of(w)
    cards(w, user="kobi", q="דנה")
    cards(w, user="kobi", q="4567")
    cards(w, user="kobi", q="05012345")
    assert counts_of(w) == after, "a name search and partial digits are not a number search"


def test_searches_by_number_are_limited_per_user(w):
    """M1: `privacy.phone_search_per_minute` searches by number per user per minute, then 429 (nothing searched, nothing logged); the
    name search and other users are not affected."""
    turn_on(w)
    card(w, w["u_a2"])
    put_settings(w, {"values": {"privacy.phone_search_per_minute": 2}})
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", w["ids"]["building"])
    for q in ("0501234567", "0520000000"):
        cards(w, user="kobi", q=q)
    before = counts_of(w)
    r = w["c"].post(f"{API}/tenants/buildings/{w['ids']['building']}/cards/search", json={"q": "0501234567"}, headers=h("kobi"))
    assert r.status_code == 429 and r.json()["code"] == "rate_limited", r.text
    assert 1 <= r.json()["details"]["retry_after_s"] <= 61 and "1234567" not in r.text
    assert counts_of(w) == before, "a refused search searched nothing and logs nothing"
    assert cards(w, user="kobi", q="דנה")["total"] == 1, "the name search is not limited"
    assert cards(w, user="mara", q="0501234567")["total"] == 1, "the limit is per user"


def test_a_committee_member_sees_no_consent_no_dates_and_no_former_residents(w, monkeypatch):
    """L2 (owner decision 15.12): a caller without `tenants.manage` on the building gets what CR 7.1 gives `tenants.view` - names,
    apartments, roles, the app state - and no consent, no dates, no former residents; the management sees all of it."""
    from smplwise.services.tenants import residents

    turn_on(w)
    monkeypatch.setattr(residents, "today", lambda conn: "2026-12-15")
    card(w, w["u_a2"], name="וואטסאפ", wa_consent="yes")
    card(w, w["u_a2b"], name="נכנסת", phone="052-1111111", lives_from="2027-01-01", lang="en")
    card(w, w["u_a3"], name="עזב", phone="052-2222222", lives_until="2026-12-01")
    gone = card(w, w["u_a3"], name="הוסרה", phone="052-3333333")
    assert w["c"].delete(f"{API}/tenants/cards/{gone['id']}?revision={gone['revision']}").status_code == 200
    bind(w["c"], w["settings"], "kobi", "tenants_committee", "building", w["ids"]["building"])
    bind(w["c"], w["settings"], "tali", "tenants_treasurer", "building", w["ids"]["building"])
    for user in ("kobi", "tali"):
        rows = cards(w, user=user, status="all")["rows"]
        assert sorted(r["name"] for r in rows) == ["וואטסאפ", "נכנסת"], user
        for r in rows:
            assert (r["wa_consent"], r["lives_from"], r["lives_until"], r["lang"]) == (None, None, None, None), (user, r)
            assert r["status"] == "current" and r["channel"] in ("app", "none"), (user, r)
        assert cards(w, user=user, status="former") == {"total": 0, "people": 0, "businesses": 0, "offset": 0, "limit": 20, "rows": []}, user
        assert cards(w, user=user, channel="wa")["rows"] == [], user
        assert cards(w, user=user, consent="no")["total"] == 2, f"{user}: the consent filter is the management's (ignored)"
        ov = overview(w, user=user)
        assert ov["counts"]["wa"] == 0 and ov["counts"]["former"] == 0 and ov["counts"]["none"] == 2, (user, ov["counts"])
        assert all(u["reach"] != "wa" and u["former"] == 0 for u in ov["units"]), (user, ov["units"])
        assert ov["committee"] is True and ov["can_manage"] is False
    bind(w["c"], w["settings"], "mara", "tenants_manager", "building", w["ids"]["building"])
    full = {r["name"]: r for r in cards(w, user="mara", status="all")["rows"]}
    assert set(full) == {"וואטסאפ", "נכנסת", "עזב", "הוסרה"}
    assert full["וואטסאפ"]["wa_consent"] == "yes" and full["וואטסאפ"]["channel"] == "wa"
    assert full["נכנסת"]["status"] == "incoming" and full["נכנסת"]["lives_from"] == "2027-01-01" and full["נכנסת"]["lang"] == "en"
    assert full["עזב"]["status"] == "former"
    mine = overview(w, user="mara")
    assert mine["counts"]["wa"] == 1 and mine["counts"]["former"] == 2 and mine["committee"] is False
