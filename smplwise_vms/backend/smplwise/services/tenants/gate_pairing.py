"""TENANTS-GATE-2690: pairing a phone by its number and a one-time WhatsApp code (docs/security/TENANTS_RESIDENT_GATE.md sections 5,
6; T1-T5, T14).

`start` - one write transaction with the SAME statements for a number on a card and for any other number: the number's keyed hash,
its live cards in the link's building, its attempts (caps and pause), its live join code, one new attempt row. A real attempt (a live
card, under the caps, not paused) holds a keyed hash of a fresh code; any other attempt is a decoy with a random hash no code matches -
except that a held number with the administrator's live join code gets an attempt only that code completes (TENANTS-GATE-PAIR-RESUME-2730,
gate_join_codes.passes; nothing is sent for it). The answer is always
`{attempt, expires_in, resend_in}` (200). The code leaves AFTER the answer, from the dispatcher (`DISPATCH`), through the WhatsApp
interface of row WA (`wa.send_code`) - a decoy is queued too and sends nothing. The outcome marks the attempt sent or undelivered and writes
`pair.started` on the number's cards (a decoy writes nothing - there is no card). After every start and every dead attempt the dispatcher
also asks whether it put the number's new pairings on hold, and then writes `pair.held` on the number's live cards
(TENANTS-GATE-PAIR-HOLD-ALERT-2750, gate_devices.record_hold) - a decoy of a number on a card too, since it counts in the caps. That
work is one write connection with the same statements for every number (review F1).

`verify` - one write transaction: the attempt by the hash of its value; ended / expired / unknown -> `attempt_ended`; a wrong code ->
the try is counted in the same transaction and the fifth ends the attempt (`pair.failed`, audited; a third dead attempt within a day
pauses the number - `pair.failed` with reason `paused`); a decoy and a code that never left behave exactly as a wrong code. Only after
the right code: the live cards again, the browser switch (an app key no Key Attestation vouches for counts as a browser -
`key_attested`), the device limit Y (release the one seen longest ago, or refuse), the approval mode, the new device and its first
credential, "number confirmed" on the cards, `pair.completed` (audited).

Approval mode (security review 2026-12-15, H1): a newcomer waits when the number had an active phone as the transaction began - decided
before any release - and a pairing releases nothing: not an active phone, and not a phone that still waits (delta review N5), so the
management sees every waiting phone; past `gate_devices.waiting_cap` waiting phones (the limit, at least 3) a new pairing is refused
(`device_limit`). The limit over the active phones applies when the management approves (gate_devices.approve).

The try that ends an attempt does the same reads for a decoy as for a real attempt; its `pair.failed` rows are written after the answer
by the dispatcher (`Ended`), so the database work of the answer does not tell a number on a card from any other (security review L2)."""
from __future__ import annotations

import base64
import logging
import re
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Callable

from ...db import new_id
from ...test_reset import register_reset
from . import activity, gate_crypto, gate_devices, gate_join_codes, store
from . import settings_doc as sd
from .gate_devices import iso

log = logging.getLogger("smplwise.tenants.gate")
WRONG_MAX = 5
DELIVERY_DEADLINE_S = 120.0
RESEND_IN_S = 60
LABEL_PLATFORMS: tuple[str, ...] = ("Android", "iPhone", "iPad", "Windows", "Mac", "Linux", "ChromeOS")
LABEL_BROWSERS: tuple[str, ...] = ("Chrome", "Firefox", "Safari", "Edge", "Samsung Internet", "Opera", "app")
LABEL_OTHER = "other"
_LABEL_SPLIT = re.compile(r"\s*[\u00b7|/-]\s*")


