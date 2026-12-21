"""TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 (change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md): findings C2, C3
and I1 of the chain review of 2026-12-20 (question 2 = a) - after every ANSWERED edit, a fresh read of the schedule decides how the change
ends, with the same decision function as the lost-answer path.

The answer of the schedule update path says the call went through, not what the schedule holds now: its own re-read may fail and keep a
stale cache (C2), the component may answer `ok` and leave the slot as it was (C3), and the update path's own disable may work while its
answer is lost (I1). So the executor reads the schedule fresh - a read, never a write - and ends the change as a lost answer would:

* the new value in a schedule that was disabled at the hand-over and runs now -> `failed / left_enabled`, the item stops;
* the new value in a schedule that is as it should be -> `applied`;
* the old value -> `unknown`, and `not_applied` only after the hold (review F7: the component may apply it late);
* any other value -> `failed / changed_outside` (the item learns the value or stops);
* no read possible -> `unknown` with its operation id, for the janitor.

Nothing is ever sent again. Fake scheduler component and bridge only (tests/fake_scheduler.py): nothing reaches a network, Home Assistant
or a device. Every name is invented."""
from __future__ import annotations

import datetime as dt

import pytest
from committee_items_world import OFFICE, build_world, teardown_world


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


def _activity(w, action: str) -> list[dict]:
    return w.g.rows("SELECT action, actor_kind, building_id, detail_json FROM tenant_activity WHERE action = ? ORDER BY id", action)


def _op_of(w, change_id: str) -> str:
    """The id of the schedule update path's operation row for this change (its client request id is `tc-<change id>`)."""
    ops = w.g.rows("SELECT id FROM schedule_ops WHERE client_request_id = ?", f"tc-{change_id}")
    assert len(ops) == 1, ops
    return ops[0]["id"]


def _disabled_and_waiting(w) -> tuple[dict, dict]:
    """A building in approval mode, the office schedule DISABLED, its start exposed and a committee request (08:00 -> 07:30) waiting."""
    from smplwise.services import schedules

    w.settings(**{"committee.schedules": "approval"})
    w.fake.items[w.sids[OFFICE]]["enabled"] = False
    schedules.MIRROR.pull(None, "test")
    item = w.expose()["item"]
    r = w.ask(item["id"], 480, 450)
    assert w.change_row(r["change"]["id"])["state"] == "waiting_approval"
    return item, r["change"]


class _Reads:
    """The component's reads (`scheduler/item`) after the edit: counted, and the first `fail` of them broken (Home Assistant busy for a
    moment). Nothing before the edit is touched - the executor's and the update path's reads before the call go through."""

    def __init__(self, w, monkeypatch, fail: int = 0) -> None:
        self.after_edit = 0
        self.fail = fail
        self.edited = False
        real_ws, real_bridge = w.tr.ws, w.tr.bridge

        def bridge(payload):
            out = real_bridge(payload)
            if payload.get("op") == "edit":
                self.edited = True
            return out

        def ws(msg_type, **kw):
            if self.edited and msg_type == "scheduler/item":
                self.after_edit += 1
                if self.fail > 0:
                    self.fail -= 1
                    from smplwise.errors import ApiError

                    raise ApiError(503, "ha_unavailable", "busy")
            return real_ws(msg_type, **kw)

        monkeypatch.setattr(w.tr, "bridge", bridge)
        monkeypatch.setattr(w.tr, "ws", ws)


def _stopped_left_enabled(w, item: dict, change_id: str, value: int = 450) -> None:
    row = w.change_row(change_id)
    assert (row["state"], row["reason"]) == ("failed", "left_enabled"), "a change that left a disabled schedule running is never done"
    assert row["applied_at"] is None and row["revision_after"] is None
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"], it["value"]) == ("needs_exposure", "left_enabled", value)
    assert [x for x in _activity(w, "committee.item_broken") if "left_enabled" in x["detail_json"] and item["id"] in x["detail_json"]]
    assert not [x for x in _activity(w, "committee.change_applied") if change_id in x["detail_json"]]


# ================================================================ C2: the update path's re-read failed after a good answer

def test_a_failed_re_read_after_a_good_answer_is_decided_by_a_fresh_read(w, monkeypatch):
    """C2 (probe P2 of the review): a manager approves a change of a DISABLED schedule; the component makes the edit and enables the
    schedule; the bridge answers `ok` and the update path's own re-read fails. Its cache still says "disabled", so it tries no disable and
    raises no warning. The executor's fresh read sees the schedule running: `failed / left_enabled`, the item stops - never `applied`.
    Nothing is sent but the one edit (no disable from the executor, nothing on the next pass)."""
    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True  # the worst case the update path's own comment names
    reads = _Reads(w, monkeypatch, fail=1)
    done = w.decide(ch["id"], "approve", {})
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is True, "what the component did"
    assert reads.after_edit == 2, "the update path's re-read (failed) and the executor's own fresh read"
    assert (done["change"]["state"], done["change"].get("reason")) == ("failed", "left_enabled")
    _stopped_left_enabled(w, item, ch["id"])
    assert w.change_row(ch["id"])["op_id"] == _op_of(w, ch["id"]), "the request names the operation that wrote the value"
    assert [c["op"] for c in w.fake.bridge_calls] == ["edit"], "a read, never a write: no disable, no second edit"
    w.run()
    assert [c["op"] for c in w.fake.bridge_calls] == ["edit"]


