"""LOST-EDITS-REST-C-2830: two managers with the same page of the tickets settings open: a category, and the costs of a department; and two
administrators with the bus times or with the layout of the remote of the screens. Whoever saves second changes
only what he changed himself; what both changed is refused and named, also when it is pressed again. An older page, which does not say what it saw, saves as
before. Every name is invented."""
from __future__ import annotations

from typing import Any

import pytest
from test_media_api import m, sections  # noqa: F401 - m is the fixture: two screens
from tickets_world import API, MAINT, World, build

from smplwise.error_text import tpl, word
from smplwise.routers import brand, tickets_costs, transit

COSTS = f"{API}/tickets/costs/departments"


@pytest.fixture()
def w(settings) -> World:
    return build(settings)


def _category(w: World, name: str) -> dict[str, Any]:
    r = w.c.post(f"{API}/tickets/admin/departments/{MAINT}/categories", json={"name": name})
    assert r.status_code in (200, 201), r.text
    return next(c for c in r.json()["categories"] if c["name"] == name)


def _save(w: World, cat: dict[str, Any], was: dict[str, Any] | None = None, **sent: Any) -> tuple[int, dict[str, Any]]:
    r = w.c.patch(f"{API}/tickets/admin/categories/{cat['id']}", json={**sent, **({} if was is None else {"was": was})})
    got = r.json()
    return r.status_code, next(c for c in got["categories"] if c["id"] == cat["id"]) if r.status_code == 200 else got


def test_a_category_keeps_what_the_other_manager_saved(w):
    parent, cat = _category(w, "בדיקה א"), _category(w, "בדיקה ב")
    assert _save(w, cat, {"domains": []}, domains=["climate"])[0] == 200
    status, now = _save(w, cat, {"parent_id": None}, parent_id=parent["id"])
    assert (status, now["parent_id"], now["domains"]) == (200, parent["id"], ["climate"])


def test_a_field_of_a_category_that_both_changed_is_refused_again_and_again(w):
    cat = _category(w, "בדיקה ב")
    assert _save(w, cat, {"domains": []}, domains=["climate"])[0] == 200
    for _ in range(2):
        status, error = _save(w, cat, {"domains": []}, domains=["fan"])
        assert (status, error["code"], error["details"]["fields"]) == (409, "changed_meanwhile", ["domains"])
    assert _save(w, cat, {"domains": ["climate"]}, domains=["fan"])[1]["domains"] == ["fan"]


def test_both_managers_chose_the_same(w):
    cat = _category(w, "בדיקה ב")
    for _ in range(2):
        assert _save(w, cat, {"domains": []}, domains=["climate"])[0] == 200


def test_a_field_that_does_not_say_what_it_was_is_refused_and_an_older_page_saves_as_before(w):
    cat = _category(w, "בדיקה ב")
    assert _save(w, cat, {}, domains=["climate"])[0] == 422
    status, now = _save(w, cat, None, domains=["fan"])
    assert (status, now["domains"]) == (200, ["fan"])


def _costs(w: World) -> dict[str, Any]:
    row = next(d for d in w.c.get(COSTS).json()["departments"] if d["id"] == MAINT)
    return {k: row[k] for k in ("cost_claim", "claim_window_days", "allowed_line_kinds")}


def _press(w: World, changes: dict[str, Any], was: dict[str, Any], user: str | None = None, dept: str = MAINT):
    return w.c.patch(f"{COSTS}/{dept}", json={"changes": changes, "was": was}, headers=w.h(user) if user else {})


def test_each_press_in_the_costs_of_a_department_changes_one_field(w):
    was = _costs(w)
    for changes in ({"cost_claim": "required"}, {"claim_window_days": 21}, {"allowed_line_kinds": ["labor", "travel"]}):  # each of a page that was opened before all of them
        r = _press(w, changes, was)
        assert r.status_code == 200, r.text
    assert _costs(w) == {"cost_claim": "required", "claim_window_days": 21, "allowed_line_kinds": ["labor", "travel"]}


