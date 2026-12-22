#!/usr/bin/env python3
"""The release key of the residents' Android app (TENANTS-RESIDENT-KEY-2730; the owner's guide: docs/ops/RESIDENT_KEY_HE.md).

    python scripts/resident_key.py create [--dir DIR]             make the key - once, and ONLY after the owner's explicit approval
    python scripts/resident_key.py check  [--dir DIR]             open a copy and prove it can still sign
    python scripts/resident_key.py backup [--dir DIR] --to DIR    copy the key to a USB drive and check the copy there
    python scripts/resident_key.py record [--dir DIR]             write the PUBLIC fingerprint into the server, the build and the guide

DIR defaults to secrets/android of the main checkout (a worktree has no secrets/ of its own). It holds two files:
  resident-release.p12   the key and its certificate (PKCS#12, alias "resident", RSA 4096)
  resident-release.env   its alias and random password, as the RESIDENT_* variables the build reads
Both are made for this user only and are never replaced. Nothing here prints a password or the key; the only value shown is the
certificate's SHA-256, which is public. Losing the key means no installed app can ever be updated, so back it up before the first
package leaves this PC.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import os
import re
import secrets
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEY_FILE, ENV_FILE = "resident-release.p12", "resident-release.env"
ALIAS = "resident"
KEY_BITS = 4096
VALID_DAYS = 10_000  # over 27 years: every later version of the app is signed with this same certificate
COMMON_NAME, ORGANIZATION = "SmplWise Residents", "SmplWise"
# The operator app's certificate (scripts/stage_apk.py EXPECTED_CERT_SHA256, app/build.gradle.kts operatorCertSha256): never the residents' one.
OPERATOR_CERT_SHA256 = "9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925"
# Where the fingerprint is recorded: (file, the line's pattern, how the new line is written, how a recorded value is read back).
SERVER_FILE = "smplwise_vms/backend/smplwise/services/tenants/app_release.py"
GRADLE_FILE = "mobile/android-shell/gradle.properties"
GUIDE_FILE = "docs/operations/RESIDENT_APP_HE.md"
_SERVER_LINE = re.compile(r'^RESIDENT_CERT_SHA256: str \| None = (?:None|"([0-9a-f]{64})")$', re.M)
_GRADLE_LINE = re.compile(r"^residentCertSha256=([0-9a-f]{64})?[ \t]*$", re.M)
_GUIDE_LINE = re.compile(r"^\| טביעת אצבע \(SHA-256\) \| (?:טרם נוצר מפתח|`([0-9a-f]{64})`) \|$", re.M)
_GUIDE_DATE = re.compile(r"^\| נוצר בתאריך \| .* \|$", re.M)


class Refused(Exception):
    """The step was not done; the message says why (it never carries a secret)."""


@dataclass(frozen=True)
class KeyInfo:
    fingerprint: str  # SHA-256 of the certificate (DER), lower-case hex - public
    subject: str
    created: dt.date
    valid_until: dt.date


# ---------------------------------------------------------------- where the key lives

def _git(*args: str, cwd: Path | None = None) -> tuple[int, str]:
    try:
        r = subprocess.run(["git", *args], cwd=str(cwd or ROOT), capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return 1, ""
    return r.returncode, r.stdout


def default_dir() -> Path:
    """secrets/android of the main checkout: a worktree shares its .git folder, never its secrets/."""
    rc, out = _git("rev-parse", "--path-format=absolute", "--git-common-dir")
    main = Path(out.strip()).parent if rc == 0 and out.strip() else ROOT
    return main / "secrets" / "android"


def _refuse_a_tracked_place(folder: Path) -> None:
    """A key folder inside a git work tree must be ignored there, or one careless `git add` publishes the key."""
    near = folder
    while not near.is_dir():
        near = near.parent
    rc, out = _git("rev-parse", "--is-inside-work-tree", cwd=near)
    if rc != 0 or out.strip() != "true":
        return
    for name in (KEY_FILE, ENV_FILE):
        if _git("check-ignore", "-q", str(folder / name), cwd=near)[0] != 0:
            raise Refused(f"{folder} is inside a git repository that would track the key; use an ignored folder such as secrets/android")


# ---------------------------------------------------------------- files for this user only

def protect(path: Path) -> None:
    """Readable and writable by this user only. Raises Refused when the drive or the system cannot do it."""
    if os.name != "nt":
        path.chmod(0o600)
        return
    try:
        who = subprocess.run(["whoami", "/user", "/fo", "csv", "/nh"], capture_output=True, text=True, errors="replace", timeout=30, check=True).stdout
        sid = re.search(r"S-1-[0-9-]+", who)
        if sid is None:
            raise Refused("this Windows user cannot be identified, so the key file cannot be protected")
        subprocess.run(["icacls", str(path), "/inheritance:r", "/grant:r", f"*{sid.group(0)}:F"], capture_output=True, timeout=30, check=True)
    except (OSError, subprocess.SubprocessError) as e:
        raise Refused(f"the permissions of {path.name} cannot be set ({type(e).__name__})") from e


def _write_new(path: Path, data: bytes) -> None:
    """Create the file (never an existing one), close it to others while it is still empty, then write."""
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600)
    os.close(fd)
    protect(path)
    with open(path, "r+b") as fh:
        fh.write(data)
        fh.flush()
        os.fsync(fh.fileno())


# ---------------------------------------------------------------- the key itself

def _new_key(password: str) -> bytes:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.hazmat.primitives.serialization import PrivateFormat, pkcs12
    from cryptography.x509.oid import NameOID

    key = rsa.generate_private_key(public_exponent=65537, key_size=KEY_BITS)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, COMMON_NAME), x509.NameAttribute(NameOID.ORGANIZATION_NAME, ORGANIZATION)])
    start = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(start).not_valid_after(start + dt.timedelta(days=VALID_DAYS)).sign(key, hashes.SHA256()))
    sealed = (PrivateFormat.PKCS12.encryption_builder().kdf_rounds(100_000).key_cert_algorithm(pkcs12.PBES.PBESv2SHA256AndAES256CBC)
              .hmac_hash(hashes.SHA256()).build(password.encode("ascii")))
    return pkcs12.serialize_key_and_certificates(ALIAS.encode("ascii"), key, cert, None, sealed)


def read_env(folder: Path) -> dict[str, str]:
    """The RESIDENT_* values of the password file (never printed)."""
    try:
        lines = (folder / ENV_FILE).read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError) as e:
        raise Refused(f"{ENV_FILE} is missing or unreadable in {folder}") from e
    env = dict(line.split("=", 1) for line in lines if "=" in line and not line.startswith("#"))
    if not env.get("RESIDENT_KEYSTORE_PASSWORD") or not env.get("RESIDENT_KEY_ALIAS"):
        raise Refused(f"{ENV_FILE} in {folder} does not name the key and its password")
    return {k: v for k, v in env.items() if k.startswith("RESIDENT_")}


def inspect(folder: Path) -> KeyInfo:
    """Open the key with its password and prove it signs for its own certificate. Raises Refused for anything else."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding, rsa
    from cryptography.hazmat.primitives.serialization import pkcs12

    env = read_env(folder)
    try:
        raw = (folder / KEY_FILE).read_bytes()
    except OSError as e:
        raise Refused(f"{KEY_FILE} is missing or unreadable in {folder}") from e
    try:
        store = pkcs12.load_pkcs12(raw, env["RESIDENT_KEYSTORE_PASSWORD"].encode("utf-8"))
    except Exception:  # noqa: BLE001 - whatever the parser says, the copy is unusable; its text is not repeated here
        raise Refused(f"{KEY_FILE} in {folder} does not open with the password beside it: the copy is damaged, or the two files are of different keys") from None
    key, entry = store.key, store.cert
    if not isinstance(key, rsa.RSAPrivateKey) or entry is None or key.key_size < 3072:
        raise Refused(f"{KEY_FILE} in {folder} holds no RSA key of at least 3072 bits with its certificate")
    if (entry.friendly_name or b"").decode("utf-8", "replace") != env["RESIDENT_KEY_ALIAS"]:
        raise Refused(f"the key in {folder} has another name than the one in {ENV_FILE}")
    cert, probe = entry.certificate, secrets.token_bytes(32)
    try:
        cert.public_key().verify(key.sign(probe, padding.PKCS1v15(), hashes.SHA256()), probe, padding.PKCS1v15(), hashes.SHA256())  # type: ignore[union-attr,call-arg]
    except (InvalidSignature, ValueError, TypeError, AttributeError):
        raise Refused(f"the key in {folder} does not belong to its certificate") from None
    fingerprint = hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest()
    subject = cert.subject.rfc4514_string()
    if fingerprint == OPERATOR_CERT_SHA256:
        raise Refused("this is the operator app's key; the residents' app has its own")
    if "android debug" in subject.lower():
        raise Refused("this is an Android debug key")
    if cert.not_valid_after_utc < dt.datetime.now(dt.timezone.utc):
        raise Refused("the certificate has expired")
    return KeyInfo(fingerprint, subject, cert.not_valid_before_utc.date(), cert.not_valid_after_utc.date())


