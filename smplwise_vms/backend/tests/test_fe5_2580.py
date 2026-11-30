"""FE5-2580 (FE5-01, deep review 2.57 FRONTEND-CORE fifth pass): the edit controls inside two screens follow the permission the WRITE asks for.

- `GET /doors/windows/state` -> `can.calendar`: the installation-wide special days (`PUT /doors/windows/calendar` asks access.windows.manage at the
  INSTALLATION). `can.manage` stays "may manage at least one door" - a manager of one station was shown the holiday form and got a 403 on save.
- `GET /calendar/settings` -> `can_configure`: `PUT /calendar/settings` asks calendar.configure at the installation; the flag used to be "held anywhere".
Negative first: the holder below the installation gets False, and the write really is refused for them.
"""
from __future__ import annotations

import pytest
from conftest import as_user, bind, seed_tree
from fake_doorwin_adapters import ProductWorld
from fastapi.testclient import TestClient

from smplwise.main import create_app


@pytest.fixture()
def pw(settings, monkeypatch):
    return ProductWorld(settings, monkeypatch, go_live=False)


def test_a_manager_of_one_station_may_not_edit_the_holiday_calendar_and_is_not_offered_it(pw):
    pw.bind("mia", "door_windows_manager", "access_control_station", pw.ENTRY)
    can = pw.get("/doors/windows/state", "mia").json()["can"]
    assert can["manage"] is True, "she may manage the doors of her station"
    assert can["calendar"] is False, "the special days are installation-wide"
    assert pw.put("/doors/windows/calendar", "mia", days=[{"on_date": "2026-12-01", "day_type": "closed"}], confirmed=True).status_code == 403


def test_an_installation_manager_is_offered_the_holiday_calendar(pw):
    pw.bind("ian", "door_windows_manager")
    can = pw.get("/doors/windows/state", "ian").json()["can"]
    assert can["manage"] is True and can["calendar"] is True
    assert pw.put("/doors/windows/calendar", "ian", days=[{"on_date": "2026-12-01", "day_type": "closed"}], confirmed=True).status_code == 200


def test_calendar_settings_can_configure_is_the_installation_permission(settings):
    c = TestClient(create_app(settings))
    ids = seed_tree(c)
    for u in ("sara", "ivy"):
        c.get("/api/v1/me", headers=as_user(u))
    bind(c, settings, "sara", "system_admin", "site", ids["site"])  # holds calendar.configure, but only on one site
    bind(c, settings, "ivy", "system_admin", "installation", "*")
    below = c.get("/api/v1/calendar/settings", headers=as_user("sara")).json()
    assert below["can_configure"] is False
    assert c.put("/api/v1/calendar/settings", json={"enabled": True}, headers=as_user("sara")).status_code == 403
    assert c.get("/api/v1/calendar/settings", headers=as_user("ivy")).json()["can_configure"] is True
