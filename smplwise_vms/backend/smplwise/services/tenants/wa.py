"""TENANTS-WA-2690: the two WhatsApp uses of Tenant Relations on the SHARED platform number (docs/changes/CR-TENANTS-2690.md section 9;
docs/security/TENANTS_RESIDENT_GATE.md sections 6, 7, 13 T13).

THE INTERFACE other rows build against (GATE sends pairing codes, MSG / LINK / PAY send residents' messages):

    handle = wa.send_code(db, phone_key=..., code="123456", minutes=5, lang=None, ref=attempt_id, on_outcome=fn)
    handle = wa.send_message(db, card_id=..., text=..., ref=recipient_row_id, urgent=False, publishing=False, on_outcome=fn)

Both return AT ONCE a queued `Handle` and never raise for a reason that depends on the recipient: no database read, no send and no
wait happen on the caller's thread, so an unknown number, a number at its cap, an exhausted code allowance and a real send all give
the caller the same answer in the same time (security document T1 / section 6 "uniform answers"). Everything else happens on the
module's own sender thread; the FINAL outcome arrives once through `on_outcome(Outcome)` (on that thread, outside every database
transaction of the caller; an exception in the callback is logged without content and ignored) and in `handle.outcome()`.

Outcome states: `sent` | `refused` (the platform said no) | `not_sent` (provably did not leave) | `unknown` (may have left; never
retried) | `undelivered` (a code that could not leave within its deadline - never delivered late) | `cancelled` (the caller withdrew it).
Reasons are a closed vocabulary (`REASONS`) - never a number, a code or a text.

The rules held here (no caller re-implements them):
* the account: the uses `tenants.messages` and `tenants.codes` (inherits `tenants.messages`) join the installation's use mapping;
  unmapped, they resolve to the number of `notifications.whatsapp`, then of `tickets.messages` (owner decision Q2: the same number);
* the budget: one budget per number (the shared send ledger, `messaging_accounts.PacingGate`); `tenants.messages` takes at most its
  share (setting `messages.whatsapp_share_pct`, default 50 %) of the number's hourly and daily budget, checked inside the ledger's
  atomic reservation so parallel senders never pass it together; an urgent message ignores the share, never the number's ceiling;
* pairing codes go ahead of queued messages, have their own allowance on the installation (setting `pairing.code_allowance_hour`,
  default 20 an hour) and their own caps per recipient number (1 a minute, 3 an hour, 6 a day), and are `undelivered` when they could
  not leave within two minutes;
* who may receive: a message only to a live card with `wa_consent = yes` (a change of the number clears it - services/tenants/store.py);
  on a commercial or mixed site a publishing message also needs `marketing_consent = yes` and carries the opt-out line; a pairing code
  goes, at the person's own request, to the number on a live card without a stored consent (CR section 9; legal review open);
* the installation's recipient allow-list for handlers and providers (services/wa_policy.py) does NOT apply to these two uses: their
  basis is the card and its consent. Every other sender stays under it exactly as before;
* audit: every send has its ledger row (account, use, keyed recipient, kind, time); every final outcome one content-free audit row
  `tenants.whatsapp.send`, and for a message one activity row `message.whatsapp` on the card. Nothing logs, audits or stores a number,
  a code or a message text.

Consent and opt-out hooks for the later rows: `may_receive` (the basis, for a preview), `withdraw_consent` (only ever withdraws),
`is_opt_out_word` and `inbound_opt_out` (an unauthenticated inbound event can only withdraw - row PRIVACY wires it), `estimate`
(how many messages leave and in how long, for the preview of row MSG).

Tests replace the sending side with `SENDER` (tests/tenants_wa_fake.py) or the transport with `notify_whatsapp.TRANSPORT`."""
from __future__ import annotations

import datetime as dt
import logging
import re
import threading
import time
import unicodedata
from dataclasses import dataclass
from typing import Any, Callable

from ...db import new_id
from ...test_reset import register_reset

log = logging.getLogger("smplwise.tenants.wa")
UTC = dt.timezone.utc

