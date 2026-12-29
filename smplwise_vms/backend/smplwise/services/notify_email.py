"""Outgoing e-mail (CR-018 section 6.4, NOTIFICATIONS_API.md S4): the `email` channel of the notification pipeline.

An administrator (`notify.manage`) configures ONE SMTP server in the settings section "דואר יוצא" - host, port, security (`starttls` | `tls`
| `none`), an optional login, a from address and up to ten recipient addresses - and the SOURCE POLICIES (`channels.email`) decide which
notifications are mailed (system faults and backups by default). There are no per-user mail preferences: a recipient address is an
installation-level address the administrator typed.

WHAT A MAIL IS: one plain Hebrew message (text + RTL HTML; NOTIFY-RECIPIENT-LANG-2520: English, left-to-right, for an address whose Arx user
reads English - services/notify_delivery_lang.address_langs) with the type, the place, the severity, the time, a fold count and a link into
Arx. No person's name, no snapshot, no camera image, no door action, no token (the link opens the sign-in; the notification itself is
re-checked against the viewer's own scope). The body line of the notification is added only for `system` subjects (components, never
people). Every header is single-line: a CR/LF in an address, a subject or a header value is refused (`MailError("invalid")`), and the
subject built from data is sanitised first.

WHO MAY BE MAILED ABOUT WHAT (scoping): an installation-level address receives a notification only if at least one of that notification's
recipients holds `notify.manage` and still passes visibility (services/notify_visibility, checked at planning and again before every retry),
and never for a PERSONAL subject (`session`, `bulk_job`: another user's sign-in or job). Otherwise the delivery log says `skipped / no_reach`.
MAIL-BY-PERSON-2800: an address that is the own e-mail of an Arx user gets, of these, only what is open to that user (services/notify_mail_people),
unless the administrator turned `by_person` off.

THE SECRET: the SMTP password is written only to `<data>/secrets/notify_email` (directory 0700, file 0600, temp file + rename; the same
policy as `<data>/keys/`), is never part of the settings row, an Arx PROJECT backup (services/backup.py archives tables and plan files only), an API
answer, an audit row, a log line or an exception text. It is NOT excluded from a Home Assistant add-on backup of `/data` (`backup: hot` in
config.yaml) unless the add-on lists `secrets/` in `backup_exclude`; see the open question in the S4 report. The API only says `password_set`.
A login over `security: none` is refused (the password would cross the LAN in clear).

DELIVERY: planned on the notifier thread (`plan`: read-only); `send` only HANDS the dispatch over to the channel's OWN worker thread (`EmailWorker`,
its own queue and retry heap) so a slow or dead mail server can never hold Web Push, the outbox or the escalation timer. The worker sends outside every
lock: one message per recipient address, a delivery-log row each (masked address, never the address); all recipients of one notification share a
time budget (`MAX_NOTIFICATION_S`) and a dead server is contacted once, not once per recipient. Failures are CLASSIFIED - `dns`, `connect`, `tls`, `auth`, `refused`,
`timeout` (+ `invalid`, `too_large`, `unavailable`) - and only the class is stored or shown, never a server banner or reply text (which
can echo an address or a credential). A transient failure (network, 4xx) is retried three times over 30 minutes through the e-mail worker's
own heap, each retry re-checking configuration, recipient and visibility; a permanent one (auth, 5xx, TLS) is final.
RATE LIMIT: at most `MAX_MAILS_PER_MIN` mails per minute per installation; further new/re-notified conditions are HELD and folded into ONE
digest mail with a count per condition ("דליפת מים · מטבח ×3"), sent as soon as the window frees; escalations always pass.
CHANNEL DOWN: when no mail has gone out for 15 minutes while attempts fail, a `notify.channel` system notification is raised (resolved at
the next success) - in the inbox, since a mail about a broken mail channel cannot be sent.
"""
from __future__ import annotations

import collections
import datetime as dt
import functools
import heapq
import html
import ipaddress
import json
import logging
import queue
import re
import smtplib
import socket
import ssl
import threading
import time
from dataclasses import dataclass, field
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path
from typing import Any, Callable

from ..count_form import fmt
from . import brand_assets, notify
from .delayed_worker import DelayedWorker
from . import notify_mail_people as mail_people
from . import notify_mail_unsent as mail_unsent
from . import notify_settings as nsettings
from . import secret_files, shared_edit
from . import white_label
from .notify_channels import Channel, Dispatch, Target, record_outcome, register
from .notify_delivery_lang import address_langs, note_in, resolve_text_in, severity_label, word
from .notify_policy import BY_KEY
from .notify_visibility import Reach, is_manager, principal_of
from .timeutil import iso_utc, parse_utc, zone
from ..db import now_iso
from ..test_reset import register_reset

log = logging.getLogger("smplwise.notify.email")

# ---------------------------------------------------------------- limits and tuning (tests patch these)

TIMEOUT_S = 10.0                                   # connect and every SMTP step
# MONTHLY-REPORT-EMAIL-2650 (review 1): the DATA step (the upload and the wait for the server's final answer, which may scan an attached file
# first) gets TIMEOUT_S plus one second per DATA_BYTES_PER_S of message, at most DATA_TIMEOUT_MAX_S (a 64 KB notification: about 10.6 s)
DATA_BYTES_PER_S = 100 * 1024
DATA_TIMEOUT_MAX_S = 120.0
CONNECT_FLOOR_S = 2.5                              # FIX-CD5-2573 (CD5-02): the least TCP connect time one address of a host gets
MAX_PINNED_ADDRESSES = 4                           # FIX-CD5-2573 (CD5-02): the addresses of one host tried per session (both families kept)
RETRY_DELAYS_S: tuple[float, ...] = (120.0, 600.0, 1080.0)   # three retries over 30 minutes (2 + 10 + 18 min)
MAX_MAILS_PER_MIN = 6                              # per installation; the rest is folded into a digest
RATE_WINDOW_S = 60.0
DIGEST_DELAY_S = 65.0                              # a digest goes out when the window has surely freed
DIGEST_RETRY_S = 20.0                              # a digest that finds the window still full tries again after this long
MAX_HOLD_S = 900.0                                 # a held condition older than this is dropped as `rate_limited`, unless it is critical
MAX_DIGEST_LINES = 20
MAX_RECIPIENTS = 10
MAX_ADDRESS = 254
MAX_SUBJECT = 150
MAX_MESSAGE_BYTES = 64 * 1024
# MONTHLY-REPORT-EMAIL-2650: a message with a file attached (the monthly building report's PDF) has its own caps: the file itself at most
# MAX_ATTACHMENT_BYTES (a bigger PDF is not attached - the mail says where to download it), the whole wire message at most
# MAX_MESSAGE_WITH_ATTACHMENT_BYTES (base64 grows a file by a third). Every other message keeps the 64 KB cap.
MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024
MAX_MESSAGE_WITH_ATTACHMENT_BYTES = MAX_MESSAGE_BYTES + (MAX_ATTACHMENT_BYTES * 4) // 3 + 256 * 1024
MAX_NOTIFICATION_S = 45.0                          # all recipients of one notification together: past this the rest wait for a retry
MAX_ATTACHMENT_NAME = 120                          # re-review M1: the longest file name an attachment may carry
WORKER_QUEUE_MAX = 200                             # dispatches waiting for the e-mail worker thread
ALLOW_LOOPBACK_HOST = False                        # tests only: the validator refuses loopback / link-local hosts
CHANNEL_DOWN_AFTER_S = 15 * 60
TEST_BURST, TEST_PER_MIN = 3, 3.0                  # POST /notify/email/test: 3 a minute
TEST_DEADLINE_S = 30.0                             # POST /notify/email/test: the whole test (every recipient) within this time
HELO_NAME = "arx.local"
PERSONAL_KINDS = ("session", "bulk_job")           # another user's sign-in / job: never mailed to an installation address
SERVER_FAILURES = ("dns", "connect", "tls", "auth", "timeout")   # kinds that say "the mail server is unusable" (channel-down tracking)
FAILURE_CLASSES = ("dns", "connect", "tls", "auth", "refused", "timeout", "invalid", "too_large", "unavailable", "host_refused")
SEVERITY_COLOR = {"info": "#2563eb", "alert": "#d97706", "critical": "#dc2626"}

_mono: Callable[[], float] = time.monotonic        # the clock of the rate limiters (tests replace it)


def tls_context() -> ssl.SSLContext:
    """The TLS context of `starttls` and `tls`: certificate AND host name are verified. A seam only so a test can trust its own CA."""
    return ssl.create_default_context()


# ---------------------------------------------------------------- errors

class MailError(Exception):
    """A send failed. `kind` is one of FAILURE_CLASSES - never a server text (it could quote an address or a credential).
    MONTHLY-REPORT-EMAIL-2650 (review 1): `may_have_left` = the whole message, closing dot included, had been written to the server when the
    session broke (a timeout or a reset while waiting for the final answer): the server may have taken it. A caller that must never send
    twice treats it as "unknown", not as a retry; a server ANSWER (4xx / 5xx to the final dot) is definite and never sets it."""

    def __init__(self, kind: str, transient: bool = False, may_have_left: bool = False):
        super().__init__(kind)
        self.kind = kind
        self.transient = transient
        self.may_have_left = may_have_left

    @property
    def retryable(self) -> bool:
        return self.transient


def _code_of(exc: BaseException) -> int | None:
    c = getattr(exc, "smtp_code", None)
    return c if isinstance(c, int) else None


