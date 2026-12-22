"""TENANTS-LINK-2690: the residents' app package and its release offer (docs/changes/CR-TENANTS-2690.md 5.6, 10.3, 10.4;
docs/security/TENANTS_RESIDENT_GATE.md section 9, T16).

The package ships like the operator app's (services/app_download.py): a file in the add-on's downloads folder with a sidecar, never a
database row and never in git. Files: `<downloads_dir>/SmplWiseResident.apk` and `SmplWiseResident.apk.json`:

    {"applicationId": "com.smplwise.resident", "versionCode": 3, "versionName": "1.0.2",
     "sha256": "<64 hex: the file>", "signing": "release", "certSha256": "<64 hex: the signer certificate>"}

The package is offered ONLY when every check passes, on every read (`load`; the result is cached per mtime and size of both files):

1. both are regular files directly in the folder (no link), inside the size caps;
2. the sidecar is a JSON object with exactly the known fields, each of its type (a malformed or partial sidecar offers nothing);
3. the application id is the residents' one (`com.smplwise.resident`) - in the sidecar AND in the package's own compiled manifest,
   the manifest's version code equals the sidecar's, and its `minSdkVersion` is at least 24 (Android 7: older phones ignore the v2
   signature block and would install on the old JAR signature alone);
4. the SHA-256 the server computes over the file equals the sidecar's (the size is always the server's own);
5. it is release-signed by exactly one key: the sidecar says `release`; the APK signing block carries a scheme v2 block; every scheme
   block present (v2, v3) holds exactly one signer and the same signer certificate; a v3.1 block or a v3 proof-of-rotation (a key
   rotation) is refused, because none is expected; that certificate is not the Android debug certificate, its SHA-256 equals the
   sidecar's `certSha256` AND `RESIDENT_CERT_SHA256` - the owner's residents' release key, recorded in this file by the Android row's
   first release. While `RESIDENT_CERT_SHA256` is empty NOTHING is offered (`no_pin`): a package signed by any other key would lock
   every resident who installed it out of the real updates (security review 2026-12-15, H2).

The server does not verify the signature bytes - the phone's installer does, and the app checks the same signer before an update
(10.4); the release process verifies the package with the platform's own tool first, this check is the second line. What the server
guarantees is that it never offers a debug build, another flavour, another signer or a package that differs from its sidecar.
`status()` says why nothing is offered (for the management's screen); the public offer never says why.

Shared with the operator app: the regular-file rule, the hash function and the package mime type (services/app_download.py, read-only
reuse - its behaviour for operators is unchanged)."""
from __future__ import annotations

import hashlib
import json
import logging
import re
import struct
import threading
import zipfile
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ...test_reset import register_reset
from .. import app_download

log = logging.getLogger("smplwise.tenants.app_release")

APK_NAME = "SmplWiseResident.apk"
SIDECAR_NAME = APK_NAME + ".json"
APPLICATION_ID = "com.smplwise.resident"
MIME = app_download.MIME
MAX_APK_BYTES = 64 * 1024 * 1024  # the residents' app is far smaller than the operator app's cap (security review M4)
MAX_SIDECAR_BYTES = 2048
MAX_MANIFEST_BYTES = 1024 * 1024
MIN_SDK = 24  # Android 7: the first version that verifies the v2 block (security review M3)
# The owner's release certificate of the residents' app (SHA-256 of the DER certificate, lower-case hex). None until the key exists and
# the Android row's first release records its fingerprint here; while it is None nothing is offered (`no_pin`, fail closed). Tests set
# their own value.
RESIDENT_CERT_SHA256: str | None = "a44e63fc1a1d3e3d30eb9fd53b0bc24850ceba609922f615e82cbf9d7b2ecfa2"
DEBUG_SUBJECT_CN = "Android Debug"

SIDECAR_FIELDS = frozenset({"applicationId", "versionCode", "versionName", "sha256", "signing", "certSha256"})
_VERSION_NAME = re.compile(r"^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$")
_HEX64 = re.compile(r"^[0-9a-f]{64}$")

# why a package is not offered (the management's screen words each one; the residents never see them)
PROBLEMS = ("no_folder", "absent", "too_large", "sidecar_invalid", "wrong_app_id", "hash_mismatch", "manifest_mismatch", "unsigned",
            "debug_signed", "cert_mismatch", "not_release", "no_pin", "signer_mismatch", "min_sdk", "unreadable")


