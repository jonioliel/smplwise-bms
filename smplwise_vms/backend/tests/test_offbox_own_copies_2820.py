"""OFFBOX-OWN-COPIES-2820: a copy outside the computer names the installation that sent it, and an installation removes only its own copies; the key of those copies
is warned about until it is exported; a restore does not carry the installation's first-run mark."""
from __future__ import annotations

import datetime as dt
import json
import zipfile
from dataclasses import replace
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from test_backup_size_2820 import GOOD, crafted

from smplwise.db import Database, get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services import offbox_keys, offbox_restore, offbox_runtime, offbox_store
from smplwise.services.backup_offbox import RetentionPolicy

URL = "/api/v1/backups/offbox"
THREE = RetentionPolicy(keep_last=1, keep_daily=3, keep_weekly=0, keep_monthly=0)
DAY = dt.date(2026, 11, 1)


def site(settings, folder, policy=THREE):
    """An installation of its own, with the shared folder as its off-box target."""
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    db = Database(settings.db_path)
    db.migrate()
    with db.connection() as conn:
        target = offbox_store.insert_target(conn, name="share", kind="local", enabled=True, config={"path": str(folder)}, retention=policy, actor=None)
    return SimpleNamespace(settings=settings, db=db, target=target)


@pytest.fixture()
def share(tmp_path):
    d = tmp_path / "share"
    d.mkdir()
    return d


@pytest.fixture()
def one(settings, share):
    return site(settings, share)


@pytest.fixture()
def two(settings, share, tmp_path):
    return site(replace(settings, data_dir=tmp_path / "other"), share)


def send(s, day: dt.date, *, missing: bool = False, **over) -> dict:
    """The daily backup of `day` and its push; the archive itself is a small file with a real list of contents."""
    archive = svc.backups_dir(s.settings) / f"auto-daily-{day:%Y%m%d}-030000.zip"
    archive.write_bytes(crafted({**GOOD, "kind": "auto-daily", "created_at": f"{day}T03:00:00Z", **({"water": {"error": True}} if missing else {})}))
    out = offbox_runtime.run_push(s.db, s.settings, s.target, trigger="daily", archive=archive, **over)
    assert out["ok"], out
    return out


def held(folder) -> set[str]:
    return {p.name for p in folder.iterdir()}


def last_push(s) -> dict:
    with s.db.connection(mode="read") as conn:
        return offbox_runtime.view(conn, offbox_store.get_target(conn, s.target))["last"]["push"]


def test_two_installations_in_one_folder_each_keep_their_own_days(one, two, share):
    sent: dict[str, list[str]] = {"one": [], "two": []}
    for n in range(8):  # the same day and the same minute: the names differ by the installation alone
        sent["one"].append(send(one, DAY + dt.timedelta(days=n))["object"])
        sent["two"].append(send(two, DAY + dt.timedelta(days=n))["object"])
    assert not set(sent["one"]) & set(sent["two"])
    assert held(share) == set(sent["one"][-3:]) | set(sent["two"][-3:])
    assert last_push(one)["detail"]["plan"]["others"] == 3 and last_push(one)["detail"]["plan"]["unmarked"] == 0


def test_the_copies_from_before_the_mark_are_counted_and_never_removed(one, share):
    old = {f"auto-daily-{DAY - dt.timedelta(days=n):%Y%m%d}-030000.zip.swxb" for n in range(1, 6)}
    old |= {f"manual-{DAY - dt.timedelta(days=9):%Y%m%d}-120000-2-without-water.zip.swxb"}
    for name in {*old, "holiday.zip.swxb"}:
        (share / name).write_bytes(b"from before")
    dry = send(one, DAY, dry_run=True)
    assert dry["plan"]["delete"] == [] and held(share) == {*old, "holiday.zip.swxb"}
    mine = [send(one, DAY + dt.timedelta(days=n))["object"] for n in range(6)]
    assert held(share) == {*old, "holiday.zip.swxb", *mine[-3:]}
    plan = last_push(one)["detail"]["plan"]
    assert (plan["unmarked"], plan["others"], plan["unmanaged"]) == (len(old), 0, 1)


def test_the_last_copy_with_the_measurements_is_kept_for_each_installation(one, two, share):
    whole = send(one, DAY)["object"]
    for n in range(1, 7):
        send(one, DAY + dt.timedelta(days=n), missing=True)
        send(two, DAY + dt.timedelta(days=n))  # whole copies of another installation do not stand for the missing ones of this
        assert whole in held(share)
    send(one, DAY + dt.timedelta(days=7))
    assert whole not in held(share)


def test_the_mark_is_of_the_installation_and_does_not_give_its_id(one, two):
    a, b = send(one, DAY)["object"], send(two, DAY)["object"]
    again = send(one, DAY + dt.timedelta(days=1))["object"]
    mark = a.split("-030000-", 1)[1]
    assert mark == again.split("-030000-", 1)[1] != b.split("-030000-", 1)[1]
    with one.db.connection(mode="read") as conn:
        iid = conn.execute("SELECT value FROM settings WHERE key = 'installation_id'").fetchone()[0]
    assert not any(iid[i:i + 8] in mark for i in range(len(iid) - 7))


