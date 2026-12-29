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
from . import device_bulk, floor_sub_areas, ha_bridge, schedule_target_send
from . import devices as dsvc
from . import schedule_model as model
from . import schedule_targets as targets
from . import schedule_view as view
from . import schedules as store

RUNS_SHOWN = 20


def opener_of(ctx: view.Ctx) -> targets.Opener:
    """One per request: a list with many such schedules reads the devices once."""
    if ctx._opener is None:
        ctx._opener = targets.Opener(ctx.conn)
    return ctx._opener


def _service(kind: str, action: str, domain: str) -> str:
    k = targets.KINDS[kind]
    spec = ha_bridge.ACTIONS[dict(device_bulk.KINDS[k.off if action == "off" else str(k.on)])[domain]]
    return f"{spec['domain']}.{spec['service']}"


def expand(ctx: view.Ctx, core: dict[str, Any]) -> dict[str, Any]:
    """The schedule with the devices its place opens to now as the actions of its slots, and `target` / `opened` beside them. A schedule that names
    its devices, and one whose target this installation does not know, is returned as it is."""
    t = None if core.get("target") else targets.held_by(ctx.conn, core)
    if t is None:
        return core
    opened = {a: opener_of(ctx).slot(t, t.slots.index(a)) for a in set(t.slots)}
    return {**core, "slots": [{**s, "actions": actions_of(opened[a], a)} for s, a in zip(core["slots"], t.slots)], "target": t, "opened": opened, "stored": core}


def actions_of(o: targets.Opened, action: str) -> list[dict[str, Any]]:
    """What a slot does now, as if it named the devices."""
    return [{"service": _service(o.rows[e]["kind"], action, o.rows[e]["domain"]), "entity_id": e, "data": {}, "unknown_keys": []} for e in o.members]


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
        floor_id = p["id"] if p["kind"] == "floor" else next((op.there.areas[r].get("floor_id") for r in rooms), None)
        floor = op.there.floors.get(floor_id or "")
        places.append({"kind": p["kind"], "id": p["id"], "name": now["name"], "state": now["state"], "floor_id": floor_id if floor else None, "floor_name": floor["name"] if floor else None,
                       "area_ids": [r for r in rooms if _wide(ctx) or any(_reads(ctx, e["entity_id"]) for e in op.by_room.get(r, ()))]})
    return {"places": places, "kinds": _kinds(t.kinds), "slots": t.slots, "excluded": seen_exclusions(ctx, t), "member_count": len(shown(ctx, {e for o in core["opened"].values() for e in o.members}))}


def _is_on(e: dict[str, Any]) -> bool | None:
    if e.get("state") in device_bulk.UNAVAILABLE_STATES or not e.get("available"):
        return None
    return e["state"] not in ("off", "standby")


