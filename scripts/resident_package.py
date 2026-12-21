#!/usr/bin/env python3
"""Build, verify and place the signed package of the residents' Android app (TENANTS-RESIDENT-KEY-2730).

    python scripts/resident_package.py build  [--dir KEYDIR] [--version-code N --version-name X.Y.Z] [--stage]
    python scripts/resident_package.py verify <apk> [--version-code N --version-name X.Y.Z]
    python scripts/resident_package.py stage  <apk> [--version-code N --version-name X.Y.Z]
    python scripts/resident_package.py clear

The key comes from scripts/resident_key.py and its public fingerprint must already be recorded (resident_key.py record); without a
recorded fingerprint every command here refuses, as the server does (`no_pin`). The version defaults to mobile/android-shell/
gradle.properties. Run it with the backend's Python (python scripts/venv_python.py prints its path) on a PC with the Android SDK, JDK 17
and Gradle's cache: the build is offline and downloads nothing. It is a heavy job - on a shared PC run it through the heavy-job queue.

A package passes `verify` only when ALL of this holds:
  1. apksigner verifies it, with the v2 and the v3 scheme, and reports exactly one signer: the recorded certificate - not the Android
     debug key and not the operator app's key;
  2. aapt says it is not debuggable and asks only for the known permissions;
  3. its own manifest carries the expected version code and version name;
  4. the server's own check (services/tenants/app_release.py - the one that decides what the residents' download page offers) accepts it
     together with its description file: application id, SHA-256, signer, minimum Android version.

`stage` puts the package and its description into smplwise_vms/downloads/, where the add-on's image takes them from. Both files stay out
of git until someone adds them by name (`git add -f`); that is the publication, and scripts/release_check.py refuses a tracked package
that does not verify against the recorded key.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "mobile" / "android-shell"
BUILT = SHELL / "app" / "build" / "outputs" / "apk" / "resident" / "release" / "app-resident-release.apk"
DEST = ROOT / "smplwise_vms" / "downloads"
for _p in (str(ROOT / "scripts"), str(ROOT / "smplwise_vms" / "backend")):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import resident_key  # noqa: E402 - scripts/, added above
from resident_key import Refused  # noqa: E402
from stage_apk import EXPECTED_CERT_SHA256 as OPERATOR_CERT_SHA256  # noqa: E402
from stage_apk import cert_digests, manifest_version_name  # noqa: E402

PERMISSIONS = frozenset({"android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE", "android.permission.REQUEST_INSTALL_PACKAGES",
                         "com.smplwise.resident.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"})
_NAME = re.compile(r"^\d{1,4}(\.\d{1,4}){0,3}$")  # as app/build.gradle.kts: the gate keeps only such versions
BUILD_TIMEOUT_S = 1800


def _server() -> Any:
    try:
        from smplwise.services.tenants import app_release
    except ImportError as e:
        raise Refused(f"the server's package check cannot be loaded ({e}); run this with the backend's Python (python scripts/venv_python.py)") from e
    return app_release


# ---------------------------------------------------------------- what the repository says

def _property(name: str) -> str:
    m = re.search(rf"^{name}=(.*)$", (SHELL / "gradle.properties").read_text(encoding="utf-8"), re.M)
    return m.group(1).strip() if m else ""


def gradle_pin() -> str:
    return _property("residentCertSha256")


def gradle_version() -> tuple[int, str]:
    return int(_property("residentVersionCode")), _property("residentVersionName")


def pinned() -> str:
    """The recorded fingerprint, the same in the server and in the build."""
    pin = _server().RESIDENT_CERT_SHA256
    if not pin:
        raise Refused("no residents' key is recorded in this version, so the server would offer nothing (run: resident_key.py record)")
    if gradle_pin() != pin:
        raise Refused("the server and the build name different keys (services/tenants/app_release.py and gradle.properties differ; run: resident_key.py record)")
    return pin


def check_key(folder: Path) -> str:
    return resident_key.inspect(folder).fingerprint


# ---------------------------------------------------------------- the SDK's tools (already installed; nothing is downloaded)

def _java_home() -> Path | None:
    env = os.environ.get("JAVA_HOME")
    if env and Path(env).is_dir():
        return Path(env)
    base = Path(os.environ.get("LOCALAPPDATA") or "") / "Programs" / "Temurin"
    found = sorted(base.glob("jdk-17*")) if os.environ.get("LOCALAPPDATA") else []
    return found[-1] if found else None


def _sdk() -> Path | None:
    for value in (os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT")):
        if value and Path(value).is_dir():
            return Path(value)
    for guess in (Path(os.environ.get("LOCALAPPDATA") or "/nowhere") / "Android" / "Sdk", Path.home() / "Android" / "Sdk"):
        if guess.is_dir():
            return guess
    return None


def tool_env() -> dict[str, str]:
    """This process's environment with the JDK and the SDK named, and without any RESIDENT_* value left over in it."""
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("RESIDENT_")}
    java, sdk = _java_home(), _sdk()
    if java:
        env["JAVA_HOME"] = str(java)
        env["PATH"] = str(java / "bin") + os.pathsep + env.get("PATH", "")
    if sdk:
        env["ANDROID_HOME"] = str(sdk)
    return env


