"""AUTOMATIONS-WRITE-UNKNOWN-2850: the link to the infrastructure drops after a save, a delete, an enable or a disable of an automation left the
add-on. The outcome is not known, so it is never recorded as failed (the runs already do so, VD2-03), the item is read once, what the read proves
is finished as usual, and nothing is sent or made twice. A request that surely did not leave stays a plain failure."""
from __future__ import annotations

import json

import pytest
from automations_fixture import *  # noqa: F401,F403
from automations_fixture import API, autos_app, create_item, draft_of, get_item, item_by_name, put_item, rid  # noqa: F401
from smplwise.errors import ApiError
from smplwise.services import automations

LOST = {
    "read_error": lambda: ApiError(503, "ha_unavailable", "down", retryable=True, details={"error": "ReadError"}),
    "proxy_502": lambda: ApiError(503, "bridge_error", "error", retryable=False, details={"status": 502}),
    "timeout": lambda: ApiError(504, "config_timeout", "late", details={"error": "ReadTimeout"}),
}
every_loss = pytest.mark.parametrize("how", list(LOST))
both = pytest.mark.parametrize("made", [True, False], ids=["made", "not_made"])


def _lose(tr, op, how="read_error", *, made):
    """The next `op` loses its answer; `made`: it was carried out. Every other call answers as usual."""
    real = tr.bridge

    def bridge(payload):
        if payload.get("op") != op:
            return real(payload)
        tr.bridge = real
        if made:
            real(payload)
        raise LOST[how]()

    tr.bridge = bridge


def _new(c, name, enabled=True):
    return create_item(c, "automation", draft_of(name), enabled=enabled)


def _made(c, name):
    r = _new(c, name)
    assert r.status_code == 201, r.text
    return r.json()["item"]


def _stored(fake, name):
    return [a for a in fake.automations if a.get("alias") == name]


def _status(app, op):
    with app.state.db.connection(mode="read") as conn:
        return conn.execute("SELECT status FROM automation_ops WHERE op = ? ORDER BY rowid DESC LIMIT 1", (op,)).fetchone()[0]


def _audited(app, action):
    with app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = ? ORDER BY id DESC LIMIT 1", (action,)).fetchone()
    return row["decision"], json.loads(row["details_json"] or "{}").get("outcome")


def _is_unknown(app, r, op, action):
    assert (r.status_code, r.json()["code"]) == (504, "config_timeout"), r.text
    assert r.json()["details"]["outcome"] == "unknown" and not r.json().get("retryable")
    assert _status(app, op) == "unknown" and _audited(app, action) == ("allowed", "unknown")


# ---------------------------------------------------------------- create

@every_loss
def test_a_create_that_was_made_is_the_answer(autos_app, how):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", how, made=True)
    r = _new(c, "Lost answer")
    assert r.status_code == 201, r.text
    assert len(_stored(fake, "Lost answer")) == 1 and _status(app, "create") == "ok"


@every_loss
def test_a_create_that_is_not_there_is_unknown(autos_app, how):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", how, made=False)
    _is_unknown(app, _new(c, "Never made"), "create", "automation.create")


def test_a_create_asked_for_disabled_does_not_stay_enabled_in_silence(autos_app):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", made=True)
    r = _new(c, "Off from the start", enabled=False)
    item = r.json().get("item") or {}
    assert r.status_code == 201 and (item.get("state") == "off" or any(w["code"] == "not_disabled" for w in item.get("warnings", []))), r.text


def test_a_request_that_did_not_leave_is_a_plain_failure(autos_app, monkeypatch):
    app, s, c, fake, tr = autos_app
    monkeypatch.setitem(LOST, "read_error", lambda: ApiError(503, "ha_unavailable", "down", retryable=True, details={"error": "ConnectError"}))
    _lose(tr, "upsert", made=False)
    r = _new(c, "Not sent")
    assert (r.status_code, r.json()["details"]["outcome"]) == (503, "not_sent") and _status(app, "create") == "failed"
    assert _new(c, "Not sent").status_code == 201 and len(_stored(fake, "Not sent")) == 1


# ---------------------------------------------------------------- update

