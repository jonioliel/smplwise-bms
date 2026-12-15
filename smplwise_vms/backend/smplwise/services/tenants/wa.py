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
import heapq
import logging
import math
import queue
import re
import sqlite3
import threading
import time
import unicodedata
from dataclasses import dataclass, field
from typing import Any, Callable

from ...db import new_id, now_iso
from ...test_reset import register_reset
from .. import messaging_accounts as ma
from .. import messaging_runtime as mr
from ..delayed_worker import DelayedWorker
from . import activity
from . import settings_doc as sd
from .activity import SYSTEM, Actor
from .model import CONSENT_VIA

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

# pairing codes (security document section 6)
CODE_DEADLINE_S = 120.0  # a code that did not leave within this is `undelivered`, never delivered late
CODE_RETRY_S = 5.0  # a code waiting for a down account looks again this often (inside its deadline)
CODE_RECIPIENT_CAPS: tuple[tuple[dt.timedelta, int], ...] = ((dt.timedelta(minutes=1), 1), (dt.timedelta(hours=1), 3), (dt.timedelta(days=1), 6))
# messages
MESSAGE_MAX_HOLD_S = 26 * 3600.0  # a message waits on the share at most this long (the daily window and a margin), then `expired`
RETRY_DELAYS_S: tuple[float, ...] = (60.0, 300.0, 900.0)  # a `not_sent` message is tried again three times
DOWN_RECHECK_S = 60.0
YIELD_S = 0.05  # a message due beside a waiting code runs just after it
QUEUE_MAX = 500
HEAP_MAX = 5000
ESTIMATE_MAX = 20000

CODE_TEXTS = {
    "he": "קוד הכניסה שלך לאפליקציית הדיירים: {code}\nהקוד תקף {minutes} דקות ונועד להתחברות בטלפון שלך בלבד. אין למסור אותו לאף אחד - אף אחד לא יבקש אותו ממך.",
    "en": "Your sign-in code for the residents' app: {code}\nIt is valid for {minutes} minutes and is only for signing in on your own phone. "
          "Never give it to anyone - nobody will ever ask you for it.",
}
OPT_OUT_LINE = {"he": "להפסקת הודעות אלה השיבו: הסר", "en": "To stop these messages, reply: STOP"}
OPT_OUT_WORDS: frozenset[str] = frozenset({"הסר", "הסרה", "הסירו", "stop", "unsubscribe"})
COMMERCIAL_KINDS = frozenset({"commercial", "mixed"})


# ---------------------------------------------------------------- the two uses (Settings > messaging channel)

def _module_on(conn: sqlite3.Connection) -> bool:
    try:
        return sd.module_on(conn)
    except sqlite3.Error:  # a database before the module's migration: off
        return False


def _uses(conn: sqlite3.Connection) -> tuple[ma.UseSpec, ...]:
    """Shown while the module is on; a mapping stored while it was off is kept. Unmapped, both follow the notifications number, then
    the tickets number; the installation's allow-list does not apply to them (their basis is the card and its consent)."""
    def on() -> bool:
        return _module_on(conn)

    return (ma.UseSpec(USE_MESSAGES, MODULE, "הודעות לדיירים", active=on, fallbacks=FALLBACK_USES, allow_list=False),
            ma.UseSpec(USE_CODES, MODULE, "קודי כניסה לאפליקציית הדיירים", inherits=USE_MESSAGES, active=on, fallbacks=FALLBACK_USES,
                       allow_list=False))


mr.register_uses(_uses)
mr.register_label_renderer(MODULE, lambda conn, text: text, lambda conn: "קשרי דיירים")


# ---------------------------------------------------------------- the handle and the outcome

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


# ---------------------------------------------------------------- the interface

SENDER: Any = None  # tests replace the sending side (tests/tenants_wa_fake.py)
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
    return _submit(db, _Job(handle, "code", phone_key=phone_key, code=code, minutes=minutes, lang=lang))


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
    return _submit(db, _Job(handle, "message", card_id=card_id, text=clean_text(text), urgent=bool(urgent), publishing=bool(publishing)))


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