def classify(exc: BaseException, stage: str = "send") -> tuple[str, bool]:
    """(failure class, transient) of an exception raised at `stage` (connect | ehlo | starttls | login | send). Only the class leaves."""
    code = _code_of(exc)
    transient_code = code is not None and 400 <= code < 500
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        codes = [v[0] for v in exc.recipients.values() if isinstance(v, tuple) and v and isinstance(v[0], int)]
        return "refused", bool(codes) and all(400 <= c < 500 for c in codes)
    if isinstance(exc, smtplib.SMTPNotSupportedError):
        return ("tls" if stage == "starttls" else "auth"), False
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return "auth", transient_code
    if isinstance(exc, smtplib.SMTPConnectError):
        return "connect", transient_code or code is None
    if isinstance(exc, smtplib.SMTPServerDisconnected):
        # smtplib turns a read timeout into "connection unexpectedly closed"; the cause says which it was
        return ("timeout" if isinstance(exc.__context__, TimeoutError) else "connect"), True
    if isinstance(exc, ssl.SSLError):
        return "tls", False
    if isinstance(exc, socket.gaierror):
        return "dns", True
    if isinstance(exc, TimeoutError):  # socket.timeout is TimeoutError since 3.10
        return "timeout", True
    if isinstance(exc, ConnectionError):
        return "connect", True
    if isinstance(exc, smtplib.SMTPException):
        if stage == "starttls":
            return "tls", False
        if stage == "login":
            return "auth", transient_code
        return "refused", transient_code
    if isinstance(exc, OSError):
        return "connect", True
    if isinstance(exc, (UnicodeError, ValueError)):
        return "invalid", False
    return "connect", True


# ---------------------------------------------------------------- addresses, headers

# one plain ASCII address: no display name, no quotes, no angle brackets, no whitespace
EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-']{1,64}@[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?)+$")
HOST_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?)*$")
CTRL_RE = re.compile(r"[\x00-\x1f\x7f  ]")


_NUMERIC_HOST = re.compile(r"^(0[xX][0-9a-fA-F]+|[0-9]+)(\.(0[xX][0-9a-fA-F]+|[0-9]+))*$")


def refused_host(host: str) -> bool:
    """A host that points back at this machine or at a link-local address (127.0.0.0/8, 169.254.0.0/16, 0.0.0.0, `localhost`, and the numeric
    spellings a resolver also accepts: `127.1`, `2130706433`, `0x7f.1`). LAN addresses and names are allowed."""
    h = host.strip().lower().rstrip(".")
    if h == "localhost" or h.endswith(".localhost"):
        return True
    if _NUMERIC_HOST.match(h):
        try:
            ip = ipaddress.IPv4Address(h)
        except ValueError:
            return True  # a non-canonical numeric spelling: refused rather than guessed at
        return ip.is_loopback or ip.is_link_local or ip.is_unspecified or ip.is_multicast
    return False


def _resolve(host: str, port: int) -> list[str]:
    """The addresses a host name resolves to (a seam: tests replace it)."""
    return [str(info[4][0]) for info in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)]


def _address_refused(a: str) -> bool:
    """FIX-CORE3-2571 (CD3-14): one resolved address; an IPv4-mapped IPv6 address (`::ffff:127.0.0.1`) is judged as the IPv4 address it wraps
    (Python 3.12 does not call it loopback)."""
    try:
        ip = ipaddress.ip_address(a.split("%", 1)[0])
    except ValueError:
        return True
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return ip.is_loopback or ip.is_link_local or ip.is_unspecified or ip.is_multicast


def refused_target(host: str, port: int) -> bool:
    """Review CD2-17: `refused_host` judges the text an administrator typed; a NAME that resolves to this machine or to a link-local
    address (127.0.0.0/8, ::1, 169.254.0.0/16, fe80::/10, unspecified, multicast) is refused at send time as well. Raises OSError when
    the name does not resolve (the caller classifies it as `dns`)."""
    if refused_host(host):
        return True
    return any(_address_refused(a) for a in _resolve(host, port))


def vetted_addresses(host: str, port: int, timeout: float) -> list[str]:
    """FIX-CORE3-2571 (CD3-14): resolve the host ONCE, inside `timeout` (the lookup runs on a helper thread: getaddrinfo has no time limit
    of its own), judge every address, and return the one to connect to - the connection goes to that address, never to a second lookup of the
    name (a name with a zero TTL could answer differently). Raises MailError("host_refused") for a refused target, MailError("timeout") when
    the lookup is too slow, OSError (gaierror) when the name does not resolve.
    FIX-CD4-2572 (CD4-01): returns EVERY vetted address in resolver order (the connection tries them in turn, as smtplib did before
    CD3-14); one refused address still refuses the whole name."""
    if refused_host(host):
        raise MailError("host_refused")
    box: dict[str, Any] = {}

    def look() -> None:
        try:
            box["addrs"] = _resolve(host, port)
        except BaseException as exc:  # noqa: BLE001 - handed to the caller's thread
            box["exc"] = exc

    t = threading.Thread(target=look, name="smtp-resolve", daemon=True)
    t.start()
    t.join(max(0.1, timeout))
    if t.is_alive():
        raise MailError("timeout", True)
    if "exc" in box:
        raise box["exc"]
    addrs = box.get("addrs") or []
    if not addrs:
        raise socket.gaierror(socket.EAI_NONAME, "no address")
    if any(_address_refused(a) for a in addrs):
        raise MailError("host_refused")
    out: list[str] = []
    for a in addrs:
        a = a.split("%", 1)[0]
        if a not in out:
            out.append(a)
    return out


def vetted_address(host: str, port: int, timeout: float) -> str:
    """The first vetted address (kept for callers that need one)."""
    return vetted_addresses(host, port, timeout)[0]


def pick_addresses(addrs: list[str], cap: int | None = None) -> tuple[str, ...]:
    """FIX-CD5-2573 (CD5-02): the addresses one session tries - the first `cap` in resolver order, and when that leaves out a family
    (IPv4 / IPv6) the resolver listed, its first address takes the last place (a host with many AAAA records still gets an IPv4 try)."""
    cap = MAX_PINNED_ADDRESSES if cap is None else cap
    out = list(addrs[:cap])
    if len(addrs) > cap and cap > 1:
        fams = {":" in a for a in out}
        for a in addrs[cap:]:
            if (":" in a) not in fams:
                out[-1] = a
                break
    return tuple(out)


class _Pinned:
    """Connect to a vetted address while the TLS name check and EHLO keep the configured host name. FIX-CD4-2572 (CD4-01): every vetted
    address is tried in order inside one bound.
    FIX-CD5-2573 (CD5-02): an attempt is the TCP connect, the TLS handshake (implicit TLS) AND the 220 greeting - a timeout or a failure of
    any of them moves on to the next address. Only the TCP connect gets a share of the time left (never less than CONNECT_FLOOR_S); the
    handshake and the greeting get the full step timeout (TIMEOUT_S, bounded by the time left), and that is the socket's timeout from then
    on, so a share never becomes the timeout of the session. The whole connect phase stays inside 2 x TIMEOUT_S (the one-address worst case:
    a full connect plus a full greeting) and inside the caller's deadline. The first TLS error is the one reported (a certificate failure is
    never reported as the `timeout` of a later address)."""
    _pins: tuple[str, ...] = ()
    _deadline: float | None = None
    _addr: str | None = None
    _slice: float | None = None
    _step: float | None = None

    def connect(self, host: str = "localhost", port: int = 0, source_address: Any = None) -> tuple[int, bytes]:
        pins = self._pins or (host,)
        end = time.monotonic() + 2 * TIMEOUT_S
        if self._deadline is not None:
            end = min(end, self._deadline)
        last: BaseException | None = None
        tls: BaseException | None = None
        for i, addr in enumerate(pins):
            left = end - time.monotonic()
            if left <= 0:
                break
            self._addr = addr
            self._slice = min(TIMEOUT_S, left, max(CONNECT_FLOOR_S, left / (len(pins) - i)))
            self._step = min(TIMEOUT_S, left)
            try:
                code, msg = super().connect(host, port, source_address)  # type: ignore[misc]
            except OSError as exc:
                self.close()  # type: ignore[attr-defined]
                last = exc
                if tls is None and isinstance(exc, ssl.SSLError):
                    tls = exc
                continue
            if code == 220:
                return code, msg
            self.close()  # type: ignore[attr-defined]
            last = smtplib.SMTPConnectError(code, msg)
        if tls is not None:
            raise tls
        if last is not None:
            raise last
        raise TimeoutError("deadline")

    def _get_socket(self, host: str, port: int, timeout: float) -> Any:
        addr = self._addr or host
        sock = smtplib.SMTP._get_socket(self, addr, port, self._slice or timeout)  # type: ignore[arg-type]  # the TCP connect only
        try:
            sock.settimeout(self._step or timeout)
            if isinstance(self, smtplib.SMTP_SSL):
                sock = self.context.wrap_socket(sock, server_hostname=self._host)  # type: ignore[attr-defined]
        except BaseException:
            sock.close()
            raise
        return sock


class _PinnedSMTP(_Pinned, smtplib.SMTP):
    def __init__(self, *a: Any, pins: tuple[str, ...] = (), deadline: float | None = None, **kw: Any) -> None:
        self._pins, self._deadline = pins, deadline
        super().__init__(*a, **kw)


class _PinnedSMTPSSL(_Pinned, smtplib.SMTP_SSL):
    def __init__(self, *a: Any, pins: tuple[str, ...] = (), deadline: float | None = None, **kw: Any) -> None:
        self._pins, self._deadline = pins, deadline
        super().__init__(*a, **kw)


def valid_address(a: Any) -> bool:
    return isinstance(a, str) and len(a) <= MAX_ADDRESS and bool(EMAIL_RE.match(a))


def mask_address(address: str) -> str:
    """`dana@example.com` -> `d***@example.com`: what the delivery log shows instead of an address."""
    local, _, domain = (address or "").partition("@")
    if not domain:
        return "***"
    return (local[:1] + "***" if local else "***") + "@" + domain


