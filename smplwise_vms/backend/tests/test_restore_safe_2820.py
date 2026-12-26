"""RESTORE-SAFE-2820: a restore that does not reach its end leaves the installation as it was - rows, files and measurements - or says what is
not back. docs/changes/RESTORE-SAFE-2820.md

The tests of the first part speak only of what a person has afterwards, so they run against the code before the change too."""
from __future__ import annotations

import contextlib
import errno
import io
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest
from conftest import png_bytes
from fastapi.testclient import TestClient
from test_backup import _seed

from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import backup as svc

API = "/api/v1/backups"
ASK = {"mode": "replace", "scope": "project", "confirm": "RESTORE"}
BACKEND = Path(__file__).resolve().parents[1]


def plans(settings) -> dict[str, bytes]:
    return {p.relative_to(settings.data_dir).as_posix(): p.read_bytes() for p in sorted((settings.data_dir / "plans").rglob("*")) if p.is_file()}


def floors(c: TestClient) -> list[str]:
    return sorted(f["name"] for s in c.get("/api/v1/sites?tree=true").json()["sites"] for b in s["buildings"] for f in b["floors"])


def names(settings, kind="") -> list[str]:
    return sorted(p.name for p in svc.backups_dir(settings).iterdir() if p.name.startswith(kind))


class World:
    """A backup, and an installation that went on after it: every stored file has other contents and a floor has another name."""

    def __init__(self, settings) -> None:
        self.settings = settings
        self.c = TestClient(create_app(settings), raise_server_exceptions=False)
        ids = _seed(self.c)
        other = self.c.post(f"/api/v1/floors/{ids['floor2']}/plan-assets", files={"file": ("b.png", png_bytes(), "image/png")})
        assert other.status_code in (200, 201), other.text
        self.archived_floors = floors(self.c)
        r = self.c.post(API, json={})
        assert r.status_code == 201, r.text
        self.name = r.json()["name"]
        with zipfile.ZipFile(svc.backups_dir(settings) / self.name) as z:
            self.archived = {n[len("files/"):]: z.read(n) for n in z.namelist() if n.startswith("files/plans/")}
        for n, rel in enumerate(self.archived):
            (settings.data_dir / rel).write_bytes(b"after the backup %d " % n * 5000)
        assert self.c.patch(f"/api/v1/floors/{ids['floor2']}", json={"name": "אחרי הגיבוי"}).status_code == 200
        self.now, self.now_floors = plans(settings), floors(self.c)
        assert len(self.archived) >= 2 and self.now_floors != self.archived_floors

    def restore(self, **ask):
        return self.c.post(f"{API}/{self.name}/restore", json={**ASK, **ask})

    def untouched(self) -> None:
        assert plans(self.settings) == self.now, "a stored file changed although the restore did not finish"
        assert floors(self.c) == self.now_floors, "the rows changed although the restore did not finish"

    def restored(self) -> None:
        there = plans(self.settings)
        assert {rel: there.get(rel) for rel in self.archived} == self.archived and floors(self.c) == self.archived_floors
        assert not leftovers(self.settings)


def leftovers(settings) -> list[str]:
    work = settings.data_dir / "restore_work"
    return sorted(p.name for p in work.iterdir() if p.is_dir()) if work.is_dir() else []


@pytest.fixture()
def w(settings):
    return World(settings)


def full_after(monkeypatch, copies: int):
    """The disk fills while the file after `copies` whole ones is being written: half of it is there."""
    real, seen = shutil.copyfileobj, []

    def copy(src, dst, *a):
        if not isinstance(src, zipfile.ZipExtFile):
            return real(src, dst, *a)  # the safety archive is written, only reading the backup back meets the full disk
        seen.append(1)
        if len(seen) > copies:
            dst.write(src.read(20))
            dst.flush()
            raise OSError(errno.ENOSPC, "No space left on device")
        return real(src, dst, *a)

    monkeypatch.setattr(shutil, "copyfileobj", copy)


# ---------------------------------------------------------------- what a person has afterwards

