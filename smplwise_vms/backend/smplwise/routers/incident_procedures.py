"""ALARM-PROCEDURE-2660: the operator's alarm procedure, stage 1 (services/incident_procedures.py is the model).

Procedure templates - available while the live incident module is off too, so an administrator can prepare them first:
* `GET    /incident-procedures`                 every procedure (built-ins in type order, then custom ones), the types, the limits;
                                                system.configure (installation) or events.ack anywhere (the page's "change procedure"
                                                list); `can_edit` = system.configure
* `POST   /incident-procedures`                 a custom procedure; system.configure; audited
* `PUT    /incident-procedures/{id}`            edit (a built-in's first edit stores its override); `revision` must match (409); audited
* `DELETE /incident-procedures/{id}?revision=`  a custom procedure goes, an edited built-in goes back to its default; audited

One incident - 404 `feature_disabled` while the module (`incident.enabled`) or the procedures (`incident.procedures.enabled`) are off;
events.read at the incident's floor to read, events.ack there to act (the audited 403 of the incidents router otherwise):
* `GET  /incidents/{id}/assignees`               who the incident may be assigned to (active, events.ack at that floor)
* `POST /incidents/{id}/assign`                  {user_id | null}: assign, reassign or unassign; audited
* `POST /incidents/{id}/procedure`               {procedure_id}: replace the checklist (the steps ticked so far stay in the chain); audited
* `POST /incidents/{id}/procedure/steps/{step}`  {done}: tick or untick one step (who and when are stored); audited

Read-only towards the building: no route here operates a door, an alarm panel, a camera or the home system."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, permissions_anywhere, require
from ..services import default_names as dn
from ..services import incident_procedures as procs
from ..services import incidents as svc
from ..services.page_sources import refuse
from ..wire import incident_procedures as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()

CONFIGURE = "system.configure"
READ, ACK = "events.read", "events.ack"
PROC_ID = r"^(builtin:[a-z_]{1,32}|[A-Za-z0-9_-]{1,64})$"


# ---------------------------------------------------------------- request bodies (the shapes; services/incident_procedures.normalize
# holds the rules across fields)

class ContactIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default="", max_length=procs.CONTACT_NAME_MAX)
    phone: str = Field(default="", max_length=procs.PHONE_MAX, pattern=r"^[0-9+*#() -]*$")
    ref: str | None = Field(default=None, max_length=procs.REF_MAX)


class StepIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str | None = Field(default=None, pattern=r"^[a-z0-9][a-z0-9_-]{0,23}$")
    kind: Literal["check", "call"] = "check"
    required: bool = True
    text: str = Field(max_length=procs.STEP_TEXT_MAX)
    hint: str = Field(default="", max_length=procs.HINT_MAX)
    contact: ContactIn | None = None


class ProcedureIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(max_length=procs.NAME_MAX)
    note: str = Field(default="", max_length=procs.NOTE_MAX)
    active: bool = True
    steps: list[StepIn] = Field(max_length=procs.MAX_STEPS)


class ProcedurePut(ProcedureIn):
    revision: int = Field(ge=0)


class AssignIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str | None = Field(min_length=1, max_length=64)  # null = nobody


class SetProcedureIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    procedure_id: str = Field(min_length=1, max_length=80, pattern=PROC_ID)
    # review M3: why the procedure is changed while required steps are open (required then, like the override of closing)
    reason: str | None = Field(default=None, max_length=procs.REASON_MAX)


class TickIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    done: bool


# ---------------------------------------------------------------- templates

def _limits() -> dict[str, int]:
    return {"max_steps": procs.MAX_STEPS, "max_custom": procs.MAX_CUSTOM, "name_max": procs.NAME_MAX, "text_max": procs.STEP_TEXT_MAX,
            "hint_max": procs.HINT_MAX, "note_max": procs.NOTE_MAX, "contact_name_max": procs.CONTACT_NAME_MAX, "phone_max": procs.PHONE_MAX}


def _not_found() -> ApiError:
    return ApiError(404, "procedure_not_found", "הנוהל לא נמצא.")


@router.get("/incident-procedures", **wire(W.ProcedureList))
def list_procedures(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    can_edit = authorize(conn, principal, CONFIGURE, INSTALLATION).allowed
    if not can_edit and ACK not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, CONFIGURE, INSTALLATION)  # the audited 403: neither an administrator nor anyone who handles incidents
    lang = dn.lang_of(conn, principal)
    items = procs.list_procedures(conn, lang)
    if not can_edit:  # review L8: which emergency contact a step was copied from is the editors' business
        for p in items:
            for st in p["steps"]:
                if st.get("contact"):
                    st["contact"] = {**st["contact"], "ref": None}
    return {"procedures": items, "types": [{"key": k, "label": procs.type_label(k, lang) or k} for k in procs.TYPES],
            "can_edit": can_edit, "enabled": procs.procedures_on(conn), "limits": _limits()}


@router.post("/incident-procedures", status_code=201, **wire(W.ProcedureOne))
def create_procedure(body: ProcedureIn, request: Request, principal: Principal = Depends(current_principal),
                     conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, CONFIGURE, INSTALLATION)
    return {"procedure": procs.create(conn, principal, body.model_dump(), _rid(request), dn.lang_of(conn, principal))}


@router.put("/incident-procedures/{procedure_id}", **wire(W.ProcedureOne))
def update_procedure(body: ProcedurePut, request: Request, procedure_id: str = Path(min_length=1, max_length=80, pattern=PROC_ID),
                     principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, CONFIGURE, INSTALLATION)
    data = body.model_dump()
    revision = data.pop("revision")
    item = procs.update(conn, principal, procedure_id, data, revision, _rid(request), dn.lang_of(conn, principal))
    if item is None:
        raise _not_found()
    return {"procedure": item}


@router.delete("/incident-procedures/{procedure_id}", **wire(W.ProcedureRemoved))
def remove_procedure(request: Request, procedure_id: str = Path(min_length=1, max_length=80, pattern=PROC_ID), revision: int = Query(ge=0),
                     principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, CONFIGURE, INSTALLATION)
    out = procs.remove(conn, principal, procedure_id, revision, _rid(request), dn.lang_of(conn, principal))
    if out is None:
        raise _not_found()
    after, deleted, reset = out
    return {"procedure": after, "deleted": deleted, "reset": reset}


# ---------------------------------------------------------------- one incident

def _incident(conn: sqlite3.Connection, principal: Principal, incident_id: str, permission: str, *, open_only: bool) -> sqlite3.Row:
    """The incident when both switches are on and the caller holds events.read (and `permission`) at its floor; the incidents router's
    404 / audited 403 / 409 otherwise."""
    if not svc.module_on(conn):
        raise ApiError(404, "feature_disabled", "מצב אירוע חי כבוי בהגדרות המערכת.")
    if not procs.procedures_on(conn):
        raise procs.off_error()
    row = svc.get(conn, incident_id[:64])
    if row is None:
        raise ApiError(404, "incident_not_found", "האירוע לא נמצא.")
    require(conn, principal, READ, svc.target_of(row))
    if permission != READ:
        require(conn, principal, permission, svc.target_of(row))
    if row["id"] in svc.closed_sources(conn, principal):  # PAGE-ACCESS-2770-SWEEP: it started at a camera closed to him
        refuse(conn, principal, "incident", row["id"], permission)
    if open_only and row["status"] != "open":
        raise ApiError(409, "incident_closed", "האירוע כבר נסגר.")
    return row


def _handling(conn: sqlite3.Connection, incident_id: str, principal: Principal, changed: bool) -> dict[str, Any]:
    row = svc.get(conn, incident_id)
    lang = dn.lang_of(conn, principal)
    return {"id": row["id"], "status": row["status"], "incident_type": row["incident_type"], "type_label": procs.type_label(row["incident_type"], lang),
            "procedure": procs.procedure_view(conn, row, lang), "assignee": procs.assignee_view(row, principal, conn), "changed": changed}


@router.get("/incidents/{incident_id}/assignees", **wire(W.IncidentAssignees))
def assignees(incident_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    row = _incident(conn, principal, incident_id, READ, open_only=False)
    return {"assignees": procs.eligible(conn, row, principal), "current": row["assignee_user_id"],
            "can_assign": authorize(conn, principal, ACK, svc.target_of(row)).allowed and row["status"] == "open"}


@router.post("/incidents/{incident_id}/assign", **wire(W.IncidentHandling))
def assign(incident_id: str, body: AssignIn, request: Request, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _incident(conn, principal, incident_id, ACK, open_only=True)
    changed = procs.assign(conn, row, principal, body.user_id, _rid(request))
    return _handling(conn, row["id"], principal, changed)


@router.post("/incidents/{incident_id}/procedure", **wire(W.IncidentHandling))
def set_procedure(incident_id: str, body: SetProcedureIn, request: Request, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _incident(conn, principal, incident_id, ACK, open_only=True)
    changed = procs.set_procedure(conn, row, principal, body.procedure_id, _rid(request), body.reason)
    if changed is None:
        raise field_error("הנוהל לא נמצא או שהוא כבוי.", ["procedure_id"], problems=[{"field": "procedure_id", "code": "unknown"}])
    return _handling(conn, row["id"], principal, changed)


@router.post("/incidents/{incident_id}/procedure/steps/{step_id}", **wire(W.IncidentHandling))
def tick_step(incident_id: str, body: TickIn, request: Request, step_id: str = Path(min_length=1, max_length=48),
              principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _incident(conn, principal, incident_id, ACK, open_only=True)
    changed = procs.tick(conn, row, principal, step_id, body.done, _rid(request))
    if changed is None:
        raise ApiError(404, "step_not_found", "הצעד לא נמצא בנוהל של האירוע.")
    return _handling(conn, row["id"], principal, changed)
