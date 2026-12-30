"""MAP-STATION-DOOR-2850: the floor map says which lock is the door of a station, like the devices list does, so the screen
waits for its answer as long as for the same door elsewhere. Fakes only: no Home Assistant, no station, no door."""
from __future__ import annotations

from conftest import png_bytes, seed_tree

from test_wiskey_door_path import API, _clean, world  # noqa: F401 - fixtures


def _locks(body: dict) -> dict[str, dict]:
    return {a["resource_id"]: a["entity"] for a in body["anchors"] if a["resource_type"] == "ha_entity"}


def test_the_map_marks_a_door_of_a_station_and_no_other_lock(world):  # noqa: F811
    c = world["c"]
    floor = seed_tree(c)["floor2"]
    asset = c.post(f"{API}/floors/{floor}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    version = c.post(f"{API}/floors/{floor}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"{API}/plan-versions/{version['id']}/publish").status_code == 200
    for n, lock in enumerate(("lock.entrance", "lock.side", "lock.office")):
        r = c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": lock, "x": 0.2 + n / 10, "y": 0.5})
        assert r.status_code == 201, r.text

    r = c.get(f"{API}/floors/{floor}/map")
    assert r.status_code == 200, r.text
    locks = _locks(r.json())
    assert set(locks) == {"lock.entrance", "lock.side", "lock.office"}
    assert locks["lock.entrance"]["wiskey_door"] is True and locks["lock.side"]["wiskey_door"] is True
    assert "wiskey_door" not in locks["lock.office"]
    # the same answer as the entity's own page
    assert c.get(f"{API}/ha/entities/lock.entrance").json()["wiskey_door"] is True
    assert "wiskey_door" not in c.get(f"{API}/ha/entities/lock.office").json()
