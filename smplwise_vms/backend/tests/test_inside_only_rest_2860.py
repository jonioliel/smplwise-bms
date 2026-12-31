"""ARX-SYSTEM-ADMIN-2860: what stays closed to an Arx system administrator although the route next to it is open, and the music server's
token, which goes only to the address it was typed for."""
from __future__ import annotations

from types import SimpleNamespace

import pytest
from test_arx_system_admin_2860 import ARX, arx_admin
from test_inside_only_2860 import lx  # noqa: F401  (the fixture)

from smplwise import inside_only
from smplwise.errors import ApiError
from smplwise.rbac import Principal
from smplwise.services import service_identity

AREA = "home_system_area"


def _seed_area(w) -> None:
    with w.db.connection() as conn:
        conn.execute("INSERT INTO ha_areas(area_id, name, updated_at) VALUES ('lobby', 'Lobby', '2026-12-29')")
        conn.execute("INSERT INTO ha_entities(entity_id, domain, name, first_seen_at, updated_at) VALUES ('light.hall', 'light', 'Hall', '2026-12-29', '2026-12-29')")


def test_the_recorder_key_for_pushed_alarms_is_not_shown_outside(lx):  # noqa: F811
    _uid, admin, _ = arx_admin(lx)
    assert not inside_only.ACTIONS["recorder_push_key"].open
    r = admin.get(f"{ARX}/recorders/nvr-1/push-setup")
    assert r.status_code == 403 and r.json()["code"] == "local_only", r.text
    [row] = lx.rows("SELECT decision, reason FROM audit_log WHERE action = 'recorder.push_setup.read'")
    assert (row["decision"], row["reason"]) == ("denied", "local_only")
    assert lx.admin.get("/api/v1/recorders/nvr-1/push-setup").json()["code"] != "local_only"


def test_a_device_is_given_an_area_only_by_a_user_of_the_home_system(lx):  # noqa: F811
    """The home system's connector refuses this one for every Arx user: said plainly, before anything is recorded as tried or sent."""
    _uid, admin, _ = arx_admin(lx)
    _seed_area(lx)
    assert not inside_only.ACTIONS[AREA].open
    r = admin.put(f"{ARX}/devices/entities/light.hall/area", json={"area_id": "lobby"})
    assert r.status_code == 403 and r.json()["code"] == "area_home_system_only", r.text
    assert "מערכת הבית" in r.json()["user_message"]
    assert not lx.rows("SELECT 1 FROM audit_log WHERE action = 'devices.assign_area' AND decision = 'allowed'")
    assert lx.admin.put("/api/v1/devices/entities/light.hall/area", json={"area_id": "lobby"}).json()["code"] != "area_home_system_only"


def test_a_player_is_given_an_area_only_by_a_user_of_the_home_system(lx, monkeypatch):  # noqa: F811
    from smplwise.routers import multimedia

    uid, _admin, _ = arx_admin(lx)
    _seed_area(lx)
    monkeypatch.setattr(multimedia.rstore, "device_anchor", lambda conn, key: {"anchor_entity_id": "light.hall"})
    with lx.db.connection() as conn, pytest.raises(ApiError) as e:
        multimedia._place_device(SimpleNamespace(state=SimpleNamespace()), conn, Principal(uid, "maria", "Maria", "local", "cookie", True), "k", "lobby")
    assert e.value.code == "area_home_system_only"


def test_doors_need_a_decision_before_the_extended_mode_may_run():
    """The extended mode lets an Arx user with a door permission open doors, and the system administrator role carries that permission by
    itself, while the owner's decision of 2026-12-29 leaves doors out of this role. Whoever permits the mode decides about the role first,
    in the change request, and only then changes this test."""
    assert service_identity.EXTENDED_GO_LIVE_PERMITTED is False