def find_tool(name: str) -> Path:
    found = shutil.which(name)
    if found:
        return Path(found)
    sdk = _sdk()
    folders = sorted((sdk / "build-tools").glob("*"), key=lambda p: [int(n) for n in re.findall(r"\d+", p.name)], reverse=True) if sdk else []
    for folder in folders:
        for suffix in (".bat", ".exe") if os.name == "nt" else ("",):
            if (folder / f"{name}{suffix}").is_file():
                return folder / f"{name}{suffix}"
    raise Refused(f"{name} was not found (the Android SDK build-tools); the package cannot be verified without it")


def run_tool(cmd: list[str]) -> tuple[int, str]:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180, env=tool_env())
    except (OSError, subprocess.SubprocessError) as e:
        raise Refused(f"{Path(cmd[0]).name} could not run ({type(e).__name__})") from e
    return r.returncode, r.stdout


def run_gradle(cmd: list[str], env: dict[str, str]) -> tuple[int, list[str]]:
    try:
        r = subprocess.run(cmd, cwd=str(SHELL), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                           text=True, encoding="utf-8", errors="replace", timeout=BUILD_TIMEOUT_S)
    except (OSError, subprocess.SubprocessError) as e:
        raise Refused(f"Gradle could not run ({type(e).__name__})") from None
    return r.returncode, r.stdout.splitlines()


# ---------------------------------------------------------------- verify

def _check_signature(apk: Path, pin: str) -> None:
    rc, out = run_tool([str(find_tool("apksigner")), "verify", "--verbose", "--print-certs", str(apk)])
    if rc != 0:
        raise Refused("apksigner does not verify this package")
    for scheme in ("v2", "v3"):
        if not re.search(rf"^Verified using {scheme} scheme .*: true\s*$", out, re.M):
            raise Refused(f"the package is not signed with the {scheme} scheme")
    if "android debug" in out.lower():
        raise Refused("the package is signed with an Android debug key")
    certs = cert_digests(out)
    if OPERATOR_CERT_SHA256 in certs:
        raise Refused("the package is signed with the operator app's key; the residents' app has its own")
    if set(certs) != {pin}:
        raise Refused(f"the signer certificate ({', '.join(sorted(set(certs))) or 'none'}) is not the recorded one ({pin})")


def _check_contents(apk: Path) -> None:
    aapt = str(find_tool("aapt"))
    rc, out = run_tool([aapt, "dump", "badging", str(apk)])
    if rc != 0 or "application-debuggable" in out:
        raise Refused("this is a debuggable build" if rc == 0 else "aapt cannot read this package")
    rc, out = run_tool([aapt, "dump", "permissions", str(apk)])
    asked = set(re.findall(r"^uses-permission(?:-sdk-\d+)?: name='([^']+)'", out, re.M))
    if rc != 0 or not asked:
        raise Refused("the package's permissions cannot be read")
    if asked - PERMISSIONS:
        raise Refused(f"the package asks for permissions the residents' app does not have: {', '.join(sorted(asked - PERMISSIONS))}")


def verify(apk: Path, code: int, name: str) -> dict[str, Any]:
    """The package's description (the sidecar the server reads), after every check passed. Raises Refused with the first problem."""
    server, pin = _server(), pinned()
    if not apk.is_file():
        raise Refused(f"{apk} does not exist")
    _check_signature(apk, pin)
    _check_contents(apk)
    try:
        manifest = server._manifest_of(apk)  # noqa: SLF001 - the server's own reader, on purpose
    except Exception as e:  # noqa: BLE001 - whatever it is, the server could not read it either
        raise Refused("the package's manifest cannot be read") from e
    _, found_code, _ = server.manifest_identity(manifest)
    found_name = manifest_version_name(manifest)
    if found_code != code:
        raise Refused(f"the package's version code is {found_code}, expected {code}")
    if found_name != name:
        raise Refused(f"the package's version name is {found_name}, expected {name}")
    meta = {"applicationId": server.APPLICATION_ID, "versionCode": code, "versionName": name,
            "sha256": hashlib.sha256(apk.read_bytes()).hexdigest(), "signing": "release", "certSha256": pin}
    with tempfile.TemporaryDirectory(prefix="resident-package-") as tmp:
        shutil.copyfile(apk, Path(tmp) / server.APK_NAME)
        _write_sidecar(Path(tmp) / server.SIDECAR_NAME, meta)
        problem = server.status(Path(tmp)).problem
    if problem:
        raise Refused(f"the server's own check refuses it: {problem}")
    return meta