def code_text(code: str, minutes: int, lang: str) -> str:
    """The code message (security document section 6): the code, its lifetime, that it is for the reader's own phone and is never
    given to anyone. No link, no building, no name."""
    return CODE_TEXTS[lang if lang in CODE_TEXTS else "he"].replace("{code}", code).replace("{minutes}", str(int(minutes)))


# ---------------------------------------------------------------- consent basis and opt-out (the hooks of rows MSG, LINK, PRIVACY)

def site_kind(conn: sqlite3.Connection, building_id: str | None) -> str:
    return str(sd.effective(conn, "site.kind", building_id))


def may_receive(conn: sqlite3.Connection, card: dict[str, Any] | None, *, publishing: bool = False) -> str | None:
    """None when a WhatsApp MESSAGE (not a pairing code) may go to this card now, else the reason: `no_card` (not live), `no_phone`,
    `no_consent` (`wa_consent` is not `yes`; a change of the number clears it), `marketing_consent` (a publishing message on a
    commercial or mixed site without the separate marketing consent). `card` is a row of services/tenants/store.get_card."""
    if card is None or card.get("removed_at") or card.get("purged_at"):
        return "no_card"
    if not card.get("phone") or not card.get("phone_key"):
        return "no_phone"
    if card.get("wa_consent") != "yes":
        return "no_consent"
    if publishing and site_kind(conn, card.get("building_id")) in COMMERCIAL_KINDS and card.get("marketing_consent") != "yes":
        return "marketing_consent"
    return None


def withdraw_consent(conn: sqlite3.Connection, *, card_id: str, via: str, actor: Actor, marketing: bool = False) -> bool:
    """Set the card's WhatsApp consent (or, with `marketing`, its marketing consent) to `no` - the ONLY direction this function knows.
    One activity row `consent.changed`; the next send reads it (an opt-out takes effect before the next send). On the caller's write
    connection. False when the card is not live or already `no`."""
    if via not in CONSENT_VIA:
        raise ValueError("via")
    from .store import get_card

    card = get_card(conn, card_id)
    col = "marketing_consent" if marketing else "wa_consent"
    if card is None or card[col] == "no":
        return False
    now = now_iso()
    if marketing:
        n = conn.execute("UPDATE tenant_cards SET marketing_consent = 'no', marketing_consent_at = ?, updated_at = ?, revision = revision + 1 "
                         "WHERE id = ? AND removed_at IS NULL AND marketing_consent != 'no'", (now, now, card_id)).rowcount
    else:
        n = conn.execute("UPDATE tenant_cards SET wa_consent = 'no', wa_consent_at = ?, wa_consent_via = ?, updated_at = ?, revision = revision + 1 "
                         "WHERE id = ? AND removed_at IS NULL AND wa_consent != 'no'", (now, via, now, card_id)).rowcount
    if not n:
        return False
    activity.record(conn, action="consent.changed", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"],
                    detail={"from": card[col], "to": "no", "via": via, **({"kind": "marketing"} if marketing else {})})
    return True


def _word(text: Any) -> str:
    if not isinstance(text, str):
        return ""
    t = "".join(ch for ch in unicodedata.normalize("NFKC", text) if unicodedata.category(ch) not in ("Cc", "Cf"))
    return re.sub(r"[\s\.\!\,\-\"'״׳]+", " ", t).strip().casefold()


def is_opt_out_word(text: Any) -> bool:
    """The agreed opt-out answer on WhatsApp: the whole message is one of OPT_OUT_WORDS (Hebrew or English, any case, punctuation and
    spaces around it ignored)."""
    return _word(text) in OPT_OUT_WORDS


def inbound_opt_out(conn: sqlite3.Connection, *, phone_key: str, text: Any) -> list[str]:
    """An inbound WhatsApp message from the number whose keyed hash is `phone_key` (row PRIVACY wires the event). It is not
    authenticated, so it can only WITHDRAW: when the text is the opt-out word, every live card of that number gets `wa_consent = no`
    (via `inbound`); any other text changes nothing. Returns the card ids that changed."""
    if not phone_key or not is_opt_out_word(text):
        return []
    ids = [r[0] for r in conn.execute("SELECT id FROM tenant_cards WHERE phone_key = ? AND removed_at IS NULL ORDER BY created_at, id", (phone_key,))]
    return [cid for cid in ids if withdraw_consent(conn, card_id=cid, via="inbound", actor=SYSTEM)]


