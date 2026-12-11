"""WISKEY-FEED-2600: Arx downloads signed WisKey packages from the updates source by itself (docs/wiskey/FEED_PROTOCOL_v1.md,
docs/changes/WISKEY-FEED-2600.md). Storage-agnostic: the source is any HTTPS address that answers the protocol.

What this module does, and nothing more:
- keeps the source's settings (`wiskey.package.feed.*`, kept by the settings backup like every `wiskey.package.` key): the address
  (https only), the per-site license key (SEALED with the per-install key, write-only: a reader sees "set" and the last 4 characters),
  the channel (`stable`, or `lab` only at a site marked as the lab), the check interval (hours, 0 = off), automatic download (default
  on) and automatic installation (default OFF: installing stays the administrator's click with backup and rollback, as in 2.59);
- checks the source: GET `<source>/v1/<channel>/index.json` with `Authorization: Bearer <license>` - the ONLY things Arx sends are the
  license, its own version and the channel. The answer is a signed index (ed25519 with a PINNED key of services/wiskey_package_keys.json,
  the same key and file as the packages, over a context string + the exact index bytes);
- downloads the newest package the index offers that this site may use (streamed to disk, size cap, deadline, retries with backoff),
  checks its size and sha256 against the signed index, then hands it to services/wiskey_package.accept: the SAME verifier as a manual
  upload, plus the check that the package manifest says what the index said (version, channel, arx_min, rollback_safe_to). An accepted
  package is stored as "available"; nothing is installed unless automatic installation is on (then only an upgrade of an installed
  WisKey, through the same install with backup);
- records the outcome (`<data>/wiskey/feed.json`) and audits every check, download and refusal with closed codes only.

Never in a log line, an audit row, a state file or an answer: the license key (only `set` and its last 4 characters), a signature, the
index or package bytes, a package address (it may carry a pre-signed query). The license is sent only to the source's own origin: a
package address on another origin (object storage) gets no Authorization header, also after a redirect.

FEED-SSRF-NAVFIT-2600: the address is a caller-supplied URL that the server fetches, so it passes the partner webhook's target check
(services/partner/ssrf.py: names, and EVERY resolved address globally routable - no private, loopback, link-local / metadata, CGNAT,
multicast, reserved, documentation, ULA, mapped / NAT64 / 6to4 / Teredo forms, this machine, the trusted proxies): when it is saved
(resolved and refused: `feed_url_refused`, or `feed_url_unresolved` when the name does not resolve), and again on every hop of every
fetch (the index, each redirect, each package address, also on another origin). The real transport connects only to an address it
has just resolved AND checked itself (`_PinnedBackend.connect_tcp`): no second resolution between the check and the socket, so a DNS
answer that changes (rebinding) cannot steer the connection; TLS (SNI + certificate) and Host stay the name. No proxy variables.

FEED-SSRF-FIX-2600 (review of the above):
- saving a new address resolves it OUTSIDE the database's write lock (db.unlocked), so a slow resolver never stalls other writers;
- the pin tries EVERY checked address of the name in the resolver's order (a dual-stack host with a broken IPv6 route, a CDN whose
  first answer is down), within the connect timeout; one refused answer still refuses the whole name;
- on the real transport the hop check does no lookup (the connect-time check is the one that decides): syntax, the scheme, the port,
  the refused names and an IP literal only. A transport that does not pin (a test's MockTransport) gets the full check per hop;
- a redirect target refused only on its syntax, its scheme or its port is `redirect_refused` (a package address: `entry_url_invalid`),
  never `feed_url_refused` (which says "internal address"); a `#fragment` in a Location is dropped; a redirect target may be up to
  HOP_URL_MAX characters (a pre-signed object-storage query);
- this machine's own addresses are listed once per run (Guard), and every lookup is bounded by RESOLVE_TIMEOUT_S (or what is left of
  the connect timeout).

WISKEY-ONECLICK-2630 (docs/changes/WISKEY-ONECLICK-2630.md): the same source is the download service, and the per-site key is a
DOWNLOAD key, not a licence (the wire and the stored setting keep the name `license`):
- "install the latest" (`check(..., install=True)`, POST .../feed/install-latest): one run reads the signed index, downloads the newest
  package this site may use (or takes the one already downloaded), verifies it with the same verifier and installs it through the same
  wiskey_package.install - also a FIRST install, never a downgrade. Home Assistant is never restarted: the answer says a restart is
  needed;
- DEFAULT_SOURCE_URL: the address used while the administrator has not typed one (empty until the owner deploys the service; a release
  sets it). The key then is the only thing a site types;
- automatic installation installs only a `stable` package, and also one that was downloaded before the switch was turned on;
- the view carries `one_click`: one closed state for the simple panel (never "installed" before the files on disk say so).

REVIEW-2630 M3: the first scheduled check runs 2 minutes after start-up, possibly before HA sync has told the Home Assistant version,
and an unchecked `ha_min` must not let an automatic install through. An automatic install while wiskey_package.auto_wait_reason() says
the Home Assistant (or bridge) version is unknown is "not yet": the package stays downloaded, nothing is verified for an install and
no audit row is written; `auto_wait` in feed.json says so, and the next tick after the version became known runs ONE check (trigger
`versions_known`) that installs. The administrator's "install the latest" keeps its rules.

REVIEW-2630 L7: an automatic install of a stored package that is refused (not for a passing reason: TRANSIENT_INSTALL_CODES) is
remembered in feed.json (`auto_refused`: version, sha256, code, and what the verdict depended on - this Arx, the Home Assistant and
bridge versions, the installed WisKey, the lab mark). The following scheduled checks do not verify the zip again and write no further
denied row until one of those changes, a new package comes, or the source's settings change (update_settings forgets it). The
administrator's click always tries; a successful install forgets it."""
from __future__ import annotations

import base64
import binascii
import hashlib
import json
import logging
import os
import re
import secrets
import sqlite3
import threading
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Mapping
from urllib.parse import urljoin, urlsplit

import httpcore
import httpx
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from .. import __version__
from ..audit import audit
from ..config import Settings
from ..db import Database, get_setting, set_setting, unlocked
from ..test_reset import register_reset
from . import connection_store
from .partner import ssrf
from . import wiskey_package as wp
from . import wiskey_package_verify as pv

log = logging.getLogger("smplwise.wiskey.feed")

PREFIX = "wiskey.package.feed."  # backup.SETTINGS_KEEP_PREFIXES keeps "wiskey.package." (never exported, never restored)
URL_KEY = PREFIX + "url"
LICENSE_KEY = PREFIX + "license"  # the sealed blob (connection_store.seal_wiskey_feed_license)
CHANNEL_KEY = PREFIX + "channel"
INTERVAL_KEY = PREFIX + "interval_h"
AUTO_DOWNLOAD_KEY = PREFIX + "auto_download"
AUTO_INSTALL_KEY = PREFIX + "auto_install"
# WISKEY-ONECLICK-2630: the download service's address while the administrator has typed none. EMPTY until the owner has approved and
# deployed the service (no cloud resource exists yet); the release that follows the deployment sets it, and a site then types its key only
DEFAULT_SOURCE_URL = ""
SETTING_KEYS = (URL_KEY, LICENSE_KEY, CHANNEL_KEY, INTERVAL_KEY, AUTO_DOWNLOAD_KEY, AUTO_INSTALL_KEY)

STATE_FILE = "feed.json"
RID = "wiskey.package.feed"
PROTOCOL = 1
INDEX_KIND = "wiskey-feed-index"
SIG_CONTEXT = b"wiskey-feed-index.v1\n"  # the signature covers SIG_CONTEXT + the exact index bytes (never a package manifest's)
INDEX_PATH = "v1/{channel}/index.json"
INDEX_MAX_BYTES = 1024 * 1024
MAX_ENTRIES = 50
MAX_REJECTED = 200
URL_MAX = 512
ENTRY_URL_MAX = 2048
INTERVAL_DEFAULT_H = 12
INTERVAL_MAX_H = 168
RETRY_AFTER_TRANSIENT_S = 3600  # after an offline / 5xx check the next one is in 1 h (or the interval, when shorter)
CONNECT_TIMEOUT_S = 10.0
RESOLVE_TIMEOUT_S = CONNECT_TIMEOUT_S  # one name lookup (a worker thread; no answer in time = no answer)
CONNECT_TRY_MIN_S = 3.0  # the pin's share of the connect timeout for one of several addresses is never less (unless less is left)
HOP_URL_MAX = 8192  # a redirect target (an object-storage pre-signed URL can carry a long token); a saved or listed address is capped lower
READ_TIMEOUT_S = 30.0
DOWNLOAD_DEADLINE_S = 600.0
INDEX_DEADLINE_S = DOWNLOAD_DEADLINE_S  # a source that trickles the index bytes is cut, as a download is (it holds the run lock)
LAST4_MIN_LEN = 16  # the last 4 characters of a shorter license would be too large a part of it
ATTEMPTS = 3
BACKOFF_S: tuple[float, ...] = (2.0, 8.0)
MAX_REDIRECTS = 3
FIRST_DELAY_S = 120
TICK_S = 60
ROUTE_WAIT_S = 25.0  # "check now" answers when the run ended, or after this long with `running`

