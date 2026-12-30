"""The direct Music Assistant connection (CR-016 phase 2b, docs/changes/CR-016-MEDIA-PLAYERS.md section 17): the full queue list, queue edits (move,
delete, play next, clear) and library search - the three things Home Assistant does not offer. Everything audible (transport, volume, power, play an
item, transfer, groups) stays on the signed bridge path; this module never starts, stops or changes the volume of anything.

Transport: MA's stateless JSON-RPC over HTTP (`POST <url>/api`, `Authorization: Bearer <token>`, body `{message_id, command, args}`) and the server
description `GET <url>/info` (the schema gate). One request per read or edit; no socket, no events, no reconnect loop. A failure opens a short
circuit (nothing is sent while it is open); a write is NEVER retried.

Rules this module keeps:
- A fixed command allow-list (`COMMANDS`): anything else raises `CommandRefused` before a byte is sent.
- The token is write-only and encrypted at rest (CR-016 section 18): AES-256-GCM through the NVR connection's key file and `v1:` format
  (services/connection_store, associated data `music_assistant|default|token`), stored as `token_enc` inside the setting `multimedia.ma_direct`
  (excluded from backups; the key folder never enters a backup). It is never returned, logged or audited; the plaintext exists only inside one
  outgoing call. A token that no longer decrypts (key lost) is the state `unreadable`: direct features off until it is entered again. A plain
  `<data>/secrets/music_assistant_token` file of an older version is imported once at start-up (`migrate_legacy_token`) and then removed. The server
  address is the same setting (`system.configure` only) and is never written to a log line or an audit row.
- The address is checked (`check_address`): http(s) only, no user-info, a private LAN address (10/8, 172.16/12, 192.168/16, fc00::/7) after the NVR
  connection's source policy (no loopback, link-local, metadata, the platform's internal network, this host). The name is resolved once and the call
  goes to the checked address (Host header and SNI keep the name), re-checked at most every minute; no redirects.
- Every call has ONE hard wall-clock budget (`BUDGET_S`, also for the name lookup and the schema gate): every socket read and write waits at most
  the time left.
- Every player id sent is derived on the server from an approved device's MA entity (`unique_id`); a queue id comes from MA's own answer; a queue
  item is named by the browser only through an opaque `item` issued to that user for that device (10 minutes).
- Errors carry a state (`unreachable`, `unauthorized`, `schema_too_old`, `error`) and at most MA's numeric error code - never a text (an MA error text
  may carry provider details or an address)."""
from __future__ import annotations

import contextvars
import datetime as dt
import hashlib
import hmac
import ipaddress
import json
import logging
import re
import sqlite3
import time
import uuid
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Protocol
from urllib.parse import urlsplit

import httpx

from ..audit import audit
from ..db import get_setting, now_iso, set_setting
from ..errors import ApiError, field_error
from . import connection_probe, connection_store
from .connection_store import SecretError
from ..test_reset import register_reset

log = logging.getLogger("smplwise.media")

CONFIG_KEY = "multimedia.ma_direct"
SECRET_NAME = "music_assistant_token"
MIN_SCHEMA_VERSION = 27  # the lowest schema the commands below are documented for (UNVERIFIED on the owner's server: raise once his number is known)
TIMEOUT_S = 8.0  # kept for readers of older notes; the hard limit is BUDGET_S
BUDGET_S = 10.0  # ONE wall-clock budget for a whole call: schema gate + command (every socket read and write is bounded by what is left)
CONNECT_S = 3.0
RESOLVE_BUDGET_S = 4.0  # the name lookup of an address check (this host's name and the typed name, each at most 2 s)
PIN_S = 60.0  # a checked address is reused this long, then the name is resolved and checked again
LAN_NETWORKS = (ipaddress.ip_network("10.0.0.0/8"), ipaddress.ip_network("172.16.0.0/12"), ipaddress.ip_network("192.168.0.0/16"), ipaddress.ip_network("fc00::/7"))
REFUSED_PORTS = connection_probe.REFUSED_PORTS | {8094}  # the platform's own ports and MA's Ingress port (it trusts Home Assistant user headers)
CIRCUIT_S = 30.0  # after `unreachable` / `error` nothing is sent for this long
TOKEN_WARN_DAYS = 330  # MA long-lived tokens live 365 days without renewal
ANSWER_MAX = 2_000_000
TOKEN_MAX = 4096
STATES = ("off", "ready", "unreachable", "unauthorized", "schema_too_old", "error", "unreadable", "host_refused")
# one clear Hebrew sentence per state, for the refusal an operator or the settings screen shows
STATE_MESSAGES_HE = {
    "off": "החיבור הישיר לשרת המוזיקה כבוי או לא מוגדר.",
    "unreachable": "שרת המוזיקה אינו מגיב כרגע; נסו שוב בעוד דקה.",
    "unauthorized": "שרת המוזיקה דחה את האסימון; יש להזין אסימון חדש בהגדרות.",
    "schema_too_old": "גרסת שרת המוזיקה ישנה מדי לפעולה זו.",
    "unreadable": "האסימון השמור אינו ניתן לקריאה (מפתח ההצפנה השתנה); יש להזין אותו שוב בהגדרות.",
    "host_refused": "כתובת שרת המוזיקה אינה מותרת (חייבת להיות כתובת פרטית ברשת הביתית).",
    "error": "שרת המוזיקה החזיר תשובה לא תקינה.",
}