def test_the_monthly_test_opens_the_copy_of_this_installation(one, two, share, tmp_path):
    mine = send(one, DAY)["object"]
    newer = send(two, DAY + dt.timedelta(days=3))["object"]
    got = offbox_runtime.fetch_latest_copy(one.db, one.settings, one.target, tmp_path)
    assert got["object"] == mine and newer in held(share)


def test_with_no_marked_copy_of_its_own_the_older_copies_are_still_tried(one, share, tmp_path):
    mine = send(one, DAY)["object"]
    before = "auto-daily-20261101-030000.zip.swxb"  # the name it had before the mark
    (share / mine).rename(share / before)
    assert offbox_runtime.fetch_latest_copy(one.db, one.settings, one.target, tmp_path)["object"] == before


def test_the_list_says_which_copies_came_from_another_installation(one, two, share):
    mine, other = send(one, DAY)["object"], send(two, DAY)["object"]
    (share / "manual-20260101-120000.zip.swxb").write_bytes(b"from before")
    rows = offbox_restore.list_target_copies(one.db, one.settings, one.target)
    assert {r["name"]: r["owner"] for r in rows} == {mine: "this", other: "other", "manual-20260101-120000.zip.swxb": "unknown"}
    assert all(r["stamp"] for r in rows)


# ---------------------------------------------------------------- the key of the copies is held outside this computer too

def key_line(client) -> dict | None:
    r = client.get("/api/v1/health/report")
    assert r.status_code == 200, r.text
    return next((c for c in r.json()["checks"] if c["id"] == "offbox_key"), None)


def outside_fact(client) -> dict:
    checks = client.get("/api/v1/readiness").json()["checks"]
    return next(f for c in checks if c["id"] == "backup" for f in c["facts"] if f["label"] == "גיבוי מחוץ למכשיר נבדק")


def test_the_warning_stays_until_the_key_in_use_is_exported_also_after_it_was_replaced(client, settings, share):
    assert key_line(client) is None, "no target: nothing to say"
    here = site(settings, share)
    assert key_line(client) is None and outside_fact(client)["ok"] is False, "no copy yet"
    send(here, DAY)
    for change in (None, "rotate"):
        if change:
            assert client.post(f"{URL}/key/rotate", json={"confirm": "ROTATE"}).status_code == 200
        line = key_line(client)
        assert (line["status"], line["level"]) == ("warn", "warning") and "לייצא את המפתח" in line["detail"]
        assert "offbox_key" not in client.get("/api/v1/health/summary").text, "the report only, never the banner"
        fact = outside_fact(client)
        assert fact["ok"] is False and "לא יוצא" in fact["value"]
        assert client.post(f"{URL}/key/export", json={"confirm": "EXPORT"}).status_code == 200
        assert key_line(client) is None and outside_fact(client)["ok"] is True


def test_a_keyring_that_does_not_read_is_said_too(client, settings, share):
    here = site(settings, share)
    send(here, DAY)
    client.post(f"{URL}/key/export", json={"confirm": "EXPORT"})
    offbox_keys.keyring_path(settings.data_dir).write_text("{", encoding="utf-8")
    assert "לא נקרא" in key_line(client)["detail"] and outside_fact(client)["ok"] is False


# ---------------------------------------------------------------- a restore does not carry the installation's first-run mark

MARK = "bootstrap_state"


def first_run(s, value: str | None = None) -> str:
    with s.db.connection() as conn:
        if value is not None:
            set_setting(conn, MARK, value)
        return get_setting(conn, MARK, "pending")


@pytest.mark.parametrize("older", [False, True], ids=["a new archive", "an archive from before"])
@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_restore_keeps_the_first_run_mark_of_this_installation(one, two, monkeypatch, mode, older):
    first_run(one, "done:from-the-other-computer")
    with monkeypatch.context() as m:
        if older:
            m.setattr(svc, "SETTINGS_KEEP", svc.SETTINGS_KEEP - {MARK})
        with one.db.connection() as conn:
            archive = svc.backups_dir(one.settings) / svc.create(one.settings, conn, "manual")["name"]
    with zipfile.ZipFile(archive) as z:
        assert (MARK in {r["key"] for r in json.loads(z.read("data/settings.json"))}) is older
    for now in ("pending", "done:here"):
        first_run(two, now)
        with two.db.connection() as conn:
            svc.restore(two.settings, conn, archive, mode, "project+access")
        assert first_run(two) == now


def test_after_a_restore_on_a_new_computer_the_administrator_of_the_options_still_gets_in(one, two):
    first_run(one, "done:from-the-other-computer")
    with one.db.connection() as conn:
        archive = svc.backups_dir(one.settings) / svc.create(one.settings, conn, "manual")["name"]
    with two.db.connection() as conn:
        svc.restore(two.settings, conn, archive, "replace", "project+access")
    me = TestClient(create_app(two.settings)).get("/api/v1/me").json()
    assert [b["role_id"] for b in me["bindings"]] == ["system_admin"] and me["bootstrap_state"].startswith("done:")
