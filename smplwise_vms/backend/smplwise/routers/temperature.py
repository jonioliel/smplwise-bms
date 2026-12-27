"""CR-INFRA-TEMPERATURE 2.9.1 - temperature control under Infrastructure (`/api/v1/infra/temperature...`). Read-only against the infrastructure:
nothing is ever sent to a device.

Permissions (docs/changes/CR-INFRA-TEMPERATURE.md section 4):
* reading the units, their history and the alert log needs `devices.read` and follows the device screens' scope rule (services/
  temperature_access.py): a unit is visible through its temperature sensor; its door part only through the door sensor. A unit the caller may
  not see answers the same 404 as one that does not exist. Operator answers carry friendly names, never entity ids (owner decision 7).
* acknowledging an alert and muting a unit's WARNINGS needs `infra.temperature.ack` (operator and above);
* defining, editing, ordering, deleting units, the installation defaults and the learned defrost windows need `infra.temperature.manage`
  (site_admin, system_admin; installation scope) - only these routes return entity ids;
* the alert routing (recipients, channels) needs `system.configure` to change (like the elevators).
Audit rows carry ids only."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import time
from collections.abc import Iterator
from typing import Any, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import new_id, now_iso
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import csv_file
from ..services import temperature as t
from ..services import temperature_access as ta
from ..services import temperature_defrost as learner
from ..services import temperature_runtime as rt
from ..services import temperature_store as store
from ..services.temperature_whatsapp import REQUEST_ID
from ..services.tickets.text_hygiene import csv_cell
from ..services.timeutil import iso_utc
from ..wire import temperature as W
from ..wire import wire
from ._common import rid

router = APIRouter()
MANAGE, ACK, CONFIGURE = "infra.temperature.manage", "infra.temperature.ack", "system.configure"
LINK = "infra.temperature.report_link"  # TEMPLINK-295
LINK_SEND = "infra.temperature.report_link_send"  # WALINK-295: send the link as a WhatsApp text to the configured recipients
API = "/infra/temperature"


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def _err(status: int, code: str, **details: Any) -> ApiError:
    m = t.MESSAGES[code]
    return ApiError(status, code, m["he"], details={**details, "message_en": m["en"]})


def _invalid(e: t.Invalid) -> ApiError:
    """ADR-019 Step 1: the one field-error envelope (`fields` as before, also when empty) with the module's texts."""
    m = t.MESSAGES[e.code]
    return field_error(m["he"], e.fields, code=e.code, extra={"message_en": m["en"]})


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FixedWindowIn(_Body):
    start: str = Field(min_length=1, max_length=8)
    minutes: int


class RecipientsIn(_Body):
    roles: list[str] = Field(default_factory=list, max_length=10)
    users: list[str] = Field(default_factory=list, max_length=100)
    groups: list[str] = Field(default_factory=list, max_length=20)


class UnitIn(_Body):
    name: str = Field(min_length=1, max_length=60)
    area_id: str | None = Field(default=None, max_length=128)
    kind: str = "fridge"
    temp_entity_id: str = Field(min_length=3, max_length=255)
    door_entity_id: str | None = Field(default=None, max_length=255)
    door_invert: bool = False
    power_entity_id: str | None = Field(default=None, max_length=255)  # phase 3: a smart plug / current meter (read only) for the duty cycle
    low: float
    high: float
    band_mode: Literal["fixed", "setpoint"] = "fixed"
    rules: dict[str, Any] = Field(default_factory=dict)
    recipients: RecipientsIn | None = None
    defrost_mode: Literal["fixed", "learn", "none"] = "learn"
    defrost_windows: list[FixedWindowIn] = Field(default_factory=list, max_length=t.MAX_FIXED_WINDOWS)
    enabled: bool = True
    revision: int | None = None


class OrderIn(_Body):
    ids: list[str] = Field(max_length=500)


class SettingsIn(_Body):
    rules: dict[str, Any]
    row_version: int | None = None


class MuteIn(_Body):
    minutes: int | None = Field(default=None, ge=5, le=720)
    until_defrost_end: bool = False


class AckIn(_Body):
    event_id: str | None = Field(default=None, max_length=64)


class AlertKindIn(_Body):
    enabled: bool | None = None
    recipients: RecipientsIn | None = None
    channels: list[str] | None = Field(default=None, max_length=5)


class EscalationStepIn(_Body):
    after_min: int
    recipients: RecipientsIn


class EscalationIn(_Body):
    enabled: bool | None = None
    channels: list[str] | None = Field(default=None, max_length=5)
    steps: list[EscalationStepIn] | None = Field(default=None, max_length=10)


class AlertsIn(_Body):
    kinds: dict[str, AlertKindIn] | None = None
    escalation: EscalationIn | None = None
    row_version: int | None = None


class MaintenanceIn(_Body):
    minutes: int = Field(ge=5, le=1440)
    reason: str = Field(min_length=1, max_length=120)


class TicketIn(_Body):
    department_id: str = Field(min_length=1, max_length=64)
    title: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    event_id: str | None = Field(default=None, max_length=64)
    priority_key: str | None = Field(default=None, max_length=32)
    attach_chart: bool | None = None
    lang: Literal["he", "en"] = "he"


