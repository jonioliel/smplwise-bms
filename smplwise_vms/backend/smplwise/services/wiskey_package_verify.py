"""WISKEY-PKG-2590: the verifier of a signed WisKey package (docs/wiskey/PACKAGE_CONTRACT_v1.md sections 2-4).

STANDALONE on purpose: Python 3.12 standard library + `cryptography` only, no import of the rest of Arx. The add-on service
(services/wiskey_package.py), the developer tool `scripts/wiskey_pkg_verify.py` (WisKey runs it before every delivery) and the reference
builder `scripts/wiskey_pkg_build_example.py` all use THIS file, so the three can never disagree about a rule. WISKEY-BUNDLE-2631: the
rules of the add-on's bundle slot (`scan_bundle_slot`) live here too, for the add-on, `scripts/wiskey_bundle.py` and the release check.

`verify(zip_path, keys=...)` reads the zip once for its structure and once for the content, never extracts anything to disk and never
trusts a declared size: every entry is read in chunks and counted, and the read stops at the contract's limits (a zip bomb ends there).
It returns a `Result` with every finding (level `error` refuses the package, `info` is a remark); `ok` is True only without errors.

A finding carries a closed `code` and a short English `detail`: a path inside the package, a number or a field name - never a key, a
signature, file content, or anything that matched a secret pattern (only the path where it matched).
"""
from __future__ import annotations

import base64
import binascii
import hashlib
import io
import json
import os
import re
import stat
import struct
import zipfile
import zlib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Mapping

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

CONTRACT = "wiskey-package-contract.v1"
FORMAT = 1
DOMAIN = "hikvision_intercom"
MANIFEST_NAME = "wiskey-package.json"
SIG_NAME = "wiskey-package.sig"
COMPONENT_PREFIX = f"custom_components/{DOMAIN}/"
COMPONENT_MANIFEST = COMPONENT_PREFIX + "manifest.json"
CHANNELS = ("lab", "stable")

MAX_ZIP_BYTES = 40 * 1024 * 1024  # contract section 2: 40 MB compressed
MAX_UNCOMPRESSED_BYTES = 120 * 1024 * 1024  # 120 MB uncompressed
MAX_FILES = 5000  # files under custom_components/
MAX_ENTRIES = MAX_FILES + 2  # + the manifest and the signature
MAX_MANIFEST_BYTES = 4 * 1024 * 1024  # 5,000 file rows fit with room to spare
MAX_SIG_BYTES = 512
MAX_PATH_CHARS = 240
CHUNK = 1024 * 1024

# the deterministic build (contract section 2): every entry carries these, so two builds of one commit give the same bytes
FIXED_DATE_TIME = (1980, 1, 1, 0, 0, 0)
FIXED_MODE = 0o100644  # a regular file, rw-r--r--
FIXED_EXTERNAL_ATTR = FIXED_MODE << 16

# what never belongs in a package (contract section 2): build junk, tests, probes, private material, docs, evidence, maps, secrets
BANNED_DIRS = frozenset({"__pycache__", "tests", "test", "probes", "probe", "private", "docs", "evidence", ".git", ".github", ".venv",
                         "node_modules"})
BANNED_NAMES = frozenset({".DS_Store", "Thumbs.db", "desktop.ini", ".gitignore", ".gitattributes"})
BANNED_SUFFIXES = (".pyc", ".pyo", ".map", ".pem", ".key", ".p12", ".pfx", ".jks", ".keystore", ".der", ".crt", ".log", ".zip")
# Lab-only WisKey files (Arx's promise to WisKey, 08.12): a `stable` package that carries any of them is refused
# (`lab_file_in_stable_package`). Matched by path suffix below custom_components/hikvision_intercom/, on whole path segments: the
# path is one of these, or ends with "/" + one of these (`x/client/akuvox_lab.py` matches, `my_akuvox_lab_service.py` does not).
# A `lab` package may carry them (it is refused at a customer site anyway).
LAB_ONLY_FILES = ("akuvox_lab_service.py", "client/akuvox_lab.py", "tools/akuvox_lab_write.py")
TEXT_SUFFIXES = (".py", ".js", ".mjs", ".json", ".yaml", ".yml", ".txt", ".md", ".html", ".htm", ".css", ".svg", ".toml", ".cfg", ".ini")
_RESERVED = {"CON", "PRN", "AUX", "NUL"} | {p + str(i) for p in ("COM", "LPT") for i in range(1, 10)}

# secrets that must never ship (contract section 2): private-network IPv4 addresses, MAC addresses, private keys
_PRIVATE_IPV4 = re.compile(rb"(?<![0-9.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?![0-9])")
_MAC = re.compile(rb"(?<![0-9A-Fa-f:-])(?:[0-9A-Fa-f]{2}([:-]))(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}(?![0-9A-Fa-f:-])")
_PRIVATE_KEY = re.compile(rb"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----")

_SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?"
                     r"(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$")
_HA_VERSION = re.compile(r"^\d{4}\.\d{1,2}\.\d{1,3}(?:(?:b|dev|rc)\d{1,4})?$")
_HEX40 = re.compile(r"^[0-9a-f]{40}$")
_HEX64 = re.compile(r"^[0-9a-f]{64}$")
_KEY_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
_BUILT_AT = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
_REQUIREMENT = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._\-\[\],]*\s*(?:(?:==|>=|<=|~=|!=|>|<)\s*[A-Za-z0-9.*+!_-]+\s*,?\s*)*$")

# the manifest's fields, in the contract's order (the reference builder writes them in this order)
MANIFEST_FIELDS = ("format", "domain", "version", "channel", "git_sha", "git_tag", "built_at", "ha_min", "ha_tested", "arx_min",
                   "bridge_min", "requirements", "rollback_safe_to", "migrations", "changelog", "acceptance", "key_id", "files")
ACCEPTANCE_FIELDS = ("suite", "passed", "failed", "not_run", "report_sha256")


