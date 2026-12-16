"""TENANTS-GATE-2690: the values of the residents' gate (docs/security/TENANTS_RESIDENT_GATE.md section 5).

The gate has its OWN module key - 32 random bytes in <data>/secrets/tenants_gate_key (mode 600, never in the database, never in a
backup, never in an answer), separate from the tickets and messaging keys. Every derivation names its purpose (`arx.tenants.<purpose>`),
so no value of one kind can stand in for another. Replacing the key (`replace_key`) ends every building link, every open attempt and
every pairing at once.

| value | how it is made | what the server keeps |
| building link | 192 bits derived from the key, the building id and the link's generation | SHA-256 + generation + key id |
| attempt value | 256 random bits | SHA-256 |
| pairing code | 6 digits from `secrets` | a keyed hash over the attempt id and the code |
| device credential | `arxr1_` + device id, generation, 256 random bits and a keyed tag | SHA-256 of the current one and its parent |
| gate session | 256 random bits, 15 minutes | SHA-256, in memory |

Every comparison of a secret is `hmac.compare_digest`. Nothing here logs."""
from __future__ import annotations

import base64
import hashlib
import hmac
import re
import secrets
import struct
import threading
from pathlib import Path
from typing import Any

from .. import secret_files
from ...db import now_iso
from ...test_reset import register_reset

KEY_NAME = "tenants_gate_key"
PURPOSE = "arx.tenants."
CREDENTIAL_PREFIX = "arxr1_"
LINK_CHARS = 32  # 24 bytes, base64url
ATTEMPT_CHARS = 43  # 32 bytes, base64url
_B64 = re.compile(r"^[A-Za-z0-9_-]+$")
_CRED_BYTES = 8 + 4 + 32 + 16  # device id, generation, random, tag
_lock = threading.Lock()
_CACHE: dict[str, bytes] = {}


class GateKeyError(RuntimeError):
    pass


def key_path(data_dir: Path | str) -> Path:
    return Path(data_dir) / "secrets" / KEY_NAME


def module_key(data_dir: Path | str, *, create: bool = True) -> bytes:
    """The gate's key, created on first use. A damaged file raises (a key is never silently replaced)."""
    cache_key = str(Path(data_dir))
    hit = _CACHE.get(cache_key)
    if hit is not None:
        return hit
    raw = secret_files.load_or_create_key(key_path(data_dir), _lock, 32, create=create,
                                          damaged=lambda: GateKeyError("tenants gate key file is damaged"))
    if not raw:
        raise GateKeyError("tenants gate key unavailable")
    _CACHE[cache_key] = raw
    return raw


def key_id(key: bytes) -> str:
    return derive(key, "key-id")[:8].hex()


def derive(key: bytes, purpose: str, *parts: str) -> bytes:
    message = "\n".join((PURPOSE + purpose, *parts)).encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).digest()


def sha(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def equal(a: str, b: str) -> bool:
    """Constant-time equality of two hex digests (or any two ASCII values)."""
    return hmac.compare_digest(a.encode("ascii", "replace"), b.encode("ascii", "replace"))


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def unb64(text: str) -> bytes | None:
    if not isinstance(text, str) or not text or not _B64.match(text) or len(text) > 2048:
        return None
    try:
        return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except (ValueError, TypeError):
        return None


# ---------------------------------------------------------------- building links, attempts, codes, sessions

def link_value(key: bytes, building_id: str, generation: int) -> str:
    return b64(derive(key, "building-link", building_id, str(int(generation)))[:24])


def link_shape_ok(value: Any) -> bool:
    return isinstance(value, str) and len(value) == LINK_CHARS and bool(_B64.match(value))


def new_attempt_value() -> str:
    return b64(secrets.token_bytes(32))


def attempt_shape_ok(value: Any) -> bool:
    return isinstance(value, str) and len(value) == ATTEMPT_CHARS and bool(_B64.match(value))


def new_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def code_hash(key: bytes, attempt_id: str, code: str) -> str:
    return derive(key, "pairing-code", attempt_id, code).hex()


def decoy_code_hash() -> str:
    """A value of the same shape as `code_hash` that no code matches."""
    return secrets.token_bytes(32).hex()


def new_session() -> str:
    return b64(secrets.token_bytes(32))


# ---------------------------------------------------------------- the device credential

def make_credential(key: bytes, device_id: str, generation: int) -> str:
    body = bytes.fromhex(device_id) + struct.pack(">I", generation) + secrets.token_bytes(32)
    tag = derive(key, "device-credential", body.hex())[:16]
    return CREDENTIAL_PREFIX + b64(body + tag)


def parse_credential(key: bytes, value: Any) -> tuple[str, int] | None:
    """(device id, generation) of a credential this installation's key made, else None. Needs no database: a forged or damaged value
    is refused before any read and never ends a device."""
    if not isinstance(value, str) or not value.startswith(CREDENTIAL_PREFIX) or len(value) > 120:
        return None
    raw = unb64(value[len(CREDENTIAL_PREFIX):])
    if raw is None or len(raw) != _CRED_BYTES:
        return None
    body, tag = raw[:-16], raw[-16:]
    if not hmac.compare_digest(tag, derive(key, "device-credential", body.hex())[:16]):
        return None
    return body[:8].hex(), struct.unpack(">I", body[8:12])[0]


# ---------------------------------------------------------------- key replacement

def replace_key(db: Any, data_dir: Path | str, *, actor_ref: str = "system") -> str:
    """A new module key: every building link changes, every open attempt dies, every pairing ends (`key_replaced`). Returns the new key
    id. The old key is overwritten (never kept)."""
    raw = secrets.token_bytes(32)
    with _lock:
        secret_files.write_private(key_path(data_dir), raw)
        _CACHE[str(Path(data_dir))] = raw
    kid = key_id(raw)
    now = now_iso()
    with db.connection(label="tenants.gate.key.replace") as conn:
        conn.execute("UPDATE tenant_devices SET state = 'revoked', ended_reason = 'key_replaced', ended_by = 'system', ended_at = ? "
                     "WHERE state IN ('active', 'pending_approval')", (now,))
        conn.execute("UPDATE tenant_pair_attempts SET state = 'dead', ended_at = ? WHERE state IN ('open', 'undelivered')", (now,))
        from ...audit import audit

        audit(conn, actor=None, action="tenants.gate.key_replaced", decision="allowed", resource_type="tenant_gate", resource_id="*",
              details={"key_id": kid, "by": actor_ref[:40]})
    return kid


def _reset() -> None:
    _CACHE.clear()


register_reset(__name__, ("_CACHE",), _reset)