@pytest.mark.parametrize("copies", [0, 1])
def test_a_disk_that_fills_halfway_changes_nothing(w, monkeypatch, copies):
    with monkeypatch.context() as m:
        full_after(m, copies)
        r = w.restore()
    assert r.status_code >= 500, r.text
    w.untouched()
    assert names(w.settings, "auto-pre-restore-"), "the safety archive is the way back and must stay"
    assert w.restore().status_code == 200
    w.restored()


def test_a_file_that_cannot_be_written_changes_nothing(w):
    rel = sorted(w.archived)[-1]
    path = w.settings.data_dir / rel
    path.unlink()
    (path / "inside").mkdir(parents=True)  # nobody can write this file, whatever the rights of the process
    w.now = plans(w.settings)
    r = w.restore()
    assert r.status_code >= 500, r.text
    w.untouched()
    assert path.is_dir() and names(w.settings, "auto-pre-restore-")
    shutil.rmtree(path)
    assert w.restore().status_code == 200
    w.restored()


def test_a_fault_after_the_files_puts_them_back(w, monkeypatch):
    from smplwise.services import plan_bakes

    def broken(*_a, **_k):
        raise RuntimeError("a fault of a later step")

    with monkeypatch.context() as m:
        m.setattr(plan_bakes, "sweep_orphans", broken)
        r = w.restore()
    assert r.status_code >= 500, r.text
    w.untouched()
    assert names(w.settings, "auto-pre-restore-")


def cut(w: World, where: str) -> None:
    """Another process restores the backup and dies at `where` as in a power cut: no handler and no `finally` runs."""
    script = f"""
        import os, pathlib, sys
        sys.path[:0] = [{str(BACKEND)!r}, {str(BACKEND / 'tests')!r}]
        from smplwise.config import Settings
        from smplwise.db import Database
        from smplwise.services import backup as svc, plan_bakes
        data = pathlib.Path({str(w.settings.data_dir)!r})
        s = Settings(data_dir=data, www_dir=None, in_addon=False, trusted_proxies=(), dev_user=None, bootstrap_admin_username=None, nvr_host=None,
                     nvr_http_port=80, nvr_user=None, nvr_password=None, go2rtc_url=None, log_level="info")
        def die(*a, **k): os._exit(9)
        @WHERE@
        with Database(s.db_path).connection() as conn:
            svc.restore(s, conn, svc.backups_dir(s) / {w.name!r}, mode="replace", scope="project")
        os._exit(0)
    """
    script = "\n".join(line[8:] for line in script.splitlines()).replace("@WHERE@", where)
    done = subprocess.run([sys.executable, "-c", script], capture_output=True, text=True, timeout=300, cwd=BACKEND)
    assert done.returncode == 9, (done.returncode, done.stderr[-2000:])


def start_again(w: World) -> None:
    w.c = TestClient(create_app(w.settings), raise_server_exceptions=False)


def test_a_process_that_dies_after_the_files_leaves_no_mixed_state(w):
    cut(w, "plan_bakes.sweep_orphans = die")
    start_again(w)
    w.untouched()
    assert w.restore().status_code == 200
    w.restored()


# ---------------------------------------------------------------- how it is done

def die_at_replace(n: int) -> str:
    """Dies before the file after `n` whole ones takes its place under plans/."""
    return f"""real, seen = os.replace, []
def replace(a, b):
    if (data / 'plans') in pathlib.Path(b).parents:
        seen.append(b)
        if len(seen) > {n}: os._exit(9)
    return real(a, b)
os.replace = replace"""


@pytest.mark.parametrize("n", [0, 1])
def test_a_process_that_dies_between_two_files(w, n):
    cut(w, die_at_replace(n))
    assert leftovers(w.settings) and (n == 0 or plans(w.settings) != w.now)
    start_again(w)
    w.untouched()
    assert not leftovers(w.settings)
    said = w.c.get(API).json()["restore_interrupted"]
    assert said["undone"] is True and said["archive"] == w.name and said["left"] == [] and said["reason"] == "interrupted"
    with Database(w.settings.db_path).connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'backup.restore.undone'").fetchone()[0] == 1
    assert w.restore().status_code == 200
    w.restored()
    assert w.c.get(API).json()["restore_interrupted"] is None, "a restore that succeeded ends the message"