@dataclass(frozen=True)
class Finding:
    level: str  # "error" refuses the package; "info" is a remark
    code: str
    detail: str = ""

    def line(self) -> str:
        return f"{self.level.upper():5} {self.code}" + (f": {self.detail}" if self.detail else "")

    def as_dict(self) -> dict[str, str]:
        return {"level": self.level, "code": self.code, "detail": self.detail}


@dataclass
class Result:
    findings: list[Finding] = field(default_factory=list)
    zip_sha256: str | None = None
    zip_bytes: int = 0
    manifest: dict[str, Any] | None = None  # the parsed package manifest (None when it could not be read)
    manifest_bytes: bytes | None = None
    signature_ok: bool = False
    file_count: int = 0
    total_bytes: int = 0

    @property
    def ok(self) -> bool:
        return not any(f.level == "error" for f in self.findings)

    @property
    def codes(self) -> list[str]:
        return sorted({f.code for f in self.findings if f.level == "error"})

    def error(self, code: str, detail: str = "") -> None:
        self.findings.append(Finding("error", code, detail))

    def info(self, code: str, detail: str = "") -> None:
        self.findings.append(Finding("info", code, detail))

    @property
    def version(self) -> str | None:
        v = (self.manifest or {}).get("version")
        return v if isinstance(v, str) else None

    @property
    def channel(self) -> str | None:
        v = (self.manifest or {}).get("channel")
        return v if v in CHANNELS else None


# ---------------------------------------------------------------- versions

def semver_key(version: Any) -> tuple[Any, ...] | None:
    """A sortable SemVer precedence key (build metadata ignored), None when `version` is not a semantic version. The same order as
    services/wiskey_versions.key (rc.9 < rc.10 < the release)."""
    m = _SEMVER.match(version) if isinstance(version, str) and len(version) <= 64 else None
    if m is None:
        return None
    pre = m.group(4)
    ids = tuple((0, int(p), "") if p.isdigit() else (1, 0, p) for p in pre.split(".")) if pre else ()
    return (int(m.group(1)), int(m.group(2)), int(m.group(3)), 0 if pre else 1, ids)


def semver_compare(a: Any, b: Any) -> int | None:
    ka, kb = semver_key(a), semver_key(b)
    if ka is None or kb is None:
        return None
    return (ka > kb) - (ka < kb)


def file_name_for(version: str) -> str:
    return f"wiskey-ha-{version}.zip"


# ---------------------------------------------------------------- keys

def public_key_from_text(text: str | bytes) -> Ed25519PublicKey:
    """An ed25519 public key from a PEM block, or raw base64 (32 bytes), or base64 of the DER SubjectPublicKeyInfo. ValueError otherwise."""
    raw = text.encode("ascii", "strict") if isinstance(text, str) else bytes(text)
    raw = raw.strip()
    if raw.startswith(b"-----BEGIN"):
        key = serialization.load_pem_public_key(raw)
    else:
        try:
            data = base64.b64decode(b"".join(raw.split()), validate=True)
        except (binascii.Error, ValueError):
            raise ValueError("public_key_not_base64") from None
        key = Ed25519PublicKey.from_public_bytes(data) if len(data) == 32 else serialization.load_der_public_key(data)
    if not isinstance(key, Ed25519PublicKey):
        raise ValueError("public_key_not_ed25519")
    return key


def public_key_b64(key: Ed25519PublicKey) -> str:
    """The raw 32-byte public key as base64 (the form the pinned-key file keeps)."""
    return base64.b64encode(key.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)).decode("ascii")


def _pinned_rows(path: Path) -> dict[str, tuple[Ed25519PublicKey, str | None]]:
    """key_id -> (public key, min_version or None) of every usable row of the pinned-key file (the first usable row of a key_id wins)."""
    try:
        doc = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    rows = doc.get("keys") if isinstance(doc, dict) else None
    out: dict[str, tuple[Ed25519PublicKey, str | None]] = {}
    for row in rows if isinstance(rows, list) else ():
        if not isinstance(row, dict) or row.get("revoked"):
            continue
        kid, pub = row.get("key_id"), row.get("public_key")
        if not isinstance(kid, str) or not _KEY_ID.match(kid) or not isinstance(pub, str) or kid in out:
            continue
        floor = row.get("min_version")
        if floor is not None and semver_key(floor) is None:
            continue  # a floor that cannot be read pins nothing (fail closed: never "no floor")
        try:
            out[kid] = (public_key_from_text(pub), floor)
        except (ValueError, TypeError):
            continue
    return out


def load_pinned_keys(path: Path) -> dict[str, Ed25519PublicKey]:
    """The pinned WisKey signing keys: `{"keys": [{"key_id", "public_key" (raw base64), "min_version"?, ...}]}`. A missing or unreadable
    file, a row that is not a valid ed25519 key, or a row whose `min_version` is set but is not a semantic version, pins nothing (never
    an error that lets a package through)."""
    return {kid: pub for kid, (pub, _) in _pinned_rows(path).items()}


def load_key_floors(path: Path) -> dict[str, str]:
    """SEC-2600-LOW finding 8a: key_id -> `min_version` for the pinned keys whose row sets one. `verify(..., min_versions=)` refuses a
    package signed with that key whose version is below it (`below_min_version`), so an old signed package cannot be replayed onto a
    site that has no WisKey folder yet. A row without `min_version` (or with null) keeps the old behaviour: no floor."""
    return {kid: floor for kid, (_, floor) in _pinned_rows(path).items() if floor is not None}


def sign(private_key: Ed25519PrivateKey, manifest_bytes: bytes) -> bytes:
    """The signature file's bytes: base64 of the ed25519 signature over the exact manifest bytes, one line."""
    return base64.b64encode(private_key.sign(manifest_bytes)) + b"\n"


# ---------------------------------------------------------------- paths

