"""WISKEY-PKG-2590: Arx is the ONLY channel that distributes and installs WisKey (`hikvision_intercom`) - signed packages
(docs/wiskey/PACKAGE_CONTRACT_v1.md, docs/changes/WISKEY-PKG-2590.md).

What this module does, and nothing more:
- accepts a package from two sources: (a) the add-on's bundled folder (`/app/vendor/wiskey`, git-ignored and empty in the public
  repository; the add-on build copies whatever is there), (b) an administrator's upload through the API, (c) the updates source
  (services/wiskey_feed.py, WISKEY-FEED-2600: downloaded by Arx, then `accept`ed here with the signed index's word as `expect`);
- verifies every package with services/wiskey_package_verify.py (contract sections 2-4: paths, sizes, manifest, files, the ed25519
  signature with a PINNED key looked up by key_id, the key's optional `min_version` floor, the channel rule, acceptance) plus the
  Arx-side minimums (arx_min, bridge_min);
- stores accepted packages under `<data>/wiskey/packages/<version>/` (the newest 3 by version, never the installed one);
- installs a stored package into `<HA config>/custom_components/hikvision_intercom`: extracted next to the target first (a hidden
  staging folder in the same custom_components directory, so the swap is a rename), the previous folder copied to
  `<data>/wiskey/backups/<old-version>-<utc>/` (the newest 3 kept), then swapped by rename. A downgrade is refused unless the request
  explicitly allows it AND the installed package's `rollback_safe_to` permits the target;
- rolls back to the newest backup the same way;
- reports the installed version (the installed manifest.json) and whether the installed files still match the package they came from.

It NEVER restarts Home Assistant: after an install or a rollback the status says "Home Assistant restart needed" until an administrator
acknowledges the restart. It never touches any other folder of custom_components (the hidden staging / old folders it made itself
excepted), never the bridge, and never a setting other than its own `wiskey.package.lab_site`.

Closed codes only in results, audit rows and logs: a version, a sha256, a finding code and a path INSIDE the package - never a key, a
signature, an HA path or file content."""
from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import secrets
import shutil
import sqlite3
import stat
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Mapping

from .. import __version__
from ..config import Settings
from ..db import get_setting, now_iso, set_setting
from ..test_reset import register_reset
from . import wiskey_package_verify as pv

log = logging.getLogger("smplwise.wiskey.package")

DOMAIN = pv.DOMAIN
LAB_KEY = "wiskey.package.lab_site"  # "on" = this installation is the lab (lab packages allowed); anything else = a customer site
KEEP_PACKAGES = 3
KEEP_BACKUPS = 3
STAGING_PREFIX = ".wiskey-arx-staging-"
OLD_PREFIX = ".wiskey-arx-old-"
STATE_FILE = "state.json"
PINNED_KEYS_PATH = Path(__file__).with_name("wiskey_package_keys.json")
UPLOAD_MAX_BYTES = pv.MAX_ZIP_BYTES
_VERSION_DIR = re.compile(r"^[0-9A-Za-z.+-]{1,64}$")

# test seams: extra keys (tests inject a key made at test time) and their version floors, the extraction hook (a failure half-way)
EXTRA_KEYS: dict[str, Any] = {}
EXTRA_FLOORS: dict[str, str] = {}
EXTRACT_HOOK: Callable[[int, str], None] | None = None

_lock = threading.Lock()
_BUNDLED_CACHE: dict[str, tuple[tuple[int, int], dict[str, Any]]] = {}  # path -> ((size, mtime_ns), verdict)


def _reset() -> None:
    global EXTRACT_HOOK
    EXTRA_KEYS.clear()
    EXTRA_FLOORS.clear()
    EXTRACT_HOOK = None
    _BUNDLED_CACHE.clear()


register_reset(__name__, ("EXTRA_KEYS", "EXTRA_FLOORS", "EXTRACT_HOOK", "_BUNDLED_CACHE"), _reset)


