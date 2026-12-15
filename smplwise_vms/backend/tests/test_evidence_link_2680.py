"""EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): an investigation file handed to somebody outside by a temporary, protected link -
what it does: off by default, who may send, the signed package, the code, the download in parts, the log, the housekeeping.
The attempts to break it are in test_evidence_link_attacks_2680.py; the shared world is evidence_link_world.py."""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import json
import os
import zipfile
from dataclasses import replace

import pytest
from conftest import as_user, bind
from evidence_link_world import (API, CAMERA, MP4, SECRET_NOTE, T0, UTC, Device, gone, new_case, preserved_clip, w)  # noqa: F401 - w is the fixture
from tickets_s4_world import BASE_URL

from smplwise.services import backup, bundle, evidence_links as E, evidence_package as pkg, exports as ex, janitors, signing


def test_off_by_default_even_for_the_administrator(w):
    st = w.c.get(f"{API}/evidence-links/settings").json()
    assert st["values"] == {"enabled": False, "hours": 72, "downloads": 5, "max_mb": 500} and st["missing"] == [] and st["open"] == 0
    r = w.make()
    assert r.status_code == 409 and r.json()["code"] == "evidence_links_off"
    lst = w.c.get(f"{API}/cases/{w.case}/links").json()
    assert lst["enabled"] is False and lst["can_share"] is True and lst["links"] == []
    assert w.folders() == [] and w.audit("case.link.create") == []
    w.c.patch(f"{API}/settings", json={E.SWITCH: "true"})
    assert w.c.get(f"{API}/evidence-links/settings").json()["values"]["enabled"] is False, "PATCH /settings does not turn it on"


def test_only_an_administrator_turns_it_on_and_it_is_audited(w):
    for user in ("otto", "vic"):
        assert w.c.put(f"{API}/evidence-links/settings", json={"enabled": True}, headers=as_user(user)).status_code == 403, user
        assert w.c.get(f"{API}/evidence-links/settings", headers=as_user(user)).status_code == 403
    w.turn_on(hours=24, downloads=2, max_mb=100)
    row = w.audit("case.link.settings")[-1]
    assert json.loads(row["details_json"]) == {"changed": ["downloads", "enabled", "hours", "max_mb"], "ended": 0, "enabled": True}
    for bad in ({"hours": 48}, {"hours": 169}, {"downloads": 0}, {"downloads": 21}, {"max_mb": 49}, {"max_mb": 1001}, {"enabled": "yes"}, {"surprise": 1}):
        assert w.c.put(f"{API}/evidence-links/settings", json=bad).status_code == 422, bad


def test_the_whole_way(w):
    w.turn_on()
    made = w.make()
    assert made.status_code == 201, made.text
    a = made.json()
    assert a["url"].startswith(f"{BASE_URL}/support/#e.") and len(a["code"]) == 8 and a["code"].isdigit()
    assert a["link"]["state"] == "waiting" and a["link"]["files"] == 2 and a["link"]["device"] is None
    assert a["link"]["expires_at"] == E.iso_utc(dt.datetime.fromtimestamp(T0 + 72 * 3600, UTC))
    link = w.as_link(a)
    d = Device(w, link)
    before = d.look()
    assert before.status_code == 200 and before.json() == {"state": "code", "organization": "מגדלי הדר", "logo": None, "theme": "light"}
    assert d.enter(link.code).status_code == 200
    inside = d.look().json()
    assert inside["state"] == "open" and inside["title"] == "אירוע בשער" and inside["message"] == "מצורף החומר שביקשת" and inside["name"] == "רב סמל כהן"
    assert [(f["file"], f["kind"], f["left"]) for f in inside["files"]] == [(0, "package", 3), (1, "snapshot", 3), (2, "clip", 3)]
    clip = inside["files"][2]
    assert clip["camera"] == CAMERA and clip["from_at"] == "2026-09-14T09:59:58Z" and clip["media_type"] == "video/mp4" and clip["size"] == len(MP4)
    data, t = d.fetch(2)
    assert data == MP4 and hashlib.sha256(data).hexdigest() == clip["sha256"] == t["sha256"] and t["parts"] == 5 and t["left"] == 2
    assert d.post("receipt", {"transfer": t["transfer"], "match": True}).json() == {"recorded": True}
    assert d.post("receipt", {"transfer": t["transfer"], "match": False}).json() == {"recorded": False}, "once per transfer"
    whole, _t0 = d.fetch(0)
    assert hashlib.sha256(whole).hexdigest() == a["link"]["sha256"] == inside["sha256"]
    log = w.detail(link.id)
    assert log["link"]["state"] == "opened" and log["link"]["downloads"] == 2 and log["link"]["device"] == {
        "name": "רב סמל כהן", "device": "Chrome · Android", "at": E.iso_utc(dt.datetime.fromtimestamp(T0, UTC)), "open": True}
    assert [e["kind"] for e in reversed(log["events"])] == ["created", "opened", "unlocked", "download", "sent", "match_reported", "download", "sent"]
    assert [e["file"] for e in reversed(log["events"])][3] == clip["name"]


