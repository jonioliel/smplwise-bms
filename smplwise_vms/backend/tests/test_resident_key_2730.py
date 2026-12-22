"""TENANTS-RESIDENT-KEY-2730: the tools around the residents' release key and the first signed package
(docs/changes/TENANTS-RESIDENT-KEY-2730.md; docs/changes/CR-TENANTS-2690.md 10.4-10.5).

`scripts/resident_key.py` makes, checks, backs up and records the key; `scripts/resident_package.py` builds, verifies and places the
package. The owner has not approved making the real key: every key here is a throwaway one inside pytest's temporary folder, deleted at
the end of its test, and the real `secrets/` folder is never opened. The packages are small zips with a compiled manifest and an APK
signing block (the builders of test_tenants_link_2690), and the SDK tools are stand-ins; the one test with the real tools and a real
build is opt-in (SW_RESIDENT_E2E=1)."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import shutil
import stat
import struct
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest
from tenants_gate_world import PREFIX, net
from test_tenants_link_2690 import RESIDENT_ID, _element, ar, certificate, g, link_of, make_apk, stage  # noqa: F401 - ar, g: fixtures

ROOT = Path(__file__).resolve().parents[3]
OPERATOR_CERT = "9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925"


def _load(name: str) -> Any:
    path = ROOT / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"{name}_under_test", path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[f"{name}_under_test"] = mod
    spec.loader.exec_module(mod)
    return mod


@pytest.fixture(scope="module")
def rk() -> Any:
    return _load("resident_key")


@pytest.fixture(scope="module")
def rp() -> Any:
    return _load("resident_package")


@pytest.fixture()
def quick(rk, monkeypatch) -> Any:
    """Smaller throwaway keys: a 4096-bit key takes seconds; the real size has its own test."""
    monkeypatch.setattr(rk, "KEY_BITS", 3072)
    monkeypatch.setattr(rk, "recorded", lambda root=None: None)
    return rk


@pytest.fixture(autouse=True)
def _no_key_stays(tmp_path):
    """No throwaway key outlives its test (pytest keeps the temporary folders of its last runs)."""
    yield
    for p in [*tmp_path.rglob("resident-release.*")]:
        p.unlink(missing_ok=True)


def _password(folder: Path) -> str:
    env = dict(line.split("=", 1) for line in (folder / "resident-release.env").read_text(encoding="utf-8").splitlines() if "=" in line and line[0] != "#")
    return env["RESIDENT_KEYSTORE_PASSWORD"]


# ================================================================ making the key

def test_create_makes_the_key_and_prints_only_the_public_fingerprint(tmp_path, rk, monkeypatch, capsys):
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.serialization import pkcs12

    monkeypatch.setattr(rk, "recorded", lambda root=None: None)  # a version before the key was made
    folder = tmp_path / "keys"
    assert rk.main(["create", "--dir", str(folder)]) == 0
    shown = capsys.readouterr()
    assert sorted(p.name for p in folder.iterdir()) == ["resident-release.env", "resident-release.p12"]
    password = _password(folder)
    assert len(password) >= 40
    assert password not in shown.out + shown.err, "a password never reaches the screen"
    key = pkcs12.load_pkcs12((folder / "resident-release.p12").read_bytes(), password.encode())
    der = key.cert.certificate.public_bytes(serialization.Encoding.DER)
    assert hashlib.sha256(der).hexdigest() in shown.out
    assert key.cert.friendly_name == b"resident"
    assert key.key.key_size == 4096
    cert = key.cert.certificate
    assert (cert.not_valid_after_utc - cert.not_valid_before_utc).days >= 25 * 365, "Android asks for a certificate that outlives the app"
    assert cert.subject.rfc4514_string() == "O=SmplWise,CN=SmplWise Residents"


def test_every_key_has_its_own_password(tmp_path, quick):
    seen = set()
    for n in ("a", "b"):
        quick.create(tmp_path / n)
        seen.add(_password(tmp_path / n))
    assert len(seen) == 2


@pytest.mark.parametrize("existing", ["resident-release.p12", "resident-release.env"])
def test_create_never_replaces_a_key(tmp_path, quick, existing, capsys):
    folder = tmp_path / "keys"
    folder.mkdir()
    (folder / existing).write_bytes(b"the owner's")
    assert quick.main(["create", "--dir", str(folder)]) == 1
    assert (folder / existing).read_bytes() == b"the owner's"
    assert [p.name for p in folder.iterdir()] == [existing], "nothing was added beside it"
    assert "already" in capsys.readouterr().err


def test_create_refuses_once_a_fingerprint_is_recorded(tmp_path, quick, monkeypatch, capsys):
    """The key was made on another PC and its folder is not here: a second key would lock every phone out of the updates."""
    monkeypatch.setattr(quick, "recorded", lambda root=None: "ab" * 32)
    assert quick.main(["create", "--dir", str(tmp_path / "keys")]) == 1
    assert not (tmp_path / "keys").exists() or not list((tmp_path / "keys").iterdir())
    assert "recorded" in capsys.readouterr().err


def test_a_failure_in_the_middle_leaves_no_half_key(tmp_path, quick, monkeypatch):
    def fail(path: Path) -> None:
        raise quick.Refused("cannot protect the file")

    monkeypatch.setattr(quick, "protect", fail)
    with pytest.raises(quick.Refused):
        quick.create(tmp_path / "keys")
    assert not list((tmp_path / "keys").glob("resident-release*"))


def test_create_refuses_a_folder_that_git_would_track(tmp_path, quick):
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True, capture_output=True)
    with pytest.raises(quick.Refused, match="git"):
        quick.create(tmp_path / "keys")
    assert not (tmp_path / "keys" / "resident-release.p12").exists()
    (tmp_path / ".gitignore").write_text("secrets/\n", encoding="utf-8")
    quick.create(tmp_path / "secrets" / "android")
    assert (tmp_path / "secrets" / "android" / "resident-release.p12").is_file()


def test_both_files_are_open_to_this_user_only(tmp_path, quick):
    quick.create(tmp_path / "keys")
    for name in ("resident-release.p12", "resident-release.env"):
        path = tmp_path / "keys" / name
        if os.name != "nt":
            assert stat.S_IMODE(path.stat().st_mode) == 0o600
            continue
        out = subprocess.run(["icacls", str(path)], capture_output=True, text=True, errors="replace", check=True).stdout
        grants = [line for line in out.replace(str(path), "").splitlines() if ":(" in line]
        assert len(grants) == 1 and "(F)" in grants[0] and "(I)" not in grants[0], out


def test_the_default_folder_is_secrets_android_of_the_main_checkout(rk, monkeypatch, tmp_path):
    """A worktree has no secrets/ of its own: the key lives once, in the main checkout."""
    common = tmp_path / "main" / ".git"
    monkeypatch.setattr(rk, "_git", lambda *args, cwd=None: (0, f"{common}\n"))
    assert rk.default_dir() == tmp_path / "main" / "secrets" / "android"


# ================================================================ checking and backing up

def test_check_opens_the_copy_and_says_which_key_it_is(tmp_path, quick, capsys):
    info = quick.create(tmp_path / "keys")
    capsys.readouterr()
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 0
    shown = capsys.readouterr().out
    assert info.fingerprint in shown and _password(tmp_path / "keys") not in shown


def test_check_catches_a_damaged_copy(tmp_path, quick, capsys):
    quick.create(tmp_path / "keys")
    p12 = tmp_path / "keys" / "resident-release.p12"
    data = bytearray(p12.read_bytes())
    data[len(data) // 2] ^= 0xFF
    p12.write_bytes(bytes(data))
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 1
    p12.write_bytes(b"")
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 1
    p12.unlink()
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 1
    assert _password(tmp_path / "keys") not in "".join(capsys.readouterr())


def test_check_catches_the_password_of_another_key(tmp_path, quick):
    quick.create(tmp_path / "a")
    quick.create(tmp_path / "b")
    shutil.copyfile(tmp_path / "b" / "resident-release.env", tmp_path / "a" / "resident-release.env")
    assert quick.main(["check", "--dir", str(tmp_path / "a")]) == 1


def test_check_says_when_the_copy_is_not_the_recorded_key(tmp_path, quick, monkeypatch, capsys):
    info = quick.create(tmp_path / "keys")
    monkeypatch.setattr(quick, "recorded", lambda root=None: "ab" * 32)
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 1
    monkeypatch.setattr(quick, "recorded", lambda root=None: info.fingerprint)
    capsys.readouterr()
    assert quick.main(["check", "--dir", str(tmp_path / "keys")]) == 0
    assert "matches" in capsys.readouterr().out


def test_backup_copies_both_files_and_opens_the_copy(tmp_path, quick, capsys):
    info = quick.create(tmp_path / "keys")
    capsys.readouterr()
    assert quick.main(["backup", "--dir", str(tmp_path / "keys"), "--to", str(tmp_path / "usb")]) == 0
    for name in ("resident-release.p12", "resident-release.env"):
        assert (tmp_path / "usb" / name).read_bytes() == (tmp_path / "keys" / name).read_bytes()
    shown = capsys.readouterr().out
    assert info.fingerprint in shown and _password(tmp_path / "keys") not in shown
    # the same key again: nothing to do, still checked; another key is never replaced
    assert quick.main(["backup", "--dir", str(tmp_path / "keys"), "--to", str(tmp_path / "usb")]) == 0
    quick.create(tmp_path / "other")
    before = (tmp_path / "usb" / "resident-release.p12").read_bytes()
    assert quick.main(["backup", "--dir", str(tmp_path / "other"), "--to", str(tmp_path / "usb")]) == 1
    assert (tmp_path / "usb" / "resident-release.p12").read_bytes() == before


def test_backup_works_on_a_drive_without_file_permissions(tmp_path, quick, monkeypatch, capsys):
    """USB drives are usually exFAT: the copy is still made and checked, and the owner is told to lock the drive away."""
    quick.create(tmp_path / "keys")

    def fail(path: Path) -> None:
        raise quick.Refused("no file permissions here")

    monkeypatch.setattr(quick, "protect", fail)
    assert quick.main(["backup", "--dir", str(tmp_path / "keys"), "--to", str(tmp_path / "usb")]) == 0
    assert "locked" in capsys.readouterr().out


# ================================================================ recording the fingerprint

RECORDED_IN = ("smplwise_vms/backend/smplwise/services/tenants/app_release.py", "mobile/android-shell/gradle.properties",
               "docs/operations/RESIDENT_APP_HE.md")


@pytest.fixture()
def repo(tmp_path) -> Path:
    """The three files that carry the fingerprint, as they are before the key exists."""
    root = tmp_path / "repo"
    for rel in RECORDED_IN:
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        text = (ROOT / rel).read_text(encoding="utf-8")
        text = re.sub(r'^RESIDENT_CERT_SHA256: str \| None = .*$', "RESIDENT_CERT_SHA256: str | None = None", text, flags=re.M)
        text = re.sub(r"^residentCertSha256=.*$", "residentCertSha256=", text, flags=re.M)
        text = re.sub(r"^(\| טביעת אצבע \(SHA-256\) \|).*$", r"\1 טרם נוצר מפתח |", text, flags=re.M)
        text = re.sub(r"^(\| נוצר בתאריך \|).*$", r"\1 - |", text, flags=re.M)
        (root / rel).write_text(text, encoding="utf-8", newline="\n")
    return root


def test_record_writes_the_fingerprint_everywhere_it_is_read(tmp_path, rk, monkeypatch, repo):
    monkeypatch.setattr(rk, "KEY_BITS", 3072)
    monkeypatch.setattr(rk, "ROOT", repo)
    before = {rel: (repo / rel).read_text(encoding="utf-8").splitlines() for rel in RECORDED_IN}
    info = rk.create(tmp_path / "keys")
    assert rk.main(["record", "--dir", str(tmp_path / "keys")]) == 0
    server, gradle, guide = ((repo / rel).read_bytes().decode("utf-8") for rel in RECORDED_IN)
    assert f'\nRESIDENT_CERT_SHA256: str | None = "{info.fingerprint}"\n' in server
    assert f"\nresidentCertSha256={info.fingerprint}\n" in gradle
    assert f"| טביעת אצבע (SHA-256) | `{info.fingerprint}` |" in guide and "| טרם נוצר מפתח |" not in guide
    assert "| נוצר בתאריך | - |" not in guide
    assert "\r" not in server + gradle + guide
    compile(server, "app_release.py", "exec")
    assert rk.recorded() == info.fingerprint
    for rel in RECORDED_IN:  # only those lines changed
        new = (repo / rel).read_text(encoding="utf-8").splitlines()
        assert len(before[rel]) == len(new) and 1 <= sum(a != b for a, b in zip(before[rel], new)) <= 2, rel
    assert rk.main(["record", "--dir", str(tmp_path / "keys")]) == 0, "again: nothing changes"
    assert (repo / RECORDED_IN[0]).read_bytes().decode("utf-8") == server


def test_record_never_replaces_another_fingerprint(tmp_path, quick, repo, monkeypatch, capsys):
    quick.create(tmp_path / "a")
    quick.create(tmp_path / "b")
    monkeypatch.undo()
    monkeypatch.setattr(quick, "ROOT", repo)
    assert quick.main(["record", "--dir", str(tmp_path / "a")]) == 0
    before = [(repo / rel).read_bytes() for rel in RECORDED_IN]
    assert quick.main(["record", "--dir", str(tmp_path / "b")]) == 1
    assert [(repo / rel).read_bytes() for rel in RECORDED_IN] == before
    assert "uninstall" in capsys.readouterr().err


def test_record_refuses_when_a_file_has_no_place_for_it(tmp_path, quick, repo, monkeypatch):
    quick.create(tmp_path / "keys")
    monkeypatch.setattr(quick, "ROOT", repo)
    (repo / RECORDED_IN[1]).write_text("arxHost=\n", encoding="utf-8")
    before = (repo / RECORDED_IN[0]).read_bytes()
    assert quick.main(["record", "--dir", str(tmp_path / "keys")]) == 1
    assert (repo / RECORDED_IN[0]).read_bytes() == before, "all or nothing"


def test_the_recorded_fingerprint_is_the_same_everywhere():
    """The server, the build and the owner's guide name one key - or, until the owner's key exists, none."""
    from smplwise.services.tenants import app_release

    gradle = re.findall(r"^residentCertSha256=(.*)$", (ROOT / RECORDED_IN[1]).read_text(encoding="utf-8"), re.M)
    guide = re.findall(r"^\| טביעת אצבע \(SHA-256\) \| (.*) \|$", (ROOT / RECORDED_IN[2]).read_text(encoding="utf-8"), re.M)
    assert len(gradle) == 1 and len(guide) == 1
    assert gradle[0].strip() == (app_release.RESIDENT_CERT_SHA256 or "")
    assert guide[0].strip() == (f"`{app_release.RESIDENT_CERT_SHA256}`" if app_release.RESIDENT_CERT_SHA256 else "טרם נוצר מפתח")
    assert app_release.RESIDENT_CERT_SHA256 != OPERATOR_CERT


# ================================================================ verifying the package

ALLOWED = ("android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE", "android.permission.REQUEST_INSTALL_PACKAGES",
           "com.smplwise.resident.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION")
CERT = certificate("SmplWise Residents")
PIN = hashlib.sha256(CERT).hexdigest()


def full_manifest(package: str = RESIDENT_ID, code: int = 3, name: str = "1.0.2", min_sdk: int = 26) -> bytes:
    """As test_tenants_link_2690.manifest, plus android:versionName."""
    no = 0xFFFFFFFF
    strings = ["versionCode", "minSdkVersion", "versionName", "manifest", "package", package, "uses-sdk", name]
    data, offsets = b"", []
    for s in strings:
        offsets.append(len(data))
        data += struct.pack("<H", len(s)) + s.encode("utf-16-le") + b"\x00\x00"
    data += b"\x00" * (-len(data) % 4)
    start = 28 + 4 * len(strings)
    pool = struct.pack("<HHIIIIII", 0x0001, 28, start + len(data), len(strings), 0, 0, start, 0) + struct.pack(f"<{len(strings)}I", *offsets) + data
    ids = struct.pack("<HHI", 0x0180, 8, 20) + struct.pack("<III", 0x0101021B, 0x0101020C, 0x0101021C)
    elems = _element(3, [struct.pack("<IIIHBBI", no, 4, 5, 8, 0, 0x03, 5), struct.pack("<IIIHBBI", no, 0, no, 8, 0, 0x10, code),
                         struct.pack("<IIIHBBI", no, 2, 7, 8, 0, 0x03, 7)])
    elems += _element(6, [struct.pack("<IIIHBBI", no, 1, no, 8, 0, 0x10, min_sdk)])
    return struct.pack("<HHI", 0x0003, 8, 8 + len(pool) + len(ids) + len(elems)) + pool + ids + elems


def package(path: Path, cert: bytes = CERT, **manifest: Any) -> Path:
    make_apk(path, cert=cert, manifest_bytes=full_manifest(**manifest))
    return path


@pytest.fixture()
def tools(rp, monkeypatch) -> dict[str, Any]:
    """Stand-ins for apksigner and aapt: what the real ones print for a good package (tests change one answer)."""
    from smplwise.services.tenants import app_release

    state: dict[str, Any] = {"certs": [PIN], "dn": "CN=SmplWise Residents, O=SmplWise", "rc": 0, "v2": "true", "v3": "true",
                             "permissions": list(ALLOWED), "debuggable": False, "missing": set()}

    def run(cmd: list[str]) -> tuple[int, str]:
        tool = Path(cmd[0]).name
        if tool == "apksigner":
            assert cmd[1] == "verify" and "--print-certs" in cmd and "--verbose" in cmd
            lines = ["Verifies" if state["rc"] == 0 else "DOES NOT VERIFY",
                     f"Verified using v2 scheme (APK Signature Scheme v2): {state['v2']}",
                     f"Verified using v3 scheme (APK Signature Scheme v3): {state['v3']}", f"Number of signers: {len(state['certs'])}"]
            for i, c in enumerate(state["certs"], 1):
                lines += [f"Signer #{i} certificate DN: {state['dn']}", f"Signer #{i} certificate SHA-256 digest: {c}"]
            return state["rc"], "\n".join(lines)
        assert tool == "aapt" and cmd[1] == "dump"
        if cmd[2] == "permissions":
            return 0, f"package: {RESIDENT_ID}\n" + "\n".join(f"uses-permission: name='{p}'" for p in state["permissions"])
        assert cmd[2] == "badging"
        return 0, f"package: name='{RESIDENT_ID}'\n" + ("application-debuggable\n" if state["debuggable"] else "")

    def find(name: str) -> Path:
        if name in state["missing"]:
            raise rp.Refused(f"{name} not found")
        return Path(name)

    monkeypatch.setattr(rp, "run_tool", run)
    monkeypatch.setattr(rp, "find_tool", find)
    monkeypatch.setattr(rp, "gradle_pin", lambda: PIN)
    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", PIN)
    return state


def test_the_signed_release_package_passes(tmp_path, rp, tools):
    meta = rp.verify(package(tmp_path / "a.apk"), code=3, name="1.0.2")
    digest = hashlib.sha256((tmp_path / "a.apk").read_bytes()).hexdigest()
    assert meta == {"applicationId": RESIDENT_ID, "versionCode": 3, "versionName": "1.0.2", "sha256": digest, "signing": "release", "certSha256": PIN}


@pytest.mark.parametrize("change, words", [
    ({"certs": ["11" * 32]}, "certificate"),
    ({"certs": [PIN, "11" * 32]}, "certificate"),
    ({"certs": []}, "certificate"),
    ({"certs": [OPERATOR_CERT]}, "operator"),
    ({"dn": "C=US, O=Android, CN=Android Debug"}, "debug"),
    ({"debuggable": True}, "debug"),
    ({"rc": 1}, "verify"),
    ({"v2": "false"}, "v2"),
    ({"v3": "false"}, "v3"),
    ({"permissions": [*ALLOWED, "android.permission.CAMERA"]}, "CAMERA"),
    ({"permissions": []}, "permissions"),
    ({"missing": {"apksigner"}}, "apksigner"),
    ({"missing": {"aapt"}}, "aapt"),
])
def test_a_package_the_tools_do_not_accept_is_refused(tmp_path, rp, tools, change, words):
    tools.update(change)
    with pytest.raises(rp.Refused, match=words):
        rp.verify(package(tmp_path / "a.apk"), code=3, name="1.0.2")


@pytest.mark.parametrize("built, words", [
    ({"package": "com.smplwise.arx.app"}, "wrong_app_id"),
    ({"code": 4}, "version code"),
    ({"name": "1.0.3"}, "version name"),
    ({"min_sdk": 21}, "min_sdk"),
])
def test_a_package_of_another_app_or_version_is_refused(tmp_path, rp, tools, built, words):
    with pytest.raises(rp.Refused, match=words):
        rp.verify(package(tmp_path / "a.apk", **built), code=3, name="1.0.2")


def test_the_servers_own_reader_must_agree_with_the_platform_tool(tmp_path, rp, tools):
    """The tool says "the owner's key", the package itself carries another certificate: the server's check decides."""
    with pytest.raises(rp.Refused, match="cert_mismatch"):
        rp.verify(package(tmp_path / "a.apk", cert=certificate("Someone else")), code=3, name="1.0.2")
    with pytest.raises(rp.Refused, match="debug_signed"):
        rp.verify(package(tmp_path / "b.apk", cert=certificate("Android Debug")), code=3, name="1.0.2")


