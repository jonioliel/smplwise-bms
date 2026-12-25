"""METER-NAME-ORDER-2800: a list of meters is in the order a person counts ("Office 2" before "Office 10"), on every screen and paper, and a bill that
was already issued stays as it was, to the last byte. Fake states and invented names only."""
from __future__ import annotations

import datetime as dt

import pytest
import test_water_billing_s3 as water_bill
from tenants_gate_world import set_switch
from test_customer_parts_2780 import NOW, account, dana, g, parts, put  # noqa: F401 - fixtures
from test_energy_integration import _draft, local, rid, world  # noqa: F401 - the fixture
from test_energy_store import add_meter, feed
from test_meter_control_upgrade_2780 import _differ, rows_of
from test_meters_easy_connect_2780 import API, ENERGY, KWH, M3, connect, device, pick, turn_on, w  # noqa: F401 - the fixture
from test_water_billing_s3 import app as water_app  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import building_report, building_report_extra, energy_store, meter_places
from smplwise.services import energy_formula as fx
from smplwise.services import water_meters as wm
from smplwise.services.natural_name import by_name, name_key

WATER = f"{API}/infra/water"
MIXED = ("Office 10", "Office 2", "Office 1", "Office 11", "Lift")
COUNTED = ["Lift", "Office 1", "Office 2", "Office 10", "Office 11"]
MONTH = (int(dt.datetime(2026, 8, 31, 21, tzinfo=dt.timezone.utc).timestamp()), int(dt.datetime(2026, 9, 30, 21, tzinfo=dt.timezone.utc).timestamp()))


@pytest.mark.parametrize("names", [
    ["משרד 1", "משרד 2", "משרד 3", "משרד 10", "משרד 11", "משרד 100"],
    ["לוח קומה -2", "לוח קומה -1", "לוח קומה 0", "לוח קומה 1", "לוח קומה 10"],  # a floor under the ground is before the ground
    ["קומה (-2)", "קומה (-1)", "קומה 0", "קומה 1", "קומה 10"],  # SENSOR-PICK-FAST-2810: the other ways to write such a floor
    ["קומה-2", "קומה-1", "קומה 0", "קומה 1", "קומה 10"],
    ["לוח קומה -3", "לוח קומה (-2)", "לוח קומה\u20131", "לוח קומה 0", "לוח קומה 2"],
    ["מונה בקומה-2 מזרח", "מונה בקומה (\u22121) מזרח", "מונה בקומה [-1] צפון", "מונה בקומה 3 מזרח"],
    ["דירה-1", "דירה-2", "דירה-10"], ["Panel-1", "Panel-2", "Panel-10"], ["קומה - 1", "קומה - 2"],  # after another word, or with a space after it, it is a dash
    ["א (1-2)", "א (1-10)", "א (2-1)"],
    ["א 1-2", "א 1-10", "א 2-1"],  # a dash between two numbers is a dash
    ["חנות 1א", "חנות 1ב", "חנות 2", "חנות 10א"],
    ["משרד 1", "משרד2", "משרד  3", "\u200fמשרד 4", "משרד 10"],  # a space too many, a missing one and a mark of direction do not move a name
    ["office 1", "Office 2", "office 10"],
    ["3 phase", "20 amps", "Board"],
    ["", "5²", "x"],  # a digit that is not a number is a letter
])
def test_names_are_in_the_order_a_person_counts(names):
    assert sorted(reversed(names), key=name_key) == names


def test_two_meters_of_one_name_keep_one_order():
    rows = [{"id": i, "display_name": "Office 1"} for i in "cab"]
    assert [r["id"] for r in by_name(rows)] == ["a", "b", "c"] and by_name([]) == []
    assert [r["id"] for r in by_name([{"id": "b", "display_name": None}, {"id": "a", "display_name": "x"}])] == ["b", "a"]