def _path_problem(name: str) -> str | None:
    """Why an entry name is unsafe (None when it is a clean relative POSIX path)."""
    if not name or len(name) > MAX_PATH_CHARS:
        return "path_unsafe"
    if "\\" in name or name.startswith("/") or re.match(r"^[A-Za-z]:", name) or "\x00" in name:
        return "path_unsafe"
    parts = name.split("/")
    for part in parts:
        if part in ("", ".", ".."):
            return "path_unsafe"
        if any(ord(c) < 32 or ord(c) == 127 or c in ':*?"<>|' for c in part) or part[-1] in ". " or part.split(".", 1)[0].upper() in _RESERVED:
            return "path_unsafe"
    return None


def _banned(name: str) -> bool:
    parts = name.split("/")
    base = parts[-1]
    if any(p in BANNED_DIRS for p in parts[:-1]) or base in BANNED_NAMES or base == "__pycache__":
        return True
    if base == ".env" or base.startswith(".env.") or base.lower().endswith(BANNED_SUFFIXES):
        return True
    return False


def _entry_mode(info: zipfile.ZipInfo) -> int:
    return (info.external_attr >> 16) & 0xFFFF


# ---------------------------------------------------------------- the manifest

def _strict_json(data: bytes) -> Any:
    def pairs(items: list[tuple[str, Any]]) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for k, v in items:
            if k in out:
                raise ValueError("duplicate_key")
            out[k] = v
        return out

    def constant(_: str) -> Any:
        raise ValueError("not_a_number")

    return json.loads(data.decode("utf-8", "strict"), object_pairs_hook=pairs, parse_constant=constant)


def _is_int(v: Any) -> bool:
    return type(v) is int


def _text(v: Any, n: int, *, empty: bool = False) -> bool:
    return isinstance(v, str) and (empty or bool(v.strip())) and len(v) <= n


def check_manifest_schema(m: Any, r: Result) -> None:
    """Contract section 3: the exact fields and their forms. Every problem is one `manifest_field` finding naming the field."""
    if not isinstance(m, dict):
        r.error("manifest_invalid", "not a JSON object")
        return
    missing = [k for k in MANIFEST_FIELDS if k not in m]
    unknown = sorted(k for k in m if k not in MANIFEST_FIELDS)
    for k in missing:
        r.error("manifest_field", f"{k}: missing")
    for k in unknown:
        r.error("manifest_field", f"{k[:40]}: not in contract v1")

    def bad(name: str, why: str) -> None:
        r.error("manifest_field", f"{name}: {why}")

    if "format" in m and not (_is_int(m["format"]) and m["format"] == FORMAT):
        bad("format", f"must be {FORMAT}")
    if "domain" in m and m["domain"] != DOMAIN:
        r.error("domain_mismatch", f"package domain is not {DOMAIN}")
    if "version" in m and semver_key(m["version"]) is None:
        bad("version", "not a semantic version")
    if "channel" in m and m["channel"] not in CHANNELS:
        bad("channel", "must be lab or stable")
    if "git_sha" in m and not (isinstance(m["git_sha"], str) and _HEX40.match(m["git_sha"])):
        bad("git_sha", "must be 40 lowercase hex characters")
    if "git_tag" in m and not _text(m["git_tag"], 128):
        bad("git_tag", "must be a non-empty text")
    if "built_at" in m and not (isinstance(m["built_at"], str) and _BUILT_AT.match(m["built_at"])):
        bad("built_at", "must be YYYY-MM-DDTHH:MM:SSZ")
    if "ha_min" in m and not (isinstance(m["ha_min"], str) and _HA_VERSION.match(m["ha_min"])):
        bad("ha_min", "must be a Home Assistant version (2026.11.0)")
    if "ha_tested" in m:
        v = m["ha_tested"]
        if not (isinstance(v, list) and 0 < len(v) <= 32 and all(isinstance(x, str) and _HA_VERSION.match(x) for x in v)):
            bad("ha_tested", "must be a non-empty list of Home Assistant versions")
    for name in ("arx_min", "bridge_min"):
        if name in m and semver_key(m[name]) is None:
            bad(name, "not a semantic version")
    if "requirements" in m:
        v = m["requirements"]
        if not (isinstance(v, list) and len(v) <= 64 and all(isinstance(x, str) and len(x) <= 200 and _REQUIREMENT.match(x) for x in v)):
            bad("requirements", "must be a list of requirement texts")
    if "rollback_safe_to" in m:
        v = m["rollback_safe_to"]
        if not (v == "" or semver_key(v) is not None):
            bad("rollback_safe_to", "must be empty or a semantic version")
        elif v and semver_key(m.get("version")) is not None and semver_compare(v, m["version"]) == 1:
            bad("rollback_safe_to", "is newer than the package version")
    if "migrations" in m and not _text(m["migrations"], 1000):
        bad("migrations", "must be a non-empty text ('none' when there is none)")
    if "changelog" in m:
        v = m["changelog"]
        if not (isinstance(v, dict) and set(v) == {"he", "en"} and _text(v.get("he"), 20000) and _text(v.get("en"), 20000)):
            bad("changelog", "must be {he, en}, both non-empty")
    if "acceptance" in m:
        v = m["acceptance"]
        if not (isinstance(v, dict) and set(v) == set(ACCEPTANCE_FIELDS)):
            bad("acceptance", f"must have exactly {', '.join(ACCEPTANCE_FIELDS)}")
        else:
            if not _text(v["suite"], 200):
                bad("acceptance.suite", "must be a non-empty text")
            for k in ("passed", "failed", "not_run"):
                if not (_is_int(v[k]) and 0 <= v[k] <= 10**7):
                    bad(f"acceptance.{k}", "must be a whole number >= 0")
            if not (isinstance(v["report_sha256"], str) and _HEX64.match(v["report_sha256"])):
                bad("acceptance.report_sha256", "must be 64 lowercase hex characters")
            if _is_int(v["failed"]) and v["failed"] > 0:
                r.error("acceptance_failed", f"{v['failed']} failed test{'' if v['failed'] == 1 else 's'}")
            if _is_int(v["passed"]) and v["passed"] == 0:
                r.error("acceptance_empty", "no passed tests reported")
            if _is_int(v["not_run"]) and v["not_run"] > 0:
                r.info("acceptance_not_run", f"{v['not_run']} test{'' if v['not_run'] == 1 else 's'} reported as not run")
    if "key_id" in m and not (isinstance(m["key_id"], str) and _KEY_ID.match(m["key_id"])):
        bad("key_id", "must match [A-Za-z0-9._-], at most 64 characters")
    if "files" in m:
        v = m["files"]
        if not isinstance(v, list) or len(v) > MAX_FILES:
            bad("files", f"must be a list of at most {MAX_FILES} rows")
        else:
            for i, row in enumerate(v):
                if not (isinstance(row, dict) and set(row) == {"path", "sha256", "size"} and isinstance(row["path"], str)
                        and isinstance(row["sha256"], str) and _HEX64.match(row["sha256"]) and _is_int(row["size"]) and row["size"] >= 0):
                    bad("files", f"row {i} must be {{path, sha256 (64 lowercase hex), size}}")
                    break