def oneline(text: Any, limit: int) -> str:
    """Text for a header: every control character and line separator becomes a space, whitespace is collapsed, the length is clipped."""
    t = " ".join(CTRL_RE.sub(" ", str(text or "")).split())
    return t if len(t) <= limit else t[: limit - 1] + "…"


def header_safe(value: str) -> str:
    """Refuse (do not repair) a header value that carries a CR, LF or NUL - the injection guard of last resort."""
    if any(c in value for c in "\r\n\x00"):
        raise MailError("invalid")
    return value


# ---------------------------------------------------------------- the stored configuration

@dataclass(frozen=True)
class MailConfig:
    host: str
    port: int
    security: str
    user: str
    sender: str
    recipients: tuple[str, ...]
    link_base: str = ""
    password: str | None = field(default=None, repr=False, compare=False)
    by_person: bool = True


def _data_dir_of(conn: Any) -> Path:
    row = conn.execute("PRAGMA database_list").fetchone()
    return Path(str(row[2])).parent


def _raw(conn: Any) -> dict[str, Any]:
    r = conn.execute("SELECT email_json FROM notify_settings WHERE id = 1").fetchone()
    try:
        v = json.loads((r["email_json"] if r else "") or "{}")
    except ValueError:
        return {}
    return v if isinstance(v, dict) else {}


def addresses_by_person(conn: Any) -> list[str]:
    """The addresses of the outgoing mail, while the rule by the person of an address is on."""
    e = nsettings.email_internal(conn)
    return list(e["recipients"]) if e["by_person"] else []


def load_config(conn: Any, data_dir: Path | None = None) -> MailConfig | None:
    """The sending configuration with the password read from its file, or None when mail is not configured (no host / from / recipient,
    a login without a password, or a login over `none`). Needs only a read connection."""
    d = data_dir or _data_dir_of(conn)
    e = nsettings.email_internal(conn)
    if not e["configured"]:
        return None
    password = nsettings.read_password(d) if e["user"] else None
    if e["user"] and (password is None or e["security"] == "none"):
        return None
    base = _raw(conn).get("link_base")
    return MailConfig(e["host"], int(e["port"]), e["security"], e["user"], e["from"], tuple(e["recipients"]), base if isinstance(base, str) else "", password,
                      e["by_person"])


def email_view(conn: Any, data_dir: Path) -> dict[str, Any]:
    """GET /notify/email: the settings block (never the password: `password_set`), the optional `link_base`, and which addresses are of people."""
    return nsettings.view(conn, data_dir)["email"]


_READ_ONLY_KEYS = {"configured", "password_set", "last_test", "people"}
_WRITABLE_KEYS = {"host", "port", "security", "user", "password", "from", "recipients", "waiting", "link_base", "by_person", "revision"}


def _invalid(message: str, field_: str) -> nsettings.SettingsInvalid:
    return nsettings.SettingsInvalid("email_invalid", message, details={"field": field_})


def _valid_link_base(v: Any) -> str:
    if v is None or v == "":
        return ""
    if not isinstance(v, str) or len(v) > 200 or CTRL_RE.search(v) or " " in v:
        raise _invalid("כתובת הקישור אינה תקינה.", "link_base")
    m = re.match(r"^(https?)://([A-Za-z0-9.\-]+)(:[0-9]{1,5})?(/[A-Za-z0-9._~\-/]*)?$", v)
    if not m:
        raise _invalid("כתובת הקישור אינה תקינה.", "link_base")
    return v.rstrip("/")


def write_password(data_dir: Path, password: str) -> None:
    """Write the password (file 0600 in a 0700 directory) through a temporary file renamed into place
    (CR-SECRET-FILES-2438: services/secret_files.write_private)."""
    secret_files.write_private(nsettings.secret_path(data_dir), password.encode("utf-8"))


def clear_password(data_dir: Path) -> None:
    try:
        nsettings.secret_path(data_dir).unlink()
    except OSError:
        pass


def update_email(conn: Any, data_dir: Path, body: dict[str, Any], actor_user_id: str) -> tuple[dict[str, Any], list[str], bool]:
    """PUT /notify/email: validate and store host / port / security / user / from / recipients (the settings row) and, when sent, the
    password (the secret file; omitted or empty = unchanged; a cleared `user` clears it too). The settings REVISION is left alone - this
    route has its own (`revision`, a stamp of the block), and bumping it would turn the settings tab's next save into a stale-revision conflict.
    Returns (the block as the API shows it, the changed field names, whether the password changed). Raises SettingsInvalid(email_invalid)."""
    if not isinstance(body, dict):
        raise _invalid("בקשה לא תקינה.", "body")
    unknown = sorted(set(body) - _WRITABLE_KEYS - _READ_ONLY_KEYS)
    if unknown:
        raise nsettings.SettingsInvalid("email_invalid", "שדה לא מוכר.", details={"fields": unknown})
    sent = body.get("revision")  # LOST-EDITS-2820: of the mail block alone; absent = an older page
    if sent is not None:
        if not isinstance(sent, str):
            raise _invalid("בקשה לא תקינה.", "revision")
        shared_edit.expect(sent, email_view(conn, data_dir)["revision"])
    host = body.get("host")
    if not isinstance(host, str) or not host.strip() or len(host.strip()) > 253 or not HOST_RE.match(host.strip()):
        raise _invalid("שם שרת הדואר אינו תקין.", "host")
    host = host.strip().lower()
    if refused_host(host) and not ALLOW_LOOPBACK_HOST:
        raise _invalid("שרת הדואר אינו יכול להיות המכשיר עצמו או כתובת מקומית־לקישור.", "host")
    port = body.get("port")
    if isinstance(port, bool) or not isinstance(port, int) or not 1 <= port <= 65535:
        raise _invalid("מספר היציאה אינו תקין.", "port")
    security = body.get("security")
    if security not in ("starttls", "tls", "none"):
        raise _invalid("סוג ההצפנה אינו תקין.", "security")
    user = body.get("user", "")
    if user is None:
        user = ""
    if not isinstance(user, str) or len(user) > 254 or any(not 0x20 <= ord(c) < 0x7f for c in user):
        raise _invalid("שם המשתמש אינו תקין.", "user")
    sender = body.get("from")
    if not isinstance(sender, str) or not valid_address(sender.strip()):
        raise _invalid("כתובת השולח אינה תקינה.", "from")
    sender = sender.strip()
    recipients = body.get("recipients")
    if not isinstance(recipients, list) or not 1 <= len(recipients) <= MAX_RECIPIENTS:
        raise _invalid("יש להזין בין כתובת נמען אחת לעשר.", "recipients")
    clean: list[str] = []
    for a in recipients:
        if not isinstance(a, str) or not valid_address(a.strip()):
            raise _invalid("כתובת נמען אינה תקינה.", "recipients")
        if a.strip().lower() not in [c.lower() for c in clean]:
            clean.append(a.strip())
    password = body.get("password")
    if password is not None and (not isinstance(password, str) or len(password) > 256 or any(not 0x20 <= ord(c) < 0x7f for c in password)):
        raise _invalid("הסיסמה אינה תקינה (תווי ASCII בלבד).", "password")
    if user and security == "none":
        raise _invalid("אין להזדהות מול שרת ללא הצפנה: הסיסמה הייתה נשלחת בגלוי.", "security")
    if user and not password and not nsettings.password_set(data_dir):
        raise _invalid("נדרשת סיסמה לשם המשתמש.", "password")
    raw = _raw(conn)
    by_person = body.get("by_person", mail_people.on(raw))  # absent = unchanged
    if not isinstance(by_person, bool):
        raise _invalid("בקשה לא תקינה.", "by_person")
    waits = mail_people.addresses(raw, "waiting")  # RESTORE-KEEPS-REMOVED-2810: a recipient is approved, and one that is not named any more is taken off
    named = body.get("waiting", waits)  # absent = unchanged
    if not isinstance(named, list):
        raise _invalid("בקשה לא תקינה.", "waiting")
    kept = [a for a in waits if mail_people.key(a) in map(mail_people.key, named) and mail_people.key(a) not in map(mail_people.key, clean)]
    new = dict(raw)
    new.update({"host": host, "port": port, "security": security, "user": user, "from": sender, "recipients": clean, "by_person": by_person})
    if "link_base" in body:
        new["link_base"] = _valid_link_base(body["link_base"])
    keys = ("host", "port", "security", "user", "from", "recipients", "link_base")
    changed = [k for k in keys if raw.get(k) != new.get(k) and not (k == "link_base" and not raw.get(k) and not new.get(k))]
    if by_person != mail_people.on(raw):
        changed.append("by_person")
    if kept != waits:
        changed.append("waiting")
    mail_people.write(conn, new, {"waiting": kept})
    mail_people.tell_of_list(conn)
    pw_changed = False
    if not user:
        if nsettings.password_set(data_dir):
            clear_password(data_dir)  # no account any more: a stale password must not linger
            pw_changed = True
    elif password:  # omitted or empty = unchanged
        write_password(data_dir, password)
        pw_changed = True
    return email_view(conn, data_dir), changed, pw_changed


# ---------------------------------------------------------------- the message

def attachment_name_ok(name: Any) -> bool:
    """Re-review M1: the one file-name rule of an attachment, checked by `build_message` and by every caller that takes a name from
    another module before the send (a refused name inside the send would fail the whole message as `invalid`): a non-empty ASCII
    string of at most MAX_ATTACHMENT_NAME characters with no path separator, quote, line break or NUL."""
    return (isinstance(name, str) and 0 < len(name) <= MAX_ATTACHMENT_NAME and name.isascii()
            and not any(c in name for c in '/\\"\r\n\0'))


@dataclass(frozen=True)
class Attachment:
    """MONTHLY-REPORT-EMAIL-2650: one file sent with a message. The name is ASCII only (it is built by the caller, never from user text)."""
    filename: str
    data: bytes
    maintype: str = "application"
    subtype: str = "pdf"


