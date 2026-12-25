"""BACKUP-UPLOAD-PARTS-2820: a backup that was made can be restored on a new computer, whatever its size. docs/changes/BACKUP-SIZE-2820.md

SW_BIG_BACKUP_MB sets the weight of the archive of the round trip (20 by default). With 300 it passes the real limit of the one-request upload."""
from __future__ import annotations

import hashlib
import os
import time
from dataclasses import replace

from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient
from test_backup import _seed
from test_backup_size_2820 import API, MIB, disk, files_of, make_big  # noqa: F401 - disk is a fixture

from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import backup as svc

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