@every_loss
@both
def test_an_update_is_settled_by_a_read(autos_app, how, made):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Edited")
    new = {**draft_of("Edited"), "description": "second text"}
    _lose(tr, "upsert", how, made=made)
    r = put_item(c, "automation", item["id"], new, item["revision"])
    if made:
        assert r.status_code == 200 and r.json()["item"]["revision"] != item["revision"], r.text
        assert _status(app, "update") == "ok"
    else:
        _is_unknown(app, r, "update", "automation.update")


# ---------------------------------------------------------------- enable / disable

@every_loss
@both
@pytest.mark.parametrize("op", ["enable", "disable"])
def test_enable_and_disable_are_settled_by_a_read(autos_app, how, made, op):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Switched")
    if op == "enable":
        assert c.post(f"{API}/automations/automation/{item['id']}/disable", json={"client_request_id": rid()}).status_code == 200
    _lose(tr, op, how, made=made)
    r = c.post(f"{API}/automations/automation/{item['id']}/{op}", json={"client_request_id": rid(), "confirm": True})
    if made:
        assert r.status_code == 200 and r.json()["item"]["state"] == ("on" if op == "enable" else "off"), r.text
        assert _status(app, op) == "ok"
    else:
        _is_unknown(app, r, op, f"automation.{op}")


# ---------------------------------------------------------------- delete and restore

def _delete(c, item):
    return c.post(f"{API}/automations/automation/{item['id']}/delete", json={"base_revision": item["revision"], "confirm": True, "client_request_id": rid()})


def _trash(c):
    return [t["config_id"] for t in c.get(f"{API}/automations/trash").json()["items"]]


@every_loss
def test_a_delete_that_was_done_keeps_its_copy_in_the_trash(autos_app, how):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Deleted")
    _lose(tr, "delete", how, made=True)
    r = _delete(c, item)
    assert _stored(fake, "Deleted") == [] and _trash(c) == [item["id"]], "it is gone, and the only copy went with it"
    assert r.status_code == 200, r.text


@every_loss
def test_a_delete_that_was_not_done_is_unknown_and_cannot_be_restored_beside_itself(autos_app, how):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Still there")
    _lose(tr, "delete", how, made=False)
    _is_unknown(app, _delete(c, item), "delete", "automation.delete")
    assert _trash(c) == [] and len(_stored(fake, "Still there")) == 1


def test_a_restore_that_was_made_is_not_offered_again(autos_app):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Back again")
    tid = _delete(c, item).json()["trash_id"]
    _lose(tr, "upsert", made=True)
    c.post(f"{API}/automations/trash/{tid}/restore", json={"client_request_id": rid()})
    assert _trash(c) == []
    c.post(f"{API}/automations/trash/{tid}/restore", json={"client_request_id": rid()})
    assert len(_stored(fake, "Back again")) == 1


# ---------------------------------------------------------------- AUTOMATIONS-WRITE-UNKNOWN-2850: what a read cannot prove

def _unreadable(tr, monkeypatch):
    def down(kind, config_id):
        raise ApiError(503, "ha_unavailable", "down", retryable=True)

    monkeypatch.setattr(tr, "rest_config", down)


def _sent(tr, op):
    return sum(1 for b in tr.bridge_calls if b["op"] == op)


def _claims(app):
    with app.state.db.connection(mode="read") as conn:
        return [(r["restored_at"] or "").split(":")[0] for r in conn.execute("SELECT restored_at FROM automation_trash ORDER BY rowid").fetchall()]


def test_a_second_press_does_not_make_a_second_automation_and_sends_nothing_when_it_cannot_be_checked(autos_app, monkeypatch):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", made=True)
    with monkeypatch.context() as m:
        _unreadable(tr, m)
        _is_unknown(app, _new(c, "Not readable"), "create", "automation.create")
        r = _new(c, "Not readable")
        assert (r.status_code, r.json()["details"]["outcome"]) == (503, "not_sent"), r.text
        assert _sent(tr, "upsert") == 1 and _status(app, "create") == "failed"
    r = _new(c, "Not readable")
    assert r.status_code == 201 and _sent(tr, "upsert") == 1 and len(_stored(fake, "Not readable")) == 1, r.text


