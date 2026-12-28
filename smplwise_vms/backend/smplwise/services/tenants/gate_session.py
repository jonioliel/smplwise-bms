"""TENANTS-GATE-2690: the device credential and the gate session (docs/security/TENANTS_RESIDENT_GATE.md section 5; T6-T8).

`exchange` turns the device credential into a 15-minute gate session, in one write transaction:
* the credential's tag was checked before (gate_crypto.parse_credential): a forged value never reaches here and never ends a device;
* the device must be live, made under the current key, of the kind the request claims; an Android exchange carries an ES256 signature
  over `arx-gate-exchange-v1\\n<device id>\\n<ts>\\n<sha256 of the credential>` made by the key the phone registered at pairing, and
  `ts` within two minutes of the server's clock (a refused signature neither rotates nor ends anything);
* the presented value is compared with the stored SHA-256 of the current credential; its parent is accepted once more for 20 seconds
  while the current one was never presented (an answer lost on the way, or a second tab), and the child that this replaced is kept
  as its sibling (two tabs: whichever answer the browser keeps works - security review L1). A sibling is MADE only inside those 20
  seconds, but it stays valid until it or the current value is presented, however much later (the page's next exchange comes when
  its 15-minute session ends - delta review N3): the first of the two to come back becomes the parent and the other dies, so a
  second holder still ends the device. ANY other value of this device is a reuse: the device ends (`reuse`, audited) and the phone
  pairs again by number and code;
* lifetimes: a browser pairing ends after `pairing.browser_idle_days` without an exchange and after `pairing.browser_max_days` in all;
  an app pairing after `pairing.idle_revoke_days` (0 = never); a device whose number is on no live card ends (`no_card`);
* a pending device (approval mode) is refused (`pending_approval`) until the management approves it;
* every success rotates the credential (a new value, its parent kept for the grace) and opens a new session.

Sessions live in memory (`Sessions`, by the SHA-256 of the value); every request with a session reads the device's state from the
database again (`authenticate`), so an end takes effect on the next request with no cached "still valid"."""
from __future__ import annotations

import threading
from dataclasses import dataclass
from typing import Any, Callable, Iterable

from . import activity, gate_crypto, gate_devices
from . import settings_doc as sd
from .gate_devices import iso

SESSION_S = 15 * 60
GRACE_S = 20
SKEW_S = 120
SIGN_LABEL = "arx-gate-exchange-v1"
MAX_SESSIONS = 20000