def _manage_ro(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    require(conn, principal, MANAGE, INSTALLATION)
    return principal


def _manage_w(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    require(conn, principal, MANAGE, INSTALLATION)
    return principal


def _ack_w(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    require(conn, principal, ACK, INSTALLATION)
    return principal


# ---------------------------------------------------------------- shaping

def _iso(ts: float) -> str:
    return iso_utc(dt.datetime.fromtimestamp(ts, dt.timezone.utc))


def _user_names(conn: sqlite3.Connection, ids: set[str]) -> dict[str, str]:
    ids = {i for i in ids if i}
    if not ids:
        return {}
    rows = store.user_name_rows(conn, ids)
    return {r["id"]: (r["display_name"] or r["username"] or "") for r in rows}


def _event_out(r: sqlite3.Row | dict[str, Any], names: dict[str, str], rules: dict[str, Any] | None = None) -> dict[str, Any]:
    d = dict(r)
    try:
        detail = json.loads(d.get("detail_json") or "{}") if "detail_json" in d else d.get("detail") or {}
    except ValueError:
        detail = {}
    out = {k: d.get(k) for k in ("id", "unit_id", "kind", "severity", "started_at", "warned_at", "alarmed_at", "ended_at", "value", "peak", "threshold", "suppressed", "ack_at",
                                 "escalation_level", "ticket_id")}
    out["escalation_level"] = int(out["escalation_level"] or 0)
    out["ack_by_name"] = names.get(d.get("ack_by") or "", None) if d.get("ack_by") else None
    out["notified"] = bool(d.get("notification_id"))
    # phase 3 detail keys: maintenance (reason, ended early), escalation (level, of), prediction (side, eta), health, ticket (number)
    out["detail"] = {k: v for k, v in detail.items() if k in ("minutes", "until", "hard_max", "window", "closed", "events", "reason", "ended_early", "level", "of",
                                                               "side", "eta_min", "rate_h", "battery", "median_recovery_min", "recent", "before", "number",
                                                               "absorbed")}
    if d.get("kind") == "ticket" and not out["ticket_id"]:
        out["ticket_id"] = detail.get("ticket_id") if isinstance(detail.get("ticket_id"), str) else None
    if rules is not None and d.get("severity") == "warning" and d.get("kind") in ("high", "low") and not d.get("ended_at"):
        z = rules["high_alarm_min" if d["kind"] == "high" else "low_alarm_min"]
        on = rules["high_alarm" if d["kind"] == "high" else "low_alarm"]
        st = rt._ts(d["started_at"])
        out["alarm_at"] = _iso(st + int(z) * 60) if on and st is not None else None
    return out


def _status(open_evs: dict[str, dict[str, Any]], value: float | None, connected: bool, off: bool = False) -> str:
    if not connected:
        return "unknown"
    if any(e["severity"] == "alarm" for e in open_evs.values()):
        return "alarm"
    if "offline" in open_evs or value is None:
        return "offline"
    if off:
        return "off"  # a climate unit switched off: a state, not an alarm (owner 2026-10-19)
    if any(e["kind"] in ("high", "low") for e in open_evs.values()):
        return "warning"
    return "ok"


class _Ctx:
    def __init__(self, conn: sqlite3.Connection, ts: float, principal: Principal | None = None) -> None:
        from ..services import temperature_insights as ti

        self.conn, self.ts, self.principal = conn, ts, principal
        self.tz = t.site_zone(conn)
        self.defaults = t.load_defaults(conn)
        self.learned = t.learned_of(conn)
        self.connected = t.mirror_connected()
        self.insights = ti.load(conn)
        rows = store.areas_with_floor(conn)
        self.areas = {r["area_id"]: r["name"] for r in rows}
        self.floors = {r["area_id"]: (r["floor_id"], r["floor_name"], r["floor_level"]) for r in rows}
        # FIX-SA5-2573 / SA5-06: the caller's sensor scope, for the power part (a unit's plug is judged like its door sensor)
        self.scope = ta.Scope(conn, principal) if principal is not None else None


def _phase3(ctx: _Ctx, u: sqlite3.Row, rules: dict[str, Any], te: sqlite3.Row | None, reading: dict[str, Any], ents: dict[str, sqlite3.Row],
            open_evs: dict[str, dict[str, Any]], door: dict[str, Any] | None, low: float, high: float, door_visible: bool, minute: int,
            wins: list[tuple[int, int]]) -> dict[str, Any]:
    """Phase 3 of a unit's answer: its floor (grouping, idea 7), the time-to-threshold (idea 5), the sensor health (idea 8), the door
    correlation and duty cycle (ideas 2 and 6, from the hourly insights), the power reading, the maintenance window (idea 9) and the tickets
    opened from it that the caller may see (idea 11). Friendly names only - never an entity id."""
    from ..services import temperature_insights as ti
    from ..services import temperature_tickets as ttk

    conn, ts = ctx.conn, ctx.ts
    fl = ctx.floors.get(u["area_id"] or "")
    out: dict[str, Any] = {"floor_id": fl[0] if fl else None, "floor_name": fl[1] if fl else None, "floor_level": fl[2] if fl else None}
    value = reading["value"]
    pred = None
    if (ctx.connected and rules["predict_enabled"] and value is not None and not (door and door.get("open") is True) and not t.in_defrost(wins, minute)
            and "high" not in open_evs and "low" not in open_evs and not t.is_off(reading, rules)):
        pred = t.predict(value, t.rate_per_min(conn, u["id"], ts), low, high, int(rules["predict_horizon_min"]))
    out["prediction"] = pred
    hl = ti.health(conn, u["id"], te, reading["source"], rules, ts, connected=ctx.connected)
    ins = ctx.insights.get(u["id"]) or {}
    dins = ins.get("door") if door_visible and u["door_entity_id"] else None
    # FIX-SA5-2573 / SA5-06: the power part (watts, on / off, the plug's name, the duty cycle) only for a caller who sees the power sensor
    power_visible = bool(u["power_entity_id"]) and (ctx.scope is None or ctx.scope.sees(u["power_entity_id"]))
    duty = ins.get("duty") if power_visible else None
    out["health"] = {**hl, "issues": hl["issues"] + (["recovery"] if dins and dins.get("slow") else []) + (["duty"] if duty and duty.get("rising") else [])}
    out["insights"] = {"door": dins, "duty": duty, "computed_at": ins.get("computed_at")}
    if power_visible:
        pe = ents.get(u["power_entity_id"])
        w = t.power_of(pe, connected=ctx.connected)
        out["power"] = {"w": w, "on": None if w is None else w >= float(rules["compressor_on_w"]), "sensor_name": t.friendly(pe, u["name"])}
    else:
        out["power"] = None
    if u["maint_until"] and u["maint_until"] > _iso(ts):
        out["maintenance"] = {"until": u["maint_until"], "reason": u["maint_reason"], "by_name": _user_names(conn, {u["maint_by"] or ""}).get(u["maint_by"] or "")}
    else:
        out["maintenance"] = None
    out["tickets"] = ttk.linked(conn, ctx.principal, u["id"]) if ctx.principal is not None else []
    return out


def _unit_out(ctx: _Ctx, u: sqlite3.Row, door_visible: bool, ents: dict[str, sqlite3.Row], *, spark: bool, manage: bool) -> dict[str, Any]:
    conn, ts = ctx.conn, ctx.ts
    rules = t.effective(ctx.defaults, t.overrides_of(u["rules_json"]))
    te = ents.get(u["temp_entity_id"])
    reading = t.reading_of(te, connected=ctx.connected)
    value = reading["value"]
    low, high = t.band_of(u, reading, rules)
    if not ctx.connected:
        last = store.last_sample(conn, u["id"])
        value_last = last[0] if last else None
    else:
        value_last = None
    open_evs = rt.open_events(conn, u["id"])
    if not door_visible:
        open_evs.pop("door", None)
    names = _user_names(conn, {e.get("ack_by") or "" for e in open_evs.values()})
    door: dict[str, Any] | None = None
    if u["door_entity_id"] and door_visible:
        de = ents.get(u["door_entity_id"])
        st = t.door_of(de["state"], invert=bool(u["door_invert"]), available=de["available"], removed=de["removed_at"], disabled=de["disabled"], connected=ctx.connected) if de is not None else None
        since = de["last_changed"] if de is not None and st is not None else None
        door = {"open": st, "since": since, "sensor_name": t.friendly(de, u["name"])}
    wins = t.unit_windows(u, ctx.learned)
    minute = t.local_min(ts, ctx.tz)
    nxt = t.next_window_start(wins, ts, ctx.tz)
    dstate = learner.state_of(conn, u["id"]) if u["defrost_mode"] == "learn" else None
    lo = int(ts - 86400)
    st24 = t.stats(conn, u, rules, lo, int(ts), ts)
    if not door_visible:  # FIX-SA5-2573 / SA5-06: the door numbers of the last 24 h follow the door sensor, as in the history route
        st24.update(door_opens=0, door_total_min=0, door_longest_min=0)
    out: dict[str, Any] = {
        "id": u["id"], "name": u["name"], "kind": u["kind"], "area_id": u["area_id"], "area_name": ctx.areas.get(u["area_id"] or ""),
        "low": low, "high": high, "hard_max": round(high + float(rules["defrost_hard_margin"]), 2), "band_mode": u["band_mode"],
        "source": reading["source"],
        "hvac": {k: reading[k] for k in ("setpoint", "setpoint_low", "setpoint_high", "hvac_mode", "hvac_action")} if reading["source"] == "climate" else None,
        "status": _status(open_evs, value, ctx.connected, t.is_off(reading, rules)), "value": value, "value_last": value_last,
        "updated_at": (te["last_updated"] or te["last_changed"]) if te is not None else None, "trend": t.trend_of(conn, u["id"], ts) if ctx.connected else None,
        "temp_sensor_name": t.friendly(te, u["name"]), "door": door,
        "events": [_event_out(e, names, rules) for e in sorted(open_evs.values(), key=lambda e: e["started_at"], reverse=True)],
        "defrost": {"mode": u["defrost_mode"], "in_window": t.in_defrost(wins, minute), "next_at": _iso(nxt) if nxt else None,
                    "state": (dstate or {}).get("state", "learning") if u["defrost_mode"] == "learn" else u["defrost_mode"],
                    "days": (dstate or {}).get("days", 0) if dstate else 0,
                    "windows": ([{"start_min": t.hhmm_min(w["start"]), "minutes": w["minutes"], "status": "fixed"} for w in t.fixed_of(u)] if u["defrost_mode"] == "fixed"
                                else [{"start_min": w["start_min"], "minutes": w["minutes"], "status": w["status"], "repeats": w["repeats"]} for w in ctx.learned.get(u["id"], [])] if u["defrost_mode"] == "learn" else [])},
        "muted_until": u["muted_until"] if u["muted_until"] and u["muted_until"] > _iso(ts) else None,
        "rules": {k: rules[k] for k in ("warn_on_excursion", "high_alarm", "high_alarm_min", "low_alarm", "low_alarm_min", "door_alarm", "door_alarm_min", "offline_warn",
                                         "offline_min", "quiet_enabled", "quiet_from", "quiet_to", "exclude_defrost_stats", "setpoint_tolerance", "alert_when_off", "learn_min_repeats", "learn_days", "alerts_enabled", "quiet_includes_alarms", "mute_includes_alarms",
                                         "predict_enabled", "predict_horizon_min", "predict_warn", "predict_warn_min", "maintenance_includes_alarms", "maintenance_max_min", "escalation_enabled",
                                         "health_warn", "battery_low_pct", "frozen_min", "recovery_slow_min", "recovery_alert", "compressor_on_w", "duty_rise_pts", "duty_alert")},
        "stats_24h": {k: st24[k] for k in ("min", "max", "avg", "out_min", "out_min_raw", "door_opens", "door_total_min", "door_longest_min", "alarms", "warnings")},
        "stale": not ctx.connected,
    }
    out.update(_phase3(ctx, u, rules, te, reading, ents, open_evs, door, low, high, door_visible, minute, wins))
    if spark:
        s = t.series(conn, u["id"], lo, int(ts), ts, max_points=288)
        out["spark"] = [[p[0], p[1], p[5]] if reading["source"] == "climate" else [p[0], p[1]] for p in s["points"]]
        out["doors_24h"] = t.door_intervals(conn, u["id"], lo, int(ts), ts) if door_visible else []
        out["defrost_24h"] = [[int(a), int(b)] for a, b in t.window_intervals(wins, lo, ts, ctx.tz)]
    if manage:
        out.update({"temp_entity_id": u["temp_entity_id"], "door_entity_id": u["door_entity_id"], "power_entity_id": u["power_entity_id"]})
    return out


def _visible(conn: sqlite3.Connection, principal: Principal) -> list[tuple[sqlite3.Row, bool]]:
    return ta.Scope(conn, principal).filter(t.units(conn, enabled_only=True))


# ---------------------------------------------------------------- operator routes

@router.get(API, **wire(W.TempUnits))
def list_units(spark: int = Query(1, ge=0, le=1), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Every enabled unit the caller may see with its live status, open alerts, 24-hour statistics and (spark=1) the 24-hour line. Empty = no units."""
    ctx = _Ctx(conn, now_ts(), principal)
    vis = _visible(conn, principal)
    ents = t.entity_rows(conn, [x for u, _d in vis for x in (u["temp_entity_id"], u["door_entity_id"], u["power_entity_id"])])
    manage = authorize(conn, principal, MANAGE, INSTALLATION).allowed
    items = [_unit_out(ctx, u, d, ents, spark=bool(spark), manage=manage) for u, d in vis]
    return {"units": items, "summary": t.summary([i["status"] for i in items]), "stale": not ctx.connected, "at": _iso(ctx.ts),
            "can_manage": manage, "can_ack": authorize(conn, principal, ACK, INSTALLATION).allowed,
            # phase 3: the grid's grouping (idea 7) and whether the home widget is offered (idea 12) - installation settings
            "grouping": ctx.defaults.get("grid_grouping", "area"), "home_widget": bool(ctx.defaults.get("home_widget", True)),
            "ticket_department_id": ctx.defaults.get("ticket_department_id") or None,
            # TEMPEXPLAIN093-295: whether the "why?" explanation is offered on an excursion
            "explain": bool(ctx.defaults.get("explain_enabled", True))}


def _one_visible(conn: sqlite3.Connection, principal: Principal, unit_id: str) -> tuple[sqlite3.Row, bool]:
    got = next(((u, d) for u, d in _visible(conn, principal) if u["id"] == unit_id), None)
    if got is None:
        raise _err(404, "unit_not_found")
    return got


# ---------------------------------------------------------------- the alert log (registered before /{unit_id})

def _log_rows(conn: sqlite3.Connection, principal: Principal, unit: str | None, kind: str | None, severity: str | None, rng: str, start: str | None,
              end: str | None) -> tuple[Iterator[sqlite3.Row], dict[str, sqlite3.Row]]:
    """Every row of the log's filter that this person may see, and the units he sees."""
    vis = {u["id"]: u for u, _d in _visible(conn, principal)}
    door_vis = {u["id"] for u, d in _visible(conn, principal) if d}
    try:
        lo, hi = t.parse_range(rng, start, end, now_ts())
    except ValueError as e:
        raise ApiError(422, "validation", "טווח לא תקין.", details={"fields": [str(e)], "message_en": "Invalid range."}) from None
    ids = [unit] if unit else list(vis)
    ids = [i for i in ids if i in vis]
    if not ids:
        return iter(()), vis
    kinds = (("high", "low", "predict") if kind == "temp" else t.ACT_KINDS if kind == "act" else t.HEALTH_KINDS if kind == "health" else (kind,)) if kind else None
    return (r for r in store.events_window(conn, ids, _iso(hi), _iso(lo), kinds, severity) if r["kind"] != "door" or r["unit_id"] in door_vis), vis


# ---------------------------------------------------------------- phase 2: the report (PDF) and the WhatsApp text summary (registered before /{unit_id})

_NAIVE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$")


class ReportSendIn(_Body):
    units: list[str] = Field(min_length=1, max_length=30)
    range: str = Field(default="24h", max_length=12)
    start: str | None = Field(default=None, alias="from", max_length=40)
    end: str | None = Field(default=None, alias="to", max_length=40)
    lang: Literal["he", "en"] = "he"
    recipients: list[dict[str, str]] = Field(min_length=1, max_length=30)
    request_id: str | None = Field(default=None, pattern=REQUEST_ID)  # ONCE-REST-2830: one press of the button; sent again only when no answer came


class LinkSendIn(_Body):
    request_id: str | None = Field(default=None, pattern=REQUEST_ID)


class ScheduleIn(_Body):
    units: list[str] = Field(min_length=1, max_length=30)
    range: str = Field(max_length=12)
    lang: Literal["he", "en"] = "he"
    freq: str = Field(max_length=10)
    at: str = Field(max_length=5)
    dow: int | None = None
    dom: int | None = None
    recipients: list[dict[str, str]] = Field(min_length=1, max_length=30)


def _in_zone(value: str | None, zone: Any) -> str | None:
    """TEMPREP-295: a custom range bound written WITHOUT an offset ("2026-10-01T00:00", what the dialog's date inputs hold) is the installation's
    local time, not the browser's: it becomes an instant by the installation's zone, so the day edges of a compliance report fall on the
    installation's midnights wherever the browser is. A bound with an offset or Z is already an instant and passes through."""
    if not value or not _NAIVE.match(value.strip()):
        return value
    try:
        return iso_utc(dt.datetime.fromisoformat(value.strip()).replace(tzinfo=zone).astimezone(dt.timezone.utc))
    except (ValueError, OverflowError):
        return value


def _report_range(conn: sqlite3.Connection, rng: str, start: str | None, end: str | None, ts: float) -> tuple[int, int]:
    from ..services import temperature_whatsapp as twa

    try:
        if rng == "custom":
            zone = t.site_zone(conn)
            return t.parse_range("custom", _in_zone(start, zone), _in_zone(end, zone), ts)
        return twa.range_of(rng, ts, t.site_zone(conn))
    except ValueError as e:
        raise ApiError(422, "validation", "טווח לא תקין.", details={"fields": [str(e)], "message_en": "Invalid range."}) from None


def _report_units(conn: sqlite3.Connection, principal: Principal, ids: list[str]) -> tuple[list[sqlite3.Row], set[str]]:
    vis = {u["id"]: (u, d) for u, d in _visible(conn, principal)}
    missing = [i for i in ids if i not in vis]
    if missing or not ids:
        raise _err(404, "unit_not_found")
    rows = [vis[i][0] for i in dict.fromkeys(ids)]
    return rows, {i for i in ids if vis[i][1]}


HACCP_MAX_UNIT_DAYS = 3000  # FIX-UTIL-A-2570 (review CU2-22): one HACCP report is at most units x days = 3,000 (30 units for 100 days)


def _haccp_cap(layout: str, rows: list[sqlite3.Row], lo: int, hi: int) -> None:
    """The HACCP layout computes a verdict per unit per day (several queries each): bounded, an honest 422 above the cap."""
    if layout != "haccp":
        return
    days = max(1, -(-(int(hi) - int(lo)) // 86400))
    if len(rows) * days > HACCP_MAX_UNIT_DAYS:
        raise ApiError(422, "report_too_large", "הדוח גדול מדי; יש לצמצם טווח או יחידות.",
                       details={"fields": ["range", "units"], "max_unit_days": HACCP_MAX_UNIT_DAYS, "unit_days": len(rows) * days,
                                "message_en": "The report is too large; narrow the range or the units."})


def _wa_error(e: Any) -> ApiError:
    return ApiError(422, e.code, e.message, details={"fields": e.fields, "message_en": e.message_en})


@router.get(f"{API}/report/preview", **wire(W.TempReportPreview))
def report_preview(units: str = Query(..., max_length=2000), range: str = Query("24h", max_length=12), start: str | None = Query(None, alias="from", max_length=40),  # noqa: A002
                   end: str | None = Query(None, alias="to", max_length=40), lang: Literal["he", "en"] = "he", chart: int = Query(1, ge=0, le=1),
                   events: int = Query(1, ge=0, le=1), signature: int = Query(1, ge=0, le=1), layout: Literal["standard", "haccp"] = "standard",
                   samples: int = Query(0, ge=0, le=1), external: int = Query(0, ge=0, le=1), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The report MODEL (what the PDF and the WhatsApp text are made from) - the dialog's preview. devices.read, scoped like the units.
    `external=1` (TEMPVENDOR-295): the text as a vendor gets it (no "available in the system" note)."""
    from ..services import temperature_report as rep

    ts = now_ts()
    lo, hi = _report_range(conn, range, start, end, ts)
    rows, doors = _report_units(conn, principal, [u for u in units.split(",") if u])
    _haccp_cap(layout, rows, lo, hi)
    model = rep.build(conn, rows, doors, lo, hi, lang, ts, chart=bool(chart), events=bool(events), signature=bool(signature), layout=layout, samples=bool(samples))
    return {**rep.preview_trim(model), "range_text": rep.range_text(model), "text_summary": rep.text_summary(model, external=bool(external)), "filename": rep.filename(model)}


def _render_pdf(conn: sqlite3.Connection, principal: Principal, units: str, range: str, start: str | None, end: str | None, lang: str, chart: int,  # noqa: A002
                events: int, signature: int, layout: str, samples: int, people: bool = True) -> tuple[bytes, dict[str, Any], list[sqlite3.Row]]:
    """One report PDF of the units the principal may see (shared by the download and by the temporary link). `people` False (TEMPREPORT-2310
    S3): the temporary link's PDF names no staff and carries no free-text maintenance reason unless `report_link_people` is on."""
    from ..services import temperature_pdf, temperature_report as rep

    ts = now_ts()
    lo, hi = _report_range(conn, range, start, end, ts)
    rows, doors = _report_units(conn, principal, [u for u in units.split(",") if u])
    _haccp_cap(layout, rows, lo, hi)
    model = rep.build(conn, rows, doors, lo, hi, lang, ts, chart=bool(chart), events=bool(events), signature=bool(signature), layout=layout, samples=bool(samples),
                      people=people)
    try:
        content = temperature_pdf.render(model)
    except temperature_pdf.PdfError as e:
        status = 422 if e.code in ("pdf_page_limit", "pdf_too_large") else 503
        raise ApiError(status, e.code, "לא ניתן להפיק את הדוח כרגע." if status == 503 else "הדוח גדול מדי; יש לצמצם טווח או יחידות.",
                       details={"message_en": "The report cannot be produced now." if status == 503 else "The report is too large; narrow the range or the units."}) from None
    return content, model, rows


@router.get(f"{API}/report.pdf")
def report_pdf(units: str = Query(..., max_length=2000), range: str = Query("24h", max_length=12), start: str | None = Query(None, alias="from", max_length=40),  # noqa: A002
               end: str | None = Query(None, alias="to", max_length=40), lang: Literal["he", "en"] = "he", chart: int = Query(1, ge=0, le=1),
               events: int = Query(1, ge=0, le=1), signature: int = Query(1, ge=0, le=1), layout: Literal["standard", "haccp"] = "standard",
               samples: int = Query(0, ge=0, le=1), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The audit PDF of one or more units (a page per unit): presets or a custom range, Hebrew or English, chart / events / signature LINE
    (owner decision 4: a line only; the model keeps room for a future electronic signature). Rendered in the isolated child process."""
    from ..services import temperature_report as rep

    content, model, rows = _render_pdf(conn, principal, units, range, start, end, lang, chart, events, signature, layout, samples)
    audit(conn, actor=principal, action="infra.temperature.report", decision="allowed", resource_type="infra_temp_unit",
          details={"units": len(rows), "digest": model["digest"][:16], "layout": layout, "samples": bool(samples)})
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{rep.filename(model)}"', "Cache-Control": "private, no-store", "X-Report-Digest": model["digest"]})


# ---------------------------------------------------------------- TEMPLINK-295: the report as a temporary download link

class ReportLinkIn(_Body):
    units: list[str] = Field(min_length=1, max_length=30)
    range: str = Field(default="24h", max_length=12)
    start: str | None = Field(default=None, alias="from", max_length=40)
    end: str | None = Field(default=None, alias="to", max_length=40)
    lang: Literal["he", "en"] = "he"
    chart: bool = True
    events: bool = True
    signature: bool = True
    layout: Literal["standard", "haccp"] = "standard"
    samples: bool = False


def _link_ro(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    require(conn, principal, LINK, INSTALLATION)
    return principal


def _link_w(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    require(conn, principal, LINK, INSTALLATION)
    return principal


def _link_error(e: Any) -> ApiError:
    return _err(e.status, e.code)


NO_STORE = "private, no-store"  # TEMPREPORT-2310 S5: the link routes (bearer URL, recipients' names) are never cached


def _people_in_links(conn: sqlite3.Connection) -> bool:
    """TEMPREPORT-2310 S3: staff names / maintenance reasons in a PDF behind a public link (`report_link_people`, OFF by default)."""
    from ..services import temperature_whatsapp as twa

    return twa.people_in_links(conn)


@router.get(f"{API}/report/links", **wire(W.TempReportLinks))
def report_links(response: Response, principal: Principal = Depends(_link_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Whether the dialog offers the link (`available`), its lifetime, and the links this user made (a manager sees all of them)."""
    response.headers["Cache-Control"] = NO_STORE
    from ..services import temperature_report_link as rl

    from ..services import temperature_report_link_wa as rwa

    now = dt.datetime.fromtimestamp(now_ts(), dt.timezone.utc)
    s = rl.settings(conn)
    return {"available": rl.available(conn), "hours": s["hours"], "max_opens": s["max_opens"],
            "whatsapp": {"available": rwa.available(conn) and authorize(conn, principal, LINK_SEND, INSTALLATION).allowed},
            "links": rl.listing(conn, principal.user_id, authorize(conn, principal, MANAGE, INSTALLATION).allowed, now)}


@router.post(f"{API}/report/links", status_code=201, **wire(W.TempReportLinkCreated))
def report_link_create(body: ReportLinkIn, response: Response, principal: Principal = Depends(_link_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Render the report (the same units the user may download) and make a temporary link to that one file. The URL is returned once."""
    from ..services import temperature_report as rep
    from ..services import temperature_report_link as rl

    response.headers["Cache-Control"] = NO_STORE  # the answer carries the bearer URL
    if not rl.settings(conn)["enabled"]:
        raise _err(409, "report_link_off")
    content, model, rows = _render_pdf(conn, principal, ",".join(body.units), body.range, body.start, body.end, body.lang, int(body.chart), int(body.events),
                                       int(body.signature), body.layout, int(body.samples), people=_people_in_links(conn))
    try:
        return rl.create(conn, principal.user_id, principal, content, rep.filename(model), len(rows), dt.datetime.fromtimestamp(now_ts(), dt.timezone.utc))
    except rl.LinkRefused as e:
        raise _link_error(e) from None


@router.delete(f"{API}/report/links/{{link_id}}", status_code=204)
def report_link_revoke(link_id: str = Path(min_length=1, max_length=64), principal: Principal = Depends(_link_w), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    from ..services import temperature_report_link as rl

    try:
        rl.revoke(conn, link_id, principal.user_id, principal, authorize(conn, principal, MANAGE, INSTALLATION).allowed, dt.datetime.fromtimestamp(now_ts(), dt.timezone.utc))
    except rl.LinkRefused as e:
        raise _link_error(e) from None


@router.delete(f"{API}/report/links", **wire(W.TempRevoked))
def report_links_revoke_all(response: Response, principal: Principal = Depends(_link_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TEMPREPORT-297: revoke every live temperature document link at once (Settings). A manager revokes all of them (the vendor links too,
    TEMPREPORT-2310 S4), anyone else his own."""
    response.headers["Cache-Control"] = NO_STORE
    from ..services import temperature_report_link as rl

    n = rl.revoke_all(conn, principal.user_id, principal, authorize(conn, principal, MANAGE, INSTALLATION).allowed, dt.datetime.fromtimestamp(now_ts(), dt.timezone.utc))
    return {"revoked": n}


@router.post(f"{API}/report/links/{{link_id}}/send", **wire(W.TempLinkSent))
def report_link_send(request: Request, link_id: str = Path(min_length=1, max_length=64), body: LinkSendIn | None = None, principal: Principal = Depends(_link_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """WALINK-295: send a live link as a plain-text WhatsApp message to the configured recipients (installation settings). The answer is typed per
    recipient: `sent`, `not_sendable` (no number / no consent / template support off / no session window - never a fake success) or `failed`."""
    from ..services import temperature_report_link_wa as rwa

    require(conn, principal, LINK_SEND, INSTALLATION)
    try:
        return rwa.send(conn, request.app.state.db, link_id, principal.user_id, principal, authorize(conn, principal, MANAGE, INSTALLATION).allowed,
                        dt.datetime.fromtimestamp(now_ts(), dt.timezone.utc), body.request_id if body else None)
    except rwa.SendRefused as e:
        raise _link_error(e) from None


@router.get(f"{API}/report/recipients", **wire(W.TempReportRecipients))
def report_recipients(principal: Principal = Depends(_manage_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The report dialog's people: system users (with whether the summary can reach them) and vendors (selectable while vendor reports are on,
    with the reason per channel), plus the installation's send hours. Never a phone number or an address."""
    from ..services import temperature_whatsapp as twa
    from ..services.tickets import messaging as tmsg

    w = tmsg.send_window(conn, None)
    out = twa.recipients(conn)
    if out.get("user_attachment") == "link" and not authorize(conn, principal, LINK_SEND, INSTALLATION).allowed:
        out["user_attachment"] = "none"  # TEMPREPORT-297: this sender's messages to system users carry no link
    return {**out, "send_hours": {"from": w.start.strftime("%H:%M"), "to": w.end.strftime("%H:%M")}}


@router.post(f"{API}/report/send", status_code=202, **wire(W.TempReportSent))
def report_send(body: ReportSendIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Queues the text summary to each recipient (one-off). It leaves inside the installation's send hours (else it waits for the next
    opening, logged), through the shared account and pacing, only to a number the user opted in for. A vendor (TEMPVENDOR-295) goes through
    the tickets message queue by the chosen channel (WhatsApp or e-mail, never switched automatically); every unit must be visible to the sender."""
    from ..services import temperature_whatsapp as twa

    ts = now_ts()
    lo, hi = _report_range(conn, body.range, body.start, body.end, ts)
    _report_units(conn, principal, body.units)
    asked = body.model_dump(exclude={"request_id"}) if body.request_id else None
    try:
        if asked is not None and (again := twa.asked_before(conn, principal, body.request_id, asked)) is not None:
            return {**again, "sends": twa.batch_view(conn, again["batch_id"])}  # queued once; the audit row of the first one is there
        out = twa.queue_send(conn, principal, list(dict.fromkeys(body.units)), lo, hi, body.lang, body.recipients, ts, request_id=body.request_id, asked=asked)
    except twa.SendInvalid as e:
        raise _wa_error(e) from None
    audit(conn, actor=principal, action="infra.temperature.report.send", decision="allowed", resource_type="infra_temp_report", resource_id=out["batch_id"],
          details={"recipients": out["queued"], "vendors": out["vendors"], "units": len(body.units)})
    return {**out, "sends": twa.batch_view(conn, out["batch_id"])}


@router.get(f"{API}/report/sends/{{batch_id}}", **wire(W.TempSends))
def report_sends(batch_id: str, principal: Principal = Depends(_manage_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    from ..services import temperature_whatsapp as twa

    return {"sends": twa.batch_view(conn, batch_id)}


@router.get(f"{API}/report/schedules", **wire(W.TempSchedules))
def report_schedules(principal: Principal = Depends(_manage_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    from ..services import temperature_whatsapp as twa

    return {"schedules": twa.schedules(conn)}


@router.post(f"{API}/report/schedules", status_code=201, **wire(W.TempSchedule))
def report_schedule_create(body: ScheduleIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    from ..services import temperature_whatsapp as twa

    _report_units(conn, principal, body.units)
    try:
        sid = twa.save_schedule(conn, principal, list(dict.fromkeys(body.units)), body.lang, body.model_dump(), now_ts())
    except twa.SendInvalid as e:
        raise _wa_error(e) from None
    audit(conn, actor=principal, action="infra.temperature.report.schedule", decision="allowed", resource_type="infra_temp_report_schedule", resource_id=sid)
    return next(s for s in twa.schedules(conn) if s["id"] == sid)


@router.delete(f"{API}/report/schedules/{{schedule_id}}", status_code=204)
def report_schedule_delete(schedule_id: str, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    if store.delete_report_schedule(conn, schedule_id) == 0:
        raise ApiError(404, "not_found", "התזמון לא נמצא.", details={"message_en": "The schedule was not found."})
    audit(conn, actor=principal, action="infra.temperature.report.schedule.delete", decision="allowed", resource_type="infra_temp_report_schedule", resource_id=schedule_id)


@router.get(f"{API}/events", **wire(W.TempEvents))
def events(unit: str | None = Query(None, max_length=64), kind: str | None = Query(None, pattern="^(temp|high|low|door|offline|defrost|ack|mute|act|predict|battery|frozen|recovery|duty|maint|escalate|ticket|health)$"),
           severity: str | None = Query(None, pattern="^(info|warning|alarm)$"), range: str = Query("24h", pattern="^(24h|7d|30d|custom)$"),  # noqa: A002
           start: str | None = Query(None, alias="from", max_length=40), end: str | None = Query(None, alias="to", max_length=40),
           limit: int = Query(200, ge=1, le=1000), offset: int = Query(0, ge=0),
           principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The alert log: every opening and closing of an alert, long door openings, defrost cycles, sensor outages, acknowledges and mutes."""
    rows_found, vis = _log_rows(conn, principal, unit, kind, severity, range, start, end)
    found = list(rows_found)
    page = found[offset:offset + limit]
    names = _user_names(conn, {r["ack_by"] or "" for r in page})
    rows = [_event_out(r, names) for r in page]
    for r in rows:
        u = vis.get(r["unit_id"])
        r["unit_name"] = u["name"] if u else ""
    return {"events": rows, "total": len(found)}


KIND_HE = {"high": "טמפרטורה מעל הטווח", "low": "טמפרטורה מתחת לטווח", "door": "דלת פתוחה", "offline": "חיישן לא מדווח", "defrost": "הפשרה", "ack": "אישור התראה", "mute": "השתקה",
           "predict": "חריגה צפויה", "battery": "סוללת חיישן חלשה", "frozen": "ערך קפוא בחיישן", "recovery": "התאוששות איטית אחרי דלת", "duty": "זמן פעולת מדחס עולה",
           "maint": "חלון תחזוקה", "escalate": "הסלמת אזעקה", "ticket": "קריאת שירות נפתחה"}
KIND_EN = {"high": "Above range", "low": "Below range", "door": "Door open", "offline": "Sensor not reporting", "defrost": "Defrost", "ack": "Acknowledged", "mute": "Muted",
           "predict": "Predicted excursion", "battery": "Sensor battery low", "frozen": "Frozen sensor value", "recovery": "Slow recovery after the door",
           "duty": "Compressor run time rising", "maint": "Maintenance window", "escalate": "Alarm escalated", "ticket": "Service ticket opened"}
SEV_HE = {"info": "מידע", "warning": "אזהרה", "alarm": "אזעקה"}


@router.get(f"{API}/events.csv")
def events_csv(request: Request, unit: str | None = Query(None, max_length=64), kind: str | None = Query(None, pattern="^(temp|high|low|door|offline|defrost|ack|mute|act|predict|battery|frozen|recovery|duty|maint|escalate|ticket|health)$"),
               severity: str | None = Query(None, pattern="^(info|warning|alarm)$"), range: str = Query("24h", pattern="^(24h|7d|30d|custom)$"),  # noqa: A002
               start: str | None = Query(None, alias="from", max_length=40), end: str | None = Query(None, alias="to", max_length=40),
               lang: str = Query("he", pattern="^(he|en)$"),
               principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The same log as CSV (UTF-8 with BOM for spreadsheet programs; local times of the installation zone plus the UTC instant): every row of the
    filter (EXPORTS-CUT-SILENT-2820)."""
    found, vis = _log_rows(conn, principal, unit, kind, severity, range, start, end)
    names: dict[str, str] = {}
    tz = t.site_zone(conn)
    he = lang == "he"
    head = (["זמן מקומי", "UTC", "יחידה", "אירוע", "חומרה", "ערך", "סף", "קיצון", "משך (דק׳)", "סטטוס", "אושר על ידי"] if he else
               ["Local time", "UTC", "Unit", "Event", "Severity", "Value", "Threshold", "Peak", "Duration (min)", "Status", "Acknowledged by"])
    now = now_ts()

    def loc(iso: str | None) -> str:
        if not iso:
            return ""
        return dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(tz).strftime("%Y-%m-%d %H:%M")

    def line(r: dict[str, Any]) -> list[Any]:
        st = rt._ts(r["started_at"]) or now
        en = rt._ts(r["ended_at"]) if r["ended_at"] else now
        dur = "" if r["kind"] in ("ack", "mute", "escalate", "ticket") else str(round((en - st) / 60))
        u = vis.get(r["unit_id"])
        return [loc(r["started_at"]), r["started_at"], csv_cell(u["name"] if u else ""), (KIND_HE if he else KIND_EN).get(r["kind"], r["kind"]),
                    SEV_HE.get(r["severity"], r["severity"]) if he else r["severity"], "" if r["value"] is None else f"{r['value']:.1f}",
                    "" if r["threshold"] is None else f"{r['threshold']:.1f}", "" if r["peak"] is None else f"{r['peak']:.1f}", dur,
                    ("פתוח" if he else "open") if not r["ended_at"] else ("נסגר" if he else "closed"), csv_cell(r["ack_by_name"] or "")]

    def rows() -> Iterator[list[Any]]:
        yield head
        for r in found:
            if r["ack_by"] and r["ack_by"] not in names:
                names.update({r["ack_by"]: "", **_user_names(conn, {r["ack_by"]})})
            yield line(_event_out(r, names))

    with csv_file.turn(principal):
        f, count = csv_file.written(rows())
    audit(conn, actor=principal, action="infra.temperature.events.export", decision="allowed", resource_type="infra_temp_unit", resource_id=unit, request_id=rid(request),
          details={"rows": count, "kind": kind, "severity": severity, "range": range, "lang": lang})
    stamp = dt.datetime.fromtimestamp(now, tz).strftime("%Y%m%d-%H%M")
    return csv_file.answer(f, count, f"temperature-log-{stamp}.csv")


# ---------------------------------------------------------------- manage (registered before /{unit_id})

@router.get(f"{API}/manage", **wire(W.TempManage))
def manage_list(principal: Principal = Depends(_manage_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    rows = t.units(conn)
    ents = t.entity_rows(conn, [x for r in rows for x in (r["temp_entity_id"], r["door_entity_id"], r["power_entity_id"])])
    items = []
    for r in rows:
        te, de, pe = ents.get(r["temp_entity_id"]), ents.get(r["door_entity_id"] or ""), ents.get(r["power_entity_id"] or "")
        items.append({"id": r["id"], "name": r["name"], "kind": r["kind"], "area_id": r["area_id"], "enabled": bool(r["enabled"]), "sort_order": r["sort_order"],
                      "revision": r["revision"], "temp_entity_id": r["temp_entity_id"], "temp_sensor_name": t.friendly(te, r["name"]), "temp_missing": te is None or bool(te["removed_at"]),
                      "door_entity_id": r["door_entity_id"], "door_sensor_name": t.friendly(de, r["name"]), "door_missing": bool(r["door_entity_id"]) and (de is None or bool(de["removed_at"])),
                      "door_invert": bool(r["door_invert"]), "low": r["low"], "high": r["high"], "band_mode": r["band_mode"],
                      "power_entity_id": r["power_entity_id"], "power_sensor_name": t.friendly(pe, r["name"]), "power_missing": bool(r["power_entity_id"]) and (pe is None or bool(pe["removed_at"])),
                      "source": "climate" if r["temp_entity_id"].startswith("climate.") else "sensor", "rules": t.overrides_of(r["rules_json"]), "recipients": t.recipients_of(r),
                      "defrost_mode": r["defrost_mode"], "defrost_windows": t.fixed_of(r)})
    return {"units": items, "defaults": t.load_defaults(conn), "rule_specs": {k: {"type": s[0], "min": s[2], "max": s[3]} for k, s in t.RULES.items()},
            "kinds": list(t.KINDS), "templates": {k: list(v) for k, v in t.TEMPLATES.items()},
            "areas": [{"area_id": a["area_id"], "name": a["name"], "floor_name": a["floor_name"]} for a in store.area_choices(conn)]}


@router.get(f"{API}/candidates", **wire(W.TempCandidates))
def candidates(kind: str = Query("temp", pattern="^(temp|door|power)$"), q: str = Query("", max_length=80), principal: Principal = Depends(_manage_ro),
               conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The sensors the setter may link (devices.read scope): numeric degree sensors for `temp`, binary sensors for `door` (door / opening /
    window classes first). Friendly name first; the id for the setter, who manages the module."""
    from ..services import ha_scope

    doms = ("sensor", "climate") if kind == "temp" else ("sensor",) if kind == "power" else ("binary_sensor",)
    rows = store.candidate_entities(conn, doms)
    if kind == "temp":
        rows = [r for r in rows if t.is_temperature_entity(r)]
    elif kind == "power":  # phase 3: a smart plug / current meter of the unit (read only)
        rows = [r for r in rows if t.is_power_entity(r)]
    items = []
    for r in rows:
        rd = t.reading_of(r) if kind == "temp" else None
        items.append({"entity_id": r["entity_id"], "name": t.friendly(r, " · ".join(x for x in (r["area_name"], r["device_class"] or r["domain"]) if x) or r["domain"]), "device_class": r["device_class"], "area_name": r["area_name"],
                      "group": ("climate" if r["domain"] == "climate" else "sensor") if kind == "temp" else "power" if kind == "power" else "door",
                      "value": rd["value"] if rd else None, "setpoint": rd["setpoint"] if rd else None, "hvac_mode": rd["hvac_mode"] if rd else None,
                      "state": (r["state"] if r["state"] in ("on", "off") else None) if kind == "door" else None,
                      "watts": t.power_of(r) if kind == "power" else None})
    if kind == "temp":
        items.sort(key=lambda i: (0 if i["group"] == "sensor" else 1, i["name"]))
    if kind == "door":
        pref = ("door", "opening", "window", "garage_door")
        items.sort(key=lambda i: (0 if i["device_class"] in pref else 1, i["name"]))
    items, _ = ha_scope.scoped_rows(conn, principal, ta.READ, items)
    needle = q.strip().casefold()
    if needle:
        items = [i for i in items if needle in i["name"].casefold() or needle in i["entity_id"].casefold() or needle in (i["area_name"] or "").casefold()]
    return {"items": items[:500]}


@router.get(f"{API}/settings", **wire(W.TempSettings))
def get_settings(principal: Principal = Depends(_manage_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The installation defaults of every rule (each unit may override any of them)."""
    r = store.settings_version(conn)
    return {"rules": t.load_defaults(conn), "code_defaults": t.code_defaults(), "row_version": r["row_version"] if r else 0,
            "rule_specs": {k: {"type": s[0], "min": s[2], "max": s[3], **({"choices": list(t.CHOICES[k])} if k in t.CHOICES else {})}
                           for k, s in {**t.RULES, **t.INSTALLATION}.items()},
            # UTIL-FOLLOWUPS-2580 (additive): the keys only the system administrator changes, and whether this caller may change them
            "configure_keys": sorted(t.CONFIGURE_KEYS), "can_configure": authorize(conn, principal, CONFIGURE, INSTALLATION).allowed}


@router.put(f"{API}/settings", **wire(W.TempSettings))
def put_settings(body: SettingsIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    r = store.settings_row(conn)
    cur_v = r["row_version"] if r else 0
    if body.row_version is not None and body.row_version != cur_v:
        raise ApiError(409, "revision_conflict", "ההגדרות השתנו בינתיים.", details={"row_version": cur_v, "message_en": "The settings were changed meanwhile."})
    try:
        new = t.validate_rules(body.rules, installation=True)
    except t.Invalid as e:
        raise _invalid(e) from None
    # UTIL-FOLLOWUPS-2580: a system-administrator key (the HACCP coverage threshold) changes only with system.configure - the audited 403
    # of `require`; a manager saving the other defaults sends it unchanged (or not at all) and is not refused
    before, defaults = t.load_defaults(conn), t.code_defaults()
    moved = {k: (before.get(k), new.get(k, defaults[k])) for k in t.CONFIGURE_KEYS if before.get(k) != new.get(k, defaults[k])}
    if moved:
        require(conn, principal, CONFIGURE, INSTALLATION)
    store.put_settings(conn, json.dumps(new), principal.user_id, now_iso())
    audit(conn, actor=principal, action="infra.temperature.settings.update", decision="allowed", resource_type="infra_temperature_settings", resource_id="settings",
          details={"keys": sorted(new), **({"configure": {k: {"from": a, "to": b} for k, (a, b) in sorted(moved.items())}} if moved else {})})
    return get_settings(principal, conn)


def _alerts_reader(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    if not authorize(conn, principal, MANAGE, INSTALLATION).allowed:
        require(conn, principal, CONFIGURE, INSTALLATION)
    return principal


def _alerts_writer(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    require(conn, principal, CONFIGURE, INSTALLATION)
    return principal


@router.get(f"{API}/alerts", **wire(W.TempAlertSettings))
def get_alerts(principal: Principal = Depends(_alerts_reader), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    from ..services import temperature_alerts

    return {**temperature_alerts.view(conn), "can_edit": authorize(conn, principal, CONFIGURE, INSTALLATION).allowed}


@router.put(f"{API}/alerts", **wire(W.TempAlertSettings))
def put_alerts(body: AlertsIn, principal: Principal = Depends(_alerts_writer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    from ..services import temperature_alerts

    try:
        out = temperature_alerts.save(conn, principal, body.model_dump(exclude_none=True))
    except temperature_alerts.AlertsInvalid as e:  # ADR-019 Step 1
        raise e.to_api_error(status=409 if e.code == "revision_conflict" else None, extra={"message_en": e.message_en}) from None
    return {**out, "can_edit": True}


def _validate_unit(conn: sqlite3.Connection, principal: Principal, body: UnitIn) -> dict[str, Any]:
    from ..services import ha_scope, temperature_alerts

    if body.area_id and not store.area_exists(conn, body.area_id):
        raise _err(422, "area_not_found", fields=["area_id"])
    if body.kind not in t.KINDS:
        raise ApiError(422, "validation", "סוג יחידה לא מוכר.", details={"fields": ["kind"], "message_en": "Unknown unit kind."})
    try:
        low, high = t.validate_band(body.low, body.high)
        rules = t.validate_rules(body.rules)
        mode, wins = t.validate_defrost(body.defrost_mode, [w.model_dump() for w in body.defrost_windows])
    except t.Invalid as e:
        raise _invalid(e) from None
    wide, floors = ha_scope.visible_floors(conn, principal, ta.READ)
    placed = None if wide else ha_scope.placements(conn)
    temp = body.temp_entity_id.strip()
    r = store.temp_entity(conn, temp)
    if r is None or not ha_scope.entity_visible(wide, floors, placed or {}, temp):
        raise _err(422, "sensor_not_found", fields=["temp_entity_id"])
    if not t.is_temperature_entity(r):
        raise _err(422, "not_temperature_sensor", fields=["temp_entity_id"])
    door = (body.door_entity_id or "").strip() or None
    if door:
        d = store.door_entity(conn, door)
        if d is None or not ha_scope.entity_visible(wide, floors, placed or {}, door):
            raise _err(422, "sensor_not_found", fields=["door_entity_id"])
        if d["domain"] != "binary_sensor":
            raise _err(422, "not_door_sensor", fields=["door_entity_id"])
    power = (body.power_entity_id or "").strip() or None
    if power:
        p = store.power_entity(conn, power)
        if p is None or not ha_scope.entity_visible(wide, floors, placed or {}, power):
            raise _err(422, "sensor_not_found", fields=["power_entity_id"])
        if not t.is_power_entity(p):
            raise _err(422, "not_power_sensor", fields=["power_entity_id"])
    if body.band_mode == "setpoint" and r["domain"] != "climate":
        raise ApiError(422, "validation", "טווח לפי נקודת היעד אפשרי רק ליחידת מיזוג.", details={"fields": ["band_mode"], "message_en": "A setpoint band needs a climate entity."})
    rec = None
    if body.recipients is not None:
        try:
            rec = temperature_alerts.validate_recipients(conn, body.recipients.model_dump(), "recipients")
        except temperature_alerts.AlertsInvalid as e:  # ADR-019 Step 1
            raise e.to_api_error(status=422, extra={"message_en": e.message_en}) from None
    return {"temp": temp, "door": door, "power": power, "low": low, "high": high, "rules": rules, "mode": mode, "wins": wins, "rec": rec}


def _name_taken(conn: sqlite3.Connection, name: str, except_id: str | None = None) -> bool:
    r = store.unit_by_name_key(conn, t.name_key(name))
    return r is not None and r["id"] != except_id


def _unit_row(conn: sqlite3.Connection, unit_id: str) -> sqlite3.Row:
    r = store.unit(conn, unit_id)
    if r is None:
        raise _err(404, "unit_not_found")
    return r


def _clean_name(name: str) -> str:
    n = " ".join(name.split())
    if not n:
        raise ApiError(422, "validation", "יש לתת שם.", details={"fields": ["name"], "message_en": "A name is required."})
    return n


def _manage_one(conn: sqlite3.Connection, principal: Principal, unit_id: str) -> dict[str, Any]:
    return next(u for u in manage_list(principal, conn)["units"] if u["id"] == unit_id)


@router.post(API, status_code=201, **wire(W.TempManagedUnit))
def create(body: UnitIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    name = _clean_name(body.name)
    v = _validate_unit(conn, principal, body)
    if _name_taken(conn, name):
        raise _err(409, "duplicate_name", fields=["name"])
    uid, at = new_id(), now_iso()
    nxt = store.next_sort_order(conn)
    store.insert_unit(conn, (uid, name, t.name_key(name), body.area_id or None, body.kind, v["temp"], v["door"], int(body.door_invert and bool(v["door"])), v["power"], v["low"], v["high"],
                             body.band_mode, json.dumps(v["rules"]), json.dumps(v["rec"]) if v["rec"] is not None else None, v["mode"], json.dumps(v["wins"]), nxt, int(body.enabled), at, at))
    audit(conn, actor=principal, action="infra.temperature.create", decision="allowed", resource_type="infra_temp_unit", resource_id=uid)
    return _manage_one(conn, principal, uid)


@router.put(f"{API}/order", **wire(W.TempManage))
def reorder(body: OrderIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    have = store.unit_ids(conn)
    if set(body.ids) != have or len(body.ids) != len(have):
        raise _err(422, "order_mismatch", fields=["ids"])
    store.reorder_units(conn, body.ids)
    audit(conn, actor=principal, action="infra.temperature.reorder", decision="allowed", resource_type="infra_temp_unit", details={"ids": body.ids})
    return manage_list(principal, conn)


@router.put(f"{API}/{{unit_id}}", **wire(W.TempManagedUnit))
def update(unit_id: str, body: UnitIn, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    cur = _unit_row(conn, unit_id)
    if body.revision is not None and body.revision != cur["revision"]:
        raise _err(409, "revision_conflict", revision=cur["revision"])
    name = _clean_name(body.name)
    v = _validate_unit(conn, principal, body)
    if _name_taken(conn, name, unit_id):
        raise _err(409, "duplicate_name", fields=["name"])
    ts = now_ts()
    if cur["temp_entity_id"] != v["temp"] or (cur["door_entity_id"] or None) != v["door"] or (cur["enabled"] and not body.enabled):
        rt.close_all(conn, cur, ts, "changed")  # a different sensor: the open conditions were about the old one
    if cur["temp_entity_id"] != v["temp"]:
        store.forget_learned_windows(conn, unit_id)
    if (cur["power_entity_id"] or None) != v["power"]:
        store.forget_insights(conn, unit_id)  # the duty cycle was about the old power sensor
    store.update_unit(conn, (name, t.name_key(name), body.area_id or None, body.kind, v["temp"], v["door"], int(body.door_invert and bool(v["door"])), v["power"], v["low"], v["high"],
                             body.band_mode, json.dumps(v["rules"]), json.dumps(v["rec"]) if v["rec"] is not None else None, v["mode"], json.dumps(v["wins"]), int(body.enabled), now_iso(), unit_id))
    audit(conn, actor=principal, action="infra.temperature.update", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id)
    return _manage_one(conn, principal, unit_id)


@router.delete(f"{API}/{{unit_id}}", status_code=204)
def delete(unit_id: str, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    u = _unit_row(conn, unit_id)
    rt.close_all(conn, u, now_ts(), "removed")
    store.delete_unit(conn, unit_id)  # every table of store.UNIT_TABLES (phase 3 tables; the tickets themselves stay in the service module)
    audit(conn, actor=principal, action="infra.temperature.delete", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id)


# ---------------------------------------------------------------- learned defrost windows (manage)

@router.post(f"{API}/{{unit_id}}/defrost/{{start_min}}/{{decision}}", **wire(W.TempDefrostDecided))
def decide_window(unit_id: str, start_min: int, decision: Literal["confirm", "reject"], principal: Principal = Depends(_manage_w),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _unit_row(conn, unit_id)
    r = store.defrost_window_status(conn, unit_id, start_min)
    if r is None:
        raise _err(404, "window_not_found")
    store.decide_defrost_window(conn, unit_id, start_min, "confirmed" if decision == "confirm" else "rejected", principal.user_id, now_iso())
    audit(conn, actor=principal, action=f"infra.temperature.defrost.{decision}", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id,
          details={"start_min": start_min})
    return {"windows": [dict(x) for x in store.defrost_windows(conn, unit_id)]}


@router.delete(f"{API}/{{unit_id}}/defrost/learned", status_code=204)
def clear_learned(unit_id: str, principal: Principal = Depends(_manage_w), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    """Forgets every learned, confirmed and rejected window of the unit; the learner starts over (state `learning` until it has seen enough)."""
    _unit_row(conn, unit_id)
    store.clear_defrost(conn, unit_id)
    rt._LAST["learn"].pop(unit_id, None)
    audit(conn, actor=principal, action="infra.temperature.defrost.clear", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id)


# ---------------------------------------------------------------- operator acts (infra.temperature.ack)

@router.post(f"{API}/{{unit_id}}/ack", **wire(W.TempAcked))
def ack(unit_id: str, body: AckIn | None = None, principal: Principal = Depends(_ack_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Acknowledges the unit's open warnings and alarms (or one row): who and when go into the log; the notifications are acknowledged too
    (which stops the centre's escalation). The condition itself stays open until it ends."""
    from ..services import notify

    u, _d = _one_visible(conn, principal, unit_id)
    evs = [e for e in rt.open_events(conn, unit_id).values() if e["severity"] in ("warning", "alarm") and not e.get("ack_at")]
    if body and body.event_id:
        evs = [e for e in evs if e["id"] == body.event_id]
    if not evs:
        raise _err(409, "nothing_to_ack")
    at = _iso(now_ts())
    for e in evs:
        store.ack_event(conn, e["id"], principal.user_id, at)
        notify.ack_from_alert(conn, e.get("notification_id"), principal)
        if e.get("escalation_level"):
            rt.resolve_escalations(conn, u, e, now_ts())  # phase 3: an acknowledged alarm stops climbing and its steps end
    rt.log_act(conn, unit_id, "ack", at, principal.user_id, {"events": [e["id"] for e in evs]})
    audit(conn, actor=principal, action="infra.temperature.ack", decision="allowed", resource_type="infra_temp_unit", resource_id=u["id"])
    return {"acked": len(evs), "at": at}


@router.post(f"{API}/{{unit_id}}/mute", **wire(W.TempMuted))
def mute(unit_id: str, body: MuteIn, principal: Principal = Depends(_ack_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Mutes the unit's WARNING notifications for a while (or until the end of its next defrost window). Alarms are never muted (owner decision 2)."""
    u, _d = _one_visible(conn, principal, unit_id)
    ts = now_ts()
    if body.until_defrost_end:
        tz = t.site_zone(conn)
        wins = t.unit_windows(u, t.learned_of(conn, [unit_id]))
        cur = [b for a, b in t.window_intervals(wins, ts - 86400, ts + 2 * 86400, tz) if b > ts]
        if not cur:
            raise ApiError(422, "validation", "אין חלון הפשרה ליחידה.", details={"fields": ["until_defrost_end"], "message_en": "The unit has no defrost window."})
        until = min(cur)
    elif body.minutes:
        until = ts + body.minutes * 60
    else:
        raise ApiError(422, "validation", "יש לבחור משך.", details={"fields": ["minutes"], "message_en": "Choose a duration."})
    until_iso = _iso(until)
    store.mute_unit(conn, unit_id, until_iso, principal.user_id)
    rt.log_act(conn, unit_id, "mute", _iso(ts), principal.user_id, {"until": until_iso, "minutes": round((until - ts) / 60)})
    audit(conn, actor=principal, action="infra.temperature.mute", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id, details={"until": until_iso})
    return {"muted_until": until_iso}


@router.delete(f"{API}/{{unit_id}}/mute", **wire(W.TempMuted))
def unmute(unit_id: str, principal: Principal = Depends(_ack_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _one_visible(conn, principal, unit_id)
    store.unmute_unit(conn, unit_id)
    audit(conn, actor=principal, action="infra.temperature.unmute", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id)
    return {"muted_until": None}


# ---------------------------------------------------------------- phase 3: the maintenance window (idea 9) - infra.temperature.ack

@router.post(f"{API}/{{unit_id}}/maintenance", **wire(W.TempMaintenanceAnswer))
def maintenance_start(unit_id: str, body: MaintenanceIn, principal: Principal = Depends(_ack_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Puts the unit in maintenance (cleaning, restocking, a technician) for a while, with a reason and who: its WARNINGS are held and logged
    as held by maintenance; alarms still go out (saying the unit is in maintenance) unless `maintenance_includes_alarms` is on. Shown in the
    alert log and in the report with the name - never an anonymous silence."""
    u, _d = _one_visible(conn, principal, unit_id)
    rules = t.effective(t.load_defaults(conn), t.overrides_of(u["rules_json"]))
    reason = " ".join(body.reason.split())
    if not reason:
        raise _err(422, "maint_reason", fields=["reason"])
    if body.minutes > int(rules["maintenance_max_min"]):
        raise _err(422, "maint_too_long", fields=["minutes"], max=int(rules["maintenance_max_min"]))
    until = rt.start_maintenance(conn, u, now_ts(), body.minutes, reason, principal.user_id)
    audit(conn, actor=principal, action="infra.temperature.maintenance", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id,
          details={"minutes": body.minutes})
    return {"maintenance": {"until": until, "reason": reason, "by_name": _user_names(conn, {principal.user_id}).get(principal.user_id)}}


@router.delete(f"{API}/{{unit_id}}/maintenance", **wire(W.TempMaintenanceAnswer))
def maintenance_end(unit_id: str, principal: Principal = Depends(_ack_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    u, _d = _one_visible(conn, principal, unit_id)
    if not u["maint_until"] or u["maint_until"] <= _iso(now_ts()):
        raise _err(409, "not_in_maintenance")
    rt.end_maintenance(conn, u, now_ts(), by=principal.user_id, early=True)
    audit(conn, actor=principal, action="infra.temperature.maintenance.end", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id)
    return {"maintenance": None}


# ---------------------------------------------------------------- phase 3: a service ticket from a unit / an alert row (idea 11)

def _event_of(conn: sqlite3.Connection, unit_id: str, event_id: str | None, door_vis: bool) -> dict[str, Any] | None:
    if not event_id:
        return None
    r = store.unit_event(conn, unit_id, event_id)
    if r is None or r["kind"] in t.ACT_KINDS or (r["kind"] == "door" and not door_vis):
        raise _err(404, "event_not_found")
    return dict(r)


@router.get(f"{API}/{{unit_id}}/ticket/draft", **wire(W.TempTicketDraft))
def ticket_draft(unit_id: str, event_id: str | None = Query(None, max_length=64), lang: Literal["he", "en"] = "he",
                 principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The prefilled ticket (title, description) and the departments the caller may open it in - the dialog's content. Nothing is written."""
    from ..services import temperature_tickets as ttk
    from ..services.tickets import access as taccess
    from ..services.tickets import store as tstore

    u, door_vis = _one_visible(conn, principal, unit_id)
    if not taccess.module_on(conn):
        raise _err(409, "tickets_unavailable")
    ev = _event_of(conn, unit_id, event_id, door_vis)
    viewer = taccess.Viewer(conn, principal)
    depts = [{"id": d["id"], "name": d["name"]} for d in tstore.departments(conn, include_inactive=False) if viewer.can_create_in(d)]
    pref = t.load_defaults(conn).get("ticket_department_id") or None
    return {**ttk.draft(conn, u, ev, lang, now_ts(), door_visible=door_vis), "departments": depts,
            "department_id": pref if any(d["id"] == pref for d in depts) else (depts[0]["id"] if len(depts) == 1 else None),
            "attach_chart": bool(t.load_defaults(conn).get("ticket_attach_chart", True))}


@router.post(f"{API}/{{unit_id}}/ticket", status_code=201, **wire(W.TempTicketOpened))
def ticket_open(unit_id: str, body: TicketIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Opens a service ticket from the unit (or one of its alert rows) as the caller - the service module's own creation path and rules."""
    from ..auth import settings_of
    from ..services import temperature_tickets as ttk

    u, door_vis = _one_visible(conn, principal, unit_id)
    ev = _event_of(conn, unit_id, body.event_id, door_vis)
    try:
        data_dir = settings_of(request).data_dir
    except Exception:  # noqa: BLE001 - no data directory = no picture; the ticket still opens
        data_dir = None
    out = ttk.open_ticket(conn, principal, u, ev, body.model_dump(), data_dir, now_ts(), door_visible=door_vis)
    audit(conn, actor=principal, action="infra.temperature.ticket", decision="allowed", resource_type="infra_temp_unit", resource_id=unit_id,
          details={"ticket_id": out["ticket_id"], "result": out["result"], "event": bool(ev)})
    return out


# ---------------------------------------------------------------- TEMPEXPLAIN093-295: why did it warm (rule-based, read-only)

@router.get(f"{API}/{{unit_id}}/explain", **wire(W.TempExplanation))
def explain(unit_id: str, event_id: str | None = Query(None, max_length=64), at: str | None = Query(None, max_length=40),
            principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Why an excursion happened: the factors found in the stored signals around it (door, defrost, mains outage, compressor, data gap, spike,
    neighbouring units, maintenance, a climate unit's mode / setpoint), each with its evidence and a score. `event_id` = a high / low row of
    the alert log; `at` = a moment (ISO; the excursion in force then, else the moment itself). Nothing is written; no external model."""
    from ..services import temperature_explain as tx

    u, door_vis = _one_visible(conn, principal, unit_id)
    if not t.load_defaults(conn).get("explain_enabled", True):
        raise _err(409, "explain_off")
    ts = now_ts()
    ev = None
    at_ts = None
    if event_id:
        ev = store.unit_event(conn, unit_id, event_id)
        if ev is None or ev["kind"] not in tx.EXPLAIN_KINDS:
            raise _err(404, "event_not_found")
    elif at:
        at_ts = rt._ts(_in_zone(at, t.site_zone(conn)))
        if at_ts is None or at_ts > ts:
            raise ApiError(422, "validation", "מועד לא תקין.", details={"fields": ["at"], "message_en": "Invalid moment."})
        ev = tx.find_event(conn, unit_id, at_ts)
    else:
        raise ApiError(422, "validation", "יש לבחור חריגה או מועד.", details={"fields": ["event_id", "at"], "message_en": "Pick an excursion or a moment."})
    others = [x for x, _d in _visible(conn, principal) if x["id"] != unit_id]
    return tx.explain_unit(conn, u, event=ev, at_ts=at_ts, now_ts=ts, door_visible=door_vis, neighbor_units=others)


# ---------------------------------------------------------------- one unit (registered last)

@router.get(f"{API}/{{unit_id}}/history", **wire(W.TempHistory))
def history(unit_id: str, range: str = Query("24h", pattern="^(24h|7d|30d|custom)$"), start: str | None = Query(None, alias="from", max_length=40),  # noqa: A002
            end: str | None = Query(None, alias="to", max_length=40), points: int = Query(600, ge=50, le=t.MAX_POINTS),
            principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The chart of one unit: points [ts, avg, min, max, defrost], door openings, defrost windows and the statistics of the range."""
    u, door_vis = _one_visible(conn, principal, unit_id)
    ts = now_ts()
    try:
        lo, hi = t.parse_range(range, start, end, ts)
    except ValueError as e:
        raise ApiError(422, "validation", "טווח לא תקין.", details={"fields": [str(e)], "message_en": "Invalid range."}) from None
    rules = t.effective(t.load_defaults(conn), t.overrides_of(u["rules_json"]))
    tz = t.site_zone(conn)
    wins = t.unit_windows(u, t.learned_of(conn, [unit_id]))
    s = t.series(conn, unit_id, lo, hi, ts, max_points=points)
    st = t.stats(conn, u, rules, lo, hi, ts)
    if not door_vis:
        st.update(door_opens=0, door_total_min=0, door_longest_min=0)
    return {**s, "low": u["low"], "high": u["high"], "doors": t.door_intervals(conn, unit_id, lo, hi, ts) if door_vis else [],
            "defrost": [[int(a), int(b)] for a, b in t.window_intervals(wins, lo, hi, tz)], "stats": st, "zone": str(tz)}


@router.get(f"{API}/{{unit_id}}", **wire(W.TempUnit))
def get_one(unit_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    u, d = _one_visible(conn, principal, unit_id)
    ctx = _Ctx(conn, now_ts(), principal)
    ents = t.entity_rows(conn, [u["temp_entity_id"], u["door_entity_id"] or "", u["power_entity_id"] or ""])
    return _unit_out(ctx, u, d, ents, spark=True, manage=authorize(conn, principal, MANAGE, INSTALLATION).allowed)