# ---------------------------------------------------------------- the commands

def create(folder: Path) -> KeyInfo:
    pin = recorded()
    if pin:
        raise Refused(f"a residents' key is already recorded in this version ({pin}); bring its folder or a backup copy instead of making "
                      "another one - phones that installed the app accept no other key")
    for name in (KEY_FILE, ENV_FILE):
        if os.path.lexists(folder / name):
            raise Refused(f"{folder / name} already exists; a key is never replaced (check it with: resident_key.py check)")
    _refuse_a_tracked_place(folder)
    folder.mkdir(parents=True, exist_ok=True)
    password = secrets.token_urlsafe(36)
    env = (f"# The residents' app release key (scripts/resident_key.py). Secret: never in git, mail, chat or a build log.\n"
           f"RESIDENT_KEY_ALIAS={ALIAS}\nRESIDENT_KEYSTORE_PASSWORD={password}\nRESIDENT_KEY_PASSWORD={password}\n")
    made: list[Path] = []
    try:
        for name, data in ((ENV_FILE, env.encode("utf-8")), (KEY_FILE, _new_key(password))):
            made.append(folder / name)
            _write_new(folder / name, data)
        return inspect(folder)
    except BaseException:
        for path in made:
            path.unlink(missing_ok=True)
        raise


def backup(folder: Path, to: Path) -> tuple[KeyInfo, bool]:
    """(the key, whether the copy's files are closed to other users). An existing copy of the same key is only checked."""
    info = inspect(folder)
    if to.resolve() == folder.resolve():
        raise Refused("the backup folder is the key's own folder")
    _refuse_a_tracked_place(to)
    to.mkdir(parents=True, exist_ok=True)
    private = True
    for name in (ENV_FILE, KEY_FILE):
        source, target = (folder / name).read_bytes(), to / name
        if os.path.lexists(target):
            if target.read_bytes() != source:
                raise Refused(f"{target} already exists and is another key or a damaged copy; it is not replaced - use an empty folder")
            continue
        with open(target, "xb") as fh:
            fh.write(source)
            fh.flush()
            os.fsync(fh.fileno())
        try:
            protect(target)
        except Refused:
            private = False
    if inspect(to).fingerprint != info.fingerprint:
        raise Refused(f"the copy in {to} is not the same key")
    return info, private


