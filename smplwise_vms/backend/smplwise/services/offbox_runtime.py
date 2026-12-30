"""DATASTORE-295 phase 2: running the off-box copies - the push after the daily backup, the push / dry run / connection test an
administrator starts, the failure alert, and fetching a copy back for the restore drill.

Database work is short and never spans network I/O: the target and its sealed credentials are read first (read transaction), the
transfer runs with no transaction open, and the run row + the notification are written afterwards (`write_aside` / a short write).
One transfer at a time per process (`_LOCK`): a second request is `push_running`.

Alert (`backup.offbox_failed`, notify_policy.SOURCES): one row per target (subject `offbox:<target id>`), raised when a push of the
daily backup fails or does not verify, resolved by that target's next verified push. Its text names the target and a short reason -
never an endpoint, a host, a key or a credential. An administrator's own "push now" / "test" answers in the screen instead."""
from __future__ import annotations

import hashlib
import logging
import re
import threading
from pathlib import Path
from typing import Any, Callable

from ..config import Settings
from ..db import Database
from ..sysnote import note as sysnote
from . import backup as backup_svc
from . import backup_measured
from . import offbox_keys, offbox_store
from .backup_offbox import CREDENTIAL_FIELDS, Destination, OffboxError, RetentionPolicy, build_destination, check_connection, open_file, owner_of, push

log = logging.getLogger("smplwise.backup.offbox")

SOURCE = "backup.offbox_failed"
_STAMP = re.compile(r"-(\d{8}-\d{6})")  # when an archive was made, in its name (backup.write_zip)
_LOCK = threading.Lock()
# tests inject transports here (a fake S3 / SFTP client factory); None = the real ones
S3_CLIENT: Callable[[Any], Any] | None = None
SFTP_CLIENT: Callable[[Any], Any] | None = None
# GDRIVEBK-2310: tests inject an httpx.Client factory in front of the fake Drive here; None = offbox_gdrive.default_http
GDRIVE_HTTP: Callable[[], Any] | None = None

# I18N-SYSNOTES-2630: the reasons are system notes (smplwise/sysnote_text.py `offbox.<code>`; each value is the Hebrew it always was) -
# the off-box alert's detail is shown in the reader's language
REASON_HE = {code: sysnote(f"offbox.{code}") for code in (
    "auth_failed",
    "host_key_mismatch",
    "bucket_missing",
    "destination_unavailable",
    "permission_denied",
    "verify_hash_mismatch",
    "verify_plain_mismatch",
    "credential_missing",
    "archive_missing",
    "transport_not_available",
    "quota_exceeded",
    "rate_limited",
    "gdrive_reconnect_required",
    "gdrive_not_connected",
    "gdrive_client_invalid",
    "gdrive_client_missing",
    "gdrive_scope_refused",
    "gdrive_client_type",
    "gdrive_client_not_found",
    "gdrive_consent_not_configured",
    "gdrive_api_disabled",
    "remote_error",
)}


def workdir(settings: Settings) -> Path:
    d = Path(settings.data_dir) / "offbox_tmp"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _build(target: dict[str, Any], settings: Settings, lookup: Callable[[str], str | None]) -> Destination:
    return build_destination({"kind": target["kind"], **target["config"]}, data_dir=Path(settings.data_dir), secret_store=lookup,
                             s3_client=S3_CLIENT, sftp_client=SFTP_CLIENT, gdrive_http=GDRIVE_HTTP)


def _load(db: Database, settings: Settings, target_id: str) -> tuple[dict[str, Any], Callable[[str], str | None]]:
    with db.connection(mode="read", label="offbox.load") as conn:
        t = offbox_store.get_target(conn, target_id)
        if t is None:
            raise OffboxError("target_missing", "no such target")
        return t, offbox_store.secret_lookup(conn, Path(settings.data_dir))


def own_mark(db: Database) -> str:
    """OFFBOX-OWN-COPIES-2820: what the names of this installation's copies carry. Derived from its id, which no backup carries and no restore
    changes: a computer that was restored from another one's copy sends, and removes, copies of its own."""
    from .bundle import installation_id

    with db.connection(mode="read", label="offbox.owner") as conn:
        iid = installation_id(conn)
    if iid is None:
        with db.write_aside(label="offbox.owner") as conn:
            iid = installation_id(conn, create=True)
    return mark_of(iid)


def mark_of(iid: str) -> str:
    return hashlib.sha256(f"arx off-box copies {iid}".encode()).hexdigest()[:12]


def latest_archive(settings: Settings) -> Path | None:
    return backup_svc.latest(settings)