class Refusal(Exception):
    """An answer of the pairing flow: status, code, extra fields."""

    def __init__(self, status: int, code: str, **extra: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.extra = status, code, extra


# ---------------------------------------------------------------- the dispatcher (the code leaves after the answer)

@dataclass
class Job:
    attempt_id: str
    db: Any
    phone_key: str
    code: str = field(repr=False)
    minutes: int
    real: bool
    clock: Callable[[], float]
    queued: float = field(default_factory=time.monotonic)


@dataclass
class Ended:
    """An attempt ended by its fifth wrong try: its `pair.failed` rows (and the pause) are written after the answer; queued for a
    decoy too, where it writes nothing."""

    attempt_id: str
    db: Any
    clock: Callable[[], float]


class Dispatcher:
    """A queue and one worker thread that hands real codes to `wa.send_code`. `drain()` runs what is queued on the caller's thread
    (tests); `reset()` (tests) empties the queue and stops starting a thread."""

    def __init__(self) -> None:
        self._q: deque[Job | Ended] = deque()
        self._cv = threading.Condition()
        self._thread: threading.Thread | None = None
        self.autostart = True

    def submit(self, job: Job | Ended) -> None:
        with self._cv:
            self._q.append(job)
            self._cv.notify()
            if self.autostart and (self._thread is None or not self._thread.is_alive()):
                self._thread = threading.Thread(target=self._run, name="tenants-gate-codes", daemon=True)
                self._thread.start()

    def _run(self) -> None:
        while True:
            with self._cv:
                while not self._q:
                    if not self._cv.wait(timeout=60.0) and not self._q:
                        self._thread = None
                        return
                job = self._q.popleft()
            self._do(job)

    def drain(self) -> int:
        n = 0
        while True:
            with self._cv:
                if not self._q:
                    return n
                job = self._q.popleft()
            self._do(job)
            n += 1

    def reset(self) -> None:
        with self._cv:
            self._q.clear()
            self.autostart = False

    def _do(self, job: Job | Ended) -> None:
        if isinstance(job, Ended):
            _record_dead(job)
            _record_hold(job.db, job.attempt_id, "dead")
            return
        if job.real:
            self._send(job)
        # TENANTS-GATE-PAIR-HOLD-ALERT-2750: whether this start put the number on hold - a decoy's too (a decoy start of a number that
        # is on a card in another building, or inside a cap, counts in the caps); a decoy sends nothing and writes only `pair.held`
        _record_hold(job.db, job.attempt_id, "start")

    def _send(self, job: Job) -> None:
        try:
            if time.monotonic() - job.queued > DELIVERY_DEADLINE_S:
                _outcome(job, "undelivered", "deadline")
                return
            from . import wa

            wa.send_code(job.db, phone_key=job.phone_key, code=job.code, minutes=job.minutes, lang=None, ref=job.attempt_id,
                         on_outcome=lambda out: _outcome(job, out.state, out.reason))
        except Exception:  # noqa: BLE001 - a failed hand-over is an undelivered code; nothing about the number or the code is logged
            log.warning("tenants gate: a pairing code could not be handed over")
            _outcome(job, "undelivered", "interrupted")
        finally:
            job.code = ""


DISPATCH = Dispatcher()


def _outcome(job: Job, state: str, reason: str | None) -> None:
    """The WhatsApp outcome of a real code: `sent` (or `unknown` - it may have left) keeps the attempt open; anything else ends it
    `undelivered`. Writes `pair.started` on the number's cards in the link's building."""
    try:
        now = job.clock()
        with job.db.connection(label="tenants.gate.pair.outcome") as conn:
            row = conn.execute("SELECT building_id, phone_key, state FROM tenant_pair_attempts WHERE id = ?", (job.attempt_id,)).fetchone()
            if row is None:
                return
            if state == "sent":
                conn.execute("UPDATE tenant_pair_attempts SET sent_at = ? WHERE id = ? AND sent_at IS NULL", (iso(now), job.attempt_id))
            elif state != "unknown":
                conn.execute("UPDATE tenant_pair_attempts SET state = 'undelivered', ended_at = ? WHERE id = ? AND state = 'open'",
                             (iso(now), job.attempt_id))
            detail = {"outcome": state, **({"why": reason} if reason else {}), "attempt": job.attempt_id}
            for card in gate_devices.cards_of_number(conn, row["phone_key"], row["building_id"]):
                activity.record(conn, action="pair.started", actor=activity.Actor("system", "pairing"), card_id=card["id"],
                                unit_id=card["unit_id"], building_id=card["building_id"], detail=detail)
    except Exception:  # noqa: BLE001 - the outcome is best effort; the attempt still expires by itself
        log.warning("tenants gate: a pairing outcome was not recorded")


def _record_dead(job: Ended) -> None:
    """`pair.failed` (dead, and paused when this was the third dead attempt in a day) on the number's cards in the link's building."""
    try:
        with job.db.connection(label="tenants.gate.pair.failed") as conn:
            row = conn.execute("SELECT id, building_id, phone_key, card_found, ended_at FROM tenant_pair_attempts WHERE id = ?",
                               (job.attempt_id,)).fetchone()
            if row is None or not row["card_found"]:
                return
            now = gate_devices.parse_iso(row["ended_at"]) or job.clock()
            cards = gate_devices.cards_of_number(conn, row["phone_key"], row["building_id"])
            system = activity.Actor("system", "pairing")
            for card in cards:
                activity.record(conn, action="pair.failed", actor=system, card_id=card["id"], unit_id=card["unit_id"],
                                building_id=card["building_id"], detail={"reason": "dead", "attempt": row["id"]})
            paused = gate_devices.number_state(conn, row["phone_key"], now)["paused_until"]
            if paused:
                for card in cards:
                    activity.record(conn, action="pair.failed", actor=system, card_id=card["id"], unit_id=card["unit_id"],
                                    building_id=card["building_id"], detail={"reason": "paused", "until": paused})
    except Exception:  # noqa: BLE001 - best effort, like the send outcome; nothing about the number is logged
        log.warning("tenants gate: a failed pairing was not recorded")


def _record_hold(db: Any, attempt_id: str, event: str) -> None:
    """TENANTS-GATE-PAIR-HOLD-ALERT-2750: after the answer, when the start or the death of the attempt put the number's new pairings on
    hold, `pair.held` on the number's live cards (gate_devices.record_hold). The same write connection and the same statements for every
    number, like `_record_dead` (review F1): a number on a card in any building and a number on no card cost the same after the answer,
    so one building's link tells nothing about the numbers of another; only an entry into the hold of a number on a card writes."""
    try:
        with db.connection(label="tenants.gate.pair.hold") as conn:
            gate_devices.record_hold(conn, attempt_id, event)
    except Exception:  # noqa: BLE001 - best effort, like the send outcome; nothing about the number is logged
        log.warning("tenants gate: a pairing hold was not recorded")


# ---------------------------------------------------------------- start

def start(db: Any, key: bytes, building: dict[str, Any], digits: str, client_kind: str, clock: Callable[[], float]) -> dict[str, Any]:
    """The uniform answer {attempt, expires_in, resend_in}. `digits`: the normalised number (checked before the database)."""
    now = clock()
    value = gate_crypto.new_attempt_value()
    attempt_id = new_id()
    code = gate_crypto.new_code()
    with db.connection(label="tenants.gate.pair.start") as conn:
        phone_key = store.phone_key(conn, digits)
        cards = gate_devices.cards_of_number(conn, phone_key, building["id"])
        state = gate_devices.number_state(conn, phone_key, now)
        # TENANTS-GATE-PAIR-RESUME-2730: the administrator's live join code lets the number's next attempt through its hold - read for
        # every number, a decoy's too (T1)
        since = gate_join_codes.passes(conn, key, phone_key, now, WRONG_MAX)
        minutes = int(sd.effective(conn, "pairing.code_minutes", building["id"]))
        held = state["capped"] or state["paused_until"] is not None
        real = bool(cards) and not held
        # through the hold: no WhatsApp code (a decoy hash, nothing is sent) - only the join code completes this attempt
        by_join = bool(cards) and held and since is not None
        code_hash = gate_crypto.code_hash(key, attempt_id, code) if real else gate_crypto.decoy_code_hash()
        # one attempt through the hold at a time: it ends the number's older attempts through the hold since the code. Every value is
        # bound as text and the statement runs for every start, so the statements the database sees are the same on every path (T1)
        conn.execute("UPDATE tenant_pair_attempts SET state = 'expired', ended_at = ? WHERE phone_key = ? AND card_found = ? "
                     "AND state IN ('open', 'undelivered') AND created_at >= ? AND ? = '1'",
                     (iso(now), phone_key, str(gate_join_codes.THROUGH), since or "", "1" if by_join else "0"))
        # card_found (0 a decoy, 1 real, 2 through the hold) is bound as text so the statement the database sees is the same on every path (T1)
        found = "1" if real else (str(gate_join_codes.THROUGH) if by_join else "0")
        conn.execute("INSERT INTO tenant_pair_attempts(id, attempt_hash, building_id, phone_key, card_found, code_hash, client_kind, key_id, "
                     "created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                     (attempt_id, gate_crypto.sha(value), building["id"], phone_key, found, code_hash, client_kind,
                      gate_crypto.key_id(key), iso(now), iso(now + minutes * 60)))
    DISPATCH.submit(Job(attempt_id, db, phone_key, code if real else "", minutes, real, clock))
    return {"attempt": value, "expires_in": minutes * 60, "resend_in": RESEND_IN_S}