OK_CODES = frozenset({"up_to_date", "available", "downloaded", "installed"})
# every other closed outcome of a run (the screen words each one; tests hold the list against the Hebrew catalogue)
ERROR_CODES = ("not_configured", "license_unreadable", "license_invalid", "license_forbidden", "channel_not_found", "feed_unavailable",
               "feed_offline", "feed_bad_answer", "redirect_refused", "index_invalid", "index_too_large", "index_signature_bad",
               "index_unknown_key", "index_wrong_channel", "index_expired", "index_replayed", "entry_url_invalid", "package_missing",
               "download_failed", "size_mismatch", "hash_mismatch", "package_refused", "version_conflict", "store_failed", "busy",
               "not_offered", "too_large", "wrong_channel", "feed_url_refused",
               # WISKEY-ONECLICK-2630: "install the latest"
               "no_package", "needs_newer_arx", "install_refused")
ONE_CLICK_STATES = ("working", "needs_source", "needs_key", "no_target", "restart_needed", "not_installed", "update_available",
                    "up_to_date", "not_checked", "problem")
TRANSIENT_CODES = frozenset({"feed_offline", "feed_unavailable", "download_failed", "busy"})

_LICENSE = re.compile(r"^[A-Za-z0-9._~+/=-]{8,512}$")  # an RFC 6750 b64token
_STAMP = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
_HEX64 = re.compile(r"^[0-9a-f]{64}$")
_REL_PATH = re.compile(r"^[A-Za-z0-9._~-]+(?:/[A-Za-z0-9._~-]+)*$")

ENVELOPE_FIELDS = ("format", "key_id", "index", "signature")
INDEX_FIELDS = ("format", "kind", "channel", "sequence", "generated_at", "expires_at", "key_id", "packages")
ENTRY_FIELDS = ("version", "channel", "sha256", "size", "url", "min_arx", "rollback_safe_to")
STORED_ENTRY_FIELDS = tuple(f for f in ENTRY_FIELDS if f != "url")  # feed.json keeps no package address (it may be pre-signed)
REMEMBERED_DOWNLOAD_CODES = frozenset({"hash_mismatch"})  # a size_mismatch may be a proxy that closed early: tried again
# REVIEW-2630 L7: an automatic install refused for one of these is no verdict on the package (another run, the disk): not remembered
TRANSIENT_INSTALL_CODES = frozenset({"busy", "extract_failed", "swap_failed", "store_failed"})

# test seams: the HTTP transport (httpx.MockTransport), the clock, the sleep between retries, the socket layer under the pinned
# transport (NETWORK: an httpcore.NetworkBackend; None = the real one). The resolver is services/partner/ssrf.RESOLVE.
TRANSPORT: httpx.BaseTransport | None = None
NETWORK: httpcore.NetworkBackend | None = None
CLOCK: Callable[[], datetime] = lambda: datetime.now(timezone.utc)  # noqa: E731
SLEEP: Callable[[float], None] = time.sleep

_run_lock = threading.Lock()
_thread: threading.Thread | None = None


def _reset() -> None:
    global TRANSPORT, NETWORK, CLOCK, SLEEP
    TRANSPORT = None
    NETWORK = None
    CLOCK = lambda: datetime.now(timezone.utc)  # noqa: E731
    SLEEP = time.sleep


register_reset(__name__, ("TRANSPORT", "NETWORK", "CLOCK", "SLEEP"), _reset)


class FeedError(Exception):
    """A closed refusal of a settings change or a run request: `code` and an HTTP status."""

    def __init__(self, code: str, status: int = 409) -> None:
        super().__init__(code)
        self.code = code
        self.status = status