@dataclass(frozen=True)
class Release:
    """A package that passed every check. `size` and `sha256` are the server's own; `cert_sha256` the signer certificate's."""

    path: Path
    version_code: int
    version_name: str
    size: int
    sha256: str
    cert_sha256: str

    def offer(self) -> dict[str, Any]:
        return {"version_code": self.version_code, "version_name": self.version_name, "size": self.size, "sha256": self.sha256}

    @property
    def filename(self) -> str:
        return f"SmplWiseResident-{self.version_name}.apk"


@dataclass(frozen=True)
class Status:
    release: Release | None
    problem: str | None  # one of PROBLEMS, or None when offered


# ---------------------------------------------------------------- the package file: signature block and compiled manifest

_EOCD = 0x06054B50
_SIG_MAGIC = b"APK Sig Block 42"
_V2, _V3, _V31 = 0x7109871A, 0xF05368C0, 0x1B93AD61
_ROTATION_ATTR = 0x3BA06F8C  # the v3 signer's proof-of-rotation attribute (a lineage of keys)


class _Bad(Exception):
    pass


class _Signers(Exception):
    """The blocks do not name exactly one signer: several signers, blocks that disagree, a rotation, or no v2 block."""


def _eocd(fh: Any, size: int) -> tuple[int, int]:
    """(central directory offset, its size) from the end-of-central-directory record. The record must be the one every reader takes
    (review of the fixes N9): the last record signature in the tail - the one `zipfile` reads - whose comment reaches exactly the end
    of the file (the platform's rule), with the central directory ending exactly where the record starts. A package where these
    disagree (a second record hidden in the comment) is refused as unreadable."""
    tail = min(size, 22 + 0xFFFF)
    fh.seek(size - tail)
    buf = fh.read(tail)
    i = buf.rfind(struct.pack("<I", _EOCD))
    if i < 0 or i + 22 > len(buf):
        raise _Bad("no end of central directory")
    cd_size, cd_off, comment = struct.unpack_from("<IIH", buf, i + 12)
    where = size - tail + i
    if where + 22 + comment != size or cd_off + cd_size != where:
        raise _Unreadable("end of central directory")
    return cd_off, cd_size


def _lp(buf: bytes, off: int, end: int) -> tuple[bytes, int]:
    """One length-prefixed (uint32) value inside buf[off:end]: (value, next offset)."""
    if off + 4 > end:
        raise _Bad("short")
    n = struct.unpack_from("<I", buf, off)[0]
    if off + 4 + n > end:
        raise _Bad("length out of range")
    return buf[off + 4:off + 4 + n], off + 4 + n


def _signing_pairs(path: Path) -> dict[int, bytes]:
    """The id -> value pairs of the APK signing block ({} when the package carries none: unsigned, or JAR only). Raises _Bad on a
    malformed block."""
    with open(path, "rb") as fh:
        fh.seek(0, 2)
        size = fh.tell()
        cd_off, _ = _eocd(fh, size)
        if cd_off < 32:
            return {}
        fh.seek(cd_off - 24)
        footer = fh.read(24)
        if footer[8:] != _SIG_MAGIC:
            return {}
        block_size = struct.unpack_from("<Q", footer, 0)[0]
        start = cd_off - block_size - 8
        if block_size < 24 or start < 0 or block_size > 64 * 1024 * 1024:
            raise _Bad("signing block size")
        fh.seek(start)
        block = fh.read(block_size + 8)
    if struct.unpack_from("<Q", block, 0)[0] != block_size:
        raise _Bad("signing block sizes differ")
    pairs: dict[int, bytes] = {}
    off, end = 8, len(block) - 24
    while off < end:
        if off + 12 > end:
            raise _Bad("pair header")
        n = struct.unpack_from("<Q", block, off)[0]
        if n < 4 or off + 8 + n > end:
            raise _Bad("pair length")
        pid = struct.unpack_from("<I", block, off + 8)[0]
        if pid in pairs and pid in (_V2, _V3, _V31):
            raise _Signers("a scheme block twice")
        pairs.setdefault(pid, block[off + 12:off + 8 + n])
        off += 8 + n
    return pairs


def _seq(buf: bytes) -> list[bytes]:
    """A length-prefixed sequence of length-prefixed values."""
    out: list[bytes] = []
    o = 0
    while o < len(buf):
        item, o = _lp(buf, o, len(buf))
        out.append(item)
    return out


