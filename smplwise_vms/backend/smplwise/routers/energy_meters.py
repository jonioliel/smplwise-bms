"""CR-023 P1 - electricity meters and readings API (`/api/v1/energy/...`). Binding contract:
docs/architecture/ELECTRICITY_INTERFACES.md section 3.

Routes: `GET candidates`, `GET / POST meters`, `GET / PATCH / DELETE meters/{id}`, `POST meters/{id}/replace`,
`GET meters/{id}/series`, `GET meters/{id}/readings`, `GET consumption`, `GET / PATCH settings`.

Permissions (owner decision: three electricity permissions): reads need `energy.view`; the registry, the candidates and the
operational settings need `energy.manage`; the retention values need `system.configure` and the backup switch
`backup.manage`. Every write route checks the permission on a read connection BEFORE the body is read (read_gate; the 403
is audited), then opens the write connection. No money in any of these routes. Nothing here calls the infrastructure:
validation reads the state mirror, readings come from energy.db."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from decimal import Decimal
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from ..audit import audit
from ..auth import current_principal, get_conn, get_read_conn, read_gate, settings_of
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize, effective_permissions, require
from ..services import account_span, building_filter, floor_sub_areas
from ..services import energy_billing as billing
from ..services import energy_calibration as ecal
from ..services import energy_meters as meters
from ..services import energy_meters_store as mstore
from ..services import energy_settings as es
from ..services import energy_store as st
from ..services import ha_history
from ..services import meter_connect as mc
from ..services import meter_gaps
from ..services import meter_history as mh
from ..services import meter_places as mp
from ..services import meter_ratio as mr
from ..services import meter_ratio_fix as ratio_fix
from ..services import meter_totals
from ..services.energy_provider import EnergyProvider, coverage_of
from ..services.exports import free_bytes
from ..services.timeutil import iso_from_epoch_or_none, parse_utc
from ..wire import energy_meters as W, wire
from ._common import is_json as _is_json, raw_body as _raw_body, rid as _rid
from ..error_text import tpl

router = APIRouter()
VIEW, MANAGE = es.VIEW, es.MANAGE
UTC = dt.timezone.utc
MAX_POINTS = 3000
STEP_S = {"15m": 900, "1h": 3600, "1d": 86400}


# ---------------------------------------------------------------- plumbing

class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _parse(request: Request, raw: bytes, model: type[BaseModel]) -> Any:
    if not _is_json(request.headers.get("content-type")):
        raise ApiError(415, "unsupported_media_type", "הבקשה חייבת להישלח כ־JSON (Content-Type: application/json).")
    try:
        data = json.loads(raw) if raw.strip() else {}
    except (ValueError, RecursionError):
        raise ApiError(422, "validation", "גוף הבקשה אינו JSON תקין.", details={"fields": ["body"]}) from None
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        fields = sorted({".".join(str(p) for p in err["loc"]) or "body" for err in exc.errors()})
        raise ApiError(422, "validation", "הבקשה אינה תקינה: " + ", ".join(fields), details={"fields": fields}) from None


_viewer = read_gate(lambda conn, principal: require(conn, principal, VIEW, INSTALLATION))
_manager = read_gate(lambda conn, principal: require(conn, principal, MANAGE, INSTALLATION))


def _settings_editor_check(conn: sqlite3.Connection, principal: Principal) -> None:
    """Any permission that may change at least one electricity setting; the audited 403 (energy.manage) otherwise."""
    perms = {s.permission for s in es.SPECS.values()}
    if not any(authorize(conn, principal, p, INSTALLATION).allowed for p in perms):
        require(conn, principal, MANAGE, INSTALLATION)


_settings_editor = read_gate(_settings_editor_check)


def _provider(request: Request, conn: sqlite3.Connection) -> EnergyProvider:
    return EnergyProvider(conn, st.store_for(settings_of(request)))


def _instant(value: str | None, name: str, default: dt.datetime | None = None) -> dt.datetime:
    if value is None:
        if default is None:
            raise ApiError(422, "validation", tpl("חסר {name}.", name=name), details={"fields": [name]})
        return default
    try:
        return parse_utc(value)
    except ValueError:
        raise ApiError(422, "validation", tpl("{name} חייב להיות זמן UTC (ISO 8601).", name=name), details={"fields": [name]}) from None


def _kwh(wh: int | None) -> float | None:
    return None if wh is None else round(wh / 1000.0, 3)


def _iso(value: dt.datetime | None) -> str | None:
    return None if value is None else value.astimezone(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _today_start(p: EnergyProvider, now: int) -> int:
    return st.day_bounds(st.local_date(now, p.tz), p.tz)[0]


def _month_start(p: EnergyProvider, now: int) -> int:
    return st.day_bounds(st.local_date(now, p.tz).replace(day=1), p.tz)[0]


def _used(p: EnergyProvider, rows: list[sqlite3.Row], now: int) -> dict[str, tuple[int | None, int | None]]:
    """{meter: (Wh today, Wh this month)}, read for all of them at once; a retired meter is not in it."""
    ids = [r["id"] for r in rows if r["status"] != "retired"]
    day, month, end = _today_start(p, now), _month_start(p, now), meter_totals.until(now)  # up to its last reading, as every sum is
    wh = iter(p.consumption_live_many([(i, start, end) for i in ids for start in (day, month)]))
    return {i: (next(wh), next(wh)) for i in ids}


def _meter_out(p: EnergyProvider, row: sqlite3.Row, status: Any, now: int, places: mp.Reader, used: dict[str, tuple[int | None, int | None]], accounts_count: int = 0) -> dict[str, Any]:
    today_wh, month_wh = used.get(row["id"], (None, None))
    seg = ecal.segment_at(p.segments(row["id"]), now)
    return {
        "id": row["id"], "display_name": row["display_name"], "source_kind": row["source_kind"], "source_ref": row["source_ref"], "unit": row["unit"],
        "device_id": row["device_id"], "device_name": row["device_name"], "entity_name": row["entity_name"],
        "area_id": row["eff_area_id"], "area_name": row["area_name"], "floor_id": row["floor_id"], "floor_name": row["floor_name"],
        "status": row["status"], "status_reason": row["status_reason"],
        "max_kw": row["max_kw"], "revision": row["revision"], "created_at": row["created_at"], "retired_at": row["retired_at"],
        "state": status.state, "last_report_at": _iso(status.last_report_at), "value_kwh": _kwh(status.last_value_wh), "today_kwh": _kwh(today_wh),
        "month_kwh": _kwh(month_wh), "accounts_count": accounts_count,
        # EL6: the calibration in force now (null = none); readings and kWh above are already on the physical meter's scale
        "calibration": None if not seg.calibrated else {"factor": ecal.factor_text(seg.factor), "offset_kwh": _kwh(seg.offset_wh), "effective_date": seg.effective_date},
        # METERS-EASY-CONNECT-2780: readings and kWh above already carry the ratio
        "ratio": row["ratio"], "main": bool(row["is_main"]), "place": places.out(row["place_floor_id"], row["place_unit_id"]),
        "stale_after_minutes": row["stale_after_minutes"],
        # METER-LEVEL-MEMORY-2800: what it measured above its limit, and a reading that waits for the next one
        "measured_kw": row["measured_kw"], "measured_at": row["measured_at"],
        "held": None if status.held is None else {"at": _iso(status.held[0]), "value_kwh": _kwh(status.held[1]), "until": _iso(status.waits_until)},
    }


def _epoch_out(p: EnergyProvider, meter_id: str, e: sqlite3.Row) -> dict[str, Any]:
    start = p.started_with(meter_id, e)
    return {"id": e["id"], "started_at": e["started_at"], "ended_at": e["ended_at"], "start_reading_kwh": _kwh(start),
            "end_reading_kwh": _kwh(e["end_reading_wh"]), "start_reading_wh": start, "end_reading_wh": e["end_reading_wh"],
            "reason": e["reason"], "note": e["note"]}


def _one(request: Request, conn: sqlite3.Connection, principal: Principal, meter_id: str, *, detail: bool = False) -> dict[str, Any]:
    p = _provider(request, conn)
    row = meters.require(conn, meter_id)
    now = p.now()
    accounts = meters.accounts_using(conn, meter_id)
    out = _meter_out(p, row, p.statuses([meter_id])[meter_id], now, mp.Reader(conn, principal), _used(p, [row], now), len(accounts))
    if detail:
        out["epochs"] = [_epoch_out(p, meter_id, e) for e in meters.epochs(conn, meter_id)]
        out["used_in"] = accounts
        out["new_meter_kwh"] = _new_meter_kwh(p, conn, row, now)
    return out


# ---------------------------------------------------------------- candidates and meters

@router.get("/energy/candidates", **wire(W.EnergyCandidateList))
def list_candidates(q: str | None = Query(None, max_length=80), area_id: str | None = Query(None, max_length=80), include_rejected: bool = Query(True),
                    limit: int = Query(50, ge=1, le=200), principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Infrastructure sensors that could be electricity meters, with the kWh/kW verdict (energy.manage)."""
    return {"items": meters.candidates(conn, q, area_id, include_rejected, limit)}


