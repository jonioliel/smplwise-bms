"""WISKEY-PKG-2590: the administrator's screen of "WisKey versions" - signed WisKey packages, installed only through Arx
(services/wiskey_package.py, docs/wiskey/PACKAGE_CONTRACT_v1.md).

- GET  /wiskey/package                 installed version + integrity, available packages (stored + bundled), backups, restart needed, last result
- POST /wiskey/package/upload          multipart `file`: verify + store a package (size cap: the contract's 40 MB)
- POST /wiskey/package/install         `{version, allow_downgrade?}`: install a stored / bundled package (backup + atomic swap; never restarts HA)
- POST /wiskey/package/rollback        put back the newest backup
- PUT  /wiskey/package/site            `{lab: bool}`: whether this installation is the lab (lab packages are refused elsewhere)
- POST /wiskey/package/restart-done    the administrator confirms Home Assistant was restarted (clears the notice)

All need `system.configure` at the installation AND a system administrator (require_system_admin: audited refusal, and the step-up gate
of a write route through require()). Every action and every refusal after the permission check is audited with closed codes only
(version, zip sha256, finding codes)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, File, Request, UploadFile
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError
from ..rbac import Principal, require_system_admin
from ..services import wiskey_package as wp
from ..wire import wiskey_package as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()
BASE = "/wiskey/package"
RID = "wiskey.package"
_TEXT = {
    "forbidden": "רק מנהל מערכת יכול לבצע פעולה זו.",
    "package_refused": "החבילה נדחתה: היא אינה עומדת בחוזה החבילות של WisKey.",
    "too_large": "הקובץ גדול מהמותר לחבילת WisKey.",
    "version_conflict": "גרסה זו כבר התקבלה עם תוכן אחר. גרסה שנמסרה אינה מוחלפת: תיקון הוא גרסה חדשה.",
    "store_failed": "שמירת החבילה נכשלה.",
    "busy": "פעולה על חבילות WisKey כבר רצה. יש להמתין לסיומה.",
    "package_not_found": "החבילה המבוקשת אינה זמינה.",
    "ha_config_not_mapped": "תיקיית ההגדרות של תשתית המערכת אינה זמינה לתוסף.",
    "installed_not_a_folder": "הרכיב המותקן אינו תיקייה רגילה. לא בוצע שינוי ונדרשת בדיקה ידנית.",
    "installed_version_unknown": "מספר הגרסה של הרכיב המותקן אינו מזוהה. לא בוצע שינוי.",
    "downgrade_refused": "הגרסה המבוקשת ישנה מהמותקנת. התקנה לאחור דורשת אישור מפורש.",
    "downgrade_not_safe": "החבילה המותקנת אינה מתירה חזרה לגרסה זו בלי אובדן נתונים.",
    "extract_failed": "פריסת החבילה נכשלה. הגרסה הקודמת נשארה כפי שהייתה.",
    "swap_failed": "החלפת התיקייה נכשלה. הגרסה הקודמת נשארה כפי שהייתה.",
    "no_backup": "אין גיבוי של גרסה קודמת שאפשר לחזור אליו.",
    "rollback_not_safe": "החבילה המותקנת אינה מתירה חזרה לגרסת הגיבוי בלי אובדן נתונים.",
}


class InstallIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(min_length=1, max_length=64)
    allow_downgrade: bool = False


class SiteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lab: bool


def _admin(conn: sqlite3.Connection, principal: Principal, request: Request, action: str) -> None:
    require_system_admin(conn, principal, action=action, request_id=_rid(request), resource_id=RID, details={}, text=_TEXT["forbidden"])


def _audit(request: Request, principal: Principal, action: str, decision: str, *, reason: str | None = None, details: dict[str, Any]) -> None:
    with request.app.state.db.connection(label="wiskey.package audit") as conn:
        audit(conn, actor=principal, action=action, decision=decision, resource_type="installation", resource_id=RID, reason=reason,
              request_id=_rid(request), details=details)


def _codes(findings: list[dict[str, str]]) -> list[str]:
    return sorted({f.get("code", "") for f in findings if f.get("level") == "error"})[:40]


def _refused(request: Request, principal: Principal, action: str, exc: wp.PackageRefused) -> ApiError:
    details: dict[str, Any] = {"version": exc.version, "codes": _codes(exc.findings)}
    _audit(request, principal, action, "denied", reason=exc.code, details=details)
    return ApiError(exc.status, exc.code, _TEXT.get(exc.code, _TEXT["package_refused"]),
                    details={"version": exc.version, "findings": exc.findings[:200]})


def _gate(request: Request, principal: Principal, action: str) -> bool:
    """The administrator check in its own short transaction (an ApiError commits the denied audit row); returns the lab flag."""
    with request.app.state.db.connection(label="wiskey.package admin") as conn:
        _admin(conn, principal, request, action)
        return wp.lab_site(conn)


def _view(request: Request, lab: bool) -> dict[str, Any]:
    return wp.status(request.app.state.settings, site_is_lab=lab)


@router.get(BASE, **wire(W.WiskeyPackageView))
def get_package(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """WISKEY-PKG-2590: installed WisKey version and integrity, available packages, backups, restart notice (system administrator)."""
    _admin(conn, principal, request, "settings.read")
    return _view(request, wp.lab_site(conn))


@router.post(BASE + "/upload", **wire(W.WiskeyPackageView))
def upload_package(request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-PKG-2590: verify and store an uploaded WisKey package (system administrator; audited)."""
    lab = _gate(request, principal, "wiskey.package.uploaded")
    settings = request.app.state.settings
    try:
        res = wp.receive_upload(settings, file.file, site_is_lab=lab)
    except wp.PackageRefused as exc:
        raise _refused(request, principal, "wiskey.package.uploaded", exc) from None
    _audit(request, principal, "wiskey.package.uploaded", "allowed",
           details={"version": res["version"], "zip_sha256": res.get("zip_sha256"), "result": res["code"], "channel_lab_site": lab})
    return _view(request, lab)