def view(conn: Any, target: dict[str, Any]) -> dict[str, Any]:
    """What the API shows: the configuration without the credential references, which secrets are set, the last runs."""
    cfg = {k: v for k, v in target["config"].items() if k not in CREDENTIAL_FIELDS.get(target["kind"], ())}
    state = offbox_store.secret_state(conn, target["id"])
    last = {a: (offbox_store.runs(conn, target["id"], 1, a) or [None])[0] for a in ("push", "test", "drill")}
    out = {**{k: target[k] for k in ("id", "name", "kind", "enabled", "retention", "revision", "updated_at")}, "config": cfg,
           "secrets": {f: bool(state.get(f, {}).get("configured")) for f in CREDENTIAL_FIELDS.get(target["kind"], ())},
           "last": last}
    if target["kind"] == "gdrive":  # GDRIVEBK-2310: whether an account is connected / a consent is waiting (never the token)
        from . import offbox_gdrive_connect

        out["gdrive"] = {"connected": out["secrets"].get("refresh_token", False), "pending": offbox_gdrive_connect.pending(target["id"]),
                         "connected_at": state.get("refresh_token", {}).get("updated_at")}
    return out


def _notify(db: Database, target: dict[str, Any], result: dict[str, Any]) -> None:
    from . import notify

    code = result.get("error") or ""
    try:
        with db.connection(label="offbox.notify") as conn:
            if result.get("ok"):
                notify.emit_full(conn, notify.Signal(SOURCE, "system", f"offbox:{target['id']}", resolve=True, params={"name": target["name"]}))
            else:
                notify.emit_full(conn, notify.Signal(SOURCE, "system", f"offbox:{target['id']}",
                                                     params={"name": target["name"], "detail": REASON_HE.get(code, sysnote("offbox.transfer_error"))}))
    except Exception:  # noqa: BLE001 - the alert never breaks the backup loop
        log.warning("off-box alert could not be recorded", exc_info=True)


def _record(db: Database, target_id: str, action: str, trigger: str, result: dict[str, Any]) -> None:
    try:
        with db.write_aside(label="offbox.run") as conn:
            run_id = offbox_store.start_run(conn, target_id, action, trigger)
            offbox_store.finish_run(conn, run_id, result)
    except Exception:  # noqa: BLE001
        log.warning("off-box run could not be recorded", exc_info=True)


def run_push(db: Database, settings: Settings, target_id: str, *, trigger: str, archive: Path | None = None, dry_run: bool = False,
             alert: bool | None = None) -> dict[str, Any]:
    """Seal + upload + verify + prune the newest valid backup (or `archive`) to one target. Never raises for a transfer problem:
    the answer says ok / error. `alert` (default: the daily trigger raises / resolves `backup.offbox_failed`, any other trigger only
    resolves it on success)."""
    if not _LOCK.acquire(blocking=False):
        raise OffboxError("push_running", "another off-box transfer is running")
    try:
        target, lookup = _load(db, settings, target_id)
        archive = archive or latest_archive(settings)
        if archive is None:
            result: dict[str, Any] = {"ok": False, "error": "archive_missing", "dry_run": dry_run, "verified": False, "deleted": []}
        else:
            try:
                key = offbox_keys.load(Path(settings.data_dir), create=True).active_key()
                dest = _build(target, settings, lookup)
            except OffboxError as exc:
                result = {"ok": False, "error": exc.code, "dry_run": dry_run, "verified": False, "deleted": [], "object": None}
            else:
                try:
                    result = push(archive, dest, key, policy=RetentionPolicy(**(target["retention"] or {})), dry_run=dry_run,
                                  workdir=workdir(settings), left_out=backup_svc.entry(archive)["missing_parts"] if archive.is_file() else (), owner=own_mark(db),
                                  hold_before=backup_measured.held_before(settings))
                finally:
                    dest.close()
        result.pop("destination", None)  # describe() is safe, but the run row and the answer do not need it
        _record(db, target_id, "dry_run" if dry_run else "push", trigger, result)
        # the daily push raises / resolves the alert; an administrator's own push only resolves it (its failure is on the screen)
        if not dry_run and (alert if alert is not None else (trigger == "daily" or bool(result.get("ok")))):
            _notify(db, target, result)
        if not result.get("ok"):
            log.warning("off-box push to target %s (%s): %s", target_id, trigger, result.get("error"))
        return result
    finally:
        _LOCK.release()