# ---------------------------------------------------------------- verify

@dataclass(frozen=True)
class DeviceSpec:
    kind: str  # android | browser
    label: str
    public_key: str | None  # base64url SPKI (android)
    app_version: str


def key_attested(spec: DeviceSpec) -> bool:
    """Whether a hardware-backed Android Key Attestation vouches for the app's key. THE HOOK OF ROW ANDROID: it verifies the
    attestation chain sent with the pairing (Google's attestation roots, the challenge bound to this attempt, a hardware security
    level, the app's package name and signing certificate) and replaces this function. Until then no key is attested, and an
    `android` pairing gets the browser's rules - refused while browser pairing is off, the browser lifetimes, shown as a browser
    (gate_devices.rules_kind; security review M1)."""
    return False


def device_label(text: Any) -> str:
    """The device label from the closed list of the design (section 5.2): "<platform> \u00b7 <browser>" or "<platform>", matched
    without regard to case or separator (\u00b7 | / -); anything else - free text, digits, an unknown name - is "other" (security
    review L3). The page and the app send one of these."""
    if not isinstance(text, str) or len(text) > 60:
        return LABEL_OTHER
    parts = [p for p in _LABEL_SPLIT.split(text.strip()) if p]
    platforms = {p.lower(): p for p in LABEL_PLATFORMS}
    browsers = {b.lower(): b for b in LABEL_BROWSERS}
    if len(parts) == 1 and parts[0].lower() in platforms:
        return platforms[parts[0].lower()]
    if len(parts) == 2 and parts[0].lower() in platforms and parts[1].lower() in browsers:
        return f"{platforms[parts[0].lower()]} \u00b7 {browsers[parts[1].lower()]}"
    return LABEL_OTHER


