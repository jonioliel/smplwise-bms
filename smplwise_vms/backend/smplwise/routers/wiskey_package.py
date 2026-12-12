"""WISKEY-PKG-2590: the administrator's screen of "WisKey versions" - signed WisKey packages, installed only through Arx
(services/wiskey_package.py, docs/wiskey/PACKAGE_CONTRACT_v1.md).

- GET  /wiskey/package                 installed version + integrity, available packages (stored + bundled), backups, restart needed, last result
- POST /wiskey/package/upload          multipart `file`: verify + store a package (size cap: the contract's 40 MB)
- POST /wiskey/package/install         `{version, allow_downgrade?}`: install a stored / bundled package (backup + atomic swap; never restarts HA)
- POST /wiskey/package/rollback        put back the newest backup
- PUT  /wiskey/package/site            `{lab: bool}`: whether this installation is the lab (lab packages are refused elsewhere)
- POST /wiskey/package/restart-done    the administrator confirms Home Assistant was restarted (clears the notice)

WISKEY-FEED-2600, the updates source (services/wiskey_feed.py, docs/wiskey/FEED_PROTOCOL_v1.md):
- GET  /wiskey/package/feed            the source's settings (license: set + last 4 only), state, last / next check, what the index offers
- PUT  /wiskey/package/feed            change the settings (license write-only; `clear_license`); one `settings.changed` row per key
- POST /wiskey/package/feed/check      check now (index + automatic download); answers when done, or after 25 s with `running`
- POST /wiskey/package/feed/download   `{version}`: download one offered package now (also when automatic download is off)

WISKEY-ONECLICK-2630, "install the latest" (docs/changes/WISKEY-ONECLICK-2630.md):
- POST /wiskey/package/feed/install-latest   one click: read the index, download the newest usable package when it is not stored
                                       yet, verify and install it (first install too; never a downgrade; never restarts HA)

WISKEY-BUNDLE-2631, the WisKey package included in this release (docs/changes/WISKEY-BUNDLE-2631.md): its state is the view's
`bundle`; installing it is `POST /wiskey/package/install {version}` above (the same route, checks, audit and restart rule as any
package; an invalid slot is refused `bundle_invalid` with its findings).
- PUT  /wiskey/package/bundle          `{auto_install: bool}`: install an included NEWER version at start-up by itself (default off)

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
from ..services import wiskey_feed as wf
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
    # WISKEY-BUNDLE-2631: the package included in this release
    "bundle_invalid": "חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן. הפרטים בכרטיס הגרסה.",
    # WISKEY-FEED-2600: the updates source
    "feed_busy": "בדיקה של מקור העדכונים כבר רצה. יש להמתין לסיומה.",
    "feed_url_invalid": "כתובת מקור העדכונים חייבת להיות כתובת https מלאה, בלי שם משתמש, פרמטרים או עוגן.",
    # FEED-SSRF-NAVFIT-2600: the address guard (services/partner/ssrf.py)
    "feed_url_refused": "כתובת מקור העדכונים נדחתה: היא מפנה לכתובת פנימית, מקומית או שמורה. מותרת רק כתובת אינטרנט ציבורית.",
    "feed_url_unresolved": "לא ניתן לאתר את שם השרת של מקור העדכונים. יש לבדוק את הכתובת ולנסות שוב.",
    "license_invalid_format": "מפתח ההורדה אינו בפורמט תקין.",
    "license_store_failed": "שמירת מפתח ההורדה נכשלה.",
    "channel_invalid": "ערוץ העדכונים אינו מוכר.",
    "channel_needs_lab_site": "ערוץ המעבדה זמין רק באתר שמסומן כמעבדה.",
    "interval_invalid": "מרווח הבדיקה חייב להיות מספר שלם של שעות בין 0 ל־168.",
}


class InstallIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(min_length=1, max_length=64)
    allow_downgrade: bool = False


class SiteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lab: bool


class BundleIn(BaseModel):
    """WISKEY-BUNDLE-2631: whether the start-up installs an included newer WisKey by itself."""
    model_config = ConfigDict(extra="forbid")
    auto_install: bool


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


def _view(request: Request, lab: bool, conn: sqlite3.Connection | None = None) -> dict[str, Any]:
    if conn is None:
        with request.app.state.db.connection(mode="read", label="wiskey.package view") as c:
            auto = wp.bundle_auto_install(c)
    else:
        auto = wp.bundle_auto_install(conn)
    return wp.status(request.app.state.settings, site_is_lab=lab, bundle_auto=auto)


@router.get(BASE, **wire(W.WiskeyPackageView))
def get_package(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """WISKEY-PKG-2590: installed WisKey version and integrity, available packages, backups, restart notice (system administrator)."""
    _admin(conn, principal, request, "settings.read")
    return _view(request, wp.lab_site(conn), conn)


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
    # WISKEY-BUNDLE-2631: where the installed package came from (bundled / upload / feed) - provenance in the same row
    _audit(request, principal, "wiskey.package.installed", "allowed",
           details={"version": res["version"], "from_version": res.get("from_version"), "result": res["code"],
                    "allow_downgrade": body.allow_downgrade, "source": wp.installed_source(request.app.state.settings)})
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


@router.put(BASE + "/bundle", **wire(W.WiskeyPackageView))
def put_bundle(body: BundleIn, request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-BUNDLE-2631: whether the start-up installs an included NEWER WisKey version by itself (default off; system administrator;
    audited). Never a downgrade, never the same version, never an invalid package."""
    with request.app.state.db.connection(label="wiskey.package.bundle") as conn:
        _admin(conn, principal, request, "settings.changed")
        before, after = wp.set_bundle_auto_install(conn, body.auto_install)
        audit(conn, actor=principal, action="settings.changed", decision="allowed", resource_type="installation", resource_id=RID,
              request_id=_rid(request), details={"key": wp.BUNDLE_AUTO_KEY, "before": before, "after": after})
        lab = wp.lab_site(conn)
    return _view(request, lab)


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