COMMANDS = frozenset({
    "players/all",                     # the connection test only: a COUNT is kept
    "player_queues/get_active_queue",  # the queue header of a player
    "player_queues/items",             # the queue list (paged)
    "player_queues/move_item",
    "player_queues/delete_item",
    "player_queues/clear",
    "player_queues/play_index",        # "play this queue item now": the one audible command on this path (owner-approved 2026-10-04)
    "music/search",
})
MONO = time.monotonic  # tests move the clock here


class CommandRefused(RuntimeError):
    """A command outside the allow-list: a programming error, never sent."""


class MaError(Exception):
    """`state` is one of STATES (or `refused`: MA answered the command with an error); `ma_code` MA's numeric error code when it sent one."""

    def __init__(self, state: str, ma_code: int | None = None, *, sent: bool = False) -> None:
        super().__init__(state)
        self.state, self.ma_code = state, ma_code
        # FIX-VD4-2572 (VD4-10): True when the command may have reached the server and its answer was lost or unclear (a read time-out or
        # a dropped link after the request was written, a 5xx status, an unreadable answer): its outcome is unknown, never "not done"
        self.sent = sent


# ------------------------------------------------------------------------------------------------ the transport


class Transport(Protocol):
    def info(self, url: str) -> dict[str, Any]: ...

    def call(self, url: str, token: str, command: str, args: dict[str, Any]) -> Any: ...


# the one budget and the one checked address of the call in progress (set by `call` / `probe`, read by the transport)
_END: contextvars.ContextVar[float | None] = contextvars.ContextVar("sw_ma_budget_end", default=None)  # time.monotonic() - never the test clock MONO
_PINNED: contextvars.ContextVar[str | None] = contextvars.ContextVar("sw_ma_pinned", default=None)
HTTP_TRANSPORT: list[httpx.BaseTransport | None] = [None]  # tests put an httpx.MockTransport here; None = the real socket transport with the hard deadline


def refusal_message(state_: str) -> str:
    return STATE_MESSAGES_HE.get(state_, "התור המלא אינו זמין כרגע.")


def _left() -> float:
    end = _END.get()
    return 0.0 if end is None else end - time.monotonic()


def _bounded(method: str, base: str, path: str, **kw: Any) -> tuple[int, bytes]:
    """One request to the CHECKED address (`_PINNED`; the name is never resolved again here), its body read in chunks and refused past ANSWER_MAX,
    the whole of it inside the call's hard budget."""
    ip = _PINNED.get()
    left = _left()
    if ip is None:
        raise MaError("host_refused")
    if left <= 0:
        raise MaError("unreachable")
    parts = urlsplit(base)
    host = parts.hostname or ""
    netloc_ip = f"[{ip}]" if ":" in ip else ip
    target = f"{parts.scheme}://{netloc_ip}" + (f":{parts.port}" if parts.port else "") + path
    host_header = (f"[{host}]" if ":" in host else host) + (f":{parts.port}" if parts.port else "")
    headers = {**kw.pop("headers", {}), "Host": host_header, "Accept-Encoding": "identity"}
    backend = connection_probe._DeadlineBackend(left)
    transport = HTTP_TRANSPORT[0] or connection_probe._ProbeTransport(backend)
    step = max(0.05, min(5.0, left))
    try:
        with httpx.Client(transport=transport, timeout=httpx.Timeout(connect=min(CONNECT_S, step), read=step, write=step, pool=step), follow_redirects=False,
                          trust_env=False) as client:
            with client.stream(method, target, headers=headers, extensions={"sni_hostname": host}, **kw) as r:
                buf = bytearray()
                for chunk in r.iter_bytes():
                    buf += chunk
                    if len(buf) > ANSWER_MAX:
                        raise MaError("error", sent=True)  # the server is answering: the request reached it
                    if _left() <= 0:  # a trickling answer cannot hold the call past its budget
                        raise MaError("unreachable", sent=True)
                return r.status_code, bytes(buf)
    except NOT_SENT_HTTP_ERRORS as exc:
        raise MaError("unreachable") from exc  # no connection: nothing left
    except httpx.HTTPError as exc:
        # FIX-VD4-2572 (VD4-10): a read time-out, a closed socket or a protocol error after the connection was made may follow a request
        # the server already carried out
        raise MaError("unreachable", sent=True) from exc