def parse_public_key(text: Any) -> str | None:
    """A P-256 public key in SubjectPublicKeyInfo DER, base64url - the form the residents' app sends. None when it is not one."""
    raw = gate_crypto.unb64(text) if isinstance(text, str) and len(text) <= 400 else None
    if raw is None:
        return None
    try:
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.serialization import load_der_public_key

        pub = load_der_public_key(raw)
    except Exception:  # noqa: BLE001 - any parse failure is "not a key"
        return None
    if not isinstance(pub, ec.EllipticCurvePublicKey) or pub.curve.name != "secp256r1":
        return None
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _fail(conn: Any, row: dict[str, Any], now: float) -> tuple[Refusal, bool]:
    """A wrong try: (the refusal, whether it ended the attempt). The try that ends it does the same reads for every attempt - a decoy
    too - and leaves the rows to the dispatcher (L2)."""
    tries = int(row["tries"]) + 1
    left = max(0, WRONG_MAX - tries)
    ended = tries >= WRONG_MAX
    if ended:
        conn.execute("UPDATE tenant_pair_attempts SET tries = ?, state = 'dead', ended_at = ? WHERE id = ?", (tries, iso(now), row["id"]))
        gate_devices.cards_of_number(conn, row["phone_key"], row["building_id"])
        gate_devices.number_state(conn, row["phone_key"], now)
    else:
        conn.execute("UPDATE tenant_pair_attempts SET tries = ? WHERE id = ?", (tries, row["id"]))
    return Refusal(422, "code_invalid", attempts_left=left), ended


