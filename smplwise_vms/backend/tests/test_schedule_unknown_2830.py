"""SCHEDULE-CREATE-UNKNOWN-2830: the link to the scheduler drops after a write left. The outcome is not known, so it is never recorded
as failed: the add-on reads the schedules again, finishes what it finds, says "unknown" about the rest and never makes a second one."""
from __future__ import annotations

import json

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import draft_of, post_json, put_draft, rid, sched_app  # noqa: F401
from smplwise.errors import ApiError
from smplwise.services import schedules

API = "/api/v1"
LOST = {
    "read_error": lambda: ApiError(503, "ha_unavailable", "down", retryable=True, details={"error": "ReadError"}),
    "proxy_502": lambda: ApiError(503, "bridge_error", "error", details={"status": 502}),
    "timeout": lambda: ApiError(504, "scheduler_timeout", "late", details={"error": "ReadTimeout"}),
}
every_loss = pytest.mark.parametrize("how", list(LOST))


def _lose(monkeypatch, tr, op, how="read_error", *, made):
    """The next `op` loses its answer; `made`: the component did it. Everything after it answers as usual."""
    real, left = tr.bridge, [op]

    def bridge(payload):
        if payload.get("op") not in left:
            return real(payload)
        left.clear()
        if made:
            real(payload)
        raise LOST[how]()

    monkeypatch.setattr(tr, "bridge", bridge)


def _no_reads(monkeypatch, tr):
    """The component's own reads fail while the connection still counts as up. Returns the way back."""
    real = tr.ws

    def ws(kind, **kw):
        if kind.startswith("scheduler"):
            raise ApiError(503, "ha_unavailable", "down", retryable=True)
        return real(kind, **kw)

    tr.ws = ws
    return lambda: setattr(tr, "ws", real)


def _not_listed_yet(monkeypatch, tr, name):
    """The component's list answers, without the schedules of that name: they were made and are not loaded yet. Returns the way back."""
    real = tr.ws

    def ws(kind, **kw):
        out = real(kind, **kw)
        return {**out, "result": [i for i in out["result"] if i.get("name") != name]} if kind == "scheduler" else out

    tr.ws = ws
    return lambda: setattr(tr, "ws", real)


def _create(c, name, enabled=True, key=None):
    return c.post(f"{API}/schedules", json={"draft": draft_of(name), "enabled": enabled, "client_request_id": key or rid()})


def _named(fake, name):
    return [i for i in fake.items.values() if i["name"] == name]


def _by_name(c, name):
    return next(s for s in c.get(f"{API}/schedules", params={"limit": 500}).json()["items"] if s["name"] == name)


def _sent(fake, op):
    return [b for b in fake.bridge_calls if b["op"] == op]


def _rows(app, sql, *args):
    with app.state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args).fetchall()]


def _ops(app, op):
    return _rows(app, "SELECT * FROM schedule_ops WHERE op = ? ORDER BY rowid", op)


def _audit(app, action):
    return _rows(app, "SELECT * FROM audit_log WHERE action = ? ORDER BY id", action)


def _is_unknown(r):
    body = r.json()
    assert (r.status_code, body["code"]) == (504, "scheduler_timeout"), r.text
    assert body["details"]["outcome"] == "unknown" and not body.get("retryable")


def _audited_unknown(app, action):
    row = _audit(app, action)[-1]
    assert row["decision"] == "allowed" and json.loads(row["details_json"])["outcome"] == "unknown"


# ---------------------------------------------------------------- create

@every_loss
def test_a_create_that_was_made_is_found_by_reading_the_list(sched_app, monkeypatch, how):
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "add", how, made=True)
    r = _create(c, "Lost answer")
    assert r.status_code == 201, r.text
    made = _named(fake, "Lost answer")
    assert len(made) == 1 and r.json()["schedule"]["id"] == made[0]["schedule_id"]
    assert r.json()["schedule"]["source"] == "arx" and r.json()["schedule"]["owner"]["username"] == "joni"
    op = _ops(app, "create")[-1]
    assert (op["status"], op["schedule_id"]) == ("ok", made[0]["schedule_id"])
    assert _audit(app, "schedule.create")[-1]["decision"] == "allowed" and len(_sent(fake, "add")) == 1


@every_loss
def test_a_create_that_was_not_made_is_unknown_and_not_failed(sched_app, monkeypatch, how):
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "add", how, made=False)
    key = rid()
    _is_unknown(_create(c, "Never made", key=key))
    assert _ops(app, "create")[-1]["status"] == "unknown"
    _audited_unknown(app, "schedule.create")
    again = _create(c, "Never made", key=key)
    assert (again.status_code, again.json()["status"]) == (202, "unknown") and not _sent(fake, "add")