# FIX-VD4-2572 (VD4-10): the transport errors that prove the request never left (the rule of the bridge calls)
NOT_SENT_HTTP_ERRORS = (httpx.ConnectError, httpx.ConnectTimeout, httpx.PoolTimeout)


class HttpTransport:
    """The real transport (httpx). Nothing here logs a URL, a token, a body or an MA error text."""

    def info(self, url: str) -> dict[str, Any]:
        status, content = _bounded("GET", url, "/info")
        if status != 200:
            raise MaError("error")
        try:
            body = json.loads(content)
        except ValueError:
            raise MaError("error") from None
        if not isinstance(body, dict):
            raise MaError("error")
        return body

    def call(self, url: str, token: str, command: str, args: dict[str, Any]) -> Any:
        status, content = _bounded("POST", url, "/api", headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                                   content=json.dumps({"message_id": uuid.uuid4().hex[:12], "command": command, "args": args}))
        if status in (401, 403):
            raise MaError("unauthorized")
        try:
            body = json.loads(content) if content else None
        except ValueError:
            raise MaError("error", sent=status < 400 or status >= 500) from None  # FIX-VD4-2572: an unreadable answer to a taken request
        if status >= 400:
            code = body.get("error_code") if isinstance(body, dict) else None
            # FIX-VD4-2572 (VD4-10): a 5xx status (the server failing inside the command, a proxy in front of it) proves nothing either way
            raise MaError("refused" if status == 400 else "error", code if isinstance(code, int) and not isinstance(code, bool) else None, sent=status >= 500)
        if isinstance(body, dict) and "error_code" in body and "result" not in body:
            code = body.get("error_code")
            raise MaError("refused", code if isinstance(code, int) and not isinstance(code, bool) else None)
        return body.get("result") if isinstance(body, dict) and "result" in body and "message_id" in body else body


TRANSPORT: list[Transport] = [HttpTransport()]  # tests put a fake MA server here

# the connection's last word: {"state", "at", "schema", "server", "sticky"} - `sticky` states (unauthorized, schema_too_old) hold until the settings change or a test
_STATE: dict[str, Any] = {"state": None, "at": 0.0, "schema": None, "server": None, "sticky": False}


def reset() -> None:
    """Tests, and every settings change: forget what the server said."""
    _STATE.update(state=None, at=0.0, schema=None, server=None, sticky=False)
    _QUEUES.clear()
    _ITEMS.clear()
    _DONE.clear()
    _PIN.clear()


# ------------------------------------------------------------------------------------------------ settings and the token file


def data_dir_of(conn: sqlite3.Connection) -> Path | None:
    """The add-on's data directory: the folder of the main database file (None for an in-memory database)."""
    try:
        row = conn.execute("PRAGMA database_list").fetchone()
    except sqlite3.Error:
        return None
    path = row[2] if row is not None else ""
    return Path(path).parent if path else None


def secret_path(data_dir: Path) -> Path:
    return data_dir / "secrets" / SECRET_NAME


def legacy_token(data_dir: Path | None) -> str | None:
    """The plain-text token file of versions before CR-016 section 18 (read only: it is imported once and removed, never written again)."""
    if data_dir is None:
        return None
    try:
        text = secret_path(data_dir).read_text(encoding="utf-8").strip()
    except OSError:
        return None
    return text or None


def clear_token(data_dir: Path) -> None:
    try:
        secret_path(data_dir).unlink()
    except OSError:
        pass


