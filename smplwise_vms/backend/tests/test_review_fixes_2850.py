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


# ---------------------------------------------------------------- nothing is held in the database while a part arrives or a file is read

def test_an_upload_holds_no_transaction_while_it_waits(client, settings, monkeypatch):
    ids = seed_tree(client)
    bind(client, settings, "ron", "viewer", "floor", ids["floor2"])
    db, free = client.app.state.db, {"part": [], "file": []}

    def look(what: str) -> None:
        with db.connection(label="test") as conn:
            set_setting(conn, "test.review_fixes", what)
        free[what].append(db.scrub_wal(label="test", reader_wait_s=0.0))

    body, check = Request.body, backup_upload._check_whole

    async def arriving(self):
        if self.method == "PUT":
            look("part")
        return await body(self)

    monkeypatch.setattr(Request, "body", arriving)
    monkeypatch.setattr(backup_upload, "_check_whole", lambda path: (look("file"), check(path))[1])
    raw = crafted(GOOD)
    up = client.post(f"{API}/uploads", json={"bytes": len(raw), "name": "x.zip"}).json()
    url = f"{API}/uploads/{up['id']}"
    assert client.put(url, params={"offset": 0}, content=raw, headers=as_user("ron")).status_code == 403 and free["part"] == [], "asked before the part is read"
    assert client.put(url, params={"offset": 0}, content=raw).status_code == 200
    assert client.post(f"{url}/finish").status_code == 201
    assert free == {"part": [True], "file": [True]}


# ---------------------------------------------------------------- a report whose words arrived no longer stands in a place for words

def test_a_report_whose_words_arrived_is_not_asked_to_make_room(page, monkeypatch):  # noqa: F811
    edge, serious, others = page.app.edge, rs.is_serious, []

    def crowd(conn, s, rep):
        """While the words are looked at, as many other reports begin as there are places."""
        if not others:
            for b in list(edge._words):
                b.since -= ph.STICKER_WORDS_GRACE_S
            others.extend(edge._take_words(f"10.0.{i}.0/24", "") for i in range(ph.STICKER_WORDS))
        return serious(conn, s, rep)

    monkeypatch.setattr(rs, "is_serious", crowd)
    body = form("noise", photo=jpeg())
    sock = page.begin("100.64.9.9", body[:900], len(body))
    until = 100
    while len(others) < ph.STICKER_WORDS and until:
        until -= 1
        page.stop.wait(0.1)
    try:
        early = answer(sock) if select.select([sock], [], [], 1.0)[0] else None
        assert early is None, "answered before its photo arrived"
        sock.sendall(body[900:])
        assert answer(sock) == (200, {"state": "received"}) and len(files(page.s4)) == 1
        assert all(o is not None and not o.cut for o in others)
    finally:
        for o in others:
            if o is not None:
                o.close()