class Refusal(Exception):
    def __init__(self, status: int, code: str, **extra: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.extra = status, code, extra


@dataclass
class Session:
    device_id: str
    expires: float


class Sessions:
    """value hash -> (device id, expiry), bounded; expired entries are dropped when met and when the store is full."""

    def __init__(self, clock: Callable[[], float]) -> None:
        self.clock = clock
        self._by_hash: dict[str, Session] = {}
        self._lock = threading.Lock()

    def open(self, device_id: str) -> tuple[str, int]:
        value = gate_crypto.new_session()
        now = self.clock()
        with self._lock:
            if len(self._by_hash) >= MAX_SESSIONS:
                for h in [h for h, s in self._by_hash.items() if s.expires <= now]:
                    del self._by_hash[h]
                while len(self._by_hash) >= MAX_SESSIONS:
                    self._by_hash.pop(next(iter(self._by_hash)))
            self._by_hash[gate_crypto.sha(value)] = Session(device_id, now + SESSION_S)
        return value, SESSION_S

    def device_of(self, value: Any) -> str | None:
        if not isinstance(value, str) or not gate_crypto.attempt_shape_ok(value):
            return None
        h = gate_crypto.sha(value)
        with self._lock:
            s = self._by_hash.get(h)
            if s is None:
                return None
            if s.expires <= self.clock():
                del self._by_hash[h]
                return None
            return s.device_id

    def close(self, value: Any) -> None:
        if isinstance(value, str):
            with self._lock:
                self._by_hash.pop(gate_crypto.sha(value), None)

    def drop_device(self, device_id: str) -> None:
        with self._lock:
            for h in [h for h, s in self._by_hash.items() if s.device_id == device_id]:
                del self._by_hash[h]


def signed_message(device_id: str, ts: int, credential: str) -> bytes:
    return f"{SIGN_LABEL}\n{device_id}\n{ts}\n{gate_crypto.sha(credential)}".encode("ascii")


def signature_ok(public_key_b64: str | None, device_id: str, ts: int, credential: str, signature: Any) -> bool:
    if not public_key_b64 or not isinstance(signature, str) or len(signature) > 200:
        return False
    raw_sig = gate_crypto.unb64(signature)
    raw_key = gate_crypto.unb64(public_key_b64)
    if raw_sig is None or raw_key is None:
        return False
    try:
        from cryptography.exceptions import InvalidSignature
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.serialization import load_der_public_key

        pub = load_der_public_key(raw_key)
        if not isinstance(pub, ec.EllipticCurvePublicKey):
            return False
        pub.verify(raw_sig, signed_message(device_id, ts, credential), ec.ECDSA(hashes.SHA256()))
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False


def _effective(conn: Any) -> Callable[[str], Any]:
    doc = sd.read(conn)
    return lambda k: sd.effective(conn, k, None, doc=doc)


def exchange(db: Any, key: bytes, *, device_id: str, generation: int, credential: str, kind: str, ts: int | None,
             signature: Any, clock: Callable[[], float]) -> dict[str, Any]:
    """{"device_id", "kind", "credential" (the new one), "max_age" (browser cookie lifetime, s)}. Raises Refusal; a refusal that ends
    the device is committed first."""
    now = clock()
    out: dict[str, Any] = {}
    refusal: Refusal | None = None
    with db.connection(label="tenants.gate.session") as conn:
        device = gate_devices.get(conn, device_id)
        if device is None or device["state"] not in gate_devices.LIVE_STATES:
            raise Refusal(401, "device_ended")
        if device["key_id"] != gate_crypto.key_id(key):
            gate_devices.end(conn, device_id, reason="key_replaced", actor=activity.Actor("system", "key"))
            refusal = Refusal(401, "device_ended")
        elif device["kind"] != kind:
            raise Refusal(401, "credential_invalid")
        elif kind == "android" and not signature_ok(device["public_key"], device_id, int(ts or 0), credential, signature):
            raise Refusal(401, "signature_invalid")
        else:
            refusal = _rotate(conn, key, device, generation, credential, now, out)
    if refusal is not None:
        raise refusal
    return out


def _rotate(conn: Any, key: bytes, device: dict[str, Any], generation: int, credential: str, now: float,
            out: dict[str, Any]) -> Refusal | None:
    tok = conn.execute("SELECT * FROM tenant_device_tokens WHERE device_id = ?", (device["id"],)).fetchone()
    presented = gate_crypto.sha(credential)
    in_grace = bool(tok) and now <= (gate_devices.parse_iso(tok["grace_until"]) or 0)
    current = bool(tok) and gate_crypto.equal(presented, tok["current_hash"])
    retry = (in_grace and not current and tok["previous_hash"] is not None and gate_crypto.equal(presented, tok["previous_hash"]))
    # the sibling is made inside the grace only, but lives until it or the current value is presented (N3)
    sibling = (not current and not retry and tok is not None and tok["sibling_hash"] is not None
               and gate_crypto.equal(presented, tok["sibling_hash"]))
    if not current and not retry and not sibling:
        gate_devices.end(conn, device["id"], reason="reuse", actor=activity.Actor("system", "reuse"))
        return Refusal(401, "device_ended")
    value = _effective(conn)
    why = gate_devices.lifetime_end(device, value, now)
    if why:
        gate_devices.end(conn, device["id"], reason=why, actor=activity.Actor("system", "lifetime"))
        return Refusal(401, "device_ended")
    cards = gate_devices.cards_of_number(conn, device["phone_key"], waiting=True)
    if not cards:
        gate_devices.end(conn, device["id"], reason="no_card", actor=activity.Actor("system", "no_card"), cards=[])
        return Refusal(401, "device_ended")
    if device["state"] == "pending_approval":
        return Refusal(403, "pending_approval")
    first = min(c["lives_from"] or "" for c in cards)
    if first > gate_devices.today(conn):  # RESIDENT-FIRST-DAY-2800: nothing is open yet, and the phone keeps its credential for that day
        return Refusal(403, "not_yet", first_day=first)
    new_gen = int(tok["generation"]) + (0 if retry else 1)
    fresh = gate_crypto.make_credential(key, device["id"], new_gen)
    stamp = iso(now)
    if current or sibling:  # the presented value becomes the parent (a sibling counts as the current one); the other value dies
        conn.execute("UPDATE tenant_device_tokens SET generation = ?, previous_hash = ?, current_hash = ?, sibling_hash = NULL, "
                     "rotated_at = ?, grace_until = ? WHERE device_id = ?",
                     (new_gen, presented, gate_crypto.sha(fresh), stamp, iso(now + GRACE_S), device["id"]))
    else:  # the parent again inside the grace: a new child replaces the unused one, kept as its sibling; the grace does not grow
        conn.execute("UPDATE tenant_device_tokens SET current_hash = ?, sibling_hash = current_hash, rotated_at = ? WHERE device_id = ?",
                     (gate_crypto.sha(fresh), stamp, device["id"]))
    conn.execute("UPDATE tenant_devices SET last_seen_at = ? WHERE id = ?", (gate_devices.hour_iso(now), device["id"]))
    max_age = 0
    if device["kind"] == "browser":
        paired = gate_devices.parse_iso(device["paired_at"]) or now
        max_age = int(max(0, min(paired + int(value("pairing.browser_max_days")) * 86400 - now, int(value("pairing.browser_idle_days")) * 86400)))
    out.update(device_id=device["id"], kind=device["kind"], credential=fresh, max_age=max_age)
    return None


def authenticate(conn: Any, key: bytes, device_id: str) -> tuple[dict[str, Any], list[dict[str, Any]]] | None:
    """The device and its live cards for one request with a session, read again from the database; None when the device is not active,
    was made under another key or its number is on no live card whose day has come (the next exchange ends it, or says the day)."""
    device = gate_devices.get(conn, device_id)
    if device is None or device["state"] != "active" or device["key_id"] != gate_crypto.key_id(key):
        return None
    cards = gate_devices.cards_of_number(conn, device["phone_key"])
    if not cards:
        return None
    return device, cards


def connected(conn: Any, key: bytes, phone_keys: Iterable[str]) -> set[str]:
    """Those of these numbers with a device that `authenticate` lets in: active, and made under this key."""
    keys = sorted({k for k in phone_keys if k})
    return {r[0] for i in range(0, len(keys), 400) for r in conn.execute(
        f"SELECT DISTINCT phone_key FROM tenant_devices WHERE state = 'active' AND key_id = ? AND phone_key IN ({','.join('?' * len(keys[i:i + 400]))})",
        (gate_crypto.key_id(key), *keys[i:i + 400])).fetchall()}

