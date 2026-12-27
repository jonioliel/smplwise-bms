"""RULES-DEVICES-2830: a rule that names devices is shown to each person by his own reach. What is left out is counted, and a save by whoever was not
shown a device leaves it as it was.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import json
from typing import Any

import pytest
from automations_fixture import autos_app  # noqa: F401 - autos_app is a fixture
from conftest import as_user, bind
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import API, _deny, _role, house  # noqa: F401 - house is a fixture

from smplwise.db import now_iso

LOBBY, SPOT, GARDEN = "light.lobby", "light.lobby_spot", "light.garden"  # on the denied floor, on the other one, nowhere
HIDDEN = "hidden_entities"


@pytest.fixture()
def w(house):  # noqa: F811
    """`all` manages the rules of the whole installation; `page` is denied that role on the lobby's floor, `see` only a role that reads devices."""
    c, s, app = house["c"], house["s"], house["app"]
    floor = ("floor", house["ids"]["floor2"])
    manage = _role(c, "מנהל חוקים", "map.read", "devices.read", "entity.state.read", "events.read", "rules.manage")
    read = _role(c, "צופה בהתקנים", "map.read", "devices.read", "entity.state.read")
    for user in ("all", "page", "see"):
        bind(c, s, user, manage, "installation", "*")
    _deny(app, "page", manage, floor)
    _deny(app, "see", read, floor)
    return house


def _new(w: dict[str, Any], user: str, *entities: str, **scope: Any) -> Any:
    body = {"name": "חוק", "trigger": {"types": ["other"]}, "scope": {"entity_ids": list(entities), **scope}, "window": {}, "cooldown_s": 0, "actions": []}
    return w["c"].post(f"{API}/rules", json=body, headers=as_user(user))


def _get(w: dict[str, Any], rule: str, user: str) -> dict[str, Any]:
    r = w["c"].get(f"{API}/rules/{rule}", headers=as_user(user))
    assert r.status_code == 200, r.text
    listed = w["c"].get(f"{API}/rules", headers=as_user(user))
    assert next(x for x in listed.json()["rules"] if x["id"] == rule) == r.json(), "the list and the rule say the same"
    return r.json()


def _save(w: dict[str, Any], rule: str, user: str, entities: list[str] | None = None, **more: Any) -> Any:
    """As the editor saves: what it was given, with what the person changed in it."""
    now = _get(w, rule, user)
    body = {k: now[k] for k in ("name", "description", "enabled", "owner", "trigger", "scope", "window", "cooldown_s", "actions", "revision")}
    body["shown"] = {k: now["scope"][k] for k in ("camera_ids", "entity_ids")}
    if entities is not None:
        body["scope"] = {**body["scope"], "entity_ids": entities}
    return w["c"].patch(f"{API}/rules/{rule}", json={**body, **more}, headers=as_user(user))


def _stored(w: dict[str, Any], rule: str) -> dict[str, Any]:
    with w["app"].state.db.connection(mode="read") as conn:
        return json.loads(conn.execute("SELECT scope_json FROM rules WHERE id = ?", (rule,)).fetchone()[0])


@pytest.mark.parametrize("user", ["page", "see"])
def test_a_rule_names_only_the_devices_of_the_reader_and_counts_the_others(w, user):
    both, one = _new(w, "all", LOBBY, SPOT, GARDEN).json()["id"], _new(w, "all", LOBBY).json()["id"]
    got = _get(w, both, user)
    assert got["scope"]["entity_ids"] == [SPOT, GARDEN] and got[HIDDEN] == 1
    got = _get(w, one, user)
    assert got["scope"]["entity_ids"] == [] and got[HIDDEN] == 1, "not a rule of the whole site: the answer says that something is left out"
    for rule in (both, one):
        text = json.dumps(_get(w, rule, user)) + w["c"].get(f"{API}/rules", headers=as_user(user)).text
        assert f'"{LOBBY}"' not in text
        whole = _get(w, rule, "all")
        assert LOBBY in whole["scope"]["entity_ids"] and HIDDEN not in whole, "nothing changes for whoever sees them all"


@pytest.mark.parametrize("user", ["page", "see"])
def test_a_save_leaves_the_device_the_person_was_not_shown(w, user):
    rule = _new(w, "all", LOBBY, SPOT).json()["id"]
    r = _save(w, rule, user, name="שם אחר")
    assert r.status_code == 200 and r.json()[HIDDEN] == 1 and f'"{LOBBY}"' not in r.text, "the answer of the save says it again"
    assert _stored(w, rule)["entity_ids"] == [LOBBY, SPOT], "nothing changed, not even the order"
    assert _save(w, rule, user, [SPOT, GARDEN]).status_code == 200
    assert set(_stored(w, rule)["entity_ids"]) == {LOBBY, SPOT, GARDEN}
    assert _save(w, rule, user, []).status_code == 200
    assert _stored(w, rule)["entity_ids"] == [LOBBY], "his own are out and the other stays: an empty scope would mean the whole site"
    assert _save(w, rule, user, [SPOT, LOBBY]).status_code == 200, "an editor that was open before the deny still saves"
    assert set(_stored(w, rule)["entity_ids"]) == {LOBBY, SPOT}
    assert _save(w, rule, "all", [SPOT]).status_code == 200 and _stored(w, rule)["entity_ids"] == [SPOT], "whoever sees the device takes it out"