# ---------------------------------------------------------------- the preview's estimate (row MSG)

def estimate(conn: sqlite3.Connection, count: int, *, urgent: bool = False, now: dt.datetime | None = None) -> dict[str, Any]:
    """How long `count` WhatsApp messages need to leave, from the share and the ledger at this moment (the preview of a message):
    `{"count", "mapped", "minutes"}` - `minutes` is None when no account resolves or the share is 0 slots. An urgent message counts
    against the number's whole budget instead of the share. The gap, the hour and the day windows are simulated; other uses' future
    traffic is not (an estimate)."""
    now = (now or dt.datetime.now(UTC)).astimezone(UTC)
    count = max(0, min(int(count), ESTIMATE_MAX))
    doc = mr.load_doc(conn)
    key = ma.resolve_key(doc, mr.registry(conn), USE_MESSAGES)
    if key is None:
        return {"count": count, "mapped": False, "minutes": None}
    acc = doc.account(key)
    pacing = acc.pacing if acc is not None else ma.Pacing()
    if urgent:
        cap_h, cap_d, uses = pacing.per_hour, pacing.per_day, None
    else:
        pct = int(sd.read(conn)["values"]["messages.whatsapp_share_pct"])
        cap_h, cap_d, uses = pacing.per_hour * pct // 100, pacing.per_day * pct // 100, (USE_MESSAGES,)
    if count == 0:
        return {"count": 0, "mapped": True, "minutes": 0}
    if cap_h <= 0 or cap_d <= 0:
        return {"count": count, "mapped": True, "minutes": None}
    ledger = ma.SqliteSendLedger(conn)
    hour_span, day_span = dt.timedelta(hours=1), dt.timedelta(days=1)
    day = ledger.times(since=now - day_span, account_key=key, use_keys=uses)
    hour_from = 0
    while hour_from < len(day) and day[hour_from] <= now - hour_span:
        hour_from += 1
    day_from = 0
    gap = dt.timedelta(seconds=pacing.min_gap_s + pacing.jitter_s / 2)
    last = ledger.last_at(key)
    t = max(now, last + gap) if last else now
    for _ in range(count):
        while True:
            while day_from < len(day) and day[day_from] <= t - day_span:
                day_from += 1
            while hour_from < len(day) and day[hour_from] <= t - hour_span:
                hour_from += 1
            nxt = t
            if len(day) - hour_from >= cap_h:
                nxt = max(nxt, day[len(day) - cap_h] + hour_span)
            if len(day) - day_from >= cap_d:
                nxt = max(nxt, day[len(day) - cap_d] + day_span)
            if nxt == t:
                break
            t = nxt
        day.append(t)
        t = t + gap
    return {"count": count, "mapped": True, "minutes": max(0, math.ceil((day[-1] - now).total_seconds() / 60))}


# ---------------------------------------------------------------- the sender thread

@dataclass
class _Job:
    handle: Handle
    kind: str  # code | message
    phone_key: str = field(default="", repr=False)
    code: str = field(default="", repr=False)
    minutes: int = 5
    lang: str | None = None
    card_id: str = ""
    text: str = field(default="", repr=False)
    urgent: bool = False
    publishing: bool = False
    attempt: int = 0
    down_since: float | None = None
    waiting: str | None = None  # why it is waiting now (the reason of an `undelivered` / `expired`)
    sending: bool = False

    @property
    def created(self) -> float:
        return self.handle.queued_at

    @property
    def priority(self) -> int:
        return 0 if self.kind == "code" else (1 if self.urgent else 2)