def test_a_process_that_dies_right_after_the_commit_keeps_the_restore(w):
    cut(w, "from smplwise.services import restore_files; restore_files._finish = die")
    assert leftovers(w.settings)
    start_again(w)
    w.restored()
    assert w.c.get(API).json()["restore_interrupted"] is None


def test_the_answer_says_what_happened(w, monkeypatch):
    with monkeypatch.context() as m:
        full_after(m, 1)
        r = w.restore()
    body = r.json()
    assert r.status_code == 507 and body["code"] == "restore_failed" and "הכול הוחזר" in body["user_message"], r.text
    assert body["details"]["undone"] is True and body["details"]["reason"] == "no_space" and body["details"]["safety"] in names(w.settings, "auto-pre-restore-")
    assert not leftovers(w.settings)


def test_a_refused_commit_puts_the_files_back(w, monkeypatch):
    """The disk is full at the commit itself, after the route has made its answer. Only the hook is asked here: the transaction ends without the id."""
    from smplwise.services import restore_files

    monkeypatch.setattr(restore_files.Swap, "done", lambda self, conn: None)
    w.restore()
    assert plans(w.settings) == w.now and not leftovers(w.settings)


def test_what_cannot_be_put_back_is_named_and_tried_again(w, monkeypatch):
    from smplwise.services import plan_bakes, restore_files

    stuck, real = sorted(w.archived)[0], os.replace

    def replace(a, b):
        if Path(b) == w.settings.data_dir / stuck and "old" in Path(a).parts:
            raise PermissionError(errno.EACCES, "Permission denied")
        return real(a, b)

    def broken(*_a, **_k):
        raise RuntimeError("a fault of a later step")

    with monkeypatch.context() as m:
        m.setattr(plan_bakes, "sweep_orphans", broken)
        m.setattr(restore_files.os, "replace", replace)
        r = w.restore()
        body = r.json()
        assert body["code"] == "restore_failed" and body["details"]["undone"] is False and body["details"]["left"] == [stuck], r.text
        assert "קובץ אחד לא הוחזר" in body["user_message"]
        said = w.c.get(API).json()["restore_interrupted"]
        assert said["undone"] is False and said["left"] == [stuck] and said["left_count"] == 1
        health = next(x for x in w.c.get("/api/v1/health/report").json()["checks"] if x["id"] == "backups")
        assert health["status"] == "warn" and "קובץ אחד לא הוחזר" in health["detail"]
    assert {k: v for k, v in plans(w.settings).items() if k != stuck} == {k: v for k, v in w.now.items() if k != stuck}
    assert leftovers(w.settings), "the old file is still kept"
    start_again(w)
    w.untouched()
    assert not leftovers(w.settings) and w.c.get(API).json()["restore_interrupted"]["undone"] is True


def test_files_are_whole_on_the_disk_before_the_first_is_replaced(w, monkeypatch):
    from smplwise.services import restore_files

    order: list[str] = []
    fsync, replace = os.fsync, os.replace
    monkeypatch.setattr(restore_files.os, "fsync", lambda fd: (order.append("sync"), fsync(fd))[1])
    monkeypatch.setattr(restore_files.os, "replace", lambda a, b: (order.append("replace" if "new" in Path(a).parts else "other"), replace(a, b))[1])
    assert w.restore().status_code == 200
    first = order.index("replace")
    assert order.count("replace") == len(w.archived) and order[:first].count("sync") > len(w.archived)
    w.restored()


def test_a_file_that_is_already_here_is_left_alone(w):
    keep = sorted(w.archived)[0]
    path = w.settings.data_dir / keep
    path.write_bytes(w.archived[keep])
    os.utime(path, (1_600_000_000, 1_600_000_000))
    r = w.restore()
    assert r.status_code == 200 and r.json()["files"] >= len(w.archived)
    assert int(path.stat().st_mtime) == 1_600_000_000
    w.restored()


