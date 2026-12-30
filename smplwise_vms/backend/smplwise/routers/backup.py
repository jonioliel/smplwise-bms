"""Backups API (T026 / T036): list, create, download, upload, delete and restore project backups. Requires
`backup.manage` at installation scope; every write is audited. BACKUP-HASH-ENC: `backup_password` (create / restore) protects the
encrypted section (local account password hashes, the media HMAC keys); it is a SecretStr, never echoed, logged or audited -
the audit rows record only whether the section was encrypted / restored / skipped."""
from __future__ import annotations

import contextlib
import sqlite3
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, SecretStr

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, require
from ..db import set_setting, unlocked
from ..services import backup as svc
from ..services import backup_drill as drill
from ..services import backup_once as once
from ..services import backup_sensitive as sens
from ..services import backup_measured, backup_space, backup_upload, bill_payments
from ..services import restore_files, restore_safety
from ._common import rid as _rid
from ..wire import backup as W
from ..wire import wire
from ..error_text import tpl

router = APIRouter()


class CreateIn(BaseModel):
    note: str = Field(default="", max_length=200)
    include_audit: bool = False
    include_events: bool = False
    start_here: bool = False  # BACKUP-HONEST-REST-2830: "it is meant": the measurements the older backups have more of are not missed from now on
    # BACKUP-HASH-ENC: without it the archive leaves the sensitive section out (never plaintext). Length rules are checked in
    # the service (backup_sensitive.password_bytes) so a refusal never echoes the value.
    backup_password: SecretStr | None = None
    # ONCE-REST-2830: one id for one press of the button. The page sends it again only when no answer came.
    request_id: str | None = Field(default=None, pattern=once.REQUEST_ID)


class RestoreIn(BaseModel):
    mode: str = Field(default="replace", pattern="^(replace|merge)$")
    # None: the setting `backup.local_restore_scope` (default "project+access"; owner answer 2026-10-30)
    scope: str | None = Field(default=None, pattern="^(project|project\\+access)$")
    confirm: str = ""
    backup_password: SecretStr | None = None
    # the operator's explicit choice to restore WITHOUT the encrypted section (local accounts then need an administrator's link)
    skip_sensitive: bool = False
    # OFFBOX-RESTORE-2300 (owner 2026-10-30): seals the sensitive section of the pre-restore safety archive (written first while the
    # setting `backup.safety_before_local_restore` is on, the default). Never echoed, logged or audited.
    safety_backup_password: SecretStr | None = None


SENSITIVE_MESSAGES = {
    "backup_password_required": "הגיבוי מכיל סיסמאות מוצפנות של חשבונות מקומיים. יש להקליד את סיסמת הגיבוי, או לבחור שחזור בלי הסיסמאות.",
    "backup_password_wrong": "סיסמת הגיבוי שגויה, או שהקובץ שונה. אפשר לנסות שוב, או לבחור שחזור בלי הסיסמאות.",
    "backup_password_too_long": "סיסמת הגיבוי ארוכה מדי.",
    "backup_sensitive_damaged": "החלק המוצפן של הגיבוי חסר או פגום. אפשר לבחור שחזור בלי הסיסמאות.",
    "backup_sensitive_invalid": "החלק המוצפן של הגיבוי לא עקבי (ייתכן שהקובץ שונה). השחזור נדחה.",
}


def _sensitive_error(exc: sens.SensitiveError) -> ApiError:
    can_skip = exc.code in ("backup_password_required", "backup_password_wrong", "backup_sensitive_damaged")
    if exc.code == "backup_password_weak":  # the minimum in force (setting `backup.password_min`) is named in the message
        n = exc.min_chars or sens.PASSWORD_MIN_CHARS
        return ApiError(422, exc.code, tpl("סיסמת הגיבוי צריכה לפחות {n} תווים.", n=n), details={"can_skip": False, "min_chars": n})
    # OFFBOX-RESTORE-2300: the password of the pre-restore safety archive (refused before anything is written)
    if exc.code == "safety_password_weak":
        n = exc.min_chars or sens.PASSWORD_MIN_CHARS
        return field_error(tpl("הסיסמה לגיבוי הביטחון צריכה לפחות {n} תווים.", n=n), ["safety_backup_password"], code=exc.code, legacy={"field": "safety_backup_password"}, extra={"can_skip": False, "min_chars": n})
    if exc.code == "safety_password_too_long":
        return field_error("הסיסמה לגיבוי הביטחון ארוכה מדי.", ["safety_backup_password"], code=exc.code, legacy={"field": "safety_backup_password"}, extra={"can_skip": False})
    return ApiError(422 if exc.code == "backup_password_too_long" else 409, exc.code,
                    SENSITIVE_MESSAGES.get(exc.code, "השחזור נדחה."), details={"can_skip": can_skip})