@dataclass(frozen=True)
class Rendered:
    subject: str
    text: str
    html: str
    attachments: tuple[Attachment, ...] = ()


def _rtl(line: str, lang: str = "he") -> str:
    """A right-to-left mark in front of a line, so punctuation and numbers of a Hebrew line sit right in clients that guess the direction.
    NOTIFY-RECIPIENT-LANG-2520: a mail in another language is left-to-right and gets no mark."""
    return ("‏" + line) if line and lang == "he" else line


def _when(at: dt.datetime, tz_name: str) -> str:
    return at.astimezone(zone(tz_name)).strftime("%d/%m/%Y %H:%M")


def _link(link_base: str, nid: str | None) -> str:
    return f"{link_base}/#/notifications/{nid}" if link_base and nid else ""


def _page(title: str, rows: list[tuple[str, str]], severity: str, link: str, footer: str, intro: str = "", cta: bool = True, brand: str = "",
          installer: tuple[str, str] | None = None, lang: str = "he") -> str:
    e = html.escape
    color = SEVERITY_COLOR.get(severity, "#2563eb")
    # NOTIFY-RECIPIENT-LANG-2520: a mail in another language is the same page left-to-right; the Hebrew page is byte for byte as before
    rtl = lang == "he"
    d, align, side, gap = ("rtl", "right", "right", "0 3px 14px") if rtl else ("ltr", "left", "left", "14px 3px 0")
    cells = "".join(f'<tr><td style="padding:3px {gap};color:#6b7280;white-space:nowrap;vertical-align:top;">{e(k)}</td><td style="padding:3px 0;color:#111827;">{e(v)}</td></tr>' for k, v in rows)
    if link:
        button = (f'<p style="margin:16px 0 4px;"><a href="{e(link, quote=True)}" style="display:inline-block;background:{color};color:#ffffff;text-decoration:none;'
                  f'padding:9px 18px;border-radius:8px;font-weight:600;">{e(word("פתח ב־Arx", lang))}</a></p>')
    else:
        button = f'<p style="margin:16px 0 4px;color:#374151;">{e(word("לפרטים ולטיפול - היכנסו ל־Arx.", lang))}</p>' if cta else ""
    lead = f'<p style="margin:0 0 8px;color:#374151;">{e(intro)}</p>' if intro else ""
    # WHITELABEL097-295: the installer's name in the header line and its contact line under the footer - text only, the product's name stays
    # CR-LOGOS295 P6: otherwise the company's name as text (e-mail clients block images); release/2160: the installer (white label ON) wins
    head = f"{oneline(installer[0], 60)} · Arx" if installer else (f"{brand} · Arx" if brand else "Arx")
    contact = f'<p style="margin:4px 0 0;font-size:12px;color:#6b7280;">{e(oneline(installer[1], 120))}</p>' if installer and installer[1] else ""
    html_lang = "he" if rtl else e(lang, quote=True)
    return (
        f'<!doctype html><html lang="{html_lang}" dir="{d}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
        f'<body dir="{d}" style="margin:0;padding:16px;background:#f3f4f6;direction:{d};text-align:{align};font-family:Heebo,Arial,\'Segoe UI\',sans-serif;">'
        f'<div dir="{d}" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:10px;border-{side}:6px solid {color};padding:16px 18px;direction:{d};text-align:{align};">'
        f'<div style="font-size:12px;color:#6b7280;margin-bottom:4px;">{e(head)}</div><div style="font-size:20px;font-weight:700;color:#111827;margin:0 0 10px;">{e(title)}</div>'
        f'{lead}<table role="presentation" dir="{d}" style="border-collapse:collapse;font-size:15px;">{cells}</table>{button}'
        f'<p style="margin:14px 0 0;font-size:12px;color:#9ca3af;">{e(footer)}</p>{contact}</div></body></html>'
    )


FOOTER = "נשלח אוטומטית מ־Arx. אין להשיב להודעה זו."


def compose_notification(n: dict[str, Any], *, mode: str, tz_name: str, link_base: str = "", resolve_text: str | None = None, brand: str = "",
                         installer: tuple[str, str] | None = None, lang: str = "he") -> Rendered:
    """The mail of one notification: type, place, severity, time, fold count, link. Built from the server-side row only - nothing a person
    typed except a place name, which is sanitised for the header. The body line is added for `system` subjects only.
    NOTIFY-RECIPIENT-LANG-2520: `lang` is the address's language (address_langs); pass `n` and `resolve_text` already in it (note_in,
    resolve_text_in). The mail's own words follow it; Hebrew is the default and byte for byte as before."""
    w = functools.partial(word, lang=lang)
    title = oneline(n.get("title"), 80) or ("התראה" if lang == "he" else "Notification")
    place = oneline(n.get("place"), 80)
    typed = f"{title} · {place}" if place else title
    prefix = w({"escalate": "לא אושר: ", "resolved": "הסתיים: ", "renotify": "החמרה: "}.get(mode, ""))
    subject = oneline(f"Arx · {prefix}{typed}", MAX_SUBJECT)
    try:
        at = parse_utc(n.get("last_at") or n.get("first_at") or iso_utc(notify.now_utc()))
    except ValueError:
        at = notify.now_utc()
    sev = severity_label(n.get("severity") or "", lang)
    count = n.get("count") if isinstance(n.get("count"), int) else 1
    link = _link(link_base, n.get("id"))
    body = oneline(n.get("body"), 180) if n.get("subject_kind") == "system" else ""
    rows = [(w("חומרה"), sev), (w("זמן"), _when(at, tz_name))]
    if place:
        rows.insert(0, (w("מקום"), place))
    if count and count > 1:
        rows.append((w("מספר אירועים"), str(count)))
    if mode == "resolved":
        rows.append((w("מצב"), oneline(resolve_text, 80) or w("הסתיים")))
    elif mode == "escalate":
        rows.append((w("מצב"), w("טרם אושר - הועבר לאחראים")))
    if body:
        rows.append((w("פרטים"), body))
    lines = [_rtl(prefix + typed, lang), ""] + [_rtl(f"{k}: {v}", lang) for k, v in rows] + [""]
    lines.append(link if link else _rtl(w("לפרטים ולטיפול - היכנסו ל־Arx."), lang))
    footer = w(FOOTER)
    lines += ["", _rtl(footer, lang)]
    if installer:  # WHITELABEL097-295 (white label ON): the installer's name and contact line close the plain-text part too
        lines += [_rtl(oneline(installer[0], 60), lang)] + ([_rtl(oneline(installer[1], 120), lang)] if installer[1] else [])
    return Rendered(subject, "\n".join(lines), _page(prefix + typed, rows, n.get("severity") or "info", link, footer, brand=oneline(brand, 60), installer=installer, lang=lang))


@dataclass
class HeldItem:
    """A condition held back by the rate limit: what the digest says about it."""
    delivery_id: str
    nid: str
    title: str
    place: str
    severity: str
    count: int
    held_at: float
    lang: str = "he"                      # NOTIFY-RECIPIENT-LANG-2520: the address's language; `title` is already in it


def compose_digest(items: list[HeldItem], *, tz_name: str, link_base: str = "", now: dt.datetime | None = None, lang: str = "he") -> Rendered:
    """ONE mail for many held conditions: a line per distinct (type, place) with the number of occurrences."""
    w = functools.partial(word, lang=lang)
    rank = {"info": 0, "alert": 1, "critical": 2}
    counts: dict[tuple[str, str], int] = {}
    worst = "info"
    for it in items:
        counts[(it.title, it.place)] = counts.get((it.title, it.place), 0) + max(1, it.count)
        if rank.get(it.severity, 0) > rank[worst]:
            worst = it.severity
    total = sum(counts.values())
    headline = fmt(w("{total} התראות נוספות"), total=total)
    subject = oneline(f"Arx · {headline}", MAX_SUBJECT)
    entries = [(f"{t} · {p}" if p else t, f"×{c}") for (t, p), c in counts.items()]
    shown, rest = entries[:MAX_DIGEST_LINES], max(0, len(entries) - MAX_DIGEST_LINES)
    rows = [(a, b) for a, b in shown]
    if rest:
        rows.append((fmt(w("ועוד {rest} סוגי התראות"), rest=rest), ""))
    when = _when(now or notify.now_utc(), tz_name)
    intro = w("בדקה האחרונה נוצרו התראות רבות; הן מקובצות כאן להודעה אחת.")
    link = f"{link_base}/#/notifications" if link_base else ""
    time_word = w("זמן")
    lines = [_rtl(headline, lang), "", _rtl(intro, lang), ""] + [_rtl(f"• {a} {b}".rstrip(), lang) for a, b in rows] + ["", _rtl(f"{time_word}: {when}", lang), ""]
    lines.append(link if link else _rtl(w("לפרטים ולטיפול - היכנסו ל־Arx."), lang))
    footer = w(FOOTER)
    lines += ["", _rtl(footer, lang)]
    return Rendered(subject, "\n".join(lines), _page(headline, rows + [(time_word, when)], worst, link, footer, intro, lang=lang))


def compose_test(tz_name: str, lang: str = "he") -> Rendered:
    w = functools.partial(word, lang=lang)
    when = _when(notify.now_utc(), tz_name)
    footer, ok = w(FOOTER), w("אם קיבלתם הודעה זו - הדואר היוצא מוגדר נכון.")
    text = "\n".join([_rtl(w("הודעת בדיקה מ־Arx"), lang), "", _rtl(ok, lang), _rtl(f"{w('זמן')}: {when}", lang), "", _rtl(footer, lang)])
    return Rendered(w("Arx · הודעת בדיקה"), text, _page(w("הודעת בדיקה"), [(w("זמן"), when)], "info", "", footer, ok, cta=False, lang=lang))