def test_measurements_and_removed_folders_come_back(settings):
    from smplwise.services import energy_store, restore_files

    create_app(settings)
    store = energy_store.store_for(settings)
    with contextlib.closing(sqlite3.connect(store.path)) as c:
        c.execute("CREATE TABLE proof(v TEXT)")
        c.execute("INSERT INTO proof VALUES ('before')")
        c.commit()
    gone = settings.data_dir / "plans" / "bakes" / "floor-x"
    gone.mkdir(parents=True)
    (gone / "still.jpg").write_bytes(b"picture")
    with pytest.raises(restore_files.RestoreFailed) as failed, Database(settings.db_path).connection() as conn:
        with restore_files.swap(settings, conn, "a.zip", "replace") as s:
            s.apply(conn)
            s.remove(gone)
            s.keep_stores({"energy/daily.json"})
            assert not gone.exists()
            with contextlib.closing(sqlite3.connect(store.path)) as c:
                c.execute("UPDATE proof SET v = 'from the archive'")
                c.commit()
            raise ValueError("a fault")
    assert failed.value.outcome["undone"] is True
    with contextlib.closing(sqlite3.connect(store.path)) as c:
        assert c.execute("SELECT v FROM proof").fetchone()[0] == "before"
    assert (gone / "still.jpg").read_bytes() == b"picture" and not leftovers(settings)


def test_a_folder_without_a_journal_is_only_removed(settings):
    from smplwise.services import restore_files

    create_app(settings)
    half = settings.data_dir / "restore_work" / "0123456789abcdef" / "new" / "plans"
    half.mkdir(parents=True)
    (half / "x.png").write_bytes(b"half a file")
    assert restore_files.settle(settings) is None and not leftovers(settings)
    assert not (settings.data_dir / "plans" / "x.png").exists() and restore_files.last_outcome(settings) is None


def test_the_id_of_a_restore_never_travels(w):
    assert w.restore().status_code == 200
    r = w.c.post(API, json={})
    with zipfile.ZipFile(svc.backups_dir(w.settings) / r.json()["name"]) as z:
        assert "backup.restore.done" not in {x["key"] for x in json.loads(z.read("data/settings.json"))}


# ---------------------------------------------------------------- after a try that did not put everything back

FULL = OSError(errno.ENOSPC, "No space left on device")
A, B = "plans/a/old.png", "plans/b/new.png"  # one that was there before the restore, and one that was not


def stuck_restore(settings, monkeypatch, name: str) -> None:
    """A restore that fails, and whose files cannot be put back in the first try. It leaves the folder `name`."""
    from smplwise.services import restore_files

    (settings.data_dir / A).parent.mkdir(parents=True, exist_ok=True)
    (settings.data_dir / A).write_bytes(b"before")

    def full(*_a, **_k):
        raise FULL

    with monkeypatch.context() as m, pytest.raises(restore_files.RestoreFailed) as failed, Database(settings.db_path).connection() as conn:
        m.setattr(restore_files.secrets, "token_hex", lambda _n: name)
        m.setattr(restore_files, "_put_back", full)
        with restore_files.swap(settings, conn, "a.zip", "replace") as s:
            put(s, conn, b"the first archive")
            raise RuntimeError("a fault")
    assert failed.value.outcome["undone"] is False and failed.value.outcome["left"] == [A] and failed.value.outcome["retry"] is True


def put(s, conn, data: bytes) -> None:
    for rel in (A, B):
        s.stage(rel, io.BytesIO(data))
    s.apply(conn)


def stored(settings) -> list[bytes | None]:
    return [p.read_bytes() if p.is_file() else None for p in (settings.data_dir / A, settings.data_dir / B)]


