"""TENANTS-GATE-2690: pairing a phone by its number and a one-time WhatsApp code (docs/security/TENANTS_RESIDENT_GATE.md sections 5,
6; T1-T5, T14).

`start` - one write transaction with the SAME statements for a number on a card and for any other number: the number's keyed hash,
its live cards in the link's building, its attempts (caps and pause), one new attempt row. A real attempt (a live card, under the caps,
not paused) holds a keyed hash of a fresh code; any other attempt is a decoy with a random hash no code matches. The answer is always
`{attempt, expires_in, resend_in}` (200). The code leaves AFTER the answer, from the dispatcher (`DISPATCH`), through the WhatsApp
interface of row WA (`wa.send_code`) - a decoy is queued too and does nothing. The outcome marks the attempt sent or undelivered and writes
`pair.started` on the number's cards (a decoy writes nothing - there is no card).

`verify` - one write transaction: the attempt by the hash of its value; ended / expired / unknown -> `attempt_ended`; a wrong code ->
the try is counted in the same transaction and the fifth ends the attempt (`pair.failed`, audited; a third dead attempt within a day
pauses the number - `pair.failed` with reason `paused`); a decoy and a code that never left behave exactly as a wrong code. Only after
the right code: the live cards again, the browser switch, the device limit Y (release the one seen longest ago, or refuse), the approval
mode, the new device and its first credential, "number confirmed" on the cards, `pair.completed` (audited)."""
from __future__ import annotations

import base64
import logging
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Callable

from ...db import new_id
from ...test_reset import register_reset
from . import activity, gate_crypto, gate_devices, store
from . import settings_doc as sd
from .gate_devices import iso

log = logging.getLogger("smplwise.tenants.gate")
WRONG_MAX = 5
DELIVERY_DEADLINE_S = 120.0
RESEND_IN_S = 60
LABEL_MAX = 40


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