def build_message(cfg: MailConfig, to: str, r: Rendered) -> EmailMessage:
    """The wire message for one recipient. Raises MailError(invalid) for any address or header with a CR/LF/NUL (or an address that is not
    a plain one) and MailError(too_large) over MAX_MESSAGE_BYTES (MAX_MESSAGE_WITH_ATTACHMENT_BYTES with a file attached)."""
    if not valid_address(to) or not valid_address(cfg.sender):
        raise MailError("invalid")
    msg = EmailMessage()
    try:
        msg["From"] = formataddr(("Arx", header_safe(cfg.sender)))
        msg["To"] = header_safe(to)
        msg["Subject"] = header_safe(r.subject)
        msg["Date"] = formatdate(localtime=False)
        msg["Message-ID"] = make_msgid(domain=cfg.sender.rpartition("@")[2])
        msg["Auto-Submitted"] = "auto-generated"
        msg["X-Auto-Response-Suppress"] = "All"
        msg.set_content(r.text, charset="utf-8", cte="base64")
        msg.add_alternative(r.html, subtype="html", charset="utf-8", cte="base64")
        for a in r.attachments:  # MONTHLY-REPORT-EMAIL-2650: the report's PDF
            if len(a.data) > MAX_ATTACHMENT_BYTES or not attachment_name_ok(a.filename):
                raise MailError("too_large" if len(a.data) > MAX_ATTACHMENT_BYTES else "invalid")
            msg.add_attachment(a.data, maintype=a.maintype, subtype=a.subtype, filename=a.filename)
        size = len(msg.as_bytes())
    except MailError:
        raise
    except (ValueError, UnicodeError):  # the stdlib's own refusal of a header with a line break
        raise MailError("invalid") from None
    if size > (MAX_MESSAGE_WITH_ATTACHMENT_BYTES if r.attachments else MAX_MESSAGE_BYTES):
        raise MailError("too_large")
    return msg


# ---------------------------------------------------------------- the SMTP session

def _arm(client: Any, deadline: float | None, step: float | None = None) -> None:
    """Before an SMTP step: the socket's timeout is the smaller of the per-step timeout and what is left of the budget; none left = a timeout.
    FIX-CD5-2573 (CD5-02): without a deadline (a retry, a digest) the step still gets TIMEOUT_S - never what the connect left on the socket.
    `step` = this step's own timeout (the DATA step's, `data_timeout`); TIMEOUT_S otherwise."""
    step = TIMEOUT_S if step is None else step
    left = step if deadline is None else deadline - time.monotonic()
    if left <= 0:
        raise MailError("timeout", True)
    sock = getattr(client, "sock", None)
    if sock is not None:
        sock.settimeout(min(step, left))


def data_timeout(size: int) -> float:
    """MONTHLY-REPORT-EMAIL-2650 (review 1): the DATA step's timeout for a wire message of `size` bytes: TIMEOUT_S + 1 s per 100 KB, capped."""
    return min(DATA_TIMEOUT_MAX_S, TIMEOUT_S + max(0, int(size)) / DATA_BYTES_PER_S)


class _Progress:
    """MONTHLY-REPORT-EMAIL-2650 (review 1): how far one SMTP session got. smtplib sends the whole message and reads the final answer inside
    one call (`SMTP.data`), so the client's own `data` and `send` are wrapped: the DATA step gets its size-aware timeout, and `handed` turns
    True once the message with its closing dot was written to the socket. From then on a timeout or a reset means "may have left"; before
    it (the upload broke) the server cannot have taken the message - it never saw the closing dot."""

    def __init__(self, client: Any, deadline: float | None) -> None:
        self.handed = False
        self._in_data = False
        real_data, real_send = client.data, client.send

        def data(msg: Any) -> Any:
            _arm(client, deadline, data_timeout(len(msg)))
            self._in_data = True
            try:
                return real_data(msg)
            finally:
                self._in_data = False

        def send(s: Any) -> Any:
            out = real_send(s)
            if self._in_data and isinstance(s, (bytes, bytearray)) and bytes(s[-5:]) == b"\r\n.\r\n":
                self.handed = True  # the message and its closing dot are with the server; only its answer is still to come
            return out

        client.data = data
        client.send = send


def smtp_send(cfg: MailConfig, to: str, r: Rendered, deadline: float | None = None) -> None:
    """ONE message to ONE address over its own SMTP session: STARTTLS / implicit TLS with the certificate and host name verified (a server
    that does not offer STARTTLS is NOT sent to in clear), the login when a user is set, then the message. Raises MailError(kind); nothing
    from an exception text or a server reply leaves this function. `deadline` (time.monotonic) bounds the whole session."""
    msg = build_message(cfg, to, r)
    first = TIMEOUT_S if deadline is None else min(TIMEOUT_S, deadline - time.monotonic())
    if first <= 0:
        raise MailError("timeout", True)
    if cfg.user and cfg.security == "none":
        raise MailError("unavailable")
    client: smtplib.SMTP | None = None
    stage = "connect"
    ok = False
    progress: _Progress | None = None
    try:
        pins: tuple[str, ...] = ()
        if not ALLOW_LOOPBACK_HOST:
            # never a connection to this machine or a link-local address, whatever the name resolves to (CD3-14: one lookup, in time)
            pins = pick_addresses(vetted_addresses(cfg.host, cfg.port, first))  # CD5-02: at most MAX_PINNED_ADDRESSES, both families
        if pins:
            if cfg.security == "tls":
                client = _PinnedSMTPSSL(cfg.host, cfg.port, local_hostname=HELO_NAME, timeout=first, context=tls_context(), pins=pins, deadline=deadline)
            else:
                client = _PinnedSMTP(cfg.host, cfg.port, local_hostname=HELO_NAME, timeout=first, pins=pins, deadline=deadline)
        elif cfg.security == "tls":
            client = smtplib.SMTP_SSL(cfg.host, cfg.port, local_hostname=HELO_NAME, timeout=first, context=tls_context())
        else:
            client = smtplib.SMTP(cfg.host, cfg.port, local_hostname=HELO_NAME, timeout=first)
        stage = "ehlo"
        _arm(client, deadline)
        client.ehlo()
        if cfg.security == "starttls":
            stage = "starttls"
            if not client.has_extn("starttls"):
                raise MailError("tls")
            _arm(client, deadline)
            client.starttls(context=tls_context())
            _arm(client, deadline)
            client.ehlo()
        if cfg.user:
            stage = "login"
            _arm(client, deadline)
            client.login(cfg.user, cfg.password or "")
        stage = "send"
        _arm(client, deadline)
        progress = _Progress(client, deadline)
        client.send_message(msg, from_addr=cfg.sender, to_addrs=[to])
        ok = True
    except MailError:
        raise
    except BaseException as exc:  # noqa: BLE001 - classified; nothing from the exception text leaves this function
        if isinstance(exc, (KeyboardInterrupt, SystemExit)):
            raise
        kind, transient = classify(exc, stage)
        # review 1: no answer after the whole message was written (a timeout, a reset) = it may have left; an answer is definite
        left = progress is not None and progress.handed and not isinstance(exc, smtplib.SMTPResponseException)
        raise MailError(kind, transient, may_have_left=left) from None
    finally:
        if client is not None:
            try:
                client.quit() if ok else client.close()
            except Exception:  # noqa: BLE001
                try:
                    client.close()
                except Exception:  # noqa: BLE001
                    log.debug("e-mail: closing the SMTP connection failed", exc_info=True)  # 04:F27: a silent failure leaves a trace


# ---------------------------------------------------------------- rate limits

class RateGate:
    """A sliding window: at most `limit` events per `window` seconds (monotonic clock)."""

    def __init__(self) -> None:
        self.stamps: collections.deque[float] = collections.deque()
        self.lock = threading.Lock()

    def _trim(self, now: float) -> None:
        while self.stamps and now - self.stamps[0] >= RATE_WINDOW_S:
            self.stamps.popleft()

    def allow(self, n: int = 1) -> bool:
        """Take `n` slots (one per mail: a notification to five addresses is five mails, review CD2-14) if they are free. A batch larger
        than the whole window passes only on an empty window (and fills it), so it is never held for ever."""
        n = max(1, int(n))
        with self.lock:
            now = _mono()
            self._trim(now)
            used = len(self.stamps)
            if used + n > MAX_MAILS_PER_MIN and not (used == 0 and n > MAX_MAILS_PER_MIN):
                return False
            self.stamps.extend([now] * n)
            return True

    def force(self, n: int = 1) -> None:
        """Count sends that may not be held back (an escalation) against the window - one slot per mail."""
        with self.lock:
            now = _mono()
            self._trim(now)
            self.stamps.extend([now] * max(1, int(n)))


class _TestBucket:
    def __init__(self) -> None:
        self.tokens, self.at = float(TEST_BURST), _mono()

    def take(self) -> tuple[bool, float]:
        now = _mono()
        self.tokens = min(float(TEST_BURST), self.tokens + (now - self.at) * TEST_PER_MIN / 60.0)
        self.at = now
        if self.tokens >= 1.0:
            self.tokens -= 1.0
            return True, 0.0
        return False, (1.0 - self.tokens) * 60.0 / TEST_PER_MIN


GATE = RateGate()
_TEST_BUCKETS: dict[str, _TestBucket] = {}
_LOCK = threading.Lock()


def take_test_token(user_id: str) -> tuple[bool, float]:
    """`POST /notify/email/test`: 3 a minute per user. Returns (allowed, seconds until a slot frees)."""
    with _LOCK:
        return _TEST_BUCKETS.setdefault(user_id, _TestBucket()).take()


# ---------------------------------------------------------------- held conditions and the digest

