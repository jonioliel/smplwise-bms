"""Setup wizard API (T071): the six steps install → NVR → Home Assistant → go2rtc → floor → camera with their evidence,
explanations and links (services/setup_wizard.py). Both routes need system.configure at installation scope; nothing
here writes to a device. I18N-BACKEND-2490: the answer is rendered in the requesting user's interface language (smplwise/i18n.py)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn, settings_of
from ..db import unlocked
from ..errors import ApiError, not_found
from ..i18n import lang_of, localize, t
from ..rbac import INSTALLATION, Principal, require
from ..recorder_scope import PRIMARY
from ..services import health_for_reader
from ..services import setup_wizard as wizard
from ..services import unmapped
from ..services.page_sources import Sources, require_recorder
from ..wire import unmapped as W
from ..wire import wire
from ._common import db_of as _db, rid as _rid

router = APIRouter()


@router.get("/setup/state")
def setup_state(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Every step's status without a device probe: the add-on's own facts, the last on-demand check of a device step
    (kept `live_ttl_s`) or what the background jobs know. Cheap enough for the shell's "complete the setup" hint."""
    require(conn, principal, "system.configure", INSTALLATION)
    settings = settings_of(request)
    state = health_for_reader.wizard(wizard.build_state(settings, conn, principal.source), conn, settings, Sources(conn, principal))
    return localize(state, lang_of(conn, principal))


@router.post("/setup/check/{step}")
def setup_check(step: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Run one step's check now (the device steps probe the NVR / Home Assistant / go2rtc with read-only calls; the
    local steps re-read the database, install with SQLite's quick_check). One per user and step every
    `check_every_s` (429 `check_rate_limited` with `retry_after_s`); audited as `setup.check` with the outcome."""
    require(conn, principal, "system.configure", INSTALLATION)
    if step not in wizard.STEPS:
        raise not_found(t("wizard.step_not_found"))
    settings = settings_of(request)
    if step == "nvr":  # the check asks the first recorder itself
        require_recorder(conn, principal, settings.nvr_recorder_id or PRIMARY, "system.configure")
    previous = wizard.rate_limit(principal.user_id, step)
    try:
        inputs = wizard.prepare(conn, step)
        # the device calls run with no transaction open (not even a read snapshot) and within the check's own deadline
        with unlocked(conn):
            wizard.run_check(settings, step, inputs)
        state = wizard.build_state(settings, conn, principal.source, deep_install=step == "install")
        state = health_for_reader.wizard(state, conn, settings, Sources(conn, principal))
    except ApiError:
        raise
    except Exception:
        wizard.refund(principal.user_id, step, previous)  # a 500 does not use up the user's check
        raise
    result = next(s for s in state["steps"] if s["id"] == step)
    audit(conn, actor=principal, action="setup.check", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request),
          details={"step": step, "status": result["status"], "source": result["source"], "problem": (result["problem"] or {}).get("code")})
    return localize({**state, "checked": step}, lang_of(conn, principal))


# ---------------------------------------------------------------- UNMAPPED-2610: found but not yet mapped

@router.get("/setup/unmapped", **wire(W.UnmappedList))
def setup_unmapped(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the modules' candidate lists found that no module uses yet, in one list (services/unmapped.py), with the ignored ones
    flagged and the open count the getting-started list shows. Reads only (system.configure at the installation)."""
    require(conn, principal, "system.configure", INSTALLATION)
    return unmapped.collect(conn)


class IgnoreBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    keys: list[str] = Field(min_length=1, max_length=200)
    ignored: bool = True


@router.put("/setup/unmapped/ignored", **wire(W.UnmappedIgnored))
def setup_unmapped_ignore(body: IgnoreBody, request: Request, principal: Principal = Depends(current_principal_ro),
                          read: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Ignore (or restore) found items by key ("<kind>:<ref>"); audited as `setup.unmapped.ignore` with the kinds and the count.
    Review fixes (Fable 09.12, finding 15): the six sources are read for pruning on the READ connection first; the write transaction
    (SQLite's single write lock) is opened only for the setting and the audit row."""
    require(read, principal, "system.configure", INSTALLATION)
    keys = list(dict.fromkeys(k.strip() for k in body.keys))
    bad = [k for k in keys if len(k) > 300 or ":" not in k or k.split(":", 1)[0] not in unmapped.KINDS or not k.split(":", 1)[1]]
    if bad:
        raise ApiError(422, "validation", t("unmapped.bad_key"), details={"fields": ["keys"]})
    alive = unmapped.alive_keys(read)
    with _db(request).connection(label="setup.unmapped.ignore") as conn:
        require(conn, principal, "system.configure", INSTALLATION)
        out = unmapped.set_ignored(conn, keys, body.ignored, alive=alive)
        audit(conn, actor=principal, action="setup.unmapped.ignore", decision="allowed", resource_type="installation", resource_id="*",
              request_id=_rid(request), details={"ignored": body.ignored, "count": len(keys), "kinds": sorted({k.split(":", 1)[0] for k in keys})})
    return out