def test_the_package_is_the_existing_signed_bundle_and_imports_elsewhere(w, settings, tmp_path):
    from fastapi.testclient import TestClient
    from smplwise.main import create_app

    w.turn_on()
    link = w.made(w.snap, w.clip, w.note)
    d = Device(w, link)
    d.enter(link.code)
    data, _t = d.fetch(0)
    rep, _manifest = bundle.verify_source(data, signing.load_keyring(w.settings))
    assert rep["ok"] is True and rep["signature"]["valid"] is True and rep["signature"]["trust"] == "installation" and rep["extra"] == []
    assert rep["signature"]["kid"] == link.row["key_id"]
    z = zipfile.ZipFile(io.BytesIO(data))
    assert z.testzip() is None and {i.compress_type for i in z.infolist() if i.filename.startswith(("clips/", "snapshots/"))} == {zipfile.ZIP_STORED}
    sums = dict(reversed(line.split("  ")) for line in z.read("SHA256SUMS.txt").decode().splitlines())
    assert all(hashlib.sha256(z.read(n)).hexdigest() == v for n, v in sums.items()) and len(sums) == 3
    other = TestClient(create_app(replace(settings, data_dir=tmp_path / "other")))
    other.get(f"{API}/me")
    r = other.post(f"{API}/cases/bundles/import?name=b.zip", content=data, headers={"Content-Type": "application/zip"})
    assert r.status_code == 201, r.text
    assert r.json()["case"]["title"] == "אירוע בשער" and r.json()["items"] == 3 and r.json()["files"] == 2
    assert bundle.verify(data.replace(MP4[100:200], bytes(100), 1))["ok"] is False


def test_nothing_internal_is_in_the_package(w):
    w.turn_on()
    link = w.made(w.snap, w.clip, w.note)
    d = Device(w, link)
    d.enter(link.code)
    z = zipfile.ZipFile(io.BytesIO(d.fetch(0)[0]))
    text = "\n".join(z.read(n).decode("utf-8") for n in z.namelist() if not n.startswith(("clips/", "snapshots/"))) + "\n".join(z.namelist())
    for secret in (w.case, w.cam, w.snap, w.clip, w.note, "job1", "secret-account", "joni", "הערת עבודה פנימית", "פריצה בשער", link.id, link.token, link.code,
                   str(w.settings.data_dir), "חוקר, תחנת הצפון"):
        assert secret not in text, secret
    assert SECRET_NOTE in text, "the note was chosen by hand"
    assert all(n.isascii() for n in z.namelist())
    plain = w.made(w.clip)
    d2 = Device(w, plain)
    d2.enter(plain.code)
    assert "notes.txt" not in zipfile.ZipFile(io.BytesIO(d2.fetch(0)[0])).namelist(), "a note leaves only when it was chosen"


