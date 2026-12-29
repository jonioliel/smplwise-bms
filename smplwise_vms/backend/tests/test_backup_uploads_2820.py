"""BACKUP-UPLOAD-PARTS-2820: a backup that was made can be restored on a new computer, whatever its size. docs/changes/BACKUP-UPLOAD-PARTS-2850.md

SW_BIG_BACKUP_MB sets the weight of the archive of the round trip (20 by default). With 300 it passes the real limit of the one-request upload."""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import json
import os
import threading
import time
import zipfile
from dataclasses import replace
from pathlib import Path

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient
from test_backup import _seed
from test_alarm import alarm_app  # noqa: F401 - fixture
from test_backup_size_2820 import API, BAD, GOOD, MIB, crafted, disk, files_of, make_big  # noqa: F401 - disk is a fixture
from test_mfa_stepup_2490 import clock  # noqa: F401 - fixture
from test_mfa_stepup_gates_2490 import _local_verify, gated_alarm  # noqa: F401 - fixture

from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services import backup_upload

BIG_MB = int(os.environ.get("SW_BIG_BACKUP_MB", "20"))


def sha(path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while part := f.read(MIB):
            h.update(part)
    return h.hexdigest()


def send(c: TestClient, path, name="copy.zip", at=0) -> dict:
    up = c.post(f"{API}/uploads", json={"bytes": path.stat().st_size, "name": name})
    assert up.status_code == 201, up.text
    state = up.json()
    with open(path, "rb") as f:
        while part := f.read(state["chunk_bytes"]):
            r = c.put(f"{API}/uploads/{state['id']}", params={"offset": state["received"]}, content=part)
            assert r.status_code == 200, r.text
            state = r.json()
    return state


# ---------------------------------------------------------------- the round trip

def test_a_large_backup_is_restored_on_a_new_computer(settings, tmp_path, monkeypatch):
    c = TestClient(create_app(settings))
    ids = _seed(c)
    rel, want = make_big(settings, BIG_MB)
    made = c.post(API, json={})
    assert made.status_code == 201, made.text
    archive = svc.backups_dir(settings) / made.json()["name"]
    assert archive.stat().st_size >= BIG_MB * MIB
    if BIG_MB <= 200:
        monkeypatch.setattr(svc, "MAX_UPLOAD", 4 * MIB)
    there = replace(settings, data_dir=tmp_path / "new")
    n = TestClient(create_app(there))
    with open(archive, "rb") as f:
        old_way = n.post(f"{API}/upload", files={"file": ("copy.zip", f, "application/zip")})
    assert old_way.status_code == 413 and old_way.json()["code"] == "backup_too_large", old_way.text
    limits = n.get(API).json()
    assert limits["max_upload_bytes"] > archive.stat().st_size and limits["upload_chunk_bytes"] == 8 * MIB
    state = send(n, archive)
    assert state["received"] == state["bytes"] == archive.stat().st_size
    assert n.get(API).json()["backups"] == [], "an upload that is not finished is no backup"
    done = n.post(f"{API}/uploads/{state['id']}/finish")
    assert done.status_code == 201 and done.json()["valid"] is True and done.json()["bytes"] == archive.stat().st_size, done.text
    assert [b["name"] for b in n.get(API).json()["backups"]] == [done.json()["name"]]
    back = n.post(f"{API}/{done.json()['name']}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert back.status_code == 200, back.text
    assert sha(there.data_dir / rel) == want
    assert n.get(f"/api/v1/floors/{ids['floor2']}/map").json()["plan"]["id"] == ids["version"]
    assert not list((there.data_dir / "backup_uploads").rglob("*.part"))


def test_an_upload_goes_on_after_a_cut(client, settings, tmp_path):
    seed_tree(client)
    name = client.post(API, json={}).json()["name"]
    raw = (svc.backups_dir(settings) / name).read_bytes()
    up = client.post(f"{API}/uploads", json={"bytes": len(raw), "name": name}).json()
    url, half = f"{API}/uploads/{up['id']}", len(raw) // 2
    assert up["received"] == 0 and up["name"] == name and up["backup"] is None
    assert client.put(url, params={"offset": 0}, content=raw[:half]).json()["received"] == half
    again = client.put(url, params={"offset": 0}, content=raw[:half])  # the answer was lost on the way and the part is sent twice
    assert again.status_code == 409 and again.json()["code"] == "backup_upload_offset" and again.json()["details"]["received"] == half
    early = client.post(f"{url}/finish")
    assert early.status_code == 409 and early.json()["code"] == "backup_upload_incomplete" and early.json()["details"] == {"received": half, "bytes": len(raw)}
    assert client.get(url).json() == {**up, "received": half}
    over = client.put(url, params={"offset": half}, content=raw[half:] + b"x")
    assert over.status_code == 413 and client.get(url).json()["received"] == half, "more than was announced is not written"
    assert client.put(url, params={"offset": half}, content=raw[half:]).json()["received"] == len(raw)
    done = client.post(f"{url}/finish")
    assert done.status_code == 201 and client.get(url).json() == {**up, "received": len(raw), "backup": done.json()["name"]}
    again = client.post(f"{url}/finish")  # the first answer was lost on the way
    assert again.status_code == 201 and again.json() == done.json() and len(client.get(API).json()["backups"]) == 2
    client.delete(f"{API}/{done.json()['name']}")
    assert client.post(f"{url}/finish").status_code == 404


@pytest.mark.parametrize("at", ["note", "move", "after"])
def test_a_stop_in_the_middle_of_the_end_loses_nothing(settings, monkeypatch, at):
    """The name is written down before the file is moved: whichever of the two did not happen, the end is asked for again and there is one backup."""
    raw = crafted({**GOOD, "note": "x" * 50})
    up = backup_upload.start(settings, "u", len(raw), "copy.zip")
    backup_upload.add(settings, "u", up["id"], 0, raw)

    def stop(*_a, **_k):
        raise OSError("stopped")

    with monkeypatch.context() as m:
        if at == "after":
            m.setattr(svc, "entry", stop)
        else:
            real = Path.replace
            m.setattr(Path, "replace", lambda self, to: stop() if self.name == {"note": "meta.tmp", "move": "archive.part"}[at] else real(self, to))
        with pytest.raises(OSError):
            backup_upload.finish(settings, "u", up["id"])
    there = backup_upload.state(settings, "u", up["id"])
    assert there["received"] == len(raw) and there["checking"] is False
    assert (there["backup"] is not None) is (at == "after") is bool(svc.list_backups(settings)), "in the list exactly when the upload says so"
    made, new = backup_upload.finish(settings, "u", up["id"])
    assert new is (at != "after") and [b["name"] for b in svc.list_backups(settings)] == [made["name"]]


def test_what_is_not_a_backup_leaves_nothing(client, settings):
    up = client.post(f"{API}/uploads", json={"bytes": 9, "name": "x.zip"}).json()
    client.put(f"{API}/uploads/{up['id']}", params={"offset": 0}, content=b"not a zip")
    r = client.post(f"{API}/uploads/{up['id']}/finish")
    assert r.status_code == 422 and r.json()["code"] == "invalid_backup"
    assert client.get(f"{API}/uploads/{up['id']}").status_code == 404 and files_of(settings) == {}
    kept = client.post(f"{API}/uploads", json={"bytes": 9, "name": "x.zip"}).json()
    assert client.delete(f"{API}/uploads/{kept['id']}").status_code == 204 and client.get(f"{API}/uploads/{kept['id']}").status_code == 404
    first = client.post(f"{API}/uploads", json={"bytes": 9, "name": "x.zip"}).json()
    client.post(f"{API}/uploads", json={"bytes": 9, "name": "y.zip"})
    assert client.get(f"{API}/uploads/{first['id']}").status_code == 404, "a new start replaces the caller's unfinished one"
    assert client.get(f"{API}/uploads/..%2f..%2fbackups").status_code == 404


def test_an_upload_belongs_to_whoever_started_it_and_ends_after_a_day(client, settings):
    ids = seed_tree(client)
    up = client.post(f"{API}/uploads", json={"bytes": 9, "name": "x.zip"}).json()
    bind(client, settings, "ron", "viewer", "floor", ids["floor2"])
    for method, path, kw in (("POST", "/uploads", {"json": {"bytes": 9, "name": "x"}}), ("GET", f"/uploads/{up['id']}", {}), ("DELETE", f"/uploads/{up['id']}", {}),
                             ("PUT", f"/uploads/{up['id']}?offset=0", {"content": b"123"}), ("POST", f"/uploads/{up['id']}/finish", {})):
        assert client.request(method, API + path, headers=as_user("ron"), **kw).status_code == 403, path
    bind(client, settings, "dana", "system_admin", "installation", "*")
    assert client.get(f"{API}/uploads/{up['id']}", headers=as_user("dana")).status_code == 404
    long_ago = time.time() - 25 * 3600
    folder = settings.data_dir / "backup_uploads" / up["id"]
    for p in (*folder.iterdir(), folder):
        os.utime(p, (long_ago, long_ago))
    assert client.get(f"{API}/uploads/{up['id']}").status_code == 404
    svc.daily_tick(Database(settings.db_path), settings, time.time())
    assert not folder.exists()


def test_a_damaged_archive_is_refused_before_it_can_be_restored(client, settings):
    _seed(client)
    make_big(settings, 1)
    name = client.post(API, json={}).json()["name"]
    raw = bytearray((svc.backups_dir(settings) / name).read_bytes())
    raw[len(raw) // 2] ^= 0xFF  # inside the picture, far from the contents list at the end
    up = client.post(f"{API}/uploads", json={"bytes": len(raw), "name": name}).json()
    assert client.put(f"{API}/uploads/{up['id']}", params={"offset": 0}, content=bytes(raw)).status_code == 200
    r = client.post(f"{API}/uploads/{up['id']}/finish")
    assert r.status_code == 422 and r.json()["code"] == "invalid_backup" and list(files_of(settings)) == [name]
    assert not (settings.data_dir / "backup_uploads" / up["id"]).exists()


def test_an_upload_looks_at_the_space_and_at_the_other_uploads(client, settings, disk):  # noqa: F811
    seed_tree(client)
    top = client.get(API).json()["max_upload_bytes"]
    r = client.post(f"{API}/uploads", json={"bytes": top + 1, "name": "x.zip"})
    assert r.status_code == 413 and r.json()["code"] == "backup_too_large" and r.json()["details"] == {"bytes": top + 1, "max_bytes": top}
    disk(5 * MIB)
    r = client.post(f"{API}/uploads", json={"bytes": 1000, "name": "x.zip"})
    assert r.status_code == 507 and r.json()["details"] == {"needed_bytes": 1000 + 100 * MIB, "free_bytes": 5 * MIB}
    disk(150 * MIB)
    up = client.post(f"{API}/uploads", json={"bytes": 30 * MIB, "name": "x.zip"}).json()
    bind(client, settings, "dana", "system_admin", "installation", "*")
    second = client.post(f"{API}/uploads", json={"bytes": 30 * MIB, "name": "y.zip"}, headers=as_user("dana"))
    assert second.status_code == 507 and second.json()["details"]["needed_bytes"] == 160 * MIB, "two uploads together do not fit"
    disk(5 * MIB)
    r = client.put(f"{API}/uploads/{up['id']}", params={"offset": 0}, content=b"x" * 1000)
    assert r.status_code == 507 and client.get(f"{API}/uploads/{up['id']}").json()["received"] == 0


# ---------------------------------------------------------------- the check of the whole file (security review of 25.12)

def put_whole(c: TestClient, raw: bytes, headers=None) -> str:
    up = c.post(f"{API}/uploads", json={"bytes": len(raw), "name": "x.zip"}, headers=headers or {}).json()
    assert c.put(f"{API}/uploads/{up['id']}", params={"offset": 0}, content=raw, headers=headers or {}).status_code == 200
    return f"{API}/uploads/{up['id']}"


def test_an_archive_that_unpacks_to_too_much_is_refused_before_it_is_read(client, settings, monkeypatch):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(GOOD))
        for n in range(3):
            z.writestr(f"files/{n}", b"\0" * MIB)
    monkeypatch.setattr(backup_upload, "UNPACKED_MAX_BYTES", 2 * MIB, raising=False)
    monkeypatch.setattr(zipfile.ZipFile, "testzip", lambda _z: (_ for _ in ()).throw(AssertionError("it was unpacked")))
    url = put_whole(client, b.getvalue())
    r = client.post(f"{url}/finish")
    assert r.status_code == 422 and r.json()["code"] == "invalid_backup", r.text
    assert files_of(settings) == {} and list((settings.data_dir / "backup_uploads").iterdir()) == []


def test_whatever_the_check_stumbles_on_leaves_nothing(client, settings, monkeypatch):
    bz = bytearray(crafted(GOOD, members=1, compression=zipfile.ZIP_BZIP2))
    bz[45] ^= 0xFF
    for raw in (crafted([1]), crafted(BAD["nested"]), crafted(GOOD, compression=zipfile.ZIP_LZMA), bytes(bz)):
        r = client.post(f"{put_whole(client, raw)}/finish")
        assert r.status_code == 422 and r.json()["code"] == "invalid_backup", r.text
    monkeypatch.setattr(zipfile.ZipFile, "testzip", lambda _z: (_ for _ in ()).throw(OSError(5, "read error")))
    assert client.post(f"{put_whole(client, crafted(GOOD))}/finish").status_code == 422
    assert files_of(settings) == {} and list((settings.data_dir / "backup_uploads").iterdir()) == []


def test_while_one_file_is_checked_nobody_waits_and_nobody_removes_it(client, settings, monkeypatch):
    entered, go, real, synced = threading.Event(), threading.Event(), backup_upload._check_whole, []

    def slow(path):
        entered.set()
        assert go.wait(30)
        real(path)

    monkeypatch.setattr(backup_upload, "_check_whole", slow)
    fsync = os.fsync
    monkeypatch.setattr(os, "fsync", lambda fd: (synced.append(files_of(settings)), fsync(fd))[1])
    url, first = put_whole(client, crafted(GOOD)), []
    assert client.get(url).json()["checking"] is False
    t = threading.Thread(target=lambda: first.append(client.post(f"{url}/finish")))
    t.start()
    try:
        assert entered.wait(20)
        began = time.monotonic()
        assert client.get(url).json()["checking"] is True
        for r in (client.post(f"{url}/finish"), client.delete(url), client.put(url, params={"offset": 0}, content=b"x")):
            assert r.status_code == 409 and r.json()["code"] == "backup_upload_checking", r.text
        other = client.post(f"{API}/uploads", json={"bytes": 9, "name": "y.zip"})
        assert other.status_code == 201, "a new upload of the same person starts beside it"
        folder, long_ago = settings.data_dir / "backup_uploads" / url.rsplit("/", 1)[1], time.time() - 25 * 3600
        for p in (*folder.iterdir(), folder):
            os.utime(p, (long_ago, long_ago))
        backup_upload.purge(settings)
        assert folder.is_dir() and time.monotonic() - began < 10
    finally:
        go.set()
        t.join(30)
    assert first[0].status_code == 201 and first[0].json()["valid"] is True, first[0].text
    assert synced and synced[0] == {}, "on the disk before it takes its place in the list"
    assert not backup_upload._CHECKING


def test_the_second_factor_is_asked_at_the_start_and_at_the_end_and_not_for_every_part(gated_alarm):  # noqa: F811
    """`security.step_up_minutes` = 0: a proof is good for one request, and a large file has hundreds of parts."""
    app, s, c, _calls, enable = gated_alarm
    assert c.patch("/api/v1/settings", json={"security.step_up_minutes": 0}).status_code == 200
    enable()
    raw = crafted(GOOD)

    def refused(r) -> bool:
        return r.status_code == 403 and r.json()["code"] == "step_up_required"

    def prove() -> None:
        assert _local_verify(app, s, c).status_code == 200

    ask = {"bytes": len(raw), "name": "x.zip"}
    assert refused(c.post(f"{API}/uploads", json=ask))
    prove()
    up = c.post(f"{API}/uploads", json=ask)
    assert up.status_code == 201, up.text
    url = f"{API}/uploads/{up.json()['id']}"
    for at in range(0, len(raw), 100):
        assert c.put(url, params={"offset": at}, content=raw[at:at + 100]).status_code == 200
    assert refused(c.post(f"{url}/finish")) and refused(c.delete(url)) and c.get(url).json()["received"] == len(raw)
    prove()
    assert c.post(f"{url}/finish").status_code == 201
    # a part passes without a proof because nobody else can learn the id: no route lists it, and the audit log has it nowhere
    uid = up.json()["id"]
    assert c.get(f"{API}/uploads").status_code in (404, 405) and uid not in c.get(API).text
    with app.state.db.connection(mode="read") as conn:
        rows = [str(tuple(r)) for r in conn.execute("SELECT * FROM audit_log")]
    assert any("backup.upload" in r for r in rows) and not any(uid in r for r in rows)


def test_the_name_is_one_that_no_archive_in_the_making_holds(client, settings, monkeypatch):
    """BACKUP-UPLOAD-NAME-2850: another upload of the same second has chosen its name and is not written yet."""
    now = dt.datetime.now(dt.timezone.utc)
    taken = [svc.backups_dir(settings) / f"upload-{(now + dt.timedelta(seconds=s)).strftime('%Y%m%d-%H%M%S')}.zip" for s in range(120)]
    for path in taken:
        monkeypatch.setitem(svc._WRITING, path, 2**50)  # and no room for them: the file is up already, so its end needs none
    done = client.post(f"{put_whole(client, crafted(GOOD))}/finish")
    assert done.status_code == 201, done.text
    assert done.json()["name"].endswith("-2.zip") and list(svc._WRITING) == taken, "a name of its own, and let go at the end"
