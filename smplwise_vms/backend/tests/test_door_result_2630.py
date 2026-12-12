"""DOOR-RESULT-2630: the door tile's answer (POST /ha/entities/{id}/actions -> routers/access_control_door.py open_from_tile) carries
the release exactly as the release route reads it (`release`: `accepted`, and for an Akuvox station `outcome` + `verification`), so the
devices tile, the tiles panel, the floor map's cards and the home door word it like the stations screen (frontend/src/api/door-result.ts).

Every WisKey vector of AKUVOX-UNLOCK-2621 (tests/fixtures/akuvox_unlock_2621/vectors.json) goes through the tile route here: a success
answers 200 with the release route's `release`; a refusal / unknown answers the release route's status, code and `details.outcome`, with
no `release`. A repeated click (the same `client_request_id`) is answered from the `ha_actions` row and carries none - the browser reads
it as "the command was received", never more. Nothing here sends a second frame.
"""

from __future__ import annotations

import copy
import uuid
from typing import Any

import pytest
from conftest import as_user
from support.waiting import soon
from test_akuvox_unlock_2621 import STATION_ID, VECTORS, _akuvox_station, _answering, clean_caps  # noqa: F401 - `clean_caps` is a fixture
from test_intercom import ACTIONS_OVERVIEW, actions_feed, feed, sent  # noqa: F401 - `feed` is a fixture

from smplwise.db import Database

ENTITY = "lock.main_gate"


def _door_tile(c: Any, s: Any) -> None:
    """A WisKey lock entity of the station, mapped to its relay (the same setup as the 2621 tile test)."""
    with Database(s.db_path).connection() as conn:
        conn.execute("INSERT INTO ha_entities(entity_id, domain, name, platform, config_entry_id, state, state_seen_at, first_seen_at, updated_at) "
                     "VALUES (?,'lock','Gate','hikvision_intercom',?,'locked','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')",
                     (ENTITY, STATION_ID))
    r = c.post("/api/v1/intercom/door-map/apply-suggestions", json={"confirmed": True})
    assert r.status_code == 200 and ENTITY in r.json()["applied"], r.text


def _tap(c: Any, request_id: str | None = None) -> Any:
    return c.post(f"/api/v1/ha/entities/{ENTITY}/actions", headers=as_user("sam"),
                  json={"allowed_action_id": "lock.unlock", "client_request_id": request_id or str(uuid.uuid4()), "expires_at": soon(),
                        "confirmation_grant": "confirmed"})


def _setup(name: str, feed: Any, monkeypatch: pytest.MonkeyPatch) -> tuple[Any, Any]:  # noqa: F811
    v = VECTORS[name]
    _app, fakes, c = actions_feed(feed, _answering(v["frame"]), overview=copy.deepcopy(ACTIONS_OVERVIEW))
    if v["provider"] == "akuvox":
        _akuvox_station(monkeypatch, feed[1], "on")
    _door_tile(c, feed[1])
    return fakes, c


@pytest.mark.parametrize("name", sorted(VECTORS))
def test_each_vector_through_the_door_tile(name, feed, monkeypatch, clean_caps):  # noqa: F811
    want = VECTORS[name]["expect"]
    fakes, c = _setup(name, feed, monkeypatch)
    r = _tap(c)
    body = r.json()
    if want["outcome"] == "ok":
        assert r.status_code == 202, r.text  # the entity-action route answers 202 (routers/ha.py)
        route = VECTORS[name].get("route", want)  # AKUVOX-CONTRACT-2631: an Akuvox `{accepted: true}` is marked `unverified` by the route
        assert body["release"] == route["release"], "the tile carries the release route's `release`, unchanged"
        assert body["status"] == "confirmed" and body["via"] == "trusted_door" and body["action_id"] == "lock.unlock"
        assert "נפתחה בפועל" in body["note"], "the tile's own note still says this is no confirmation that the door opened"
    else:
        assert r.status_code == want["status"], r.text
        assert body["code"] == want["code"] and body["details"]["outcome"] == want["outcome"], r.text
        assert "release" not in body
    assert len(sent(fakes, "stations/test_unlock")) == 1


def test_a_repeated_click_is_answered_from_the_row_without_a_release(feed, monkeypatch, clean_caps):  # noqa: F811
    fakes, c = _setup("akuvox_success_completed", feed, monkeypatch)
    rid = str(uuid.uuid4())
    first = _tap(c, rid)
    assert first.status_code == 202 and first.json()["release"]["outcome"] == "completed", first.text
    again = _tap(c, rid)
    assert again.status_code == 202, again.text
    body = again.json()
    assert body["id"] == first.json()["id"] and body["via"] == "trusted_door" and body["status"] == "confirmed"
    assert "release" not in body, "the row keeps no release: the browser reads the repeat as `received`, never more than the first"
    assert len(sent(fakes, "stations/test_unlock")) == 1, "a duplicate click never sends twice"


def test_the_release_is_not_stored_on_the_action_row(feed, monkeypatch, clean_caps):  # noqa: F811
    _fakes, c = _setup("akuvox_success_completed", feed, monkeypatch)
    r = _tap(c)
    assert r.status_code == 202, r.text
    with Database(feed[1].db_path).connection(mode="read") as conn:
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(ha_actions)").fetchall()}
    assert "release" not in cols, "no schema change: the release lives only on the answer"