def test_a_second_press_asked_for_disabled_disables_the_one_that_was_made(autos_app, monkeypatch):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", made=True)
    with monkeypatch.context() as m:
        _unreadable(tr, m)
        assert _new(c, "Off later", enabled=False).status_code == 504
    r = _new(c, "Off later", enabled=False)
    assert r.status_code == 201 and r.json()["item"]["state"] == "off" and len(_stored(fake, "Off later")) == 1, r.text


def test_the_same_content_after_a_known_answer_is_a_new_automation(autos_app):
    app, s, c, fake, tr = autos_app
    _lose(tr, "upsert", made=True)
    assert _new(c, "First").status_code == 201  # settled by the read: nothing is left open
    assert _new(c, "First").status_code == 201 and len(_stored(fake, "First")) == 2


def test_an_answer_that_cannot_be_read_is_settled_by_a_read(autos_app):
    app, s, c, fake, tr = autos_app
    tr.fail_next["answer"] = {}
    _is_unknown(app, _new(c, "No words"), "create", "automation.create")


def test_a_lost_disable_after_a_create_is_settled_by_a_read(autos_app):
    app, s, c, fake, tr = autos_app
    _lose(tr, "disable", made=True)
    r = _new(c, "Quiet", enabled=False)
    assert r.status_code == 201 and r.json()["item"]["state"] == "off", r.text
    assert not any(w["code"] == "not_disabled" for w in r.json()["item"]["warnings"])


@pytest.mark.parametrize("entity", ["removed", "left_behind"])
def test_the_copy_of_an_unanswered_delete_comes_to_the_trash_when_the_item_is_gone(autos_app, monkeypatch, entity):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Gone later")
    _lose(tr, "delete", made=True)
    with monkeypatch.context() as m:
        real = tr.rest_config
        reads = []

        def once_then_down(kind, config_id):  # the item is read before the delete; the read after it gets no answer
            reads.append(config_id)
            if len(reads) > 1:
                raise ApiError(503, "ha_unavailable", "down", retryable=True)
            return real(kind, config_id)

        m.setattr(tr, "rest_config", once_then_down)
        _is_unknown(app, _delete(c, item), "delete", "automation.delete")
        assert _claims(app) == ["~deleting"]
    if entity == "removed":  # what the entity sync writes when Home Assistant takes the entity away
        with app.state.db.connection() as conn:
            conn.execute("UPDATE ha_entities SET removed_at = '2026-01-01T00:00:00Z' WHERE entity_id = ?", (item["entity_id"],))
    automations.MIRROR.pull(None, "test")
    assert _claims(app) == [""] and _trash(c) == [item["id"]]


def test_the_copy_of_a_delete_that_did_not_happen_is_removed_after_an_hour(autos_app):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Stays")
    _lose(tr, "delete", made=False)
    _delete(c, item)
    automations.MIRROR.pull(None, "test")
    assert _claims(app) == ["~deleting"], "it may still be on its way"
    with app.state.db.connection() as conn:
        conn.execute("UPDATE automation_trash SET restored_at = '~deleting:2020-01-01T00:00:00Z'")
    automations.janitor(app.state.db, {})
    assert _claims(app) == ["~deleting"], "the time alone never decides"
    automations.MIRROR.pull(None, "test")
    assert _claims(app) == [] and get_item(c, "automation", item["id"]).status_code == 200


def test_an_unanswered_restore_whose_item_appeared_is_closed_after_an_hour(autos_app, monkeypatch):
    app, s, c, fake, tr = autos_app
    item = _made(c, "Restored")
    tid = _delete(c, item).json()["trash_id"]
    _lose(tr, "upsert", made=True)
    with monkeypatch.context() as m:
        _unreadable(tr, m)
        assert c.post(f"{API}/automations/trash/{tid}/restore", json={"client_request_id": rid()}).status_code == 504
    assert _claims(app) == ["~unknown"]
    automations.MIRROR.pull(None, "test")
    with app.state.db.connection() as conn:
        conn.execute("UPDATE automation_trash SET restored_at = '~unknown:2020-01-01T00:00:00Z'")
    automations.janitor(app.state.db, {})
    assert _trash(c) == [] and _claims(app) != [""] and len(_stored(fake, "Restored")) == 1