def recorded(root: Path | None = None) -> str | None:
    """The fingerprint the server's code names (the one that decides), or None."""
    try:
        m = _SERVER_LINE.search(((root or ROOT) / SERVER_FILE).read_text(encoding="utf-8"))
    except OSError:
        return None
    return m.group(1) if m else None


def record(info: KeyInfo, root: Path | None = None) -> list[str]:
    """Write the fingerprint into the three files, all or none. Returns the files that changed."""
    root = root or ROOT
    texts: dict[str, str] = {}
    for rel, line, new in ((SERVER_FILE, _SERVER_LINE, f'RESIDENT_CERT_SHA256: str | None = "{info.fingerprint}"'),
                           (GRADLE_FILE, _GRADLE_LINE, f"residentCertSha256={info.fingerprint}"),
                           (GUIDE_FILE, _GUIDE_LINE, f"| טביעת אצבע (SHA-256) | `{info.fingerprint}` |")):
        text = (root / rel).read_bytes().decode("utf-8")
        hits = line.findall(text)
        if len(hits) != 1:
            raise Refused(f"{rel}: the line that carries the fingerprint was not found exactly once; nothing was written")
        if hits[0] and hits[0] != info.fingerprint:
            raise Refused(f"{rel} already names another key ({hits[0]}). Replacing it means every resident must uninstall the app and install "
                          "it again; this tool does not do it")
        texts[rel] = line.sub(lambda _m, new=new: new, text)
    if len(_GUIDE_DATE.findall(texts[GUIDE_FILE])) != 1:
        raise Refused(f"{GUIDE_FILE}: the creation date's line was not found exactly once; nothing was written")
    texts[GUIDE_FILE] = _GUIDE_DATE.sub(f"| נוצר בתאריך | {info.created.isoformat()} |", texts[GUIDE_FILE])
    changed = [rel for rel, text in texts.items() if (root / rel).read_bytes() != text.encode("utf-8")]
    for rel in changed:
        (root / rel).write_bytes(texts[rel].encode("utf-8"))
    return changed