@pytest.fixture()
def house(w):  # noqa: F811
    """The same five names as electricity meters, as water meters, and as sensors that are not meters yet."""
    turn_on(w, "water.enabled")
    floor = w["ids"]["floor2"]
    items = []
    for i, name in enumerate(MIXED):
        device(w, f"e{i}", name, {f"e{i}_energy": ("", "1500", KWH)})
        device(w, f"w{i}", name, {f"w{i}_water": ("", "5", M3)})
        items += [pick(f"sensor.e{i}_energy", name, floor_id=floor), {**pick(f"sensor.w{i}_water", name, floor_id=floor), "medium": "water"}]
        for kind, attrs in (("s", KWH), ("v", M3)):
            device(w, f"{kind}{i}", f"New {name}", {f"{kind}{i}": ("", "7", attrs)})
    assert connect(w, items)["created"] == 10
    return w


def names(items: list[dict], key: str = "name") -> list[str]:
    return [i[key] for i in items]


def test_every_list_of_meters_is_in_that_order(house):
    c, db = house["c"], house["db"]

    def ask(path: str, **params) -> dict:
        r = c.get(path, params=params)
        assert r.status_code == 200, r.text
        return r.json()

    assert names(ask(f"{ENERGY}/meters")["items"], "display_name") == COUNTED
    assert names(ask(f"{ENERGY}/meter-tree")["items"]) == COUNTED, "which meter feeds which"
    assert names(ask(f"{WATER}/meters")["items"], "display_name") == COUNTED
    assert names(ask(f"{WATER}/consumption")["items"], "display_name") == COUNTED
    with db.connection(mode="read") as conn:
        placed = meter_places.placed_meters(conn, floor_id=house["ids"]["floor2"])
    assert [(m.medium, m.name) for m in placed] == [(kind, n) for kind in ("electricity", "water") for n in COUNTED]


@pytest.mark.parametrize("medium", ["electricity", "water"])
def test_the_form_of_a_new_account_offers_them_in_that_order(house, medium):
    """The list whoever keeps the customers gets, who has neither the prices nor the screens of the meters."""
    set_switch(house["db"], "customers.enabled", True)
    r = house["c"].get(f"{API}/customers/account-choices", params={"medium": medium})
    assert r.status_code == 200, r.text
    assert names(r.json()["meters"]) == COUNTED


def test_the_choice_of_a_sensor_is_in_that_order_and_so_is_its_cut(house):
    for path in (f"{ENERGY}/candidates", f"{WATER}/candidates"):
        def new(path: str = path, **params) -> list[str]:
            r = house["c"].get(path, params={"q": "New", "include_rejected": False, **params})
            assert r.status_code == 200, r.text
            return names(r.json()["items"])

        assert new() == [f"New {n}" for n in COUNTED], path
        assert new(limit=3) == [f"New {n}" for n in COUNTED[:3]], path


def test_the_monthly_report_is_in_that_order(house):
    with house["db"].connection(mode="read") as conn:
        power = building_report.energy(conn, energy_store.store_for(house["settings"]), wm.tz_of(conn), *MONTH)
        water = building_report_extra.water(conn, wm.store_for(house["settings"]), wm.tz_of(conn), *MONTH)
    assert names(power["meters"]) == COUNTED and names(water["meters"]) == COUNTED


def test_the_meters_of_a_customer_are_in_that_order(g, dana):  # noqa: F811
    account(g, dana["billing"]["id"], "ac1")
    for i, name in enumerate(MIXED):
        put(g, "energy_meters", id=f"m{i}", source_ref=f"sensor.m{i}", display_name=name, unit="kWh", unit_factor=1000, status="active", created_at=NOW, updated_at=NOW)
        put(g, "energy_account_meters", account_id="ac1", meter_id=f"m{i}")
    assert names(parts(g, dana)["meters"]) == COUNTED


WROTE = ("Office 1", "Office 10", "Office 2")  # as the lists were before: the order of the letters


def _account(c, acc: dict, formula: str) -> str:
    r = c.post(f"{ENERGY}/accounts", json={"name": "offices", "customer_id": acc["customer"]["id"], "formula": {"text": formula}, "tariff_id": acc["tariff"]["id"],
                                           "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"})
    assert r.status_code == 201, r.text
    return r.json()["id"]


@pytest.fixture()
def offices(world):  # noqa: F811
    c, _settings, db, store, _mid, acc = world
    for name, last in (("Mains", 900_000), *((n, 200_000) for n in WROTE)):
        feed(store, add_meter(db, name), [(local(2026, 9, 1), 100_000), (local(2026, 10, 1), last), (local(2026, 10, 2), last + 1_000)])
    return c, db, acc


