"""SCHEDULE-AREA-TARGET-2850: what a person sees of a schedule on a place - the choice of places, the list before saving, and a saved schedule's list.

A schedule on a place is judged by what it acts for: `expand` puts the devices the place opens to in the slots, as ordinary actions, so who sees the
schedule and who may change it is the same rule as for a schedule that names its devices (services/schedule_view.py). What a person may not reach
is never named or counted to them."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from ..errors import ApiError
from ..rbac import Principal
from . import device_bulk, ha_bridge, schedule_target_send
from . import schedule_model as model
from . import schedule_target_climate as air
from . import schedule_targets as targets
from . import schedule_view as view
from . import schedules as store
from .schedule_target_climate import OFF, Act

RUNS_SHOWN = 20


def opener_of(ctx: view.Ctx) -> targets.Opener:
    """One per request: a list with many such schedules reads the devices once."""
    if ctx._opener is None:
        ctx._opener = targets.Opener(ctx.conn)
    return ctx._opener


def _service(kind: str, act: Act, domain: str) -> str:
    k = targets.KINDS[kind]
    spec = ha_bridge.ACTIONS["climate.set_hvac_mode" if act.do == "on" and k.on == targets.CLIMATE_ON else dict(device_bulk.KINDS[k.off if act.do == "off" else str(k.on)])[domain]]
    return f"{spec['domain']}.{spec['service']}"


def expand(ctx: view.Ctx, core: dict[str, Any]) -> dict[str, Any]:
    """The schedule with the devices its place opens to now as the actions of its slots, and `target` / `opened` beside them. A schedule that names
    its devices, and one whose target this installation does not know, is returned as it is."""
    t = None if core.get("target") else targets.held_by(ctx.conn, core)
    if t is None:
        return core
    opened = {a: opener_of(ctx).slot(t, t.acts.index(a)) for a in set(t.acts)}
    return {**core, "slots": [{**s, "actions": actions_of(opened[a], a)} for s, a in zip(core["slots"], t.acts)], "target": t, "opened": opened, "stored": core}


def actions_of(o: targets.Opened, act: Act) -> list[dict[str, Any]]:
    """What a slot does now, as if it named the devices."""
    unfit = o.unfit
    out = [{"service": _service(o.rows[e]["kind"], act, o.rows[e]["domain"]), "entity_id": e, "data": {}, "unknown_keys": []} for e in o.members if e not in unfit]
    for a in out:
        if a["service"] == "climate.set_hvac_mode" and act.climate:
            a["data"] = {"hvac_mode": act.climate.hvac_mode}
    return out


def stored(core: dict[str, Any]) -> dict[str, Any]:
    """The schedule as the component holds it."""
    return core.get("stored") or core


def _kinds(kinds: list[str]) -> list[dict[str, Any]]:
    return [{"value": k, "label": targets.KINDS[k].label, "off_only": targets.KINDS[k].on is None} for k in kinds]


def _reads(ctx: view.Ctx, entity_id: str) -> bool:
    return (ctx.access.allowed(view.VIEW, entity_id) or ctx.access.allowed(view.MANAGE, entity_id)) and ctx.access.can_read_state(entity_id)


def _wide(ctx: view.Ctx) -> bool:
    """Of a device or a room whose place is not known (any more)."""
    return ctx.access.wide(view.VIEW) or ctx.access.wide(view.MANAGE)


def shown(ctx: view.Ctx, entity_ids: Any) -> list[str]:
    """Those of the devices this person may see: every name and every number they get is of these."""
    known = opener_of(ctx).kind
    return [e for e in entity_ids if (_reads(ctx, e) if e in known else _wide(ctx))]


def hidden_exclusions(ctx: view.Ctx, t: targets.Target) -> list[str]:
    """The ones this person is not shown: a save of theirs keeps them."""
    seen = set(seen_exclusions(ctx, t))
    return [r for r in t.excluded if r not in seen]


def seen_exclusions(ctx: view.Ctx, t: targets.Target) -> list[str]:
    """The devices taken out by hand that this person may see. One that is gone from the home platform is shown to installation-wide viewers only."""
    where = {targets.registry_key(e): e["entity_id"] for e in opener_of(ctx).entities}
    return [r for r in t.excluded if (_reads(ctx, where[r]) if r in where else _wide(ctx))]


def summary(ctx: view.Ctx, core: dict[str, Any]) -> dict[str, Any] | None:
    """`target` of a schedule in the list: the place, not its devices."""
    t: targets.Target | None = core.get("target")
    if t is None:
        return None
    op = opener_of(ctx)
    states = {(p["kind"], p["id"]): p for o in core["opened"].values() for p in o.places}
    places = []
    for p in t.places:
        now = states.get((p["kind"], p["id"]), {**p, "state": "unread"})
        rooms = op.there.rooms(p["kind"], p["id"]) or []
        floor_id = op.there.floor_of(p["kind"], p["id"])
        floor = op.there.floors.get(floor_id or "")
        places.append({"kind": p["kind"], "id": p["id"], "name": now["name"], "state": now["state"], "floor_id": floor_id, "floor_name": floor["name"] if floor else None,
                       "area_ids": [r for r in rooms if _wide(ctx) or any(_reads(ctx, e["entity_id"]) for e in op.by_room.get(r, ()))]})
    return {"places": places, "kinds": _kinds(t.kinds), "slots": t.slots, "climate": air.as_dicts(t.acts), "excluded": seen_exclusions(ctx, t), "member_count": len(shown(ctx, {e for o in core["opened"].values() for e in o.members}))}


def _is_on(e: dict[str, Any]) -> bool | None:
    if e.get("state") in device_bulk.UNAVAILABLE_STATES or not e.get("available"):
        return None
    return e["state"] not in ("off", "standby")


def _slot(act: Act, o: targets.Opened, seen: set[str]) -> dict[str, Any]:
    short = {e: x for e, x in o.short.items() if e in seen}
    return {"action": act.do, "climate": act.climate._asdict() if act.climate else None, "count": len(seen.intersection(o.members) - o.unfit), "send": len(seen.intersection(o.send)), "no_answer": len(seen.intersection(o.silent)),
            "no_mode": sum(x.get("mode") is False for x in short.values()), "other_temperature": sum(x.get("temperature") is not None for x in short.values()),
            "no_temperature": sum("temperature" in x and x["temperature"] is None for x in short.values()), "no_fan": sum("fan" in x for x in short.values())}


def _air(op: targets.Opener, o: targets.Opened | None, seen: Any) -> dict[str, Any] | None:
    """What can be asked of the air conditioners that are in. `o`: the place as a slot that turns off opens it, so that all of them are there."""
    return air.options(e for eid, e in o.rows.items() if e["kind"] == "climate" and e["domain"] == "climate" and eid in set(seen)) if o is not None else None


def _listing(ctx: view.Ctx, opened: dict[Act, targets.Opened], acts: list[Act], joined: dict[str, str], whole: targets.Opened | None) -> dict[str, Any]:
    """What both lists share. `opened`: per act. `whole`: as a slot that turns off opens it, when there are air conditioners."""
    op = opener_of(ctx)
    rows: dict[str, dict[str, Any]] = {}
    left: dict[str, dict[str, Any]] = {}
    for o in opened.values():
        rows.update({**o.rows, **o.taken})
        left.update((x["entity_id"], x) for x in o.left_out)
    seen = set(shown(ctx, [*rows, *left]))
    rows = {eid: e for eid, e in rows.items() if eid in seen}
    out = {eid for o in opened.values() for eid in o.taken}
    by_id = {e["entity_id"]: e for e in op.entities}
    rank = {p: n for n, p in enumerate(targets.KINDS)}
    members = [{"entity_id": eid, "registry_id": targets.registry_key(e), "name": e.get("name") or eid, "kind": e["kind"], "area_id": e.get("area_id"), "area_name": e.get("area_name"),
                "floor_name": e.get("ha_floor_name"), "on": _is_on(e), "joined_at": joined.get(targets.registry_key(e)), "excluded": eid in out} for eid, e in rows.items()]
    members.sort(key=lambda m: (m["area_name"] or "", rank[m["kind"]], m["name"], m["entity_id"]))
    first = next(iter(opened.values()))
    states = [o.state for o in opened.values()]
    return {
        "state": next((s for s in states if s not in ("ready", "empty")), "ready" if "ready" in states else "empty"), "members": members,
        "left_out": [{"entity_id": eid, "name": x["name"], "area_name": by_id[eid].get("area_name"), "reason": x["reason"], "reason_label": x["reason_label"]} for eid, x in left.items() if eid in seen and eid not in rows],
        "places": [{"kind": p["kind"], "id": p["id"], "name": p["name"], "state": p["state"]} for p in first.places],
        "slots": [_slot(a, opened[a], seen) for a in acts],
        "climate": _air(op, whole, shown(ctx, whole.members) if whole is not None else ()),
    }


def _joined(conn: sqlite3.Connection, target_id: str) -> dict[str, str]:
    """When each device joined by itself; those that were there when the target was saved have no date."""
    return {r["registry_id"]: r["joined_at"] for r in conn.execute("SELECT registry_id, joined_at FROM schedule_target_members WHERE target_id = ? AND first = 0 AND left_at IS NULL", (target_id,)).fetchall()}


def visible(ctx: view.Ctx, schedule_id: str) -> dict[str, Any]:
    """The expanded schedule, for whoever may see it; anything else is not there."""
    row = store.cache_row(ctx.conn, schedule_id) if view.cache_shown(ctx) else None
    core = expand(ctx, model.normalize(store.item_of(row))) if row is not None else None
    if core is None or not view.is_visible(ctx, core):
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    return core


def preview_payload(ctx: view.Ctx, principal: Principal, spec: dict[str, Any], schedule_id: str | None) -> dict[str, Any]:
    """What a target opens to for the person who is about to save it. The refusals are the ones saving would give."""
    t: targets.Target | None = visible(ctx, schedule_id).get("target") if schedule_id else None
    joined = _joined(ctx.conn, t.id) if t is not None else {}
    op = opener_of(ctx)
    spec, opened = targets.preview(ctx.conn, principal, spec, op, t.keys if t is not None else ())
    whole = (opened.get(OFF) or op.open(principal, spec["places"], spec["kinds"], set(spec["excluded"]), OFF)) if "climate" in spec["kinds"] else None
    return _listing(ctx, opened, targets.acts_in(spec), joined, whole)


def _run(ctx: view.Ctx, r: sqlite3.Row) -> dict[str, Any]:
    d = json.loads(r["detail_json"] or "{}")
    unsent = {e: d["unsent"][e] for e in shown(ctx, list(d.get("unsent") or {}))}
    by_person, by_later = (sum(why == x for why in unsent.values()) for x in (schedule_target_send.PERSON, schedule_target_send.LATER))
    return {"started_at": r["started_at"], "slot": r["slot"], "result": r["result"],
            "detail": {**{k: d[k] for k in ("manual", "gone", "code", "away_from", "away_to") if k in d}, "open": bool(d.get("open")), "by_person": by_person, "by_later": by_later,
                       "not_sent": len(unsent) - by_person - by_later, "climate": _less(ctx, d),
                       **{k: len(shown(ctx, d.get(k) or [])) for k in ("members", "sent", "left_out", "lost")}}}


def _less(ctx: view.Ctx, d: dict[str, Any]) -> list[dict[str, Any]]:
    """The air conditioners that did not get all that was asked, by name."""
    names = {e["entity_id"]: e for e in opener_of(ctx).entities}
    got = d.get("climate") or {}
    return [{"entity_id": e, "name": names.get(e, {}).get("name") or e, "area_name": names.get(e, {}).get("area_name"), "no_mode": got[e].get("mode") is False,
             "other_temperature": got[e].get("temperature"), "no_temperature": "temperature" in got[e] and got[e]["temperature"] is None, "no_fan": "fan" in got[e]} for e in shown(ctx, got)]


def target_payload(ctx: view.Ctx, schedule_id: str) -> dict[str, Any]:
    """The list of a saved schedule on a place, its last runs and who chose the place."""
    core = visible(ctx, schedule_id)
    t: targets.Target | None = core.get("target")
    if t is None:
        raise ApiError(404, "not_found", "התזמון הזה בנוי מהתקנים, לא ממקום.")
    names = {targets.registry_key(e): e.get("name") for e in opener_of(ctx).entities}
    op = opener_of(ctx)
    whole = (core["opened"].get(OFF) or op.open(targets.principal_of(ctx.conn, t.saved_by), t.places, t.kinds, set(t.excluded), OFF)) if "climate" in t.kinds else None
    out = _listing(ctx, core["opened"], t.acts, _joined(ctx.conn, t.id), whole)
    out.update(
        kinds=_kinds(t.kinds), excluded=[{"registry_id": r, "name": names.get(r) or t.excluded[r]} for r in seen_exclusions(ctx, t)],
        saved_by=t.saved_by_username or None, saved_at=t.saved_at,
        runs=[_run(ctx, r) for r in ctx.conn.execute(
            "SELECT started_at, slot, result, detail_json FROM schedule_target_runs WHERE schedule_id = ? AND slot >= 0 ORDER BY started_at DESC LIMIT ?", (schedule_id, RUNS_SHOWN)).fetchall()])
    return out


def places_payload(ctx: view.Ctx, principal: Principal) -> dict[str, Any]:
    return {"places": opener_of(ctx).offered(principal), "kinds": _kinds([k for k in targets.KINDS if targets.KINDS[k].cls in ctx.enabled_classes()])}