def load_config(conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        raw = json.loads(get_setting(conn, CONFIG_KEY) or "{}")
    except ValueError:
        raw = {}
    raw = raw if isinstance(raw, dict) else {}
    return {"enabled": raw.get("enabled") is True, "url": raw.get("url") if isinstance(raw.get("url"), str) else None,
            "token_set_at": raw.get("token_set_at") if isinstance(raw.get("token_set_at"), str) else None,
            "token_enc": raw.get("token_enc") if isinstance(raw.get("token_enc"), str) and raw.get("token_enc") else None,
            "last_test": raw.get("last_test") if isinstance(raw.get("last_test"), dict) else None}


def _save_config(conn: sqlite3.Connection, cfg: dict[str, Any]) -> None:
    set_setting(conn, CONFIG_KEY, json.dumps({k: cfg[k] for k in ("enabled", "url", "token_set_at", "token_enc", "last_test")}, separators=(",", ":")))


_HOST_RE = re.compile(r"[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?")
_IP6_RE = re.compile(r"[0-9a-f:.]{2,45}")


def validate_url(value: Any) -> str:
    """`http(s)://host[:port]` and nothing else: no user-info, path, query or fragment. The normalised form (lower-case scheme and host, no slash)."""
    bad = ApiError(422, "validation", "כתובת השרת: http(s)://שם-מארח:פורט בלבד.", details={"fields": ["url"]})
    if not isinstance(value, str) or not 8 <= len(value.strip()) <= 200 or any(ord(c) < 33 or ord(c) == 127 for c in value.strip()):
        raise bad
    try:
        parts = urlsplit(value.strip())
        port = parts.port
    except ValueError:
        raise bad from None
    host = (parts.hostname or "").lower()
    if parts.scheme.lower() not in ("http", "https") or not host or "@" in parts.netloc or parts.query or parts.fragment or parts.path not in ("", "/") \
            or not (_HOST_RE.fullmatch(host) or (":" in host and _IP6_RE.fullmatch(host))):
        raise bad
    host = f"[{host}]" if ":" in host else host
    return f"{parts.scheme.lower()}://{host}" + (f":{port}" if port is not None else "")


AAD = ("music_assistant", "default", "token")


def token_of(conn: sqlite3.Connection, cfg: dict[str, Any] | None = None) -> tuple[str | None, str]:
    """`(token, status)`: `ok` (decrypted), `unreadable` (a stored blob that does not decrypt), `legacy` (the plain file of an older version, still in
    use because its import has not run or failed), `none`. The plaintext leaves this function only to `call` / `probe` for one outgoing request."""
    cfg = cfg or load_config(conn)
    ddir = data_dir_of(conn)
    if cfg["token_enc"]:
        if ddir is None:
            return None, "unreadable"
        try:
            return connection_store.open_service_secret(ddir, *AAD, cfg["token_enc"]), "ok"
        except SecretError:
            return None, "unreadable"
    legacy = legacy_token(ddir)
    return (legacy, "legacy") if legacy else (None, "none")


def configured(conn: sqlite3.Connection) -> bool:
    cfg = load_config(conn)
    return bool(cfg["enabled"] and cfg["url"] and token_of(conn, cfg)[1] in ("ok", "legacy"))


def state(conn: sqlite3.Connection) -> str:
    """`off` (not configured or switched off), `unreadable` (the stored token cannot be decrypted), else the connection's last word while it holds
    (`ready` when nothing failed lately)."""
    cfg = load_config(conn)
    if not (cfg["enabled"] and cfg["url"]):
        return "off"
    status = token_of(conn, cfg)[1]
    if status == "none":
        return "off"
    if status == "unreadable":
        return "unreadable"
    s = _STATE["state"]
    if s in ("unauthorized", "schema_too_old") and _STATE["sticky"]:
        return s
    if s in ("unreachable", "error", "host_refused") and MONO() - _STATE["at"] < CIRCUIT_S:
        return s
    return "ready"


def usable(conn: sqlite3.Connection) -> bool:
    """Whether the queue list, queue edits and search are offered now (the device caps `queue_list` / `search`)."""
    return state(conn) == "ready"


def _note(state_: str) -> None:
    _STATE.update(state=state_, at=MONO(), sticky=state_ in ("unauthorized", "schema_too_old"))


def admin_view(conn: sqlite3.Connection) -> dict[str, Any]:
    """`MaConnection` of the settings screen (system.configure only): never the token, the address only here."""
    cfg = load_config(conn)
    status = token_of(conn, cfg)[1]
    expiring = False
    if cfg["token_set_at"]:
        try:
            set_at = dt.datetime.fromisoformat(cfg["token_set_at"].replace("Z", "+00:00"))
            expiring = (dt.datetime.now(dt.timezone.utc) - set_at).days >= TOKEN_WARN_DAYS
        except ValueError:
            pass
    return {"enabled": cfg["enabled"], "url": cfg["url"], "token_set": status in ("ok", "legacy"), "token_set_at": cfg["token_set_at"], "token_expiring": expiring,
            "token_storage": {"ok": "encrypted", "legacy": "file", "unreadable": "unreadable", "none": "none"}[status],
            "state": state(conn), "min_schema": MIN_SCHEMA_VERSION, "last_test": cfg["last_test"]}


# ------------------------------------------------------------------------------------------------ the address (SSRF defences)

SETTINGS: list[Any] = [None]  # main.create_app binds the Settings (the policy reads the trusted proxies); None in a bare unit test
_PIN: dict[str, tuple[float, str]] = {}  # url -> (time.monotonic() of the check, the checked address)
HOST_REFUSED_HE = "הכתובת אינה מותרת: שרת המוזיקה חייב להיות כתובת פרטית ברשת הביתית (לא האינטרנט, לא המערכת עצמה)."


def _policy_settings() -> Any:
    return SETTINGS[0] if SETTINGS[0] is not None else SimpleNamespace(trusted_proxies=())


def lan_address(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return any(ip.version == n.version and ip in n for n in LAN_NETWORKS)


def check_address(url: str) -> str:
    """The address `url` (already `validate_url`-clean) points at, after the NVR connection's source policy and the LAN rule: 422 `host_refused`,
    `port_refused` or `host_unresolved` (nothing is ever connected to on a refusal). The name is resolved ONCE here; the caller connects to the
    returned address. Bounded by `RESOLVE_BUDGET_S` and by the call's own budget."""
    parts = urlsplit(url)
    host = parts.hostname or ""
    port = parts.port or (443 if parts.scheme == "https" else 80)
    if parts.scheme not in ("http", "https") or "@" in parts.netloc or not host:
        raise ApiError(422, "validation", "כתובת השרת: http(s)://שם-מארח:פורט בלבד.", details={"fields": ["url"]})
    if port in REFUSED_PORTS:
        raise field_error("הפורט שמור לשירותי המערכת ואינו מותר לשרת המוזיקה.", ["url"], code="port_refused", legacy={"field": "url"})
    end = time.monotonic() + RESOLVE_BUDGET_S
    outer = _END.get()
    if outer is not None:
        end = min(end, outer)
    token = connection_probe._BUDGET_END.set(end)
    try:
        target = connection_probe.connect_target(host, _policy_settings())
    except ApiError:
        raise field_error(HOST_REFUSED_HE, ["url"], code="host_refused", legacy={"field": "url"}) from None
    finally:
        connection_probe._BUDGET_END.reset(token)
    if target is None:
        raise field_error("לא ניתן לפענח את שם השרת; הזינו את כתובת ה-IP של השרת ברשת הביתית.", ["url"], code="host_unresolved", legacy={"field": "url"})
    if not lan_address(ipaddress.ip_address(target)):
        raise field_error(HOST_REFUSED_HE, ["url"], code="host_refused", legacy={"field": "url"})
    return target


def _pin(url: str) -> str:
    """The checked address for a runtime call: reused for PIN_S, then resolved and checked again. A refusal is the state `host_refused`."""
    hit = _PIN.get(url)
    now = time.monotonic()
    if hit and now - hit[0] < PIN_S:
        return hit[1]
    _PIN.pop(url, None)
    try:
        ip = check_address(url)
    except ApiError as exc:
        raise MaError("host_refused" if exc.code in ("host_refused", "port_refused") else "unreachable") from None
    _PIN[url] = (now, ip)
    return ip


def update_config(conn: sqlite3.Connection, body: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Apply `{enabled?, url?, token?, clear_token?}`; returns (the admin view, what changed for the audit row: names and `set` / `cleared`, never a value).
    The router has already run `check_address` on a new address (outside the write lock); every runtime call checks it again."""
    ddir = data_dir_of(conn)
    if ddir is None:
        raise ApiError(503, "storage_unavailable", "אין מקום לשמירת האסימון.")
    cfg = load_config(conn)
    changed: dict[str, Any] = {}
    drop_file = False
    if "url" in body:
        url = validate_url(body["url"]) if body["url"] not in (None, "") else None
        if url != cfg["url"]:
            # ARX-SYSTEM-ADMIN-2860: as for a recorder - a stored token goes only to the address it was typed for (no stored address = none)
            if url is not None and not body.get("token") and body.get("clear_token") is not True and token_of(conn, cfg)[1] != "none":
                raise field_error("הכתובת השתנתה - יש להזין את אסימון הגישה מחדש.", ["token"], code="token_required", extra={"reason": "destination_changed"})
            cfg["url"], changed["url_changed"] = url, True
    if body.get("clear_token") is True:
        if token_of(conn, cfg)[1] != "none":
            changed["token"] = "cleared"
        cfg["token_enc"], cfg["token_set_at"], drop_file = None, None, True
    elif "token" in body and body["token"] is not None:
        token = body["token"]
        if not isinstance(token, str) or not 16 <= len(token.strip()) <= TOKEN_MAX or any(ord(c) < 33 or ord(c) == 127 for c in token.strip()):
            raise ApiError(422, "validation", "אסימון לא תקין.", details={"fields": ["token"]})
        try:  # encrypted BEFORE anything is written: a key failure changes nothing
            cfg["token_enc"] = connection_store.seal_service_secret(ddir, *AAD, token.strip())
        except (SecretError, OSError):
            raise ApiError(503, "storage_unavailable", "לא ניתן להצפין ולשמור את האסימון (מפתח ההצפנה אינו זמין).") from None
        cfg["token_set_at"], drop_file = now_iso(), True
        changed["token"] = "set"
    if "enabled" in body:
        if not isinstance(body["enabled"], bool):
            raise ApiError(422, "validation", "הערך חייב להיות כן/לא.", details={"fields": ["enabled"]})
        if body["enabled"] != cfg["enabled"]:
            cfg["enabled"], changed["enabled"] = body["enabled"], body["enabled"]
    if cfg["enabled"] and not cfg["url"]:
        raise ApiError(422, "validation", "חיבור ישיר דורש כתובת שרת.", details={"fields": ["url"]})
    if changed:
        cfg["last_test"] = None if ("url_changed" in changed or "token" in changed) else cfg["last_test"]
        _save_config(conn, cfg)
        reset()
        if drop_file:
            clear_token(ddir)  # the plain copy of an older version goes with every token change
    return admin_view(conn), changed


def migrate_legacy_token(db: Any, settings: Any) -> str:
    """Start-up (main.create_app, after the migrations): import the plain `<data>/secrets/music_assistant_token` of an older version ONCE into
    `token_enc`, check that the stored blob decrypts to the same value, then remove the file. Returns `moved`, `none` or `failed`. On a failure the file
    stays (the connection keeps working from it) and one fixed line is logged; never raises, never logs a value. A file found next to an existing
    `token_enc` (a downgrade that was upgraded again) is newer than the blob and wins."""
    try:
        ddir = Path(settings.data_dir)
        plain = legacy_token(ddir)
        if plain is None:
            return "none"
        blob = connection_store.seal_service_secret(ddir, *AAD, plain)
        with db.connection(label="ma_direct.token_import") as conn:
            cfg = load_config(conn)
            cfg["token_enc"] = blob
            if not cfg["token_set_at"]:
                try:
                    cfg["token_set_at"] = dt.datetime.fromtimestamp(secret_path(ddir).stat().st_mtime, dt.timezone.utc).isoformat().replace("+00:00", "Z")
                except OSError:
                    cfg["token_set_at"] = now_iso()
            _save_config(conn, cfg)
            audit(conn, actor=None, action="media.ma_connection", decision="allowed", resource_type="installation", resource_id="*", details={"op": "token_import", "token": "moved"})
        with db.connection(mode="read", label="ma_direct.token_verify") as conn:
            if token_of(conn)[0] != plain:
                raise SecretError("verify")
        clear_token(ddir)
        reset()
        log.info("the music server token was moved from a plain file into the encrypted store")
        return "moved"
    except Exception:  # noqa: BLE001 - never block the start; fixed text, no value
        log.warning("the music server token could not be moved into the encrypted store; the plain file is kept and still used until it can be")
        return "failed"


# ------------------------------------------------------------------------------------------------ calls


def _schema_gate(url: str) -> None:
    if _STATE["schema"] is not None:
        return
    info = TRANSPORT[0].info(url)
    schema = info.get("schema_version")
    _STATE["server"] = info.get("server_version") if isinstance(info.get("server_version"), str) else None
    if not isinstance(schema, int) or isinstance(schema, bool):
        raise MaError("error")
    _STATE["schema"] = schema
    if schema < MIN_SCHEMA_VERSION:
        raise MaError("schema_too_old")


def call(conn: sqlite3.Connection, command: str, args: dict[str, Any]) -> Any:
    """One allow-listed command. Raises MaError (`off` when not configured, the circuit's state while it is open). Never retried. The whole call - the
    address check, the schema gate and the command - runs inside ONE hard budget (BUDGET_S)."""
    if command not in COMMANDS:
        raise CommandRefused(command)
    s = state(conn)
    if s != "ready":
        raise MaError(s)
    cfg = load_config(conn)
    token = token_of(conn, cfg)[0] or ""
    end_t = _END.set(time.monotonic() + BUDGET_S)
    pin_t = _PINNED.set(None)
    leg = "check"  # FIX-VD4-2572: only a failure of the command's own request can have carried the command out
    try:
        _PINNED.set(_pin(cfg["url"]))
        _schema_gate(cfg["url"])
        leg = "command"
        result = TRANSPORT[0].call(cfg["url"], token, command, args)
    except MaError as exc:
        if leg != "command":
            exc.sent = False  # the address check or the schema read failed: the command never left
        if exc.state != "refused":
            _note(exc.state)
            log.warning("music assistant %s failed: %s", command, exc.state)
        raise
    except Exception as exc:  # noqa: BLE001 - class name only
        _note("error")
        log.warning("music assistant %s failed: %s", command, type(exc).__name__)
        raise MaError("error", sent=leg == "command") from None
    finally:
        _PINNED.reset(pin_t)
        _END.reset(end_t)
    _STATE.update(state="ready", at=MONO(), sticky=False)
    return result


def test_connection(conn: sqlite3.Connection) -> dict[str, Any]:
    """`probe` then `save_test` on one connection (a caller that holds a write lock runs `probe` unlocked itself)."""
    out = probe(conn)
    save_test(conn, out)
    return out


def save_test(conn: sqlite3.Connection, out: dict[str, Any]) -> None:
    cfg = load_config(conn)
    cfg["last_test"] = {"at": now_iso(), **out}
    _save_config(conn, cfg)


def probe(conn: sqlite3.Connection) -> dict[str, Any]:
    """The settings' "בדוק חיבור": the address check, the schema gate and a player COUNT (more players than the product manages means the account has no
    `player_filter`). Reads only, inside one hard budget; `save_test` stores the outcome as `last_test` (no address, no names)."""
    cfg = load_config(conn)
    token, status = token_of(conn, cfg)
    out: dict[str, Any] = {"state": "ready", "server_version": None, "schema_version": None, "players": None}
    if not cfg["url"] or status == "none":
        out["state"] = "off"
    elif status == "unreadable":
        out["state"] = "unreadable"
    else:
        _STATE.update(state=None, at=0.0, schema=None, sticky=False)
        end_t = _END.set(time.monotonic() + BUDGET_S)
        pin_t = _PINNED.set(None)
        try:
            _PIN.pop(cfg["url"], None)  # a test always checks the address afresh
            _PINNED.set(_pin(cfg["url"]))
            _schema_gate(cfg["url"])
            players = TRANSPORT[0].call(cfg["url"], token or "", "players/all", {})
            out["players"] = len(players) if isinstance(players, list) else None
            _STATE.update(state="ready", at=MONO(), sticky=False)
        except MaError as exc:
            out["state"] = exc.state if exc.state in STATES else "error"
            _note(out["state"])
        except Exception:  # noqa: BLE001
            out["state"] = "error"
            _note("error")
        finally:
            _PINNED.reset(pin_t)
            _END.reset(end_t)
        out["server_version"] = _STATE["server"]
        out["schema_version"] = _STATE["schema"]
    return out


# ------------------------------------------------------------------------------------------------ the queue

QUEUE_TTL_S = 2.0
ITEM_TTL_S = 600.0
PAGE_MAX = 100
_QUEUES: dict[str, tuple[float, dict[str, Any]]] = {}       # player id -> (when, the queue header)
_ITEMS: dict[tuple[str, str, str], dict[str, Any]] = {}     # (user, device key, item) -> {queue_id, queue_item_id, expires}
_DONE: dict[tuple[str, str], tuple[float, int, dict[str, Any]]] = {}  # (user, client_request_id) -> (when, status, answer): idempotency


def _text(value: Any, limit: int = 120) -> str | None:
    return value.strip()[:limit] if isinstance(value, str) and value.strip() else None


def _name_of(value: Any) -> str | None:
    if isinstance(value, list):
        value = value[0] if value else None
    if isinstance(value, dict):
        value = value.get("name")
    return _text(value)


def _int(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else None


def item_token(key: bytes, queue_id: str, queue_item_id: str) -> str:
    return hmac.new(key, f"q|{queue_id}|{queue_item_id}".encode("utf-8"), hashlib.sha256).hexdigest()[:24]


def header(conn: sqlite3.Connection, player_id: str, *, fresh: bool = False) -> dict[str, Any]:
    """`{queue_id, count, index, buffered, shuffle, repeat}` of the player's ACTIVE queue (MA resolves a synced member to the queue that plays)."""
    hit = _QUEUES.get(player_id)
    if hit and not fresh and MONO() - hit[0] < QUEUE_TTL_S:
        return hit[1]
    q = call(conn, "player_queues/get_active_queue", {"player_id": player_id})
    if not isinstance(q, dict) or not isinstance(q.get("queue_id"), str) or not q["queue_id"]:
        raise MaError("error")
    repeat = q.get("repeat_mode")
    data = {"queue_id": q["queue_id"][:200], "count": _int(q.get("items")), "index": _int(q.get("current_index")), "buffered": _int(q.get("index_in_buffer")),
            "shuffle": q.get("shuffle_enabled") if isinstance(q.get("shuffle_enabled"), bool) else None, "repeat": repeat if repeat in ("off", "one", "all") else None}
    _QUEUES[player_id] = (MONO(), data)
    return data


def locked_to(h: dict[str, Any]) -> int:
    """The last index that may not be moved or deleted (the current item and what MA already buffered); -1 when nothing plays."""
    return max([-1, *(v for v in (h.get("index"), h.get("buffered")) if isinstance(v, int))])


def items(conn: sqlite3.Connection, queue_id: str, offset: int, limit: int) -> list[dict[str, Any]]:
    """`[{queue_item_id, index, name, artist, album, duration_s}]` of one page (raw ids: server-side only)."""
    raw = call(conn, "player_queues/items", {"queue_id": queue_id, "limit": limit, "offset": offset})
    out: list[dict[str, Any]] = []
    for i, it in enumerate(raw if isinstance(raw, list) else []):
        if not isinstance(it, dict) or not isinstance(it.get("queue_item_id"), str):
            continue
        media = it.get("media_item") if isinstance(it.get("media_item"), dict) else {}
        name = _text(it.get("name")) or _text(media.get("name"))
        if name is None:
            continue
        dur = it.get("duration", media.get("duration"))
        out.append({"queue_item_id": it["queue_item_id"][:200], "index": offset + i, "name": name,
                    "artist": _name_of(media.get("artists") or media.get("artist")), "album": _name_of(media.get("album")),
                    "duration_s": int(dur) if isinstance(dur, (int, float)) and not isinstance(dur, bool) and dur > 0 else None})
    return out


def remember(user_id: str, device_key: str, key: bytes, queue_id: str, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Give every row its opaque `item` (remembered for THIS user and device) and return the browser's view (no queue or item id)."""
    now = MONO()
    for k in [k for k, v in _ITEMS.items() if v["expires"] < now]:
        del _ITEMS[k]
    out = []
    for r in rows:
        tok = item_token(key, queue_id, r["queue_item_id"])
        _ITEMS[(user_id, device_key, tok)] = {"queue_id": queue_id, "queue_item_id": r["queue_item_id"], "expires": now + ITEM_TTL_S}
        out.append({"item": tok, **{k: r[k] for k in ("index", "name", "artist", "album", "duration_s")}})
    while len(_ITEMS) > 5000:
        _ITEMS.pop(next(iter(_ITEMS)))
    return out


def resolve(user_id: str, device_key: str, token: Any) -> dict[str, Any] | None:
    if not isinstance(token, str) or not re.fullmatch(r"[a-f0-9]{24}", token):
        return None
    hit = _ITEMS.get((user_id, device_key, token))
    if hit is None or hit["expires"] < MONO():
        _ITEMS.pop((user_id, device_key, token), None)
        return None
    return hit


def forget_queue(player_id: str) -> None:
    _QUEUES.pop(player_id, None)


def done(user_id: str, crid: str) -> tuple[int, dict[str, Any]] | None:
    hit = _DONE.get((user_id, crid))
    return (hit[1], hit[2]) if hit and MONO() - hit[0] < 120.0 else None


def note_done(user_id: str, crid: str, status: int, answer: dict[str, Any]) -> None:
    now = MONO()
    _DONE[(user_id, crid)] = (now, status, answer)
    if len(_DONE) > 1000:
        for k in [k for k, v in _DONE.items() if now - v[0] > 120.0]:
            del _DONE[k]


# ------------------------------------------------------------------------------------------------ search

SEARCH_KEYS = {"track": "tracks", "album": "albums", "artist": "artists", "playlist": "playlists", "radio": "radio"}


def search(conn: sqlite3.Connection, media_type: str, query: str, limit: int = 50) -> list[dict[str, Any]]:
    """`music/search` in the library of one media type: `[{uri, media_type, name, artist}]` (the caller filters the URIs it may play)."""
    raw = call(conn, "music/search", {"search_query": query, "media_types": [media_type], "limit": limit, "library_only": True})
    lst = raw.get(SEARCH_KEYS[media_type]) if isinstance(raw, dict) else None
    out: list[dict[str, Any]] = []
    for it in lst if isinstance(lst, list) else []:
        if not isinstance(it, dict):
            continue
        name = _text(it.get("name"))
        if name is None:
            continue
        out.append({"uri": it.get("uri"), "media_type": it.get("media_type"), "name": name, "artist": _name_of(it.get("artists") or it.get("artist"))})
        if len(out) >= limit:
            break
    return out


register_reset(__name__, ("_STATE", "_QUEUES", "_ITEMS", "_DONE", "_PIN"), reset)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