_HELD: dict[str, list[HeldItem]] = {}
_DIGEST: dict[str, Any] = {"job": None, "notifier": None}


_LIVE: set[str] = set()   # delivery rows in `queued` / `retry` whose work is alive in THIS process (the worker's queue, the retry heap or the held digest)


def _record(db: Any, ids: list[str], status: str, reason: str | None, attempt: int, **kw: Any) -> None:
    """record_outcome, plus the bookkeeping of which `retry` rows still have a job behind them."""
    if status == "retry":
        with _LOCK:
            _LIVE.update(ids)
    try:
        record_outcome(db, ids, status, reason, attempt, **kw)
    finally:
        if status != "retry":
            # FIX-CORE3-2571 (CD3-12): leave the live set AFTER the outcome is written - the orphan sweep matches `queued` rows that
            # are not live, and a mail just sent must not be settled `failed / interrupted` between the two steps
            with _LOCK:
                _LIVE.difference_update(ids)


ORPHAN_GRACE_S = 60.0


def recover_orphans(db: Any) -> int:
    """Delivery rows left `queued` or `retry` by a process that no longer exists (a restart - an add-on update - drops the worker's queue,
    the retry heap and the held digest) have no work behind them: each is marked `failed`, never re-sent (review CD2-06: a `queued` row may
    have been in the middle of its SMTP session when the process died, so sending it again could mail it twice). A `queued` row says
    `interrupted`, a `retry` row `unavailable`; both reach the failures panel and the notification's timeline. Runs from the notifier's
    housekeeping (the first pass comes shortly after start-up); a row whose work is alive here, or that is younger than a minute, is left
    alone. The UPDATE is conditional (review CD2-12): a row the worker settled meanwhile (`sent`, `failed`) is never overwritten. Returns
    how many."""
    cutoff = iso_utc(notify.now_utc() - dt.timedelta(seconds=ORPHAN_GRACE_S))
    with db.connection(mode="read", label="notify.email.orphans") as conn:
        rows = conn.execute("SELECT id, notification_id, attempt, status FROM notification_deliveries WHERE channel = 'email' AND status IN ('queued', 'retry') "
                            "AND created_at <= ?", (cutoff,)).fetchall()
    with _LOCK:
        dead = [r for r in rows if r["id"] not in _LIVE]
    n = 0
    for r in dead:
        reason = "interrupted" if r["status"] == "queued" else "unavailable"
        attempt = int(r["attempt"] or 0) + (1 if r["status"] == "queued" else 0)
        with db.connection(label="notify.email.orphans") as conn:
            changed = conn.execute("UPDATE notification_deliveries SET status = 'failed', reason = ?, attempt = ? WHERE id = ? AND status = ?",
                                   (reason, attempt, r["id"], r["status"])).rowcount
            if changed:
                conn.execute("INSERT INTO notification_events(notification_id, at, kind, channel) VALUES (?,?,?,?)", (r["notification_id"], now_iso(), "delivery_failed", "email"))
                n += 1
    return n


# test-only: test seam / test double - product code never calls it; the name is read only by tests: tests/test_infra_temperature_report.py, tests/test_notify_email.py (+2 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def reset_state() -> None:
    """Forget every in-memory limiter, held condition and failure streak, and stop the worker (tests; a restart does it implicitly)."""
    global _WORKER
    with _LOCK:
        w, _WORKER = _WORKER, None
    if w is not None:
        w.stop()
    with _LOCK:
        _HELD.clear()
        _DIGEST.update(job=None, notifier=None)
        _TEST_BUCKETS.clear()
        _LIVE.clear()
        _DOWN.update(since=None, raised=False)
    GATE.stamps.clear()


class EmailWorker(DelayedWorker):
    """The e-mail channel's OWN thread: a queue of dispatches handed over by the notifier thread, and a heap of retry / digest jobs (the same
    `recheck(db)` / `run_retry(worker)` job protocol as services/push.PushNotifier). SMTP, with its timeouts, happens only here - a slow
    or dead mail server delays only e-mail. The thread, the queue, the heap, `drain` and `stop` are services/delayed_worker.DelayedWorker
    (CR-SENDER-WORKER); `retries` is that worker's heap under this channel's name."""

    def __init__(self, db: Any) -> None:
        super().__init__(db, name="email-worker", queue_max=WORKER_QUEUE_MAX, log=log, what="e-mail")
        self.retries: list[tuple[float, int, Any]] = self.heap  # the same list: (due, seq, job)
        self._start()

    # -- handing work over (never blocks, never touches the database)
    def submit(self, fn: Callable[["EmailWorker"], None]) -> bool:
        try:
            self.q.put_nowait(fn)
            return True
        except queue.Full:
            return False

    def schedule(self, delay: float, job: Any) -> None:
        with self.lock:
            heapq.heappush(self.retries, (time.monotonic() + delay, next(self.seq), job))
        self._wake()

    def has(self, job: Any) -> bool:
        with self.lock:
            return any(j is job for _t, _s, j in self.retries)

    # -- the thread's part of this channel
    def _run_job(self, job: Any) -> None:
        if job.recheck(self.db):
            job.run_retry(self)

    def _job_failed(self, job: Any) -> None:
        """A retry / digest job raised (review CD2-13): its rows have no work behind them any more. They leave the live set, so the
        housekeeping's orphan sweep settles them as `failed` (never re-sent) instead of leaving them `retry` for good."""
        log.exception("e-mail retry failed")
        with _LOCK:
            _LIVE.difference_update(_job_ids(job))


def _job_ids(job: Any) -> list[str]:
    """The delivery rows a retry-heap job stands for: a mail job's items, or the rows a digest took from the held list."""
    if isinstance(job, MailJob):
        return [did for did, _nid in job.items]
    return list(getattr(job, "ids", ()) or ())


_WORKER: EmailWorker | None = None


def worker_for(db: Any) -> EmailWorker:
    """The e-mail worker of this database (started on first use; one per process in production)."""
    global _WORKER
    with _LOCK:
        w = _WORKER
        if w is not None and w.db is db and w.thread.is_alive() and not w.stop_evt.is_set():
            return w
        _WORKER = EmailWorker(db)
        new = _WORKER
    if w is not None:
        w.stop()
        stale: list[str] = []
        with w.lock:
            stale += [did for _t, _s, j in w.heap for did in _job_ids(j)]
        with w.q.mutex:
            for fn in list(w.q.queue):
                b = getattr(fn, "keywords", {}).get("batch") if isinstance(fn, functools.partial) else None
                if b is not None:
                    stale += [did for did, _a, _f in b.targets]
        with _LOCK:  # CD2-06: the replaced worker's work is gone - its rows become orphans the housekeeping settles
            _LIVE.difference_update(stale)
    return new


def _hold(notifier: Any, address: str, item: HeldItem, delay: float | None = None) -> None:
    with _LOCK:
        _HELD.setdefault(address, []).append(item)
        job = _DIGEST["job"]
        queued = job is not None and _DIGEST["notifier"] is notifier and notifier.has(job)
        if not queued:
            job = DigestJob()
            _DIGEST.update(job=job, notifier=notifier)
    if not queued:
        notifier.schedule(DIGEST_DELAY_S if delay is None else delay, job)


class DigestJob:
    """The retry-heap job that folds the held conditions into one mail per address when the rate window has freed."""

    def recheck(self, db: Any) -> bool:
        return True  # the digest re-checks the configuration and every recipient itself

    def run_retry(self, notifier: Any) -> None:
        with _LOCK:
            held = {a: list(v) for a, v in _HELD.items()}
            _HELD.clear()
            _DIGEST.update(job=None, notifier=None)
        self.ids = [it.delivery_id for items in held.values() for it in items]  # CD2-13: what _job_failed gives back if this pass raises
        if not held:
            return
        db = notifier.db
        now = _mono()
        fresh: dict[str, list[HeldItem]] = {}
        for address, items in held.items():
            for it in items:
                if now - it.held_at > MAX_HOLD_S and it.severity != "critical":  # WA-DANGER-LIMIT-2820: a critical one waits as long as it takes
                    _record(db, [it.delivery_id], "skipped", "rate_limited", 1)
                else:
                    fresh.setdefault(address, []).append(it)
        if fresh:  # the condition may be over, the policy may have changed: re-check every held item before it is mailed
            try:
                with db.connection(mode="read", label="notify.email.digest.recheck") as conn:
                    verdict = {it.delivery_id: _wanted(conn, it.nid, "new", address) for address, items in fresh.items() for it in items}
            except Exception:  # noqa: BLE001 - a database hiccup: FIX-CD4-2572 (CD4-07) nothing is mailed unchecked - re-hold them, the next pass checks again
                log.exception("e-mail digest re-check failed")
                for address, items in fresh.items():
                    for it in items:
                        _hold(notifier, address, it, DIGEST_RETRY_S)
                self.ids = []
                return
            shut = {it.nid for items in fresh.values() for it in items if verdict.get(it.delivery_id) == "no_reach"}
            for address in list(fresh):
                keep = []
                for it in fresh[address]:
                    why = verdict.get(it.delivery_id)
                    if why:
                        _record(db, [it.delivery_id], "skipped", why, 1)
                    else:
                        keep.append(it)
                if keep:
                    fresh[address] = keep
                else:
                    del fresh[address]
            if shut:
                mail_unsent.tell(db, shut)
        if not fresh:
            return
        # FIX-CORE3-2571 (CD3-16): one slot per address, taken address by address - a digest to several addresses no longer waits for an
        # (almost) empty window all-or-nothing, which a steady stream of other mails could keep from ever coming. The addresses without a
        # slot wait for the next window (their items keep their original hold time)
        waiting: dict[str, list[HeldItem]] = {}
        for address in list(fresh):
            if not GATE.allow(1):
                waiting[address] = fresh.pop(address)
        for address, items in waiting.items():
            for it in items:
                _hold(notifier, address, it, DIGEST_RETRY_S)
        # FIX-CD4-2572 (CD4-07): the re-held items belong to the new job now - a raise later in this pass must not give them back as failed
        reheld = {it.delivery_id for items in waiting.values() for it in items}
        self.ids = [i for i in self.ids if i not in reheld]
        if not fresh:
            return
        try:
            with db.connection(mode="read", label="notify.email.digest") as conn:
                tz_name = _tz(conn)
                cfg = load_config(conn, Path(db.path).parent)
        except Exception:  # noqa: BLE001
            log.exception("e-mail digest could not read its configuration")
            cfg, tz_name = None, "Asia/Jerusalem"
        server_down: MailError | None = None
        for address, items in fresh.items():
            rendered = compose_digest(items, tz_name=tz_name, link_base=cfg.link_base if cfg else "", lang=items[-1].lang)  # the address's language when it was last held
            job = MailJob(address, [(it.delivery_id, it.nid) for it in items], rendered, "digest", "new", 0, items)
            err = run_job(notifier, job, cfg=cfg, known=server_down)
            handed = {did for did, _nid in job.items}  # FIX-CORE3-2571 (CD3-13): settled, or now owned by its own retry job
            self.ids = [i for i in self.ids if i not in handed]
            if err is not None and err.kind in SERVER_FAILURES:
                server_down = err