def test_nothing_is_verified_before_the_fingerprint_is_recorded(tmp_path, rp, tools, monkeypatch):
    from smplwise.services.tenants import app_release

    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", None)
    with pytest.raises(rp.Refused, match="recorded"):
        rp.verify(package(tmp_path / "a.apk"), code=3, name="1.0.2")
    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", PIN)
    monkeypatch.setattr(rp, "gradle_pin", lambda: "ab" * 32)
    with pytest.raises(rp.Refused, match="differ"):
        rp.verify(package(tmp_path / "a.apk"), code=3, name="1.0.2")


# ================================================================ placing it on the download page

def test_stage_places_a_package_the_server_offers(tmp_path, rp, ar, tools, monkeypatch, capsys):  # noqa: F811
    monkeypatch.setattr(rp, "DEST", tmp_path / "downloads")
    monkeypatch.setattr(rp, "gradle_version", lambda: (3, "1.0.2"))
    apk = package(tmp_path / "a.apk")
    assert rp.main(["stage", str(apk)]) == 0
    release = ar.status(tmp_path / "downloads").release
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    assert release is not None and release.offer() == {"version_code": 3, "version_name": "1.0.2", "size": apk.stat().st_size, "sha256": digest}
    assert digest in capsys.readouterr().out
    # the same file again is fine; other bytes under the same version code never replace it (the app installs only a higher number)
    assert rp.main(["stage", str(apk)]) == 0
    assert rp.main(["stage", str(package(tmp_path / "again.apk"))]) == 1
    assert hashlib.sha256((tmp_path / "downloads" / "SmplWiseResident.apk").read_bytes()).hexdigest() == digest
    assert rp.main(["clear"]) == 0
    assert not list((tmp_path / "downloads").glob("SmplWiseResident*"))