class _Worker(DelayedWorker):
    """The module's own sender thread (services/delayed_worker.DelayedWorker): HA calls and pacing waits never block a request. A heap
    entry is (due, priority, seq, job); among the jobs that are due the highest priority runs first (a pairing code before a
    message), and a message never takes a slot while a code is waiting."""

    def __init__(self, db: Any) -> None:
        super().__init__(db, name="tenants-whatsapp", queue_max=QUEUE_MAX, log=log, what="tenants whatsapp")
        self.gate = ma.PacingGate(mr.DbSendLedger(db))
        self._start()

    def submit(self, job: _Job) -> bool:
        try:
            self.q.put_nowait(lambda w: w.schedule(0.0, job, new=True))
            return True
        except queue.Full:
            return False

    def schedule(self, delay: float, job: _Job, *, new: bool = False) -> None:
        with self.lock:
            full = new and len(self.heap) >= HEAP_MAX
            if not full:
                heapq.heappush(self.heap, (time.monotonic() + max(0.0, delay), job.priority, next(self.seq), job))
        if full:
            _finish(self.db, job, NOT_SENT, "queue_full")
            return
        self._wake()

    def code_due(self) -> float | None:
        """When the first waiting pairing code is due (monotonic), or None."""
        with self.lock:
            dues = [e[0] for e in self.heap if e[-1].kind == "code"]
        return min(dues) if dues else None

    def _run_due(self) -> None:
        while True:
            with self.lock:
                now = time.monotonic()
                ready = [i for i, e in enumerate(self.heap) if e[0] <= now]
                if not ready:
                    return
                i = min(ready, key=lambda k: (self.heap[k][1], self.heap[k][0], self.heap[k][2]))
                entry = self.heap.pop(i)
                heapq.heapify(self.heap)
                self.inflight += 1  # before the job runs: drain() never sees an empty heap with a job on its way
            job = entry[-1]
            try:
                error = self._try_job(job)
                if error is not None:  # outside the except block: a later traceback never chains the provider's error
                    self._job_failed(job, error)
            finally:
                with self.lock:
                    self.inflight -= 1

    def _run_job(self, job: _Job) -> None:
        (_run_code if job.kind == "code" else _run_message)(self, job)

    def _try_job(self, job: _Job) -> str | None:
        """Runs one job; on an error returns only its type name. A provider's message may carry the number, the code or the request,
        so neither the message nor the traceback is kept or logged."""
        try:
            self._run_job(job)
        except Exception as exc:  # noqa: BLE001
            return type(exc).__name__
        return None

    def _job_failed(self, job: _Job, error: str = "Exception") -> None:
        log.error("tenants whatsapp job failed use=%s ref=%s error=%s", job.handle.use, job.handle.ref or "-", error)
        _finish(self.db, job, UNKNOWN if job.sending else NOT_SENT, "unknown_outcome" if job.sending else "interrupted")


_WORKER: _Worker | None = None
_WLOCK = threading.Lock()


def worker_for(db: Any) -> _Worker:
    """The sender thread of this database (one per process; a new database replaces it - its queued jobs end `interrupted`)."""
    global _WORKER
    with _WLOCK:
        w = _WORKER
        if w is not None and w.db is db and w.thread.is_alive() and not w.stop_evt.is_set():
            return w
        _WORKER = _Worker(db)
        new = _WORKER
    if w is not None:
        _stop(w)
    return new


def _stop(w: _Worker) -> None:
    w.stop()
    with w.lock:
        jobs = [e[-1] for e in w.heap]
        w.heap.clear()
    for job in jobs:
        complete(job.handle, NOT_SENT, "stopped")


def _submit(db: Any, job: _Job) -> Handle:
    """Hand a job to the sender thread: no database work, no wait (the uniform answer). A full queue ends the request at once."""
    handle = job.handle
    _LIVE[handle.id] = handle
    if not worker_for(db).submit(job):
        complete(handle, NOT_SENT, "queue_full")
    return handle


def _now() -> dt.datetime:
    return dt.datetime.now(UTC)


def _why(decision_reason: str | None) -> str:
    """A pacing decision's reason -> the outcome vocabulary."""
    if decision_reason == "allowance":
        return "allowance"
    if decision_reason in ("recipient_cap", "code_recipient"):
        return "recipient_cap"
    if decision_reason in ("share_hour", "share_day"):
        return "share"
    return "rate_limited"


def _code_target(conn: sqlite3.Connection, phone_key: str) -> tuple[str, str] | None:
    """(digits, language) of a live card with this number on a live unit, floor and building - or None (an unknown number)."""
    if not phone_key:
        return None
    r = conn.execute("SELECT c.phone, c.lang FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                     "JOIN buildings b ON b.id = f.building_id WHERE c.phone_key = ? AND c.removed_at IS NULL AND c.purged_at IS NULL "
                     "AND c.phone != '' AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL ORDER BY c.created_at, c.id LIMIT 1",
                     (phone_key,)).fetchone()
    return (r[0], r[1] if r[1] in LANGS else "he") if r else None