@pytest.mark.parametrize("formula, listed, kwh", [
    ("[Office 1] + [Office 10] + [Office 2]", ["Office 1", "Office 2", "Office 10"], "300.00"),
    ("[Mains] - [Office 1] - [Office 10] - [Office 2]", ["Mains", "Office 1", "Office 2", "Office 10"], "500.00"),  # what is taken off comes after what it is taken from
    ("[Office 2] - [Office 1] + [Mains]", ["Mains", "Office 2", "Office 1"], "800.00"),
])
def test_a_new_bill_lists_its_meters_in_that_order(offices, formula, listed, kwh):
    """On the paper, in "so far this month" and in the trial of a calculation. The calculation itself is as the person wrote it, and so is its result."""
    c, _db, acc = offices
    aid = _account(c, acc, formula)
    made = c.get(f"{ENERGY}/bills/{_draft(c, aid)['id']}").json()
    assert names(made["snapshot"]["meters"]) == listed and made["kwh"] == kwh
    assert made["snapshot"]["account"]["formula"]["text"] == c.get(f"{ENERGY}/accounts/{aid}").json()["formula"]["text"]
    tried = c.post(f"{ENERGY}/formula/check", json={"formula": {"text": formula}, "period": {"from": "2026-09-01", "to": "2026-09-30"}}).json()
    assert names(tried["preview"]["meters"]) == listed and tried["preview"]["result_kwh"] == kwh


def test_a_bill_that_was_issued_stays_as_it_was(offices, monkeypatch):
    """Issued by the version before, with its meters in the order of the letters: it is the same to the last byte, on the screen and in the tables."""
    c, db, acc = offices
    aid = _account(c, acc, " + ".join(f"[{n}]" for n in WROTE))
    with monkeypatch.context() as before:
        before.setattr(fx, "listed", lambda comp, _names: comp.meter_ids, raising=False)
        made = _draft(c, aid)
        assert c.post(f"{ENERGY}/bills/{made['id']}/issue", json={"row_version": made["row_version"], "client_request_id": rid()}).status_code == 200
        sealed, stored = c.get(f"{ENERGY}/bills/{made['id']}").json(), rows_of(db, made["id"])
    assert tuple(names(sealed["snapshot"]["meters"])) == WROTE and sealed["kwh"] == "300.00"

    assert [n for n in names(c.get(f"{ENERGY}/meters").json()["items"], "display_name") if n in WROTE] == ["Office 1", "Office 2", "Office 10"]
    assert _differ(sealed, c.get(f"{ENERGY}/bills/{made['id']}").json()) == [] and rows_of(db, made["id"]) == stored
    fixed = c.post(f"{ENERGY}/bills/{made['id']}/correct", json={"client_request_id": rid()})
    assert fixed.status_code == 201, fixed.text
    assert names(fixed.json()["snapshot"]["meters"]) == ["Office 1", "Office 2", "Office 10"] and fixed.json()["kwh"] == "300.00"
    assert _differ(sealed["snapshot"], c.get(f"{ENERGY}/bills/{made['id']}").json()["snapshot"]) == [], "a correction is a bill of its own"


def test_a_water_bill_lists_its_meters_in_that_order(water_app):  # noqa: F811
    c, settings = water_app
    ids = water_bill.setup_billing(c, settings)
    with Database(settings.db_path).connection(durable=False) as conn:
        for key, name in (("main", "Mains"), ("apt", "Office 10"), ("garden", "Office 2")):
            conn.execute("UPDATE water_meters SET display_name = ? WHERE id = ?", (name, ids[key]))
    acc = water_bill.account(c, ids, "losses", fx.preset("main_minus_subs", [ids["main"], ids["apt"], ids["garden"]], ids["main"]))
    made = water_bill.bill(c, acc["id"])
    assert names(made["snapshot"]["meters"]) == ["Mains", "Office 2", "Office 10"] and made["m3"] == "7.200"
    assert names(c.get(f"{WATER}/accounts/{acc['id']}/status").json()["meters"]) == ["Mains", "Office 2", "Office 10"]