class Dispatcher:
    """A queue and one worker thread that hands real codes to `wa.send_code`. `drain()` runs what is queued on the caller's thread
    (tests); `reset()` (tests) empties the queue and stops starting a thread."""

    def __init__(self) -> None:
        self._q: deque[Job] = deque()
        self._cv = threading.Condition()
        self._thread: threading.Thread | None = None
        self.autostart = True

    def submit(self, job: Job) -> None:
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

    def _do(self, job: Job) -> None:
        if not job.real:
            return  # a decoy: queued like a real code, sends nothing, writes nothing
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
        minutes = int(sd.effective(conn, "pairing.code_minutes", building["id"]))
        real = bool(cards) and not state["capped"] and state["paused_until"] is None
        code_hash = gate_crypto.code_hash(key, attempt_id, code) if real else gate_crypto.decoy_code_hash()
        # card_found is bound as text so the statement the database sees is the same for both paths (T1)
        conn.execute("INSERT INTO tenant_pair_attempts(id, attempt_hash, building_id, phone_key, card_found, code_hash, client_kind, key_id, "
                     "created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                     (attempt_id, gate_crypto.sha(value), building["id"], phone_key, "1" if real else "0", code_hash, client_kind,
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


def _fail(conn: Any, row: dict[str, Any], now: float) -> Refusal:
    tries = int(row["tries"]) + 1
    left = max(0, WRONG_MAX - tries)
    if tries >= WRONG_MAX:
        conn.execute("UPDATE tenant_pair_attempts SET tries = ?, state = 'dead', ended_at = ? WHERE id = ?", (tries, iso(now), row["id"]))
        if row["card_found"]:
            cards = gate_devices.cards_of_number(conn, row["phone_key"], row["building_id"])
            for card in cards:
                activity.record(conn, action="pair.failed", actor=activity.Actor("system", "pairing"), card_id=card["id"],
                                unit_id=card["unit_id"], building_id=card["building_id"], detail={"reason": "dead", "attempt": row["id"]})
            paused = gate_devices.number_state(conn, row["phone_key"], now)["paused_until"]
            if paused:
                for card in cards:
                    activity.record(conn, action="pair.failed", actor=activity.Actor("system", "pairing"), card_id=card["id"],
                                    unit_id=card["unit_id"], building_id=card["building_id"], detail={"reason": "paused", "until": paused})
    else:
        conn.execute("UPDATE tenant_pair_attempts SET tries = ? WHERE id = ?", (tries, row["id"]))
    return Refusal(422, "code_invalid", attempts_left=left)


def verify(db: Any, key: bytes, attempt_value: str, code: str, spec: DeviceSpec, browser_on: bool,
           clock: Callable[[], float]) -> dict[str, Any]:
    """The new device: {"device_id", "state", "kind", "credential"} - the caller puts a browser's credential in a cookie, never in
    the body. Raises Refusal."""
    now = clock()
    out: dict[str, Any] = {}
    refusal: Refusal | None = None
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
            if not matches or row["state"] != "open" or not row["card_found"]:
                refusal = _fail(conn, row, now)
            else:
                refusal = _complete(conn, key, row, spec, browser_on, now, out)
    if refusal is not None:
        raise refusal
    return out


def _complete(conn: Any, key: bytes, row: dict[str, Any], spec: DeviceSpec, browser_on: bool, now: float,
              out: dict[str, Any]) -> Refusal | None:
    used = conn.execute("UPDATE tenant_pair_attempts SET state = 'used', ended_at = ? WHERE id = ? AND state = 'open'", (iso(now), row["id"]))
    if used.rowcount != 1:
        return Refusal(409, "attempt_ended")
    phone_key = row["phone_key"]
    cards = gate_devices.cards_of_number(conn, phone_key)
    if not cards:
        return Refusal(409, "attempt_ended")
    resident = activity.Actor("system", "pairing")
    if spec.kind == "browser" and not browser_on:
        for card in cards:
            activity.record(conn, action="pair.completed", actor=resident, card_id=card["id"], unit_id=card["unit_id"],
                            building_id=card["building_id"], detail={"result": "browser_off", "kind": spec.kind})
        return Refusal(403, "browser_off")
    doc = sd.read(conn)
    buildings = sorted({c["building_id"] for c in cards})
    limit = min(int(sd.effective(conn, "pairing.devices_per_phone", b, doc=doc)) for b in buildings)
    at_limit = sd.effective(conn, "pairing.at_limit", None, doc=doc)
    live = [dict(r) for r in conn.execute("SELECT * FROM tenant_devices WHERE phone_key = ? AND state IN ('active', 'pending_approval') "
                                          "ORDER BY last_seen_at, paired_at, id", (phone_key,)).fetchall()]
    if len(live) >= limit:
        if at_limit == "refuse":
            for card in cards:
                activity.record(conn, action="pair.completed", actor=resident, card_id=card["id"], unit_id=card["unit_id"],
                                building_id=card["building_id"], detail={"result": "device_limit", "kind": spec.kind, "limit": limit})
            return Refusal(409, "device_limit", limit=limit)
        for old in live[: len(live) - limit + 1]:
            gate_devices.end(conn, old["id"], reason="limit", actor=activity.Actor("system", "device_limit"), cards=cards)
        live = live[len(live) - limit + 1:]
    approval = bool(sd.effective(conn, "pairing.approval", None, doc=doc))
    state = "pending_approval" if approval and any(d["state"] == "active" for d in live) else "active"
    device_id = gate_devices.new_device_id()
    stamp = iso(now)
    conn.execute("INSERT INTO tenant_devices(id, phone_key, kind, label, public_key, state, key_id, paired_at, known_at, last_seen_at, "
                 "app_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (device_id, phone_key, spec.kind, spec.label, spec.public_key, state, gate_crypto.key_id(key), stamp, stamp,
                  gate_devices.hour_iso(now), spec.app_version))
    credential = gate_crypto.make_credential(key, device_id, 1)
    conn.execute("INSERT INTO tenant_device_tokens(device_id, generation, current_hash, previous_hash, rotated_at, grace_until) "
                 "VALUES (?, 1, ?, NULL, ?, NULL)", (device_id, gate_crypto.sha(credential), stamp))
    conn.execute("UPDATE tenant_cards SET phone_confirmed_at = ? WHERE phone_key = ? AND removed_at IS NULL AND phone_confirmed_at IS NULL",
                 (stamp, phone_key))
    actor = activity.Actor("resident", device_id)
    for card in cards:
        activity.record(conn, action="pair.completed", actor=actor, card_id=card["id"], unit_id=card["unit_id"], building_id=card["building_id"],
                        detail={"result": state, "device": device_id, "kind": spec.kind})
    out.update(device_id=device_id, state=state, kind=spec.kind, credential=credential)
    return None


def _reset() -> None:
    DISPATCH.reset()


register_reset(__name__, ("DISPATCH",), _reset)