def test_the_cover_sheet_escapes_what_people_typed(w):
    w.turn_on()
    evil = '<img src=x onerror=alert(1)>"\'&'
    w.sql("UPDATE cameras SET alias = ?", evil)
    link = w.made(title=evil, message=f"{evil}\nשורה שנייה")
    d = Device(w, link)
    d.enter(link.code)
    cover = zipfile.ZipFile(io.BytesIO(d.fetch(0)[0])).read("cover.html").decode("utf-8")
    assert "<img" not in cover and "&lt;img" in cover and "<script" not in cover and "http" not in cover


def test_who_may_send(w):
    w.turn_on()
    r = w.make(user="otto")
    assert r.status_code == 403 and r.json()["details"]["permission"] == "cases.share"
    lst = w.c.get(f"{API}/cases/{w.case}/links", headers=as_user("otto")).json()
    assert lst["can_share"] is False and lst["links"] == []
    link = w.made(user="sam")
    assert w.c.get(f"{API}/cases/{w.case}/links/{link.id}", headers=as_user("otto")).status_code == 403
    for act in ("code", "withdraw"):
        assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/{act}", headers=as_user("otto")).status_code == 403
    other = new_case(w, "תיק אחר")
    assert w.c.get(f"{API}/cases/{other}/links/{link.id}").status_code == 404, "a link is reached only through its own case"
    assert w.c.post(f"{API}/cases/{other}/links/{link.id}/withdraw").status_code == 404
    assert w.detail(link.id)["link"]["state"] == "waiting"


def test_the_whole_file_and_every_camera_decide(w, monkeypatch):
    """A holder of cases.share whose rights stop at one camera of the file cannot send the file; without video.export there neither."""
    from smplwise.errors import ApiError
    from smplwise.routers import evidence_links as router

    w.turn_on()
    far = preserved_clip(w, w.case, w.cam2, "job2")
    bind(w.c, w.settings, "dora", "operator", "camera", w.cam)
    assert w.make(w.clip, user="dora").status_code == 403
    asked = []

    def refuse(_conn, _principal, cam, permission):
        asked.append((cam, permission))
        if cam == w.cam2:
            raise ApiError(403, "forbidden", "x")

    monkeypatch.setattr(router, "require_camera", refuse)
    assert w.make(w.clip, far).status_code == 403 and (w.cam2, "video.export") in asked and w.folders() == []
    assert w.make(w.clip).status_code == 201


def test_items_without_a_preserved_copy_or_of_another_case_are_refused(w):
    w.turn_on()
    r = w.make(w.clip, w.bare)
    assert r.status_code == 409 and r.json()["code"] == "evidence_item_not_preserved" and r.json()["details"]["item_id"] == w.bare
    other = new_case(w, "תיק אחר")
    foreign = preserved_clip(w, other, w.cam, "job9")
    for items in ((foreign,), (w.clip, foreign), (w.clip, w.clip), ("nope",)):
        assert w.make(*items).status_code == 422, items
    assert w.make(**{"items": []}).status_code == 422
    assert w.folders() == []


def test_a_copy_that_changed_since_it_was_preserved_is_never_sent(w):
    w.turn_on()
    clip = ex.job_dir(w.settings, "job1") / "clip.mp4"
    clip.write_bytes(MP4[:-1] + b"\x00")
    r = w.make()
    assert r.status_code == 409 and r.json()["code"] == "evidence_source_changed"
    clip.unlink()
    assert w.make().status_code == 409
    assert w.folders() == [] and w.rows("SELECT 1 FROM evidence_links") == []


def test_size_room_and_one_build_at_a_time(w, monkeypatch):
    w.turn_on()
    monkeypatch.setattr("smplwise.routers.evidence_links.MB", 1)
    r = w.make()
    assert r.status_code == 413 and r.json()["code"] == "evidence_too_large" and w.folders() == []
    monkeypatch.setattr("smplwise.routers.evidence_links.MB", 1024 * 1024)
    monkeypatch.setattr(ex, "free_bytes", lambda _s: 10)
    assert w.make().status_code == 507
    monkeypatch.setattr(ex, "free_bytes", lambda _s: None)
    with E.BUILD_LOCK:
        assert w.make().json()["code"] == "evidence_busy"
    assert w.make().status_code == 201
    monkeypatch.setattr(E, "LIVE_MAX", 1)
    assert w.make().json()["code"] == "evidence_links_full"


