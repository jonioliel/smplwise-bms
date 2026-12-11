"""AKUVOX-OPEN-2620 (docs/changes/AKUVOX-OPEN-2620.md) item 1, the door paths at a station whose capabilities were not read yet:

- Arx's own door automations: a door of a station not read yet is refused `capabilities_not_read` (nothing handed to the sender), decided
  from ONE capabilities snapshot per run taken outside any transaction; a read-only station keeps `station_read_only`; a site whose WisKey
  never offered the read is unchanged. Before this row the automation pulsed it (round 3 recorded that as "not changed");
- the devices tile / map / home card ("quick actions" - `open_from_tile` -> the one door path `open_door`): refused 409
  `intercom_capabilities_not_read` before the step-up, nothing sent (pinned; closed by review round 3 M1).

Fakes only; synthetic station ids. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user, bind
from test_akuvox_readonly_round2_2610 import _akuvox, clean  # noqa: F401 - clean is a fixture
from test_door_automation_295 import DOCK, ENTRY, POLICY, _armed, _clean, fire, live, world  # noqa: F401 - _clean (autouse), live, world are fixtures
from test_wiskey_door_path import API as DAPI
from test_wiskey_door_path import env as denv, map_all, tile
from test_wiskey_door_path import world as door_world  # noqa: F401 - a fixture

from smplwise.services import akuvox_readonly as ro
from smplwise.services import door_automation


def _unread(monkeypatch: pytest.MonkeyPatch, *ids: str) -> list[Any]:
    asked: list[Any] = []

    def unread(settings: Any = None, *, conn: Any = None) -> frozenset[str]:
        asked.append(settings)
        return frozenset(ids)

    monkeypatch.setattr(ro, "unread_ids", unread)
    return asked


# ---------------------------------------------------------------- Arx's door automations


def test_item1_an_automation_never_pulses_a_door_of_a_station_not_read_yet(live, monkeypatch, clean):  # noqa: F811
    c, sender = live["c"], live["sender"]
    _armed(c)
    asked = _unread(monkeypatch, ENTRY)
    out = fire(live)
    assert [(o["outcome"], o.get("reason")) for o in out] == [("refused", "capabilities_not_read")], out
    assert sender.calls == [], "nothing was handed to the sender"
    assert asked and asked[0] is live["settings"], "decided from the snapshot with the settings (one read when due), once per run"


def test_item1_a_read_only_station_keeps_its_own_reason(live, monkeypatch, clean):  # noqa: F811
    c, sender = live["c"], live["sender"]
    _armed(c)
    _akuvox(monkeypatch, **{ENTRY: "akuvox"})
    _unread(monkeypatch, ENTRY)
    out = fire(live)
    assert [(o["outcome"], o.get("reason")) for o in out] == [("refused", "station_read_only")] and sender.calls == []


def test_item1_once_the_station_is_read_the_automation_opens_again(live, monkeypatch, clean):  # noqa: F811
    c, sender = live["c"], live["sender"]
    _armed(c)
    _unread(monkeypatch, "another-station")
    assert [o["outcome"] for o in fire(live)] == ["sent"] and len(sender.calls) == 1


def test_item1_a_site_whose_wiskey_never_offered_the_read_is_unchanged(live, clean):  # noqa: F811
    c, sender = live["c"], live["sender"]
    _armed(c)
    assert not ro.offered(live["settings"])
    assert [o["outcome"] for o in fire(live)] == ["sent"] and len(sender.calls) == 1


def test_item1_the_unread_set_is_asked_once_per_run_before_the_per_door_transactions(live, monkeypatch, clean):  # noqa: F811
    """A due capabilities read may take up to its timeout: it is asked once per run, after the run's decide transaction closed and before
    the per-door ones (handle_item_event), never inside a transaction holding the write gate."""
    c = live["c"]
    _armed(c, policy={**POLICY, "doors": [{"station_id": ENTRY, "relay": 1}, {"station_id": DOCK, "relay": 2}]})
    order: list[str] = []
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: order.append("unread") or frozenset())
    real = door_automation._fire_door

    def fire_door(*a: Any, **kw: Any) -> Any:
        order.append("door")
        return real(*a, **kw)

    monkeypatch.setattr(door_automation, "_fire_door", fire_door)
    assert [o["outcome"] for o in fire(live)] == ["sent", "sent"]
    assert order == ["unread", "door", "door"]


def test_item1_read_only_reason_unit():
    assert door_automation._read_only_reason(None, {"station_id": "st-n"}, frozenset({"st-n"})) == "capabilities_not_read"
    assert door_automation._read_only_reason(None, {"station_id": "st-h"}, frozenset({"st-n"})) is None


# ---------------------------------------------------------------- the devices tile / map card (pinned)


def test_item1_the_tile_opening_of_a_station_not_read_yet_is_refused_unsent(door_world, monkeypatch, clean):  # noqa: F811
    c, s, feed = door_world["c"], door_world["settings"], door_world["feed"]
    bind(c, s, "dana", "door_opener", "installation", "*")
    map_all(c)
    _unread(monkeypatch, ENTRY)
    monkeypatch.setattr(ro, "read_only_ids", lambda settings=None, **kw: frozenset())
    r = c.post(f"{DAPI}/intercom/stations/{ENTRY}/release", json=denv(confirmed=True), headers=as_user("dana"))
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    r = tile(c, "lock.entrance", "dana")
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    assert feed.sent == [], "no release frame reached WisKey"
