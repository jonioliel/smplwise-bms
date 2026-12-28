"""UPDATE-SWITCH-RESTORE-2850: "install updates from Arx" is off on a new computer when it was off in the installation the backup is of. On is never taken."""
from __future__ import annotations

import dataclasses
import json

import pytest
from fastapi.testclient import TestClient

from smplwise.main import create_app

KEY = "update.apply_enabled"


@pytest.fixture()
def computers(settings):
    with TestClient(create_app(dataclasses.replace(settings, data_dir=settings.data_dir / "old"))) as old, \
            TestClient(create_app(dataclasses.replace(settings, data_dir=settings.data_dir / "new"))) as new:
        yield old, new


def _set(c: TestClient, value: str | None) -> None:
    if value is not None:
        assert c.patch("/api/v1/settings", json={KEY: value}).status_code == 200


def _restore(old: TestClient, new: TestClient, scope: str = "project+access", mode: str = "replace") -> dict:
    name = old.post("/api/v1/backups", json={}).json()["name"]
    up = new.post("/api/v1/backups/upload", files={"file": (name, old.get(f"/api/v1/backups/{name}/download").content, "application/zip")})
    assert up.status_code == 201, up.text
    r = new.post(f"/api/v1/backups/{up.json()['name']}/restore", json={"mode": mode, "scope": scope, "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    return r.json()["update_apply_enabled"]


def _on(c: TestClient) -> bool:
    return c.get("/api/v1/settings").json()["settings"][KEY] != "false"


def test_off_is_off_on_the_new_computer_and_the_answer_and_the_record_say_so(computers):
    old, new = computers
    _set(old, "false")
    said = _restore(old, new)
    assert _on(new) is False
    assert said == {"kept": False, "archive": False, "differed": False}
    with new.app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'system.update.apply_enabled' ORDER BY rowid DESC LIMIT 1").fetchone()
    assert {k: v for k, v in json.loads(row[0]).items() if k in ("to", "kept", "archive", "archive_differed")} == {
        "to": False, "kept": False, "archive": False, "archive_differed": False}


@pytest.mark.parametrize(("there", "here", "after"), [("true", None, True), (None, None, True), ("true", "false", False), ("false", "true", True)])
def test_on_is_never_taken_and_a_choice_made_here_stays(computers, there, here, after):
    old, new = computers
    _set(old, there)
    _set(new, here)
    said = _restore(old, new)
    assert _on(new) is after and said["kept"] is after


@pytest.mark.parametrize(("scope", "mode"), [("project", "replace"), ("project+access", "merge")])
def test_a_restore_that_leaves_the_users_of_this_computer_leaves_the_switch(computers, scope, mode):
    old, new = computers
    _set(old, "false")
    assert _restore(old, new, scope, mode)["kept"] is True and _on(new) is True