def verify(db: Any, key: bytes, attempt_value: str, code: str, spec: DeviceSpec, browser_on: bool,
           clock: Callable[[], float]) -> dict[str, Any]:
    """The new device: {"device_id", "state", "kind", "credential"} - the caller puts a browser's credential in a cookie, never in
    the body. Raises Refusal."""
    now = clock()
    out: dict[str, Any] = {}
    refusal: Refusal | None = None
    ended = False
    with db.connection(label="tenants.gate.pair.verify") as conn:
        row = conn.execute("SELECT * FROM tenant_pair_attempts WHERE attempt_hash = ?", (gate_crypto.sha(attempt_value),)).fetchone()
        row = dict(row) if row else None
        if row is None or row["state"] not in ("open", "undelivered"):
            raise Refusal(409, "attempt_ended")
        if now > (gate_devices.parse_iso(row["expires_at"]) or 0) or row["key_id"] != gate_crypto.key_id(key):
            conn.execute("UPDATE tenant_pair_attempts SET state = 'expired', ended_at = ? WHERE id = ?", (iso(now), row["id"]))
            refusal = Refusal(409, "attempt_ended")
        else:
            matches = gate_crypto.equal(gate_crypto.code_hash(key, row["id"], code), row["code_hash"])
            # TENANTS-ANSWERS-A-2690 Q58: the administrator's one-time join code of the number - read for every try, a decoy's too (T1);
            # it also opens an attempt whose WhatsApp code never left (`undelivered`: the number refused WhatsApp)
            join = gate_join_codes.match(conn, key, row["phone_key"], code, now)
            if join is not None and row["card_found"]:
                refusal = _complete(conn, key, row, spec, browser_on, now, out, join=join)
            elif not matches or row["state"] != "open" or not row["card_found"]:
                refusal, ended = _fail(conn, row, now)
            else:
                refusal = _complete(conn, key, row, spec, browser_on, now, out)
    if ended:
        DISPATCH.submit(Ended(row["id"], db, clock))
    if refusal is not None:
        raise refusal
    return out