COMMANDS = ("create", "check", "backup", "record")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=COMMANDS)
    ap.add_argument("--dir", type=Path, help="the key's folder (default: secrets/android of the main checkout)")
    ap.add_argument("--to", type=Path, help="backup: the folder on the USB drive")
    a = ap.parse_args(argv)
    if a.command == "backup" and a.to is None:
        ap.error("backup needs --to, a folder on the USB drive")
    folder = a.dir or default_dir()
    try:
        if a.command == "create":
            info = create(folder)
            print(f"The residents' release key was made in {folder}")
            print(f"Certificate SHA-256 (public): {info.fingerprint}")
            print(f"Valid until {info.valid_until}. Next: copy it to two USB drives (backup --to), then record it (record).")
        elif a.command == "check":
            info, pin = inspect(folder), recorded()
            print(f"The key in {folder} opens and signs. Certificate SHA-256 (public): {info.fingerprint}")
            if pin is None:
                print("No fingerprint is recorded in this version yet.")
            elif pin != info.fingerprint:
                raise Refused(f"this is NOT the key recorded in this version ({pin})")
            else:
                print("It matches the fingerprint recorded in this version.")
        elif a.command == "backup":
            info, private = backup(folder, a.to)
            print(f"The copy in {a.to} opens and signs. Certificate SHA-256 (public): {info.fingerprint}")
            if not private:
                print("This drive does not keep file permissions: whoever holds the drive holds the key. Keep it locked away.")
        else:
            info = inspect(folder)
            changed = record(info)
            print(f"Certificate SHA-256 (public): {info.fingerprint}")
            print("Recorded in: " + ", ".join(changed) if changed else "Already recorded everywhere; nothing changed.")
    except Refused as e:
        print(f"REFUSED: {e}", file=sys.stderr)
        return 1
    except ImportError as e:
        print(f"REFUSED: a Python package is missing ({e.name}); run this with the backend's Python (python scripts/venv_python.py)", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
