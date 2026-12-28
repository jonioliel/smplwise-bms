"""REVIEW-FIXES-2850: small corrections after the review of the draft of 2.85 (docs/changes/REVIEW-FIXES-2850.md)."""
from __future__ import annotations

import dataclasses
import json
import select
import sqlite3

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient
from starlette.requests import Request
from test_backup_size_2820 import API, GOOD, crafted
from test_backup_uploads_2820 import put_whole
from test_report_page_places_2850 import answer, form, page, s4  # noqa: F401 - `page` and `s4` are fixtures
from test_report_sticker_2820 import files, jpeg

from smplwise.db import set_setting
from smplwise.main import create_app
from smplwise.routers import backup_uploads
from smplwise.services import backup as svc
from smplwise.services import backup_upload, offbox_restore
from smplwise.services.tickets import public_http as ph
from smplwise.services.tickets import report_stickers as rs

SWITCH = "update.apply_enabled"


def recorded(c: TestClient, action: str) -> list[tuple[str | None, dict]]:
    with c.app.state.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT reason, details_json FROM audit_log WHERE action = ? AND decision = 'allowed' ORDER BY rowid", (action,)).fetchall()
    return [(r[0], json.loads(r[1] or "{}")) for r in rows]


# ---------------------------------------------------------------- the record of a restore names the choices that came with it

@pytest.fixture()
def computers(settings):
    with TestClient(create_app(dataclasses.replace(settings, data_dir=settings.data_dir / "old"))) as old, \
            TestClient(create_app(dataclasses.replace(settings, data_dir=settings.data_dir / "new"))) as new:
        yield old, new


def _choose(c: TestClient, **values: str) -> None:
    with c.app.state.db.connection() as conn:
        for key, value in values.items():
            set_setting(conn, key, value)


def _brought(old: TestClient, new: TestClient) -> str:
    name = old.post(API, json={}).json()["name"]
    up = new.post(f"{API}/upload", files={"file": (name, old.get(f"{API}/{name}/download").content, "application/zip")})
    assert up.status_code == 201, up.text
    return up.json()["name"]


ASK = {"mode": "replace", "scope": "project+access", "confirm": "RESTORE"}


@pytest.fixture(params=["here", "a copy"])
def restore(request, monkeypatch):
    """A restore of an archive of this computer, and of a copy that was kept elsewhere: (what was answered, the name of its record)."""
    def run(c: TestClient, name: str) -> tuple[dict, str]:
        if request.param == "here":
            r, action = c.post(f"{API}/{name}/restore", json=ASK), "backup.restore"
        else:
            def staged(settings, conn, stage_id, *, mode, scope, actor_user_id, **_kw):
                result = svc.restore(settings, conn, svc.backups_dir(settings) / name, mode, scope, actor_user_id=actor_user_id)
                return {"safety": {"name": "s.zip"}, "scope": scope, "meta": {"object": name, "key_id": "k"}, "result": result}

            monkeypatch.setattr(offbox_restore, "restore_staged", staged)
            r, action = c.post(f"{API}/offbox/restore", json={**ASK, "stage_id": "x" * 16}), "backup.offbox.restore"
        assert r.status_code == 200, r.text
        return r.json(), action
    return run


def test_the_record_of_a_restore_names_the_choices_that_came_with_it(computers, restore):
    old, new = computers
    _choose(old, **{SWITCH: "false", "security.local_password_min": "17", "security.local_lock_mode": "lock"})
    _choose(new, **{"security.local_lock_mode": "lock"})
    said, action = restore(new, _brought(old, new))
    _reason, details = recorded(new, action)[-1]
    assert details["access_rules_taken"] == ["security.local_password_min", SWITCH], "the names of what changed, and not what was chosen here"
    assert "17" not in json.dumps(details["access_rules_taken"]) and "access_rules_taken" not in said, "no values, and the answer is as it was"
    reason, switch = recorded(new, "system.update.apply_enabled")[-1]
    assert reason == "taken_from_backup" and switch["to"] is False


def test_the_record_of_a_restore_that_brought_no_choice_is_as_it_was(computers, restore):
    old, new = computers
    _said, action = restore(new, _brought(old, new))
    assert "access_rules_taken" not in recorded(new, action)[-1][1]
    assert recorded(new, "system.update.apply_enabled")[-1][0] == "kept_on_restore"


# ---------------------------------------------------------------- the end of an upload is recorded once, also when it is asked for again

def test_the_record_of_an_upload_is_completed_when_its_end_is_asked_for_again(client, monkeypatch):
    raw = crafted(GOOD)
    url = put_whole(client, raw)

    def busy(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")

    with monkeypatch.context() as m:
        m.setattr(backup_uploads, "audit", busy)
        assert client.post(f"{url}/finish").status_code >= 500
    assert recorded(client, "backup.upload") == [] and len(client.get(API).json()["backups"]) == 1
    done = client.post(f"{url}/finish")
    assert done.status_code == 201 and client.post(f"{url}/finish").json() == done.json()
    assert [d for _r, d in recorded(client, "backup.upload")] == [{"bytes": len(raw), "original_name": "x.zip", "parts": True}], "once"
    second = client.post(f"{put_whole(client, raw)}/finish")
    assert second.status_code == 201 and len(recorded(client, "backup.upload")) == 2, "another file has a record of its own"