# ---------------------------------------------------------------- verify

def verify(zip_path: str | os.PathLike[str], *, keys: Mapping[str, Ed25519PublicKey], file_name: str | None = None,
           site_is_lab: bool | None = None, scan_secrets: bool = True, min_versions: Mapping[str, str] | None = None) -> Result:
    """Every rule of contract sections 2-4 on one package file. `keys`: key_id -> pinned public key. `file_name`: the delivered name
    (checked against `wiskey-ha-<version>.zip` when given). `site_is_lab`: None = not known here (the developer tool), False = a
    customer site (a `lab` package is refused), True = the lab. `min_versions`: key_id -> the lowest version that key may still deliver
    (`load_key_floors`; a key without one has no floor)."""
    r = Result()
    p = Path(zip_path)
    try:
        st = p.stat()
    except OSError:
        r.error("zip_unreadable", "the file cannot be read")
        return r
    r.zip_bytes = st.st_size
    if not stat.S_ISREG(st.st_mode):
        r.error("zip_unreadable", "not a regular file")
        return r
    if st.st_size > MAX_ZIP_BYTES:
        r.error("zip_too_large", f"{st.st_size} bytes, limit {MAX_ZIP_BYTES}")
        return r
    with p.open("rb") as fh:
        data = fh.read(MAX_ZIP_BYTES + 1)
    if len(data) > MAX_ZIP_BYTES:
        r.error("zip_too_large", f"limit {MAX_ZIP_BYTES}")
        return r
    r.zip_sha256 = hashlib.sha256(data).hexdigest()
    entries = directory_entries(data)  # SEC-2600-LOW finding 8b: before ZipFile() builds one ZipInfo per directory entry
    if entries is not None and entries > MAX_ENTRIES:
        r.error("too_many_files", f"{entries} entries in the zip directory, limit {MAX_ENTRIES}")
        return r
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except (zipfile.BadZipFile, zipfile.LargeZipFile, ValueError, OSError):
        r.error("zip_invalid", "not a readable zip file")
        return r
    with zf:
        _verify_open(zf, r, keys=keys, file_name=file_name, site_is_lab=site_is_lab, scan_secrets=scan_secrets,
                     min_versions=min_versions or {})
    return r


# ---------------------------------------------------------------- WISKEY-BUNDLE-2631: the add-on's bundle slot

# The slot `smplwise_vms/wiskey_bundled/` (in the image `/app/wiskey_bundled/`) holds NOTHING but the notice, or the notice plus exactly
# one signed `stable` package and its checksum line. The add-on (services/wiskey_package.py), the lead's tool (scripts/wiskey_bundle.py)
# and the release check (scripts/release_check.py) all scan it with `scan_bundle_slot`; the package itself is judged by the caller's
# `verify_package` - always `verify` above with the PINNED keys (plus the add-on's own minimums), never a second verifier.
BUNDLE_NOTICE = "NOTICE.txt"
BUNDLE_CHECKSUMS = "CHECKSUMS.sha256"
BUNDLE_CHECKSUMS_MAX = 4096
_BUNDLE_ZIP = re.compile(r"^wiskey-ha-[0-9A-Za-z.+-]{1,64}\.zip$")
_CHECKSUM_LINE = re.compile(r"^([0-9A-Fa-f]{64}) [ *](\S(?:.*\S)?)$")


@dataclass
class BundleScan:
    """What the bundle slot holds. `state`: `none` (no package: the notice only, or no slot at all), `package` (exactly one signed
    `stable` package that passed every rule) or `invalid` (anything else; `findings` + the package verdict say why). `files`: the
    package file names found; `result`: the verdict of the one package (None with zero or several)."""
    state: str
    files: list[str] = field(default_factory=list)
    findings: list[Finding] = field(default_factory=list)
    result: Result | None = None

    @property
    def file(self) -> str | None:
        return self.files[0] if len(self.files) == 1 else None

    @property
    def version(self) -> str | None:
        return self.result.version if self.result is not None else None

    @property
    def channel(self) -> str | None:
        return self.result.channel if self.result is not None else None

    @property
    def errors(self) -> list[Finding]:
        own = [f for f in self.findings if f.level == "error"]
        return own + ([f for f in self.result.findings if f.level == "error"] if self.result is not None else [])

    @property
    def codes(self) -> list[str]:
        return sorted({f.code for f in self.errors})