@pytest.mark.parametrize(("field", "one", "two"), [("cost_claim", "required", "off"), ("claim_window_days", 21, 30), ("allowed_line_kinds", ["labor"], ["labor", "parts"])])
def test_a_field_of_the_costs_that_both_changed_is_refused(w, field, one, two):
    was = _costs(w)
    assert _press(w, {field: one}, was).status_code == 200
    for _ in range(2):
        r = _press(w, {field: two}, was)
        assert (r.status_code, r.json()["code"], r.json()["details"]["fields"]) == (409, "changed_meanwhile", [field])
    assert _costs(w)[field] == one
    assert _press(w, {field: None}, _costs(w)).status_code == 200
    assert _costs(w)[field] is None


def test_the_costs_of_a_department_refuse_what_they_refused_before(w):
    was = _costs(w)
    for changes in ({"claim_window_days": 91}, {"claim_window_days": 0}, {"cost_claim": "sometimes"}, {"allowed_line_kinds": ["parts"]}, {"name": "x"}, {}):
        assert _press(w, changes, {**was, "name": "y"}).status_code == 422, changes
    assert _press(w, {"cost_claim": "off"}, was, user="vic").status_code == 403
    assert _press(w, {"cost_claim": "off"}, was, dept="dept-nowhere").status_code == 404
    assert _costs(w) == was


BUS = f"{API}/transit/settings"


def _bus(w: World) -> dict[str, Any]:
    cfg = w.c.get(BUS).json()["config"]
    return {**cfg, "stops": [{"code": s["code"], "name": s["name"]} for s in cfg["stops"]]}


def _bus_save(w: World, changes: dict[str, Any], was: dict[str, Any], user: str | None = None):
    return w.c.patch(BUS, json={"changes": changes, "was": {k: was[k] for k in changes if k in was}}, headers=w.h(user) if user else {})


ONE, TWO, THREE = ({"code": 100 + n, "name": f"stop {n}"} for n in (1, 2, 3))


@pytest.fixture()
def bus(w) -> World:
    assert _bus_save(w, {"stops": [ONE, TWO]}, _bus(w)).status_code == 200
    return w


def test_each_press_in_the_bus_times_changes_what_it_says(bus):
    was = _bus(bus)
    for changes in ({"stale_grace_min": 45}, {"stops": [ONE, TWO, THREE]}, {"stops": [{**ONE, "name": "the gate"}, TWO]}, {"enabled": True}):  # each of a page that was opened before
        r = _bus_save(bus, changes, was)
        assert r.status_code == 200, r.text
    now = _bus(bus)
    assert (now["stale_grace_min"], now["enabled"], now["stops"]) == (45, True, [{**ONE, "name": "the gate"}, TWO, THREE])


@pytest.mark.parametrize(("one", "two", "field"), [
    ({"stale_grace_min": 45}, {"stale_grace_min": 50}, "stale_grace_min"),
    ({"stops": [{**ONE, "name": "the gate"}, TWO]}, {"stops": [{**ONE, "name": "the yard"}, TWO]}, "stops:101"),
    ({"stops": [{**ONE, "name": "the gate"}, TWO]}, {"stops": [TWO]}, "stops:101"),
], ids=["a number", "the name of a stop", "a stop that was renamed is taken off"])
def test_what_both_changed_in_the_bus_times_is_refused(bus, one, two, field):
    was = _bus(bus)
    assert _bus_save(bus, one, was).status_code == 200
    now = _bus(bus)
    for _ in range(2):
        r = _bus_save(bus, two, was)
        assert (r.status_code, r.json()["code"], r.json()["details"]["fields"]) == (409, "changed_meanwhile", [field])
    assert _bus(bus) == now
    assert _bus_save(bus, two, now).status_code == 200


def test_the_order_of_the_stops_is_kept_beside_a_new_name(bus):
    was = _bus(bus)
    assert _bus_save(bus, {"stops": [TWO, ONE]}, was).status_code == 200
    assert _bus_save(bus, {"stops": [{**ONE, "name": "the gate"}, TWO]}, was).status_code == 200
    assert _bus(bus)["stops"] == [TWO, {**ONE, "name": "the gate"}]


