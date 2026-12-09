"""Android app download offer on the Arx sign-in page (owner request 2026-10-06; bundled file, owner decision 2026-10-06).

A site administrator can switch the offer off (`app.android_offer` = "false", ANDROID-OFFER-SWITCH-2610, owner decision
2026-12-09): then nothing is offered from any source. While it is on (the default), three sources, in this order:
1. an address an administrator saved (`app.android_url`, https only; optional version label and SHA-256) - the override,
   but only when its version label is the same as or newer than the next source's (an older or unlabelled one loses);
2. the signed release APK that ships INSIDE the add-on image (`<downloads_dir>/SmplWiseArx.apk` + the sidecar
   `SmplWiseArx.apk.json`), served from the public route `auth/app-download/file`. Its SHA-256 and size are computed here
   (never trusted from a label); the sidecar carries the version and the application id and is validated on every read;
3. the built-in default (ANDROID-DEFAULT-URL-2610, owner-approved): the signed release published as a GitHub release asset
   (`BUILTIN_DEFAULT`). The add-on built from the `addon` branch carries no APK, so without it a site offered nothing.
For an https address (1 and 3) the browser follows the link itself; the server never fetches an external address (no
outbound request, so no SSRF surface), and the SHA-256 shown is informational: the server has not checked the remote file.
`public_offer` is the ONLY thing the pre-login route returns: url / version / sha256 (+ size and `bundled` for the local
file, + size and `builtin` for the built-in default). The APK is never committed to git; the release process places it in
the build context.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import sqlite3
import stat
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from ..db import get_setting
from ..errors import ApiError
from ..test_reset import register_reset

KEY_URL = "app.android_url"
KEY_VERSION = "app.android_version"
KEY_SHA256 = "app.android_sha256"
# ANDROID-OFFER-SWITCH-2610 (owner decision 2026-12-09): "true" (default) = the sign-in page offers the app; "false" = it offers
# nothing at all - not the saved address, not the bundled file, not the built-in default (and the bundled file route answers 404).
KEY_OFFER = "app.android_offer"
DEFAULTS: dict[str, str] = {KEY_URL: "", KEY_VERSION: "", KEY_SHA256: "", KEY_OFFER: "true"}

APK_NAME = "SmplWiseArx.apk"
SIDECAR_NAME = APK_NAME + ".json"
APPLICATION_ID = "com.smplwise.arx.app"
BUNDLED_URL = "api/v1/auth/app-download/file"  # relative to the Arx page (<remote_path>/), so it works behind any tunnel host
MAX_APK_BYTES = 200 * 1024 * 1024  # size sanity cap: anything larger is not offered
MAX_SIDECAR_BYTES = 4096
MIME = "application/vnd.android.package-archive"
log = logging.getLogger("smplwise.app_download")

MAX_URL = 2000
_VERSION_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._+\- ]{0,31}$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


@dataclass(frozen=True)
class BuiltinDefault:
    url: str
    version: str
    sha256: str
    size: int


# ANDROID-DEFAULT-URL-2610: the ONE place the built-in default lives. The signed Android app 2.1.2 (versionCode 6; the release
# key of 2.1.1, so 2.1.1 updates in place - docs/changes/ANDROID-211.md, ANDROID-212.md), published as a GitHub release asset;
# offered when no administrator address is saved and no APK is bundled in the image. Update all four values together when a
# new app release is published.
BUILTIN_DEFAULT = BuiltinDefault(
    url="https://github.com/jonioliel/smplwise-bms/releases/download/android-2.1.2/SmplWiseArx-2.1.2.apk",
    version="2.1.2",
    sha256="36f551b8221c22d9772e36b8533d2430514856203f0291388c71a1993d12534b",
    size=1_997_218,
)


def valid_url(raw: Any) -> str | None:
    """The address when it is a plain https URL (a host, no credentials, no whitespace or control characters), else None."""
    if not isinstance(raw, str):
        return None
    value = raw.strip()
    if not value or len(value) > MAX_URL or any(c.isspace() or ord(c) < 32 or ord(c) == 127 for c in value) or "\\" in value:
        return None
    try:
        parts = urlsplit(value)
        host = parts.hostname
        parts.port  # noqa: B018 - raises ValueError on a bad port
    except ValueError:
        return None
    if parts.scheme != "https" or not host or parts.username is not None or parts.password is not None:
        return None
    return value


def normalize(changes: dict[str, Any]) -> None:
    """Validate and normalise the `app.android_*` keys of a settings patch in place (422 with a Hebrew message)."""
    if KEY_URL in changes:
        raw = changes[KEY_URL]
        if (raw or "").strip():
            ok = valid_url(raw)
            if ok is None:
                raise ApiError(422, "validation", "כתובת ההורדה חייבת להיות כתובת https תקינה.", details={KEY_URL: "https_url_required"})
            changes[KEY_URL] = ok
        else:
            changes[KEY_URL] = ""
    if KEY_VERSION in changes:
        value = (changes[KEY_VERSION] or "").strip()
        if value and not _VERSION_RE.fullmatch(value):
            raise ApiError(422, "validation", "תווית הגרסה: עד 32 תווים (אותיות, ספרות, נקודה, מקף).", details={KEY_VERSION: "invalid"})
        changes[KEY_VERSION] = value
    if KEY_SHA256 in changes:
        value = (changes[KEY_SHA256] or "").strip().lower()
        if value and not _SHA_RE.fullmatch(value):
            raise ApiError(422, "validation", "SHA-256: 64 תווים הקסדצימליים.", details={KEY_SHA256: "invalid"})
        changes[KEY_SHA256] = value
    if KEY_OFFER in changes and changes[KEY_OFFER] not in ("true", "false"):  # ANDROID-OFFER-SWITCH-2610 (the patch model's pattern too)
        raise ApiError(422, "validation", "הצגת הורדת האפליקציה: true או false.", details={KEY_OFFER: "invalid"})


def offer_enabled(conn: sqlite3.Connection) -> bool:
    """ANDROID-OFFER-SWITCH-2610: whether the sign-in page may offer the app at all. Only a stored "false" switches it off; a
    missing or corrupt row reads as the default (on)."""
    return get_setting(conn, KEY_OFFER, "true") != "false"  # the same rule as the page's offerSwitchOn (frontend/src/arx/android-download.ts)


@dataclass(frozen=True)
class Bundled:
    path: Path
    version: str
    sha256: str
    size: int

    @property
    def etag(self) -> str:
        return f'"{self.sha256}"'

    @property
    def filename(self) -> str:
        return f"SmplWiseArx-{self.version.replace(' ', '_')}.apk"


_cache_lock = threading.Lock()
_cache: dict[str, tuple[tuple, Bundled | None]] = {}


def _regular_file(path: Path, root: Path) -> os.stat_result | None:
    """The stat of `path` when it is a regular file (no symlink) directly inside `root`, else None."""
    try:
        if path.is_symlink() or path.parent.resolve() != root.resolve():
            return None
        st = os.stat(path)
    except OSError:
        return None
    return st if stat.S_ISREG(st.st_mode) else None


def _sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def _validate(apk: Path, side: Path, apk_size: int, side_size: int) -> Bundled | None:
    if not 0 < apk_size <= MAX_APK_BYTES or not 0 < side_size <= MAX_SIDECAR_BYTES:
        log.warning("bundled APK refused: size out of range")
        return None
    try:
        meta = json.loads(side.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        log.warning("bundled APK refused: sidecar unreadable")
        return None
    if not isinstance(meta, dict) or meta.get("applicationId") != APPLICATION_ID:
        log.warning("bundled APK refused: sidecar applicationId mismatch")
        return None
    version = meta.get("version")
    if not isinstance(version, str) or not _VERSION_RE.fullmatch(version.strip()):
        log.warning("bundled APK refused: sidecar version invalid")
        return None
    try:
        digest = _sha256_of(apk)
    except OSError:
        return None
    declared = meta.get("sha256")  # optional: when the release process recorded one, it must match the file
    if declared is not None and (not isinstance(declared, str) or declared.strip().lower() != digest):
        log.warning("bundled APK refused: sidecar sha256 does not match the file")
        return None
    return Bundled(path=apk, version=version.strip(), sha256=digest, size=apk_size)


def load_bundled(downloads_dir: Path | None) -> Bundled | None:
    """The validated bundled APK, or None (absent, too large, sidecar missing / malformed / for another application id, a
    sidecar hash that does not match the file). Hash and size are computed once per (mtime, size) of the two files."""
    if downloads_dir is None:
        return None
    apk, side = downloads_dir / APK_NAME, downloads_dir / SIDECAR_NAME
    st_a, st_s = _regular_file(apk, downloads_dir), _regular_file(side, downloads_dir)
    if st_a is None or st_s is None:
        return None
    key = (st_a.st_mtime_ns, st_a.st_size, st_s.st_mtime_ns, st_s.st_size)
    with _cache_lock:
        hit = _cache.get(str(apk))
        if hit and hit[0] == key:
            return hit[1]
    result = _validate(apk, side, st_a.st_size, st_s.st_size)
    with _cache_lock:
        _cache[str(apk)] = (key, result)
    return result


# test-only: test seam / test double - product code never calls it; used by tests/test_app_download.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def reset_cache_for_tests() -> None:
    with _cache_lock:
        _cache.clear()


_NUMERIC_VERSION_RE = re.compile(r"^(\d{1,6})\.(\d{1,6})(?:\.(\d{1,6}))?(?!\d)")


def version_key(version: str | None) -> tuple[int, int, int] | None:
    """`major.minor[.patch]` as numbers ("2.1.1", "2.1.1-rc1", "9.9" -> (9, 9, 0)); None for an empty or unparsable label."""
    m = _NUMERIC_VERSION_RE.match((version or "").strip())
    return (int(m[1]), int(m[2]), int(m[3] or 0)) if m else None


def builtin_offer() -> dict[str, Any] | None:
    """The built-in default as an offer, validated like a stored row (a bad edit of the constants offers nothing)."""
    d = BUILTIN_DEFAULT
    if valid_url(d.url) is None or not _VERSION_RE.fullmatch(d.version) or not _SHA_RE.fullmatch(d.sha256) or d.size <= 0:
        log.warning("built-in Android download default refused: invalid constants")
        return None
    return {"url": d.url, "version": d.version, "sha256": d.sha256, "size": d.size, "builtin": True}


def _saved_offer(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """The administrator's address (re-validated on read: a corrupt stored row is ignored) with its labels, or None."""
    url = valid_url(get_setting(conn, KEY_URL, "") or "")
    if url is None:
        return None
    version = (get_setting(conn, KEY_VERSION, "") or "").strip()
    sha = (get_setting(conn, KEY_SHA256, "") or "").strip().lower()
    return {"url": url, "version": version if _VERSION_RE.fullmatch(version) else "", "sha256": sha if _SHA_RE.fullmatch(sha) else ""}