def _listing(ctx: view.Ctx, opened: dict[str, targets.Opened], slots: list[str], joined: dict[str, str]) -> dict[str, Any]:
    """What both lists share. `opened`: per action."""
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
                "on": _is_on(e), "joined_at": joined.get(targets.registry_key(e)), "excluded": eid in out} for eid, e in rows.items()]
    members.sort(key=lambda m: (m["area_name"] or "", rank[m["kind"]], m["name"], m["entity_id"]))
    first = next(iter(opened.values()))
    states = [o.state for o in opened.values()]
    return {
        "state": next((s for s in states if s not in ("ready", "empty")), "ready" if "ready" in states else "empty"), "members": members,
        "left_out": [{"entity_id": eid, "name": x["name"], "area_name": by_id[eid].get("area_name"), "reason": x["reason"], "reason_label": x["reason_label"]} for eid, x in left.items() if eid in seen and eid not in rows],
        "places": [{"kind": p["kind"], "id": p["id"], "name": p["name"], "state": p["state"]} for p in first.places],
        "slots": [{"action": a, "count": len(seen.intersection(opened[a].members)), "send": len(seen.intersection(opened[a].send))} for a in slots],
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
    joined: dict[str, str] = {}
    if schedule_id:
        t = visible(ctx, schedule_id).get("target")
        joined = _joined(ctx.conn, t.id) if t is not None else {}
    spec, opened = targets.preview(ctx.conn, principal, spec, opener_of(ctx))
    return _listing(ctx, opened, spec["slots"], joined)


def _run(ctx: view.Ctx, r: sqlite3.Row) -> dict[str, Any]:
    d = json.loads(r["detail_json"] or "{}")
    unsent = {e: d["unsent"][e] for e in shown(ctx, list(d.get("unsent") or {}))}
    by_person, by_later = (sum(why == x for why in unsent.values()) for x in (schedule_target_send.PERSON, schedule_target_send.LATER))
    return {"started_at": r["started_at"], "slot": r["slot"], "result": r["result"],
            "detail": {**{k: d[k] for k in ("manual", "gone", "code", "away_from", "away_to") if k in d}, "open": bool(d.get("open")), "by_person": by_person, "by_later": by_later,
                       "not_sent": len(unsent) - by_person - by_later,
                       **{k: len(shown(ctx, d.get(k) or [])) for k in ("members", "sent", "left_out", "lost")}}}


def target_payload(ctx: view.Ctx, schedule_id: str) -> dict[str, Any]:
    """The list of a saved schedule on a place, its last runs and who chose the place."""
    core = visible(ctx, schedule_id)
    t: targets.Target | None = core.get("target")
    if t is None:
        raise ApiError(404, "not_found", "התזמון הזה בנוי מהתקנים, לא ממקום.")
    names = {targets.registry_key(e): e.get("name") for e in opener_of(ctx).entities}
    out = _listing(ctx, core["opened"], t.slots, _joined(ctx.conn, t.id))
    out.update(
        kinds=_kinds(t.kinds), excluded=[{"registry_id": r, "name": names.get(r) or t.excluded[r]} for r in seen_exclusions(ctx, t)],
        saved_by=t.saved_by_username or None, saved_at=t.saved_at,
        runs=[_run(ctx, r) for r in ctx.conn.execute(
            "SELECT started_at, slot, result, detail_json FROM schedule_target_runs WHERE schedule_id = ? AND slot >= 0 ORDER BY started_at DESC LIMIT ?", (schedule_id, RUNS_SHOWN)).fetchall()])
    return out


def places_payload(ctx: view.Ctx, principal: Principal) -> dict[str, Any]:
    """Every place this person may schedule, with how many devices of each kind would join from each room."""
    op = opener_of(ctx)
    kinds = [k for k in targets.KINDS if targets.KINDS[k].cls in ctx.enabled_classes()]
    o = op.open(principal, [{"kind": "area", "id": a} for a in op.there.areas], kinds, set(), "off")
    counts: dict[str, dict[str, int]] = {}
    for e in o.rows.values():
        room = counts.setdefault(e["area_id"], {})
        room[e["kind"]] = room.get(e["kind"], 0) + 1
    wide = ctx.access.whole(view.MANAGE)
    rooms = [a for i, a in op.there.areas.items() if i != dsvc.UNASSIGNED and (wide or i in counts)]
    floors = {a.get("floor_id") for a in rooms}
    names = floor_sub_areas.Names(ctx.conn, principal, view.MANAGE)
    subs = {f: names.on_floor(f, [a["area_id"] for a in rooms if a.get("floor_id") == f]).get("sub_areas", []) for f in floors if f in op.there.floors}
    inside = {a: s["sub_area_id"] for rows in subs.values() for s in rows for a in s["area_ids"]}
    return {"places": [{"kind": "floor", "id": i, "name": f["name"], "parent_id": None, "counts": {}} for i, f in op.there.floors.items() if i != dsvc.NO_FLOOR and (wide or i in floors)]
            + [{"kind": "sub_area", "id": s["sub_area_id"], "name": s["name"], "parent_id": f, "counts": {}} for f, rows in subs.items() for s in rows]
            + [{"kind": "area", "id": a["area_id"], "name": a["name"], "parent_id": inside.get(a["area_id"]) or a["floor_id"] if a.get("floor_id") in op.there.floors else None, "counts": counts.get(a["area_id"], {})} for a in rooms],
            "kinds": _kinds(kinds)}
