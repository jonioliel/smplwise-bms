"""scripts/stage_apk.py (ANDROID-DEFAULT-URL-2610, review M3): the release certificate is pinned, a missing apksigner is a
failure, and `--version` must equal the APK's own versionName. Synthetic APKs and a fake apksigner; no real key or APK."""
from __future__ import annotations

import importlib.util
import json
import struct
import subprocess
import zipfile
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
_spec = importlib.util.spec_from_file_location("stage_apk_under_test", REPO / "scripts" / "stage_apk.py")
stage_apk = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(stage_apk)

RELEASE = "9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925"
OTHER = "11" * 32


def _string_pool(strings: list[str], utf8: bool = False) -> bytes:
    data, offsets = b"", []
    for s in strings:
        offsets.append(len(data))
        if utf8:
            raw = s.encode("utf-8")
            data += bytes([len(s), len(raw)]) + raw + b"\x00"
        else:
            data += struct.pack("<H", len(s)) + s.encode("utf-16-le") + b"\x00\x00"
    data += b"\x00" * (-len(data) % 4)
    header = 28
    strings_start = header + 4 * len(strings)
    body = struct.pack(f"<{len(strings)}I", *offsets) + data
    return struct.pack("<HHIIIIII", 0x0001, header, header + len(body), len(strings), 0, 0x100 if utf8 else 0, strings_start, 0) + body


def axml_manifest(version_name: str | None, *, utf8: bool = False, typed_only: bool = False, first: str = "manifest") -> bytes:
    """A minimal compiled AndroidManifest.xml: <manifest package=... versionCode=7 [versionName=...]>."""
    strings = [first, "package", "versionCode", "versionName", stage_apk.APP_ID] + ([version_name] if version_name is not None else [])
    attrs = [(1, 4, 0x03, 4), (2, 0xFFFFFFFF, 0x10, 7)]  # (name, raw, type, data)
    if version_name is not None:
        attrs.append((3, 0xFFFFFFFF if typed_only else 5, 0x03, 5))
    ext = struct.pack("<IIHHHHHH", 0xFFFFFFFF, 0, 20, 20, len(attrs), 0, 0, 0)
    ext += b"".join(struct.pack("<IIIHBBI", 0xFFFFFFFF, n, raw, 8, 0, t, d) for n, raw, t, d in attrs)
    node = struct.pack("<HHIII", 0x0102, 16, 16 + len(ext), 1, 0xFFFFFFFF) + ext
    body = _string_pool(strings, utf8) + node
    return struct.pack("<HHI", 0x0003, 8, 8 + len(body)) + body


def _apk(tmp_path: Path, version_name: str | None = "2.1.1", name: str = "app.apk") -> Path:
    p = tmp_path / name
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("AndroidManifest.xml", axml_manifest(version_name))
        z.writestr("classes.dex", b"dex\n035\x00")
        z.writestr("META-INF/CERT.RSA", b"sig")
    return p


def _colon(hexd: str) -> str:
    return ":".join(hexd[i:i + 2] for i in range(0, 64, 2)).upper()


@pytest.fixture()
def apksigner(monkeypatch):
    """A fake apksigner on PATH that reports the given certificate digests (default: the release certificate)."""
    state = {"digests": [RELEASE], "rc": 0, "dn": "CN=SmplWise Arx, O=SmplWise"}

    def run(cmd, **kw):
        assert cmd[1:3] == ["verify", "--print-certs"]
        out = "".join(f"Signer #{i + 1} certificate DN: {state['dn']}\nSigner #{i + 1} certificate SHA-256 digest: {_colon(d)}\n"
                      for i, d in enumerate(state["digests"]))
        return subprocess.CompletedProcess(cmd, state["rc"], out, "")

    monkeypatch.setattr(stage_apk.shutil, "which", lambda name: "apksigner" if name == "apksigner" else None)
    monkeypatch.setattr(stage_apk.subprocess, "run", run)
    return state


@pytest.fixture()
def dest(tmp_path, monkeypatch):
    d = tmp_path / "downloads"
    monkeypatch.setattr(stage_apk, "DEST", d)
    return d


# ---- versionName from the binary manifest --------------------------------------------------------------------------

@pytest.mark.parametrize("utf8", [False, True])
def test_reads_version_name_from_a_compiled_manifest(utf8):
    assert stage_apk.manifest_version_name(axml_manifest("2.1.1", utf8=utf8)) == "2.1.1"
    assert stage_apk.manifest_version_name(axml_manifest("2.1.1", typed_only=True)) == "2.1.1"