def _pacer_admit(db: Any, account_key: str, pacing: ma.Pacing, klass: str, now: dt.datetime) -> dt.datetime | None:
    """The shared budget's priority classes, per-minute and burst caps and backoff (services/wa_pacing.WaPacer.admit, a read): None =
    may start, else when to look again. A pacer that cannot be read does not block (the ledger gate still holds the number's caps)."""
    try:
        with db.connection(mode="read", label="tenants.wa.pacer") as conn:
            d = mr.pacer_on(conn).admit(account_key=account_key, pacing=pacing, klass=klass, now=now)
    except Exception:  # noqa: BLE001
        log.warning("tenants whatsapp pacer unreadable; the ledger gate still applies")
        return None
    return None if d.allowed else d.not_before


def _pacer_learn(db: Any, account_key: str, recipient_key: str, klass: str, result: Any) -> dt.datetime | None:
    """Tell the shared budget what the platform answered (a slow-down starts the account or pair backoff for every sender)."""
    try:
        with db.connection(label="tenants.wa.pacer") as conn:
            return mr.pacer_on(conn).on_result(account_key=account_key, recipient_key=recipient_key, klass=klass, outcome=result.outcome,
                                               outcome_code=result.outcome_code, now=_now())
    except Exception:  # noqa: BLE001
        log.warning("tenants whatsapp pacer update failed")
        return None


def _send(worker: _Worker, svc: Any, account: Any, digits: str, text: str, job: _Job, held: Any, klass: str, rkey: str) -> Any:
    """One send through the tickets module's adapter (only `whatsapp.send_message`, `account` always sent, the outcome classification),
    WITHOUT the installation's allow-list (`recipient_policy=False`: the basis is the card). Releases the reserved ledger row when the
    message provably did not leave."""
    from ..notify_whatsapp import transport
    from ..tickets.channel import OutboundMessage, Recipient
    from ..tickets.channel_whatsapp import WhatsAppChannel

    msg = OutboundMessage(outbox_id=f"tw-{job.handle.id}", channel="whatsapp", purpose=f"tenants_{job.kind}", recipient=Recipient(None, phone=digits),
                          text=text, account=account)
    job.sending = True
    result = WhatsAppChannel(transport(), svc, recipient_policy=False).send(msg)
    job.sending = False
    svc.note_result(account.key, result)
    if not result.may_have_left:
        try:
            worker.gate.release(held)  # CU4-16: provably not sent - the reserved slot no longer counts
        except Exception:  # noqa: BLE001
            log.warning("tenants whatsapp ledger release failed")
    _pacer_learn(worker.db, account.key, rkey, klass, result)
    return result


def _code_wait(worker: _Worker, job: _Job, until_m: float, why: str) -> None:
    """A code waits only inside its deadline: when it could not leave before it, it ends `undelivered` now (never late)."""
    job.waiting = why
    if until_m >= job.created + CODE_DEADLINE_S:
        _finish(worker.db, job, UNDELIVERED, why)
    else:
        worker.schedule(until_m - time.monotonic(), job)


def _mono(at: dt.datetime) -> float:
    return time.monotonic() + max(0.0, (at - _now()).total_seconds())


