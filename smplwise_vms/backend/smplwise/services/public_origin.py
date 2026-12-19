"""PUBLIC-ORIGIN-SPLIT-2730 (security review F1 of 2.71, finding H1): are the public pages and the operator's interface one browser origin?

The public listener (the residents' gate, the tickets pages, the partner API) was designed for a hostname of its own (CR-038: a separate
listener AND a separate hostname), so that a script running on a public page can never read the home system's tokens kept by the browser
or act in the operator's interface with its cookie, and a script on the home system's pages can never use a resident's cookie. A browser
isolates by origin (scheme, hostname, port), never by the port a tunnel forwards to: on one public hostname the separate listener
isolates nothing the browser sees. The fix is in the deployment (a dedicated public hostname, docs/ops/CLOUDFLARE_SETUP_HE.md); this
module lets the health report say when the deployment does not have it.

It only observes - no answer, route or limit depends on it:
- OPERATOR: the hostname of every request the remote channel serves (remote_channel.RemoteChannel, remote access on) - where the
  operator's interface answers;
- PUBLIC: the hostname of every request the public listener receives (tickets/public_app.PublicApp) - where the public pages answer.
Memory only (a restart starts empty), at most MAX_HOSTS names per side - the one seen longest ago goes first - each with the time it was
last seen. Nothing is written to the database, a log or an audit row, and no hostname leaves this module in a health text.

The public hostname itself is the existing setting: the host of the public pages' address (`public.base_url` of the tickets settings,
"דף המטפלים"), the address every residents' link and tickets link is built from (tenants/link_send.base_url)."""
from __future__ import annotations

import re
import threading
import time
from urllib.parse import urlsplit

from ..test_reset import register_reset

MAX_HOSTS = 16
OPERATOR_WINDOW_S = 7 * 86400  # an operator hostname counts for a week after its last request
PUBLIC_WINDOW_S = 86400  # the public pages answering on the operator's hostname: the last 24 hours (an old tunnel route still there)
_HOST_RE = re.compile(r"[a-z0-9_.:-]{1,253}")  # after urlsplit: a DNS name, an IPv4 address or an IPv6 address without brackets

# the verdicts of `verdict` (the health line's states); a warning for the first three
NO_PUBLIC_HOST = "no_public_host"
SHARED = "shared"
PUBLIC_ON_OPERATOR_HOST = "public_on_operator_host"
SEPARATE = "separate"
NOT_COMPARED = "not_compared"
WARN = (NO_PUBLIC_HOST, SHARED, PUBLIC_ON_OPERATOR_HOST)


def hostname(raw: str | bytes | None) -> str | None:
    """The lower-case hostname of a Host header value (`name`, `name:port`, `[v6]:port`; a trailing dot dropped), or None for anything
    else (empty, a path, user info, a space or a control byte, over 253 characters)."""
    if raw is None:
        return None
    text = raw.decode("latin-1") if isinstance(raw, bytes) else str(raw)
    text = text.strip()
    if not text or len(text) > 260 or any(ch in text for ch in "/@?#\\") or any(ord(ch) <= 0x20 or ord(ch) >= 0x7F for ch in text):
        return None
    try:
        name = urlsplit("//" + text).hostname
    except ValueError:
        return None
    if not name:
        return None
    name = name.rstrip(".")
    return name if _HOST_RE.fullmatch(name) else None


class HostsSeen:
    """The hostnames one side answered on, each with the time it was last seen (bounded; thread-safe: the listener and the add-on's
    request loop both note)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._seen: dict[str, float] = {}

    def note(self, raw: str | bytes | None, now: float | None = None) -> None:
        name = hostname(raw)
        if name is None:
            return
        at = time.time() if now is None else now
        with self._lock:
            if name not in self._seen and len(self._seen) >= MAX_HOSTS:
                self._seen.pop(min(self._seen, key=self._seen.__getitem__), None)
            self._seen[name] = at

    def note_scope(self, scope: dict) -> None:
        """Note the Host header of an ASGI request (the first one; none -> nothing)."""
        for k, v in scope.get("headers") or ():
            if k.lower() == b"host":
                self.note(v)
                return

    def hosts(self, now: float | None = None, within_s: float | None = None) -> set[str]:
        """The hostnames seen (within `within_s` seconds before `now` when given)."""
        with self._lock:
            if within_s is None:
                return set(self._seen)
            at = time.time() if now is None else now
            return {h for h, t in self._seen.items() if at - t <= within_s}

    def reset(self) -> None:
        with self._lock:
            self._seen.clear()


OPERATOR = HostsSeen()
PUBLIC = HostsSeen()


def _reset() -> None:
    OPERATOR.reset()
    PUBLIC.reset()


register_reset(__name__, ("OPERATOR", "PUBLIC"), _reset)


def public_hostname(base_url: str | None) -> str | None:
    """The hostname of the public pages' address - only an https address counts (the one the links are built from)."""
    value = str(base_url or "").strip()
    if not value.lower().startswith("https://"):
        return None
    try:
        name = urlsplit(value).hostname
    except ValueError:
        return None
    return hostname(name) if name else None


def verdict(base_url: str | None, now: float | None = None) -> str:
    """The health line's state for the public pages' address `base_url`:
    - `no_public_host`: no https public address is set;
    - `shared`: the operator's remote interface answered on that very hostname (within the last week);
    - `public_on_operator_host`: the public listener answered, within the last 24 hours, on a hostname the operator's interface answered
      on (a tunnel route of the public pages still on the operator's hostname, e.g. kept for old links);
    - `separate`: the operator's interface answered on other hostnames only;
    - `not_compared`: the remote interface did not answer since the add-on started (remote access off, or not used yet)."""
    public = public_hostname(base_url)
    if public is None:
        return NO_PUBLIC_HOST
    operator = OPERATOR.hosts(now, OPERATOR_WINDOW_S)
    if public in operator:
        return SHARED
    if operator & PUBLIC.hosts(now, PUBLIC_WINDOW_S):
        return PUBLIC_ON_OPERATOR_HOST
    return SEPARATE if operator else NOT_COMPARED