@pytest.mark.parametrize("word", ["option", "listener", "address", "module"])
def test_a_site_that_cannot_be_reached_says_what_is_missing_and_makes_no_link(w, monkeypatch, word):
    from smplwise.services.tickets import settings_doc
    from smplwise.services.tickets.public_runtime import RUNTIME

    w.turn_on()
    if word == "option":
        monkeypatch.setattr(RUNTIME, "option_on", False)
    elif word == "listener":
        monkeypatch.setattr(RUNTIME, "listening", False)
    elif word == "address":
        with w.db.connection() as conn:
            settings_doc.apply_patch(conn, {"public": {"base_url": ""}})
    else:
        assert w.c.patch(f"{API}/settings", json={"tickets.enabled": "false"}).status_code == 200
    assert word in w.c.get(f"{API}/cases/{w.case}/links").json()["missing"]
    r = w.make()
    assert r.status_code == 409 and r.json()["code"] == "evidence_links_unreachable" and word in r.json()["details"]["missing"]
    assert w.folders() == []


def test_the_texts_are_checked(w):
    w.turn_on()
    for bad in ({"title": ""}, {"title": "  "}, {"title": "x" * 121}, {"recipient": ""}, {"message": "x" * 1001}, {"hours": 48}, {"hours": 336}, {"downloads": 0},
                {"downloads": 21}, {"downloads": True}, {"code": "12345678"}):
        assert w.make(**bad).status_code == 422, bad
    link = w.made(title="a‮b\x00c\nd", message="x y")
    assert link.row["title"] == "abc d" and link.row["message"] == "x\ny"


def test_the_code_is_in_one_answer_only(w):
    w.turn_on()
    link = w.made()
    for r in (w.c.get(f"{API}/cases/{w.case}/links"), w.c.get(f"{API}/cases/{w.case}/links/{link.id}"), w.c.get(f"{API}/audit?limit=100")):
        assert r.status_code == 200 and link.code not in r.text and link.token not in r.text