def _tz(conn: Any) -> str:
    from .settings_store import setting_value

    return setting_value(conn, "time.zone")


# ---------------------------------------------------------------- a mail job (the first attempt and every retry)

@dataclass
class MailJob:
    address: str
    items: list[tuple[str, str]]          # (delivery id, notification id) the outcome is recorded on
    rendered: Rendered
    kind: str = "single"                  # single | digest
    mode: str = "new"
    attempt: int = 0                      # attempts already made
    held: list[HeldItem] = field(default_factory=list)  # what a digest is made of
    user_id: str | None = None            # PASSWORD-CHANGE-2860: a mail to this user's own address (OwnMailChannel), which need not be one of the outgoing mail

    def recheck(self, db: Any) -> bool:
        """Before a retry: is it still allowed to go out - configured, the address still a recipient, the notification still wanted, an
        administrator still entitled to see it. The reason of a refusal lands in the delivery log (the row would otherwise stay `retry`)."""
        reason, shut, items = None, [], list(self.items)
        try:
            with db.connection(mode="read", label="notify.email.recheck") as conn:
                cfg = load_config(conn, Path(db.path).parent)
                if cfg is None:
                    reason = "channel_unavailable"
                elif self.user_id is not None:
                    reason = None if own_address(conn, self.user_id) == self.address else "no_reach"
                elif self.address.lower() not in [a.lower() for a in cfg.recipients]:
                    reason = "no_reach"
                elif self.kind == "single":
                    reason = _wanted(conn, self.items[0][1], self.mode, self.address)
                elif shut := [it.delivery_id for it in self.held if not _open_to(conn, it.nid, self.address)]:  # MAIL-BY-PERSON-2800
                    if len(shut) == len(self.held):
                        reason = "no_reach"
                    else:  # the digest is made again without what was closed since to the person whose address this is
                        self.held = [it for it in self.held if it.delivery_id not in shut]
                        self.items = [(it.delivery_id, it.nid) for it in self.held]
                        self.rendered = compose_digest(self.held, tz_name=_tz(conn), link_base=cfg.link_base, lang=self.held[-1].lang)
        except Exception:  # noqa: BLE001 - a database hiccup: try again at the next slot rather than drop
            log.exception("e-mail retry re-check failed")
            return True
        if reason:
            for did, _nid in self.items:
                _record(db, [did], "skipped", reason, self.attempt + 1)
        elif shut:
            _record(db, shut, "skipped", "no_reach", self.attempt + 1)
        if refused := [nid for did, nid in items if did in shut or (reason == "no_reach" and self.user_id is None)]:
            mail_unsent.tell(db, refused)
        return not reason

    def run_retry(self, notifier: Any) -> None:
        run_job(notifier, self)


def _users_of(conn: Any, nid: str) -> list[str]:
    return [r[0] for r in conn.execute("SELECT user_id FROM notification_recipients WHERE notification_id = ? ORDER BY added_at, user_id", (nid,)).fetchall()]


def _open_to(conn: Any, nid: str, address: str) -> bool:
    """The address is still one of the outgoing mail, and the notification is still open to the person whose own it is; an address that is nobody's
    gets it, and with `by_person` off every address does."""
    raw = _raw(conn)
    if address.strip().lower() not in {str(a).strip().lower() for a in raw.get("recipients") or ()}:
        return False
    if not mail_people.on(raw):
        return True
    people = mail_people.of(conn, [address]).get(address)
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone() if people is not None else None
    return people is None or (row is not None and mail_people.as_read(conn, notify._row_note(row), people, _users_of(conn, nid)) is not None)


def _wanted(conn: Any, nid: str, mode: str, address: str) -> str | None:
    """None when the notification still deserves this mail to this address, else the delivery-log reason."""
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone()
    if row is None:
        return "no_reach"
    n = notify._row_note(row)
    if (n["state"] == "resolved" and mode != "resolved") or (mode == "escalate" and n["state"] != "open"):
        return "no_reach"
    pol = conn.execute("SELECT enabled, channels_json FROM notify_policies WHERE source = ?", (n["source"],)).fetchone()
    try:
        email_on = bool(json.loads(pol["channels_json"] or "{}").get("email")) if pol else False
    except ValueError:
        email_on = False
    if pol is None or not pol["enabled"] or not email_on:
        return "category_off"
    return None if audience_ok(conn, n, _users_of(conn, nid)) and _open_to(conn, nid, address) else "no_reach"


def audience_ok(conn: Any, n: dict[str, Any], user_ids: list[str], reach_of: Callable[[str], Reach | None] | None = None) -> bool:
    """The scoping rule: not a personal subject, and at least one recipient who still sees the notification holds notify.manage."""
    if n.get("subject_kind") in PERSONAL_KINDS:
        return False
    for uid in user_ids:
        reach = reach_of(uid) if reach_of else None
        if reach is None:
            p = principal_of(conn, uid)
            if p is None:
                continue
            reach = Reach(conn, p)
        if reach.can_see(n) and is_manager(conn, reach.principal):
            return True
    return False


# ---------------------------------------------------------------- channel-down tracking

_DOWN: dict[str, Any] = {"since": None, "raised": False}
DOWN_DEDUPE = "notify.channel:email"


def _signal(db: Any, resolve: bool) -> None:
    from ..sysnote import note as sysnote

    sig = notify.Signal("notify.channel", "system", "email", params={"name": sysnote("health.mail_out")}, dedupe_key=DOWN_DEDUPE, resolve=resolve)
    try:
        with db.connection(label="notify.email.channel") as conn:
            notify.emit(conn, sig)
    except Exception:  # noqa: BLE001 - the notice is a courtesy; the delivery log has the failures
        log.exception("could not record the e-mail channel state")


def _note_failure(db: Any, err: MailError) -> None:
    if err.kind not in SERVER_FAILURES:
        return
    now = notify.now_utc()
    with _LOCK:
        if _DOWN["since"] is None:
            _DOWN["since"] = now
        raise_now = not _DOWN["raised"] and (now - _DOWN["since"]).total_seconds() >= CHANNEL_DOWN_AFTER_S
        if raise_now:
            _DOWN["raised"] = True
    if raise_now:
        _signal(db, resolve=False)


def _note_success(db: Any) -> None:
    with _LOCK:
        was = _DOWN["raised"]
        _DOWN.update(since=None, raised=False)
    if was:
        _signal(db, resolve=True)


# ---------------------------------------------------------------- running one job

_LOAD: Any = object()  # run_job reads the configuration itself (a retry); a caller that already has it passes it


def run_job(notifier: Any, job: MailJob, *, cfg: Any = _LOAD, known: MailError | None = None, deadline: float | None = None) -> MailError | None:
    """One attempt for one address: send, record the outcome on the delivery rows, and schedule the next retry for a transient failure.
    `known` is a server-level failure just seen for another address of the same dispatch (no second connection is made against a dead
    server). Returns the error or None."""
    db = notifier.db
    err = known
    if err is None:
        try:
            if cfg is _LOAD:
                with db.connection(mode="read", label="notify.email.config") as conn:
                    cfg = load_config(conn, Path(db.path).parent)
            if cfg is None or (job.user_id is None and job.address.lower() not in [a.lower() for a in cfg.recipients]):
                err = MailError("unavailable")
            else:
                smtp_send(cfg, job.address, job.rendered, deadline)
        except MailError as e:
            err = e
        except Exception as exc:  # noqa: BLE001 - never let one address stop the others; the class is all that is kept
            log.warning("e-mail job failed unexpectedly: %s", type(exc).__name__)
            err = MailError("connect", True)
    attempt = job.attempt + 1
    if err is None:
        for did, nid in job.items:
            _record(db, [did], "sent", "folded" if job.kind == "digest" else None, attempt)
        _note_success(db)
        return None
    final = not err.retryable or job.attempt >= len(RETRY_DELAYS_S)
    log.warning("e-mail to %s failed (%s)%s", mask_address(job.address), err.kind, "" if final else ", will retry")
    if final:
        for did, nid in job.items:
            _record(db, [did], "failed", err.kind, attempt, notification_id=nid, channel="email")
    else:
        for did, nid in job.items:
            _record(db, [did], "retry", err.kind, attempt)
        delay = RETRY_DELAYS_S[job.attempt]
        job.attempt += 1
        notifier.schedule(delay, job)
    _note_failure(db, err)
    return err


# ---------------------------------------------------------------- the channel

