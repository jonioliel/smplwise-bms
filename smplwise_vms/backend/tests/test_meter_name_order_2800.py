"""METER-NAME-ORDER-2800: a list of meters is in the order a person counts ("Office 2" before "Office 10"), on every screen and paper, and a bill that
was already issued stays as it was, to the last byte. Fake states and invented names only."""
from __future__ import annotations

import datetime as dt

import pytest
from test_customer_parts_2780 import NOW, account, dana, g, parts, put  # noqa: F401 - fixtures
from test_energy_integration import _draft, local, rid, world  # noqa: F401 - the fixture
from test_energy_store import add_meter, feed
from test_meter_control_upgrade_2780 import _differ, rows_of
from test_meters_easy_connect_2780 import API, ENERGY, KWH, M3, connect, device, pick, turn_on, w  # noqa: F401 - the fixture

from smplwise.services import building_report, building_report_extra, energy_store, meter_places
from smplwise.services import water_meters as wm
from smplwise.services.natural_name import by_name, name_key

WATER = f"{API}/infra/water"
MIXED = ("Office 10", "Office 2", "Office 1", "Office 11", "Lift")
COUNTED = ["Lift", "Office 1", "Office 2", "Office 10", "Office 11"]
MONTH = (int(dt.datetime(2026, 8, 31, 21, tzinfo=dt.timezone.utc).timestamp()), int(dt.datetime(2026, 9, 30, 21, tzinfo=dt.timezone.utc).timestamp()))


@pytest.mark.parametrize("names", [
    ["משרד 1", "משרד 2", "משרד 3", "משרד 10", "משרד 11", "משרד 100"],
    ["לוח קומה -2", "לוח קומה -1", "לוח קומה 0", "לוח קומה 1", "לוח קומה 10"],  # a floor under the ground is before the ground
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
    account(g, dana["energy_customer_id"], "ac1")
    for i, name in enumerate(MIXED):
        put(g, "energy_meters", id=f"m{i}", source_ref=f"sensor.m{i}", display_name=name, unit="kWh", unit_factor=1000, status="active", created_at=NOW, updated_at=NOW)
        put(g, "energy_account_meters", account_id="ac1", meter_id=f"m{i}")
    assert names(parts(g, dana)["meters"]) == COUNTED


def test_a_bill_keeps_the_order_of_its_calculation(world):  # noqa: F811
    """The order of the meters on a bill is the one the person wrote. An issued bill is the same to the last byte after the lists were read, and a new
    one of the same account has its meters in the same order."""
    c, settings, db, store, _mid, acc = world
    wrote = ("Office 1", "Office 10", "Office 2")
    for name in wrote:
        feed(store, add_meter(db, name), [(local(2026, 9, 1), 100_000), (local(2026, 10, 1), 200_000), (local(2026, 10, 2), 201_000)])
    r = c.post(f"{ENERGY}/accounts", json={"name": "offices", "customer_id": acc["customer"]["id"], "formula": {"text": " + ".join(f"[{n}]" for n in wrote)}, "tariff_id": acc["tariff"]["id"],
                                           "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"})
    assert r.status_code == 201, r.text
    made = _draft(c, r.json()["id"])
    assert c.post(f"{ENERGY}/bills/{made['id']}/issue", json={"row_version": made["row_version"], "client_request_id": rid()}).status_code == 200
    sealed, stored = c.get(f"{ENERGY}/bills/{made['id']}").json(), rows_of(db, made["id"])
    assert tuple(names(sealed["snapshot"]["meters"])) == wrote and sealed["kwh"] == "300.00"

    assert [n for n in names(c.get(f"{ENERGY}/meters").json()["items"], "display_name") if n in wrote] == ["Office 1", "Office 2", "Office 10"]
    assert _differ(sealed, c.get(f"{ENERGY}/bills/{made['id']}").json()) == [] and rows_of(db, made["id"]) == stored
    r = c.post(f"{ENERGY}/bills/{made['id']}/correct", json={"client_request_id": rid()})
    assert r.status_code == 201 and tuple(names(r.json()["snapshot"]["meters"])) == wrote, r.text