MODULE = "tenants"
USE_MESSAGES = "tenants.messages"
USE_CODES = "tenants.codes"
FALLBACK_USES: tuple[str, ...] = ("notifications.whatsapp", "tickets.messages")  # CR section 9: unmapped -> notifications, then tickets

# final outcome states
SENT, REFUSED, NOT_SENT, UNKNOWN, UNDELIVERED, CANCELLED = "sent", "refused", "not_sent", "unknown", "undelivered", "cancelled"
STATES: tuple[str, ...] = (SENT, REFUSED, NOT_SENT, UNKNOWN, UNDELIVERED, CANCELLED)
# closed vocabulary of reasons (plus the transport's own not_sent codes of services/tickets/channel_whatsapp.classify)
REASONS: frozenset[str] = frozenset({
    "module_off", "no_card", "no_phone", "no_consent", "marketing_consent", "channel_unavailable", "channel_down", "allowance",
    "recipient_cap", "share", "rate_limited", "deadline", "expired", "provider_refused", "unknown_outcome", "queue_full", "stopped",
    "interrupted", "withdrawn",
})

CODE_RE = re.compile(r"^\d{6}$")
REF_RE = re.compile(r"^[A-Za-z0-9_.:\-]{0,64}$")
LANGS: tuple[str, ...] = ("he", "en")
TEXT_MAX = 1000


@dataclass(frozen=True)
class Outcome:
    """The final outcome of one send. `ref` is the caller's own reference (an attempt id, a recipient row id); `account_key` the
    number's account KEY (never the number); `at` a UTC ISO instant."""

    handle_id: str
    use: str
    ref: str
    state: str
    reason: str | None = None
    account_key: str | None = None
    at: str = ""


class Handle:
    """What `send_code` / `send_message` return at once: the request is queued. `outcome()` is None until the final outcome;
    `wait(timeout)` blocks for it (tests, tools); `cancel()` withdraws a request that has not left yet (True when it did)."""

    __slots__ = ("id", "use", "ref", "queued_at", "_done", "_outcome", "_cancelled", "_callback", "_lock")

    def __init__(self, use: str, ref: str, callback: Callable[[Outcome], None] | None = None) -> None:
        self.id = new_id()
        self.use = use
        self.ref = ref
        self.queued_at = time.monotonic()
        self._done = threading.Event()
        self._outcome: Outcome | None = None
        self._cancelled = False
        self._callback = callback
        self._lock = threading.Lock()

    def __repr__(self) -> str:  # never the code, the number or the text (they are not on the handle at all)
        return f"Handle(id={self.id}, use={self.use}, state={self._outcome.state if self._outcome else 'queued'})"

    def done(self) -> bool:
        return self._done.is_set()

    def outcome(self) -> Outcome | None:
        return self._outcome

    def wait(self, timeout: float | None = None) -> Outcome | None:
        self._done.wait(timeout)
        return self._outcome

    def cancel(self) -> bool:
        with self._lock:
            if self._done.is_set():
                return False
            self._cancelled = True
        return True

    @property
    def cancelled(self) -> bool:
        return self._cancelled


