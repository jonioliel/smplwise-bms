"""Alarm rules, dry run and alerts (T052)."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import new_id, now_iso
from ..errors import ApiError, conflict, not_found
from ..rbac import INSTALLATION, Principal, require
from ..services import rules as svc
from ..services import rules_store as store
from ..services.access import require_camera
from ..services.ha_scope import entity_events_hidden, event_scope, keeps_from, refuse
from ..services.page_sources import Sources
from ..wire import wire
from ..wire.rules import AlarmRule, AlarmRuleList, RuleAlertList, RuleAlertRow, RuleDryRun
from ._common import rid as _rid
from ..services.settings_store import setting_value

router = APIRouter()


class Trigger(BaseModel):
    types: list[str] = Field(default_factory=list, max_length=20)
    sources: list[str] = Field(default_factory=list, max_length=4)
    severity_min: str = Field(default="info", pattern="^(info|alert|critical)$")


class Scope(BaseModel):
    site_ids: list[str] = Field(default_factory=list, max_length=50)
    building_ids: list[str] = Field(default_factory=list, max_length=50)
    floor_ids: list[str] = Field(default_factory=list, max_length=100)
    zone_ids: list[str] = Field(default_factory=list, max_length=100)
    camera_ids: list[str] = Field(default_factory=list, max_length=200)
    entity_ids: list[str] = Field(default_factory=list, max_length=200)


class Window(BaseModel):
    days: list[str] = Field(default_factory=list, max_length=7)
    from_time: str | None = Field(default=None, alias="from", pattern=r"^\d{2}:\d{2}$")
    to_time: str | None = Field(default=None, alias="to", pattern=r"^\d{2}:\d{2}$")
    model_config = {"populate_by_name": True}

    def dump(self) -> dict[str, Any]:
        return {"days": [d for d in self.days if d in svc.DAYS], "from": self.from_time, "to": self.to_time}


class Action(BaseModel):
    kind: str = Field(pattern="^(notify|ha_notify|announce)$")
    message: str = Field(default="", max_length=300)
    scope: str | None = Field(default=None, pattern="^(area|device)$")  # announce: speak in a room or on one speaker (MU2)
    ref: str | None = Field(default=None, max_length=64)  # announce: the area id or the device key
    volume: int | float | None = None  # announce (ANN2): percent, clamped by the service
    critical: bool = False  # announce (ANN2): exempt from the announcement quiet hours
    service: str | None = Field(default=None, max_length=80, pattern=r"^[a-z0-9_]+$")  # ha_notify: the notify.<service> in Home Assistant


class RuleIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=400)
    enabled: bool = True
    owner: str = Field(default="local", pattern="^(local|ha)$")
    ha_automation_id: str | None = Field(default=None, max_length=120)
    trigger: Trigger = Field(default_factory=Trigger)
    scope: Scope = Field(default_factory=Scope)
    window: Window = Field(default_factory=Window)
    cooldown_s: int = Field(default=300, ge=0, le=86400)
    actions: list[Action] = Field(default_factory=lambda: [Action(kind="notify")], max_length=svc.MAX_ACTIONS)

    def columns(self) -> dict[str, Any]:
        types = [t for t in self.trigger.types if t]
        return {
            "name": self.name.strip(), "description": self.description, "enabled": int(self.enabled), "owner": self.owner, "ha_automation_id": self.ha_automation_id,
            "trigger_json": json.dumps({"types": types, "sources": [s for s in self.trigger.sources if s in ("alertstream", "recording", "system", "ha")], "severity_min": self.trigger.severity_min}, ensure_ascii=False),
            "scope_json": json.dumps(self.scope.model_dump(), ensure_ascii=False), "window_json": json.dumps(self.window.dump(), ensure_ascii=False),
            "cooldown_s": self.cooldown_s, "actions_json": json.dumps([a.model_dump() for a in self.actions] or [{"kind": "notify", "message": ""}], ensure_ascii=False),
        }


class Shown(BaseModel):
    """The cameras and the devices of the scope as the editor was given them."""
    model_config = ConfigDict(extra="forbid")
    camera_ids: list[str] = Field(max_length=200)
    entity_ids: list[str] = Field(max_length=200)


class RulePatch(RuleIn):
    revision: int = Field(ge=1)
    shown: Shown | None = None  # RULES-DEVICES-2830: without it a save takes no camera and no device out of the rule


class DryRunIn(BaseModel):
    rule_id: str | None = Field(default=None, max_length=32)
    rule: RuleIn | None = None
    hours: int = Field(default=24, ge=1, le=svc.DRY_RUN_MAX_HOURS)


def _check_announce(conn: sqlite3.Connection, principal: Principal, body: "RuleIn") -> None:
    """MU2: a rule that speaks needs `media.announce` (sensitive) and names a room or a speaker and a text."""
    acts = [a for a in body.actions if a.kind == "announce"]
    if not acts:
        return
    require(conn, principal, "media.announce", INSTALLATION)
    if body.owner != "local" or any(not a.scope or not a.ref or not a.message.strip() for a in acts):
        raise ApiError(422, "validation", "הכרזה בחוק דורשת מקום (אזור או רמקול) והודעה.", details={"fields": ["actions"]})


def _get(conn: sqlite3.Connection, rule_id: str) -> sqlite3.Row:
    r = store.rule(conn, rule_id)
    if not r:
        raise not_found("החוק לא נמצא.")
    return r


_ENTITY_READS = ("rules.manage", "entity.state.read")
_COUNTED = {"camera_ids": "hidden_cameras", "entity_ids": "hidden_entities"}  # a list of the scope -> how many of it the answer left out


def _closed(conn: sqlite3.Connection, principal: Principal) -> dict[str, frozenset[str]]:
    """What of a scope is not shown to a person who manages the rules. CAMERA-DENY-REPORTS-2780: the cameras closed by a deny or by his recorder
    choice; RULES-DEVICES-2830: the devices out of his reach."""
    return {"camera_ids": Sources(conn, principal).closed_cameras("rules.manage"), "entity_ids": keeps_from(conn, principal, *_ENTITY_READS)}


def _for_reader(rule: dict[str, Any], closed: dict[str, frozenset[str]]) -> dict[str, Any]:
    """The rule as the person is shown it: a closed camera or device of its scope is counted (`_COUNTED`), never given."""
    for key, shut in closed.items():
        ids = rule["scope"].get(key) or []
        shown = [i for i in ids if i not in shut]
        if len(shown) < len(ids):
            rule = {**rule, "scope": {**rule["scope"], key: shown}, _COUNTED[key]: len(ids) - len(shown)}
    return rule


def _whole_scope(conn: sqlite3.Connection, principal: Principal, scope: Scope, stored: dict[str, Any], shown: Shown | None = None) -> None:
    """Makes `scope` what a save writes: what the person sent, and the closed cameras and devices the rule already has - he was not shown them,
    so his save neither drops nor changes them. A closed one the rule does not have is refused. One that is open to him now and is missing from
    what he sent was taken out by him only if he was `shown` it; otherwise the editor is older than his reach and is opened again."""
    for key, shut in _closed(conn, principal).items():
        sent, had = getattr(scope, key), stored.get(key) or []
        seen = getattr(shown, key) if shown else []
        if any(i not in shut and i not in sent and i not in seen for i in had):
            raise conflict("stale_revision", "החוק השתנה בינתיים; טען מחדש.")
        if not shut:
            continue
        for i in sent:
            if i in shut and i not in had:
                _refuse(conn, principal, key, i)
        mine = [i for i in sent if i not in shut]
        setattr(scope, key, had if mine == [i for i in had if i not in shut] else [*mine, *(i for i in had if i in shut)])


def _refuse(conn: sqlite3.Connection, principal: Principal, key: str, item: str) -> None:
    if key == "camera_ids":
        Sources(conn, principal).require_camera(item, "rules.manage")
        return
    for permission in _ENTITY_READS:  # the one that keeps it from him answers, audited
        if item in keeps_from(conn, principal, permission):
            refuse(conn, principal, permission, item)


def _with_counts(conn: sqlite3.Connection, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts = store.alert_counts(conn)
    for r in rules:
        n, open_ = counts.get(r["id"], (0, 0))
        r["alerts"] = {"total": n, "open": open_ or 0}
    return rules


@router.get("/rules", **wire(AlarmRuleList))
def list_rules(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "rules.manage", INSTALLATION)
    closed = _closed(conn, principal)
    rows = [_for_reader(svc.row_to_rule(r), closed) for r in store.rules(conn)]
    return {"rules": _with_counts(conn, rows), "types": ["motion", "person", "vehicle", "line", "field", "offline", "tamper", "door", "io", "storage", "system", "coverage_gap", "manual", "other"],
            "sources": ["alertstream", "recording", "system", "ha"], "action_kinds": list(svc.ACTION_KINDS), "days": list(svc.DAYS)}


@router.post("/rules", status_code=201, **wire(AlarmRule))
def create_rule(body: RuleIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "rules.manage", INSTALLATION)
    if any(a.kind == "ha_notify" for a in body.actions):
        require(conn, principal, "rules.ha_notify", INSTALLATION)  # sensitive: a rule that pushes through Home Assistant
    _check_announce(conn, principal, body)
    if body.owner == "ha" and not body.ha_automation_id:
        raise ApiError(422, "validation", "חוק בבעלות תשתית המערכת חייב לציין את מזהה האוטומציה בתשתית המערכת.")
    _whole_scope(conn, principal, body.scope, {})
    cols = body.columns()
    rid = new_id()
    now = now_iso()
    store.insert_rule(conn, cols, rid, principal.user_id, principal.username, now)
    audit(conn, actor=principal, action="rule.create", decision="allowed", resource_type="rule", resource_id=rid, request_id=_rid(request), details={"name": cols["name"], "owner": body.owner, "enabled": body.enabled})
    return _with_counts(conn, [svc.row_to_rule(_get(conn, rid))])[0]


_alert_scope_sql = store.alert_scope_clause  # the caller's reach over rule_alerts as a WHERE fragment (T055 M3); the builder lives in the store


@router.get("/rules/alerts", **wire(RuleAlertList))
def list_alerts(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn), unacked: bool = False, limit: int = Query(100, ge=1, le=500)) -> dict[str, Any]:
    """Alerts raised by local rules, filtered to the caller's cameras (events.read). `unacked` counts the open alerts
    in the caller's scope (CR-013: the shell's red dot and the user menu's count) - never installation-wide. Read-only:
    the shell polls it."""
    # T055 M3: a camera alert follows the camera scope, a camera-less one the installation-wide grant
    sc = event_scope(conn, principal, "events.read")
    if not sc.any():
        require(conn, principal, "events.read", INSTALLATION)
    where, params = _alert_scope_sql(sc)
    rows = [svc.alert_row(r) for r in store.alerts(conn, where, params, unacked, limit)]
    rows = [a for a in rows if sc.allows_row(a["camera_id"], None if sc.recorders is None else store.alert_recorder(conn, a))]  # the SQL already filtered; the Python rule stays the authority
    open_ = store.open_alert_count(conn, where, params)
    return {"alerts": rows, "unacked": open_}


@router.post("/rules/alerts/{alert_id}/ack", **wire(RuleAlertRow))
def ack_alert(alert_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "events.ack", INSTALLATION)
    a = store.alert(conn, alert_id)
    if not a or entity_events_hidden(conn, principal, a["entity_id"]):  # SCOPE-LISTS-2820: as in the list
        raise not_found("ההתראה לא נמצאה.")
    if a["camera_id"]:
        require_camera(conn, principal, a["camera_id"], "events.ack")  # T055: a camera deny holds past the installation grant
    elif (rec := store.alert_recorder(conn, a)) is not None:
        Sources(conn, principal).require_recorder(rec, "events.ack")  # PAGE-ACCESS-2770-SWEEP: the alert of a closed recorder
    if not a["acked_at"]:
        store.ack_alert(conn, alert_id, now_iso(), principal.user_id, principal.username)
        audit(conn, actor=principal, action="rule.alert.ack", decision="allowed", resource_type="rule_alert", resource_id=alert_id, request_id=_rid(request), details={"rule_id": a["rule_id"], "event_id": a["event_id"]})
        from ..services import notify

        notify.ack_from_alert(conn, a["notification_id"], principal)  # CR-018: the alert's notification is acknowledged with it (and stops escalating)
    r = store.alert_with_rule_name(conn, alert_id)
    return svc.alert_row(r)


@router.post("/rules/dry-run", **wire(RuleDryRun))
def dry_run(body: DryRunIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Replay stored events through a rule (stored or inline) and explain every decision; nothing is written or sent."""
    require(conn, principal, "rules.manage", INSTALLATION)
    if body.rule is not None:
        stored = store.rule(conn, body.rule_id) if body.rule_id else None
        if stored is not None:  # the rule as its save would write it: with the closed cameras and devices the editor was not given
            kept = svc.row_to_rule(stored)["scope"]
            for key, shut in _closed(conn, principal).items():
                sent = getattr(body.rule.scope, key)
                sent += [i for i in kept.get(key) or [] if i in shut and i not in sent]
        cols = body.rule.columns()
        rule = {"id": body.rule_id or "dry-run", "name": cols["name"], "trigger": json.loads(cols["trigger_json"]), "scope": json.loads(cols["scope_json"]), "window": json.loads(cols["window_json"]), "cooldown_s": cols["cooldown_s"], "actions": json.loads(cols["actions_json"])}
    elif body.rule_id:
        rule = svc.row_to_rule(_get(conn, body.rule_id))
    else:
        raise ApiError(422, "validation", "יש לשלוח חוק או מזהה חוק.")
    return {"rule_name": rule["name"], **svc.dry_run(conn, rule, body.hours, setting_value(conn, "time.zone"), reads=event_scope(conn, principal, "events.read"))}