def _block_certificate(pid: int, value: bytes) -> bytes:
    """The one signer's leaf certificate (DER) of a v2 or v3 scheme block. Raises _Signers for none or several signers and for a v3
    proof-of-rotation; _Bad when malformed."""
    signers_seq, _ = _lp(value, 0, len(value))
    signers = _seq(signers_seq)
    if len(signers) != 1:
        raise _Signers("not exactly one signer")
    signed, _ = _lp(signers[0], 0, len(signers[0]))
    _digests, o = _lp(signed, 0, len(signed))
    certs_seq, o = _lp(signed, o, len(signed))
    certs = _seq(certs_seq)
    if not certs:
        raise _Bad("signer without a certificate")
    if pid == _V3:
        if o + 8 > len(signed):
            raise _Bad("v3 signed data")
        attrs_seq, _ = _lp(signed, o + 8, len(signed))
        for attr in _seq(attrs_seq):
            if len(attr) < 4:
                raise _Bad("attribute")
            if struct.unpack_from("<I", attr, 0)[0] == _ROTATION_ATTR:
                raise _Signers("key rotation")
    return certs[0]


def signer_certificate(path: Path) -> bytes | None:
    """The one signer certificate (DER) of the package, or None when it carries no APK signing block at all. Every scheme block present
    must name exactly one signer and the same certificate; a v2 block is required (Android 7 and later verify it), a v3.1 block (only
    made for a key rotation) is refused. Raises _Signers when that does not hold, _Bad when a block is malformed."""
    pairs = _signing_pairs(path)
    schemes = {pid: pairs[pid] for pid in (_V2, _V3, _V31) if pid in pairs}
    if not schemes:
        return None
    if _V31 in schemes:
        raise _Signers("v3.1 block (a key rotation)")
    if _V2 not in schemes:
        raise _Signers("no v2 block")
    leaves = {_block_certificate(pid, value) for pid, value in schemes.items()}
    if len(leaves) != 1:
        raise _Signers("the blocks name different signers")
    return leaves.pop()


def is_debug_certificate(der: bytes) -> bool:
    """The Android debug certificate (subject common name "Android Debug", the SDK's debug keystore); an unreadable certificate counts
    as debug (fail closed)."""
    try:
        from cryptography import x509
        from cryptography.x509.oid import NameOID

        cert = x509.load_der_x509_certificate(der)
        names = [a.value for a in cert.subject.get_attributes_for_oid(NameOID.COMMON_NAME)]
    except Exception:  # noqa: BLE001 - any parse failure is a refusal
        return True
    return any(str(n).strip().casefold() == DEBUG_SUBJECT_CN.casefold() for n in names)


_RES_XML, _RES_STRING_POOL, _RES_START_ELEMENT, _RES_RESOURCE_MAP = 0x0003, 0x0001, 0x0102, 0x0180
_ATTR_VERSION_CODE, _ATTR_MIN_SDK = 0x0101021B, 0x0101020C  # android:versionCode, android:minSdkVersion (the platform's resource ids)
_UTF8_FLAG = 0x100
_TYPE_STRING, _TYPE_INT_DEC, _TYPE_INT_HEX = 0x03, 0x10, 0x11
_NO_INDEX = 0xFFFFFFFF


def _strings(buf: bytes, off: int) -> list[str]:
    _t, hsize, _size, count, _styles, flags, strings_start, _ = struct.unpack_from("<HHIIIIII", buf, off)
    if count > 100_000:
        raise _Bad("string pool")
    offsets = struct.unpack_from(f"<{count}I", buf, off + hsize)
    base = off + strings_start
    out: list[str] = []
    for o in offsets:
        p = base + o
        if flags & _UTF8_FLAG:
            p += 2 if buf[p] & 0x80 else 1  # the length in characters
            n = buf[p]
            if n & 0x80:
                n, p = ((n & 0x7F) << 8) | buf[p + 1], p + 2
            else:
                p += 1
            out.append(buf[p:p + n].decode("utf-8", "replace"))
        else:
            n = struct.unpack_from("<H", buf, p)[0]
            p += 2
            if n & 0x8000:
                n, p = ((n & 0x7FFF) << 16) | struct.unpack_from("<H", buf, p)[0], p + 2
            out.append(buf[p:p + 2 * n].decode("utf-16-le", "replace"))
    return out