class PackageRefused(Exception):
    """A closed refusal: `code`, an HTTP status, and the verifier's findings (codes + package paths)."""

    def __init__(self, code: str, status: int = 409, findings: list[dict[str, str]] | None = None, version: str | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.status = status
        self.findings = findings or []
        self.version = version


# ---------------------------------------------------------------- places

def data_root(settings: Settings) -> Path:
    return Path(settings.data_dir) / "wiskey"


def packages_dir(settings: Settings) -> Path:
    return data_root(settings) / "packages"


def backups_dir(settings: Settings) -> Path:
    return data_root(settings) / "backups"


def incoming_dir(settings: Settings) -> Path:
    return data_root(settings) / "incoming"


def vendor_dir() -> Path | None:
    """The bundled packages: SW_WISKEY_VENDOR_DIR, the add-on image copy, or the repository checkout (development)."""
    env = os.environ.get("SW_WISKEY_VENDOR_DIR")
    candidates = [Path(env)] if env else [Path("/app/vendor/wiskey")]
    if not env:
        parents = Path(__file__).resolve().parents
        if len(parents) > 3:
            candidates.append(parents[3] / "vendor" / "wiskey")  # smplwise_vms/vendor/wiskey in a checkout
    for c in candidates:
        if c.is_dir():
            return c
    return None


def ha_config_dir() -> Path | None:
    from . import bridge_install

    return bridge_install.ha_config_dir()


def pinned_keys() -> dict[str, Any]:
    keys = pv.load_pinned_keys(PINNED_KEYS_PATH)
    keys.update(EXTRA_KEYS)
    return keys


def key_floors() -> dict[str, str]:
    """SEC-2600-LOW finding 8a: key_id -> the optional `min_version` of its row in wiskey_package_keys.json (no row value = no floor)."""
    floors = pv.load_key_floors(PINNED_KEYS_PATH)
    floors.update(EXTRA_FLOORS)
    return floors


def lab_site(conn: sqlite3.Connection) -> bool:
    return get_setting(conn, LAB_KEY) == "on"


def set_lab_site(conn: sqlite3.Connection, value: bool) -> tuple[str, str]:
    before = "on" if lab_site(conn) else "off"
    after = "on" if value else "off"
    set_setting(conn, LAB_KEY, after)
    return before, after


# ---------------------------------------------------------------- the persisted state

def _read_state(settings: Settings) -> dict[str, Any]:
    try:
        doc = json.loads((data_root(settings) / STATE_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return doc if isinstance(doc, dict) else {}


def _write_state(settings: Settings, doc: dict[str, Any]) -> None:
    root = data_root(settings)
    root.mkdir(parents=True, exist_ok=True)
    tmp = root / f".{STATE_FILE}.{secrets.token_hex(4)}"
    tmp.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, root / STATE_FILE)


def _update_state(settings: Settings, **changes: Any) -> dict[str, Any]:
    doc = _read_state(settings)
    doc.update(changes)
    _write_state(settings, doc)
    return doc


def _result(settings: Settings, action: str, ok: bool, code: str, version: str | None = None,
            findings: list[dict[str, str]] | None = None, **extra: Any) -> dict[str, Any]:
    res = {"action": action, "ok": ok, "code": code, "version": version, "at": now_iso(), "findings": list(findings or [])[:200], **extra}
    _update_state(settings, last_result=res)
    return res


@contextmanager
def _busy() -> Iterator[None]:
    if not _lock.acquire(blocking=False):
        raise PackageRefused("busy", 409)
    try:
        yield
    finally:
        _lock.release()


# ---------------------------------------------------------------- verification (+ the Arx-side rules)

def _ha_version() -> str | None:
    try:
        from . import ha_sync

        v = ha_sync.STATE.ha_version
    except Exception:  # noqa: BLE001 - unknown is fine: the rule is then not checked
        return None
    return v if isinstance(v, str) else None


def _ha_key(v: Any) -> tuple[int, int, int] | None:
    m = re.match(r"^(\d{4})\.(\d{1,2})\.(\d{1,3})", v) if isinstance(v, str) else None
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def _bridge_version() -> str | None:
    from . import bridge_install

    src = bridge_install.source_dir()
    return bridge_install.read_version(src) if src else None


def arx_findings(manifest: dict[str, Any]) -> list[pv.Finding]:
    """The rules only Arx can check: this Arx release and its bridge are new enough, and the known Home Assistant version."""
    out: list[pv.Finding] = []
    arx_min = manifest.get("arx_min")
    if pv.semver_compare(__version__, arx_min) == -1:
        out.append(pv.Finding("error", "arx_too_old", f"needs Arx {arx_min}, this is {__version__}"))
    bridge_min, bridge = manifest.get("bridge_min"), _bridge_version()
    if bridge and pv.semver_compare(bridge, bridge_min) == -1:
        out.append(pv.Finding("error", "bridge_too_old", f"needs bridge {bridge_min}, this Arx ships {bridge}"))
    ha_min, ha = _ha_key(manifest.get("ha_min")), _ha_key(_ha_version())
    if ha_min and ha and ha < ha_min:
        out.append(pv.Finding("error", "ha_too_old", f"needs Home Assistant {manifest.get('ha_min')}"))
    return out


def check(path: Path, *, site_is_lab: bool, file_name: str | None = None) -> pv.Result:
    r = pv.verify(path, keys=pinned_keys(), file_name=file_name, site_is_lab=site_is_lab, min_versions=key_floors())
    if r.manifest is not None and r.signature_ok:
        r.findings.extend(arx_findings(r.manifest))
    return r


def _findings(r: pv.Result) -> list[dict[str, str]]:
    return [f.as_dict() for f in r.findings]


def summary(manifest: dict[str, Any], *, zip_sha256: str, size: int, source: str, accepted_at: str | None) -> dict[str, Any]:
    acc = manifest.get("acceptance") or {}
    log_ = manifest.get("changelog") or {}
    return {
        "version": manifest["version"],
        "channel": manifest["channel"],
        "built_at": manifest["built_at"],
        "accepted_at": accepted_at,
        "source": source,
        "git_tag": manifest["git_tag"],
        "key_id": manifest["key_id"],
        "zip_sha256": zip_sha256,
        "size": size,
        "files": len(manifest.get("files") or []),
        "ha_min": manifest["ha_min"],
        "arx_min": manifest["arx_min"],
        "bridge_min": manifest["bridge_min"],
        "rollback_safe_to": manifest["rollback_safe_to"],
        "migrations": manifest["migrations"],
        "changelog_he": log_.get("he", ""),
        "changelog_en": log_.get("en", ""),
        "acceptance": {"suite": acc.get("suite", ""), "passed": acc.get("passed", 0), "failed": acc.get("failed", 0),
                       "not_run": acc.get("not_run", 0)},
    }


# ---------------------------------------------------------------- the store

def _stored(settings: Settings) -> list[dict[str, Any]]:
    """The accepted packages (meta.json + the zip), newest version first."""
    out: list[dict[str, Any]] = []
    root = packages_dir(settings)
    if not root.is_dir():
        return out
    for d in root.iterdir():
        if not d.is_dir() or d.is_symlink():
            continue
        try:
            meta = json.loads((d / "meta.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(meta, dict) or meta.get("version") != d.name:
            continue
        zp = d / pv.file_name_for(d.name)
        if zp.is_file():
            out.append({**meta, "_zip": zp})
    out.sort(key=lambda m: pv.semver_key(m["version"]) or (), reverse=True)
    return out


def _prune_store(settings: Settings, keep_version: str | None) -> None:
    rows = _stored(settings)
    kept = 0
    for row in rows:
        if row["version"] == keep_version:
            continue
        kept += 1
        if kept > KEEP_PACKAGES:
            shutil.rmtree(Path(row["_zip"]).parent, ignore_errors=True)


def _store(settings: Settings, src: Path, r: pv.Result, source: str) -> tuple[str, dict[str, Any]]:
    """Copy an accepted package into the store. ('stored' | 'already_stored', meta). A different file under a version that is already
    stored is refused: a delivered version is never overwritten (contract section 5)."""
    version = r.version or ""
    if not _VERSION_DIR.match(version):
        raise PackageRefused("package_refused", 422, [{"level": "error", "code": "manifest_field", "detail": "version"}])
    d = packages_dir(settings) / version
    meta_path = d / "meta.json"
    if d.is_dir():
        try:
            old = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            old = None
        if isinstance(old, dict) and old.get("zip_sha256") == r.zip_sha256 and (d / pv.file_name_for(version)).is_file():
            return "already_stored", old
        if isinstance(old, dict) and (d / pv.file_name_for(version)).is_file():
            raise PackageRefused("version_conflict", 409, version=version)
        shutil.rmtree(d, ignore_errors=True)  # a half-written folder of an interrupted store
    d.parent.mkdir(parents=True, exist_ok=True)
    tmp = d.parent / f".{version}.{secrets.token_hex(4)}"
    tmp.mkdir()
    try:
        shutil.copyfile(src, tmp / pv.file_name_for(version))
        meta = summary(r.manifest or {}, zip_sha256=r.zip_sha256 or "", size=r.zip_bytes, source=source, accepted_at=now_iso())
        (tmp / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, d)
    except OSError:
        shutil.rmtree(tmp, ignore_errors=True)
        raise PackageRefused("store_failed", 500, version=version) from None
    return "stored", meta


def expect_findings(manifest: dict[str, Any], expect: Mapping[str, Any]) -> list[pv.Finding]:
    """WISKEY-FEED-2600: the package must say what the signed feed index said about it (a field per finding, `index_mismatch`)."""
    return [pv.Finding("error", "index_mismatch", field) for field, want in expect.items() if manifest.get(field) != want]


def accept(settings: Settings, path: Path, *, site_is_lab: bool, source: str, file_name: str | None = None,
           expect: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """Verify a package file and store it. Raises PackageRefused (with the findings) when it is not accepted. `expect` (the updates
    source, WISKEY-FEED-2600): manifest fields the package must carry (version, channel, arx_min, rollback_safe_to of the signed index)."""
    action = "download" if source == "feed" else "upload"
    with _busy():
        r = check(path, site_is_lab=site_is_lab, file_name=file_name)
        if r.ok and expect and r.manifest is not None:
            r.findings.extend(expect_findings(r.manifest, expect))
        if not r.ok:
            _result(settings, action, False, "package_refused", r.version, _findings(r))
            raise PackageRefused("package_refused", 422, _findings(r), r.version)
        try:
            state, meta = _store(settings, path, r, source)
        except PackageRefused as exc:
            _result(settings, action, False, exc.code, exc.version, exc.findings)
            raise
        _prune_store(settings, _installed_record(settings).get("version"))
        return _result(settings, action, True, state, r.version, _findings(r), zip_sha256=r.zip_sha256)


def receive_upload(settings: Settings, stream: Any, *, site_is_lab: bool) -> dict[str, Any]:
    """An administrator's upload: copied in chunks into `<data>/wiskey/incoming` (refused past the size cap), then `accept`ed."""
    inc = incoming_dir(settings)
    inc.mkdir(parents=True, exist_ok=True)
    tmp = inc / f"upload-{secrets.token_hex(8)}.zip"
    total = 0
    try:
        with open(tmp, "xb") as out:
            while True:
                chunk = stream.read(pv.CHUNK)
                if not chunk:
                    break
                total += len(chunk)
                if total > UPLOAD_MAX_BYTES:
                    _result(settings, "upload", False, "too_large", None,
                            [{"level": "error", "code": "zip_too_large", "detail": f"limit {UPLOAD_MAX_BYTES} bytes"}])
                    raise PackageRefused("too_large", 413, [{"level": "error", "code": "zip_too_large", "detail": f"limit {UPLOAD_MAX_BYTES}"}])
                out.write(chunk)
        return accept(settings, tmp, site_is_lab=site_is_lab, source="upload")
    finally:
        tmp.unlink(missing_ok=True)


# ---------------------------------------------------------------- the bundled folder

def bundled(settings: Settings, *, site_is_lab: bool) -> list[dict[str, Any]]:
    """Every `wiskey-ha-*.zip` of the bundled folder with its verdict (cached by size + mtime: a 40 MB zip is not re-hashed per view)."""
    d = vendor_dir()
    if d is None:
        return []
    out = []
    for p in sorted(d.glob("wiskey-ha-*.zip")):
        try:
            st = p.stat()
        except OSError:
            continue
        stamp = (st.st_size, st.st_mtime_ns)
        key = f"{p}|{int(site_is_lab)}"
        hit = _BUNDLED_CACHE.get(key)
        if hit and hit[0] == stamp:
            out.append(hit[1])
            continue
        r = check(p, site_is_lab=site_is_lab, file_name=p.name)
        verdict: dict[str, Any] = {"file": p.name, "ok": r.ok, "version": r.version, "codes": r.codes, "_path": str(p)}
        if r.ok and r.manifest is not None:
            verdict["package"] = summary(r.manifest, zip_sha256=r.zip_sha256 or "", size=r.zip_bytes, source="bundled", accepted_at=None)
        if len(_BUNDLED_CACHE) > 64:
            _BUNDLED_CACHE.clear()
        _BUNDLED_CACHE[key] = (stamp, verdict)
        out.append(verdict)
    return out


# ---------------------------------------------------------------- the installed tree

def _installed_record(settings: Settings) -> dict[str, Any]:
    rec = _read_state(settings).get("installed")
    return rec if isinstance(rec, dict) else {}


def _tree_rows(target: Path) -> dict[str, tuple[str, int]] | None:
    """path (relative, POSIX) -> (sha256, size) of the installed folder; build junk left out. None when it holds a link or a special file."""
    out: dict[str, tuple[str, int]] = {}
    for root, dirs, files in os.walk(target, followlinks=False):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for d in dirs:
            if os.path.islink(os.path.join(root, d)):
                return None
        for f in files:
            full = os.path.join(root, f)
            mode = os.lstat(full).st_mode
            if stat.S_ISLNK(mode) or not stat.S_ISREG(mode):
                return None
            if f.endswith((".pyc", ".pyo")):
                continue
            h = hashlib.sha256()
            size = 0
            with open(full, "rb") as fh:
                for chunk in iter(lambda: fh.read(pv.CHUNK), b""):
                    h.update(chunk)
                    size += len(chunk)
            out[Path(os.path.relpath(full, target)).as_posix()] = (h.hexdigest(), size)
    return out


def _target(cfg: Path) -> Path:
    return cfg / "custom_components" / DOMAIN


def read_installed_version(target: Path) -> str | None:
    try:
        v = json.loads((target / "manifest.json").read_text(encoding="utf-8")).get("version")
    except (OSError, ValueError, AttributeError):
        return None
    return v if isinstance(v, str) and len(v) <= 64 else None


def installed_view(settings: Settings, cfg: Path | None) -> dict[str, Any]:
    """state: not_mapped | absent | present | link | not_a_folder; integrity: match | modified | replaced | unknown | not_installed."""
    rec = _installed_record(settings)
    base = {"state": "not_mapped", "version": None, "integrity": "not_installed", "changed": 0, "from_package": False,
            "installed_at": rec.get("installed_at"), "rollback_safe_to": rec.get("rollback_safe_to")}
    if cfg is None:
        return base
    target = _target(cfg)
    if target.is_symlink():
        return {**base, "state": "link", "integrity": "unknown"}
    if not target.exists():
        return {**base, "state": "absent"}
    if not target.is_dir():
        return {**base, "state": "not_a_folder", "integrity": "unknown"}
    version = read_installed_version(target)
    view = {**base, "state": "present", "version": version, "integrity": "unknown"}
    if not rec or not isinstance(rec.get("files"), dict):
        return view
    if rec.get("version") != version:
        return {**view, "integrity": "replaced"}
    rows = _tree_rows(target)
    if rows is None:
        return {**view, "integrity": "modified", "changed": 1, "from_package": True}
    want = {k: (v[0], v[1]) for k, v in rec["files"].items()}
    changed = len(set(want) ^ set(rows)) + sum(1 for k in set(want) & set(rows) if want[k] != rows[k])
    return {**view, "integrity": "match" if changed == 0 else "modified", "changed": changed, "from_package": True}


def _record_of(manifest: dict[str, Any], zip_sha256: str, source: str) -> dict[str, Any]:
    pre = len(pv.COMPONENT_PREFIX)
    return {
        "version": manifest["version"],
        "zip_sha256": zip_sha256,
        "channel": manifest["channel"],
        "rollback_safe_to": manifest["rollback_safe_to"],
        "source": source,
        "installed_at": now_iso(),
        "files": {row["path"][pre:]: [row["sha256"], row["size"]] for row in manifest["files"]},
    }


def _sweep(cc: Path) -> None:
    """Remove the hidden staging / old folders an interrupted run of THIS module left in custom_components (only those names, only real
    folders, never a link, never anything else).

    SEC-2600-LOW finding 7: when the add-on stopped between the two renames of `_swap`, the integration folder is absent and the
    previous tree sits in a `.wiskey-arx-old-*` folder - the only in-place copy. Then exactly one such folder is renamed back, never
    deleted; with more than one it is not known which was the integration last, so all are kept and nothing is guessed (the backup
    under <data>/wiskey/backups stays for the administrator's rollback). Old folders are deleted only while the integration folder exists."""
    if not cc.is_dir():
        return
    target = cc / DOMAIN
    olds = [p for p in cc.iterdir() if p.name.startswith(OLD_PREFIX) and p.is_dir() and not p.is_symlink()]
    if olds and not os.path.lexists(target):
        if len(olds) == 1:
            try:
                olds[0].rename(target)
                log.warning("WisKey: an interrupted folder swap was found; the previous integration folder was put back")
            except OSError as exc:  # kept aside as it is; the next sweep tries again
                log.warning("WisKey: putting back the previous integration folder failed (%s); it is kept", type(exc).__name__)
        else:
            log.warning("WisKey: the integration folder is missing and %d set-aside folders exist; none is removed", len(olds))
        olds = []
    for p in cc.iterdir():
        if p.name.startswith(STAGING_PREFIX) and p.is_dir() and not p.is_symlink():
            shutil.rmtree(p, ignore_errors=True)
    for p in olds:
        shutil.rmtree(p, ignore_errors=True)


def _utc_stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")


def _backups(settings: Settings) -> list[dict[str, Any]]:
    """The backups, newest first: {dir, version, at, record}."""
    root = backups_dir(settings)
    out = []
    if not root.is_dir():
        return out
    for d in root.iterdir():
        if not d.is_dir() or d.is_symlink() or not (d / DOMAIN).is_dir():
            continue
        try:
            meta = json.loads((d / "backup.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(meta, dict) and isinstance(meta.get("at"), str):
            out.append({"dir": d, "version": meta.get("version"), "at": meta["at"], "stamp": meta.get("stamp", ""),
                        "record": meta.get("record") if isinstance(meta.get("record"), dict) else None})
    out.sort(key=lambda b: (b["stamp"], b["at"]), reverse=True)
    return out


def _backup(settings: Settings, target: Path, version: str | None, record: dict[str, Any] | None) -> Path:
    """Copy the installed folder into `<data>/wiskey/backups/<version>-<utc>/` (before anything changes); keep the newest KEEP_BACKUPS."""
    stamp = _utc_stamp()
    label = version if version and _VERSION_DIR.match(version) else "unknown"
    dest = backups_dir(settings) / f"{label}-{stamp}"
    tmp = backups_dir(settings) / f".{label}-{stamp}.partial"
    tmp.mkdir(parents=True)
    try:
        shutil.copytree(target, tmp / DOMAIN, symlinks=True, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        rec = record if record and record.get("version") == version else None
        (tmp / "backup.json").write_text(json.dumps({"version": version, "at": now_iso(), "stamp": stamp, "record": rec}, ensure_ascii=False),
                                         encoding="utf-8")
        os.replace(tmp, dest)
    except OSError:
        shutil.rmtree(tmp, ignore_errors=True)
        raise
    return dest


def _prune_backups(settings: Settings) -> None:
    for b in _backups(settings)[KEEP_BACKUPS:]:
        shutil.rmtree(b["dir"], ignore_errors=True)
    root = backups_dir(settings)
    if root.is_dir():
        for p in root.iterdir():
            if p.name.endswith(".partial") and p.is_dir() and not p.is_symlink():
                shutil.rmtree(p, ignore_errors=True)


def _swap(staging: Path, target: Path) -> None:
    """The atomic step: the old folder aside (a rename), the staged folder in (a rename), the old one removed. A failure of the second
    rename puts the old folder back."""
    old = target.with_name(OLD_PREFIX + secrets.token_hex(6))
    had = target.exists()
    if had:
        target.rename(old)
    try:
        staging.rename(target)
    except OSError:
        if had:
            old.rename(target)
        raise
    if had:
        shutil.rmtree(old, ignore_errors=True)


# ---------------------------------------------------------------- install / rollback

def _find(settings: Settings, version: str, *, site_is_lab: bool) -> dict[str, Any]:
    for row in _stored(settings):
        if row["version"] == version:
            return row
    for b in bundled(settings, site_is_lab=site_is_lab):
        if b.get("version") == version and b.get("ok"):
            return {"version": version, "_zip": Path(b["_path"]), "_bundled": True, "source": "bundled"}
    raise PackageRefused("package_not_found", 404, version=version)


def install(settings: Settings, version: str, *, site_is_lab: bool, allow_downgrade: bool = False) -> dict[str, Any]:
    """Install a stored (or bundled) package. Raises PackageRefused with a closed code; returns the result (`installed` |
    `already_installed`). Never restarts Home Assistant."""
    with _busy():
        try:
            return _install(settings, version, site_is_lab=site_is_lab, allow_downgrade=allow_downgrade)
        except PackageRefused as exc:
            _result(settings, "install", False, exc.code, exc.version or version, exc.findings)
            raise


def _install(settings: Settings, version: str, *, site_is_lab: bool, allow_downgrade: bool) -> dict[str, Any]:
    row = _find(settings, version, site_is_lab=site_is_lab)
    zpath = Path(row["_zip"])
    r = check(zpath, site_is_lab=site_is_lab, file_name=zpath.name)  # again: the stored file and the site's channel may have changed
    if not r.ok or r.manifest is None:
        raise PackageRefused("package_refused", 422, _findings(r), version)
    if row.get("_bundled"):
        _store(settings, zpath, r, "bundled")
    manifest = r.manifest
    cfg = ha_config_dir()
    if cfg is None:
        raise PackageRefused("ha_config_not_mapped", 409, version=version)
    cc = cfg / "custom_components"
    cc.mkdir(exist_ok=True)
    _sweep(cc)
    target = _target(cfg)
    if target.is_symlink() or (target.exists() and not target.is_dir()):
        raise PackageRefused("installed_not_a_folder", 409, version=version)
    installed = read_installed_version(target) if target.is_dir() else None
    rec = _installed_record(settings)
    if target.is_dir():
        order = pv.semver_compare(version, installed)
        if order is None:
            raise PackageRefused("installed_version_unknown", 409, version=version)
        if order < 0:
            if not allow_downgrade:
                raise PackageRefused("downgrade_refused", 409, version=version)
            safe = rec.get("rollback_safe_to") if rec.get("version") == installed else None
            if not safe or pv.semver_compare(version, safe) in (None, -1):
                raise PackageRefused("downgrade_not_safe", 409, version=version)
        if order == 0 and installed_view(settings, cfg)["integrity"] == "match" and rec.get("zip_sha256") == r.zip_sha256:
            return _result(settings, "install", True, "already_installed", version, restart_needed=False)
    staging = cc / (STAGING_PREFIX + secrets.token_hex(6))
    try:
        n = pv.extract_component(zpath, staging, manifest, on_file=EXTRACT_HOOK)
    except (ValueError, OSError) as exc:
        shutil.rmtree(staging, ignore_errors=True)
        code = exc.args[0] if isinstance(exc, ValueError) and exc.args and isinstance(exc.args[0], str) else type(exc).__name__
        raise PackageRefused("extract_failed", 500, [{"level": "error", "code": str(code)[:60], "detail": ""}], version) from None
    backup = None
    try:
        if target.is_dir():
            backup = _backup(settings, target, installed, rec)
        _swap(staging, target)
    except OSError as exc:
        shutil.rmtree(staging, ignore_errors=True)
        if backup is not None:
            shutil.rmtree(backup, ignore_errors=True)
        raise PackageRefused("swap_failed", 500, [{"level": "error", "code": type(exc).__name__, "detail": ""}], version) from None
    _prune_backups(settings)
    _update_state(settings, installed=_record_of(manifest, r.zip_sha256 or "", row.get("source") or "upload"), restart_needed=True,
                  restart_since=now_iso())
    _prune_store(settings, version)
    log.info("WisKey %s installed into custom_components (%d files); Home Assistant restart needed", version, n)
    return _result(settings, "install", True, "installed", version, from_version=installed, files=n, restart_needed=True)


def rollback(settings: Settings) -> dict[str, Any]:
    """Put back the newest backup (the same atomic way). Refused when the installed package's `rollback_safe_to` forbids that version."""
    with _busy():
        try:
            return _rollback(settings)
        except PackageRefused as exc:
            _result(settings, "rollback", False, exc.code, exc.version, exc.findings)
            raise


def _rollback(settings: Settings) -> dict[str, Any]:
    backups = _backups(settings)
    if not backups:
        raise PackageRefused("no_backup", 409)
    b = backups[0]
    cfg = ha_config_dir()
    if cfg is None:
        raise PackageRefused("ha_config_not_mapped", 409, version=b["version"])
    cc = cfg / "custom_components"
    cc.mkdir(exist_ok=True)
    _sweep(cc)
    target = _target(cfg)
    if target.is_symlink() or (target.exists() and not target.is_dir()):
        raise PackageRefused("installed_not_a_folder", 409, version=b["version"])
    installed = read_installed_version(target) if target.is_dir() else None
    rec = _installed_record(settings)
    view = installed_view(settings, cfg)
    if rec and rec.get("version") == installed and installed and b["version"] and pv.semver_compare(b["version"], installed) == -1:
        safe = rec.get("rollback_safe_to")
        if not safe or pv.semver_compare(b["version"], safe) in (None, -1):
            raise PackageRefused("rollback_not_safe", 409, version=b["version"])
    staging = cc / (STAGING_PREFIX + secrets.token_hex(6))
    try:
        shutil.copytree(b["dir"] / DOMAIN, staging, symlinks=True)
    except OSError as exc:
        shutil.rmtree(staging, ignore_errors=True)
        raise PackageRefused("extract_failed", 500, [{"level": "error", "code": type(exc).__name__, "detail": ""}], b["version"]) from None
    keep_current = None
    try:
        # the current tree is kept too unless it is an unmodified stored package (that one can always be installed again)
        stored_versions = {s["version"] for s in _stored(settings)}
        if target.is_dir() and not (view["integrity"] == "match" and installed in stored_versions):
            keep_current = _backup(settings, target, installed, rec)
        _swap(staging, target)
    except OSError as exc:
        shutil.rmtree(staging, ignore_errors=True)
        if keep_current is not None:
            shutil.rmtree(keep_current, ignore_errors=True)
        raise PackageRefused("swap_failed", 500, [{"level": "error", "code": type(exc).__name__, "detail": ""}], b["version"]) from None
    shutil.rmtree(b["dir"], ignore_errors=True)  # the backup that was put back is used up
    _prune_backups(settings)
    record = b["record"] if b["record"] and b["record"].get("version") == b["version"] else None
    _update_state(settings, installed=record, restart_needed=True, restart_since=now_iso())
    log.info("WisKey rolled back to %s; Home Assistant restart needed", b["version"])
    return _result(settings, "rollback", True, "rolled_back", b["version"], from_version=installed, restart_needed=True)


def acknowledge_restart(settings: Settings) -> bool:
    """The administrator says Home Assistant was restarted (Arx never restarts it). Returns whether a restart was pending."""
    with _busy():
        was = bool(_read_state(settings).get("restart_needed"))
        _update_state(settings, restart_needed=False, restart_since=None)
        return was


# ---------------------------------------------------------------- the view

def status(settings: Settings, *, site_is_lab: bool) -> dict[str, Any]:
    cfg = ha_config_dir()
    if cfg is not None:
        _sweep_quiet(cfg)
    doc = _read_state(settings)
    installed = installed_view(settings, cfg)
    packages: list[dict[str, Any]] = []
    seen: set[str] = set()
    for row in _stored(settings):
        meta = {k: v for k, v in row.items() if not k.startswith("_")}
        packages.append(meta)
        seen.add(row["version"])
    bundle_rows = []
    for b in bundled(settings, site_is_lab=site_is_lab):
        bundle_rows.append({"file": b["file"], "ok": b["ok"], "version": b["version"], "codes": list(b["codes"])})
        if b.get("ok") and b.get("package") and b["version"] not in seen:
            packages.append(dict(b["package"]))
            seen.add(b["version"])
    packages.sort(key=lambda m: pv.semver_key(m["version"]) or (), reverse=True)
    floors = key_floors()
    for p in packages:
        refused = None
        floor = floors.get(p.get("key_id"))
        if p["channel"] == "lab" and not site_is_lab:
            refused = "lab_package_at_customer_site"
        elif floor is not None and pv.semver_compare(p["version"], floor) in (None, -1):
            refused = "below_min_version"  # stored before the floor was pinned: install checks again and refuses it
        elif installed["state"] == "present" and installed["version"]:
            order = pv.semver_compare(p["version"], installed["version"])
            if order == -1:
                refused = "downgrade"
        p["installed"] = installed["state"] == "present" and installed["version"] == p["version"]
        p["refused"] = refused
    last = doc.get("last_result") if isinstance(doc.get("last_result"), dict) else None
    return {
        "lab_site": site_is_lab,
        "ha_config": "mapped" if cfg is not None else "not_mapped",
        "installed": installed,
        "packages": packages,
        "bundled": bundle_rows,
        "backups": [{"version": b["version"], "at": b["at"]} for b in _backups(settings)],
        "restart_needed": bool(doc.get("restart_needed")),
        "restart_since": doc.get("restart_since") if doc.get("restart_needed") else None,
        "busy": _lock.locked(),
        "last_result": last,
        "keys_pinned": len(pinned_keys()),
        "limits": {"max_zip_bytes": pv.MAX_ZIP_BYTES, "max_files": pv.MAX_FILES, "keep_packages": KEEP_PACKAGES, "keep_backups": KEEP_BACKUPS},
    }


def _sweep_quiet(cfg: Path) -> None:
    if not _lock.acquire(blocking=False):
        return  # a run is using its staging folder right now
    try:
        _sweep(cfg / "custom_components")
    except OSError:
        pass
    finally:
        _lock.release()