@pytest.mark.parametrize("disabled", [False, True], ids=["enabled", "disabled_left_on"])
def test_no_read_after_a_good_answer_leaves_the_change_unknown_with_its_operation_for_the_janitor(w, monkeypatch, disabled):
    """C2, no read possible at all: the answer arrived, every read after it fails. The change is not claimed done - it is `unknown` with
    the operation id of its answer, and the janitor's later read decides it: the new value in a schedule that was disabled and runs now
    is `left_enabled`; in an enabled one it is `applied`. Never sent again."""
    if disabled:
        item, ch = _disabled_and_waiting(w)
        w.fake.edit_resets_enabled = True
        reads = _Reads(w, monkeypatch, fail=10**6)
        done = w.decide(ch["id"], "approve", {})["change"]
    else:
        item = w.expose()["item"]
        reads = _Reads(w, monkeypatch, fail=10**6)
        done = w.ask(item["id"], 480, 450)["change"]
        ch = done
    assert w.slot(OFFICE, 0)["start"] == "07:30:00"
    row = w.change_row(ch["id"])
    assert row["state"] == "unknown", "an answer is not proof: without a read nothing is decided"
    assert row["op_id"] == _op_of(w, ch["id"]), "the change keeps its operation id for the janitor"
    assert row["applied_at"] is None and row["sent_at"]
    assert not [x for x in _activity(w, "committee.change_applied") if ch["id"] in x["detail_json"]]
    assert w.item_row(item["id"])["state"] == "active", "nothing known yet: the item is not stopped either"
    reads.fail = 0  # the system answers again
    w.run()
    if disabled:
        _stopped_left_enabled(w, item, ch["id"])
    else:
        row = w.change_row(ch["id"])
        assert row["state"] == "applied" and w.item_row(item["id"])["value"] == 450
    assert [c["op"] for c in w.fake.bridge_calls] == ["edit"], "settled by a read, never sent again"


# ================================================================ C3: an `ok` answer without the value in the schedule

def _ok_without_edit(w, monkeypatch) -> None:
    """The component answers `ok` to the edit and leaves the slot as it was (it is counted as an edit the bridge was asked for)."""
    real = w.tr.bridge

    def bridge(payload):
        if payload.get("op") != "edit":
            return real(payload)
        w.fake.bridge_calls.append({"op": "edit", "schedule_id": payload.get("schedule_id")})
        return {"ok": True, "request_id": payload.get("request_id"), "context_id": "ctx-fake", "schedule_id": payload.get("schedule_id"),
                "entity_id": payload.get("schedule_entity_id")}

    monkeypatch.setattr(w.tr, "bridge", bridge)


def test_an_ok_answer_without_the_value_in_the_schedule_is_not_applied_and_fails_after_the_hold(w, monkeypatch):
    """C3 (probe P1): the bridge answers `ok` and the schedule still holds the old value. The change is not `applied` and the item does not
    show the asked value: the change is `unknown` (the component may apply it late - review F7), read again inside the hold, and only a read
    after the hold fails it `not_applied`. One edit in all."""
    item = w.expose()["item"]
    _ok_without_edit(w, monkeypatch)
    r = w.ask(item["id"], 480, 450)
    cid = r["change"]["id"]
    assert w.slot(OFFICE, 0)["start"] == "08:00:00", "the component did not apply it"
    row = w.change_row(cid)
    assert row["state"] == "unknown" and row["op_id"] == _op_of(w, cid)
    assert (w.item_row(item["id"])["value"], w.item_row(item["id"])["state"]) == (480, "active"), "the item keeps the value the schedule holds"
    assert not [x for x in _activity(w, "committee.change_applied") if cid in x["detail_json"]]
    w.run()
    assert w.change_row(cid)["state"] == "unknown", "inside the hold: read again, still undecided"
    w.clock["t"] += dt.timedelta(minutes=4)
    w.run()
    row = w.change_row(cid)
    assert (row["state"], row["reason"]) == ("failed", "not_applied")
    assert (w.item_row(item["id"])["value"], w.item_row(item["id"])["state"]) == (480, "active")
    assert len(w.edits()) == 1, "never sent again"