@pytest.mark.parametrize("blob", [
    axml_manifest(None), axml_manifest("2.1.1", first="application"), b"", b"<manifest versionName='2.1.1'/>", b"\x03\x00\x08\x00\xff\xff\xff\xff",
])
def test_unreadable_version_name_is_none(blob):
    assert stage_apk.manifest_version_name(blob) is None


def test_cert_digests_parses_apksigner_output():
    out = f"Signer #1 certificate DN: CN=x\nSigner #1 certificate SHA-256 digest: {_colon(RELEASE)}\nSigner #1 certificate SHA-1 digest: ab\n"
    assert stage_apk.cert_digests(out) == [RELEASE]
    assert stage_apk.cert_digests(f"Signer #1 certificate SHA-256 digest: {RELEASE}\n") == [RELEASE]
    assert stage_apk.cert_digests("nothing") == []


# ---- verify() ------------------------------------------------------------------------------------------------------

def test_the_release_certificate_and_matching_version_pass(tmp_path, apksigner):
    assert stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1") == []


def test_another_certificate_is_refused(tmp_path, apksigner):
    apksigner["digests"] = [OTHER]
    problems = stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1")
    assert len(problems) == 1 and "not the pinned release certificate" in problems[0]
    apksigner["digests"] = [RELEASE, OTHER]  # a second signer is refused too
    assert stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1")


def test_the_debug_certificate_and_a_failed_verify_are_refused(tmp_path, apksigner):
    apksigner["dn"] = "C=US, O=Android, CN=Android Debug"
    assert stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1") == ["signed with the Android DEBUG certificate"]
    apksigner["dn"], apksigner["rc"] = "CN=SmplWise Arx", 1
    assert stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1") == ["apksigner verify failed"]


def test_a_missing_apksigner_is_a_failure_unless_explicitly_allowed(tmp_path, monkeypatch):
    monkeypatch.setattr(stage_apk.shutil, "which", lambda name: None)
    problems = stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1")
    assert len(problems) == 1 and "apksigner not on PATH" in problems[0]
    assert stage_apk.verify(_apk(tmp_path), stage_apk.APP_ID, "2.1.1", allow_unverified=True) == []


@pytest.mark.parametrize(("given", "inside"), [("2.1.0", "2.1.1"), ("2.1.1", "2.1.2"), ("2.1.1", None)])
def test_version_must_match_the_apk(tmp_path, apksigner, given, inside):
    problems = stage_apk.verify(_apk(tmp_path, inside), stage_apk.APP_ID, given)
    assert len(problems) == 1 and ("does not match" in problems[0] if inside else "cannot be read" in problems[0])


# ---- main(): nothing is staged when refused --------------------------------------------------------------------------

def test_main_stages_the_release_apk(tmp_path, apksigner, dest):
    apk = _apk(tmp_path)
    assert stage_apk.main([str(apk), "--version", "2.1.1"]) == 0
    meta = json.loads((dest / "SmplWiseArx.apk.json").read_text(encoding="utf-8"))
    assert meta["version"] == "2.1.1" and meta["applicationId"] == stage_apk.APP_ID
    assert (dest / "SmplWiseArx.apk").read_bytes() == apk.read_bytes()


@pytest.mark.parametrize(("argv_tail", "digests"), [
    (["--version", "2.1.0"], [RELEASE]),  # wrong version label
    (["--version", "2.1.1"], [OTHER]),  # another key
])
def test_main_refuses_and_stages_nothing(tmp_path, apksigner, dest, argv_tail, digests, capsys):
    apksigner["digests"] = digests
    assert stage_apk.main([str(_apk(tmp_path))] + argv_tail) == 1
    assert "REFUSED" in capsys.readouterr().err
    assert not (dest / "SmplWiseArx.apk").exists() and not (dest / "SmplWiseArx.apk.json").exists()


def test_allow_cert_is_an_explicit_override(tmp_path, apksigner, dest, capsys):
    apksigner["digests"] = [OTHER]
    assert stage_apk.main([str(_apk(tmp_path)), "--version", "2.1.1", "--allow-cert", _colon(OTHER)]) == 0
    assert "WARNING: --allow-cert" in capsys.readouterr().err
    with pytest.raises(SystemExit):
        stage_apk.main([str(_apk(tmp_path)), "--version", "2.1.1", "--allow-cert", "nothex"])


def test_pinned_certificate_matches_the_documented_release_key():
    assert stage_apk.EXPECTED_CERT_SHA256 == RELEASE
