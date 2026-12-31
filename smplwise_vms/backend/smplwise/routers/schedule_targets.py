"""SCHEDULE-AREA-TARGET-2850: a schedule on a whole floor, sub-area or room - the places to choose from, the list before saving and the list of a
saved schedule. Saving goes through the schedules' own routes (routers/schedules.py, `draft.target`). Nothing here writes; the work is in
services/schedule_target_view.py and services/schedule_targets.py."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import Field

from ..auth import current_principal_ro, get_read_conn
from ..rbac import Principal
from ..services import schedule_target_view as tv
from ..services import schedule_view as view
from ..services.schedule_model import DraftTargetModel
from ..wire import schedule_targets as WM
from ..wire import wire
from ._common import raw_body as _raw_body
from .schedules import _Body, _bind, _check_viewer, _feature_or_409, _manager_gate, _manager, _out, _parse

router = APIRouter()


class TargetPreviewBody(_Body):
    target: DraftTargetModel
    schedule_id: str | None = Field(default=None, max_length=64)


def _ctx(request: Request, conn: sqlite3.Connection, principal: Principal) -> view.Ctx:
    _bind(request)
    ctx = view.Ctx(conn, principal)
    _feature_or_409(ctx)
    return ctx


@router.get("/schedules/targets/places", **wire(WM.ScheduleTargetPlaces))
def target_places(request: Request, principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The floors and rooms the caller may schedule, with the number of devices of each kind."""
    return _out(conn, principal, tv.places_payload(_ctx(request, conn, principal), principal))


@router.post("/schedules/targets/preview", **wire(WM.ScheduleTargetPreview))
def target_preview(request: Request, principal: Principal = Depends(_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Who a target would act for. A refusal is the one saving it would give."""
    body, _ = _parse(request, raw, TargetPreviewBody)
    return _out(conn, principal, tv.preview_payload(_ctx(request, conn, principal), principal, body.target.model_dump(), body.schedule_id))


@router.get("/schedules/{schedule_id}/target", **wire(WM.ScheduleTargetSaved))
def saved_target(request: Request, schedule_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The list of a saved schedule on a place, for whoever may see the schedule."""
    _check_viewer(conn, principal)
    return _out(conn, principal, tv.target_payload(_ctx(request, conn, principal), schedule_id))