def test_every_step_is_in_the_audit_log(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    _b, t = d.fetch(1)
    d.post("receipt", {"transfer": t["transfer"], "match": True})
    w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code")
    w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw")
    for action, actor in (("case.link.create", "joni"), ("case.link.unlock", None), ("case.link.download", None), ("case.link.receipt", None),
                          ("case.link.code", "joni"), ("case.link.withdraw", "joni")):
        rows = w.audit(action)
        assert len(rows) == 1 and rows[0]["resource_type"] == "evidence_link" and rows[0]["resource_id"] == link.id and rows[0]["actor_username"] == actor, action
        assert json.loads(rows[0]["details_json"])["case_id"] == w.case


def test_a_backup_never_carries_a_link_and_a_restore_never_turns_the_feature_on(w):
    tables = {"evidence_links", "evidence_link_files", "evidence_link_transfers", "evidence_link_events"}
    assert tables <= backup.NEVER_EXPORTED_TABLES and not tables & set(backup.PROJECT_TABLES) and not tables & set(backup.ACCESS_TABLES)
    assert E.SWITCH.startswith(backup.SETTINGS_KEEP_PREFIXES) and E.SETTING_KEY.startswith(backup.SETTINGS_KEEP_PREFIXES)


def test_the_housekeeping_is_wired_and_cleans_what_a_crash_left(w):
    assert any(s.name == "evidence links" for s in janitors.STEPS)
    w.turn_on()
    link = w.made()
    root = w.settings.data_dir / pkg.FOLDER
    for name, age in (("a" * 32, 7 * 3600), ("b" * 32, 60), ("keep-me", 7 * 3600)):
        (root / name).mkdir()
        (root / name / "package.part").write_bytes(b"x")
        os.utime(root / name, (T0 - age, T0 - age))
    w.janitor()
    assert w.folders() == sorted([link.id, "b" * 32, "keep-me"]), "an old leftover goes; a young build, another shape and a live link stay"
    w.clock.advance(400 * 86400)
    w.janitor()
    w.clock.advance(400 * 86400)
    w.janitor()
    assert w.rows("SELECT 1 FROM evidence_links") == [] and w.rows("SELECT 1 FROM evidence_link_events") == [], "the log goes with the audit log's own retention"


def test_the_key_in_use_is_kept(w):
    from smplwise.services.tickets import store_links

    w.turn_on()
    link = w.made()
    with w.db.connection(mode="read") as conn:
        key_id = conn.execute("SELECT key_id FROM evidence_links").fetchone()[0]
        assert key_id in store_links.key_ids_in_use(conn) and store_links.any_keyed_row(conn) and E.key_ids_in_use(conn) == {key_id}
    w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw")
    with w.db.connection(mode="read") as conn:
        assert E.key_ids_in_use(conn) == set()


# ---------------------------------------------------------------- the package builder

def test_the_slices_are_the_files(tmp_path, settings):
    s = replace(settings, data_dir=tmp_path / "d")
    (tmp_path / "a.mp4").write_bytes(MP4)
    (tmp_path / "b.weird").write_bytes(b"1" * 10)
    lid = "0" * 31 + "1"
    p = pkg.build(s, lid, [pkg.Source("clip", "x", None, None, tmp_path / "a.mp4"), pkg.Source("clip", None, "bad time", None, tmp_path / "b.weird"),
                           pkg.Source("note", None, "2026-09-14T10:00:00Z", None, text="שלום")],
                  title="t", message="", organization="", zone_name="No/Where", installation=None, max_bytes=10 ** 6, now=dt.datetime.fromtimestamp(T0, UTC))
    raw = pkg.package_path(s.data_dir, lid).read_bytes()
    assert [f.kind for f in p.files] == ["package", "clip", "clip", "notes"] and p.files[0].size == len(raw)
    for f, want in zip(p.files[1:3], (MP4, b"1" * 10)):
        assert raw[f.offset:f.offset + f.size] == want and pkg.read_slice(s.data_dir, lid, f.offset, f.size, len(raw)) == want
    assert p.files[2].name == "02-clip.bin" and raw[p.files[3].offset:][:p.files[3].size].decode("utf-8-sig").endswith("שלום\n")
    assert pkg.read_slice(s.data_dir, lid, 0, 10, len(raw) + 1) is None and pkg.read_slice(s.data_dir, "f" * 32, 0, 1, 1) is None
    for bad in ("../x", "", "A" * 32, "0" * 31, "0" * 33):
        with pytest.raises(ValueError):
            pkg.link_dir(s.data_dir, bad)


@pytest.mark.parametrize("case", ["empty", "big", "changed", "gone", "disk"])
def test_a_failed_build_leaves_nothing(tmp_path, settings, monkeypatch, case):
    s = replace(settings, data_dir=tmp_path / "d")
    f = tmp_path / "a.mp4"
    f.write_bytes(MP4)
    src = [] if case == "empty" else [pkg.Source("clip", None, None, None, f, "0" * 64 if case == "changed" else None)]
    if case == "gone":
        f.unlink()
    if case == "disk":
        def full(_fd):
            raise OSError("disk full")
        monkeypatch.setattr(pkg.os, "fsync", full)
    with pytest.raises(pkg.PackageError) as e:
        pkg.build(s, "0" * 32, src, title="t", message="", organization="", zone_name="UTC", installation=None, max_bytes=100 if case == "big" else 10 ** 6,
                  now=dt.datetime.fromtimestamp(T0, UTC))
    assert e.value.code == {"empty": "evidence_empty", "big": "evidence_too_large", "changed": "evidence_source_changed", "gone": "evidence_source_missing",
                            "disk": "evidence_build_failed"}[case]
    assert not (s.data_dir / pkg.FOLDER / ("0" * 32)).exists()