# ---------------------------------------------------------------- stage

def _write_sidecar(path: Path, meta: dict[str, Any]) -> None:
    path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")


def stage(apk: Path, meta: dict[str, Any]) -> None:
    """Place a verified package where the add-on's image takes it from. While the two files are being replaced they do not match each
    other, and the server offers nothing."""
    server = _server()
    target, side = DEST / server.APK_NAME, DEST / server.SIDECAR_NAME
    if side.is_file():
        try:
            old = json.loads(side.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            old = {}
        if isinstance(old, dict) and old.get("sha256") != meta["sha256"] and isinstance(old.get("versionCode"), int) and old["versionCode"] >= meta["versionCode"]:
            raise Refused(f"version code {old['versionCode']} is already placed; phones install only a higher number - raise residentVersionCode")
    DEST.mkdir(parents=True, exist_ok=True)
    part = target.with_name(target.name + ".part")
    try:
        shutil.copyfile(apk, part)
        os.replace(part, target)
        _write_sidecar(side, meta)
        server.reset_cache_for_tests()
        problem = server.status(DEST).problem
    finally:
        part.unlink(missing_ok=True)
    if problem:
        clear()
        raise Refused(f"the placed package is not offered ({problem}); both files were removed")


def clear() -> None:
    server = _server()
    for name in (server.APK_NAME, server.SIDECAR_NAME):
        (DEST / name).unlink(missing_ok=True)


# ---------------------------------------------------------------- build

def build(folder: Path, code: int, name: str) -> Path:
    """The signed release package, built and tested offline. The password reaches Gradle through its environment only."""
    pin = pinned()
    if check_key(folder) != pin:
        raise Refused(f"the key in {folder} is not the one recorded in this version")
    secret = resident_key.read_env(folder)
    env = {**tool_env(), **secret, "RESIDENT_KEYSTORE_FILE": str((folder / resident_key.KEY_FILE).resolve())}
    BUILT.unlink(missing_ok=True)  # an older package must never pass for this build's
    wrapper = SHELL / ("gradlew.bat" if os.name == "nt" else "gradlew")
    rc, lines = run_gradle([str(wrapper), "--no-daemon", "--offline", "--console=plain", "--no-configuration-cache", "testResidentDebugUnitTest",
                            "assembleResidentRelease", f"-PresidentCertSha256={pin}", f"-PresidentVersionCode={code}", f"-PresidentVersionName={name}"], env)
    hidden = sorted({v for k, v in secret.items() if k.endswith("PASSWORD") and v}, key=len, reverse=True)
    for line in lines[-40:] if rc else [ln for ln in lines if ln.startswith(("BUILD ", "Residents' app release certificate"))] or lines[-3:]:
        for value in hidden:
            line = line.replace(value, "***")
        print(line)
    if rc != 0:
        raise Refused("the build failed")
    if not BUILT.is_file():
        raise Refused(f"the build made no package at {BUILT}")
    return BUILT


COMMANDS = ("build", "verify", "stage", "clear")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=COMMANDS)
    ap.add_argument("apk", nargs="?", type=Path)
    ap.add_argument("--dir", type=Path, help="build: the key's folder (default: secrets/android of the main checkout)")
    ap.add_argument("--version-code", type=int)
    ap.add_argument("--version-name")
    ap.add_argument("--stage", action="store_true", help="build: also place the verified package in smplwise_vms/downloads")
    a = ap.parse_args(argv)
    if a.command in ("verify", "stage") and a.apk is None:
        ap.error(f"{a.command} needs the package's path")
    if (a.version_code is None) != (a.version_name is None):
        ap.error("--version-code and --version-name go together")
    try:
        if a.command == "clear":
            clear()
            print("cleared: the residents' page offers no package")
            return 0
        code, name = (a.version_code, a.version_name) if a.version_code is not None else gradle_version()
        if not 0 < code <= 2_100_000_000 or not _NAME.fullmatch(name):
            raise Refused("the version code is a positive number and the version name is 1 to 4 numbers with dots, such as 1.0.0")
        apk = build(a.dir or resident_key.default_dir(), code, name) if a.command == "build" else a.apk
        meta = verify(apk, code, name)
        print(f"verified: {apk}\n  application id  {meta['applicationId']}\n  version         {name} (code {code})\n"
              f"  size            {apk.stat().st_size} bytes\n  SHA-256         {meta['sha256']}\n  certificate     {meta['certSha256']}")
        if a.command == "stage" or a.stage:
            stage(apk, meta)
            print(f"placed in {DEST}. Not in git yet: adding the two files (git add -f) publishes them with the next release.")
    except Refused as e:
        print(f"REFUSED: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