def test_an_ok_answer_the_component_applied_late_is_applied_by_the_next_read(w, monkeypatch):
    """C3, the other side of the hold: the `ok` answer came before the slot moved; the janitor's next read finds the new value - `applied`,
    the item takes it. Never sent again."""
    item = w.expose()["item"]
    _ok_without_edit(w, monkeypatch)
    cid = w.ask(item["id"], 480, 450)["change"]["id"]
    assert w.change_row(cid)["state"] == "unknown"
    w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = "07:30:00"  # the component applied it a moment later
    w.run()
    assert w.change_row(cid)["state"] == "applied" and w.item_row(item["id"])["value"] == 450
    assert len(w.edits()) == 1


# ================================================================ any other value after a good answer

@pytest.mark.parametrize("found, learned", [("07:45:00", (465, "active", None)), ("06:00:00", (480, "needs_exposure", "changed_outside"))],
                         ids=["inside_the_bound", "outside_the_bound"])
def test_another_value_after_a_good_answer_is_changed_outside(w, monkeypatch, found, learned):
    """The bridge answers `ok` and the schedule holds neither the old nor the new value (the slot moved outside in the same moment). The
    change is `failed / changed_outside`, never `applied`; the item learns the value when it is inside its bound on its step, else it
    stops - as on the lost-answer path."""
    item = w.expose()["item"]
    real = w.tr.bridge

    def bridge(payload):
        out = real(payload)
        if payload.get("op") == "edit":
            w.fake.items[w.sids[OFFICE]]["timeslots"][0]["start"] = found
        return out

    monkeypatch.setattr(w.tr, "bridge", bridge)
    cid = w.ask(item["id"], 480, 450)["change"]["id"]
    row = w.change_row(cid)
    assert (row["state"], row["reason"]) == ("failed", "changed_outside")
    assert row["op_id"] == _op_of(w, cid)
    it = w.item_row(item["id"])
    assert (it["value"], it["state"], it["broken_reason"]) == learned
    assert not [x for x in _activity(w, "committee.change_applied") if cid in x["detail_json"]]
    assert len(w.edits()) == 1


# ================================================================ I1: the update path's disable worked, its answer was lost

def test_a_disable_that_worked_but_whose_answer_was_lost_is_applied(w, monkeypatch):
    """I1 (probe P12): the component enables the disabled schedule on the edit; the update path's own disable takes effect but its answer
    times out, so the update path says `not_disabled`. The schedule is disabled and holds the new value: the fresh read decides - the
    change is `applied` and the item stays active (no exposure again for nothing). Nothing is sent again."""
    from smplwise.errors import ApiError

    item, ch = _disabled_and_waiting(w)
    w.fake.edit_resets_enabled = True
    real = w.tr.bridge

    def bridge(payload):
        out = real(payload)
        if payload.get("op") == "disable":
            raise ApiError(504, "scheduler_timeout", "lost")  # the disable was made; its answer was lost
        return out

    monkeypatch.setattr(w.tr, "bridge", bridge)
    done = w.decide(ch["id"], "approve", {})
    assert w.slot(OFFICE, 0)["start"] == "07:30:00" and w.fake.items[w.sids[OFFICE]]["enabled"] is False, "what the component holds"
    assert done["change"]["state"] == "applied"
    row = w.change_row(ch["id"])
    assert row["applied_at"] and row["op_id"] == _op_of(w, ch["id"])
    it = w.item_row(item["id"])
    assert (it["state"], it["broken_reason"], it["value"]) == ("active", None, 450)
    assert [x for x in _activity(w, "committee.change_applied") if ch["id"] in x["detail_json"]]
    calls = [c["op"] for c in w.fake.bridge_calls]
    assert calls == ["edit", "disable"]
    w.run()
    assert [c["op"] for c in w.fake.bridge_calls] == calls


# ================================================================ the plain path: a good answer is applied after a read that finds it

def test_a_good_answer_is_applied_after_the_executors_own_read_and_nothing_else_is_sent(w, monkeypatch):
    """The common case: an enabled schedule, the edit answered and made. The executor reads the schedule once more after the answer (the
    update path's re-read is not trusted to have worked) and records `applied` from what it found. A read, never a write: the one edit is
    the only bridge call."""
    item = w.expose()["item"]
    reads = _Reads(w, monkeypatch)
    cid = w.ask(item["id"], 480, 450)["change"]["id"]
    assert reads.after_edit == 2, "the update path's re-read and the executor's fresh read"
    row = w.change_row(cid)
    assert row["state"] == "applied" and row["op_id"] == _op_of(w, cid) and row["revision_after"]
    it = w.item_row(item["id"])
    assert (it["value"], it["state"]) == (450, "active")
    assert [c["op"] for c in w.fake.bridge_calls] == ["edit"]
