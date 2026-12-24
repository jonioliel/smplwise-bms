"""DOOR-NAMES-AND-STALE-2800: the doors of a guest invitation carry each lock's own name, so the screen can tell two doors of one station
apart; a station is never listed with a part of its doors. A served copy with invented stations; no WisKey, no device."""
from __future__ import annotations

import pytest

from smplwise.rbac import Principal
from smplwise.services import home_v3, intercom_sync


def _station(sid: str, name: str, locks: list[tuple[int, str | None]]) -> dict:
    return {"id": sid, "name": name, "online": True, "lock_enabled": True, "locks": [{"physical_index": i, "name": n} for i, n in locks]}


@pytest.fixture()
def doors_of(monkeypatch):
    class Allowed:
        allowed = True

    monkeypatch.setattr(home_v3, "authorize", lambda *_a, **_k: Allowed())

    def run(stations: list[dict]) -> list[dict]:
        monkeypatch.setattr(intercom_sync.SYNC, "stations", lambda: stations)
        return home_v3.guest_doors(None, Principal("u", "u", "u", "dev"))  # type: ignore[arg-type]

    return run


def test_a_door_without_a_name_is_not_called_by_its_station(doors_of):
    out = doors_of([_station("a", "כניסה", [(1, None), (2, "")]), _station("b", "חניה", [(1, "שער")])])
    assert [(d["station_id"], d["relay"], d["name"], d["station_name"]) for d in out] == [("a", 1, "", "כניסה"), ("a", 2, "", "כניסה"), ("b", 1, "שער", "חניה")]


def test_the_list_never_ends_inside_a_station(doors_of):
    """A station cut in the middle would show one door of two, and that door would look like the only one. The list held 24 doors at most until 2.81;
    since then the screen pages it and no station is left out of it either (SMALL-FINDINGS-2810)."""
    stations = [_station(f"s{i:02d}", f"עמדה {i}", [(1, None)]) for i in range(23)] + [_station("two", "כניסה", [(1, None), (2, None)]), _station("one", "חניה", [(1, None)])]
    out = doors_of(stations)
    assert [(d["station_id"], d["relay"]) for d in out[-3:]] == [("two", 1), ("two", 2), ("one", 1)] and len(out) == 26


def test_a_door_without_a_name_has_one_word_in_the_opening_windows(monkeypatch):
    """The word of the button that opens the door ("מנעול N"), in the texts the server writes too."""
    from smplwise.services import door_windows

    monkeypatch.setattr(door_windows, "installation_zone", lambda _conn: "Asia/Jerusalem")
    monkeypatch.setattr(intercom_sync.SYNC, "stations", lambda: [_station("a", "כניסה", [(1, "שער"), (2, None)])])
    assert [d.label for d in door_windows._sync_doors(None)] == ["כניסה · שער", "כניסה · מנעול 2"]  # type: ignore[arg-type]