def parse_checksums(data: bytes, *, strict: bool = True) -> dict[str, str] | None:
    """`<sha256 hex>  <name>` lines (the `sha256sum` text or `*` binary mark; empty lines skipped) -> {name: lower-case hex}. None when a
    line does not read or a name repeats. `strict` (the slot's own file): plain file names only, no folder part."""
    try:
        text = data.decode("ascii")
    except UnicodeDecodeError:
        return None
    out: dict[str, str] = {}
    for line in text.splitlines():
        if not line.strip():
            continue
        m = _CHECKSUM_LINE.match(line)
        if m is None:
            return None
        name = m.group(2)
        if name in out or (strict and ("/" in name or "\\" in name)):
            return None
        out[name] = m.group(1).lower()
    return out


def scan_bundle_slot(slot: str | os.PathLike[str] | None, *, verify_package: Any) -> BundleScan:
    """Every rule of the bundle slot. `verify_package(path, file_name) -> Result` judges the one package (the caller passes `verify` with
    the pinned keys and floors, the add-on adds its own minimums). The slot rules on top of the package's own:
    - only `NOTICE.txt`, `CHECKSUMS.sha256` and `wiskey-ha-<version>.zip` as plain files (`bundle_unexpected_entry`: anything else,
      a folder, a link);
    - at most one package (`bundle_multiple_packages`);
    - a package comes with `CHECKSUMS.sha256` holding exactly its one line (`bundle_checksums_missing`, `bundle_checksums_invalid`),
      whose sha256 is the file's (`bundle_checksum_mismatch`); a checksum file without a package is `bundle_checksums_without_package`;
    - the package is a `stable` one, at every site, the lab included (`bundle_not_stable`)."""
    if slot is None:
        return BundleScan("none")
    d = Path(slot)
    if not d.is_dir():
        return BundleScan("none")
    s = BundleScan("none")
    checksums: Path | None = None
    try:
        entries = sorted(os.scandir(d), key=lambda e: e.name)
    except OSError:
        s.findings.append(Finding("error", "bundle_unreadable", "the slot cannot be listed"))
        s.state = "invalid"
        return s
    for e in entries:
        try:
            plain = e.is_file(follow_symlinks=False)
        except OSError:
            plain = False
        if plain and e.name == BUNDLE_NOTICE:
            continue
        if plain and e.name == BUNDLE_CHECKSUMS:
            checksums = Path(e.path)
            continue
        if plain and _BUNDLE_ZIP.match(e.name):
            s.files.append(e.name)
            continue
        s.findings.append(Finding("error", "bundle_unexpected_entry", e.name[:MAX_PATH_CHARS]))
    if len(s.files) > 1:
        s.findings.append(Finding("error", "bundle_multiple_packages", f"{len(s.files)} packages, one allowed"))
    elif not s.files and checksums is not None:
        s.findings.append(Finding("error", "bundle_checksums_without_package", BUNDLE_CHECKSUMS))
    elif s.files:
        name = s.files[0]
        s.result = verify_package(d / name, name)
        if checksums is None:
            s.findings.append(Finding("error", "bundle_checksums_missing", BUNDLE_CHECKSUMS))
        else:
            try:
                with checksums.open("rb") as fh:
                    raw = fh.read(BUNDLE_CHECKSUMS_MAX + 1)
            except OSError:
                raw = b""
            rows = parse_checksums(raw) if 0 < len(raw) <= BUNDLE_CHECKSUMS_MAX else None
            if rows is None or set(rows) != {name}:
                s.findings.append(Finding("error", "bundle_checksums_invalid", f"one line for {name} expected"))
            elif s.result.zip_sha256 is not None and rows[name] != s.result.zip_sha256:
                s.findings.append(Finding("error", "bundle_checksum_mismatch", name))
        channel = (s.result.manifest or {}).get("channel")
        if s.result.manifest is not None and channel != "stable":
            s.findings.append(Finding("error", "bundle_not_stable", str(channel)[:16]))
    if s.errors:
        s.state = "invalid"
    elif s.files:
        s.state = "package"
    return s


_EOCD = struct.Struct("<4s4H2LH")  # the end-of-central-directory record (22 bytes)
_EOCD64_LOCATOR = struct.Struct("<4sLQL")  # the Zip64 end-of-central-directory locator (20 bytes)
_EOCD64 = struct.Struct("<4sQ2H2L4Q")  # the Zip64 end-of-central-directory record (56 bytes, no extensible data)
_SIG_EOCD, _SIG_EOCD64_LOCATOR, _SIG_EOCD64, _SIG_CENTRAL = b"PK\x05\x06", b"PK\x06\x07", b"PK\x06\x06", b"PK\x01\x02"


def directory_entries(data: bytes) -> int | None:
    """SEC-2600-LOW finding 8b: an upper bound of the central-directory entries `zipfile.ZipFile(data)` would build, read from the bytes
    WITHOUT parsing the directory: the end record's two entry counts (the Zip64 record's when there is one, found the way zipfile finds
    it), and the number of central-directory signatures inside the region zipfile will walk (zipfile walks that region by its byte size,
    not by the count, so a small count in front of a huge directory is caught too). None when there is no end record (zipfile refuses
    such a file itself). A C-speed scan: a 38 MB directory of 750,000 entries is counted in milliseconds."""
    size = len(data)
    if size >= _EOCD.size and data[-_EOCD.size:-_EOCD.size + 4] == _SIG_EOCD and data[-2:] == b"\x00\x00":
        pos = size - _EOCD.size
    else:
        pos = data.rfind(_SIG_EOCD, max(size - 0xFFFF - _EOCD.size, 0))
        if pos < 0 or pos + _EOCD.size > size:
            return None
    _, _, _, on_disk, total, size_cd, _, _ = _EOCD.unpack_from(data, pos)
    counts = [on_disk, total]
    start_dir = pos - size_cd
    loc = pos - _EOCD64_LOCATOR.size
    if loc >= 0 and data[loc:loc + 4] == _SIG_EOCD64_LOCATOR:
        rec = loc - _EOCD64.size
        if rec >= 0 and data[rec:rec + 4] == _SIG_EOCD64:
            _, _, _, _, _, _, on_disk64, total64, size_cd64, _ = _EOCD64.unpack_from(data, rec)
            counts = [on_disk64, total64]  # as zipfile does: the classic fields are then placeholders (0xFFFF)
            start_dir = rec - size_cd64
            size_cd = size_cd64
    signatures = data.count(_SIG_CENTRAL, start_dir, start_dir + size_cd) if start_dir >= 0 else 0
    return max(*counts, signatures)


