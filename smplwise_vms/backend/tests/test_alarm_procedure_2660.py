"""ALARM-PROCEDURE-2660 (idea 4, stage 1): the operator's alarm procedure - templates per incident type, the checklist inside the live
incident, assignment, the classified closing, the per-floor permissions and the audit. Fakes only: no NVR, no Home Assistant, no door."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user, bind
from fastapi.routing import APIRoute
from test_liveevent_100 import World, _st

from smplwise.db import bump_permission_revision, now_iso
from smplwise.routers import incident_procedures as proc_router
from smplwise.services import incident_procedures as procs
from smplwise.services import incidents as svc

API = "/api/v1"
ON = {"incident.procedures.enabled": True}


class ProcWorld(World):
    """The live event world plus: fay (operator at floor 3 only), rex (events.read only at floor 2 - reads, never acts)."""

    def __init__(self, settings) -> None:
        super().__init__(settings)
        with self.app.state.db.connection() as conn:
            conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('events_read', 'צפייה באירועים', ?, ?, ?)",
                         (json.dumps(["events.read", "map.read"]), now_iso(), now_iso()))
            bump_permission_revision(conn)
        bind(self.c, settings, "fay", "operator", "floor", self.f3)
        bind(self.c, settings, "rex", "events_read", "floor", self.f2)

    def on(self, **extra) -> None:
        self.enable(**ON, **extra)

    def open(self, incident_type: str | None = None, user: str | None = None, floor: str | None = None) -> dict:
        body = {"floor_id": floor or self.f2, "x": 0.3, "y": 0.25, "title": "פריצה · חניון", **({"incident_type": incident_type} if incident_type else {})}
        r = self.c.post(f"{API}/incidents", json=body, headers=self.h(user) if user else None)
        assert r.status_code in (200, 201), r.text
        return r.json()["incident"]

    def detail(self, iid: str, user: str | None = None) -> dict:
        r = self.c.get(f"{API}/incidents/{iid}", headers=self.h(user) if user else None)
        assert r.status_code == 200, r.text
        return r.json()

    def tick(self, iid: str, step: str, done: bool = True, user: str | None = None):
        return self.c.post(f"{API}/incidents/{iid}/procedure/steps/{step}", json={"done": done}, headers=self.h(user) if user else None)

    def close(self, iid: str, user: str | None = None, **body):
        return self.c.post(f"{API}/incidents/{iid}/close", json=body, headers=self.h(user) if user else None)

    def audit(self, action: str) -> list[dict]:
        return [{**r, "details": json.loads(r["details_json"] or "{}")} for r in self.rows("SELECT * FROM audit_log WHERE action = ? ORDER BY id", (action,))]


@pytest.fixture()
def w(settings) -> ProcWorld:
    return ProcWorld(settings)


def _custom(name: str = "נוהל חניון", **extra) -> dict:
    return {"name": name, "note": "רק בלילה", "steps": [{"text": "לבדוק את המצלמה", "required": True},
                                                       {"kind": "call", "text": "להתקשר לשומר", "required": False,
                                                        "contact": {"name": "שומר הלילה", "phone": "050-1234567"}}], **extra}


# ---------------------------------------------------------------- off by default: the incident page and the closing as before

def test_off_by_default_nothing_changes(w):
    w.enable()  # the module on, the procedures not
    s = w.c.get(f"{API}/incidents/settings").json()["settings"]
    assert s["incident.procedures.enabled"] is False
    inc = w.open()
    assert inc["incident_type"] == "general" and inc["procedure"] is None and inc["procedures_on"] is False and inc["assignee"] is None
    assert w.rows("SELECT * FROM incident_checklist") == []
    for method, path, body in (("get", "/assignees", None), ("post", "/assign", {"user_id": None}), ("post", "/procedure", {"procedure_id": "builtin:fire"}),
                               ("post", "/procedure/steps/look", {"done": True})):
        r = getattr(w.c, method)(f"{API}/incidents/{inc['id']}{path}", **({"json": body} if body is not None else {}))
        assert r.status_code == 404 and r.json()["code"] == "feature_disabled", (path, r.text)
    r = w.close(inc["id"])  # no class, no reason: closes as before
    assert r.status_code == 200 and r.json()["status"] == "closed" and r.json()["classification"] is None
    inc2 = w.open()
    r = w.close(inc2["id"], classification="test", note="בדיקה")  # a class may still be given while off
    assert r.status_code == 200 and r.json()["classification"] == "test"


def test_templates_readable_while_the_module_is_off(w):
    r = w.c.get(f"{API}/incident-procedures")
    assert r.status_code == 200, r.text
    body = r.json()
    assert [p["id"] for p in body["procedures"]] == [f"builtin:{k}" for k in procs.TYPES]
    assert body["can_edit"] is True and body["enabled"] is False and body["limits"]["max_steps"] == procs.MAX_STEPS
    fire = next(p for p in body["procedures"] if p["id"] == "builtin:fire")
    assert fire["name"] == "אש" and fire["customized"] is False and fire["revision"] == 0
    call = next(s for s in fire["steps"] if s["kind"] == "call")
    assert call["contact"] == {"name": "כבאות והצלה", "phone": "102", "ref": None} and call["required"] is True
    for k, steps in procs.BUILTIN.items():
        assert 1 <= len(steps) <= procs.MAX_STEPS and len({s["id"] for s in steps}) == len(steps), k


def test_english_reader_sees_the_builtins_in_english(w):
    with w.app.state.db.connection() as conn:
        conn.execute("INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES ('dev-dana', 'ui.lang', '\"en\"', ?)", (now_iso(),))
    w.on()
    body = w.c.get(f"{API}/incident-procedures", headers=w.h("dana")).json()
    assert body["can_edit"] is False and body["types"][0] == {"key": "intrusion", "label": "Intrusion"}
    inc = w.open("fire")
    d = w.detail(inc["id"], "dana")
    assert d["type_label"] == "Fire" and d["procedure"]["name"] == "Fire" and d["procedure"]["steps"][1]["text"] == "Call the fire service"
    assert w.detail(inc["id"])["procedure"]["steps"][1]["text"] == "להתקשר לכבאות"  # the same stored incident, in each reader's language


# ---------------------------------------------------------------- templates: CRUD, validation, revision, audit, permission

def test_template_crud_validation_and_audit(w):
    r = w.c.post(f"{API}/incident-procedures", json=_custom())
    assert r.status_code == 201, r.text
    p = r.json()["procedure"]
    assert p["incident_type"] is None and p["builtin"] is False and p["revision"] == 1 and [s["id"] for s in p["steps"]] == ["s1", "s2"]
    assert p["steps"][1]["contact"] == {"name": "שומר הלילה", "phone": "050-1234567", "ref": None}
    bad = (
        ({**_custom(), "name": "  "}, 422, "name"), ({**_custom(), "steps": []}, 422, "steps"),
        ({**_custom(), "steps": [{"text": "x"}] * 9}, 422, None), ({**_custom(), "steps": [{"id": "a", "text": "x"}, {"id": "a", "text": "y"}]}, 422, "steps.1.id"),
        ({**_custom(), "steps": [{"kind": "call", "text": "x"}]}, 422, "steps.0.contact"),
        ({**_custom(), "steps": [{"kind": "call", "text": "x", "contact": {"name": " ", "phone": ""}}]}, 422, "steps.0.contact"),
        ({**_custom(), "steps": [{"kind": "call", "text": "x", "contact": {"phone": "abc"}}]}, 422, None),
        ({**_custom(), "steps": [{"text": "   "}]}, 422, "steps.0.text"), ({**_custom(), "steps": [{"id": "Bad Id", "text": "x"}]}, 422, None),
        ({**_custom(), "extra": 1}, 422, None), ({**_custom(), "name": "x" * 61}, 422, None),
    )
    for body, status, field in bad:
        r = w.c.post(f"{API}/incident-procedures", json=body)
        assert r.status_code == status, (body, r.text)
        if field:
            assert field in r.json()["details"]["fields"], (field, r.text)
    assert len(w.rows("SELECT * FROM incident_procedures")) == 1, "a refused write stores nothing"
    # edit: the revision must match
    r = w.c.put(f"{API}/incident-procedures/{p['id']}", json={**_custom("נוהל חניון 2"), "revision": 0})
    assert r.status_code == 409 and r.json()["code"] == "revision_conflict" and r.json()["details"]["revision"] == 1
    r = w.c.put(f"{API}/incident-procedures/{p['id']}", json={**_custom("נוהל חניון 2", active=False), "revision": 1})
    assert r.status_code == 200 and r.json()["procedure"]["revision"] == 2 and r.json()["procedure"]["active"] is False
    # a built-in: the first edit stores the override (revision 0 -> 1), reset puts the default back
    r = w.c.put(f"{API}/incident-procedures/builtin:door_held", json={"name": "דלת פתוחה", "steps": [{"text": "לסגור"}], "revision": 0})
    assert r.status_code == 200, r.text
    held = r.json()["procedure"]
    assert held["id"] == "builtin:door_held" and held["customized"] is True and held["revision"] == 1 and held["incident_type"] == "door_held"
    r = w.c.delete(f"{API}/incident-procedures/builtin:door_held", params={"revision": 1})
    assert r.status_code == 200 and r.json()["reset"] is True and r.json()["procedure"]["customized"] is False
    r = w.c.delete(f"{API}/incident-procedures/builtin:door_held", params={"revision": 0})
    assert r.status_code == 409 and r.json()["code"] == "procedure_default"
    r = w.c.delete(f"{API}/incident-procedures/{p['id']}", params={"revision": 2})
    assert r.status_code == 200 and r.json() == {"procedure": None, "deleted": True, "reset": False}
    for method, path in (("put", "/incident-procedures/nope"), ("delete", "/incident-procedures/nope?revision=0"), ("put", "/incident-procedures/builtin:nope")):
        r = getattr(w.c, method)(API + path, **({"json": {**_custom(), "revision": 0}} if method == "put" else {}))
        assert r.status_code == 404 and r.json()["code"] == "procedure_not_found", (path, r.text)
    actions = [a for a in w.audit_actions() if a.startswith("incident.procedure")]
    assert actions == ["incident.procedure.create", "incident.procedure.update", "incident.procedure.update", "incident.procedure.reset",
                       "incident.procedure.delete"]
    assert "050-1234567" not in json.dumps([r["details_json"] for r in w.rows("SELECT details_json FROM audit_log")]), "no phone number in the audit"


def test_template_permissions(w):
    r = w.c.get(f"{API}/incident-procedures", headers=w.h("dana"))  # an operator reads (the "change procedure" list), never edits
    assert r.status_code == 200 and r.json()["can_edit"] is False
    for user in ("dana", "fay"):
        assert w.c.post(f"{API}/incident-procedures", json=_custom(), headers=w.h(user)).status_code == 403
        assert w.c.put(f"{API}/incident-procedures/builtin:fire", json={**_custom(), "revision": 0}, headers=w.h(user)).status_code == 403
        assert w.c.delete(f"{API}/incident-procedures/builtin:fire", params={"revision": 0}, headers=w.h(user)).status_code == 403
    assert w.c.get(f"{API}/incident-procedures", headers=w.h("rex")).status_code == 403  # reads events, handles none
    assert w.rows("SELECT * FROM incident_procedures") == []
    assert any(r["decision"] == "denied" for r in w.rows("SELECT decision FROM audit_log WHERE action LIKE 'rbac%' OR decision = 'denied'"))


# ---------------------------------------------------------------- the checklist: attached at open, a snapshot, merged triggers

def test_open_attaches_a_snapshot_by_type(w):
    w.on()
    inc = w.open("intrusion")
    proc = inc["procedure"]
    assert inc["incident_type"] == "intrusion" and proc["id"] == "builtin:intrusion" and proc["name"] == "פריצה"
    assert [s["id"] for s in proc["steps"]] == ["look", "send", "police", "manager", "note"]
    assert (proc["done"], proc["total"], proc["required_open"]) == (0, 5, 3)
    assert next(s for s in proc["steps"] if s["id"] == "police")["contact"] == {"name": "משטרה", "phone": "100"}
    # a template edit later never changes the open incident
    w.c.put(f"{API}/incident-procedures/builtin:intrusion", json={"name": "פריצה חדש", "steps": [{"text": "רק צעד אחד"}], "revision": 0})
    assert [s["id"] for s in w.detail(inc["id"])["procedure"]["steps"]] == ["look", "send", "police", "manager", "note"]
    w.close(inc["id"], classification="test", note="בדיקה", override_reason="בדיקת מערכת")
    inc2 = w.open("intrusion")
    assert inc2["procedure"]["name"] == "פריצה חדש" and len(inc2["procedure"]["steps"]) == 1  # the next incident takes the edited one
    # a switched-off procedure attaches nothing
    w.c.put(f"{API}/incident-procedures/builtin:fire", json={"name": "אש", "steps": [{"text": "x"}], "active": False, "revision": 0})
    w.close(inc2["id"], classification="test", note="בדיקה", override_reason="בדיקה")
    inc3 = w.open("fire")
    assert inc3["incident_type"] == "fire" and inc3["procedure"] is None


def test_type_from_the_trigger(w):
    w.on(**{"incident.merge_window_s": 0})
    eid = w.event("A")
    r = w.c.post(f"{API}/incidents", json={"event_id": eid})
    assert r.status_code in (200, 201), r.text
    assert r.json()["incident"]["incident_type"] == "intrusion" and r.json()["incident"]["procedure"]["id"] == "builtin:intrusion"
    assert procs.type_for("event", "door") == "door_forced" and procs.type_for("event", "offline") == "device_offline"
    assert procs.type_for("event", "face") == "general" and procs.type_for("manual") == "general" and procs.type_for("alarm") == "intrusion"
    w.c.put(f"{API}/incidents/settings", json={"settings": {"incident.auto_open.alarm": True}})
    with w.app.state.db.connection() as conn:
        row = svc.on_ha_state(conn, _st("alarm_control_panel.home", "armed_away"), _st("alarm_control_panel.home", "triggered"))
    assert row is not None
    d = w.detail(row["id"])
    assert d["incident_type"] == "intrusion" and d["procedure"]["id"] == "builtin:intrusion" and d["procedure"]["steps"][0]["done"] is False
    assert w.c.post(f"{API}/incidents", json={"floor_id": w.f2, "incident_type": "flood"}).status_code == 422


def test_a_merged_trigger_keeps_the_ticks_and_the_type(w):
    w.on()  # merge window 300 s (default)
    inc = w.open("intrusion")
    assert w.tick(inc["id"], "look").status_code == 200
    again = w.open("fire")  # the same floor within the window: merged into the open incident
    assert again["id"] == inc["id"]
    d = w.detail(inc["id"])
    assert d["incident_type"] == "intrusion" and d["procedure"]["id"] == "builtin:intrusion"
    assert next(s for s in d["procedure"]["steps"] if s["id"] == "look")["done"] is True
    assert len(w.rows("SELECT * FROM incident_checklist WHERE incident_id = ?", (inc["id"],))) == 5


# ---------------------------------------------------------------- ticking: who and when, idempotent, chain, permissions

def test_tick_records_who_and_when(w):
    w.on()
    inc = w.open("intrusion")
    r = w.tick(inc["id"], "look", user="dana")
    assert r.status_code == 200, r.text
    h = r.json()
    step = h["procedure"]["steps"][0]
    assert h["changed"] is True and step["done"] is True and step["done_by"] and step["done_at"]
    assert dt.datetime.fromisoformat(step["done_at"].replace("Z", "+00:00")).utcoffset() == dt.timedelta(0), "stored in UTC"
    assert (h["procedure"]["done"], h["procedure"]["required_open"]) == (1, 2)
    assert w.tick(inc["id"], "look", user="eve").json()["changed"] is False  # already ticked: nothing written
    assert w.tick(inc["id"], "look", done=False, user="eve").json()["procedure"]["steps"][0]["done"] is False
    r = w.tick(inc["id"], "nope")
    assert r.status_code == 404 and r.json()["code"] == "step_not_found"
    kinds = [s["kind"] for s in w.detail(inc["id"])["steps"]]
    assert kinds.count("step_done") == 1 and kinds.count("step_undone") == 1
    done_row = next(s for s in w.detail(inc["id"])["steps"] if s["kind"] == "step_done")
    assert done_row["text"] == "לבדוק במצלמות את האזור ולהבין מה קרה" and done_row["actor_kind"] == "user"
    assert [a["details"]["step"] for a in w.audit("incident.step")] == ["look", "look"]
    # a reader without events.ack, and an operator of another floor, are refused (audited 403); nothing changes
    for user in ("rex", "fay"):
        r = w.tick(inc["id"], "send", user=user)
        assert r.status_code == 403, (user, r.text)
    assert w.detail(inc["id"])["procedure"]["done"] == 0
    w.close(inc["id"], classification="real", note="נמצא", override_reason="השומר דיווח בטלפון")
    r = w.tick(inc["id"], "send")
    assert r.status_code == 409 and r.json()["code"] == "incident_closed"


# ---------------------------------------------------------------- closing: class, reason, override

def test_close_rules(w):
    w.on()
    inc = w.open("door_held")
    r = w.close(inc["id"], note="סגור")
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["classification"]
    r = w.close(inc["id"], classification="false_alarm")
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["note"]
    r = w.close(inc["id"], classification="false_alarm", note="  ")
    assert r.status_code == 422
    r = w.close(inc["id"], classification="maybe", note="x")
    assert r.status_code == 422
    r = w.close(inc["id"], classification="false_alarm", note="רוח הזיזה את הדלת")
    assert r.status_code == 409 and r.json()["code"] == "procedure_incomplete"
    assert r.json()["details"]["open_steps"] == ["look", "close", "note"]
    assert w.detail(inc["id"])["status"] == "open"
    r = w.close(inc["id"], classification="false_alarm", note="רוח הזיזה את הדלת", override_reason="נבדק בטלפון עם השומר")
    assert r.status_code == 200, r.text
    d = r.json()
    assert (d["status"], d["classification"], d["override_reason"]) == ("closed", "false_alarm", "נבדק בטלפון עם השומר")
    assert next(s for s in d["steps"] if s["kind"] == "closed")["classification"] == "false_alarm"
    a = w.audit("incident.close")[-1]["details"]
    assert a["classification"] == "false_alarm" and a["open_required"] == ["look", "close", "note"] and a["override_reason"] == "נבדק בטלפון עם השומר"
    # every required step ticked: no override needed (and an override given anyway is not stored)
    inc2 = w.open("door_held")
    for sid in ("look", "close", "note"):
        assert w.tick(inc2["id"], sid).status_code == 200
    r = w.close(inc2["id"], classification="real", note="השומר סגר", override_reason="מיותר")
    assert r.status_code == 200 and r.json()["override_reason"] is None and r.json()["classification"] == "real"
    assert w.audit("incident.close")[-1]["details"]["open_required"] == []
    # the list shows the class
    listed = w.c.get(f"{API}/incidents", params={"status": "closed"}).json()["incidents"]
    assert {i["classification"] for i in listed} >= {"false_alarm", "real"}


# ---------------------------------------------------------------- assignment

def test_assignment(w):
    w.on()
    inc = w.open("panic")
    r = w.c.get(f"{API}/incidents/{inc['id']}/assignees", headers=w.h("dana"))
    assert r.status_code == 200, r.text
    names = {a["user_id"]: a for a in r.json()["assignees"]}
    assert {"dev-dana", "dev-eve", "dev-zed"} <= set(names) and "dev-fay" not in names and "dev-rex" not in names
    assert r.json()["assignees"][0]["user_id"] == "dev-dana" and r.json()["assignees"][0]["is_me"] is True and r.json()["can_assign"] is True
    assert w.c.get(f"{API}/incidents/{inc['id']}/assignees", headers=w.h("rex")).json()["can_assign"] is False
    r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-dana"}, headers=w.h("dana"))
    assert r.status_code == 200 and r.json()["assignee"]["user_id"] == "dev-dana" and r.json()["assignee"]["is_me"] is True
    assert w.detail(inc["id"], "eve")["assignee"]["is_me"] is False
    r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-dana"}, headers=w.h("dana"))
    assert r.json()["changed"] is False
    r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-eve"}, headers=w.h("dana"))  # reassign
    assert r.status_code == 200 and r.json()["assignee"]["user_id"] == "dev-eve"
    for uid in ("dev-fay", "dev-rex", "dev-nobody"):  # another floor / no events.ack / unknown: refused, never silently assigned
        r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": uid})
        assert r.status_code == 422 and r.json()["details"]["problems"][0]["code"] == "assignee_not_allowed", (uid, r.text)
    assert w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-dana"}, headers=w.h("rex")).status_code == 403
    assert w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-fay"}, headers=w.h("fay")).status_code == 403
    r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": None}, headers=w.h("eve"))
    assert r.status_code == 200 and r.json()["assignee"] is None
    kinds = [s["kind"] for s in w.detail(inc["id"])["steps"]]
    assert kinds.count("assigned") == 2 and kinds.count("unassigned") == 1
    assert [a["details"]["to"] for a in w.audit("incident.assign")] == ["dev-dana", "dev-eve", None]
    assert w.c.post(f"{API}/incidents/{inc['id']}/assign", json={}).status_code == 422  # the field is required (null = nobody)
    w.close(inc["id"], classification="test", note="תרגיל", override_reason="תרגיל")
    r = w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-dana"})
    assert r.status_code == 409 and r.json()["code"] == "incident_closed"
    assert w.c.get(f"{API}/incidents/{inc['id']}/assignees").json()["can_assign"] is False


# ---------------------------------------------------------------- changing the procedure of an open incident

def test_change_procedure(w):
    w.on()
    inc = w.open()
    assert inc["incident_type"] == "general" and inc["procedure"]["id"] == "builtin:general"
    w.tick(inc["id"], "look")
    r = w.c.post(f"{API}/incidents/{inc['id']}/procedure", json={"procedure_id": "builtin:fire"})
    assert r.status_code == 200, r.text
    h = r.json()
    assert h["changed"] is True and h["incident_type"] == "fire" and h["procedure"]["id"] == "builtin:fire" and h["procedure"]["done"] == 0
    assert w.c.post(f"{API}/incidents/{inc['id']}/procedure", json={"procedure_id": "builtin:fire"}).json()["changed"] is False
    chain = w.detail(inc["id"])["steps"]
    assert [s["kind"] for s in chain if s["kind"] in ("step_done", "procedure_set")] == ["step_done", "procedure_set"]
    assert next(s for s in chain if s["kind"] == "procedure_set")["text"] == "אש"
    custom = w.c.post(f"{API}/incident-procedures", json=_custom()).json()["procedure"]
    r = w.c.post(f"{API}/incidents/{inc['id']}/procedure", json={"procedure_id": custom["id"]}, headers=w.h("dana"))
    assert r.status_code == 200 and r.json()["procedure"]["name"] == "נוהל חניון" and r.json()["incident_type"] == "fire"
    assert r.json()["procedure"]["steps"][1]["contact"] == {"name": "שומר הלילה", "phone": "050-1234567"}
    w.c.put(f"{API}/incident-procedures/{custom['id']}", json={**_custom(active=False), "revision": 1})
    for pid in (custom["id"], "builtin:nope", "nope"):
        r = w.c.post(f"{API}/incidents/{inc['id']}/procedure", json={"procedure_id": pid})
        assert r.status_code == 422 and r.json()["details"]["fields"] == ["procedure_id"], (pid, r.text)
    assert w.c.post(f"{API}/incidents/{inc['id']}/procedure", json={"procedure_id": "builtin:fire"}, headers=w.h("rex")).status_code == 403
    assert len(w.audit("incident.procedure.set")) == 2


# ---------------------------------------------------------------- the retention prune takes the checklist and the log with it

def test_prune_cascades(w):
    w.on()
    inc = w.open("intrusion")
    w.tick(inc["id"], "look")
    w.c.post(f"{API}/incidents/{inc['id']}/assign", json={"user_id": "dev-joni"})
    w.close(inc["id"], classification="real", note="x", override_reason="y")
    with w.app.state.db.connection() as conn:
        assert svc.prune(conn, days=30, now=svc.now_utc() + dt.timedelta(days=31)) == 1
    assert w.rows("SELECT * FROM incident_checklist") == [] and w.rows("SELECT * FROM incident_log") == []


# ---------------------------------------------------------------- the new router operates nothing physical

def test_the_procedure_router_operates_nothing_physical():
    routes = [r for r in proc_router.router.routes if isinstance(r, APIRoute)]
    paths = {(m, r.path) for r in routes for m in r.methods}
    assert paths == {
        ("GET", "/incident-procedures"), ("POST", "/incident-procedures"), ("PUT", "/incident-procedures/{procedure_id}"),
        ("DELETE", "/incident-procedures/{procedure_id}"), ("GET", "/incidents/{incident_id}/assignees"), ("POST", "/incidents/{incident_id}/assign"),
        ("POST", "/incidents/{incident_id}/procedure"), ("POST", "/incidents/{incident_id}/procedure/steps/{step_id}"),
    }
    src = open(procs.__file__, encoding="utf-8").read() + open(proc_router.__file__, encoding="utf-8").read()
    for word in ("ha_actions", "call_bridge", "sign_message", "trusted_door", "ha_client", "ha_bridge", "emergency_contacts"):
        assert word not in src, word