class EmailChannel(Channel):
    name = "email"

    def plan(self, d: Dispatch, conn: Any) -> list[Target]:
        cfg = load_config(conn, _data_dir_of(conn))
        if cfg is None:
            return [] if d.mode == "resolved" else [Target(self.name, None, "", "skipped", "channel_unavailable")]
        n = d.n
        recipients = _users_of(conn, d.nid)
        if not audience_ok(conn, n, list(d.users) if d.mode == "escalate" else recipients, d.reach):
            unsent = d.mode != "escalate" and mail_unsent.matters(n, d.mode)
            return [Target(self.name, None, "", "skipped", mail_unsent.REASON if unsent else "no_reach")]
        people = mail_people.of(conn, cfg.recipients) if cfg.by_person else {}
        read = {a: mail_people.as_read(conn, n, people.get(a), recipients, d.reach) for a in cfg.recipients}
        shut = [Target(self.name, None, mask_address(a), "skipped", "no_reach") for a, mine in read.items() if mine is None]
        opened = {a: mine for a, mine in read.items() if mine is not None}
        if not opened:  # a critical one does not disappear: the log and the health report say that no address may get it
            return shut + ([Target(self.name, None, "", "skipped", mail_unsent.REASON)] if mail_unsent.matters(n, d.mode) else [])
        resolve_text = d.item.get("text") or (BY_KEY[n["source"]].resolve_text if n.get("source") in BY_KEY else None)
        # NOTIFY-RECIPIENT-LANG-2520: one mail per language of the configured addresses (an address speaks its matching user's `ui.lang`);
        # MAIL-BY-PERSON-2800: and one more for a person who reads the notification without what is closed to them
        langs = address_langs(conn, opened)
        texts = {a: langs[a] if mine is n else a for a, mine in opened.items()}
        brand, installer = brand_assets.company_name(conn), white_label.email_line(conn)
        rendered: dict[str, Rendered] = {}
        items: dict[str, HeldItem] = {}
        for a, text in texts.items():
            if text in rendered:
                continue
            lang = langs[a]
            shown = note_in(opened[a], lang)
            rendered[text] = compose_notification(shown, mode=d.mode, tz_name=d.tz, link_base=cfg.link_base, resolve_text=resolve_text_in(n.get("source"), resolve_text, lang),
                                                  brand=brand, installer=installer, lang=lang)
            items[text] = HeldItem("", d.nid, oneline(shown.get("title"), 80), oneline(shown.get("place"), 80), n.get("severity") or "info", int(n.get("count") or 1), _mono(), lang)
        d.scratch["email_rendered"], d.scratch["email_item"], d.scratch["email_texts"] = rendered, items, texts
        if d.held(self.name):
            return shut + [Target(self.name, None, mask_address(a), "skipped", d.held_reason(self.name)) for a in opened]
        fold = False
        if d.mode == "escalate":
            GATE.force(len(opened))
        elif not GATE.allow(len(opened)):  # CD2-14: one slot per mail (per address), not per notification
            if d.mode == "resolved":
                return shut + [Target(self.name, None, mask_address(a), "skipped", "rate_limited") for a in opened]
            fold = True
        return shut + [Target(self.name, None, mask_address(a), "queued", None, {"address": a, "fold": fold}) for a in opened]

    def send(self, notifier: Any, d: Dispatch, targets: list[Target]) -> None:
        """Runs on the notifier thread: only hands the dispatch to the e-mail worker (no SMTP, no wait)."""
        batch = _Batch(d.nid, d.mode, d.scratch.get("email_rendered") or {}, d.scratch.get("email_item") or {}, [(t.delivery_id, t.data["address"], bool(t.data["fold"])) for t in targets if t.status == "queued"],
                       d.scratch.get("email_texts") or {})
        if not batch.targets:
            return
        with _LOCK:  # CD2-06: handed over = alive in this process; the orphan sweep settles only rows nobody here still holds
            _LIVE.update(did for did, _a, _f in batch.targets)
        if not worker_for(notifier.db).submit(functools.partial(_run_batch, batch=batch)):  # the worker's queue is full: say so, honestly
            for did, _a, _f in batch.targets:
                _record(notifier.db, [did], "failed", "unavailable", 1, notification_id=d.nid, channel="email")


@dataclass
class _Batch:
    nid: str
    mode: str
    rendered: dict[str, Rendered]           # the mail per language, or per address when its person reads it differently
    item: dict[str, HeldItem]               # what the digest says, by the same key
    targets: list[tuple[str, str, bool]]    # (delivery id, address, held for the digest)
    texts: dict[str, str]                   # address -> its key in both


def _run_batch(worker: EmailWorker, *, batch: _Batch) -> None:
    """On the worker thread: one dispatch - held ones to the digest, the rest one message per address within the notification's time budget.
    If the hand-over raises (a database error), the rows it did not settle leave the live set (review CD2-06): the orphan sweep then marks
    them `failed / interrupted` - never sent a second time, never left `queued` for good."""
    done: set[str] = set()
    try:
        _run_batch_rows(worker, batch, done)
    except Exception:
        with _LOCK:
            _LIVE.difference_update(did for did, _a, _f in batch.targets if did not in done)
        raise


def _run_batch_rows(worker: EmailWorker, batch: _Batch, done: set[str]) -> None:
    with worker.db.connection(mode="read", label="notify.email.config") as conn:
        cfg = load_config(conn, Path(worker.db.path).parent)
    deadline = time.monotonic() + MAX_NOTIFICATION_S
    server_down: MailError | None = None
    for did, address, fold in batch.targets:
        text = batch.texts[address]
        it = batch.item[text]
        if fold:  # over the rate limit: held for the digest, which names it with a count
            _record(worker.db, [did], "retry", "rate_limited", 0)
            _hold(worker, address, HeldItem(did, batch.nid, it.title, it.place, it.severity, it.count, _mono(), it.lang))
            done.add(did)
            continue
        job = MailJob(address, [(did, batch.nid)], batch.rendered[text], "single", batch.mode, 0)
        known = server_down or (MailError("timeout", True) if time.monotonic() >= deadline else None)
        err = run_job(worker, job, cfg=cfg, known=known, deadline=deadline)
        done.add(did)  # its outcome is recorded (sent / failed, or `retry` with a live job on the heap)
        if err is not None and err.kind in SERVER_FAILURES:
            server_down = err


register(EmailChannel())


def own_address(conn: Any, user_id: str) -> str | None:
    """The mail address of an active user, when it is a plain one."""
    row = conn.execute("SELECT email FROM users WHERE id = ? AND active = 1 AND deleted_at IS NULL", (user_id,)).fetchone()
    address = str(row["email"] or "").strip() if row is not None else ""
    return address if valid_address(address) else None


class OwnMailChannel(Channel):
    """PASSWORD-CHANGE-2860: a notice about the user's own account that signed their devices out (`Signal.parting`), to the user's own address and to nobody
    else. Not registered: services/notify_channels.dispatch plans it for such a notice only. No mail server or no address = no mail."""

    name = "email"

    def plan(self, d: Dispatch, conn: Any) -> list[Target]:
        uid = str(d.item["parting"].get("user_id") or "")
        cfg = load_config(conn, _data_dir_of(conn))
        address = own_address(conn, uid) if uid in d.users else None
        if cfg is None or address is None:
            return []
        lang = d.lang(uid)
        # `system`: a mail says its line of text for such a subject only, and this text is the server's own
        rendered = compose_notification({**note_in(d.n, lang), "subject_kind": "system"}, mode=d.mode, tz_name=d.tz, link_base=cfg.link_base, brand=brand_assets.company_name(conn),
                                        installer=white_label.email_line(conn), lang=lang)
        GATE.force(1)
        return [Target(self.name, uid, mask_address(address), "queued", None, {"address": address, "rendered": rendered})]

    def send(self, notifier: Any, d: Dispatch, targets: list[Target]) -> None:
        worker = worker_for(notifier.db)
        for t in targets:
            with _LOCK:
                _LIVE.add(t.delivery_id)
            job = MailJob(t.data["address"], [(t.delivery_id, d.nid)], t.data["rendered"], "single", d.mode, user_id=t.user_id)
            worker.schedule(0.0, job)


OWN_MAIL = OwnMailChannel()


# ---------------------------------------------------------------- the test button

def send_test(cfg: MailConfig, tz_name: str, to: str | None = None, langs: dict[str, str] | None = None) -> tuple[bool, str, int, int]:
    """`POST /notify/email/test` through the SAME code path as a real mail (message building, TLS, login, classification): one test mail
    to each configured recipient (or only to `to`, which must be one of them). Returns (ok, detail, delivered, total): `detail` is `ok` or
    the failure class of the first failure - never a server text. NOTIFY-RECIPIENT-LANG-2520: `langs` (address_langs) gives each address its
    language; without it every test mail is Hebrew, as before."""
    targets = [a for a in cfg.recipients if to is None or a.lower() == to.lower()]
    if not targets:
        return False, "unavailable", 0, 0
    rendered: dict[str, Rendered] = {}
    delivered, first = 0, None
    deadline = time.monotonic() + TEST_DEADLINE_S  # review CD2-17: one overall deadline for the whole test, not ~10 s per step per recipient
    for a in targets:
        lang = (langs or {}).get(a, "he")
        if lang not in rendered:
            rendered[lang] = compose_test(tz_name, lang)
        try:
            smtp_send(cfg, a, rendered[lang], deadline)
            delivered += 1
        except MailError as e:
            first = first or e.kind
            if e.kind in SERVER_FAILURES:
                break  # the server is unusable: do not wait on it once per recipient
    return first is None and delivered == len(targets), first or "ok", delivered, len(targets)


register_reset(__name__, ("_HELD", "_DIGEST", "_TEST_BUCKETS", "_LIVE", "_DOWN", "GATE"), reset_state)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