def _verify_open(zf: zipfile.ZipFile, r: Result, *, keys: Mapping[str, Ed25519PublicKey], file_name: str | None, site_is_lab: bool | None,
                 scan_secrets: bool, min_versions: Mapping[str, str]) -> None:
    infos = zf.infolist()
    if len(infos) > MAX_ENTRIES:
        r.error("too_many_files", f"{len(infos)} entries, limit {MAX_ENTRIES}")
        return
    names: list[str] = []
    seen: set[str] = set()
    folded: set[str] = set()
    declared = 0
    structural = False
    for info in infos:
        name = info.filename
        if "\\" in getattr(info, "orig_filename", name):
            name = info.orig_filename  # zipfile turns a backslash into "/" on Windows only; the add-on (Linux) would not
        shown = name[:MAX_PATH_CHARS] if name.isprintable() else repr(name)[:MAX_PATH_CHARS]
        problem = _path_problem(name.rstrip("/")) if name.endswith("/") else _path_problem(name)
        if problem:
            r.error(problem, shown)
            structural = True
            continue
        if name in seen or name.casefold() in folded:
            r.error("duplicate_path", shown)
            structural = True
            continue
        seen.add(name)
        folded.add(name.casefold())
        mode = _entry_mode(info)
        ftype = stat.S_IFMT(mode)
        if info.is_dir() or name.endswith("/") or ftype == stat.S_IFDIR:
            r.error("directory_entry", shown)
            structural = True
            continue
        if ftype == stat.S_IFLNK:
            r.error("symlink", shown)
            structural = True
            continue
        if ftype not in (0, stat.S_IFREG):
            r.error("not_regular_file", shown)
            structural = True
            continue
        if info.flag_bits & 0x1:
            r.error("encrypted_entry", shown)
            structural = True
            continue
        if info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
            r.error("compression_unsupported", shown)
            structural = True
            continue
        if name not in (MANIFEST_NAME, SIG_NAME) and not (name.startswith(COMPONENT_PREFIX) and len(name) > len(COMPONENT_PREFIX)):
            r.error("path_not_allowed", shown)
            structural = True
            continue
        if _banned(name):
            r.error("forbidden_file", shown)
            structural = True
            continue
        # the deterministic build (contract section 2)
        if info.compress_type != zipfile.ZIP_DEFLATED:
            r.error("not_deterministic", f"{shown}: not deflate")
        if tuple(info.date_time) != FIXED_DATE_TIME:
            r.error("not_deterministic", f"{shown}: timestamp is not 1980-01-01 00:00:00")
        if mode != FIXED_MODE:
            r.error("not_deterministic", f"{shown}: permissions are not 0644")
        declared += max(0, info.file_size)
        names.append(name)
    if names != sorted(names):
        r.error("not_deterministic", "entries are not sorted by path")
    component = [n for n in names if n.startswith(COMPONENT_PREFIX)]
    r.file_count = len(component)
    if len(component) > MAX_FILES:
        r.error("too_many_files", f"{len(component)} files, limit {MAX_FILES}")
        structural = True
    if declared > MAX_UNCOMPRESSED_BYTES:
        r.error("too_large_uncompressed", f"{declared} bytes declared, limit {MAX_UNCOMPRESSED_BYTES}")
        structural = True
    if structural:
        return

    by_name = {i.filename: i for i in infos}
    budget = [MAX_UNCOMPRESSED_BYTES]

    def read(name: str, limit: int) -> tuple[bytes | None, str, int]:
        """(content or None when too large, sha256, real size): chunked, the declared size is never trusted."""
        info = by_name[name]
        h = hashlib.sha256()
        size = 0
        keep = bytearray()
        too_big = False
        try:
            with zf.open(info) as fh:
                while True:
                    chunk = fh.read(CHUNK)
                    if not chunk:
                        break
                    size += len(chunk)
                    budget[0] -= len(chunk)
                    if budget[0] < 0:
                        raise _TooLarge()
                    h.update(chunk)
                    if not too_big:
                        if len(keep) + len(chunk) > limit:
                            too_big = True
                            keep = bytearray()
                        else:
                            keep += chunk
        except _TooLarge:
            raise
        except (zipfile.BadZipFile, zlib.error, EOFError, OSError, NotImplementedError, RuntimeError, ValueError):
            raise _Corrupt(name) from None
        return (None if too_big else bytes(keep)), h.hexdigest(), size

    real: dict[str, tuple[str, int]] = {}
    contents: dict[str, bytes] = {}
    try:
        manifest_bytes = sig_bytes = None
        if MANIFEST_NAME in by_name:
            manifest_bytes, _, _ = read(MANIFEST_NAME, MAX_MANIFEST_BYTES)
            if manifest_bytes is None:
                r.error("manifest_too_large", f"limit {MAX_MANIFEST_BYTES} bytes")
        else:
            r.error("manifest_missing", MANIFEST_NAME)
        if SIG_NAME in by_name:
            sig_bytes, _, _ = read(SIG_NAME, MAX_SIG_BYTES)
            if sig_bytes is None:
                r.error("signature_invalid_format", "the signature file is too large")
        else:
            r.error("signature_missing", SIG_NAME)
        for name in component:
            keep_limit = 2 * 1024 * 1024 if (name == COMPONENT_MANIFEST or (scan_secrets and name.lower().endswith(TEXT_SUFFIXES))) else 0
            content, digest, size = read(name, keep_limit)
            real[name] = (digest, size)
            r.total_bytes += size
            if content is not None and keep_limit:
                contents[name] = content
    except _TooLarge:
        r.error("too_large_uncompressed", f"more than {MAX_UNCOMPRESSED_BYTES} bytes when read")
        return
    except _Corrupt as exc:
        r.error("zip_entry_corrupt", str(exc.args[0])[:MAX_PATH_CHARS])
        return

    # the package manifest
    manifest: Any = None
    if manifest_bytes is not None:
        try:
            manifest = _strict_json(manifest_bytes)
        except (ValueError, UnicodeDecodeError, RecursionError):
            r.error("manifest_invalid", "not strict UTF-8 JSON (or a repeated key)")
        else:
            r.manifest_bytes = manifest_bytes
            check_manifest_schema(manifest, r)
            if isinstance(manifest, dict):
                r.manifest = manifest

    # the signature over the exact manifest bytes, with the pinned key of its key_id
    m = r.manifest or {}
    if sig_bytes is not None and manifest_bytes is not None:
        sig = _signature(sig_bytes)
        kid = m.get("key_id")
        if sig is None:
            r.error("signature_invalid_format", "must be one line of base64 (64 bytes)")
        elif not isinstance(kid, str) or kid not in keys:
            r.error("unknown_key_id", str(kid)[:64] if isinstance(kid, str) else "missing")
        else:
            try:
                keys[kid].verify(sig, manifest_bytes)
                r.signature_ok = True
            except InvalidSignature:
                r.error("signature_bad", "the signature does not match the manifest and the pinned key")
            # SEC-2600-LOW finding 8a: the key's version floor (a replay of an old package signed with a still-pinned key)
            floor = min_versions.get(kid)
            if r.signature_ok and floor is not None and semver_compare(m.get("version"), floor) in (None, -1):
                r.error("below_min_version", f"below {str(floor)[:64]}, the lowest version key {kid} may deliver")

    # files: exactly the zip content, with sha256 and size
    rows = m.get("files") if isinstance(m.get("files"), list) else None
    if rows is not None and all(isinstance(x, dict) and isinstance(x.get("path"), str) for x in rows):
        listed: dict[str, dict[str, Any]] = {}
        order = [x["path"] for x in rows]
        if order != sorted(order):
            r.error("files_not_sorted", "the files list is not sorted by path")
        for row in rows:
            path = row["path"]
            if path in listed:
                r.error("files_duplicate", path[:MAX_PATH_CHARS])
                continue
            listed[path] = row
            if not path.startswith(COMPONENT_PREFIX) or _path_problem(path):
                r.error("path_not_allowed", f"files list: {path[:MAX_PATH_CHARS]}")
        for path in sorted(set(listed) - set(real)):
            r.error("file_missing", path[:MAX_PATH_CHARS])
        for path in sorted(set(real) - set(listed)):
            r.error("file_extra", path[:MAX_PATH_CHARS])
        for path in sorted(set(real) & set(listed)):
            digest, size = real[path]
            row = listed[path]
            if row.get("size") != size:
                r.error("size_mismatch", path[:MAX_PATH_CHARS])
            if row.get("sha256") != digest:
                r.error("hash_mismatch", path[:MAX_PATH_CHARS])

    # the integration's own manifest.json: domain, version and requirements
    if COMPONENT_MANIFEST not in real:
        r.error("component_manifest_missing", COMPONENT_MANIFEST)
    elif COMPONENT_MANIFEST not in contents:
        r.error("component_manifest_invalid", "too large")
    else:
        try:
            cm = _strict_json(contents[COMPONENT_MANIFEST])
        except (ValueError, UnicodeDecodeError, RecursionError):
            cm = None
        if not isinstance(cm, dict):
            r.error("component_manifest_invalid", "not a JSON object")
        else:
            if cm.get("domain") != DOMAIN:
                r.error("domain_mismatch", "the integration's manifest.json domain is not " + DOMAIN)
            if "version" in m and cm.get("version") != m.get("version"):
                r.error("version_mismatch", "package version differs from the integration's manifest.json version")
            if "requirements" in m and cm.get("requirements", []) != m.get("requirements"):
                r.error("requirements_mismatch", "package requirements differ from the integration's manifest.json requirements")

    # secrets: private-network addresses, MAC addresses, private keys (the path only, never the match)
    if scan_secrets:
        for path in sorted(contents):
            body = contents[path]
            if _PRIVATE_IPV4.search(body) or _MAC.search(body) or _PRIVATE_KEY.search(body):
                r.error("secret_pattern", path[:MAX_PATH_CHARS])

    # channel and file name
    version = r.version
    channel = m.get("channel")
    if channel == "lab" and site_is_lab is False:
        r.error("lab_package_at_customer_site", "a lab package is refused at a site that is not marked as lab")
    elif channel in CHANNELS and site_is_lab is None:
        r.info("channel", str(channel))
    if channel == "stable":
        listed_paths = {x["path"] for x in rows if isinstance(x, dict) and isinstance(x.get("path"), str)} if rows is not None else set()
        for path in sorted(set(component) | listed_paths):
            if is_lab_only_file(path):
                r.error("lab_file_in_stable_package", path[:MAX_PATH_CHARS])
    if file_name is not None and version and semver_key(version) is not None and file_name != file_name_for(version):
        r.error("file_name_mismatch", f"expected {file_name_for(version)}")


