#!/usr/bin/env python3
"""Stage the signed release APK into the add-on build context (owner decision 2026-10-06).

    python scripts/stage_apk.py <signed.apk> --version 2.1.2 [--application-id com.smplwise.arx.app]
    python scripts/stage_apk.py --clear

Verifies the file, then writes smplwise_vms/downloads/SmplWiseArx.apk and SmplWiseArx.apk.json (version, applicationId,
sha256). The Dockerfile copies that folder into the image at /app/downloads; the add-on serves it at the login screen.
Both files are gitignored - NEVER commit an APK, keystore or signing key.
Checks: valid zip, AndroidManifest.xml carrying the application id, a v1 signature block or a v2+ signing block, size cap
200 MB; `apksigner verify --print-certs` must pass and report exactly the pinned release certificate (`EXPECTED_CERT_SHA256`,
the key of app 2.1.1 and later), never the Android debug one; and `--version` must equal the APK's own versionName
(ANDROID-DEFAULT-URL-2610, review M3). Overrides, each explicit and loud: `--allow-cert <sha256>` pins another certificate
(a deliberate key change), `--allow-unverified-signature` stages without apksigner (never for a release).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import struct
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "smplwise_vms" / "downloads"
APP_ID = "com.smplwise.arx.app"
MAX = 200 * 1024 * 1024
VERSION_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._+\- ]{0,31}$")
# The release signing certificate of the Android app from 2.1.1 on, 2.1.2 included (DN CN=SmplWise Arx, O=SmplWise;
# docs/changes/ANDROID-211.md, ANDROID-212.md).
# A different certificate means every phone must uninstall again (Android updates only over the same key), so it is refused.
EXPECTED_CERT_SHA256 = "9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925"
_CERT_RE = re.compile(r"certificate SHA-256 digest:\s*([0-9A-Fa-f:]+)")
_HEX64 = re.compile(r"^[0-9a-f]{64}$")


def normalize_digest(raw: str) -> str:
    return raw.replace(":", "").strip().lower()


def cert_digests(apksigner_output: str) -> list[str]:
    """The SHA-256 digests of the signer certificates in `apksigner verify --print-certs` output (lower-case hex, no colons)."""
    return [normalize_digest(m) for m in _CERT_RE.findall(apksigner_output)]


# ---- the binary AndroidManifest.xml (AXML): just enough to read <manifest android:versionName> ------------------------------

_RES_XML = 0x0003
_RES_STRING_POOL = 0x0001
_RES_XML_START_ELEMENT = 0x0102
_UTF8_FLAG = 0x100
_TYPE_STRING = 0x03
_NO_INDEX = 0xFFFFFFFF


def _string_pool(buf: bytes, off: int) -> list[str]:
    _t, hsize, _size, count, _styles, flags, strings_start, _styles_start = struct.unpack_from("<HHIIIIII", buf, off)
    offsets = struct.unpack_from(f"<{count}I", buf, off + hsize)
    base = off + strings_start
    out: list[str] = []
    for o in offsets:
        p = base + o
        if flags & _UTF8_FLAG:
            n = buf[p]
            p += 2 if n & 0x80 else 1  # length in characters (1 or 2 bytes)
            n = buf[p]
            if n & 0x80:
                n = ((n & 0x7F) << 8) | buf[p + 1]
                p += 2
            else:
                p += 1
            out.append(buf[p:p + n].decode("utf-8", "replace"))
        else:
            n = struct.unpack_from("<H", buf, p)[0]
            p += 2
            if n & 0x8000:
                n = ((n & 0x7FFF) << 16) | struct.unpack_from("<H", buf, p)[0]
                p += 2
            out.append(buf[p:p + 2 * n].decode("utf-16-le", "replace"))
    return out


def manifest_version_name(manifest: bytes) -> str | None:
    """`android:versionName` of the <manifest> element of a compiled AndroidManifest.xml, or None (absent, a resource
    reference, or not a binary manifest)."""
    try:
        typ, hsize, total = struct.unpack_from("<HHI", manifest, 0)
        if typ != _RES_XML or total > len(manifest):
            return None
        strings: list[str] = []
        off = hsize
        while off + 8 <= total:
            ctype, chsize, csize = struct.unpack_from("<HHI", manifest, off)
            if csize < 8 or off + csize > total:
                return None
            if ctype == _RES_STRING_POOL:
                strings = _string_pool(manifest, off)
            elif ctype == _RES_XML_START_ELEMENT:
                ext = off + chsize  # ResXMLTree_attrExt: ns, name, attributeStart, attributeSize, attributeCount
                _ns, name, a_start, a_size, a_count = struct.unpack_from("<IIHHH", manifest, ext)
                if name >= len(strings) or strings[name] != "manifest":
                    return None  # <manifest> is always the first element
                for i in range(a_count):
                    _ans, a_name, raw, _vsize, _res0, dtype, data = struct.unpack_from("<IIIHBBI", manifest, ext + a_start + i * a_size)
                    if a_name < len(strings) and strings[a_name] == "versionName":
                        if raw != _NO_INDEX and raw < len(strings):
                            return strings[raw]
                        if dtype == _TYPE_STRING and data < len(strings):
                            return strings[data]
                        return None
                return None
            off += csize
    except (struct.error, IndexError):
        return None
    return None


def check_signature(apk: Path, expected_cert: str, allow_unverified: bool) -> list[str]:
    """apksigner must verify the APK and report exactly the pinned certificate (and never the debug one)."""
    signer = shutil.which("apksigner")
    if not signer:
        if allow_unverified:
            print("WARNING: apksigner not on PATH and --allow-unverified-signature given - the signature and the certificate "
                  "are NOT checked; never stage a release like this", file=sys.stderr)
            return []
        return ["apksigner not on PATH: the signature and the release certificate cannot be checked "
                "(install the Android SDK build-tools, or --allow-unverified-signature outside a release)"]
    r = subprocess.run([signer, "verify", "--print-certs", str(apk)], capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        return ["apksigner verify failed"]
    if "android debug" in r.stdout.lower():
        return ["signed with the Android DEBUG certificate"]
    digests = cert_digests(r.stdout)
    if not digests:
        return ["apksigner reported no signer certificate"]
    if set(digests) != {expected_cert}:
        return [f"signer certificate {', '.join(sorted(set(digests)))} is not the pinned release certificate {expected_cert}"]
    return []


def verify(apk: Path, app_id: str, version: str | None = None, expected_cert: str = EXPECTED_CERT_SHA256,
           allow_unverified: bool = False) -> list[str]:
    problems: list[str] = []
    size = apk.stat().st_size
    if not 0 < size <= MAX:
        problems.append(f"size {size} outside 1..{MAX}")
    try:
        with zipfile.ZipFile(apk) as z:
            if z.testzip() is not None:
                problems.append("corrupt zip entry")
            names = z.namelist()
            if "AndroidManifest.xml" not in names:
                problems.append("no AndroidManifest.xml")
            else:
                manifest = z.read("AndroidManifest.xml")
                if app_id.encode("utf-16-le") not in manifest and app_id.encode() not in manifest:
                    problems.append(f"application id {app_id} not found in the manifest")
                if version is not None:
                    found = manifest_version_name(manifest)
                    if found is None:
                        problems.append("the APK's versionName cannot be read from its manifest")
                    elif found.strip() != version.strip():
                        problems.append(f"--version {version} does not match the APK's own versionName {found}")
            v1 = any(n.startswith("META-INF/") and n.rsplit(".", 1)[-1] in ("RSA", "DSA", "EC") for n in names)
            if not v1 and b"APK Sig Block 42" not in apk.read_bytes():
                problems.append("no signature found (unsigned APK)")
    except zipfile.BadZipFile:
        return problems + ["not a zip / APK"]
    return problems + check_signature(apk, expected_cert, allow_unverified)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("apk", nargs="?", type=Path)
    ap.add_argument("--version")
    ap.add_argument("--application-id", default=APP_ID)
    ap.add_argument("--allow-cert", metavar="SHA256", help="pin this signer certificate instead of the release one (a deliberate key change)")
    ap.add_argument("--allow-unverified-signature", action="store_true", help="stage without apksigner (never for a release)")
    ap.add_argument("--clear", action="store_true")
    a = ap.parse_args(argv)
    DEST.mkdir(parents=True, exist_ok=True)
    if a.clear:
        for n in ("SmplWiseArx.apk", "SmplWiseArx.apk.json"):
            (DEST / n).unlink(missing_ok=True)
        print("cleared")
        return 0
    if not a.apk or not a.version or not a.apk.is_file():
        ap.error("an existing APK path and --version are required")
    if not VERSION_RE.fullmatch(a.version):
        ap.error("version: up to 32 characters (letters, digits, . _ + - space)")
    expected = EXPECTED_CERT_SHA256
    if a.allow_cert:
        expected = normalize_digest(a.allow_cert)
        if not _HEX64.fullmatch(expected):
            ap.error("--allow-cert: a SHA-256 certificate digest (64 hex digits, colons allowed)")
        if expected != EXPECTED_CERT_SHA256:
            print(f"WARNING: --allow-cert pins {expected} instead of the release certificate; phones with the release "
                  "app must uninstall before installing this APK", file=sys.stderr)
    problems = verify(a.apk, a.application_id, a.version, expected, a.allow_unverified_signature)
    if problems:
        print("REFUSED: " + "; ".join(problems), file=sys.stderr)
        return 1
    digest = hashlib.sha256(a.apk.read_bytes()).hexdigest()
    shutil.copyfile(a.apk, DEST / "SmplWiseArx.apk")
    if hashlib.sha256((DEST / "SmplWiseArx.apk").read_bytes()).hexdigest() != digest:
        print("REFUSED: copy hash mismatch", file=sys.stderr)
        return 1
    meta = {"version": a.version, "applicationId": a.application_id, "sha256": digest}
    (DEST / "SmplWiseArx.apk.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"staged {DEST / 'SmplWiseArx.apk'} version={a.version} sha256={digest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