def test_the_bus_times_refuse_what_they_refused_before(bus):
    was = _bus(bus)
    for changes in ({"stale_grace_min": 999}, {"stale_grace_min": None}, {"stops": "all"}, {"stops": [{"code": "x", "name": ""}]}, {"stops": [ONE, ONE]}, {"poll_s": 20},
                    {"stops": [ONE, TWO, *({"code": n, "name": ""} for n in (201, 202, 203))]}, {"other": 1}, {}):
        assert _bus_save(bus, changes, {**was, "other": 0}).status_code == 422, changes
    assert _bus_save(bus, {"stale_grace_min": 45}, was, user="vic").status_code == 403
    assert _bus(bus) == was


def test_a_refused_value_is_named_as_the_page_names_it(w, bus):
    for r, he, en in ((_bus_save(bus, {"stale_grace_min": None}, _bus(bus)), "נתונים אחרונים כשהמקור לא עונה", "Last-known data while the source is down"),
                      (_bus_save(bus, {"clock_after_min": "soon"}, _bus(bus)), "מעבר לשעון", "Switch to clock time"),
                      (_press(w, {"claim_window_days": 91}, _costs(w)), "ימים להגשה", "Days to submit")):
        assert (r.status_code, r.json()["user_message"]) == (422, f"הערך אינו תקין: {he}"), r.text
        assert tpl("הערך אינו תקין: {field_text}", field_text=he).render("en") == f"The value is not valid: {en}"
    for body, names in ((brand.BrandBody, brand._FIELD_TEXT), (transit.ConfigIn, transit._FIELD_TEXT), (tickets_costs.DepartmentCostsBody, tickets_costs._DEPT_FIELD_TEXT)):
        assert set(names) == set(body.model_fields) and all(word(n, "en") != n for n in names.values()), body


REMOTE = f"{API}/multimedia/remote-default"


def _swapped(cfg: dict[str, Any]) -> list[dict[str, Any]]:
    one, two, *rest = cfg["sections"]
    return [two, one, *rest]


def test_the_layout_of_the_remote_keeps_what_the_other_one_saved(m):  # noqa: F811
    c = m[1]
    was = {k: c.get(REMOTE).json()[k] for k in ("sections", "more")}
    assert c.put(REMOTE, json={**was, "more": ["text"], "was": was}).status_code == 200
    r = c.put(REMOTE, json={"sections": _swapped(was), "more": was["more"], "was": was})
    assert (r.status_code, r.json()["sections"], r.json()["more"]) == (200, _swapped(was), ["text"])
    for _ in range(2):
        r = c.put(REMOTE, json={"sections": was["sections"], "more": ["nums"], "was": was})
        assert (r.status_code, r.json()["code"], r.json()["details"]["fields"]) == (409, "changed_meanwhile", ["more"])
    assert c.put(REMOTE, json={"sections": sections(), "more": []}).json()["more"] == [], "an older page saves as before"


def test_the_remote_of_one_screen_is_not_saved_over_another_edit(m):  # noqa: F811
    c, key = m[1], m[3]["samsung"]
    url = f"{API}/multimedia/devices/{key}"
    read = lambda: c.get(f"{url}?curation=1").json()  # noqa: E731
    first = read()
    own = {"sections": sections(), "more": ["text"]}
    assert c.put(f"{url}/remote", json={"remote": own, "revision": first["edit_revision"]}).status_code == 200
    for _ in range(2):
        r = c.put(f"{url}/remote", json={"remote": {**own, "more": []}, "revision": first["edit_revision"]})
        assert (r.status_code, r.json()["code"]) == (409, "changed_meanwhile")
    now = read()
    assert (now["remote"]["more"], now["edit_revision"] != first["edit_revision"]) == (["text"], True)
    assert c.put(f"{url}/remote", json={"remote": {**own, "more": []}, "revision": now["edit_revision"]}).status_code == 200
    assert c.put(f"{url}/remote", json={"remote": None}).status_code == 200, "an older page saves as before"
    assert "edit_revision" not in c.get(url).json()