def test_a_refused_package_leaves_the_offer_as_it_was(tmp_path, rp, tools, monkeypatch, capsys):
    monkeypatch.setattr(rp, "DEST", tmp_path / "downloads")
    monkeypatch.setattr(rp, "gradle_version", lambda: (3, "1.0.2"))
    tools["certs"] = ["11" * 32]
    assert rp.main(["stage", str(package(tmp_path / "a.apk"))]) == 1
    assert not (tmp_path / "downloads" / "SmplWiseResident.apk").exists()
    assert "REFUSED" in capsys.readouterr().err


def test_the_download_page_and_the_screen_refuse_another_certificate(g, ar):  # noqa: F811
    """End to end: with the recorded key the residents' page gets the version and the SHA-256; the same package signed by any other key is
    not offered, the management sees why, and a file address handed out before the change gives nothing."""
    def offer() -> dict[str, Any]:
        r = g.public(net(61)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
        assert r.status_code == 200, r.text
        return r.json()

    good = offer()
    apk = (g.downloads / "SmplWiseResident.apk").read_bytes()
    assert good["available"] is True and good["sha256"] == hashlib.sha256(apk).hexdigest() and good["size"] == len(apk)
    assert g.public(net(62)).get(good["file"]).status_code == 200
    stage(g.downloads, cert=certificate("Someone else"), version_code=4, version_name="1.0.3")
    assert offer() == {"available": False}
    assert link_of(g)["release"] == {"available": False, "problem": "cert_mismatch"}
    assert g.public(net(63)).get(good["file"]).status_code in (404, 410)


# ================================================================ the build

def _key_folder(folder: Path, password: str = "throwaway-password-of-this-test") -> Path:
    folder.mkdir(parents=True)
    (folder / "resident-release.p12").write_bytes(b"p12")
    (folder / "resident-release.env").write_text(
        f"# comment\nRESIDENT_KEY_ALIAS=resident\nRESIDENT_KEYSTORE_PASSWORD={password}\nRESIDENT_KEY_PASSWORD={password}\n", encoding="utf-8")
    return folder


def test_build_gives_the_password_only_to_the_build_itself(tmp_path, rp, tools, monkeypatch, capsys):
    seen: dict[str, Any] = {}
    password = "throwaway-password-of-this-test"
    out = tmp_path / "app-resident-release.apk"

    def gradle(cmd: list[str], env: dict[str, str]) -> tuple[int, list[str]]:
        seen.update(cmd=cmd, env=env)
        package(out, code=5, name="1.0.4")
        return 0, [f"a careless tool printed {password}"]

    monkeypatch.setattr(rp, "run_gradle", gradle)
    monkeypatch.setattr(rp, "BUILT", out)
    monkeypatch.setenv("RESIDENT_KEYSTORE_FILE", "somewhere/else.p12")
    keys = _key_folder(tmp_path / "keys")
    monkeypatch.setattr(rp, "check_key", lambda folder: PIN)
    assert rp.main(["build", "--dir", str(keys), "--version-code", "5", "--version-name", "1.0.4"]) == 0
    assert password not in " ".join(seen["cmd"])
    assert seen["env"]["RESIDENT_KEYSTORE_PASSWORD"] == password and seen["env"]["RESIDENT_KEY_ALIAS"] == "resident"
    assert Path(seen["env"]["RESIDENT_KEYSTORE_FILE"]) == keys / "resident-release.p12"
    assert "RESIDENT_KEYSTORE_PASSWORD" not in os.environ
    assert "--offline" in seen["cmd"] and "assembleResidentRelease" in seen["cmd"] and "testResidentDebugUnitTest" in seen["cmd"]
    assert f"-PresidentCertSha256={PIN}" in seen["cmd"] and "-PresidentVersionCode=5" in seen["cmd"]
    assert not any("FirstRelease" in a for a in seen["cmd"]), "the pin is recorded before the first build; the one-time flag is never needed"
    shown = capsys.readouterr()
    assert password not in shown.out + shown.err


def test_build_stops_before_gradle_when_the_key_is_not_the_recorded_one(tmp_path, rp, tools, monkeypatch):
    from smplwise.services.tenants import app_release

    monkeypatch.setattr(rp, "run_gradle", lambda cmd, env: pytest.fail("the build must not start"))
    monkeypatch.setattr(rp, "check_key", lambda folder: "11" * 32)
    keys = _key_folder(tmp_path / "keys")
    assert rp.main(["build", "--dir", str(keys)]) == 1
    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", None)
    assert rp.main(["build", "--dir", str(keys)]) == 1


def test_a_failed_build_places_nothing(tmp_path, rp, tools, monkeypatch):
    stale = package(tmp_path / "app-resident-release.apk")
    monkeypatch.setattr(rp, "BUILT", stale)
    monkeypatch.setattr(rp, "DEST", tmp_path / "downloads")
    monkeypatch.setattr(rp, "check_key", lambda folder: PIN)
    monkeypatch.setattr(rp, "run_gradle", lambda cmd, env: (1, ["BUILD FAILED"]))
    assert rp.main(["build", "--stage", "--dir", str(_key_folder(tmp_path / "keys"))]) == 1
    assert not stale.exists(), "an older package is removed before the build, so it can never pass for the new one"
    assert not (tmp_path / "downloads").exists() or not list((tmp_path / "downloads").iterdir())


# ================================================================ the release check

@pytest.fixture(scope="module")
def rc() -> Any:
    return _load("release_check")


def test_the_release_check_accepts_only_a_package_signed_with_the_recorded_key(tmp_path, rc, ar, monkeypatch):  # noqa: F811
    folder = tmp_path / "downloads"
    folder.mkdir()
    ok, detail = rc.resident_package_check(folder)
    assert ok and "none" in detail
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", PIN)
    stage(folder, cert=CERT)
    ok, detail = rc.resident_package_check(folder)
    assert ok and "1.0.2" in detail
    ar.reset_cache_for_tests()
    stage(folder, cert=certificate("Someone else"))
    ok, detail = rc.resident_package_check(folder)
    assert not ok and "cert_mismatch" in detail
    (folder / "SmplWiseResident.apk.json").unlink()
    assert rc.resident_package_check(folder)[0] is False, "half a package is a failure, not \"none\""


def test_only_the_verified_residents_package_may_be_tracked(rc):
    """The add-on is built on each site from the public branch, so a package that is not in the release tree reaches no site. Exactly the
    two files of the residents' package may be tracked, and only while they verify against the recorded key."""
    slot = ["smplwise_vms/downloads/SmplWiseResident.apk", "smplwise_vms/downloads/SmplWiseResident.apk.json"]
    assert rc.forbidden_tracked(["smplwise_vms/downloads/README.txt", *slot], resident_ok=True) == []
    assert rc.forbidden_tracked(slot, resident_ok=False) == slot
    for bad in ("smplwise_vms/downloads/SmplWiseArx.apk", "docs/SmplWiseResident.apk", "mobile/resident-release.p12", "x/release.jks",
                "smplwise_vms/downloads/resident-release.env"):
        assert rc.forbidden_tracked([bad], resident_ok=True) == [bad], bad


# ================================================================ the owner's guide

def test_the_owners_guide_names_the_commands_that_exist(rk, rp):
    guide = (ROOT / "docs" / "ops" / "RESIDENT_KEY_HE.md").read_text(encoding="utf-8")
    commands = set(re.findall(r"scripts[\\/](resident_key|resident_package)\.py (\w+)", guide))
    assert {("resident_key", c) for c in ("create", "check", "backup", "record")} <= commands
    for script, command in commands:
        assert command in (rk if script == "resident_key" else rp).COMMANDS, (script, command)
    for name in ("resident-release.p12", "resident-release.env"):
        assert name in guide


# ================================================================ the real tools (opt-in: needs the JDK, the SDK and Gradle's cache)

@pytest.mark.skipif(os.environ.get("SW_RESIDENT_E2E") != "1", reason="a real Android build (minutes): set SW_RESIDENT_E2E=1 on a PC with the SDK")
def test_a_real_build_with_a_throwaway_key(tmp_path, rk, rp, ar, monkeypatch, capsys):  # noqa: F811
    """The whole path once, with a key that lives only in this test's folder: create, build, verify, place; then the same package is
    refused under another recorded key."""
    keys = tmp_path / "keys"
    try:
        info = rk.create(keys)
        monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", info.fingerprint)
        monkeypatch.setattr(rp, "gradle_pin", lambda: info.fingerprint)
        monkeypatch.setattr(rp, "DEST", tmp_path / "downloads")
        assert rp.main(["build", "--stage", "--dir", str(keys)]) == 0, "".join(capsys.readouterr())
        shown, password = "".join(capsys.readouterr()), _password(keys)
        assert password not in shown
        left = [p for p in (rp.SHELL / "app" / "build").rglob("*") if p.is_file() and password.encode() in p.read_bytes()]
        assert left == [], "the build left the password in one of its own files"
        release = ar.status(tmp_path / "downloads").release
        assert release is not None and release.cert_sha256 == info.fingerprint
        ar.reset_cache_for_tests()
        monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", "ab" * 32)
        assert ar.status(tmp_path / "downloads").problem == "cert_mismatch"
        with capsys.disabled():
            print(json.dumps(release.offer()))
    finally:
        shutil.rmtree(keys, ignore_errors=True)
        rp.BUILT.unlink(missing_ok=True)
    assert not keys.exists()