def test_a_later_try_puts_back_what_was_left(settings, monkeypatch):
    create_app(settings)
    stuck_restore(settings, monkeypatch, "5" * 16)
    assert stored(settings) == [b"the first archive"] * 2
    create_app(settings)
    assert stored(settings) == [b"before", b"the first archive"], "a file that was added stays: somebody may use it by now"
    assert not leftovers(settings)


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_the_same_archive_again_makes_its_files_its_own(settings, monkeypatch, mode):
    """The second restore finds the very same contents in place, and the old version must not come back over them."""
    from smplwise.services import restore_files

    create_app(settings)
    stuck_restore(settings, monkeypatch, "5" * 16)
    raw = io.BytesIO()
    with zipfile.ZipFile(raw, "w") as z:
        for rel in (A, B):
            z.writestr(f"files/{rel}", b"the first archive")
    real = restore_files._put_back

    def still_full(data, d, rel, remove):
        if d.name == "5" * 16:
            raise FULL
        real(data, d, rel, remove)

    with monkeypatch.context() as m, zipfile.ZipFile(raw) as z, Database(settings.db_path).connection() as conn:
        m.setattr(restore_files, "_put_back", still_full)
        with restore_files.swap(settings, conn, "a.zip", mode) as s:
            differing = s.differing(z, [A, B])
            assert differing == {A}
            for rel in differing:
                with z.open(f"files/{rel}") as src:
                    s.stage(rel, src)
            s.apply(conn)
            s.done(conn)
    create_app(settings)
    assert stored(settings) == [b"the first archive"] * 2 and not leftovers(settings)


def test_a_logo_uploaded_again_is_not_removed(settings, monkeypatch):
    """A logo is stored under its contents: when the file is there it is not written again."""
    from smplwise.services import energy_billing, restore_files

    create_app(settings)
    with Database(settings.db_path).connection() as conn:
        logo = energy_billing.store_logo(conn, settings.data_dir, png_bytes())
    path = settings.data_dir / "energy" / "assets" / f"{logo['sha256']}.png"
    data = path.read_bytes()
    path.unlink()

    def full(*_a, **_k):
        raise FULL

    (settings.data_dir / A).parent.mkdir(parents=True, exist_ok=True)
    (settings.data_dir / A).write_bytes(b"before")
    with monkeypatch.context() as m, pytest.raises(restore_files.RestoreFailed), Database(settings.db_path).connection() as conn:
        m.setattr(restore_files, "_put_back", full)
        with restore_files.swap(settings, conn, "a.zip", "replace") as s:
            s.stage(A, io.BytesIO(b"the archive"))
            s.stage(path.relative_to(settings.data_dir).as_posix(), io.BytesIO(data))
            s.apply(conn)
            raise RuntimeError("a fault")
    with Database(settings.db_path).connection() as conn:
        energy_billing.store_logo(conn, settings.data_dir, png_bytes())
    create_app(settings)
    assert path.read_bytes() == data and (settings.data_dir / A).read_bytes() == b"before"


def test_a_start_that_changes_nothing_writes_no_audit_row(settings, monkeypatch):
    from smplwise.services import restore_files

    create_app(settings)
    stuck_restore(settings, monkeypatch, "5" * 16)

    def full(*_a, **_k):
        raise FULL

    monkeypatch.setattr(restore_files, "_put_back", full)
    assert restore_files.settle(settings) is None and leftovers(settings) == ["5" * 16]
    assert restore_files.last_outcome(settings)["left"] == [A]


@pytest.mark.parametrize("mode", ["replace", "merge"])
@pytest.mark.parametrize("first, second", [("1" * 16, "9" * 16), ("9" * 16, "1" * 16)])
def test_a_stuck_restore_never_undoes_a_later_one_that_succeeded(settings, monkeypatch, mode, first, second):
    from smplwise.services import restore_files

    create_app(settings)
    stuck_restore(settings, monkeypatch, first)
    real = restore_files._put_back

    def still_full(data, d, rel, remove):
        if d.name == first:
            raise FULL
        real(data, d, rel, remove)

    with monkeypatch.context() as m:
        m.setattr(restore_files.secrets, "token_hex", lambda _n: second)
        m.setattr(restore_files, "_put_back", still_full)
        with Database(settings.db_path).connection() as conn, restore_files.swap(settings, conn, "b.zip", mode) as s:
            put(s, conn, b"the second archive")
            s.done(conn)
    assert stored(settings) == [b"the second archive"] * 2
    create_app(settings)
    assert stored(settings) == [b"the second archive"] * 2 and not leftovers(settings)


def test_what_a_person_did_since_is_not_undone(settings, monkeypatch):
    create_app(settings)
    stuck_restore(settings, monkeypatch, "5" * 16)
    (settings.data_dir / A).unlink()  # deleted by its owner
    (settings.data_dir / B).write_bytes(b"uploaded since")
    create_app(settings)
    assert stored(settings) == [None, b"uploaded since"] and not leftovers(settings)


