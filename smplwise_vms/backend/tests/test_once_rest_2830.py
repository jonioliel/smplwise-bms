"""ONCE-REST-2830: an action whose answer was lost and that is asked for again happens once - the manual backup, the temperature report and its link.
A send that a restart cut may have left, so it is closed as unknown and never sent again. Fakes only: nothing leaves the process."""
from __future__ import annotations

import datetime as dt
import threading

import pytest
from fastapi.testclient import TestClient
from test_infra_temperature_report import API, T0, app, ready_whatsapp  # noqa: F401 - the world of the report sends
from test_templink_295 import w  # noqa: F401
from test_walink_295 import ready, wl  # noqa: F401 - the world of the report link

from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services import backup_space, energy_backup
from smplwise.services import temperature_report_link_wa as rwa
from smplwise.services import temperature_whatsapp as twa

ID, OTHER = "press-0000-0000-0001", "press-0000-0000-0002"


class Cut(BaseException):
    """The process ends right after the message was handed over (no `except Exception` sees it)."""


# ---------------------------------------------------------------- the manual backup

@pytest.fixture()
def bk(settings):
    a = create_app(settings)
    return {"c": TestClient(a), "db": a.state.db, "settings": settings}


def back_up(bk, rid=ID, **extra):
    return bk["c"].post("/api/v1/backups", json={"note": "n", **({"request_id": rid} if rid else {}), **extra})


def names(bk):
    return sorted(p.name for p in svc.backups_dir(bk["settings"]).glob("*.zip"))


def in_background(fn):
    out = {}
    t = threading.Thread(target=lambda: out.update(r=fn()))
    t.start()
    return t, out


def hold(monkeypatch, module, name):
    """The first call of `module.name` waits until it is let go."""
    real, inside, go, first = getattr(module, name), threading.Event(), threading.Event(), []

    def held(*a, **kw):
        if not first:
            first.append(1)
            inside.set()
            assert go.wait(30)
        return real(*a, **kw)

    monkeypatch.setattr(module, name, held)
    return inside, go


def test_a_backup_asked_for_again_after_a_lost_answer_is_the_same_one(bk):
    a, b = back_up(bk), back_up(bk)
    assert (a.status_code, b.status_code) == (201, 201), b.text
    assert a.json() == b.json() and names(bk) == [a.json()["name"]]
    with bk["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'backup.create'").fetchone()[0] == 1


def test_a_backup_asked_for_again_while_it_is_being_made_waits_for_it(bk, monkeypatch):
    inside, go = hold(monkeypatch, svc, "write_zip")
    t1, one = in_background(lambda: back_up(bk))
    assert inside.wait(30)
    t2, two = in_background(lambda: back_up(bk))
    t2.join(1)
    assert t2.is_alive(), "the second request waits, and writes nothing of its own"
    go.set()
    t1.join(30), t2.join(30)
    assert one["r"].status_code == two["r"].status_code == 201
    assert one["r"].json()["name"] == two["r"].json()["name"] and len(names(bk)) == 1


def test_a_backup_that_takes_longer_than_the_wait_is_told_as_running(bk, monkeypatch):
    from smplwise.services import backup_once

    monkeypatch.setattr(backup_once, "WAIT_S", 0.05)
    inside, go = hold(monkeypatch, svc, "write_zip")
    t1, one = in_background(lambda: back_up(bk))
    assert inside.wait(30)
    r = back_up(bk)
    assert r.status_code == 409 and r.json()["code"] == "backup_running"
    go.set()
    t1.join(30)
    assert one["r"].status_code == 201 and back_up(bk).json()["name"] == one["r"].json()["name"] and len(names(bk)) == 1


def test_another_press_another_note_or_no_id_makes_another_backup(bk):
    made = [back_up(bk), back_up(bk, OTHER), back_up(bk, note="m"), back_up(bk, None), back_up(bk, None), back_up(bk, backup_password="a long enough password")]
    assert [r.status_code for r in made] == [201] * 6
    assert len({r.json()["name"] for r in made}) == len(names(bk)) == 6
    assert made[-1].json()["sensitive"]["state"] == "encrypted"


def test_a_backup_that_failed_was_deleted_or_is_old_is_made_again(bk, monkeypatch):
    real = svc.write_zip

    def full(*a, **kw):
        monkeypatch.setattr(svc, "write_zip", real)
        raise backup_space.NoSpace(9, 1)

    monkeypatch.setattr(svc, "write_zip", full)
    assert back_up(bk).status_code == 507
    first = back_up(bk).json()["name"]
    assert bk["c"].delete(f"/api/v1/backups/{first}").status_code == 204 and names(bk) == []
    assert back_up(bk).status_code == 201 and len(names(bk)) == 1
    from smplwise.services import backup_once

    monkeypatch.setattr(backup_once, "KEEP_S", -1.0)  # over a minute later: the project may have changed since
    assert back_up(bk).status_code == 201 and len(names(bk)) == 2