def _complete(conn: Any, key: bytes, row: dict[str, Any], spec: DeviceSpec, browser_on: bool, now: float,
              out: dict[str, Any], join: str | None = None) -> Refusal | None:
    states = ("open", "undelivered") if join else ("open", "open")  # a join code (Q58) also opens an attempt whose code never left
    used = conn.execute("UPDATE tenant_pair_attempts SET state = 'used', ended_at = ? WHERE id = ? AND state IN (?, ?)",
                        (iso(now), row["id"], *states))
    if used.rowcount != 1:
        return Refusal(409, "attempt_ended")
    phone_key = row["phone_key"]
    cards = gate_devices.cards_of_number(conn, phone_key)
    if not cards:
        return Refusal(409, "attempt_ended")
    resident = activity.Actor("system", "pairing")
    attested = spec.kind == "android" and bool(key_attested(spec))
    rules = "android" if attested else "browser"  # an app key without an attestation lives by the browser's rules (M1)
    if rules == "browser" and not browser_on:
        for card in cards:
            activity.record(conn, action="pair.completed", actor=resident, card_id=card["id"], unit_id=card["unit_id"],
                            building_id=card["building_id"], detail={"result": "browser_off", "kind": rules})
        return Refusal(403, "browser_off")
    doc = sd.read(conn)
    limit, at_limit = gate_devices.device_limit(conn, cards, doc)
    live = [dict(r) for r in conn.execute("SELECT * FROM tenant_devices WHERE phone_key = ? AND state IN ('active', 'pending_approval') "
                                          "ORDER BY last_seen_at, paired_at, id", (phone_key,)).fetchall()]
    # approval mode holds the newcomer when the number had an active phone as this transaction began - decided before any release (H1)
    hold = bool(sd.effective(conn, "pairing.approval", None, doc=doc)) and any(d["state"] == "active" for d in live)
    waiting = [d for d in live if d["state"] == "pending_approval"]
    # approval mode: a pairing releases nothing - not an approved phone (H1) and not a phone that waits (delta review N5: someone who
    # got one code cannot push out the resident's own waiting phone); the management sees every waiting phone and the limit over
    # the active phones applies when it approves (gate_devices.approve). Past the waiting bound a new pairing is refused, and
    # `refuse` mode refuses at the limit as before.
    if len(live) >= limit and at_limit == "refuse":
        full = True
    else:
        cap = gate_devices.waiting_cap(limit, int(sd.effective(conn, "pairing.pending_max", None, doc=doc)))  # Q56: a setting
        full = hold and cap is not None and len(waiting) >= cap
    if full:
        for card in cards:
            activity.record(conn, action="pair.completed", actor=resident, card_id=card["id"], unit_id=card["unit_id"],
                            building_id=card["building_id"], detail={"result": "device_limit", "kind": rules, "limit": limit})
        return Refusal(409, "device_limit", limit=limit)
    # GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-CODE-EDGES): the administrator's join code is spent only by the pairing that makes the
    # device - a refusal after the match (browser pairing off, the device limit) keeps it for the resident's next attempt; nothing has
    # been written yet but the attempt itself, so a code used in the meantime still ends this one cleanly
    if join is not None and not gate_join_codes.use(conn, join, now):
        return Refusal(409, "attempt_ended")
    if not hold and len(live) >= limit:
        for old in live[: len(live) - limit + 1]:
            gate_devices.end(conn, old["id"], reason="limit", actor=activity.Actor("system", "device_limit"), cards=cards)
    state = "pending_approval" if hold else "active"
    device_id = gate_devices.new_device_id()
    stamp = iso(now)
    conn.execute("INSERT INTO tenant_devices(id, phone_key, kind, label, public_key, attested, state, key_id, paired_at, known_at, "
                 "last_seen_at, app_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (device_id, phone_key, spec.kind, spec.label, spec.public_key, 1 if attested else 0, state, gate_crypto.key_id(key),
                  stamp, stamp, gate_devices.hour_iso(now), spec.app_version))
    credential = gate_crypto.make_credential(key, device_id, 1)
    conn.execute("INSERT INTO tenant_device_tokens(device_id, generation, current_hash, previous_hash, rotated_at, grace_until) "
                 "VALUES (?, 1, ?, NULL, ?, NULL)", (device_id, gate_crypto.sha(credential), stamp))
    conn.execute("UPDATE tenant_cards SET phone_confirmed_at = ? WHERE phone_key = ? AND removed_at IS NULL AND phone_confirmed_at IS NULL",
                 (stamp, phone_key))
    actor = activity.Actor("resident", device_id)
    for card in cards:
        activity.record(conn, action="pair.completed", actor=actor, card_id=card["id"], unit_id=card["unit_id"], building_id=card["building_id"],
                        detail={"result": state, "device": device_id, "kind": rules, **({"via": "join_code"} if join else {})})
    out.update(device_id=device_id, state=state, kind=rules, credential=credential)
    return None


def _reset() -> None:
    DISPATCH.reset()


register_reset(__name__, ("DISPATCH",), _reset)