# ---------------------------------------------------------------- WISKEY-FEED-2600: the updates source

class FeedIn(BaseModel):
    """Every field optional: only what is sent changes. `license` is write-only and checked by the service (a refusal never echoes it)."""
    model_config = ConfigDict(extra="forbid")
    url: str | None = Field(default=None, max_length=wf.URL_MAX)
    license: str | None = None
    clear_license: bool = False
    channel: str | None = Field(default=None, max_length=16)
    interval_h: int | None = None
    auto_download: bool | None = None
    auto_install: bool | None = None


class FeedDownloadIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(min_length=1, max_length=64)


def _feed_view(request: Request, conn: sqlite3.Connection | None = None) -> dict[str, Any]:
    return wf.view(request.app.state.db, request.app.state.settings, conn)


def _feed_refused(request: Request, principal: Principal, action: str, exc: wf.FeedError, details: dict[str, Any]) -> ApiError:
    _audit(request, principal, action, "denied", reason=exc.code, details=details)
    return ApiError(exc.status, exc.code, _TEXT.get(exc.code, _TEXT["package_refused"]), details={})


@router.get(BASE + "/feed", **wire(W.WiskeyPackageFeedView))
def get_feed(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """WISKEY-FEED-2600: the WisKey updates source - settings (license as set + last 4), state, last / next check, offered versions."""
    _admin(conn, principal, request, "settings.read")
    return _feed_view(request, conn)


@router.put(BASE + "/feed", **wire(W.WiskeyPackageFeedView))
def put_feed(body: FeedIn, request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-FEED-2600: change the updates source's settings (system administrator; one audited row per changed key, never the license)."""
    _gate(request, principal, "settings.changed")
    changes = body.model_dump(exclude_unset=True)
    named = sorted(k for k in changes if k != "license") + (["license"] if "license" in changes else [])
    try:
        with request.app.state.db.connection(label="wiskey.package.feed") as conn:
            rows = wf.update_settings(conn, request.app.state.settings.data_dir, changes, settings=request.app.state.settings)
            for row in rows:
                audit(conn, actor=principal, action="settings.changed", decision="allowed", resource_type="installation", resource_id=wf.RID,
                      request_id=_rid(request), details=row)
    except wf.FeedError as exc:
        raise _feed_refused(request, principal, "settings.changed", exc, {"fields": named}) from None
    return _feed_view(request)


@router.post(BASE + "/feed/check", **wire(W.WiskeyPackageFeedView))
def check_feed(request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-FEED-2600: check the updates source now (index, automatic download; system administrator; audited)."""
    _gate(request, principal, "wiskey.feed.checked")
    try:
        wf.start_run(request.app.state.db, request.app.state.settings, trigger="manual", actor=principal, request_id=_rid(request))
    except wf.FeedError as exc:
        raise _feed_refused(request, principal, "wiskey.feed.checked", exc, {"trigger": "manual"}) from None
    return _feed_view(request)


@router.post(BASE + "/feed/download", **wire(W.WiskeyPackageFeedView))
def download_feed(body: FeedDownloadIn, request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-FEED-2600: download one version the updates source offers, now (system administrator; audited)."""
    _gate(request, principal, "wiskey.feed.downloaded")
    try:
        wf.start_run(request.app.state.db, request.app.state.settings, trigger="manual_download", actor=principal, request_id=_rid(request),
                     download_version=body.version)
    except wf.FeedError as exc:
        raise _feed_refused(request, principal, "wiskey.feed.downloaded", exc, {"version": body.version}) from None
    return _feed_view(request)


@router.post(BASE + "/feed/install-latest", **wire(W.WiskeyPackageFeedView))
def install_latest(request: Request, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """WISKEY-ONECLICK-2630: one click - download the newest usable WisKey package and install it (system administrator; audited)."""
    _gate(request, principal, "wiskey.feed.installed")
    try:
        wf.start_run(request.app.state.db, request.app.state.settings, trigger="one_click", actor=principal, request_id=_rid(request),
                     install=True)
    except wf.FeedError as exc:
        raise _feed_refused(request, principal, "wiskey.feed.installed", exc, {"trigger": "one_click"}) from None
    return _feed_view(request)
