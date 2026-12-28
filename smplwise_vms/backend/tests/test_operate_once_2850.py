"""OPERATE-ONCE-2850 (docs/changes/OPERATE-ONCE-2850.md): what the server does with two requests that one double tap can send from the full interface, each with a key of its
own. `test_home_once_2850` holds the same for a door of Home Assistant, the alarm and a scene; here: an emergency of the doors and an emergency announcement.
Scripted engines and speakers only; nothing reaches a door or a speaker."""
from __future__ import annotations

import uuid

import pytest
from fake_doorwin_adapters import ProductWorld
from test_announce_stage_a import API, enable, rows, world  # noqa: F401 - `world` is a fixture


@pytest.fixture()
def pw(settings, monkeypatch):
    w = ProductWorld(settings, monkeypatch, go_live=True)
    w.emergency_on()
    return w


def start(pw, token: str):
    return pw.post("/doors/emergency/incidents", confirm_token=token, confirmed=True, client_request_id=str(uuid.uuid4()))


def test_one_confirmation_starts_an_emergency_of_the_doors_once(pw):
    token = pw.post("/doors/emergency/prepare", action="start", kind="lock_secure").json()["confirm_token"]
    assert start(pw, token).status_code == 201
    sent = len(pw.emergency.calls)
    again = start(pw, token)
    assert (again.status_code, again.json()["code"]) == (409, "confirmation_used")
    assert sent == 4 and len(pw.emergency.calls) == sent, "each door was told once"
    assert len(pw.rows("SELECT id FROM door_emergency_incidents")) == 1


def test_a_second_confirmation_does_not_start_the_same_emergency_again(pw):
    assert pw.press().status_code == 201
    sent = len(pw.emergency.calls)
    again = pw.press()
    assert (again.status_code, again.json()["code"]) == (409, "incident_active")
    assert len(pw.emergency.calls) == sent


def test_two_emergency_announcements_are_both_said(world):  # noqa: F811
    enable(world, max_per_minute=1)
    for _ in range(2):
        assert world.c.post(f"{API}/emergency", json={"template_id": "evacuate"}).status_code == 200
    assert [r["source"] for r in rows(world)] == ["emergency", "emergency"]