def measured(store) -> str:
    with contextlib.closing(sqlite3.connect(store.path)) as c:
        return c.execute("SELECT v FROM proof").fetchone()[0]


def measure(store, value: str) -> None:
    with contextlib.closing(sqlite3.connect(store.path)) as c:
        c.execute("CREATE TABLE IF NOT EXISTS proof(v TEXT)")
        c.execute("DELETE FROM proof")
        c.execute("INSERT INTO proof VALUES (?)", (value,))
        c.commit()


@pytest.mark.parametrize("read", [True, False])
def test_measurements_are_put_back_at_once_or_not_by_themselves(settings, monkeypatch, read):
    """`read`: the archive's measurements were read in before the fault. Otherwise nothing changed, and there is nothing to put back."""
    from smplwise.services import energy_store, restore_files

    create_app(settings)
    store = energy_store.store_for(settings)
    measure(store, "before")
    real = restore_files._store

    def full(*_a):
        raise FULL

    with pytest.raises(restore_files.RestoreFailed) as failed, Database(settings.db_path).connection() as conn:
        with restore_files.swap(settings, conn, "a.zip", "replace") as s:
            s.apply(conn)
            s.keep_stores({"energy/daily.json"})
            if read:
                measure(store, "from the archive")
            monkeypatch.setattr(restore_files, "_store", full)
            raise RuntimeError("a fault")
    monkeypatch.setattr(restore_files, "_store", real)
    said = failed.value.outcome
    assert (said["undone"], said["left"], said["retry"]) == ((False, ["energy.db"], False) if read else (True, [], False))
    measure(store, "a reading of a week later")
    create_app(settings)
    assert measured(store) == "a reading of a week later"
    told = restore_files.last_outcome(settings)
    assert told["undone"] is not read and told["left"] == said["left"]
    if read:
        [folder] = leftovers(settings)
        with contextlib.closing(sqlite3.connect(settings.data_dir / "restore_work" / folder / "stores" / "energy.db")) as c:
            assert c.execute("SELECT v FROM proof").fetchone()[0] == "before", "the copy is kept"


def test_a_full_disk_never_costs_the_safety_archive(w, monkeypatch):
    """The disk is so full that the outcome cannot be written either."""
    from smplwise.services import restore_files

    real = restore_files._write_json

    def write(path, value):
        if path.name == restore_files.OUTCOME:
            raise FULL
        real(path, value)

    with monkeypatch.context() as m:
        full_after(m, 1)
        m.setattr(restore_files, "_write_json", write)
        r = w.restore()
    assert r.status_code == 507 and r.json()["code"] == "restore_failed", r.text
    assert r.json()["details"]["safety"] in names(w.settings, "auto-pre-restore-")
    w.untouched()


def test_what_is_left_and_could_not_be_written_down_is_told_and_not_touched(settings, monkeypatch):
    from smplwise.services import restore_files

    create_app(settings)
    real = restore_files._write_json

    def write(path, value):
        if "left" in value and path.name == restore_files.JOURNAL:
            raise FULL
        real(path, value)

    with monkeypatch.context() as m:
        m.setattr(restore_files, "_write_json", write)
        with pytest.raises(AssertionError):  # it says that it will not be tried again
            stuck_restore(settings, m, "5" * 16)
    create_app(settings)
    assert stored(settings) == [b"the first archive"] * 2 and leftovers(settings) == ["5" * 16]
    told = restore_files.last_outcome(settings)
    assert told["undone"] is False and told["retry"] is False and A in told["left"]


def test_a_refused_archive_says_why(w, monkeypatch):
    from smplwise.services import plan_bakes

    def refuse(*_a, **_k):
        raise ValueError("the reason")

    with monkeypatch.context() as m:
        m.setattr(plan_bakes, "sweep_orphans", refuse)
        r = w.restore()
    assert r.status_code == 409 and r.json()["code"] == "restore_refused" and "the reason" in r.json()["user_message"], r.text
    w.untouched()