@router.post(BASE + "/install", **wire(W.WiskeyPackageView))
def install_package(body: InstallIn, request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-PKG-2590: install a WisKey package into Home Assistant (backup, atomic swap, no restart; system administrator; audited)."""
    lab = _gate(request, principal, "wiskey.package.installed")
    try:
        res = wp.install(request.app.state.settings, body.version, site_is_lab=lab, allow_downgrade=body.allow_downgrade)
    except wp.PackageRefused as exc:
        raise _refused(request, principal, "wiskey.package.installed", exc) from None
    _audit(request, principal, "wiskey.package.installed", "allowed",
           details={"version": res["version"], "from_version": res.get("from_version"), "result": res["code"],
                    "allow_downgrade": body.allow_downgrade})
    return _view(request, lab)


@router.post(BASE + "/rollback", **wire(W.WiskeyPackageView))
def rollback_package(request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-PKG-2590: put back the newest backup of the WisKey folder (no restart; system administrator; audited)."""
    lab = _gate(request, principal, "wiskey.package.rolled_back")
    try:
        res = wp.rollback(request.app.state.settings)
    except wp.PackageRefused as exc:
        raise _refused(request, principal, "wiskey.package.rolled_back", exc) from None
    _audit(request, principal, "wiskey.package.rolled_back", "allowed",
           details={"version": res["version"], "from_version": res.get("from_version"), "result": res["code"]})
    return _view(request, lab)


@router.put(BASE + "/site", **wire(W.WiskeyPackageView))
def put_site(body: SiteIn, request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-PKG-2590: mark this installation as the lab (lab WisKey packages allowed) or a customer site (system administrator; audited)."""
    with request.app.state.db.connection(label="wiskey.package.site") as conn:
        _admin(conn, principal, request, "settings.changed")
        before, after = wp.set_lab_site(conn, body.lab)
        audit(conn, actor=principal, action="settings.changed", decision="allowed", resource_type="installation", resource_id=RID,
              request_id=_rid(request), details={"key": wp.LAB_KEY, "before": before, "after": after})
    return _view(request, body.lab)


@router.post(BASE + "/restart-done", **wire(W.WiskeyPackageView))
def restart_done(request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-PKG-2590: the administrator confirms Home Assistant was restarted after an install / rollback (Arx never restarts it)."""
    lab = _gate(request, principal, "wiskey.package.restart_acknowledged")
    try:
        was = wp.acknowledge_restart(request.app.state.settings)
    except wp.PackageRefused as exc:
        raise _refused(request, principal, "wiskey.package.restart_acknowledged", exc) from None
    _audit(request, principal, "wiskey.package.restart_acknowledged", "allowed", details={"was_pending": was})
    return _view(request, lab)