@dataclass(frozen=True)
class Resolution:
    offer: dict[str, Any] | None
    source: str  # "setting" | "bundled" | "builtin" | "none" | "off" (ANDROID-OFFER-SWITCH-2610: the administrator switched it off)
    saved_version: str  # the administrator's version label ("" when none is saved or it is unlabelled)
    superseded: bool  # an administrator's address is saved but an older or unlabelled version lost to `offer`


def resolve(conn: sqlite3.Connection, downloads_dir: Path | None = None) -> Resolution:
    """Which offer the sign-in page gets. The fallback is the bundled file, else the built-in default. An administrator's
    address wins over it only when its version label is the same or newer (ANDROID-DEFAULT-URL-2610, lead decision on review
    M2): an older or unlabelled saved address must not silently keep offering an old app (a 2.0.x APK with the lost key).
    ANDROID-OFFER-SWITCH-2610: with `app.android_offer` = "false" nothing is offered from any source (source "off")."""
    saved = _saved_offer(conn)
    if not offer_enabled(conn):
        return Resolution(None, "off", saved["version"] if saved else "", False)
    b = load_bundled(downloads_dir)
    if b is not None:
        fallback: dict[str, Any] | None = {"url": BUNDLED_URL, "version": b.version, "sha256": b.sha256, "size": b.size, "bundled": True}
        fsource = "bundled"
    else:
        fallback, fsource = builtin_offer(), "builtin"
    if saved is None:
        return Resolution(fallback, fsource if fallback else "none", "", False)
    if fallback is None:
        return Resolution(saved, "setting", saved["version"], False)
    mine, theirs = version_key(saved["version"]), version_key(fallback["version"])
    if mine is not None and (theirs is None or mine >= theirs):
        return Resolution(saved, "setting", saved["version"], False)
    return Resolution(fallback, fsource, saved["version"], True)


def public_offer(conn: sqlite3.Connection, downloads_dir: Path | None = None) -> dict[str, Any]:
    """What the pre-login page may know: `{"android": {"url", "version", "sha256"[, "size", "bundled" | "builtin"]}}`
    (see `resolve`). `{"android": None}` when an administrator switched the offer off (ANDROID-OFFER-SWITCH-2610), or if the
    built-in default itself were invalid (guarded by a test)."""
    return {"android": resolve(conn, downloads_dir).offer}


def admin_status(conn: sqlite3.Connection, downloads_dir: Path | None = None) -> dict[str, Any]:
    """For Settings > Remote access (editors only): which source is offered, its version, and whether a saved address lost
    because its version is older or unlabelled (the screen then says so)."""
    r = resolve(conn, downloads_dir)
    return {"source": r.source, "offered_version": (r.offer or {}).get("version", ""), "saved_version": r.saved_version, "superseded": r.superseded}


register_reset(__name__, ("_cache",), reset_cache_for_tests)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