def test_a_manual_backup_beside_the_daily_one_both_whole(bk, monkeypatch):
    inside, go = hold(monkeypatch, energy_backup, "add_to_zip")
    t, daily = in_background(lambda: svc.create_standalone(bk["settings"], bk["db"], "auto-daily", "daily"))
    assert inside.wait(30)
    r = back_up(bk)
    go.set()
    t.join(30)
    assert r.status_code == 201 and r.json()["kind"] == "manual" and r.json()["valid"]
    assert daily["r"]["kind"] == "auto-daily" and daily["r"]["valid"] and len(names(bk)) == 2


def test_two_of_one_kind_in_the_same_second_never_share_a_name(bk, monkeypatch):
    inside, go = hold(monkeypatch, energy_backup, "add_to_zip")
    t, one = in_background(lambda: back_up(bk))
    assert inside.wait(30)
    two = back_up(bk, OTHER)
    go.set()
    t.join(30)
    assert one["r"].status_code == two.status_code == 201 and one["r"].json()["valid"] and two.json()["valid"]
    assert len({one["r"].json()["name"], two.json()["name"]}) == len(names(bk)) == 2


def test_beside_the_daily_backup_the_space_that_one_still_takes_is_counted(bk, monkeypatch):
    gb = 10 ** 9
    monkeypatch.setattr(svc, "_file_bytes", lambda *a: gb)
    monkeypatch.setattr(backup_space, "free_bytes", lambda _p: backup_space.RESERVE + gb + gb // 2)
    inside, go = hold(monkeypatch, energy_backup, "add_to_zip")
    t, daily = in_background(lambda: svc.create_standalone(bk["settings"], bk["db"], "auto-daily", "daily"))
    assert inside.wait(30)
    r = back_up(bk)
    go.set()
    t.join(30)
    assert r.status_code == 507 and r.json()["code"] == "backup_no_space"
    assert daily["r"]["valid"], "the one that came first is not harmed"
    assert back_up(bk).status_code == 201, "alone there is room for it"


def test_of_two_that_start_together_the_one_there_is_room_for_is_made(bk, monkeypatch):
    gb, both = 10 ** 9, threading.Barrier(2, timeout=30)
    real = backup_space.require

    def weigh(*a):
        both.wait()  # neither has asked for room before the other one is here
        return gb

    def slow(*a):
        real(*a)
        threading.Event().wait(0.2)

    monkeypatch.setattr(svc, "_file_bytes", weigh)
    monkeypatch.setattr(backup_space, "require", slow)
    monkeypatch.setattr(backup_space, "free_bytes", lambda _p: backup_space.RESERVE + gb + gb // 2)
    inside, go = hold(monkeypatch, energy_backup, "add_to_zip")
    t1, one = in_background(lambda: back_up(bk))
    t2, two = in_background(lambda: back_up(bk, OTHER))
    assert inside.wait(30), "one of them gets as far as the measurements"
    t1.join(3), t2.join(3)
    go.set()
    t1.join(30), t2.join(30)
    assert sorted([one["r"].status_code, two["r"].status_code]) == [201, 507] and len(names(bk)) == 1


# ---------------------------------------------------------------- the temperature report

def ask(world, uid, rid=ID, **extra):
    return world["c"].post(f"{API}/report/send", json={"units": [world["u1"]], "range": "24h", "recipients": [{"kind": "user", "id": uid}], "request_id": rid, **extra})


def rows(world):
    with world["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM infra_temp_report_sends ORDER BY created_at").fetchall()]


def cut_after_the_hand_over(monkeypatch, fake):
    real = fake.call

    def call(*a, **kw):
        real(*a, **kw)
        monkeypatch.setattr(fake, "call", real)
        raise Cut

    monkeypatch.setattr(fake, "call", call)


def test_a_report_asked_for_again_is_queued_and_sent_once(app):  # noqa: F811
    uid = ready_whatsapp(app)
    a = ask(app, uid)
    app["clock"]["ts"] += 30  # the range "24h" moves with the clock: it is still the same request
    b = ask(app, uid)
    assert (a.status_code, b.status_code) == (202, 202), b.text
    assert a.json()["batch_id"] == b.json()["batch_id"] and b.json()["queued"] == 1 and len(rows(app)) == 1
    assert twa.process(app["db"], T0 + 3700)["sent"] == 1
    c = ask(app, uid)  # and after it left, also in a process that started since
    assert c.json()["sends"][0]["status"] == "sent" and twa.process(app["db"], T0 + 3800)["sent"] == 0
    assert len(app["fake"].calls) == 1
    with app["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'infra.temperature.report.send'").fetchone()[0] == 1


def test_another_press_sends_again_and_an_id_never_answers_for_another_request(app):  # noqa: F811
    uid = ready_whatsapp(app)
    assert ask(app, uid).status_code == ask(app, uid, OTHER).status_code == 202 and len(rows(app)) == 2
    r = ask(app, uid, units=[app["u2"]])
    assert r.status_code == 422 and r.json()["code"] == "request_id" and len(rows(app)) == 2


def test_a_report_that_a_restart_cut_is_closed_as_unknown_and_not_sent_again(app, monkeypatch):  # noqa: F811
    uid = ready_whatsapp(app)
    app["c"].post(f"{API}/report/send", json={"units": [app["u1"]], "range": "24h", "recipients": [{"kind": "user", "id": uid}]})
    cut_after_the_hand_over(monkeypatch, app["fake"])
    with pytest.raises(Cut):
        twa.process(app["db"], T0 + 3600)
    out = twa.process(app["db"], T0 + 3660)
    assert len(app["fake"].calls) == 1, "it may have arrived: never a second time"
    row = rows(app)[0]
    assert (row["status"], row["reason"]) == ("failed", "unknown_outcome") and row["finished_at"] and out["failed"] == 1


def test_a_report_that_surely_did_not_leave_is_still_tried_again(app):  # noqa: F811
    uid = ready_whatsapp(app)
    ask(app, uid)
    app["fake"].queue("connect")
    assert twa.process(app["db"], T0 + 3600)["retry"] == 1 and rows(app)[0]["status"] == "retry"
    assert twa.process(app["db"], T0 + 3600 + 600)["sent"] == 1 and rows(app)[0]["status"] == "sent"


# ---------------------------------------------------------------- the report link

def send_link(world, link, rid=ID):
    return world["c"].post(f"{API}/report/links/{link['id']}/send", json={"request_id": rid})


def test_a_link_asked_for_again_is_sent_once(wl, monkeypatch):  # noqa: F811
    from smplwise.routers import temperature as tr

    link = ready(wl)
    a, b = send_link(wl, link), send_link(wl, link)
    assert a.status_code == b.status_code == 200 and a.json() == b.json() and a.json()["status"] == "sent"
    assert len(wl["fake"].calls) == 1
    with wl["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'infra.temperature.report.link.send'").fetchone()[0] == 1
    later = tr.now_ts() + 60  # past the pause between two messages of the account
    monkeypatch.setattr(tr, "now_ts", lambda: later)
    assert send_link(wl, link, OTHER).json()["status"] == "sent" and len(wl["fake"].calls) == 2


def test_a_link_that_surely_did_not_leave_is_sent_when_asked_for_again(wl):  # noqa: F811
    link = ready(wl)
    wl["fake"].queue("connect")
    assert send_link(wl, link).json()["results"][0]["status"] == "failed"
    assert send_link(wl, link).json()["status"] == "sent" and len(wl["fake"].calls) == 2


def test_a_link_that_a_restart_cut_is_told_as_unknown_and_not_sent_again(wl, monkeypatch):  # noqa: F811
    link = ready(wl)
    cut_after_the_hand_over(monkeypatch, wl["fake"])
    now = dt.datetime.now(dt.timezone.utc)
    with pytest.raises(Cut), wl["db"].connection() as conn:
        rwa.send(conn, wl["db"], link["id"], wl["uid"], None, True, now, ID)
    for _ in range(2):  # before and after the worker closed it
        r = send_link(wl, link).json()["results"][0]
        assert (r["status"], r["reason"]) == ("failed", "unknown_outcome")
        twa.process(wl["db"], now.timestamp())
    assert len(wl["fake"].calls) == 1
    assert (rows(wl)[0]["status"], rows(wl)[0]["reason"]) == ("failed", "unknown_outcome")


def test_the_id_of_one_link_never_answers_for_another(wl):  # noqa: F811
    from test_templink_295 import make

    link = ready(wl)
    assert send_link(wl, link).json()["status"] == "sent"
    other = make(wl).json()
    r = send_link(wl, other)
    assert r.status_code == 409 and r.json()["code"] == "report_link_request" and len(wl["fake"].calls) == 1