def is_lab_only_file(path: str) -> bool:
    """A path of the package (custom_components/hikvision_intercom/...) that is one of LAB_ONLY_FILES, matched on whole segments."""
    if not path.startswith(COMPONENT_PREFIX):
        return False
    rel = path[len(COMPONENT_PREFIX):]
    return any(rel == s or rel.endswith("/" + s) for s in LAB_ONLY_FILES)


def _signature(raw: bytes) -> bytes | None:
    text = raw[:-1] if raw.endswith(b"\n") else raw
    if not text or b"\n" in text or b"\r" in text or b" " in text:
        return None
    try:
        sig = base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError):
        return None
    return sig if len(sig) == 64 else None


class _TooLarge(Exception):
    pass


class _Corrupt(Exception):
    pass


# ---------------------------------------------------------------- extraction (after a successful verify)

def extract_component(zip_path: str | os.PathLike[str], dest: Path, manifest: Mapping[str, Any], *,
                      on_file: Any = None) -> int:
    """Write the files of `custom_components/hikvision_intercom/` into `dest` (a new, empty directory) and check each one against the
    VERIFIED manifest while writing (size and sha256; a total budget). Raises ValueError with a closed code on any difference. Returns
    the number of files. `on_file(index, path)` is a test seam (called before each file is written)."""
    rows = {row["path"]: row for row in manifest["files"]}
    budget = MAX_UNCOMPRESSED_BYTES
    dest = Path(dest)
    dest.mkdir(parents=False, exist_ok=False)
    root = dest.resolve()
    n = 0
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            name = info.filename
            if name in (MANIFEST_NAME, SIG_NAME):
                continue
            row = rows.get(name)
            if row is None or not name.startswith(COMPONENT_PREFIX) or _path_problem(name):
                raise ValueError("file_extra")
            rel = name[len(COMPONENT_PREFIX):]
            out = (dest / rel)
            if root not in out.resolve().parents:
                raise ValueError("path_unsafe")
            if on_file is not None:
                on_file(n, name)
            out.parent.mkdir(parents=True, exist_ok=True)
            h = hashlib.sha256()
            size = 0
            with zf.open(info) as src, open(out, "xb") as dst:
                while True:
                    chunk = src.read(CHUNK)
                    if not chunk:
                        break
                    size += len(chunk)
                    budget -= len(chunk)
                    if budget < 0 or size > row["size"]:
                        raise ValueError("size_mismatch")
                    h.update(chunk)
                    dst.write(chunk)
            if size != row["size"] or h.hexdigest() != row["sha256"]:
                raise ValueError("hash_mismatch")
            n += 1
    if n != len(rows):
        raise ValueError("file_missing")
    return n