def test_an_unreadable_answer_is_unknown_too(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    real = tr.bridge
    monkeypatch.setattr(tr, "bridge", lambda p: {} if p.get("op") == "add" else real(p))
    _is_unknown(_create(c, "Garbled"))
    assert _ops(app, "create")[-1]["status"] == "unknown"


def test_a_connection_that_was_never_made_is_a_plain_failure(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    monkeypatch.setitem(LOST, "read_error", lambda: ApiError(503, "ha_unavailable", "down", retryable=True, details={"error": "ConnectError"}))
    _lose(monkeypatch, tr, "add", made=False)
    r = _create(c, "Not sent")
    assert (r.status_code, r.json()["code"]) == (503, "ha_unavailable") and _ops(app, "create")[-1]["status"] == "failed"
    assert _create(c, "Not sent").status_code == 201 and len(_named(fake, "Not sent")) == 1


def test_a_second_press_does_not_make_a_second_schedule(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    back = _no_reads(monkeypatch, tr)
    _lose(monkeypatch, tr, "add", made=True)
    _is_unknown(_create(c, "Pressed twice"))  # made, but nothing could be read
    fake.tick(200)
    r = _create(c, "Pressed twice")
    assert (r.status_code, r.json()["status"]) == (202, "unknown"), "without a read nobody knows, however long it took"
    back()
    r = _create(c, "Pressed twice")
    assert r.status_code == 201, r.text
    assert [i["schedule_id"] for i in _named(fake, "Pressed twice")] == [r.json()["schedule"]["id"]]
    assert _create(c, "Pressed twice").json()["schedule"]["id"] == r.json()["schedule"]["id"]
    assert len(_sent(fake, "add")) == 1


@pytest.mark.parametrize("known", [True, False])
def test_an_answer_that_never_came_then_a_changed_save_leaves_one_schedule_with_the_change(sched_app, monkeypatch, known):
    """SCREEN-FIXES-2880, the calls of the editor: the same create again (the same key while the server knows it, a new one after `unknown`), then the change over what it answers."""
    app, s, c, fake, tr = sched_app
    back = (lambda: None) if known else _no_reads(monkeypatch, tr)
    if not known:
        _lose(monkeypatch, tr, "add", made=True)
    key, before = rid(), len(fake.items)
    _create(c, "Morning", key=key)  # its answer does not reach the editor
    if not known:
        assert _create(c, "Morning", key=key).json()["status"] == "unknown"
        back()
        key = rid()
    r = _create(c, "Morning", key=key)
    assert r.status_code == 201, r.text
    made = r.json()["schedule"]
    assert put_draft(c, made["id"], draft_of("Evening"), made["revision"]).status_code == 200
    assert len(fake.items) == before + 1 and not _named(fake, "Morning")
    assert [i["schedule_id"] for i in _named(fake, "Evening")] == [made["id"]] and len(_sent(fake, "add")) == 1


def test_a_deliberate_retry_is_made_once_a_read_shows_it_is_not_there(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "add", made=False)
    _is_unknown(_create(c, "Try again"))
    fake.tick(60)
    assert _create(c, "Try again").status_code == 202 and not _sent(fake, "add")  # it may still be on its way
    assert _create(c, "Something else").status_code == 201  # another schedule is not held back
    fake.tick(31)
    r = _create(c, "Try again")
    assert r.status_code == 201, r.text
    assert len(_named(fake, "Try again")) == 1 and [o["status"] for o in _ops(app, "create")] == ["failed", "ok", "ok"]


def test_a_schedule_seen_before_the_answer_was_lost_is_adopted_later(sched_app, monkeypatch):
    """The component's own event brings the schedule into the list while the call still waits; then the link drops."""
    app, s, c, fake, tr = sched_app
    real = tr.bridge

    def bridge(payload):
        if payload.get("op") != "add":
            return real(payload)
        real(payload)
        schedules.MIRROR.fetch_item(_named(fake, "Seen early")[0]["schedule_id"])
        _no_reads(monkeypatch, tr)
        raise LOST["read_error"]()

    ws = tr.ws
    monkeypatch.setattr(tr, "bridge", bridge)
    assert _create(c, "Seen early").status_code == 201  # what is already in the list is enough
    monkeypatch.setattr(tr, "bridge", real)
    tr.ws = ws
    assert _by_name(c, "Seen early")["source"] == "arx" and len(_named(fake, "Seen early")) == 1


def test_a_create_left_pending_is_adopted_from_a_row_the_list_already_has(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    assert _create(c, "Cut off").status_code == 201
    sid = _named(fake, "Cut off")[0]["schedule_id"]
    with app.state.db.connection() as conn:  # the process stopped before it wrote the answer
        conn.execute("UPDATE schedule_ops SET status = 'unknown', schedule_id = NULL WHERE op = 'create'")
        conn.execute("UPDATE schedule_meta SET created_via = 'external', created_by = NULL, created_by_username = NULL, updated_by = NULL, updated_by_username = NULL "
                     "WHERE schedule_id = ?", (sid,))
    schedules.MIRROR.pull(None, "t")
    assert _by_name(c, "Cut off")["source"] == "arx" and _ops(app, "create")[-1]["schedule_id"] == sid


def test_the_list_is_read_again_while_an_answer_is_missing(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    c.get(f"{API}/schedules")
    _lose(monkeypatch, tr, "add", made=False)
    _is_unknown(_create(c, "Arrives late"))
    fake.call_service("scheduler", "add", _late_payload("Arrives late"))  # applied late; its event was lost
    fake.pop_events()
    fake.tick(31)
    assert _by_name(c, "Arrives late")["source"] == "arx"
    n = tr.ws_calls.count("scheduler")
    fake.tick(31)
    c.get(f"{API}/schedules")
    assert tr.ws_calls.count("scheduler") == n  # settled: back to the periodic pull


def _late_payload(name):
    from smplwise.services import schedule_model as model

    return model.to_component_payload(model.canonical_draft(draft_of(name)), None)


def _warned(r):
    return [w["code"] for w in r.json()["schedule"]["warnings"] if w["code"] == "not_disabled"]


def _review(c, name):
    return [i for x in c.get(f"{API}/schedules/review").json()["items"] if x["schedule"]["name"] == name for i in x["issues"]]


def test_a_disabled_create_that_was_only_found_is_not_switched_off_but_said(sched_app, monkeypatch):
    """Its name and content are the same, but it may be somebody else's: the person is told that it is on, and the review lists it."""
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "add", made=True)
    key = rid()
    r = _create(c, "Off from the start", enabled=False, key=key)
    assert r.status_code == 201 and r.json()["schedule"]["enabled"] is True and _warned(r) == ["not_disabled"]
    assert not _sent(fake, "disable") and "requested_disabled" in _review(c, "Off from the start")
    shown = c.get(f"{API}/schedules/{r.json()['schedule']['id']}").json()
    assert [w["code"] for w in shown["warnings"] if w["code"] == "not_disabled"] == ["not_disabled"]  # and on the schedule itself
    assert _warned(_create(c, "Off from the start", enabled=False, key=key)) == ["not_disabled"]  # the same request again says it too


def test_a_schedule_with_another_name_is_not_taken_for_the_lost_one(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    real = tr.bridge

    def bridge(payload):
        if payload.get("op") != "add":
            return real(payload)
        fake.call_service("scheduler", "add", _late_payload("Somebody else's"))  # made elsewhere in that moment, with the same hours
        raise LOST["read_error"]()

    monkeypatch.setattr(tr, "bridge", bridge)
    _is_unknown(_create(c, "Mine", enabled=False))
    assert _by_name(c, "Somebody else's")["source"] == "external" and not _sent(fake, "disable")


# ---------------------------------------------------------------- the state that was asked for (enabled / disabled)

def _found_later(sched_app, monkeypatch, name, enabled):
    """A create whose answer was lost, made, and found by a read later."""
    app, s, c, fake, tr = sched_app
    back = _no_reads(monkeypatch, tr)
    _lose(monkeypatch, tr, "add", made=True)
    _is_unknown(_create(c, name, enabled=enabled))
    back()
    return _named(fake, name)[0]


def test_an_active_schedule_that_was_switched_off_since_is_not_the_answer_to_a_new_active_one(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    item = _found_later(sched_app, monkeypatch, "Active again", True)
    schedules.MIRROR.pull(None, "t")
    assert post_json(c, f"/schedules/{item['schedule_id']}/disable", {"client_request_id": rid()}).status_code == 200
    r = _create(c, "Active again")
    assert r.status_code == 201 and r.json()["schedule"]["enabled"] is True and r.json()["schedule"]["id"] != item["schedule_id"]


def test_a_second_press_for_a_disabled_one_that_is_still_on_says_so(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    item = _found_later(sched_app, monkeypatch, "Should be off", False)
    fake.fail_next["disable"] = "unauthorized"  # what the adoption owes fails
    schedules.MIRROR.pull(None, "t")
    assert item["enabled"] is True
    r = _create(c, "Should be off", enabled=False)
    assert r.status_code == 201 and r.json()["schedule"]["id"] == item["schedule_id"] and _warned(r) == ["not_disabled"]
    assert len(_named(fake, "Should be off")) == 1


def test_an_older_lost_request_does_not_take_and_switch_off_the_schedule_that_is_made_now(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "add", made=False)
    _is_unknown(_create(c, "Same hours", enabled=False))
    r = _create(c, "Same hours", enabled=True)
    schedules.MIRROR.pull(None, "t")
    assert r.status_code == 201 and _named(fake, "Same hours")[0]["enabled"] is True and not _sent(fake, "disable")
    assert [o["status"] for o in _ops(app, "create")] == ["unknown", "ok"]


def test_two_lost_requests_for_the_same_schedule_leave_nothing_on_in_silence(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    back = _not_listed_yet(monkeypatch, tr, "Twins")
    for enabled in (True, False):
        _lose(monkeypatch, tr, "add", made=True)
        _is_unknown(_create(c, "Twins", enabled=enabled))
    back()
    schedules.MIRROR.pull(None, "t")
    assert len(_named(fake, "Twins")) == 2 and not _sent(fake, "disable")  # which of them was asked for as disabled is not known
    assert "requested_disabled" in _review(c, "Twins")


@pytest.mark.parametrize("made", [True, False])
def test_a_lost_disable_after_a_create_is_read_back(sched_app, monkeypatch, made):
    app, s, c, fake, tr = sched_app
    _lose(monkeypatch, tr, "disable", made=made)
    r = _create(c, "Disable lost", enabled=False)
    assert r.status_code == 201 and r.json()["schedule"]["enabled"] is (not made)
    assert [w["code"] for w in r.json()["schedule"]["warnings"] if w["code"] == "not_disabled"] == ([] if made else ["not_disabled"])
    assert _ops(app, "create")[-1]["status"] == "ok"


# ---------------------------------------------------------------- copy, restore, split

def test_a_copy_and_a_restore_that_were_made_are_found(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    src = _by_name(c, "Hall lights on rest days")
    _lose(monkeypatch, tr, "copy", made=True)
    r = post_json(c, f"/schedules/{src['id']}/copy", {"name": "Hall copy", "client_request_id": rid()})
    assert r.status_code == 201 and len(_named(fake, "Hall copy")) == 1
    cp = r.json()["schedule"]
    out = post_json(c, f"/schedules/{cp['id']}/delete", {"base_revision": cp["revision"], "confirm": True, "client_request_id": rid()}).json()
    _lose(monkeypatch, tr, "add", made=True)
    r = post_json(c, f"/schedules/trash/{out['trash_id']}/restore", {"client_request_id": rid()})
    assert r.status_code == 201 and len(_named(fake, "Hall copy")) == 1
    assert c.get(f"{API}/schedules/trash").json()["items"] == []


@pytest.mark.parametrize("made", [True, False])
def test_a_split_whose_second_step_lost_its_answer_never_loses_the_moved_days(sched_app, monkeypatch, made):
    app, s, c, fake, tr = sched_app
    sch = _by_name(c, "Office light on weekdays")  # sun-thu
    _lose(monkeypatch, tr, "edit", made=made)
    r = post_json(c, f"/schedules/{sch['id']}/split", {"base_revision": sch["revision"], "days": ["tue"], "confirm": True, "client_request_id": rid()})
    new = next(i for i in fake.items.values() if i["name"] == "Office light on weekdays · ג׳")
    assert new["weekdays"] == ["tue"] and not _sent(fake, "remove")
    if made:
        assert r.status_code == 200 and fake.items[sch["id"]]["weekdays"] == ["sun", "mon", "wed", "thu"]
    else:
        assert (r.status_code, r.json()["code"]) == (502, "split_incomplete")
        assert r.json()["details"] == {"original_id": sch["id"], "created_id": new["schedule_id"], "outcome": "unknown"}
        assert _ops(app, "split")[-1]["status"] == "unknown"


# ---------------------------------------------------------------- update, enable / disable, delete

def _edit(c, sch, start):
    draft = {**draft_of(sch["name"]), "weekdays": ["mon"]}
    draft["slots"][0]["start"] = start
    return put_draft(c, sch["id"], draft, sch["revision"])


@every_loss
def test_an_update_is_settled_by_a_read(sched_app, monkeypatch, how):
    app, s, c, fake, tr = sched_app
    sch = _create(c, "Edited").json()["schedule"]
    _lose(monkeypatch, tr, "edit", how, made=False)
    _is_unknown(_edit(c, sch, "17:00:00"))
    assert _ops(app, "update")[-1]["status"] == "unknown"
    _audited_unknown(app, "schedule.update")
    _lose(monkeypatch, tr, "edit", how, made=True)
    r = _edit(c, sch, "17:00:00")
    assert r.status_code == 200 and r.json()["schedule"]["slots"][0]["start"]["raw"].startswith("17:00") and r.json()["schedule"]["revision"] != sch["revision"]
    assert _ops(app, "update")[-1]["status"] == "ok" and len(_sent(fake, "edit")) == 1


def test_an_update_beside_someone_elses_change_stays_unknown(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    sch = _create(c, "Moved outside").json()["schedule"]
    real = tr.bridge

    def bridge(payload):
        if payload.get("op") != "edit":
            return real(payload)
        fake.call_service("scheduler", "edit", {"entity_id": payload["schedule_entity_id"], "weekdays": ["fri"], "start_date": None, "end_date": None})
        raise LOST["read_error"]()

    monkeypatch.setattr(tr, "bridge", bridge)
    _is_unknown(_edit(c, sch, "17:00:00"))


@every_loss
@pytest.mark.parametrize("op", ["enable", "disable"])
def test_enable_and_disable_are_settled_by_a_read(sched_app, monkeypatch, how, op):
    app, s, c, fake, tr = sched_app
    sch = _create(c, "Switched", enabled=op == "disable").json()["schedule"]
    was = fake.items[sch["id"]]["enabled"]
    n = len(_sent(fake, op))
    _lose(monkeypatch, tr, op, how, made=False)
    _is_unknown(post_json(c, f"/schedules/{sch['id']}/{op}", {"client_request_id": rid()}))
    assert fake.items[sch["id"]]["enabled"] is was and _ops(app, op)[-1]["status"] == "unknown"
    _audited_unknown(app, f"schedule.{op}")
    _lose(monkeypatch, tr, op, how, made=True)
    r = post_json(c, f"/schedules/{sch['id']}/{op}", {"client_request_id": rid()})
    assert r.status_code == 200 and r.json()["schedule"]["enabled"] is (not was) and len(_sent(fake, op)) == n + 1


@every_loss
def test_a_delete_is_settled_by_a_read(sched_app, monkeypatch, how):
    app, s, c, fake, tr = sched_app
    sch = _create(c, "Deleted").json()["schedule"]

    def delete():
        return post_json(c, f"/schedules/{sch['id']}/delete", {"base_revision": sch["revision"], "confirm": True, "client_request_id": rid()})

    def trash():
        return [t["schedule_id"] for t in c.get(f"{API}/schedules/trash").json()["items"]]

    _lose(monkeypatch, tr, "remove", how, made=False)
    _is_unknown(delete())
    _audited_unknown(app, "schedule.delete")
    assert trash() == [], "a schedule that is still there cannot be restored beside itself"
    tid = _rows(app, "SELECT id FROM schedule_trash WHERE schedule_id = ?", sch["id"])[0]["id"]
    assert post_json(c, f"/schedules/trash/{tid}/restore", {"client_request_id": rid()}).status_code == 404
    _lose(monkeypatch, tr, "remove", how, made=True)
    r = delete()
    assert r.status_code == 200 and r.json()["trash_id"] and sch["id"] not in fake.items
    assert trash() == [sch["id"]], "one copy in the trash, not one of every attempt"


def test_a_delete_applied_late_is_in_the_trash(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    sch = _create(c, "Deleted late").json()["schedule"]
    _lose(monkeypatch, tr, "remove", made=False)
    _is_unknown(post_json(c, f"/schedules/{sch['id']}/delete", {"base_revision": sch["revision"], "confirm": True, "client_request_id": rid()}))
    fake.call_service("scheduler", "remove", {"entity_id": fake.items[sch["id"]]["entity_id"]})
    schedules.MIRROR.pull(None, "t")
    assert [t["schedule_id"] for t in c.get(f"{API}/schedules/trash").json()["items"]] == [sch["id"]]