def manifest_identity(manifest: bytes) -> tuple[str | None, int | None, int | None]:
    """(`package`, `android:versionCode`, `android:minSdkVersion`) of a compiled AndroidManifest.xml - the <manifest> element and its
    <uses-sdk>; (None, None, None) for anything else. The two android attributes are recognised as the platform recognises them, by
    their resource id (the document's resource map), never by the name alone (review of the fixes N9): an attribute NAMED like one of
    them with another id or none makes that value None, and so does a missing, non-integer or second <uses-sdk> minimum, and a value
    given twice. The platform fixes its string pool and resource map at the first element: a second pool or map, or one after an
    element, and a second <manifest> element make the whole document unreadable (round 3 L5)."""
    try:
        typ, hsize, total = struct.unpack_from("<HHI", manifest, 0)
        if typ != _RES_XML or total > len(manifest):
            return None, None, None
        strings: list[str] = []
        ids: tuple[int, ...] = ()
        package: str | None = None
        code: int | None = None
        min_sdk: int | None = None
        false_code = false_sdk = False
        code_seen = sdk_seen = False
        sdk_elements = pools = maps = 0
        seen_manifest = False
        off = hsize
        while off + 8 <= total:
            ctype, chsize, csize = struct.unpack_from("<HHI", manifest, off)
            if csize < 8 or off + csize > total:
                return None, None, None
            if ctype == _RES_STRING_POOL:
                pools += 1
                if pools > 1 or seen_manifest:
                    return None, None, None  # the platform reads the first one, before the first element (round 3 L5)
                strings = _strings(manifest, off)
            elif ctype == _RES_RESOURCE_MAP:
                maps += 1
                if maps > 1 or seen_manifest:
                    return None, None, None
                ids = struct.unpack_from(f"<{(csize - chsize) // 4}I", manifest, off + chsize)
            elif ctype == _RES_START_ELEMENT:
                ext = off + chsize
                _ns, name, a_start, a_size, a_count = struct.unpack_from("<IIHHH", manifest, ext)
                tag = strings[name] if name < len(strings) else ""
                if (not seen_manifest) != (tag == "manifest"):
                    return None, None, None  # the first element is <manifest>, and only the first
                seen_manifest = True
                sdk_elements += tag == "uses-sdk"
                for i in range(a_count):
                    _ans, a_name, raw, _vs, _r0, dtype, data = struct.unpack_from("<IIIHBBI", manifest, ext + a_start + i * a_size)
                    key = strings[a_name] if a_name < len(strings) else ""
                    rid = ids[a_name] if a_name < len(ids) else 0
                    number = data if dtype in (_TYPE_INT_DEC, _TYPE_INT_HEX) else None
                    if tag == "manifest" and key == "package":
                        if raw != _NO_INDEX and raw < len(strings):
                            package = strings[raw]
                        elif dtype == _TYPE_STRING and data < len(strings):
                            package = strings[data]
                    elif tag == "manifest" and rid == _ATTR_VERSION_CODE:
                        code, false_code, code_seen = number, false_code or code_seen or number is None, True
                    elif tag == "manifest" and key == "versionCode":
                        false_code = True  # named so, but not the platform's attribute
                    elif tag == "uses-sdk" and rid == _ATTR_MIN_SDK:
                        min_sdk, false_sdk, sdk_seen = number, false_sdk or sdk_seen or number is None, True
                    elif tag == "uses-sdk" and key == "minSdkVersion":
                        false_sdk = True
            off += csize
        if seen_manifest:
            return package, None if false_code else code, None if false_sdk or sdk_elements != 1 else min_sdk
    except (struct.error, IndexError, _Bad):
        return None, None, None
    return None, None, None


class _Unreadable(Exception):
    """The archive cannot be read (an encrypted entry, an unknown compression, a broken stream)."""


def _manifest_of(path: Path) -> bytes:
    try:
        with zipfile.ZipFile(path) as z:
            info = z.getinfo("AndroidManifest.xml")
            if info.file_size > MAX_MANIFEST_BYTES:
                raise _Bad("manifest too large")
            return z.read(info)
    except (KeyError, zipfile.BadZipFile, OSError) as e:
        raise _Bad("no manifest") from e
    except (RuntimeError, NotImplementedError, zlib.error, EOFError, ValueError) as e:  # security review L3: never a 500
        raise _Unreadable("archive") from e


# ---------------------------------------------------------------- the checks