class _Fail(Exception):
    """A failed step with a closed code (and the HTTP status when the source answered)."""

    transient = False

    def __init__(self, code: str, http_status: int | None = None, findings: list[dict[str, str]] | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.http_status = http_status
        self.findings = findings or []


class _Transient(_Fail):
    transient = True


# ---------------------------------------------------------------- time

def _iso(t: datetime) -> str:
    return t.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _parse(stamp: Any) -> datetime | None:
    if not isinstance(stamp, str) or not _STAMP.match(stamp):
        return None
    try:
        return datetime.strptime(stamp, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None


# ---------------------------------------------------------------- settings

def url_problem(raw: str) -> str | None:
    """None when `raw` is a usable source address: `https://host[:port][/path]`, no user info, query or fragment."""
    if not isinstance(raw, str) or not raw or len(raw) > URL_MAX or any(ord(c) < 33 or ord(c) == 127 for c in raw):
        return "feed_url_invalid"
    try:
        u = urlsplit(raw)
        port_ok = u.port is None or 0 < u.port < 65536
    except ValueError:
        return "feed_url_invalid"
    if u.scheme != "https" or not u.hostname or u.username or u.password or u.query or u.fragment or not port_ok:
        return "feed_url_invalid"
    return None


# ---------------------------------------------------------------- the address guard (FEED-SSRF-NAVFIT-2600)

ANY_PORT = range(1, 65536)  # the source may name its port (url_problem); the address rules are what guard it. A range: O(1) `in`, no set


def _resolve_bounded(host: str, timeout: float) -> list[str]:
    """ssrf.RESOLVE(host), given at most `timeout` seconds (a worker thread: getaddrinfo has no timeout of its own). No answer in time
    is no answer (the caller's `dns` path); the thread ends when the system resolver gives up."""
    box: list[list[str]] = []

    def work() -> None:
        try:
            box.append(list(ssrf.RESOLVE(host)))
        except Exception:  # noqa: BLE001 - no answer
            box.append([])

    t = threading.Thread(target=work, name="wiskey-feed-resolve", daemon=True)
    t.start()
    t.join(max(0.0, timeout))
    return box[0] if box else []


@dataclass(frozen=True)
class Guard:
    """The partner webhook's target check for the feed's addresses, with this installation's own names (the home system's host, the
    remote-access host) and its trusted proxies refused as well. This machine's own addresses are listed once per Guard (one run, or
    one save) and kept."""

    names: tuple[str, ...] = ()
    trusted: tuple[str, ...] = ()
    _own: dict[str, frozenset[str]] = field(default_factory=dict, compare=False, hash=False, repr=False)

    @classmethod
    def of(cls, settings: Any) -> "Guard":
        if settings is None:
            return cls()
        from .partner.webhooks import extra_names

        return cls(tuple(extra_names(settings)), tuple(str(p) for p in (getattr(settings, "trusted_proxies", None) or [])))

    def own(self, timeout: float | None = None) -> frozenset[str]:
        """This machine's addresses (its interfaces, and what its own name resolves to), once. A lookup that does not answer within
        `timeout` (None: RESOLVE_TIMEOUT_S) is `dns` (fail closed, not cached): a check never runs without them."""
        got = self._own.get("v")
        if got is None:
            box: list[frozenset[str]] = []

            def work() -> None:
                box.append(frozenset(ssrf.own_addresses()))

            t = threading.Thread(target=work, name="wiskey-feed-own", daemon=True)
            t.start()
            t.join(max(0.0, RESOLVE_TIMEOUT_S if timeout is None else timeout))
            if not box:
                raise ssrf.Refused("dns")
            got = self._own["v"] = box[0]
        return got

    def target(self, url: str) -> ssrf.Target:
        return ssrf.parse(url, ports=ANY_PORT, default_port=443, max_len=HOP_URL_MAX)

    def screen(self, url: str) -> None:
        """Everything but the name lookup: syntax, scheme, port, the refused names and an IP literal's address. Raises ssrf.Refused."""
        t = self.target(url)
        ssrf.screen(t, extra_names=self.names, trusted=self.trusted, own=self.own() if t.literal else ())

    def addresses(self, url: str, timeout: float | None = None) -> list[str]:
        """Resolve NOW and return EVERY address to connect to, in the resolver's order (each one checked); raises ssrf.Refused('syntax'
        | 'scheme' | 'port' | 'refused_name' | 'refused_address' | 'dns'). `timeout` bounds the lookups together (None:
        RESOLVE_TIMEOUT_S)."""
        t = self.target(url)
        budget = RESOLVE_TIMEOUT_S if timeout is None else timeout
        started = time.monotonic()
        own = self.own(budget)
        left = max(0.0, budget - (time.monotonic() - started))
        return ssrf.check_all(t, extra_names=self.names, trusted=self.trusted, own=own, resolve=lambda h: _resolve_bounded(h, left))

    def address(self, url: str) -> str:
        """The first of addresses()."""
        return self.addresses(url)[0]


def save_problem(url: str, guard: Guard) -> str | None:
    """None when the address may be saved; else the closed refusal code. Run only when the address changes."""
    try:
        guard.address(url)
    except ssrf.Refused as exc:
        if exc.code == "dns":
            return "feed_url_unresolved"
        return "feed_url_refused" if exc.code in ("refused_name", "refused_address") else "feed_url_invalid"
    return None


@dataclass(frozen=True)
class Config:
    url: str | None  # the address in use: the administrator's, else DEFAULT_SOURCE_URL
    url_default: bool  # no address was typed: `url` is the built-in one (WISKEY-ONECLICK-2630)
    license: str | None  # the plaintext, for the request only - never logged, returned or stored elsewhere
    license_state: str  # unset | set | unreadable
    channel: str  # what the administrator chose
    interval_h: int
    auto_download: bool
    auto_install: bool
    lab_site: bool

    @property
    def effective_channel(self) -> str:
        """`lab` only while the site is marked as the lab; a customer site always reads `stable`."""
        return "lab" if self.channel == "lab" and self.lab_site else "stable"

    @property
    def configured(self) -> bool:
        return bool(self.url) and bool(self.license)

    @property
    def license_last4(self) -> str | None:
        return self.license[-4:] if self.license and len(self.license) >= LAST4_MIN_LEN else None


def _flag(conn: sqlite3.Connection, key: str, default: bool) -> bool:
    v = get_setting(conn, key)
    return default if v not in ("on", "off") else v == "on"


def _interval(conn: sqlite3.Connection) -> int:
    raw = get_setting(conn, INTERVAL_KEY)
    try:
        n = int(raw) if raw is not None else INTERVAL_DEFAULT_H
    except ValueError:
        n = INTERVAL_DEFAULT_H
    return n if 0 <= n <= INTERVAL_MAX_H else INTERVAL_DEFAULT_H


def read_config(conn: sqlite3.Connection, data_dir: Path) -> Config:
    url = get_setting(conn, URL_KEY) or None
    if url and url_problem(url):
        url = None
    url_default = url is None
    if url is None:
        url = _default_url()
    blob = get_setting(conn, LICENSE_KEY)
    lic, lic_state = None, "unset"
    if blob:
        try:
            lic = connection_store.open_wiskey_feed_license(data_dir, blob)
            lic_state = "set"
        except connection_store.SecretError:  # key file gone or replaced: not configured (fail closed)
            lic, lic_state = None, "unreadable"
    channel = get_setting(conn, CHANNEL_KEY)
    return Config(url=url, url_default=url_default and url is not None, license=lic, license_state=lic_state, channel=channel if channel in pv.CHANNELS else "stable",
                  interval_h=_interval(conn), auto_download=_flag(conn, AUTO_DOWNLOAD_KEY, True),
                  auto_install=_flag(conn, AUTO_INSTALL_KEY, False), lab_site=wp.lab_site(conn))


def _default_url() -> str | None:
    """DEFAULT_SOURCE_URL when it is a usable address (the same rule as a typed one), else None."""
    return DEFAULT_SOURCE_URL if DEFAULT_SOURCE_URL and url_problem(DEFAULT_SOURCE_URL) is None else None


def _origin_of(raw: str | None) -> tuple[str, str, int] | None:
    """The origin (scheme, host, port) of a stored or typed address; None when there is none or it cannot be read."""
    if not raw:
        return None
    try:
        return _origin(raw)
    except ValueError:
        return None


def _host_of(raw: str | None) -> str | None:
    """The host name of an address for an audit row (with the port when it is not 443): never a path or a query."""
    o = _origin_of(raw)
    if o is None or not o[1]:
        return None
    return o[1] if o[2] == 443 else f"{o[1]}:{o[2]}"


def _origin_key(raw: str | None) -> str | None:
    o = _origin_of(raw)
    return f"{o[0]}://{o[1]}:{o[2]}" if o else None


def update_settings(conn: sqlite3.Connection, data_dir: Path, changes: Mapping[str, Any], *, settings: Any = None) -> list[dict[str, Any]]:
    """Apply an administrator's change. `changes` keys: url (str, "" clears), license (str), clear_license (bool), channel, interval_h,
    auto_download, auto_install. Raises FeedError (422 / 409) before anything is written. Returns one row per changed key:
    {key, before, after} - the license as `set` / `unset`, never its value; the address also with `before_host` / `after_host`.

    A change of the source's origin (scheme, host, port) deletes the stored license unless the same change carries a new one (the
    license was given for the old source and must never reach another one), and forgets the old source's replay floor, index and
    refused packages.

    A new address is resolved before it is saved: a name or an address the partner webhook's check refuses is `feed_url_refused`, a
    name that does not resolve is `feed_url_unresolved` (both 422). `settings` adds this installation's own names and trusted
    proxies to the refused list."""
    cfg = read_config(conn, data_dir)
    rows: list[dict[str, Any]] = []
    url = changes.get("url")
    if url is not None:
        url = url.strip()
        if url and url_problem(url):
            raise FeedError("feed_url_invalid", 422)
    lic = changes.get("license")
    if lic is not None and not (isinstance(lic, str) and _LICENSE.match(lic)):
        raise FeedError("license_invalid_format", 422)
    channel = changes.get("channel")
    if channel is not None and channel not in pv.CHANNELS:
        raise FeedError("channel_invalid", 422)
    if channel == "lab" and not cfg.lab_site:
        raise FeedError("channel_needs_lab_site", 409)
    interval = changes.get("interval_h")
    if interval is not None and not (type(interval) is int and 0 <= interval <= INTERVAL_MAX_H):
        raise FeedError("interval_invalid", 422)

    old_url = get_setting(conn, URL_KEY) or ""
    if url and url != old_url:
        # FEED-SSRF-FIX-2600 (M1): the lookup is network-bound - never under the write lock (db.py). Nothing was written yet, so
        # handing the lock on commits nothing; what another writer changed meanwhile is read again below
        with unlocked(conn):
            problem = save_problem(url, Guard.of(settings))
        if problem:
            raise FeedError(problem, 422)
        cfg = read_config(conn, data_dir)
        if channel == "lab" and not cfg.lab_site:
            raise FeedError("channel_needs_lab_site", 409)
        old_url = get_setting(conn, URL_KEY) or ""
    origin_changed = False
    if url is not None and url != old_url:
        set_setting(conn, URL_KEY, url)
        rows.append({"key": URL_KEY, "before": "set" if old_url else "unset", "after": "set" if url else "unset",
                     "before_host": _host_of(old_url), "after_host": _host_of(url)})
        # the origin in use: an empty address means the built-in one (WISKEY-ONECLICK-2630), so the key never follows a move to or
        # from it either
        origin_changed = _origin_key(old_url or _default_url()) != _origin_key(url or _default_url())
    if lic is not None:
        try:
            blob = connection_store.seal_wiskey_feed_license(data_dir, lic)
        except connection_store.SecretError:
            raise FeedError("license_store_failed", 500) from None
        set_setting(conn, LICENSE_KEY, blob)
        rows.append({"key": LICENSE_KEY, "before": cfg.license_state, "after": "set"})
    elif (changes.get("clear_license") or origin_changed) and get_setting(conn, LICENSE_KEY):
        conn.execute("DELETE FROM settings WHERE key = ?", (LICENSE_KEY,))
        row: dict[str, Any] = {"key": LICENSE_KEY, "before": cfg.license_state, "after": "unset"}
        if not changes.get("clear_license"):
            row["reason"] = "origin_changed"
        rows.append(row)
    if origin_changed:
        _forget_source(Path(data_dir) / "wiskey")
    if channel is not None and channel != cfg.channel:
        set_setting(conn, CHANNEL_KEY, channel)
        rows.append({"key": CHANNEL_KEY, "before": cfg.channel, "after": channel})
    if interval is not None and interval != cfg.interval_h:
        set_setting(conn, INTERVAL_KEY, str(interval))
        rows.append({"key": INTERVAL_KEY, "before": cfg.interval_h, "after": interval})
    for name, key, current in (("auto_download", AUTO_DOWNLOAD_KEY, cfg.auto_download), ("auto_install", AUTO_INSTALL_KEY, cfg.auto_install)):
        v = changes.get(name)
        if v is not None and bool(v) != current:
            set_setting(conn, key, "on" if v else "off")
            rows.append({"key": key, "before": "on" if current else "off", "after": "on" if v else "off"})
    if rows:  # REVIEW-2630 L7: a changed setting lets a once-refused automatic install be tried again
        _forget_auto_refusal(Path(data_dir) / "wiskey")
    return rows


# ---------------------------------------------------------------- the state file

SOURCE_STATE_KEYS = ("sequence", "index", "rejected")  # what belongs to one source: forgotten when the origin changes


def _state_path(settings: Settings) -> Path:
    return wp.data_root(settings) / STATE_FILE


def _read_state_at(root: Path) -> dict[str, Any]:
    try:
        doc = json.loads((root / STATE_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return doc if isinstance(doc, dict) else {}


def read_state(settings: Settings) -> dict[str, Any]:
    return _read_state_at(wp.data_root(settings))


def _forget_source(root: Path) -> None:
    """The source's origin changed: its replay floor, its last index and its refused packages do not hold the new one."""
    doc = _read_state_at(root)
    if not doc or not any(k in doc for k in (*SOURCE_STATE_KEYS, "origin")):
        return
    for k in (*SOURCE_STATE_KEYS, "origin"):
        doc.pop(k, None)
    _write_state_at(root, doc)


def _forget_auto_refusal(root: Path) -> None:
    doc = _read_state_at(root)
    if "auto_refused" in doc:
        doc.pop("auto_refused")
        _write_state_at(root, doc)


def _write_state(settings: Settings, doc: dict[str, Any]) -> None:
    _write_state_at(wp.data_root(settings), doc)


def _write_state_at(root: Path, doc: dict[str, Any]) -> None:
    root.mkdir(parents=True, exist_ok=True)
    tmp = root / f".{STATE_FILE}.{secrets.token_hex(4)}"
    tmp.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, root / STATE_FILE)


def next_check_at(cfg: Config, state: Mapping[str, Any], now: datetime) -> datetime | None:
    """When the scheduler runs the next check (None = never: the interval is 0 or the source is not configured)."""
    if cfg.interval_h == 0 or not cfg.configured:
        return None
    last = _parse(state.get("last_check_at"))
    if last is None:
        return now
    wait = cfg.interval_h * 3600
    if state.get("last_code") in TRANSIENT_CODES:
        wait = min(wait, RETRY_AFTER_TRANSIENT_S)
    return last + timedelta(seconds=wait)


# ---------------------------------------------------------------- the signed index (also the reference for WisKey's publisher)

def index_bytes_of(index: Mapping[str, Any]) -> bytes:
    """The canonical bytes a publisher signs (any bytes verify; this is only the reference form): the fields in protocol order, UTF-8,
    two-space indent, one final newline."""
    ordered = {k: index[k] for k in INDEX_FIELDS if k in index}
    return (json.dumps(ordered, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def sign_index(private_key: Ed25519PrivateKey, index_bytes: bytes, key_id: str) -> bytes:
    """The answer body of `index.json`: the envelope with the index bytes and the ed25519 signature over SIG_CONTEXT + those bytes."""
    env = {"format": PROTOCOL, "key_id": key_id, "index": base64.b64encode(index_bytes).decode("ascii"),
           "signature": base64.b64encode(private_key.sign(SIG_CONTEXT + index_bytes)).decode("ascii")}
    return (json.dumps(env, indent=2) + "\n").encode("utf-8")


def _b64(text: Any, limit: int) -> bytes | None:
    if not isinstance(text, str) or not text or len(text) > limit:
        return None
    try:
        return base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError):
        return None


def _entry_problem(e: Any, *, stored: bool = False) -> str | None:
    """None when `e` is a valid index row; `stored`: a row as feed.json keeps it (without its address)."""
    if not isinstance(e, dict) or set(e) != set(STORED_ENTRY_FIELDS if stored else ENTRY_FIELDS):
        return "fields"
    if not isinstance(e["version"], str) or pv.semver_key(e["version"]) is None or not wp._VERSION_DIR.match(e["version"]):
        return "version"
    if e["channel"] not in pv.CHANNELS:
        return "channel"
    if not (isinstance(e["sha256"], str) and _HEX64.match(e["sha256"])):
        return "sha256"
    if not (type(e["size"]) is int and 0 < e["size"] <= 2**40):
        return "size"
    if not stored and not (isinstance(e["url"], str) and 0 < len(e["url"]) <= ENTRY_URL_MAX):
        return "url"
    if pv.semver_key(e["min_arx"]) is None:
        return "min_arx"
    if not (e["rollback_safe_to"] == "" or pv.semver_key(e["rollback_safe_to"]) is not None):
        return "rollback_safe_to"
    return None


def parse_index(body: bytes, *, keys: Mapping[str, Ed25519PublicKey], channel: str, now: datetime, min_sequence: int) -> dict[str, Any]:
    """The verified index of `channel`, or _Fail with a closed code. The signature is checked BEFORE anything of the index is read."""
    try:
        env = pv._strict_json(body)
    except (ValueError, UnicodeDecodeError, RecursionError):
        raise _Fail("index_invalid") from None
    if not isinstance(env, dict) or set(env) != set(ENVELOPE_FIELDS) or not (type(env["format"]) is int and env["format"] == PROTOCOL):
        raise _Fail("index_invalid")
    kid = env["key_id"]
    if not isinstance(kid, str) or kid not in keys:
        raise _Fail("index_unknown_key")
    raw = _b64(env["index"], INDEX_MAX_BYTES * 2)
    sig = _b64(env["signature"], 200)
    if raw is None or sig is None or len(sig) != 64:
        raise _Fail("index_invalid")
    try:
        keys[kid].verify(sig, SIG_CONTEXT + raw)
    except InvalidSignature:
        raise _Fail("index_signature_bad") from None
    try:
        idx = pv._strict_json(raw)
    except (ValueError, UnicodeDecodeError, RecursionError):
        raise _Fail("index_invalid") from None
    if not isinstance(idx, dict) or set(idx) != set(INDEX_FIELDS) or idx["kind"] != INDEX_KIND or idx["format"] != PROTOCOL \
            or type(idx["format"]) is not int or idx["key_id"] != kid:
        raise _Fail("index_invalid")
    if idx["channel"] != channel:
        raise _Fail("index_wrong_channel")
    if not (type(idx["sequence"]) is int and 0 <= idx["sequence"] < 2**53):
        raise _Fail("index_invalid")
    generated, expires = _parse(idx["generated_at"]), _parse(idx["expires_at"])
    if generated is None or expires is None or not isinstance(idx["packages"], list) or len(idx["packages"]) > MAX_ENTRIES:
        raise _Fail("index_invalid")
    if expires <= now:
        raise _Fail("index_expired")
    if idx["sequence"] < min_sequence:
        raise _Fail("index_replayed")
    seen: set[str] = set()
    for e in idx["packages"]:
        if _entry_problem(e) is not None or e["version"] in seen:
            raise _Fail("index_invalid")
        seen.add(e["version"])
    return idx


# ---------------------------------------------------------------- HTTP

def _origin(url: str) -> tuple[str, str, int]:
    u = urlsplit(url)
    return (u.scheme, (u.hostname or "").lower(), u.port or 443)


def index_url(base: str, channel: str) -> str:
    return base.rstrip("/") + "/" + INDEX_PATH.format(channel=channel)


def package_url(base: str, channel: str, entry_url: str) -> str:
    """An entry's address: absolute https, or a plain relative path under `<source>/v1/<channel>/` (no `..`, no query)."""
    if entry_url.startswith("https://"):
        if url_problem(entry_url.split("?", 1)[0]) is not None:
            raise _Fail("entry_url_invalid")
        return entry_url
    if not _REL_PATH.match(entry_url) or any(p in (".", "..") for p in entry_url.split("/")):
        raise _Fail("entry_url_invalid")
    return index_url(base, channel).rsplit("/", 1)[0] + "/" + entry_url


class _ConnectRefused(_Fail):
    """Raised by the socket layer itself: httpcore and httpx re-raise it unchanged, so the run records `feed_url_refused`."""

    def __init__(self) -> None:
        super().__init__("feed_url_refused")


class _PinnedBackend(httpcore.NetworkBackend):
    """The only way the real transport opens a socket: the host is resolved ONCE here, every answer is checked (Guard.address), and
    the socket goes to that checked address - never to the name, so nothing resolves it again between the check and the connect.
    TLS still verifies the certificate against the name (httpcore passes the URL's host as server_hostname)."""

    def __init__(self, guard: Guard, inner: httpcore.NetworkBackend | None = None) -> None:
        self.guard = guard
        self.inner = inner or httpcore.SyncBackend()

    def connect_tcp(self, host: str, port: int, timeout: float | None = None, local_address: str | None = None,
                    socket_options: Any = None) -> httpcore.NetworkStream:
        """Resolve once, check EVERY answer, then try the checked addresses in the resolver's order until one connects (FEED-SSRF-
        FIX-2600 M2: as socket.create_connection did for the name). The lookups and the attempts share `timeout`; an address gets
        an equal share of what is left, at least CONNECT_TRY_MIN_S."""
        name = host.strip().lower().rstrip(".")
        started = time.monotonic()
        try:
            ips = self.guard.addresses(f"https://[{name}]:{port}/" if ":" in name else f"https://{name}:{port}/", timeout=timeout)
        except ssrf.Refused as exc:
            if exc.code == "dns":
                raise httpcore.ConnectError("dns") from None  # no answer: a network failure (feed_offline), not a refusal
            raise _ConnectRefused() from None
        last: Exception | None = None
        for i, ip in enumerate(ips):
            share = None
            if timeout is not None:
                left = timeout - (time.monotonic() - started)
                if left <= 0:
                    break
                share = max(left / (len(ips) - i), min(left, CONNECT_TRY_MIN_S))
            try:
                return self.inner.connect_tcp(ip, port, timeout=share, local_address=local_address, socket_options=socket_options)
            except (httpcore.ConnectError, httpcore.ConnectTimeout) as exc:
                last = exc
        if last is not None:
            raise last
        raise httpcore.ConnectTimeout("no time left to connect")

    def connect_unix_socket(self, path: str, timeout: float | None = None, socket_options: Any = None) -> httpcore.NetworkStream:
        raise _ConnectRefused()

    def sleep(self, seconds: float) -> None:
        self.inner.sleep(seconds)


class _PinnedTransport(httpx.HTTPTransport):
    """httpx's own transport (no proxy variables) over a connection pool whose sockets come from _PinnedBackend only."""

    def __init__(self, guard: Guard) -> None:
        super().__init__(trust_env=False)
        if type(getattr(self, "_pool", None)) is not httpcore.ConnectionPool:  # an httpx that builds its pool otherwise: fail closed
            raise RuntimeError("wiskey feed: unsupported httpx transport layout")
        self._pool = httpcore.ConnectionPool(ssl_context=httpx.create_ssl_context(trust_env=False),
                                             network_backend=_PinnedBackend(guard, NETWORK))


class _FeedClient(httpx.Client):
    guard: Guard
    pinned: bool  # the real transport: its connect-time check resolves and decides (_vet_hop does no lookup of its own)


def _client(guard: Guard | None = None) -> _FeedClient:
    guard = guard or Guard()
    client = _FeedClient(timeout=httpx.Timeout(READ_TIMEOUT_S, connect=CONNECT_TIMEOUT_S),
                         transport=TRANSPORT if TRANSPORT is not None else _PinnedTransport(guard), follow_redirects=False, trust_env=False)
    client.guard = guard
    client.pinned = isinstance(client._transport, _PinnedTransport)
    return client


def _headers(cfg: Config, url: str) -> dict[str, str]:
    h = {"user-agent": f"smplwise-arx/{__version__}"}
    if cfg.url and _origin(url) == _origin(cfg.url):  # the license and the channel go to the source's own origin only
        h["authorization"] = f"Bearer {cfg.license}"
        h["x-arx-version"] = __version__
        h["x-arx-channel"] = cfg.effective_channel
    return h


def _vet_hop(client: httpx.Client, url: str, invalid: str) -> None:
    """Every hop is checked again before a request is built (the address may have been saved before this check existed, or its name
    may answer differently today). A refused name or address is `feed_url_refused`; a name without an answer is `feed_offline`; an
    address refused only on its syntax, scheme or port is `invalid` (the caller's code: `redirect_refused` for a redirect target,
    `entry_url_invalid` for a package address) - it is not an internal address.
    On the real (pinned) transport this does no name lookup: _PinnedBackend.connect_tcp resolves, checks every answer and connects to
    a checked one, and that check is the one that decides. Any other transport gets the full check here."""
    guard = getattr(client, "guard", None) or Guard()
    try:
        if getattr(client, "pinned", False):
            guard.screen(url)
        else:
            guard.address(url)
    except ssrf.Refused as exc:
        if exc.code == "dns":
            raise _Transient("feed_offline") from None
        if exc.code in ("refused_name", "refused_address"):
            raise _Fail("feed_url_refused") from None
        raise _Fail(invalid) from None


def _open(client: httpx.Client, cfg: Config, url: str, invalid: str) -> httpx.Response:
    """A streamed GET that follows at most MAX_REDIRECTS https redirects; the headers are rebuilt per hop (the license never crosses
    to another origin) and every hop passes the address guard. `invalid`: the code of a first address refused on its syntax (a
    redirect target is `redirect_refused`). The caller closes the answer."""
    for hop in range(MAX_REDIRECTS + 1):
        _vet_hop(client, url, invalid if hop == 0 else "redirect_refused")
        try:
            resp = client.send(client.build_request("GET", url, headers=_headers(cfg, url)), stream=True)
        except httpx.TransportError as exc:
            log.info("wiskey feed: no answer (%s)", type(exc).__name__)
            raise _Transient("feed_offline") from None
        if resp.status_code in (301, 302, 303, 307, 308):
            loc = resp.headers.get("location") or ""
            resp.close()
            nxt = urljoin(url, loc).split("#", 1)[0]  # a fragment is never sent (browsers and httpx drop it too)
            if not loc or urlsplit(nxt).scheme != "https":
                raise _Fail("redirect_refused")
            url = nxt
            continue
        return resp
    raise _Fail("redirect_refused")


def _status(resp: httpx.Response) -> None:
    code = resp.status_code
    if code == 200:
        return
    if code == 401:
        raise _Fail("license_invalid", code)
    if code == 403:
        raise _Fail("license_forbidden", code)
    if code == 404:
        raise _Fail("not_found", code)
    if code == 429 or code >= 500:
        raise _Transient("feed_unavailable", code)
    raise _Fail("feed_bad_answer", code)


def _retrying(fn: Callable[[], Any]) -> Any:
    last: _Fail | None = None
    for attempt in range(ATTEMPTS):
        try:
            return fn()
        except _Transient as exc:
            last = exc
            if attempt + 1 < ATTEMPTS:
                SLEEP(BACKOFF_S[min(attempt, len(BACKOFF_S) - 1)])
    assert last is not None
    raise last


def fetch_index(client: httpx.Client, cfg: Config, *, min_sequence: int) -> dict[str, Any]:
    url = index_url(cfg.url or "", cfg.effective_channel)

    def once() -> bytes:
        deadline = time.monotonic() + INDEX_DEADLINE_S
        # the saved address passed the same syntax check when it was saved: a refusal here is a name or an address
        resp = _open(client, cfg, url, "feed_url_refused")
        try:
            try:
                _status(resp)
            except _Fail as exc:
                if exc.code == "not_found":
                    raise _Fail("channel_not_found", exc.http_status) from None
                raise
            buf = bytearray()
            try:
                for chunk in resp.iter_bytes():
                    buf += chunk
                    if len(buf) > INDEX_MAX_BYTES:
                        raise _Fail("index_too_large", resp.status_code)
                    if time.monotonic() > deadline:
                        raise _Transient("feed_unavailable")
            except httpx.TransportError:
                raise _Transient("feed_offline") from None
            return bytes(buf)
        finally:
            resp.close()

    body = _retrying(once)
    return parse_index(body, keys=wp.pinned_keys(), channel=cfg.effective_channel, now=CLOCK(), min_sequence=min_sequence)


def download(client: httpx.Client, cfg: Config, entry: Mapping[str, Any], dest: Path) -> None:
    """Stream one package into `dest`: refused past the size the signed index gave (or the contract's cap), past the deadline, or when
    the size / sha256 differ. Retried (from the start) on a network failure or a 5xx."""
    url = package_url(cfg.url or "", cfg.effective_channel, entry["url"])
    size, want = int(entry["size"]), entry["sha256"]

    def once() -> None:
        deadline = time.monotonic() + DOWNLOAD_DEADLINE_S
        resp = _open(client, cfg, url, "entry_url_invalid")
        try:
            try:
                _status(resp)
            except _Fail as exc:
                if exc.code == "not_found":
                    raise _Fail("package_missing", exc.http_status) from None
                if exc.transient:
                    raise _Transient("download_failed", exc.http_status) from None
                raise
            declared = resp.headers.get("content-length")
            if declared and declared.isdigit() and int(declared) > size:
                raise _Fail("size_mismatch")
            h = hashlib.sha256()
            n = 0
            with open(dest, "wb") as out:
                try:
                    for chunk in resp.iter_bytes(pv.CHUNK):
                        n += len(chunk)
                        if n > size:
                            raise _Fail("size_mismatch")
                        if time.monotonic() > deadline:
                            raise _Transient("download_failed")
                        h.update(chunk)
                        out.write(chunk)
                except httpx.TransportError:
                    raise _Transient("download_failed") from None
            if n != size:
                raise _Fail("size_mismatch")
            if h.hexdigest() != want:
                raise _Fail("hash_mismatch")
        finally:
            resp.close()

    _retrying(once)


# ---------------------------------------------------------------- what the index offers this site

def _installed_version(settings: Settings) -> str | None:
    cfg_dir = wp.ha_config_dir()
    if cfg_dir is None:
        return None
    target = wp._target(cfg_dir)
    return wp.read_installed_version(target) if target.is_dir() and not target.is_symlink() else None


def entry_status(e: Mapping[str, Any], cfg: Config, *, stored: Mapping[str, str], installed: str | None,
                 rejected: Mapping[str, Any]) -> str:
    """installed | downloaded | conflict | older | wrong_channel | too_large | needs_newer_arx | rejected | available. `older`: not newer
    than the installed version or the newest stored package (an older version is never downloaded by itself)."""
    v = e["version"]
    if installed and v == installed:
        return "installed"
    if v in stored:
        return "downloaded" if stored[v] == e["sha256"] else "conflict"
    floor = max([x for x in [installed, *stored] if x and pv.semver_key(x) is not None], key=pv.semver_key, default=None)
    if floor and pv.semver_compare(v, floor) == -1:
        return "older"
    if e["channel"] == "lab" and not cfg.lab_site:
        return "wrong_channel"
    if e["size"] > pv.MAX_ZIP_BYTES:
        return "too_large"
    if pv.semver_compare(__version__, e["min_arx"]) == -1:
        return "needs_newer_arx"
    if e["sha256"] in rejected:
        return "rejected"
    return "available"


def _same_source(cfg: Config, state: Mapping[str, Any]) -> bool:
    """The state's index belongs to the configured source (an older state without `origin` counts as the same)."""
    return state.get("origin") in (None, _origin_key(cfg.url))


def entries_view(settings: Settings, cfg: Config, state: Mapping[str, Any]) -> list[dict[str, Any]]:
    idx = state.get("index") if isinstance(state.get("index"), dict) else None
    if not idx or idx.get("channel") != cfg.effective_channel or not _same_source(cfg, state):
        return []
    stored = {row["version"]: str(row.get("zip_sha256") or "") for row in wp._stored(settings)}
    installed = _installed_version(settings)
    rejected = state.get("rejected") if isinstance(state.get("rejected"), dict) else {}
    out = []
    for e in idx.get("packages") or []:
        if isinstance(e, dict):
            e = {k: v for k, v in e.items() if k != "url"}  # a state written before 09.12 kept the address
        if _entry_problem(e, stored=True) is not None:
            continue
        rej = rejected.get(e["sha256"]) if isinstance(rejected.get(e["sha256"]), dict) else None
        out.append({"version": e["version"], "channel": e["channel"], "size": e["size"], "min_arx": e["min_arx"],
                    "rollback_safe_to": e["rollback_safe_to"],
                    "status": entry_status(e, cfg, stored=stored, installed=installed, rejected=rejected),
                    "rejected_code": rej.get("code") if rej else None})
    out.sort(key=lambda r: pv.semver_key(r["version"]) or (), reverse=True)
    return out


# ---------------------------------------------------------------- one check

def _audit_rows(db: Database, actor: Any, rows: list[tuple[str, str, str | None, dict[str, Any]]], request_id: str | None) -> None:
    if not rows:
        return
    with db.connection(label="wiskey.feed audit") as conn:
        for action, decision, reason, details in rows:
            audit(conn, actor=actor, action=action, decision=decision, resource_type="installation", resource_id=RID, reason=reason,
                  request_id=request_id, details=details)


def check(db: Database, settings: Settings, *, trigger: str, actor: Any = None, request_id: str | None = None,
          download_version: str | None = None, install: bool = False) -> dict[str, Any]:
    """One run: fetch + verify the index, download (automatic, or `download_version` on request), store, maybe install. Returns the
    outcome {code, http_status, version}. Raises FeedError('feed_busy') while another run is going.
    `install` (WISKEY-ONECLICK-2630): the administrator's "install the latest" - the newest usable version is downloaded when it is
    not stored yet and installed, also as a first install."""
    if not _run_lock.acquire(blocking=False):
        raise FeedError("feed_busy", 409)
    try:
        return _check(db, settings, trigger=trigger, actor=actor, request_id=request_id, download_version=download_version,
                      install=install)
    finally:
        _run_lock.release()


def running() -> bool:
    return _run_lock.locked()


def _check(db: Database, settings: Settings, *, trigger: str, actor: Any, request_id: str | None,
           download_version: str | None, install: bool = False) -> dict[str, Any]:
    with db.connection(mode="read", label="wiskey.feed config") as conn:
        cfg = read_config(conn, settings.data_dir)
    state = read_state(settings)
    if not _same_source(cfg, state):  # the address moved to another origin while a run was going: start afresh
        for k in SOURCE_STATE_KEYS:
            state.pop(k, None)
    state["origin"] = _origin_key(cfg.url)
    channel = cfg.effective_channel
    rejected: dict[str, Any] = state.get("rejected") if isinstance(state.get("rejected"), dict) else {}
    seqs: dict[str, Any] = state.get("sequence") if isinstance(state.get("sequence"), dict) else {}
    # REVIEW-2630 M3: what this run's automatic install waits for; L7: the remembered refusal of an automatic install
    memo: dict[str, Any] = {"auto_wait": None,
                            "auto_refused": state.get("auto_refused") if isinstance(state.get("auto_refused"), dict) else None}
    events: list[tuple[str, str, str | None, dict[str, Any]]] = []
    started = CLOCK()
    code, http_status, version = "up_to_date", None, None
    index_ok = False
    if not cfg.configured:
        code = "not_configured" if cfg.license_state != "unreadable" else "license_unreadable"
    else:
        try:
            with _client(Guard.of(settings)) as client:
                idx = fetch_index(client, cfg, min_sequence=int(seqs.get(channel) or 0))
                index_ok = True
                seqs[channel] = idx["sequence"]
                state["index"] = {"channel": channel, "sequence": idx["sequence"], "generated_at": idx["generated_at"],
                                  "expires_at": idx["expires_at"],
                                  "packages": [{k: v for k, v in e.items() if k != "url"} for e in idx["packages"]]}
                code, http_status, version = _act(client, cfg, settings, idx, rejected, events, trigger=trigger,
                                                  download_version=download_version, install=install, memo=memo)
        except _Fail as exc:
            code, http_status = exc.code, exc.http_status
        except Exception as exc:  # noqa: BLE001 - an answer httpx cannot read (a bad encoding, a bad redirect address) or a bug:
            # the run still records its state, its audit row and the interval instead of repeating every minute
            log.warning("wiskey feed: unexpected error during a check (%s)", type(exc).__name__)
            code, http_status = "feed_bad_answer", None
    now = CLOCK()
    state.update(last_check_at=_iso(now), last_code=code, last_http_status=http_status, last_trigger=trigger, sequence=seqs,
                 rejected=dict(list(rejected.items())[-MAX_REJECTED:]))
    # M3: only what THIS run waited for - a run that failed before deciding clears it too, so the `versions_known` retry of tick()
    # happens once and never repeats every minute against a source that is down (the schedule's own retry takes over)
    for k in ("auto_wait", "auto_refused"):
        if memo[k] is not None:
            state[k] = memo[k]
        else:
            state.pop(k, None)
    if index_ok:
        state["last_ok_at"] = _iso(now)
    if code not in OK_CODES:
        state["last_error"] = {"code": code, "at": _iso(now), "http_status": http_status}
    _write_state(settings, state)
    detail = {"trigger": trigger, "channel": channel, "result": code, "http_status": http_status,
              "sequence": (state.get("index") or {}).get("sequence") if index_ok else None,
              "seconds": round((now - started).total_seconds(), 1)}
    events.insert(0, ("wiskey.feed.checked", "allowed" if index_ok else "denied", None if index_ok else code, detail))
    _audit_rows(db, actor, events, request_id)
    log.info("WisKey updates source checked (%s): %s", trigger, code)
    return {"code": code, "http_status": http_status, "version": version}


def _act(client: httpx.Client, cfg: Config, settings: Settings, idx: Mapping[str, Any], rejected: dict[str, Any],
         events: list[tuple[str, str, str | None, dict[str, Any]]], *, trigger: str, download_version: str | None,
         install: bool = False, memo: dict[str, Any] | None = None) -> tuple[str, int | None, str | None]:
    memo = {} if memo is None else memo
    stored = {row["version"]: str(row.get("zip_sha256") or "") for row in wp._stored(settings)}
    installed = _installed_version(settings)
    # an administrator's explicit download / install tries a once-refused package again
    retry_rejected = download_version is not None or install
    candidates = []
    ready: list[Mapping[str, Any]] = []  # downloaded before, newer than what is installed (WISKEY-ONECLICK-2630)
    too_new: list[Mapping[str, Any]] = []
    for e in idx["packages"]:
        st = entry_status(e, cfg, stored=stored, installed=installed, rejected={} if retry_rejected else rejected)
        newer = not installed or pv.semver_compare(e["version"], installed) == 1
        if st == "downloaded" and newer:
            ready.append(e)
        if st == "needs_newer_arx" and newer:
            too_new.append(e)
        if st in ("too_large", "wrong_channel") and e["sha256"] not in rejected:
            rejected[e["sha256"]] = {"code": st, "version": e["version"]}
            events.append(("wiskey.feed.rejected", "denied", st, {"version": e["version"], "sha256": e["sha256"], "size": e["size"],
                                                                  "channel": e["channel"], "trigger": trigger, "codes": [st]}))
        if st == "available":
            candidates.append(e)
    candidates.sort(key=lambda e: pv.semver_key(e["version"]) or (), reverse=True)
    ready.sort(key=lambda e: pv.semver_key(e["version"]) or (), reverse=True)
    if install:
        best = max([*candidates[:1], *ready[:1]], key=lambda e: pv.semver_key(e["version"]) or (), default=None)
        if best is None:
            if too_new:  # the only newer version needs a newer Arx: say so, do not call the site up to date
                return "needs_newer_arx", None, max(too_new, key=lambda e: pv.semver_key(e["version"]) or ())["version"]
            return ("up_to_date" if installed else "no_package"), None, None
        if best in ready:
            return _install_stored(cfg, settings, best, events, trigger=trigger, installed=installed, automatic=False, memo=memo)
        return _fetch_and_store(client, cfg, settings, best, rejected, events, trigger=trigger, installed=installed, install=True,
                                memo=memo)
    if download_version is not None:
        target = next((e for e in candidates if e["version"] == download_version), None)
        if target is None:
            return "not_offered", None, download_version
    elif not candidates:
        if ready and _auto_installable(cfg, ready[0], installed):  # downloaded before the switch was on, or its install was refused
            return _auto_install(cfg, settings, ready[0], events, memo, trigger=trigger, installed=installed)
        return "up_to_date", None, None
    elif not cfg.auto_download:
        return "available", None, candidates[0]["version"]
    else:
        target = candidates[0]
    return _fetch_and_store(client, cfg, settings, target, rejected, events, trigger=trigger, installed=installed, memo=memo)


def _fetch_and_store(client: httpx.Client, cfg: Config, settings: Settings, e: Mapping[str, Any], rejected: dict[str, Any],
                     events: list[tuple[str, str, str | None, dict[str, Any]]], *, trigger: str, installed: str | None,
                     install: bool = False, memo: dict[str, Any] | None = None) -> tuple[str, int | None, str | None]:
    v = e["version"]
    base = {"version": v, "sha256": e["sha256"], "size": e["size"], "channel": e["channel"], "trigger": trigger}

    def refuse(code: str, http_status: int | None = None, codes: list[str] | None = None, remember: bool = True) -> tuple[str, int | None, str]:
        if remember:
            rejected[e["sha256"]] = {"code": code, "version": v}
        events.append(("wiskey.feed.rejected", "denied", code, {**base, "codes": codes or [code], "http_status": http_status}))
        return code, http_status, v

    inc = wp.incoming_dir(settings)
    inc.mkdir(parents=True, exist_ok=True)
    tmp = inc / f"feed-{secrets.token_hex(8)}.zip"
    try:
        try:
            download(client, cfg, e, tmp)
        except _Fail as exc:
            return refuse(exc.code, exc.http_status, remember=exc.code in REMEMBERED_DOWNLOAD_CODES)
        except OSError:  # the add-on's disk (full, read-only): nothing is stored, the schedule tries again
            return refuse("store_failed", remember=False)
        expect = {"version": v, "channel": e["channel"], "arx_min": e["min_arx"], "rollback_safe_to": e["rollback_safe_to"]}
        try:
            res = wp.accept(settings, tmp, site_is_lab=cfg.lab_site, source="feed", file_name=pv.file_name_for(v), expect=expect)
        except wp.PackageRefused as exc:
            codes = sorted({f.get("code", "") for f in exc.findings if f.get("level") == "error"})[:40]
            return refuse(exc.code, codes=codes or [exc.code], remember=exc.code in ("package_refused", "version_conflict"))
    finally:
        tmp.unlink(missing_ok=True)
    events.append(("wiskey.feed.downloaded", "allowed", None, {**base, "result": res["code"]}))
    if install:
        return _install_stored(cfg, settings, e, events, trigger=trigger, installed=installed, automatic=False, memo=memo)
    if _auto_installable(cfg, e, installed):
        return _auto_install(cfg, settings, e, events, {} if memo is None else memo, trigger=trigger, installed=installed)
    return "downloaded", None, v


def _auto_installable(cfg: Config, e: Mapping[str, Any], installed: str | None) -> bool:
    """Automatic installation: only when switched on, only an upgrade of an installed WisKey, only a `stable` package
    (WISKEY-ONECLICK-2630: a lab build is never installed without the administrator's click, also at the lab)."""
    return bool(cfg.auto_install and installed and e["channel"] == "stable" and pv.semver_compare(e["version"], installed) == 1)


def _auto_context(cfg: Config, installed: str | None) -> dict[str, Any]:
    """REVIEW-2630 L7: what an automatic install's verdict depends on besides the package itself (its version and sha256): this Arx (its
    pinned keys and their floors come with it), the Home Assistant version, the shipped bridge, the installed WisKey and the lab mark."""
    return {"arx": __version__, "ha": wp._ha_version(), "bridge": wp._bridge_version(), "installed": installed, "lab_site": cfg.lab_site}


def _auto_install(cfg: Config, settings: Settings, e: Mapping[str, Any], events: list[tuple[str, str, str | None, dict[str, Any]]],
                  memo: dict[str, Any], *, trigger: str, installed: str | None) -> tuple[str, int | None, str | None]:
    """The scheduler's install of a stored package. REVIEW-2630 M3: while the Home Assistant or bridge version is unknown the package
    only stays downloaded - no verification for an install, no audit row; `memo["auto_wait"]` tells tick() to look again.
    L7: the same package refused before, with nothing relevant changed since (`memo["auto_refused"]`), is not tried again."""
    v = e["version"]
    reason = wp.auto_wait_reason()
    if reason is not None:
        memo["auto_wait"] = {"version": v, "reason": reason}
        return "downloaded", None, v
    context = _auto_context(cfg, installed)
    old = memo.get("auto_refused")
    if isinstance(old, dict) and old.get("version") == v and old.get("sha256") == e["sha256"] and old.get("context") == context:
        return "downloaded", None, v
    return _install_stored(cfg, settings, e, events, trigger=trigger, installed=installed, automatic=True, memo=memo, context=context)


def _install_stored(cfg: Config, settings: Settings, e: Mapping[str, Any], events: list[tuple[str, str, str | None, dict[str, Any]]], *,
                    trigger: str, installed: str | None, automatic: bool, memo: dict[str, Any] | None = None,
                    context: dict[str, Any] | None = None) -> tuple[str, int | None, str | None]:
    """Install a package that is in the store, through the SAME wiskey_package.install as the administrator's install button (the
    package is verified again, the installed folder is backed up, the swap is atomic, a restart is asked for and never done).
    `automatic`: the scheduler's upgrade (a refusal leaves the outcome `downloaded`, as before); otherwise the administrator's
    "install the latest" (a refusal is the outcome `install_refused`; the reason is in the audit row and in the package card).
    `memo` / `context` (REVIEW-2630 L7): an automatic refusal that is not transient is remembered with `context`; any success forgets it."""
    v = e["version"]
    action = "wiskey.feed.auto_installed" if automatic else "wiskey.feed.installed"
    try:
        out = wp.install(settings, v, site_is_lab=cfg.lab_site, automatic=automatic)
    except wp.PackageRefused as exc:
        codes = sorted({f.get("code", "") for f in exc.findings if f.get("level") == "error"})[:40]
        events.append((action, "denied", exc.code, {"version": v, "from_version": installed, "trigger": trigger, "codes": codes}))
        if automatic and memo is not None and exc.code not in TRANSIENT_INSTALL_CODES:
            memo["auto_refused"] = {"version": v, "sha256": e["sha256"], "code": exc.code, "codes": codes, "at": _iso(CLOCK()),
                                    "context": context if context is not None else _auto_context(cfg, installed)}
        return ("downloaded" if automatic else "install_refused"), None, v
    if memo is not None:
        memo["auto_refused"] = None
    events.append((action, "allowed", None, {"version": v, "from_version": installed, "result": out["code"], "trigger": trigger,
                                               "restart_needed": bool(out.get("restart_needed"))}))
    return "installed", None, v


# ---------------------------------------------------------------- the view

def one_click_view(settings: Settings, cfg: Config, entries: list[dict[str, Any]], last_code: str | None) -> dict[str, Any]:
    """WISKEY-ONECLICK-2630: ONE closed state for the simple panel, decided here (the screen only words it).
    `installed_version` is what the files on disk say (never a version that was only downloaded); `restart_needed` is the package
    service's own notice. `action`: what the one button does now - `install` (first install), `update`, or None."""
    installed = _installed_version(settings)
    restart = bool(wp._read_state(settings).get("restart_needed"))
    target = None
    for e in entries:  # newest first
        if e["status"] in ("available", "downloaded") and (not installed or pv.semver_compare(e["version"], installed) == 1):
            target = e["version"]
            break
    problem = last_code if last_code is not None and last_code not in OK_CODES else None
    if running():
        state = "working"
    elif not cfg.url:
        state = "needs_source"
    elif not cfg.license:
        state = "needs_key"
    elif wp.ha_config_dir() is None:
        state = "no_target"
    elif problem and problem not in ("not_configured", "license_unreadable"):
        state = "problem"
    elif restart and installed and target is None:
        state = "restart_needed"
    elif not installed:
        state = "not_installed"
    elif target is not None:
        state = "update_available"
    else:
        state = "up_to_date" if last_code is not None else "not_checked"
    action = None
    if state in ("not_installed", "update_available", "not_checked", "problem"):
        action = "update" if installed else "install"
    return {"state": state, "action": action, "installed_version": installed, "target_version": target, "restart_needed": restart,
            "problem_code": problem if state == "problem" else None}


def view(db: Database, settings: Settings, conn: sqlite3.Connection | None = None) -> dict[str, Any]:
    if conn is None:
        with db.connection(mode="read", label="wiskey.feed view") as c:
            cfg = read_config(c, settings.data_dir)
    else:
        cfg = read_config(conn, settings.data_dir)
    state = read_state(settings)
    now = CLOCK()
    nxt = next_check_at(cfg, state, now)
    last_code = state.get("last_code") if isinstance(state.get("last_code"), str) else None
    if running():
        st = "running"
    elif not cfg.configured:
        st = "not_configured"
    elif cfg.interval_h == 0 and last_code is None:
        st = "off"
    elif last_code is None:
        st = "never"
    else:
        st = "ok" if last_code in OK_CODES else "error"
    idx = state.get("index") if isinstance(state.get("index"), dict) and state["index"].get("channel") == cfg.effective_channel \
        and _same_source(cfg, state) else None
    err = state.get("last_error") if isinstance(state.get("last_error"), dict) else None
    entries = entries_view(settings, cfg, state)
    return {
        "state": st,
        "url": cfg.url,
        "url_default": cfg.url_default,
        "one_click": one_click_view(settings, cfg, entries, last_code),
        "license_set": cfg.license_state == "set",
        "license_unreadable": cfg.license_state == "unreadable",
        "license_last4": cfg.license_last4,
        "channel": cfg.channel,
        "channel_effective": cfg.effective_channel,
        "lab_site": cfg.lab_site,
        "interval_h": cfg.interval_h,
        "auto_download": cfg.auto_download,
        "auto_install": cfg.auto_install,
        "running": running(),
        "last_check_at": state.get("last_check_at"),
        "last_ok_at": state.get("last_ok_at"),
        "next_check_at": _iso(max(nxt, now)) if nxt is not None else None,
        "last_code": last_code,
        "last_http_status": state.get("last_http_status") if isinstance(state.get("last_http_status"), int) else None,
        "last_error": {"code": str(err.get("code")), "at": str(err.get("at")),
                       "http_status": err.get("http_status") if isinstance(err.get("http_status"), int) else None} if err else None,
        "index": {"sequence": idx["sequence"], "generated_at": idx["generated_at"], "expires_at": idx["expires_at"]} if idx else None,
        "entries": entries,
        "limits": {"interval_max_h": INTERVAL_MAX_H, "interval_default_h": INTERVAL_DEFAULT_H, "max_zip_bytes": pv.MAX_ZIP_BYTES},
    }


# ---------------------------------------------------------------- the scheduler and "check now"

def tick(db: Database, settings: Settings) -> dict[str, Any] | None:
    """One scheduler step: runs a check when one is due (never while another run is going). REVIEW-2630 M3: also ONE check (trigger
    `versions_known`) as soon as an automatic install that waited for the Home Assistant / bridge version (`auto_wait`) can go on."""
    with db.connection(mode="read", label="wiskey.feed tick") as conn:
        cfg = read_config(conn, settings.data_dir)
    state = read_state(settings)
    now = CLOCK()
    nxt = next_check_at(cfg, state, now)
    if nxt is None or running():
        return None
    if nxt <= now:
        trigger = "schedule"
    elif cfg.auto_install and isinstance(state.get("auto_wait"), dict) and wp.auto_wait_reason() is None:
        trigger = "versions_known"
    else:
        return None
    try:
        return check(db, settings, trigger=trigger)
    except FeedError:
        return None


async def worker_loop(db: Database, settings: Settings, first_delay_s: int = FIRST_DELAY_S, interval_s: int = TICK_S) -> None:
    """Looks once a minute whether a check is due; idle while the source is not configured or the interval is 0."""
    import asyncio

    from starlette.concurrency import run_in_threadpool

    await asyncio.sleep(first_delay_s)
    while True:
        try:
            await run_in_threadpool(tick, db, settings)
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            log.warning("WisKey updates source tick failed: %s", type(exc).__name__)
        await asyncio.sleep(interval_s)


def start_run(db: Database, settings: Settings, *, trigger: str, actor: Any, request_id: str | None,
              download_version: str | None = None, install: bool = False, wait_s: float = ROUTE_WAIT_S) -> None:
    """An administrator's "check now" / "download": the run goes on its own thread (a 40 MB download may outlast a request); the
    caller waits up to `wait_s` for it. Raises FeedError('feed_busy') when a run is going."""
    global _thread
    if not _run_lock.acquire(blocking=False):
        raise FeedError("feed_busy", 409)
    ready = threading.Event()

    def run() -> None:
        try:
            _check(db, settings, trigger=trigger, actor=actor, request_id=request_id, download_version=download_version,
                   install=install)
        except Exception as exc:  # noqa: BLE001 - a bug must not leave the lock held
            log.warning("WisKey updates source run failed: %s", type(exc).__name__)
        finally:
            _run_lock.release()
            ready.set()

    _thread = threading.Thread(target=run, name="wiskey-feed-run", daemon=True)
    _thread.start()
    ready.wait(wait_s)