# ---------------------------------------------------------------- the deterministic build (reference for WisKey's own builder)

def _walk_component(src: Path) -> list[tuple[str, bytes]]:
    """(relative POSIX path, bytes) of every file of the integration folder, sorted; build junk (`__pycache__`, `*.pyc`, `.DS_Store`) is
    left out, a link or a special file refuses the build."""
    out: list[tuple[str, bytes]] = []
    for root, dirs, files in os.walk(src, followlinks=False):
        dirs[:] = sorted(d for d in dirs if d != "__pycache__")
        for d in dirs:
            if os.path.islink(os.path.join(root, d)):
                raise ValueError(f"symlink: {os.path.relpath(os.path.join(root, d), src)}")
        for f in sorted(files):
            full = os.path.join(root, f)
            if f.endswith((".pyc", ".pyo")) or f == ".DS_Store":
                continue
            mode = os.lstat(full).st_mode
            if stat.S_ISLNK(mode) or not stat.S_ISREG(mode):
                raise ValueError(f"not a regular file: {os.path.relpath(full, src)}")
            rel = Path(os.path.relpath(full, src)).as_posix()
            out.append((rel, Path(full).read_bytes()))
    return sorted(out)


def manifest_bytes_of(manifest: Mapping[str, Any]) -> bytes:
    """The canonical bytes of a package manifest: the contract's field order, UTF-8, two-space indent, one final newline."""
    ordered = {k: manifest[k] for k in MANIFEST_FIELDS if k in manifest}
    return (json.dumps(ordered, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def build_package(src: Path, meta: Mapping[str, Any], private_key: Ed25519PrivateKey) -> tuple[str, bytes]:
    """(file name, zip bytes) of a deterministic package of the integration folder `src` (the folder that holds manifest.json).
    `meta` gives the fields that are not derived (channel, git_sha, git_tag, built_at, ha_min, ha_tested, arx_min, bridge_min,
    rollback_safe_to, migrations, changelog, acceptance, key_id); format, domain, version, requirements and files are derived."""
    src = Path(src)
    cm = json.loads((src / "manifest.json").read_text(encoding="utf-8"))
    files = _walk_component(src)
    manifest: dict[str, Any] = {
        "format": FORMAT,
        "domain": cm.get("domain"),
        "version": cm.get("version"),
        "channel": meta["channel"],
        "git_sha": meta["git_sha"],
        "git_tag": meta["git_tag"],
        "built_at": meta["built_at"],
        "ha_min": meta["ha_min"],
        "ha_tested": list(meta["ha_tested"]),
        "arx_min": meta["arx_min"],
        "bridge_min": meta["bridge_min"],
        "requirements": list(cm.get("requirements", [])),
        "rollback_safe_to": meta["rollback_safe_to"],
        "migrations": meta["migrations"],
        "changelog": {"he": meta["changelog"]["he"], "en": meta["changelog"]["en"]},
        "acceptance": {k: meta["acceptance"][k] for k in ACCEPTANCE_FIELDS},
        "key_id": meta["key_id"],
        "files": [{"path": COMPONENT_PREFIX + rel, "sha256": hashlib.sha256(body).hexdigest(), "size": len(body)} for rel, body in files],
    }
    mbytes = manifest_bytes_of(manifest)
    entries = [(COMPONENT_PREFIX + rel, body) for rel, body in files] + [(MANIFEST_NAME, mbytes), (SIG_NAME, sign(private_key, mbytes))]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, body in sorted(entries):
            zi = zipfile.ZipInfo(name, date_time=FIXED_DATE_TIME)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.create_system = 3  # unix: the mode bits below mean the same on every builder
            zi.external_attr = FIXED_EXTERNAL_ATTR
            zf.writestr(zi, body, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    return file_name_for(str(manifest["version"])), buf.getvalue()