def _sidecar(side: Path) -> dict[str, Any] | None:
    try:
        meta = json.loads(side.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(meta, dict) or set(meta) != SIDECAR_FIELDS:
        return None
    code, name = meta["versionCode"], meta["versionName"]
    if isinstance(code, bool) or not isinstance(code, int) or not 0 < code <= 2_100_000_000:
        return None
    if not isinstance(name, str) or not _VERSION_NAME.fullmatch(name):
        return None
    for k in ("sha256", "certSha256"):
        if not isinstance(meta[k], str) or not _HEX64.fullmatch(meta[k]):
            return None
    if not isinstance(meta["applicationId"], str) or not isinstance(meta["signing"], str):
        return None
    return meta


def _check(apk: Path, side: Path, apk_size: int, side_size: int) -> Status:
    if not 0 < apk_size <= MAX_APK_BYTES or not 0 < side_size <= MAX_SIDECAR_BYTES:
        return Status(None, "too_large")
    meta = _sidecar(side)
    if meta is None:
        return Status(None, "sidecar_invalid")
    if meta["applicationId"] != APPLICATION_ID:
        return Status(None, "wrong_app_id")
    try:
        digest = app_download._sha256_of(apk)  # noqa: SLF001 - the operator app's hash function, reused as is
    except OSError:
        return Status(None, "absent")
    if digest != meta["sha256"]:
        return Status(None, "hash_mismatch")
    if meta["signing"] != "release":
        return Status(None, "not_release")
    try:
        package, code, min_sdk = manifest_identity(_manifest_of(apk))
        cert = signer_certificate(apk)
    except _Unreadable:
        return Status(None, "unreadable")
    except _Signers:
        return Status(None, "signer_mismatch")
    except (_Bad, OSError, struct.error):
        return Status(None, "unsigned")
    if package != APPLICATION_ID or code != meta["versionCode"]:
        return Status(None, "wrong_app_id" if package != APPLICATION_ID else "manifest_mismatch")
    if min_sdk is None or min_sdk < MIN_SDK:
        return Status(None, "min_sdk")
    if cert is None:
        return Status(None, "unsigned")
    if is_debug_certificate(cert):
        return Status(None, "debug_signed")
    cert_sha = hashlib.sha256(cert).hexdigest()
    if RESIDENT_CERT_SHA256 is None:  # said first, so the screen names the real reason (review of the fixes N12)
        return Status(None, "no_pin")  # fail closed: no package before the owner's residents' key is recorded here (H2)
    if cert_sha != meta["certSha256"] or cert_sha != RESIDENT_CERT_SHA256:
        return Status(None, "cert_mismatch")
    return Status(Release(apk, int(meta["versionCode"]), meta["versionName"], apk_size, digest, cert_sha), None)


_lock = threading.Lock()
_cache: dict[str, tuple[tuple[Any, ...], Status]] = {}


def status(downloads_dir: Path | None) -> Status:
    """The package and why it is (not) offered. Re-checked whenever either file changes (mtime or size) - and RESIDENT_CERT_SHA256 is
    part of the cache key, so a pin set at run time applies at once."""
    if downloads_dir is None:
        return Status(None, "no_folder")
    apk, side = downloads_dir / APK_NAME, downloads_dir / SIDECAR_NAME
    st_a = app_download._regular_file(apk, downloads_dir)  # noqa: SLF001 - the operator app's rule (a regular file in the folder)
    st_s = app_download._regular_file(side, downloads_dir)  # noqa: SLF001
    if st_a is None or st_s is None:
        return Status(None, "absent")
    key = (st_a.st_mtime_ns, st_a.st_size, st_s.st_mtime_ns, st_s.st_size, RESIDENT_CERT_SHA256)
    with _lock:
        hit = _cache.get(str(apk))
        if hit and hit[0] == key:
            return hit[1]
    try:
        result = _check(apk, side, st_a.st_size, st_s.st_size)
    except Exception:  # noqa: BLE001 - a package the checks did not foresee is never offered and never a 500 (security review L3)
        result = Status(None, "unreadable")
    if result.problem:
        log.warning("residents' app package not offered: %s", result.problem)
    with _lock:
        _cache[str(apk)] = (key, result)
    return result


def load(downloads_dir: Path | None) -> Release | None:
    """The package to offer, or None."""
    return status(downloads_dir).release


DOWNLOADS_DIR: Path | None = None  # tests (and a tool) point the gate at a folder; None = the add-on's configured downloads folder


def downloads_dir(settings: Any = None) -> Path | None:
    """The add-on's downloads folder: the operator side passes its settings; the residents' gate (which has no settings object) reads
    the ones the public listener was started with (services/tickets/public_runtime.RUNTIME.settings - the gate runs only inside that
    listener)."""
    if DOWNLOADS_DIR is not None:
        return DOWNLOADS_DIR
    if settings is None:
        from ..tickets.public_runtime import RUNTIME

        settings = RUNTIME.settings
    value = getattr(settings, "downloads_dir", None)
    return Path(value) if value else None


def reset_cache_for_tests() -> None:
    with _lock:
        _cache.clear()


register_reset(__name__, ("_cache",), reset_cache_for_tests)