def _run_code(worker: _Worker, job: _Job) -> None:
    db = worker.db
    if job.handle.cancelled:
        _finish(db, job, CANCELLED, "withdrawn")
        return
    if time.monotonic() - job.created >= CODE_DEADLINE_S:
        _finish(db, job, UNDELIVERED, job.waiting or "deadline")
        return
    with db.connection(mode="read", label="tenants.wa.code") as conn:
        if not _module_on(conn):
            _finish(db, job, NOT_SENT, "module_off")
            return
        target = _code_target(conn, job.phone_key)
        allowance = int(sd.read(conn)["values"]["pairing.code_allowance_hour"])
    if target is None:
        _finish(db, job, NOT_SENT, "no_card")
        return
    digits, card_lang = target
    svc = mr.accounts_service(db)
    account = svc.resolve(USE_CODES)
    if account is None or not account.value:
        _finish(db, job, NOT_SENT, "channel_unavailable")
        return
    if not svc.status(account.key).sendable:
        _code_wait(worker, job, time.monotonic() + CODE_RETRY_S, "channel_down")
        return
    pacing = svc.pacing(account.key)
    from ..wa_pacing import CLASS_CODE

    now = _now()
    wait = _pacer_admit(db, account.key, pacing, CLASS_CODE, now)
    if wait is not None:
        _code_wait(worker, job, _mono(wait), "rate_limited")
        return
    limits = [ma.UseLimit((USE_CODES,), dt.timedelta(hours=1), allowance, "allowance", account=False)]
    limits += [ma.UseLimit((USE_CODES,), span, cap, "recipient_cap", account=False, recipient=True) for span, cap in CODE_RECIPIENT_CAPS]
    decision, held = worker.gate.reserve(account_key=account.key, pacing=pacing, use_key=USE_CODES, recipient_key=job.phone_key, kind="code",
                                         now=now, limits=limits)
    if not decision.allowed:
        if _why(decision.reason) == "recipient_cap":  # the number asked too often: this code is not held back for later
            _finish(db, job, UNDELIVERED, "recipient_cap", account.key)
        else:
            _code_wait(worker, job, _mono(decision.not_before), _why(decision.reason))
        return
    if job.handle.cancelled or time.monotonic() - job.created >= CODE_DEADLINE_S:  # the last look: a late code never leaves
        worker.gate.release(held)
        _finish(db, job, CANCELLED if job.handle.cancelled else UNDELIVERED, "withdrawn" if job.handle.cancelled else "deadline")
        return
    result = _send(worker, svc, account, digits, code_text(job.code, job.minutes, job.lang or card_lang), job, held, CLASS_CODE, job.phone_key)
    job.attempt += 1
    if result.outcome == "sent":
        _finish(db, job, SENT, None, account.key)
    elif result.outcome == "refused":
        _finish(db, job, REFUSED, "provider_refused", account.key)
    elif result.outcome == "unknown":  # it may have left: never retried
        _finish(db, job, UNKNOWN, "unknown_outcome", account.key)
    else:  # provably not sent: once more inside the deadline
        _code_wait(worker, job, time.monotonic() + CODE_RETRY_S, result.outcome_code or "rate_limited")


def _message_wait(worker: _Worker, job: _Job, until_m: float, why: str, *, final: str = NOT_SENT) -> None:
    job.waiting = why
    if until_m - job.created > MESSAGE_MAX_HOLD_S:
        _finish(worker.db, job, final, "expired" if why == "share" else why)
    else:
        worker.schedule(until_m - time.monotonic(), job)


