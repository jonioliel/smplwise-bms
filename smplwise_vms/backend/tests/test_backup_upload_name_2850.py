"""BACKUP-UPLOAD-NAME-2850: two backup files that are stored in the same second are both kept, each under its own name, and an uploaded file leaves
room for a backup that is still being written. The route itself keeps two uploads apart: it holds the write lock of the database until its answer."""
from __future__ import annotations

import datetime as dt
import io
import types
import zipfile

import pytest
from test_once_rest_2830 import bk, hold, in_background, names  # noqa: F401 - the world of the backups

from smplwise.services import backup as svc
from smplwise.services import backup_space, energy_backup

NOW = dt.datetime(2026, 12, 28, 9, 0, 0, tzinfo=dt.timezone.utc)


class _Clock(dt.datetime):
    @classmethod
    def now(cls, tz=None):
        return NOW.astimezone(tz) if tz else NOW.replace(tzinfo=None)


@pytest.fixture()
def archive(bk):  # noqa: F811
    """The bytes of a real backup with a comment of its own: valid, and told apart by its bytes."""
    r = bk["c"].post("/api/v1/backups", json={"note": "n"})
    assert r.status_code == 201, r.text
    path = svc.backups_dir(bk["settings"]) / r.json()["name"]
    raw = path.read_bytes()
    path.unlink()

    def of(comment: str) -> bytes:
        buf = io.BytesIO(raw)
        with zipfile.ZipFile(buf, "a") as z:
            z.comment = comment.encode()
        return buf.getvalue()

    return of


@pytest.fixture()
def one_second(monkeypatch):
    monkeypatch.setattr(svc, "dt", types.SimpleNamespace(**{**vars(dt), "datetime": _Clock}))


def upload(bk, content):  # noqa: F811
    return bk["c"].post("/api/v1/backups/upload", files={"file": ("copy.zip", content, "application/zip")})


def stored(bk):  # noqa: F811
    folder = svc.backups_dir(bk["settings"])
    return {n: (folder / n).read_bytes() for n in names(bk)}


def test_two_files_stored_in_the_same_second_are_both_kept(bk, archive, one_second, monkeypatch):  # noqa: F811
    a, b = archive("first"), archive("second")
    inside, go = hold(monkeypatch, svc, "_whole")  # the first one has its name and has written nothing yet
    t, one = in_background(lambda: svc.save_upload(bk["settings"], a))
    assert inside.wait(30)
    two = svc.save_upload(bk["settings"], b)
    go.set()
    t.join(30)
    assert one["r"]["name"] != two["name"]
    assert stored(bk) == {one["r"]["name"]: a, two["name"]: b}


def test_one_after_the_other_in_the_same_second_are_both_kept(bk, archive, one_second):  # noqa: F811
    a, b = archive("first"), archive("second")
    one, two = upload(bk, a), upload(bk, b)
    assert [one.json()["name"], two.json()["name"]] == ["upload-20261228-090000.zip", "upload-20261228-090000-2.zip"]
    assert stored(bk) == {one.json()["name"]: a, two.json()["name"]: b}


def test_an_upload_leaves_room_for_the_backup_that_is_being_written(bk, archive, monkeypatch):  # noqa: F811
    gb, content = 10 ** 9, archive("first")
    monkeypatch.setattr(svc, "_file_bytes", lambda *a: gb)
    monkeypatch.setattr(backup_space, "free_bytes", lambda _p: backup_space.RESERVE + gb)
    inside, go = hold(monkeypatch, energy_backup, "add_to_zip")
    t, made = in_background(lambda: bk["c"].post("/api/v1/backups", json={"note": "n"}))
    assert inside.wait(30)
    r = upload(bk, content)
    go.set()
    t.join(30)
    assert r.status_code == 507 and r.json()["code"] == "backup_no_space", r.text
    assert made["r"].status_code == 201 and names(bk) == [made["r"].json()["name"]]
    assert upload(bk, content).status_code == 201, "alone there is room for it"


def test_a_failed_upload_leaves_its_name_free(bk, archive, one_second, monkeypatch):  # noqa: F811
    real = svc._whole

    def full(out):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(svc, "_whole", full)
    assert upload(bk, archive("first")).status_code == 507
    monkeypatch.setattr(svc, "_whole", real)
    assert upload(bk, archive("second")).json()["name"] == "upload-20261228-090000.zip" and len(names(bk)) == 1 and not svc._WRITING