@router.get("/energy/meters", **wire(W.EnergyMeterList))
def list_meters(request: Request, include_retired: bool = Query(False), building: str | None = Query(None, max_length=120),
                principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Electricity meters with their status (reporting / not reporting / paused), current value and today's kWh (energy.view).
    MULTI-BUILDING-NEXT-2500: on a multi-building site (the switch and the filter setting on) each meter names the buildings its area
    serves and `building` narrows the list to one building's meters (services/building_filter; display only, never widens)."""
    p = _provider(request, conn)
    rows = meters.list_rows(conn, include_retired)
    ids = [r["id"] for r in rows]
    statuses = p.statuses(ids)
    counts = meters.accounts_counts(conn, ids)
    now, places = p.now(), mp.Reader(conn, principal)
    used, names = _used(p, rows, now), floor_sub_areas.Names(conn, principal, es.VIEW)
    out: dict[str, Any] = {"items": [{**_meter_out(p, r, statuses[r["id"]], now, places, used, counts[r["id"]]), **names.beside(r["eff_area_id"])} for r in rows], "stale_after_minutes": int(es.value(conn, "energy.stale_after_minutes"))}
    bf = building_filter.prepare(conn, building)
    if bf is not None:
        building_filter.apply(bf, out["items"], [bf.place(areas=[m["area_id"]], floors=[(m["place"] or {}).get("floor_id")]) for m in out["items"]], out, "items")
    return out


@router.get("/energy/meters/{meter_id}", **wire(W.EnergyMeter))
def get_meter(meter_id: str, request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One meter with its counter lives (epochs) and the accounts that use it (energy.view)."""
    return _one(request, conn, principal, meter_id, detail=True)


class MeterCreate(_Body):
    source_ref: str = Field(min_length=3, max_length=255, pattern=r"^[a-z_][a-z0-9_]*\.[A-Za-z0-9_]+$")
    display_name: str | None = Field(None, max_length=120)
    area_id: str | None = Field(None, max_length=80)
    max_kw: float | None = Field(None, gt=0, le=10000)


@router.post("/energy/meters", status_code=201, **wire(W.EnergyMeter))
def create_meter(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Register an infrastructure sensor as an electricity meter; the server repeats the kWh validation (energy.manage)."""
    body: MeterCreate = _parse(request, raw, MeterCreate)
    require(conn, principal, MANAGE, INSTALLATION)
    try:
        mid, verdict = meters.create(conn, source_ref=body.source_ref, display_name=body.display_name, area_id=body.area_id, max_kw=body.max_kw, actor=principal.user_id)
    except ApiError as exc:
        audit(conn, actor=principal, action="energy.meter.create", decision="refused", resource_type="energy_meter", resource_id=None, reason=exc.code, request_id=_rid(request))
        raise
    audit(conn, actor=principal, action="energy.meter.create", decision="allowed", resource_type="energy_meter", resource_id=mid, request_id=_rid(request),
          details={"unit": verdict.unit, "verdict": verdict.code})
    out = _one(request, conn, principal, mid, detail=True)
    out["warning"] = verdict.message if verdict.verdict == "warning" else None
    return out


class MeterPatch(_Body):
    revision: int = Field(ge=1)
    display_name: str | None = Field(None, max_length=120)
    area_id: str | None = Field(None, max_length=80)
    max_kw: float | None = Field(None, gt=0, le=10000)
    status: Literal["active", "paused"] | None = None
    # METERS-EASY-CONNECT-2780: a main / feeder meter; the place (the two together: a floor alone = a shared meter, both null = none)
    main: bool | None = None
    floor_id: str | None = Field(None, max_length=80)
    unit_id: str | None = Field(None, max_length=80)
    # METER-SETTINGS-2790: the meter's own time until it is not reporting; null = as all the meters
    stale_after_minutes: int | None = Field(None, ge=es.OWN_STALE_RANGE[0], le=es.OWN_STALE_RANGE[1])


@router.patch("/energy/meters/{meter_id}", **wire(W.EnergyMeter))
def patch_meter(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Rename, move to an area, change the plausibility cap, give a time of its own until it is not reporting, pause or resume (energy.manage; revision-checked)."""
    body: MeterPatch = _parse(request, raw, MeterPatch)
    require(conn, principal, MANAGE, INSTALLATION)
    fields = body.model_dump(exclude_unset=True)
    revision = fields.pop("revision")
    before = meters.require(conn, meter_id)
    fields = mp.patch(conn, principal, fields, before)
    if "main" in fields:
        fields["is_main"] = fields.pop("main")
    changed = meters.update(conn, meter_id, revision, fields)
    if changed:
        details: dict[str, Any] = {"fields": changed}
        if "display_name" in changed and before is not None:  # a meter's friendly name is not a secret; the audit trail shows old and new
            details["name_from"] = before["display_name"]
            details["name_to"] = meters.require(conn, meter_id)["display_name"]
        if "max_kw" in changed and before is not None:  # METER-LIMIT-FIELD-2800: it decides what is counted
            details.update(limit_from=before["max_kw"], limit_to=fields["max_kw"])
        audit(conn, actor=principal, action="energy.meter.update", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request),
              details=details)
    return _one(request, conn, principal, meter_id, detail=True)


@router.delete("/energy/meters/{meter_id}", **wire(W.EnergyMeter))
def retire_meter(meter_id: str, request: Request, revision: int = Query(ge=1), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Retire a meter (its data is kept); refused while an active account uses it (energy.manage)."""
    require(conn, principal, MANAGE, INSTALLATION)
    meters.retire(conn, meter_id, revision)
    audit(conn, actor=principal, action="energy.meter.retire", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request))
    return _one(request, conn, principal, meter_id, detail=True)


class MeterReplace(_Body):
    revision: int = Field(ge=1)
    at: str | None = Field(None, max_length=40)
    old_final_reading_kwh: float | None = Field(None, ge=0, le=1e9)
    new_start_reading_kwh: float | None = Field(None, ge=0, le=1e9)
    new_source_ref: str | None = Field(None, min_length=3, max_length=255, pattern=r"^[a-z_][a-z0-9_]*\.[A-Za-z0-9_]+$")
    ratio: float | None = Field(None, gt=0, le=10000)  # METERS-EASY-CONNECT-2780: the new meter's transformer ratio (none = as it was)
    note: str | None = Field(None, max_length=500)
    # FIX-UTIL3-2571 (review CU3-03): the replacement goes through although the preview warned (outlier / recent counter reset)
    confirm: bool = False
    seen: list[str] | None = Field(None, max_length=10)  # METER-REPLACE-REFUSED-READING-2810: the warnings that were shown; the confirmation is for them only


def _new_meter_kwh(p: EnergyProvider, conn: sqlite3.Connection, row: sqlite3.Row, now: int) -> float | None:
    """METER-REPLACE-START-2800: what the source shows now, on the face of the meter, once this meter cannot have reached it."""
    shown, line = None if row["status"] == "retired" else meters.shown_wh(conn, row["source_ref"]), mr.line(conn, row["id"])
    new = ecal.shows_new_meter(ecal.shown_primary(shown, line.counted), p.store.cursor_info([row["id"]]).get(row["id"]),
                               max_rate=line.counted_max_kw(float(row["max_kw"])), now=now)
    return _kwh(shown) if new else None


def _replace_prepare(request: Request, conn: sqlite3.Connection, meter_id: str, body: MeterReplace) -> tuple[dt.datetime, int | None, int, dict[str, Any], EnergyProvider]:
    now = dt.datetime.now(UTC).replace(microsecond=0)
    at = _instant(body.at, "at", now)
    if at > now + dt.timedelta(minutes=5):
        raise ApiError(422, "validation", "מועד ההחלפה בעתיד.", details={"fields": ["at"]})
    p = _provider(request, conn)
    row = meters.require(conn, meter_id)
    meters._check_revision(row, body.revision)  # a stale screen is told so first (the checks below read the current counter life)
    # METERS-EASY-CONNECT-2780: both readings are typed off the face of a meter; each is multiplied by the ratio of its own meter
    face_final = None if body.old_final_reading_kwh is None else int(round(body.old_final_reading_kwh * 1000))
    # METERS-RATIO-2790: with the ratio it had then - the replacement may be written down after a correction from a later date
    ratio_was = mr.line(conn, meter_id).at(int(at.timestamp()) - 1).ratio
    final_wh = None if face_final is None else ecal.primary_wh(face_final, ratio_was, "old_final_reading_kwh")
    ratio = mc.new_ratio(conn, row, body.new_source_ref, body.ratio)
    if body.new_start_reading_kwh is None:  # METER-REPLACE-START-2800: without it the first number the source sends is taken, and that may still be the old meter's
        raise ApiError(422, "start_reading_required", "צריך להזין את קריאת ההתחלה של המונה החדש.", details={"fields": ["new_start_reading_kwh"]})
    face_start = int(round(body.new_start_reading_kwh * 1000))
    start_wh = ecal.primary_wh(face_start, ratio, "new_start_reading_kwh")
    # FIX-UTIL3-2571 (CU3-03 / CU3-16): billed span, explicit instant before the latest reading, power cap, monotonic, daily-use judgement
    chk = ecal.replacement_checks(conn, p.store, p.tz, row, at=int(at.timestamp()), final_wh=final_wh, face_final=face_final,
                                  explicit_at=body.at is not None)
    chk["ratio_was"], chk["ratio"], chk["life"] = ratio_was, ratio, mr.next_life(conn, meter_id, ratio)
    chk["counter_start"] = start_wh if chk["life"][1] is None else ecal.primary_wh(face_start, chk["life"][1], "new_start_reading_kwh")
    # METERS-EASY-CONNECT-2780, METER-REPLACE-START-2800: and the start reading is judged by what the source shows now. The number of the old
    # meter is looked for on the scale of its counter, which is not its ratio once that was corrected (METERS-RATIO-2790)
    shown = meters.shown_wh(conn, body.new_source_ref or row["source_ref"])
    old = body.new_source_ref in (None, row["source_ref"]) and ecal.shows_old_meter(
        ecal.shown_primary(shown, mr.line(conn, meter_id).counted), p.store.cursor_info([meter_id]).get(meter_id), final=chk["counter_final"],
        max_rate=chk["max_kw"], now=int(now.timestamp()))
    chk["start"] = {**ecal.start_check(start_wh=start_wh, shown_wh=None if old else ecal.shown_primary(shown, ratio), slack=ecal.primary_wh(1000, ratio),
                                       plan=chk["plan"], at=int(at.timestamp()), now=int(now.timestamp())), "old": old}
    return at, final_wh, start_wh, chk, p


@router.post("/energy/meters/{meter_id}/replace/preview", **wire(W.EnergyReplacePreview))
def replace_preview(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                    conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """FIX-UTIL3-2571 (review CU3-03): what a replacement with this body would do - the consumption the typed final reading adds, the
    recent daily use it is judged against, what is not counted of it and the warnings that need `confirm` - without saving anything (energy.manage).
    The same refusals as the replacement itself (billed span, ...)."""
    body: MeterReplace = _parse(request, raw, MeterReplace)
    require(conn, principal, MANAGE, INSTALLATION)
    at, _final, _start, chk, _p = _replace_prepare(request, conn, meter_id, body)
    return ecal.replacement_preview(chk, at=int(at.timestamp()))


@router.post("/energy/meters/{meter_id}/replace", **wire(W.EnergyMeter))
def replace_meter(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Meter replacement or a new source sensor: closes the counter life and starts a new one (energy.manage). FIX-UTIL3-2571 (CU3-03):
    a final reading far above the recent daily use, or typed after a recent counter reset, needs `confirm` (409 `replacement_needs_confirm`
    with the preview), and so does one that will not be counted (warning `final_not_counted`: above the power cap, below the last reading, or after an
    unclear one); the final reading is kept in the meter's manual readings,
    where it can be undone within 24 hours while nothing billed depends on it."""
    body: MeterReplace = _parse(request, raw, MeterReplace)
    require(conn, principal, MANAGE, INSTALLATION)
    at, final_wh, start_wh, chk, p = _replace_prepare(request, conn, meter_id, body)
    at_s = int(at.timestamp())
    preview = ecal.replacement_preview(chk, at=at_s)
    if preview["needs_confirm"] and not ecal.confirmed(body, preview):
        if chk["plan"] is not None and chk["plan"].warnings == st.NOT_COUNTED:  # METER-REPLACE-REFUSED-READING-2810
            raise ApiError(409, "replacement_needs_confirm", "הקריאה הסופית לא תיספר. בדקו אותה ואשרו את ההחלפה במפורש.", details={"preview": preview})
        if chk["plan"] is None or not chk["plan"].warnings:
            raise ApiError(409, "replacement_needs_confirm", "קריאת ההתחלה רחוקה ממה שהמונה מראה עכשיו. בדקו אותה ואשרו את ההחלפה במפורש.", details={"preview": preview})
        raise ApiError(409, "replacement_needs_confirm", "הקריאה הסופית חריגה לעומת הצריכה בימים האחרונים. בדקו אותה ואשרו את ההחלפה במפורש.",
                       details={"preview": preview})
    at_iso = _iso(at)
    # EL6: the old meter's final reading is typed from the physical meter (kept so on the epoch); the store gets it on the counter's
    # own scale through the calibration in force just before the replacement. The new counter life starts uncalibrated.
    counter_final = chk["counter_final"]
    old = meters.require(conn, meter_id)
    epoch_id, reason = meters.replace(conn, meter_id, body.revision, at=at_iso, final_wh=final_wh, start_wh=start_wh, new_ref=body.new_source_ref,
                                      note=body.note, actor=principal.user_id, ratio=chk["ratio"], max_kw=mc.raised_limit(old, chk["ratio"]), life=chk["life"])
    if reason == "source_changed":
        mc.follow_device(conn, meter_id, str(body.new_source_ref))
    meter = meters.require(conn, meter_id)
    res = p.store.start_epoch(meter_id, at=at_s, epoch_id=epoch_id, tz=p.tz, final_wh=counter_final, start_wh=chk["counter_start"],
                              max_kw=chk["max_kw"], epoch_lo=chk["lo"])
    meters.set_before(conn, epoch_id, *res["before"])
    plan = res["plan"]
    reading_id = None
    if final_wh is not None:
        try:
            reading_id = ecal.record_replacement_final(conn, meter, chk, plan, at=at_s, final_wh=final_wh, typed=_typed(body.old_final_reading_kwh),
                                                       actor=principal.user_id, now=_now_s())
        except sqlite3.Error:
            if res["manual_wh"]:  # keep energy.db and the main database in step
                p.store.undo_epoch_final(meter_id, ts=at_s - 1, raw_wh=int(counter_final or 0), epoch_lo=chk["lo"], tz=p.tz)
            raise
    audit(conn, actor=principal, action="energy.meter.replace", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request),
          details={"reason": reason, "ratio": meter["ratio"], "ratio_before": chk["ratio_was"], "max_kw": meter["max_kw"], "max_kw_before": old["max_kw"], "manual_wh": res["manual_wh"], "typed_final": final_wh is not None, "typed_start": start_wh is not None,
                   "final_reading_id": reading_id, "final_effect": plan.reason if plan is not None else None,
                   "confirmed": [x["code"] for x in preview["warnings"]]})
    return _one(request, conn, principal, meter_id, detail=True)


def _typed(v: float | None) -> str:
    """The typed kWh as decimal text (the manual-reading log keeps what was typed)."""
    return "" if v is None else format(Decimal(repr(v)).normalize(), "f")


# ---------------------------------------------------------------- EL6: manual readings and calibration

class ManualReadingBody(_Body):
    read_at: str = Field(max_length=40)
    value: float | str = Field()
    unit: Literal["kWh", "Wh", "MWh"] = "kWh"
    note: str | None = Field(None, max_length=500)
    dry_run: bool = False
    corrected_bill: bool = False  # OPENING-READING-CORRECTED-2830: typed in the draft of a corrected bill, in place of the opening reading that is there


class CalibrationBody(_Body):
    effective_date: dt.date
    factor: float | str = "1"
    offset_kwh: float | str | None = None
    anchor_reading_id: str | None = Field(None, max_length=40)
    note: str | None = Field(None, max_length=500)
    dry_run: bool = False


class UndoBody(_Body):
    reason: str | None = Field(None, max_length=300)


def _now_s() -> int:
    return int(dt.datetime.now(UTC).timestamp())


def _log(request: Request, conn: sqlite3.Connection, meter_id: str) -> dict[str, Any]:
    p = _provider(request, conn)
    return ecal.meter_log(conn, p.store, p.tz, meters.require(conn, meter_id), now=_now_s())


@router.get("/energy/meters/{meter_id}/manual-readings", **wire(W.EnergyReadingLog))
def manual_log(meter_id: str, request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The meter's manual readings and calibrations (undone ones included, with who and when), the calibration in force, a suggested
    factor from two compared readings, and the first date a calibration may start (after the last issued bill) (energy.view)."""
    return _log(request, conn, meter_id)


@router.post("/energy/meters/{meter_id}/manual-readings", **wire(W.EnergyManualReadingSaved))
def add_manual_reading(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                       conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """A reading of the physical meter at an instant (energy.manage). Validated (not in the future, not before the meter, never lower
    than an earlier manual reading of the same counter, a known unit); `dry_run` answers what it would do without saving. It closes
    or re-splits a reporting gap when it can, else it is kept for comparison (`effect`, `effect_reason`, `message`). An opening reading of days
    that were billed counts while every bill of them is being corrected (services/opening_reading.py); `other_bill`: one that is not."""
    body: ManualReadingBody = _parse(request, raw, ManualReadingBody)
    require(conn, principal, MANAGE, INSTALLATION)
    at = _instant(body.read_at, "read_at")
    p = _provider(request, conn)
    meter = meters.require(conn, meter_id)
    named = authorize(conn, principal, es.BILLS, INSTALLATION).allowed
    try:
        out, look = ecal.save_reading(conn, p.store, p.tz, meter, read_at=int(at.timestamp()), value=body.value, unit=body.unit, note=body.note,
                                      actor=principal.user_id, now=_now_s(), dry_run=body.dry_run, correct=body.corrected_bill, named=named)
    except ApiError as exc:
        if not body.dry_run:
            audit(conn, actor=principal, action="energy.meter.manual_reading", decision="refused", resource_type="energy_meter", resource_id=meter_id,
                  reason=exc.code, request_id=_rid(request))
        raise
    explain = billing.read_settings(conn)["explain_unused_reading"]
    if body.dry_run:
        return {"dry_run": True, "reading": out, "explain": explain, "other_bill": look.other(named)}
    audit(conn, actor=principal, action="energy.meter.manual_reading", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request),
          details={"reading_id": out["id"], "read_at": out["read_at"], "value_wh": out["value_wh"], "unit": body.unit, "effect": out["effect"],
                   "effect_reason": out["effect_reason"], **({"replaced": look.gone} if look.gone else {})})
    return {"dry_run": False, "reading": out, "explain": explain, "other_bill": look.other(named), "log": _log(request, conn, meter_id)}


@router.post("/energy/meters/{meter_id}/manual-readings/{reading_id}/undo", **wire(W.EnergyReadingLog))
def undo_manual_reading(meter_id: str, reading_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                        conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Undo a manual reading within 24 hours of saving it, while no issued bill depends on it (energy.manage). It stays in the list,
    marked as undone."""
    body: UndoBody = _parse(request, raw, UndoBody)
    require(conn, principal, MANAGE, INSTALLATION)
    p = _provider(request, conn)
    meter = meters.require(conn, meter_id)
    try:
        r = ecal.undo_reading(conn, p.store, p.tz, meter, reading_id, reason=body.reason, actor=principal.user_id, now=_now_s())
    except ApiError as exc:
        audit(conn, actor=principal, action="energy.meter.manual_reading.undo", decision="refused", resource_type="energy_meter", resource_id=meter_id,
              reason=exc.code, request_id=_rid(request), details={"reading_id": reading_id})
        raise
    audit(conn, actor=principal, action="energy.meter.manual_reading.undo", decision="allowed", resource_type="energy_meter", resource_id=meter_id,
          request_id=_rid(request), details={"reading_id": reading_id, "effect": r["effect"], "read_at": r["read_at"]})
    return _log(request, conn, meter_id)


@router.post("/energy/meters/{meter_id}/calibrations", **wire(W.EnergyCalibrationSaved))
def add_calibration(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                    conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Calibrate the system counter against the physical meter from a date on (energy.manage): physical = factor x counter + offset.
    The offset comes from a manual reading (`anchor_reading_id`) or is typed. Starts after the previous calibration and after the
    last issued bill with the meter; history is never rewritten."""
    body: CalibrationBody = _parse(request, raw, CalibrationBody)
    require(conn, principal, MANAGE, INSTALLATION)
    p = _provider(request, conn)
    meter = meters.require(conn, meter_id)
    try:
        out = ecal.save_calibration(conn, p.store, p.tz, meter, effective_date=body.effective_date, factor=body.factor, offset_kwh=body.offset_kwh,
                                    anchor_reading_id=body.anchor_reading_id, note=body.note, actor=principal.user_id, now=_now_s(), dry_run=body.dry_run)
    except ApiError as exc:
        if not body.dry_run:
            audit(conn, actor=principal, action="energy.meter.calibrate", decision="refused", resource_type="energy_meter", resource_id=meter_id,
                  reason=exc.code, request_id=_rid(request))
        raise
    if body.dry_run:
        return {"dry_run": True, "calibration": out}
    audit(conn, actor=principal, action="energy.meter.calibrate", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request),
          details={"calibration_id": out["id"], "effective_date": out["effective_date"], "factor": out["factor"], "offset_wh": out["offset_wh"],
                   "anchor_reading_id": out["anchor_reading_id"]})
    return {"dry_run": False, "calibration": out, "log": _log(request, conn, meter_id)}


@router.post("/energy/meters/{meter_id}/calibrations/{calibration_id}/undo", **wire(W.EnergyReadingLog))
def undo_calibration(meter_id: str, calibration_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                     conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Undo a calibration within 24 hours of saving it, while no issued bill uses it (energy.manage)."""
    body: UndoBody = _parse(request, raw, UndoBody)
    require(conn, principal, MANAGE, INSTALLATION)
    meter = meters.require(conn, meter_id)
    try:
        ecal.undo_calibration(conn, meter, calibration_id, reason=body.reason, actor=principal.user_id, now=_now_s())
    except ApiError as exc:
        audit(conn, actor=principal, action="energy.meter.calibration.undo", decision="refused", resource_type="energy_meter", resource_id=meter_id,
              reason=exc.code, request_id=_rid(request), details={"calibration_id": calibration_id})
        raise
    audit(conn, actor=principal, action="energy.meter.calibration.undo", decision="allowed", resource_type="energy_meter", resource_id=meter_id,
          request_id=_rid(request), details={"calibration_id": calibration_id})
    return _log(request, conn, meter_id)


# ---------------------------------------------------------------- METERS-RATIO-2790: the transformer ratio of a meter that goes on counting

class RatioBody(_Body):
    revision: int = Field(ge=1)
    ratio: float = Field(gt=0, le=10000)
    effective_date: dt.date
    note: str | None = Field(None, max_length=500)
    dry_run: bool = False


@router.get("/energy/meters/{meter_id}/ratio", **wire(W.EnergyRatioLog))
def ratio_log(meter_id: str, request: Request, principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The transformer ratio of a meter, its corrections, and the first date it may be corrected from with the issued bills that hold it
    (energy.manage: it names bills and accounts)."""
    return ratio_fix.log(conn, _provider(request, conn), meters.require(conn, meter_id))


@router.post("/energy/meters/{meter_id}/ratio", **wire(W.EnergyRatioSaved))
def correct_ratio(meter_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Correct the transformer ratio of a meter that goes on counting, from a date on (energy.manage). `dry_run` answers what would change and
    saves nothing. Stored readings are not rewritten and an issued bill never changes: a date inside one is refused (409 `ratio_billed`, naming
    the bills). Open drafts from that date on are worked out again."""
    body: RatioBody = _parse(request, raw, RatioBody)
    require(conn, principal, MANAGE, INSTALLATION)
    p = _provider(request, conn)
    meter = meters.require(conn, meter_id)
    meters._check_revision(meter, body.revision)
    try:
        plan = ratio_fix.plan(conn, p, meter, ratio=body.ratio, day=body.effective_date)
    except ApiError as exc:
        if not body.dry_run:
            audit(conn, actor=principal, action="energy.meter.ratio", decision="refused", resource_type="energy_meter", resource_id=meter_id,
                  reason=exc.code, request_id=_rid(request))
        raise
    if body.dry_run:
        return {"dry_run": True, "preview": plan.preview}
    change_id = ratio_fix.save(conn, meter, plan, note=body.note, actor=principal.user_id)
    audit(conn, actor=principal, action="energy.meter.ratio", decision="allowed", resource_type="energy_meter", resource_id=meter_id, request_id=_rid(request),
          details={"change_id": change_id, **{k: plan.preview[k] for k in ("ratio", "ratio_before", "effective_date", "max_kw", "drafts", "before_kwh", "after_kwh")}})
    drafts = billing.recompute_meter_drafts(conn, _provider(request, conn), meter_id, body.effective_date, principal, _rid(request))
    return {"dry_run": False, "preview": plan.preview, "meter": _one(request, conn, principal, meter_id, detail=True), "drafts": drafts}


# ---------------------------------------------------------------- readings and consumption

def _range(frm: str | None, to: str | None, default_span: dt.timedelta) -> tuple[dt.datetime, dt.datetime]:
    end = _instant(to, "to", dt.datetime.now(UTC).replace(microsecond=0))
    start = _instant(frm, "from", end - default_span)
    if end <= start:
        raise ApiError(422, "validation", "טווח הזמן אינו תקין.", details={"fields": ["from", "to"]})
    return start, end


@router.get("/energy/meters/{meter_id}/series", **wire(W.EnergySeries))
def meter_series(meter_id: str, request: Request, frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40),
                 step: Literal["15m", "1h", "1d"] = Query("1h"), gaps: bool = Query(False), principal: Principal = Depends(_viewer),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Consumption series of one meter in kWh per 15 minutes, hour or local day (energy.view; at most 3000 points). `gaps`: with the days that are not what each used."""
    meters.require(conn, meter_id)
    p = _provider(request, conn)
    start, end = _range(frm, to, dt.timedelta(days=1 if step != "1d" else 31))
    found = meter_gaps.caught_up(p.store, meter_id, int(start.timestamp()), int(end.timestamp())) if gaps else []
    items: list[dict[str, Any]] = []
    if step == "1d":
        d0 = start.astimezone(p.tz).date()
        d1 = end.astimezone(p.tz).date()
        if st.day_bounds(d1, p.tz)[0] < int(end.timestamp()):
            d1 += dt.timedelta(days=1)
        if (d1 - d0).days > MAX_POINTS:
            raise ApiError(422, "range_too_large", "טווח הזמן ארוך מדי.")
        rows = p.daily_rows(meter_id, d0, d1)
        d = d0
        while d < d1:
            a, b = st.day_bounds(d, p.tz)
            r = rows.get(d)
            wh = r[0] if r and r[1] > 0 else None
            items.append({"start": _iso(dt.datetime.fromtimestamp(a, UTC)), "end": _iso(dt.datetime.fromtimestamp(b, UTC)), "date": d.isoformat(),
                          "wh": wh, "kwh": _kwh(wh), "coverage": coverage_of(r[1] if r else 0, b - a, wh), **meter_gaps.mark(found, a, b)})
            d += dt.timedelta(days=1)
    else:
        size = STEP_S[step]
        a = int(start.timestamp()) // size * size
        b = int(end.timestamp())
        if (b - a) / size > MAX_POINTS:
            raise ApiError(422, "range_too_large", "טווח הזמן ארוך מדי לרזולוציה הזו.")
        buckets = {bk: (wh, cov) for bk, wh, cov, _q in p.store.intervals(meter_id, a, b)}
        segs = p.segments(meter_id)
        t = a
        while t < b:
            wh_sum, cov_sum, any_row = Decimal(0), 0, False
            for bk in range(t, t + size, st.BUCKET_S):
                hit = buckets.get(bk)
                if hit is not None:
                    any_row = True
                    wh_sum += ecal.quarter_energy(segs, bk, hit[0])  # EL6: the calibration factor of the quarter hour
                    cov_sum += hit[1]
            wh = ecal.round_int(wh_sum) if any_row and cov_sum > 0 else None
            items.append({"start": _iso(dt.datetime.fromtimestamp(t, UTC)), "end": _iso(dt.datetime.fromtimestamp(t + size, UTC)), "wh": wh, "kwh": _kwh(wh),
                          "coverage": coverage_of(cov_sum, size, wh)})
            t += size
    return {"meter_id": meter_id, "step": step, "unit": "kWh", "items": items, **({"gaps": meter_gaps.told(found, p.tz)} if gaps else {})}


@router.get("/energy/meters/{meter_id}/readings", **wire(W.EnergyReadings))
def meter_readings(meter_id: str, request: Request, frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40),
                   limit: int = Query(500, ge=1, le=5000), principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Raw cumulative readings of one meter (kept for the raw retention; energy.view)."""
    from ..services.energy_counter import flag_names

    meters.require(conn, meter_id)
    p = _provider(request, conn)
    start, end = _range(frm, to, dt.timedelta(days=1))
    rows = p.store.readings(meter_id, int(start.timestamp()), int(end.timestamp()), limit + 1)
    items = [{"at": _iso(dt.datetime.fromtimestamp(ts, UTC)), "wh": v, "kwh": _kwh(v), "flags": flag_names(f)} for ts, v, f in rows[:limit]]
    return {"meter_id": meter_id, "items": items, "truncated": len(rows) > limit}


@router.get("/energy/consumption", **wire(W.EnergyConsumption))
def consumption(request: Request, meter_ids: str = Query(min_length=1, max_length=2000), frm: str = Query(alias="from", max_length=40), to: str = Query(max_length=40),
                principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """kWh of each meter between two instants, allocated by time, with coverage and the last report (energy.view)."""
    ids = [m for m in dict.fromkeys(x.strip() for x in meter_ids.split(",")) if m]
    if not ids or len(ids) > 50:
        raise ApiError(422, "validation", "רשימת המונים אינה תקינה (עד 50).", details={"fields": ["meter_ids"]})
    start, end = _range(frm, to, dt.timedelta(days=1))
    p = _provider(request, conn)
    for m in ids:
        meters.require(conn, m)
    statuses = p.statuses(ids)
    items = []
    try:
        used = p.consumption_many(ids, start, end)
    except ValueError:
        raise ApiError(422, "validation", "מחוץ לתקופת נתוני הרבע שעה אפשר לשאול רק מחצות לחצות.", details={"fields": ["from", "to"]}) from None
    for m, c in used.items():
        items.append({"meter_id": m, "wh": c.wh, "kwh": _kwh(c.wh), "coverage": c.coverage, "covered_seconds": c.covered_seconds, "total_seconds": c.total_seconds,
                      "source": c.source, "last_report_at": _iso(statuses[m].last_report_at), "state": statuses[m].state,
                      "events": [{"at": _iso(e.at), "kind": e.kind} for e in c.events]})
    return {"from": _iso(start), "to": _iso(end), "items": items}


# ---------------------------------------------------------------- settings

def _settings_out(request: Request, conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    perms = set(effective_permissions(conn, principal, INSTALLATION))
    vals = es.values(conn, perms | {VIEW})
    store = st.store_for(settings_of(request))
    counts = store.counts()
    n_meters = mstore.live_meter_count(conn)
    est = es.estimate(n_meters, int(vals["energy.raw_retention_days"]), int(vals["energy.interval_retention_months"]), int(vals["energy.bill_retention_years"]))
    kept, measure_bytes, first = mh.asked(settings_of(request), lambda h: (h.held(), h.file_bytes(), h.oldest()) if h else ({"detail": 0, "hours": 0}, 0, {}))  # METER-CONTROL-SERVER-2780
    taken = mh.estimate(n_meters, int(vals["energy.measure_detail_days"]), int(vals["energy.measure_summary_months"]))
    est = {**est, **taken, "total_bytes": est["total_bytes"] + sum(taken.values())}
    # METER-SETTINGS-2790: the oldest of each kind, so the page can say what a shorter time deletes
    old, bills, tz = store.oldest(), mstore.oldest_bills(conn), _provider(request, conn).tz
    days = [d for d in (old["daily"], bills["bills"]) if d]
    at = {"raw": old["readings"], "intervals": old["intervals"], "daily": st.day_bounds(dt.date.fromisoformat(min(days)), tz)[0] if days else None,
          "measure_detail": first.get("detail"), "measure_summary": first.get("hours")}
    storage = {"energy_db_bytes": store.file_bytes(), "measure_db_bytes": measure_bytes, "disk_free_bytes": free_bytes(settings_of(request)),
               "state_history": ha_history.meters_estimate(conn), "split_days": len(account_span.split_days(conn, "energy", tz)), "classes": {
        "measure_detail": {"rows": kept["detail"], "bytes_estimate": kept["detail"] * mh.DETAIL_ROW_BYTES},
        "measure_summary": {"rows": kept["hours"], "bytes_estimate": kept["hours"] * mh.HOUR_ROW_BYTES},
        "raw": {"rows": counts["readings"], "bytes_estimate": counts["readings"] * es.RAW_ROW_BYTES},
        "intervals": {"rows": counts["intervals"], "bytes_estimate": counts["intervals"] * es.INTERVAL_ROW_BYTES},
        "daily": {"rows": counts["daily"], "bytes_estimate": counts["daily"] * es.DAILY_ROW_BYTES},
        "drafts": {**mstore.draft_usage(conn), "oldest_at": bills["drafts"]}}, "estimate": est}
    for name, ts in at.items():
        storage["classes"][name]["oldest_at"] = None if ts is None else iso_from_epoch_or_none(ts)
    editable = {k: s.permission in perms for k, s in es.SPECS.items() if k in vals}
    return {"values": vals, "editable": editable, "ranges": {k: v for k, v in es.ranges().items() if k in vals}, "storage": storage}


@router.get("/energy/settings", **wire(W.EnergySettings))
def get_settings(request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Electricity settings: retention values with the storage estimate, the not-reporting threshold (energy.view)."""
    return _settings_out(request, conn, principal)


@router.patch("/energy/settings", **wire(W.EnergySettings))
def patch_settings(request: Request, principal: Principal = Depends(_settings_editor), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Change electricity settings; each key is checked against its own permission (retention: system.configure)."""
    if not _is_json(request.headers.get("content-type")):
        raise ApiError(415, "unsupported_media_type", "הבקשה חייבת להישלח כ־JSON (Content-Type: application/json).")
    try:
        data = json.loads(raw) if raw.strip() else {}
    except (ValueError, RecursionError):
        raise ApiError(422, "validation", "גוף הבקשה אינו JSON תקין.", details={"fields": ["body"]}) from None
    if not isinstance(data, dict) or not data or len(data) > 50:
        raise ApiError(422, "validation", "יש לשלוח אובייקט של הגדרות.", details={"fields": ["body"]})
    changes: dict[str, str] = {}
    for key, value in data.items():
        text = es.validate(str(key), value)
        require(conn, principal, es.SPECS[key].permission, INSTALLATION)
        changes[key] = text
    before = es.values(conn)
    es.store(conn, changes)
    after = es.values(conn)
    changed = sorted(k for k in changes if before.get(k) != after.get(k))
    if changed:
        audit(conn, actor=principal, action="energy.settings.update", decision="allowed", resource_type="settings", resource_id="energy", request_id=_rid(request),
              details={"keys": changed})
    return _settings_out(request, conn, principal)