def _run_message(worker: _Worker, job: _Job) -> None:
    db = worker.db
    if job.handle.cancelled:
        _finish(db, job, CANCELLED, "withdrawn")
        return
    if time.monotonic() - job.created > MESSAGE_MAX_HOLD_S:
        _finish(db, job, NOT_SENT, "expired")
        return
    from .store import get_card

    with db.connection(mode="read", label="tenants.wa.message") as conn:
        if not _module_on(conn):
            _finish(db, job, NOT_SENT, "module_off")
            return
        card = get_card(conn, job.card_id)
        why = may_receive(conn, card, publishing=job.publishing)
        if why is not None:
            _finish(db, job, NOT_SENT, why)
            return
        assert card is not None
        pct = int(sd.read(conn)["values"]["messages.whatsapp_share_pct"])
        opt_out = job.publishing and site_kind(conn, card["building_id"]) in COMMERCIAL_KINDS
    svc = mr.accounts_service(db)
    account = svc.resolve(USE_MESSAGES)
    if account is None or not account.value:
        _finish(db, job, NOT_SENT, "channel_unavailable")
        return
    now_m = time.monotonic()
    pacing = svc.pacing(account.key)
    if not svc.status(account.key).sendable:
        job.down_since = job.down_since or now_m
        if now_m - job.down_since >= pacing.hold_when_down_min * 60:
            _finish(db, job, NOT_SENT, "channel_down", account.key)
        else:
            job.waiting = "channel_down"
            worker.schedule(DOWN_RECHECK_S, job)
        return
    job.down_since = None
    code_due = worker.code_due()
    if code_due is not None:  # a pairing code is waiting: it goes first (CR section 9)
        worker.schedule(max(code_due - now_m, 0.0) + YIELD_S, job)
        return
    from ..wa_pacing import CLASS_REMINDER, CLASS_TICKET

    klass = CLASS_TICKET if job.urgent else CLASS_REMINDER
    now = _now()
    wait = _pacer_admit(db, account.key, pacing, klass, now)
    if wait is not None:
        _message_wait(worker, job, _mono(wait), "rate_limited")
        return
    limits = () if job.urgent else ma.share_limits((USE_MESSAGES,), pacing, pct)  # urgent: outside the share, never the number's ceiling
    rkey = card["phone_key"]
    decision, held = worker.gate.reserve(account_key=account.key, pacing=pacing, use_key=USE_MESSAGES, recipient_key=rkey, kind="message",
                                         now=now, limits=limits)
    if not decision.allowed:
        _message_wait(worker, job, _mono(decision.not_before), _why(decision.reason))
        return
    if job.handle.cancelled:
        worker.gate.release(held)
        _finish(db, job, CANCELLED, "withdrawn")
        return
    text = job.text
    if opt_out:
        text = f"{text}\n\n{OPT_OUT_LINE[card['lang'] if card['lang'] in OPT_OUT_LINE else 'he']}"
    result = _send(worker, svc, account, card["phone"], text, job, held, klass, rkey)
    if result.outcome == "sent":
        _finish(db, job, SENT, None, account.key)
    elif result.outcome == "refused":
        _finish(db, job, REFUSED, "provider_refused", account.key)
    elif result.outcome == "unknown":  # it may have left: never retried, never re-routed
        _finish(db, job, UNKNOWN, "unknown_outcome", account.key)
    elif job.attempt < len(RETRY_DELAYS_S):
        delay = RETRY_DELAYS_S[job.attempt]
        job.attempt += 1
        job.waiting = result.outcome_code or "rate_limited"
        worker.schedule(delay, job)
    else:
        _finish(db, job, NOT_SENT, result.outcome_code or "rate_limited", account.key)


def _finish(db: Any, job: _Job, state: str, reason: str | None, account_key: str | None = None) -> None:
    """The final outcome: one content-free audit row `tenants.whatsapp.send` (and, for a message, the card's activity row
    `message.whatsapp`), then the handle and its callback. Never a number, a code or a text."""
    h = job.handle
    try:
        with db.connection(label="tenants.wa.outcome") as conn:
            from ...audit import audit

            audit(conn, actor=None, action="tenants.whatsapp.send", decision="allowed" if state == SENT else "failed",
                  resource_type="tenant_card" if job.kind == "message" else "tenant_pairing", resource_id=(job.card_id if job.kind == "message" else h.ref) or h.id,
                  reason=reason, details={"use": h.use, "state": state, "reason": reason, "account": account_key, "ref": h.ref, "handle": h.id,
                                          "attempt": job.attempt, "urgent": job.urgent})
            if job.kind == "message":
                from .store import get_card

                card = get_card(conn, job.card_id)
                if card is not None:
                    detail: dict[str, Any] = {"use": h.use, "state": state, "reason": reason, "urgent": job.urgent}
                    try:
                        activity.content_free({"ref": h.ref})
                        detail["ref"] = h.ref
                    except ValueError:
                        pass
                    activity.record(conn, action="message.whatsapp", actor=SYSTEM, card_id=card["id"], unit_id=card["unit_id"],
                                    building_id=card["building_id"], detail=detail)
    except Exception:  # noqa: BLE001 - the outcome still reaches the caller
        log.warning("tenants whatsapp outcome rows failed use=%s", h.use)
    complete(h, state, reason, account_key)


def _reset() -> None:
    global SENDER, _WORKER
    SENDER = None
    with _WLOCK:
        w, _WORKER = _WORKER, None
    if w is not None:
        _stop(w)
    _LIVE.clear()


register_reset(__name__, ("SENDER", "_LIVE", "_WORKER"), _reset)