@router.get("/rules/{rule_id}", **wire(AlarmRule))
def get_rule(rule_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "rules.manage", INSTALLATION)
    return _with_counts(conn, [_for_reader(svc.row_to_rule(_get(conn, rule_id)), _closed(conn, principal))])[0]


@router.patch("/rules/{rule_id}", **wire(AlarmRule))
def update_rule(rule_id: str, body: RulePatch, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "rules.manage", INSTALLATION)
    if any(a.kind == "ha_notify" for a in body.actions):
        require(conn, principal, "rules.ha_notify", INSTALLATION)  # sensitive: a rule that pushes through Home Assistant
    _check_announce(conn, principal, body)
    r = _get(conn, rule_id)
    if body.revision != r["revision"]:
        raise conflict("stale_revision", "החוק השתנה בינתיים; טען מחדש.", current_revision=r["revision"], sent_revision=body.revision)
    if body.owner == "ha" and not body.ha_automation_id:
        raise ApiError(422, "validation", "חוק בבעלות תשתית המערכת חייב לציין את מזהה האוטומציה בתשתית המערכת.")
    before = svc.row_to_rule(r)
    _whole_scope(conn, principal, body.scope, before["scope"], body.shown)
    cols = body.columns()
    store.update_rule(conn, rule_id, cols, principal.user_id, principal.username, now_iso())
    after = svc.row_to_rule(_get(conn, rule_id))
    changed = sorted(k for k in ("name", "description", "enabled", "owner", "trigger", "scope", "window", "cooldown_s", "actions") if before[k] != after[k])
    audit(conn, actor=principal, action="rule.update", decision="allowed", resource_type="rule", resource_id=rule_id, request_id=_rid(request), details={"changed": changed, "enabled": after["enabled"], "revision": after["revision"]})
    return _with_counts(conn, [_for_reader(after, _closed(conn, principal))])[0]


@router.delete("/rules/{rule_id}", status_code=204)
def delete_rule(rule_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    require(conn, principal, "rules.manage", INSTALLATION)
    r = _get(conn, rule_id)
    store.delete_rule(conn, rule_id)
    audit(conn, actor=principal, action="rule.delete", decision="allowed", resource_type="rule", resource_id=rule_id, request_id=_rid(request), details={"name": r["name"]})