def _secret(v: SecretStr | None) -> str | None:
    return v.get_secret_value() if v is not None else None


def _path(request: Request, name: str) -> Path:
    if not svc.NAME_RE.fullmatch(name):  # CR-PATH-CONFINE-2438 (05:P3-06): `$` alone accepts a trailing newline
        raise not_found("הגיבוי לא נמצא.")
    p = svc.backups_dir(settings_of(request)) / name
    if not p.is_file():
        raise not_found("הגיבוי לא נמצא.")
    return p


@router.get("/backups", **wire(W.BackupBackupsApi))
def list_backups_api(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    items = svc.list_backups(settings_of(request))
    return {"backups": items, "policy": svc.KEEP, "bytes": sum(i["bytes"] for i in items), "schema_version": svc.schema_version(conn),
            "max_upload_bytes": backup_upload.MAX_BYTES, "upload_chunk_bytes": backup_upload.CHUNK_BYTES,
            "free_bytes": backup_space.free_bytes(svc.backups_dir(settings_of(request))), "failed": svc.last_failure(conn, items),
            "restore_interrupted": restore_files.last_outcome(settings_of(request)), "not_included": svc.not_included_now(conn)}


def no_space(exc: BaseException) -> ApiError:
    return ApiError(507, "backup_no_space", "אין מספיק מקום פנוי בדיסק. לא נכתב דבר, והגיבויים הקיימים נשארו כמו שהם.", details=backup_space.numbers(exc))


def too_large(size: int | None, limit: int) -> ApiError:
    return ApiError(413, "backup_too_large", tpl("הקובץ גדול מדי: {size}. הגבול הוא {limit}.", size=_mb(size or 0), limit=_mb(limit)),
                    details={"bytes": size, "max_bytes": limit})


RESTORE_FAILED = {
    "no_space": "השחזור נעצר באמצע: אין מספיק מקום בדיסק. הכול הוחזר למצב שלפני השחזור.",
    "denied": "השחזור נעצר באמצע: אי אפשר לכתוב אחד מהקבצים. הכול הוחזר למצב שלפני השחזור.",
    "failed": "השחזור נעצר באמצע בגלל תקלה. הכול הוחזר למצב שלפני השחזור.",
}


def restore_failed(conn: sqlite3.Connection, exc: restore_files.RestoreFailed) -> ApiError:
    """RESTORE-SAFE-2820: what was put back and what was not. The rows go back here: an ApiError commits."""
    from ..db import rollback_and_restart

    rollback_and_restart(conn)
    o, why = exc.outcome, exc.__cause__
    if o["undone"] and isinstance(why, (ValueError, sqlite3.IntegrityError)):  # the archive was refused, after its files were in place already
        return ApiError(409, "restore_refused", getattr(why, "user_message", None) or tpl("השחזור נדחה: {exc}", exc=why), details={"safety": o["safety"]})
    text = RESTORE_FAILED[o["reason"]] if o["undone"] else tpl("השחזור נעצר באמצע. הנתונים הוחזרו, אבל {n} קבצים לא הוחזרו למצב שלפני השחזור.", n=o["left_count"])
    return ApiError(507 if o["reason"] == "no_space" else 500, "restore_failed", text, details={k: o[k] for k in ("reason", "undone", "left", "left_count", "retry", "safety")})


def _mb(n: int) -> str:
    return f"{n / 1024 ** 3:.0f} GB" if n >= 10 * 1024 ** 3 else f"{-(-n // 1024 ** 2)} MB"


@contextlib.contextmanager
def upload_errors() -> Iterator[None]:
    """What a received file is refused for, as answers."""
    try:
        yield
    except ValueError as exc:
        raise ApiError(422, "invalid_backup", "הקובץ אינו גיבוי Arx תקין.", details={"error": str(exc)}) from None
    except OSError as exc:
        if not backup_space.is_full(exc):
            raise
        raise no_space(exc) from None


@router.post("/backups", status_code=201, **wire(W.BackupCreateBackup))
def create_backup(body: CreateIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """ONCE-REST-2830: a request that comes again (its answer was lost) gets the backup of the first one, also while that one is being written."""
    require(conn, principal, "backup.manage", INSTALLATION)
    if body.request_id is None:
        return _create_backup(body, request, principal, conn)
    folder = svc.backups_dir(settings_of(request))
    asked = [str(folder), principal.user_id, body.model_dump(exclude={"backup_password"}), _secret(body.backup_password)]
    turn, first = once.take(asked)
    if not first:
        with unlocked(conn):  # the first one needs the write lock to finish: never wait for it with the lock in hand
            turn.over.wait(once.WAIT_S)
        if turn.entry is not None and (folder / turn.entry["name"]).is_file():
            return turn.entry
        if turn.over.is_set():
            once.forget(turn)
            turn, first = once.take(asked)
        if not first:
            raise ApiError(409, "backup_running", "הגיבוי עדיין נוצר. הוא יופיע ברשימה כשיסתיים.")
    with once.making(turn):
        turn.entry = _create_backup(body, request, principal, conn)
    return turn.entry


def _create_backup(body: CreateIn, request: Request, principal: Principal, conn: sqlite3.Connection) -> dict[str, Any]:
    last = next(iter(svc.own(svc.list_backups(settings_of(request)))), None) if body.start_here else None
    try:
        prepared = svc.prepare(conn, "manual", body.note, include_audit=body.include_audit, include_events=body.include_events,
                               backup_password=_secret(body.backup_password), start_here=body.start_here)
    except sens.SensitiveError as exc:
        raise _sensitive_error(exc) from None
    # CORE-RELIABILITY-2540 (deep review CORE-05): the snapshot above was read inside this request's transaction; the archive is
    # compressed with the write lock given up (other writers - HA state updates, recorder alerts, user actions - go on meanwhile),
    # then the lock is taken back for the audit row. Only the restore keeps its safety archive under the lock (restore guarantee).
    try:
        with unlocked(conn):
            e = svc.write_prepared(settings_of(request), prepared)
    except (OSError, sqlite3.Error) as exc:
        if not backup_space.is_full(exc) and not isinstance(exc, svc.Damaged):
            raise
        svc.note_failure(conn, "manual", exc)
        if isinstance(exc, svc.Damaged):  # BACKUP-CHECKED-2830
            raise ApiError(500, "backup_damaged", "הגיבוי נכתב פגום ולכן לא נשמר. הגיבויים הקיימים נשארו כמו שהם. כדאי לבדוק את הדיסק ולנסות שוב.") from None
        raise no_space(exc) from None
    svc.forget_failure(conn)
    audit(conn, actor=principal, action="backup.create", decision="allowed", resource_type="backup", resource_id=e["name"], request_id=_rid(request),
          details={"bytes": e["bytes"], "tables": e["tables"], "files": e["files"], "sensitive": (e.get("sensitive") or {}).get("state")})
    if body.start_here:
        audit(conn, actor=principal, action="backup.measurements.start_here", decision="allowed", resource_type="backup", resource_id=e["name"], request_id=_rid(request),
              details={"missing_before": last["missing_parts"] if last else [], "missing_parts": e["missing_parts"],
                       "started": backup_measured.begun(svc.backups_dir(settings_of(request)) / e["name"]),
                       "held": sorted(backup_measured.held(settings_of(request))), "hold_days": backup_measured.hold_days(settings_of(request))})
    return e


# ---- DATASTORE-295: the restore drill (declared before /backups/{name}, which would otherwise match `drill`)


class DrillRunIn(BaseModel):
    name: str | None = Field(default=None, max_length=160)  # an archive of the list; default: the newest valid one
    # phase 2: drill the newest encrypted copy at this off-box target instead (downloaded and decrypted with the keyring)
    target_id: str | None = Field(default=None, max_length=64)


class DrillScheduleIn(BaseModel):
    monthly: bool


def _drill_status(request: Request, conn: sqlite3.Connection) -> dict[str, Any]:
    st = settings_of(request)
    last = drill.read_last(st)
    enabled = drill.schedule_enabled(conn)
    nxt = drill.next_due(last) if enabled else None
    return {"running": drill.running(), "last": last, "last_offbox": drill.read_last(st, drill.LAST_OFFBOX_FILE), "history": drill.read_history(st),
            "schedule": {"monthly": enabled, "next_due_at": nxt.replace(microsecond=0).isoformat().replace("+00:00", "Z") if nxt else None,
                         "due_now": enabled and nxt is None}}


@router.get("/backups/drill", **wire(W.BackupDrillStatus))
def drill_status(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    return _drill_status(request, conn)


@router.post("/backups/drill", status_code=202, **wire(W.BackupDrillRun))
def drill_run(body: DrillRunIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    archive = _path(request, body.name) if body.name else None
    if body.target_id:
        from ..services import offbox_store

        if offbox_store.get_target(conn, body.target_id) is None:
            raise not_found("היעד לא נמצא.")
    if not drill.start_background(settings_of(request), archive, trigger="manual", db=request.app.state.db, offbox_target=body.target_id):
        raise ApiError(409, "drill_running", "בדיקת שחזור כבר רצה.")
    audit(conn, actor=principal, action="backup.drill.run", decision="allowed", resource_type="backup",
          resource_id=f"offbox:{body.target_id}" if body.target_id else (body.name or "latest"), request_id=_rid(request))
    return {"started": True, "archive": body.name, "target_id": body.target_id}


@router.put("/backups/drill/schedule", **wire(W.BackupDrillSchedule))
def drill_schedule(body: DrillScheduleIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    set_setting(conn, drill.SCHEDULE_KEY, "true" if body.monthly else "false")
    audit(conn, actor=principal, action="backup.drill.schedule", decision="allowed", resource_type="installation", resource_id="backup_drill",
          request_id=_rid(request), details={"monthly": body.monthly})
    return _drill_status(request, conn)


@router.get("/backups/{name}", **wire(W.BackupBackup))
def get_backup(name: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    p = _path(request, name)
    e = svc.entry(p)
    try:
        e["manifest"] = svc.read_manifest(p)
    except ValueError as exc:
        e["manifest"] = None
        e["error"] = str(exc)
    return e


@router.get("/backups/{name}/restore-check", **wire(W.BackupRestoreCheck))
def check_restore(name: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """BILL-RESTORE-COUNT-2830: what a `replace` restore of this backup deletes and does not bring back. Changes nothing."""
    require(conn, principal, "backup.manage", INSTALLATION)
    p = _path(request, name)
    try:
        what = svc.payments_a_restore_deletes(conn, p)
    except (ValueError, KeyError, TypeError, zipfile.BadZipFile) as exc:
        raise ApiError(422, "invalid_backup", "הקובץ אינו גיבוי Arx תקין.", details={"error": type(exc).__name__}) from None
    return {"payments_lost": bill_payments.told(what, bill_payments.seen_by(conn, principal))}


@router.get("/backups/{name}/download")
def download_backup(name: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> FileResponse:
    require(conn, principal, "backup.manage", INSTALLATION)
    p = _path(request, name)
    audit(conn, actor=principal, action="backup.download", decision="allowed", resource_type="backup", resource_id=name, request_id=_rid(request))
    return FileResponse(p, media_type="application/zip", filename=name)


@router.delete("/backups/{name}", status_code=204)
def delete_backup(name: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> None:
    require(conn, principal, "backup.manage", INSTALLATION)
    p = _path(request, name)
    p.unlink()
    audit(conn, actor=principal, action="backup.delete", decision="allowed", resource_type="backup", resource_id=name, request_id=_rid(request))


@router.post("/backups/upload", status_code=201, **wire(W.BackupBackupsApiBackup))
def upload_backup(request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "backup.manage", INSTALLATION)
    size = file.file.seek(0, 2)
    file.file.seek(0)
    if size > svc.MAX_UPLOAD:
        raise too_large(size, svc.MAX_UPLOAD)
    with upload_errors():
        e = svc.save_upload(settings_of(request), file.file.read())
    audit(conn, actor=principal, action="backup.upload", decision="allowed", resource_type="backup", resource_id=e["name"], request_id=_rid(request), details={"bytes": e["bytes"], "original_name": file.filename})
    return e


@router.post("/backups/{name}/restore", **wire(W.BackupRestoreBackup))
def restore_backup(name: str, body: RestoreIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    from ..services import step_up

    # MFA-RESET-HARDENING-2510: a restore is a conditional once-action - while step-up applies, a once-proof (asked by the gate inside
    # require(), instead of the 5-minute window); with step-up off nothing beyond what it always asked
    step_up.declare_once(request, step_up.ONCE_RESTORE)
    require(conn, principal, "backup.manage", INSTALLATION)
    step_up.require_once_when_on(conn, request, principal, step_up.ONCE_RESTORE)
    if body.confirm != "RESTORE":
        raise ApiError(422, "confirm_required", "לאישור השחזור יש להקליד RESTORE.")
    p = _path(request, name)
    st = settings_of(request)
    seen = bill_payments.seen_by(conn, principal)
    scope = body.scope or restore_safety.local_scope(conn)
    safety = None
    try:
        if restore_safety.local_safety_enabled(conn):  # OFFBOX-RESTORE-2300: a way back, written before anything is replaced
            restore_safety.check_password(conn, _secret(body.safety_backup_password))
            try:
                safety = restore_safety.write(st, conn, f"before restore of {name}", _secret(body.safety_backup_password))
            except sens.SensitiveError:
                raise
            except Exception as exc:  # noqa: BLE001 - a restore without its way back is never started
                raise ApiError(409, "safety_failed", "לא ניתן היה לכתוב גיבוי ביטחון לפני השחזור, ולכן השחזור לא התחיל.",
                               details={"error": type(exc).__name__, **({"reason": "no_space", **backup_space.numbers(exc)} if backup_space.is_full(exc) else {})}) from None
        try:
            result = svc.restore(st, conn, p, body.mode, scope, actor_user_id=principal.user_id,
                                 backup_password=_secret(body.backup_password), skip_sensitive=body.skip_sensitive, safety=safety["name"] if safety else None)
        except restore_files.RestoreFailed:
            svc.prune(st)  # RESTORE-SAFE-2820: this safety archive stays, and the older ones do not pile up
            raise
        except BaseException:
            restore_safety.remove(st, safety)
            raise
    except sens.SensitiveError as exc:
        raise _sensitive_error(exc) from None
    except restore_files.RestoreFailed as exc:
        raise restore_failed(conn, exc) from None
    except backup_space.NoSpace as exc:  # BACKUP-SIZE-2820; asked again after the rows were written, so they go back first
        from ..db import rollback_and_restart

        rollback_and_restart(conn)
        raise ApiError(507, "backup_no_space", "אין מספיק מקום פנוי בדיסק לשחזור. שום דבר לא השתנה.", details=exc.details) from None
    except (ValueError, sqlite3.IntegrityError) as exc:
        # CORE-01: a refused restore may have written rows already - an ApiError commits, so roll them back first (nothing restored)
        from ..db import rollback_and_restart

        rollback_and_restart(conn)
        raise ApiError(409, "restore_refused", getattr(exc, "user_message", None) or tpl("השחזור נדחה: {exc}", exc=exc))
    gone = result["payments_lost"] = bill_payments.told(result["payments_lost"], seen)
    taken = result.pop("access_rules_taken")
    if safety:
        svc.prune(st)
    audit(conn, actor=principal, action="backup.restore", decision="allowed", resource_type="backup", resource_id=name, request_id=_rid(request), details={"mode": body.mode, "scope": scope, "tables": result["tables"], "files": result["files"],
                   **({"dependents_dropped": result["dependents_dropped"]} if result.get("dependents_dropped") else {}),  # CORE-01
                   **({"mail_recipients": result["mail_recipients"]} if any(result["mail_recipients"].values()) else {}),  # RESTORE-KEEPS-REMOVED-2810
                   **({"held_admins": result["held_admins"]} if result["held_admins"] else {}),  # ARX-SYSTEM-ADMIN-2860
                   **({"access_rules_taken": taken} if taken else {}),  # REVIEW-FIXES-2850: names of settings, never values
                   **({"sign_in_to_choose": result["sign_in_to_choose"]} if result["sign_in_to_choose"] else {}),  # RESTORE-SIGNIN-NOTICE-2870: names, never values
                   **({"customers_left_out": result["customers_left_out"]} if result["customers_left_out"] else {}),  # CUSTOMERS-2790
                   **({"payments_lost": {k: gone[k] for k in ("payments", "refunds")}} if gone["payments"] or gone["refunds"] else {}),  # BILL-RESTORE-COUNT-2830
                   "safety": safety["name"] if safety else None,
                   **({"roles_pruned": result["roles_pruned"]} if result.get("roles_pruned") else {}),
                   "sensitive": {k: result["sensitive"][k] for k in ("state", "restored", "skipped", "plaintext_ignored")},
                   **({"settings_invalid": result["settings_invalid"]} if result.get("settings_invalid") else {}),  # CORE-04
                   **({"passwords": {k: result["passwords"][k] for k in ("restored", "kept_current", "need_reset_count", "legacy_plaintext")}} if result.get("passwords") else {})})
    switch = result.get("update_apply_enabled") or {}
    # SEC246 L4: the self-update switch is never turned on by an archive; its own audit row records what is in force and what the archive held
    audit(conn, actor=principal, action="system.update.apply_enabled", decision="allowed", resource_type="installation", resource_id="update",
          request_id=_rid(request), reason="taken_from_backup" if svc.UPDATE_SWITCH_KEY in taken else "kept_on_restore",
          details={"via": "restore", "backup": name, "mode": body.mode, "to": switch.get("kept"), "kept": switch.get("kept"),
                   "archive": switch.get("archive"), "archive_differed": bool(switch.get("differed"))})
    return {"name": name, **result, "safety_archive": restore_safety.summary(safety)}