@pytest.mark.parametrize("user", ["page", "see"])
def test_a_device_out_of_reach_is_not_added_to_a_rule(w, user):
    rule = _new(w, "all", SPOT).json()["id"]
    r = _save(w, rule, user, [SPOT, LOBBY])
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert _stored(w, rule)["entity_ids"] == [SPOT]
    with w["app"].state.db.connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM rules").fetchone()[0]
    assert _new(w, user, LOBBY).status_code == 403
    with w["app"].state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM rules").fetchone()[0] == n, "nothing was saved"
    assert _new(w, user, SPOT, GARDEN).status_code == 201


def test_a_save_of_the_floors_keeps_what_is_left_out_of_the_devices(w):
    rule = _new(w, "all", LOBBY, floor_ids=[w["ids"]["floor3"]]).json()["id"]
    now = _get(w, rule, "page")
    assert _save(w, rule, "page", scope={**now["scope"], "floor_ids": []}).status_code == 200
    assert _stored(w, rule)["entity_ids"] == [LOBBY] and _stored(w, rule)["floor_ids"] == []
    assert "hidden_cameras" not in now and now[HIDDEN] == 1


def test_a_trial_of_a_stored_rule_covers_what_its_save_would(w):
    """The trial of an edited rule means the devices the save would keep, never the whole site; its events follow the reader's own log."""
    rule = _new(w, "all", LOBBY).json()["id"]
    at = now_iso()
    with w["app"].state.db.connection() as conn:
        for eid in (LOBBY, SPOT):
            conn.execute("INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, received_at, state, count, severity, confidence, details_json, "
                         "dedup_key, created_at) VALUES (?,'ha','x','other',NULL,1,?,?,'none',1,'info','measured',?,?,?)",
                         (f"e-{eid}", at, at, json.dumps({"entity_id": eid, "name": eid}), f"t:{eid}", at))
    fired = {}
    for user in ("all", "page", "see"):
        now = _get(w, rule, user)
        body = {k: now[k] for k in ("name", "trigger", "scope", "window", "cooldown_s", "actions")}
        r = w["c"].post(f"{API}/rules/dry-run", json={"rule_id": rule, "rule": body, "hours": 1}, headers=as_user(user))
        assert r.status_code == 200, r.text
        fired[user] = {x["event_id"] for x in r.json()["would_fire"]}
    assert fired["all"] == {f"e-{LOBBY}"} and f"e-{SPOT}" not in fired["page"] | fired["see"] and fired["page"] == set(), fired


@pytest.mark.parametrize("entities", [(LOBBY,), (LOBBY, SPOT)])
def test_an_editor_that_is_older_than_the_reach_is_opened_again(w, entities):
    """The deny is lifted while the editor is open: the save does not take out what the person was not shown, and the rule never grows to the whole site."""
    rule = _new(w, "all", *entities).json()["id"]
    now = _get(w, rule, "page")
    body = {k: now[k] for k in ("name", "trigger", "scope", "window", "cooldown_s", "actions", "revision")}
    shown = {k: now["scope"][k] for k in ("camera_ids", "entity_ids")}
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE effect = 'deny'")
    send = lambda **more: w["c"].patch(f"{API}/rules/{rule}", json={**body, "name": "שם אחר", **more}, headers=as_user("page"))  # noqa: E731
    for more in ({"shown": shown}, {}):
        r = send(**more)
        assert (r.status_code, r.json().get("code")) == (409, "stale_revision"), r.text
        assert LOBBY not in r.text and _stored(w, rule)["entity_ids"] == list(entities)
    assert _save(w, rule, "page", name="שם אחר").status_code == 200, "opened again"
    assert _stored(w, rule)["entity_ids"] == list(entities)
    assert _save(w, rule, "page", []).status_code == 200 and _stored(w, rule)["entity_ids"] == [], "what he was shown he takes out"


def test_a_save_that_does_not_say_what_it_was_shown_takes_nothing_out(w):
    rule = _new(w, "all", LOBBY, SPOT).json()["id"]
    now = _get(w, rule, "all")
    body = {k: now[k] for k in ("name", "trigger", "window", "cooldown_s", "actions", "revision")}
    send = lambda scope: w["c"].patch(f"{API}/rules/{rule}", json={**body, "scope": scope}, headers=as_user("all")).status_code  # noqa: E731
    assert (send({**now["scope"], "entity_ids": [SPOT]}), send({})) == (409, 409)
    assert send(now["scope"]) == 200