def complete(handle: Handle, state: str, reason: str | None = None, account_key: str | None = None) -> bool:
    """Set the final outcome of a handle once (the sender thread; the test fake) and call its callback. False when it was already
    final."""
    if state not in STATES:
        raise ValueError(f"unknown outcome state {state!r}")
    with handle._lock:
        if handle._done.is_set():
            return False
        handle._outcome = Outcome(handle.id, handle.use, handle.ref, state, reason, account_key,
                                  dt.datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z")
        handle._done.set()
    _LIVE.pop(handle.id, None)
    cb = handle._callback
    if cb is not None:
        try:
            cb(handle._outcome)
        except Exception:  # noqa: BLE001 - a caller's callback never stops the sender (nothing about the message is logged)
            log.warning("tenants whatsapp outcome callback failed use=%s", handle.use)
    return True


# ---------------------------------------------------------------- the seam (tests/tenants_wa_fake.py replaces the sending side)

SENDER: Any = None
_LIVE: dict[str, Handle] = {}  # handle id -> handle, while queued in THIS process


def _ref(ref: Any) -> str:
    if not isinstance(ref, str) or not REF_RE.match(ref):
        raise ValueError("ref must be a short opaque id")
    return ref


def send_code(db: Any, *, phone_key: str, code: str, minutes: int, lang: str | None = None, ref: str = "",
              on_outcome: Callable[[Outcome], None] | None = None) -> Handle:
    """Queue one pairing code to the number whose keyed hash is `phone_key` (the gate's lookup key, `tenant_cards.phone_key`). The
    digits are read from a live card at send time - the caller never hands a number over. `code`: six digits; `minutes`: the
    lifetime the text states (2-10); `lang`: he | en, or None for the card's language; `ref`: the attempt id.

    Uniform: returns a queued handle at once for ANY phone_key - known or not, capped or not - with no database work on this thread.
    The outcome (only for the caller, never for the person who asked) says what happened: `sent`, `not_sent` (`no_card`,
    `module_off`, `channel_unavailable`, ...), `undelivered` (`deadline`, `allowance`, `recipient_cap`, `channel_down`, ...)."""
    if not isinstance(code, str) or not CODE_RE.match(code):
        raise ValueError("code must be six digits")
    if isinstance(minutes, bool) or not isinstance(minutes, int) or not 2 <= minutes <= 10:
        raise ValueError("minutes out of range")
    if lang is not None and lang not in LANGS:
        raise ValueError("lang")
    if not isinstance(phone_key, str):
        raise ValueError("phone_key")
    handle = Handle(USE_CODES, _ref(ref), on_outcome)
    if SENDER is not None:
        return SENDER.send_code(db, handle, phone_key=phone_key, code=code, minutes=minutes, lang=lang)
    return _submit(db, handle, {"kind": "code", "phone_key": phone_key, "code": code, "minutes": minutes, "lang": lang})


def send_message(db: Any, *, card_id: str, text: str, ref: str = "", urgent: bool = False, publishing: bool = False,
                 on_outcome: Callable[[Outcome], None] | None = None) -> Handle:
    """Queue one message to the number of a resident card. `text`: the composed message (controls are removed and it is capped at
    TEXT_MAX here; nothing else is rewritten); `urgent`: outside the share (never outside the number's ceiling); `publishing`: a
    publishing message - on a commercial or mixed site it needs the marketing consent and gets the opt-out line; `ref`: the caller's
    recipient row id.

    Consent, the number, the module switch and the account are read again just before the send (an opt-out takes effect before the
    next send). Returns a queued handle at once."""
    if not isinstance(card_id, str) or not card_id:
        raise ValueError("card_id")
    if not isinstance(text, str) or not text.strip():
        raise ValueError("text")
    handle = Handle(USE_MESSAGES, _ref(ref), on_outcome)
    if SENDER is not None:
        return SENDER.send_message(db, handle, card_id=card_id, text=clean_text(text), urgent=bool(urgent), publishing=bool(publishing))
    return _submit(db, handle, {"kind": "message", "card_id": card_id, "text": clean_text(text), "urgent": bool(urgent),
                                "publishing": bool(publishing)})


def alive(handle_id: str) -> bool:
    """True while a request is queued in THIS process (row MSG's orphan sweep: a recipient row still `queued` whose handle is not
    alive after a restart was interrupted)."""
    return handle_id in _LIVE


def clean_text(text: str) -> str:
    """Controls and format characters removed (line breaks kept, at most two in a row), spaces folded, capped at TEXT_MAX."""
    out = "".join(ch for ch in unicodedata.normalize("NFC", text) if ch == "\n" or unicodedata.category(ch) not in ("Cc", "Cf"))
    out = re.sub(r"[ \t]+", " ", out)
    out = re.sub(r"\n{3,}", "\n\n", out).strip()
    return out[:TEXT_MAX]


def _submit(db: Any, handle: Handle, job: dict[str, Any]) -> Handle:
    """INTERFACE STAGE: the sender thread is built in the next commit of this row; until then every request ends `not_sent` /
    `channel_unavailable` and nothing is sent."""
    complete(handle, NOT_SENT, "channel_unavailable")
    return handle


def _reset() -> None:
    global SENDER
    SENDER = None
    _LIVE.clear()


register_reset(__name__, ("SENDER", "_LIVE"), _reset)
