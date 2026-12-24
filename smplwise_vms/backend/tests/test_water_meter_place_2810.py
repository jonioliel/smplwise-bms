"""METERS-RATIO-REST-2810: the place of a water meter is set on its card, by who manages the water meters - also without any permission on electricity."""
from __future__ import annotations

from conftest import as_user, bind
from test_meters_easy_connect_2780 import API, M3, audits, connect, device, pick, turn_on, unit, w  # noqa: F401 - the fixture

WATER = f"{API}/infra/water"


def manager(w, *permissions: str) -> dict[str, str]:  # noqa: F811
    """Who may do these things only."""
    w["c"].get(f"{API}/me", headers=as_user("noa"))
    r = w["c"].post(f"{API}/access/roles", json={"name": "water only", "permissions": list(permissions), "sensitive": []})
    assert r.status_code == 201, r.text
    bind(w["c"], w["settings"], "noa", r.json()["id"], "installation", "*")
    return as_user("noa")


def garden(w) -> str:  # noqa: F811
    turn_on(w, "water.enabled")
    device(w, "d1", "Garden", {"garden_water": ("Water", "12.5", M3)})
    connect(w, [{**pick("sensor.garden_water", "garden"), "medium": "water"}])
    [m] = w["c"].get(f"{WATER}/meters").json()["items"]
    assert m["place"] is None
    return m["id"]


def test_the_place_of_a_water_meter_is_chosen_from_the_floors_and_the_units(w):  # noqa: F811
    mid, floor = garden(w), w["ids"]["floor2"]
    turn_on(w, "tenants.enabled")
    five = unit(w, floor, "5")
    assert [u["id"] for u in w["c"].get(f"{WATER}/places").json()["units"]] == [five]
    noa = manager(w, "water.view", "water.manage")
    assert w["c"].get(f"{API}/energy/connect/places", headers=noa).status_code == 403, "the list of the electricity meters is not hers"
    r = w["c"].get(f"{WATER}/places", headers=noa)
    assert r.status_code == 200 and floor in {f["id"] for f in r.json()["floors"]}, r.text
    assert r.json()["units"] == [], "who does not see the units is not told about them"
    m = w["c"].get(f"{WATER}/meters/{mid}", headers=noa).json()
    r = w["c"].patch(f"{WATER}/meters/{mid}", json={"revision": m["revision"], "floor_id": floor, "unit_id": None}, headers=noa)
    assert r.status_code == 200 and (r.json()["place"]["floor_id"], r.json()["place"]["unit_id"]) == (floor, None), r.text
    assert w["c"].patch(f"{WATER}/meters/{mid}", json={"revision": m["revision"], "floor_id": None, "unit_id": None}, headers=noa).status_code == 409, "a card that is old"
    r = w["c"].patch(f"{WATER}/meters/{mid}", json={"revision": m["revision"] + 1, "floor_id": None, "unit_id": None}, headers=noa)
    assert r.status_code == 200 and r.json()["place"] is None
    assert len(audits(w, "infra.water.meter.update")) == 2


def test_the_places_are_not_shown_to_who_only_looks(w):  # noqa: F811
    garden(w)
    assert w["c"].get(f"{WATER}/places", headers=manager(w, "water.view")).status_code == 403


def test_with_the_module_off_there_is_no_list(w):  # noqa: F811
    off = w["c"].get(f"{WATER}/meters")
    r = w["c"].get(f"{WATER}/places")
    assert (r.status_code, r.json()["code"]) == (off.status_code, off.json()["code"])