def run_check(db: Database, settings: Settings, target_id: str, *, trigger: str = "manual") -> dict[str, Any]:
    """The connection test: a tiny marker written, read back and deleted (backup_offbox.check_connection)."""
    if not _LOCK.acquire(blocking=False):
        raise OffboxError("push_running", "another off-box transfer is running")
    try:
        target, lookup = _load(db, settings, target_id)
        try:
            dest = _build(target, settings, lookup)
        except OffboxError as exc:
            result: dict[str, Any] = {"ok": False, "error": exc.code, "steps": []}
        else:
            try:
                result = check_connection(dest, workdir=workdir(settings))
            finally:
                dest.close()
        result.pop("destination", None)
        _record(db, target_id, "test", trigger, result)
        return result
    finally:
        _LOCK.release()


def after_backup(db: Database, settings: Settings, archive_name: str | None = None, *, only: list[str | None] | None = None) -> list[dict[str, Any]]:
    """Called by the daily backup loop: push the new archive to every enabled target. `only` (BACKUP-CHECKED-2830, another attempt): the targets it
    failed at, without one that has this archive by now; None among them: the targets themselves could not be read. Never raises."""
    out: list[dict[str, Any]] = []
    try:
        with db.connection(mode="read", label="offbox.targets") as conn:
            targets = offbox_store.list_targets(conn, enabled_only=True)
            if only is not None:
                targets = [t for t in targets if (None in only or t["id"] in only) and not _has(conn, t["id"], archive_name)]
    except Exception:  # noqa: BLE001 - a database before migration 0136, or a locked moment: the loop tries again
        log.warning("off-box targets could not be read", exc_info=True)
        return [{"target": None, "ok": False, "error": "targets_unread"}]
    archive = backup_svc.backups_dir(settings) / archive_name if archive_name else None
    for t in targets:
        try:
            out.append({"target": t["id"], **run_push(db, settings, t["id"], trigger="daily", archive=archive)})
        except Exception as exc:  # noqa: BLE001
            log.warning("off-box push to target %s failed: %s", t["id"], type(exc).__name__)
            out.append({"target": t["id"], "ok": False, "error": getattr(exc, "code", "push_failed")})
    return out


def _has(conn: Any, target_id: str, archive_name: str | None) -> bool:
    """This archive, or a newer one made here with everything in it, arrived at the target after the last failure there (somebody sent it by hand
    meanwhile): sending it again would only write over a good copy. What arrived before a failure is not counted: a failed transfer of the same archive
    replaces and removes it."""
    if not archive_name:
        return False
    this, made = re.compile(re.escape(Path(archive_name).stem) + r"(-arx[0-9a-f]+)?(-without-[a-z-]+)?\.zip\."), _STAMP.search(archive_name)
    for r in offbox_store.runs(conn, target_id, 20, "push"):
        if not (r["ok"] or r["verified"]):  # newest first
            return False
        name = r["object"] or ""
        sent = _STAMP.search(name)
        if this.match(name) or (made and sent and sent[1] > made[1] and not name.startswith("upload-") and "-without-" not in name):
            return True
    return False


def fetch_latest_copy(db: Database, settings: Settings, target_id: str, dest_dir: Path) -> dict[str, Any]:
    """The restore drill's source: the newest copy of this installation at the target (the newest of all when it
    has none there), downloaded and decrypted with the keyring into `dest_dir`.
    Returns {zip, object, key_id, sealed_bytes}; raises OffboxError (no copy, a key the ring does not hold, a damaged copy)."""
    target, lookup = _load(db, settings, target_id)
    keys = offbox_keys.load(Path(settings.data_dir)).key_map()
    if not keys:
        raise OffboxError("key_missing", "this installation holds no off-box key")
    dest = _build(target, settings, lookup)
    try:
        objects = dest.list()
        if not objects:
            raise OffboxError("object_missing", "the target holds no copy")
        mine = own_mark(db)
        newest = max(objects, key=lambda o: (owner_of(o.name) == mine, _stamp(o.name), o.name))  # names carry the archive's time stamp
        sealed = Path(dest_dir) / newest.name
        dest.get(newest.name, sealed)
    finally:
        dest.close()
    out = Path(dest_dir) / newest.name.removesuffix(".swxb")
    opened = open_file(sealed, out, keys)
    size = sealed.stat().st_size
    sealed.unlink(missing_ok=True)
    return {"zip": out, "object": newest.name, "key_id": opened["key_id"], "sealed_bytes": size}


def _stamp(name: str) -> str:
    from .backup_offbox import STAMP_RE

    m = STAMP_RE.search(name)
    return (m.group(1) + m.group(2)) if m else ""
