"""WISKEY-PKG-2590: signed WisKey packages - the verifier (contract sections 2-4), the store, install / rollback into a synthetic Home
Assistant config folder, the API (permissions + audit) and the two developer tools.

SYNTHETIC ONLY: a tiny fake `hikvision_intercom` integration written by the test and an ed25519 key generated at test time. No WisKey
code, no WisKey key, no Home Assistant, no lab."""
from __future__ import annotations

import hashlib
import importlib.util
import io
import json
import shutil
import stat
import struct
import sys
import time
import warnings
import zipfile
from pathlib import Path
from typing import Any, Callable

import pytest
from conftest import as_user, bind
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from smplwise.db import Database
from smplwise.services import wiskey_package as wp
from smplwise.services import wiskey_package_verify as pv

REPO = Path(__file__).resolve().parents[3]
KID = "test-key-2590"
API = "/api/v1/wiskey/package"
REQS = ["defusedxml==0.7.1", "httpx==0.28.1"]
BASE_FILES = {
    "__init__.py": b"\"\"\"Synthetic test integration.\"\"\"\nDOMAIN = 'hikvision_intercom'\n",
    "client/api.py": b"def call():\n    return 'synthetic'\n",
    "frontend/panel.js": b"export const x = 1;\n",
    "translations/en.json": b"{\"title\": \"Synthetic\"}\n",
}


def meta(**over: Any) -> dict[str, Any]:
    m = {
        "channel": "stable", "git_sha": "a" * 40, "git_tag": "v1.0.0", "built_at": "2026-12-08T10:00:00Z", "ha_min": "2026.11.0",
        "ha_tested": ["2026.11.1", "2026.12.0"], "arx_min": "2.0.0", "bridge_min": "0.1.0", "rollback_safe_to": "", "migrations": "none",
        "changelog": {"he": "גרסת בדיקה סינתטית", "en": "Synthetic test version"},
        "acceptance": {"suite": "synthetic", "passed": 12, "failed": 0, "not_run": 0, "report_sha256": "b" * 64}, "key_id": KID,
    }
    m.update(over)
    return m


def component(root: Path, version: str, *, requirements: list[str] | None = None, domain: str = "hikvision_intercom",
              extra: dict[str, bytes] | None = None) -> Path:
    src = root / f"src-{version}-{hashlib.sha256(repr((requirements, domain, extra)).encode()).hexdigest()[:6]}" / "hikvision_intercom"
    shutil.rmtree(src.parent, ignore_errors=True)  # the same folder again (a second build of the same input)
    src.mkdir(parents=True)
    (src / "manifest.json").write_text(json.dumps({"domain": domain, "name": "synthetic", "version": version,
                                                   "requirements": REQS if requirements is None else requirements}), encoding="utf-8")
    for rel, body in {**BASE_FILES, **(extra or {})}.items():
        (src / rel).parent.mkdir(parents=True, exist_ok=True)
        (src / rel).write_bytes(body)
    return src


@pytest.fixture()
def key() -> Ed25519PrivateKey:
    return Ed25519PrivateKey.generate()


def build(tmp: Path, key: Ed25519PrivateKey, version: str = "2.0.1-rc.12", **meta_over: Any) -> Path:
    src = component(tmp, version)
    name, data = pv.build_package(src, meta(**meta_over), key)
    out = tmp / "out" / version / name
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return out


def entries_of(path: Path) -> list[tuple[str, bytes]]:
    with zipfile.ZipFile(path) as zf:
        return [(i.filename, zf.read(i)) for i in zf.infolist()]


def write_zip(path: Path, entries: list[tuple[str, bytes] | tuple[str, bytes, dict[str, Any]]], *, sort: bool = True) -> Path:
    rows = sorted(entries, key=lambda e: e[0]) if sort else entries
    with zipfile.ZipFile(path, "w") as zf:
        for e in rows:
            name, body = e[0], e[1]
            opts = e[2] if len(e) > 2 else {}
            zi = zipfile.ZipInfo(name, date_time=opts.get("date_time", pv.FIXED_DATE_TIME))
            zi.create_system = 3
            zi.external_attr = opts.get("mode", pv.FIXED_MODE) << 16
            zf.writestr(zi, body, compress_type=opts.get("compress", zipfile.ZIP_DEFLATED))
    return path


def resign(entries: list[tuple[str, bytes]], key: Ed25519PrivateKey, change: Callable[[dict[str, Any]], None] | None = None,
           *, refresh_files: bool = False) -> list[tuple[str, bytes]]:
    """The entries with the manifest changed by `change` (and the files list recomputed from the entries when asked), signed again."""
    body = dict(entries)
    m = json.loads(body[pv.MANIFEST_NAME])
    if refresh_files:
        m["files"] = [{"path": n, "sha256": hashlib.sha256(b).hexdigest(), "size": len(b)}
                      for n, b in sorted(body.items()) if n.startswith(pv.COMPONENT_PREFIX)]
    if change:
        change(m)
    mb = (json.dumps(m, ensure_ascii=False, indent=2) + "\n").encode("utf-8")  # every key kept (also one the contract does not know)
    body[pv.MANIFEST_NAME] = mb
    body[pv.SIG_NAME] = pv.sign(key, mb)
    return list(body.items())


def codes(r: pv.Result) -> set[str]:
    return set(r.codes)


def ok_verify(path: Path, key: Ed25519PrivateKey, **kw: Any) -> pv.Result:
    return pv.verify(path, keys={KID: key.public_key()}, **kw)


# ================================================================ the verifier

def test_a_good_package_verifies(tmp_path, key):
    p = build(tmp_path, key)
    r = ok_verify(p, key, file_name=p.name)
    assert r.ok, [f.line() for f in r.findings]
    assert r.signature_ok and r.version == "2.0.1-rc.12" and r.channel == "stable" and r.file_count == len(BASE_FILES) + 1
    assert p.name == "wiskey-ha-2.0.1-rc.12.zip"


def test_the_example_builder_is_deterministic(tmp_path, key):
    src = component(tmp_path, "2.0.1-rc.12")
    a = pv.build_package(src, meta(), key)
    b = pv.build_package(src, meta(), key)
    assert a[0] == b[0] and hashlib.sha256(a[1]).hexdigest() == hashlib.sha256(b[1]).hexdigest()
    # a junk file of a local run (bytecode, Finder) does not change the package
    (src / "__pycache__").mkdir()
    (src / "__pycache__" / "x.cpython-312.pyc").write_bytes(b"\x00junk")
    (src / ".DS_Store").write_bytes(b"junk")
    assert pv.build_package(src, meta(), key)[1] == a[1]


@pytest.mark.parametrize("bad_name,code", [
    ("custom_components/hikvision_intercom/../../evil.py", "path_unsafe"),
    ("/etc/evil.py", "path_unsafe"),
    ("C:/evil.py", "path_unsafe"),
    ("custom_components\\hikvision_intercom\\evil.py", "path_unsafe"),
    ("custom_components/other/evil.py", "path_not_allowed"),
    ("evil.py", "path_not_allowed"),
    ("custom_components/hikvision_intercom/__pycache__/x.cpython-312.pyc", "forbidden_file"),
    ("custom_components/hikvision_intercom/tests/test_x.py", "forbidden_file"),
    ("custom_components/hikvision_intercom/docs/x.md", "forbidden_file"),
    ("custom_components/hikvision_intercom/private/x.txt", "forbidden_file"),
    ("custom_components/hikvision_intercom/.env", "forbidden_file"),
    ("custom_components/hikvision_intercom/frontend/panel.js.map", "forbidden_file"),
    ("custom_components/hikvision_intercom/signing.pem", "forbidden_file"),
])
def test_unsafe_and_forbidden_paths_are_refused(tmp_path, key, bad_name, code):
    entries = entries_of(build(tmp_path, key)) + [(bad_name.replace("\\", "/"), b"x = 1\n")]
    p = write_zip(tmp_path / "bad.zip", entries)
    if "\\" in bad_name:  # written with "/" (zipfile converts on Windows), then the stored name bytes are patched back
        p.write_bytes(p.read_bytes().replace(bad_name.replace("\\", "/").encode(), bad_name.encode()))
    r = ok_verify(p, key)
    assert not r.ok and code in codes(r), [f.line() for f in r.findings]


def test_a_symlink_entry_is_refused(tmp_path, key):
    entries = entries_of(build(tmp_path, key)) + [("custom_components/hikvision_intercom/link.py", b"/etc/passwd", {"mode": stat.S_IFLNK | 0o777})]
    r = ok_verify(write_zip(tmp_path / "bad.zip", entries), key)
    assert "symlink" in codes(r)


def test_a_directory_entry_and_a_duplicate_are_refused(tmp_path, key):
    entries = entries_of(build(tmp_path, key))
    r = ok_verify(write_zip(tmp_path / "d.zip", entries + [("custom_components/hikvision_intercom/empty/", b"", {"mode": stat.S_IFDIR | 0o755})]), key)
    assert "directory_entry" in codes(r)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # zipfile warns about the duplicate it is asked to write
        with zipfile.ZipFile(tmp_path / "dup.zip", "w") as zf:
            for name, body in entries + [("custom_components/hikvision_intercom/__init__.py", b"again")]:
                zi = zipfile.ZipInfo(name, date_time=pv.FIXED_DATE_TIME)
                zi.external_attr = pv.FIXED_EXTERNAL_ATTR
                zf.writestr(zi, body, compress_type=zipfile.ZIP_DEFLATED)
    assert "duplicate_path" in codes(ok_verify(tmp_path / "dup.zip", key))


def test_an_extra_file_and_a_missing_file_are_refused(tmp_path, key):
    entries = entries_of(build(tmp_path, key))
    extra = write_zip(tmp_path / "extra.zip", entries + [("custom_components/hikvision_intercom/extra.py", b"x = 2\n")])
    assert codes(ok_verify(extra, key)) == {"file_extra"}
    missing = write_zip(tmp_path / "missing.zip", [e for e in entries if e[0] != "custom_components/hikvision_intercom/client/api.py"])
    assert codes(ok_verify(missing, key)) == {"file_missing"}


def test_a_changed_file_is_a_hash_and_size_mismatch(tmp_path, key):
    entries = [(n, (b + b"# changed\n") if n.endswith("client/api.py") else b) for n, b in entries_of(build(tmp_path, key))]
    assert codes(ok_verify(write_zip(tmp_path / "h.zip", entries), key)) == {"hash_mismatch", "size_mismatch"}
    same_size = [(n, b.replace(b"synthetic", b"SYNTHETIC")) if n.endswith("client/api.py") else (n, b) for n, b in entries_of(build(tmp_path / "2", key))]
    assert codes(ok_verify(write_zip(tmp_path / "h2.zip", same_size), key)) == {"hash_mismatch"}


def test_a_bad_signature_is_refused(tmp_path, key):
    p = build(tmp_path, key)
    other = Ed25519PrivateKey.generate()
    assert codes(pv.verify(p, keys={KID: other.public_key()})) == {"signature_bad"}, "signed by another key than the pinned one"
    entries = entries_of(p)
    tampered = [(n, b.replace(b"Synthetic test version", b"Synthetic test versioN")) if n == pv.MANIFEST_NAME else (n, b) for n, b in entries]
    assert codes(ok_verify(write_zip(tmp_path / "t.zip", tampered), key)) == {"signature_bad"}, "the manifest changed after signing"
    broken = [(n, b"not base64!\n") if n == pv.SIG_NAME else (n, b) for n, b in entries]
    assert codes(ok_verify(write_zip(tmp_path / "s.zip", broken), key)) == {"signature_invalid_format"}
    nosig = [(n, b) for n, b in entries if n != pv.SIG_NAME]
    assert codes(ok_verify(write_zip(tmp_path / "n.zip", nosig), key)) == {"signature_missing"}


def test_an_unknown_key_id_is_refused(tmp_path, key):
    p = build(tmp_path, key, key_id="someone-else")
    assert codes(ok_verify(p, key)) == {"unknown_key_id"}
    assert codes(pv.verify(p, keys={})) == {"unknown_key_id"}, "nothing pinned: nothing is accepted"


def test_wrong_domain_version_and_requirements_mismatch(tmp_path, key):
    src = component(tmp_path, "2.0.1-rc.12", domain="other_domain")
    _, data = pv.build_package(src, meta(), key)
    (tmp_path / "dom.zip").write_bytes(data)
    assert "domain_mismatch" in codes(ok_verify(tmp_path / "dom.zip", key))
    entries = entries_of(build(tmp_path / "b", key))
    v = write_zip(tmp_path / "v.zip", resign(entries, key, lambda m: m.update(version="2.0.1-rc.13")))
    assert codes(ok_verify(v, key)) == {"version_mismatch"}
    rq = write_zip(tmp_path / "r.zip", resign(entries, key, lambda m: m.update(requirements=["defusedxml==0.7.1"])))
    assert codes(ok_verify(rq, key)) == {"requirements_mismatch"}
    d2 = write_zip(tmp_path / "d2.zip", resign(entries, key, lambda m: m.update(domain="other_domain")))
    assert codes(ok_verify(d2, key)) == {"domain_mismatch"}


def test_the_manifest_schema_is_exact(tmp_path, key):
    entries = entries_of(build(tmp_path, key))
    for change in (lambda m: m.update(format=2), lambda m: m.update(channel="beta"), lambda m: m.update(git_sha="XYZ"),
                   lambda m: m.update(built_at="yesterday"), lambda m: m.pop("migrations"), lambda m: m.update(surprise=1),
                   lambda m: m.update(changelog={"he": "", "en": "x"}), lambda m: m.update(rollback_safe_to="9.9.9"),
                   lambda m: m.update(format=True)):
        r = ok_verify(write_zip(tmp_path / "m.zip", resign(entries, key, change)), key)
        assert codes(r) == {"manifest_field"}, [f.line() for f in r.findings]
    dup = dict(entries)[pv.MANIFEST_NAME].replace(b'"format": 1,', b'"format": 1, "format": 1,', 1)
    rows = [(n, dup if n == pv.MANIFEST_NAME else (pv.sign(key, dup) if n == pv.SIG_NAME else b)) for n, b in entries]
    assert "manifest_invalid" in codes(ok_verify(write_zip(tmp_path / "dup.zip", rows), key)), "a repeated key is refused"


def test_failed_or_empty_acceptance_is_refused(tmp_path, key):
    acc = dict(meta()["acceptance"])
    assert codes(ok_verify(build(tmp_path, key, acceptance={**acc, "failed": 1}), key)) == {"acceptance_failed"}
    assert codes(ok_verify(build(tmp_path / "e", key, acceptance={**acc, "passed": 0}), key)) == {"acceptance_empty"}
    r = ok_verify(build(tmp_path / "n", key, acceptance={**acc, "not_run": 3}), key)
    assert r.ok and any(f.code == "acceptance_not_run" for f in r.findings), "a declared NOT_RUN is shown, not hidden"


def test_a_lab_package_is_refused_at_a_customer_site(tmp_path, key):
    p = build(tmp_path, key, channel="lab")
    assert codes(ok_verify(p, key, site_is_lab=False)) == {"lab_package_at_customer_site"}
    assert ok_verify(p, key, site_is_lab=True).ok
    assert ok_verify(p, key, site_is_lab=None).ok, "the developer tool only reports the channel"
    assert ok_verify(build(tmp_path / "s", key), key, site_is_lab=False).ok, "a stable package goes anywhere"


def build_with(tmp: Path, key: Ed25519PrivateKey, extra: dict[str, bytes], version: str = "2.0.1-rc.12", **meta_over: Any) -> Path:
    src = component(tmp, version, extra=extra)
    name, data = pv.build_package(src, meta(**meta_over), key)
    out = tmp / "out-extra" / hashlib.sha256(repr(sorted(extra)).encode()).hexdigest()[:8] / name
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return out


LAB_BODY = b"def run():\n    return 'synthetic lab helper'\n"


@pytest.mark.parametrize("rel", ["akuvox_lab_service.py", "client/akuvox_lab.py", "tools/akuvox_lab_write.py",
                                 "vendor/akuvox/akuvox_lab_service.py", "sub/client/akuvox_lab.py", "x/tools/akuvox_lab_write.py"])
def test_a_stable_package_with_a_lab_only_file_is_refused(tmp_path, key, rel):
    """Arx's promise to WisKey (08.12): channel=stable + a lab-only path (suffix below custom_components/hikvision_intercom/) is refused,
    by the verifier the tool and the service share. The same files in a lab package are allowed at the lab."""
    p = build_with(tmp_path, key, {rel: LAB_BODY})
    r = ok_verify(p, key, site_is_lab=False, file_name=p.name)
    assert codes(r) == {"lab_file_in_stable_package"}
    assert [f.detail for f in r.findings if f.code == "lab_file_in_stable_package"] == [pv.COMPONENT_PREFIX + rel]
    assert codes(ok_verify(p, key, site_is_lab=True)) == {"lab_file_in_stable_package"}, "a stable package is refused at the lab too"
    lab = build_with(tmp_path / "lab", key, {rel: LAB_BODY}, channel="lab")
    assert ok_verify(lab, key, site_is_lab=True).ok, "a lab package may carry the lab files (at the lab only)"


@pytest.mark.parametrize("rel", ["my_akuvox_lab_service.py", "client/akuvox_lab.py.txt", "akuvox_lab.py", "client/akuvox_lab_v2.py",
                                 "tools/akuvox_lab_write.pyc.md", "clientx/akuvox_lab.py"])
def test_a_similar_name_is_not_a_lab_only_file(tmp_path, key, rel):
    p = build_with(tmp_path, key, {rel: LAB_BODY})
    assert ok_verify(p, key, site_is_lab=False).ok, rel


def test_the_lab_only_file_list_and_the_suffix_rule():
    assert pv.LAB_ONLY_FILES == ("akuvox_lab_service.py", "client/akuvox_lab.py", "tools/akuvox_lab_write.py")
    assert pv.is_lab_only_file(pv.COMPONENT_PREFIX + "client/akuvox_lab.py")
    assert not pv.is_lab_only_file("akuvox_lab_service.py"), "only below the integration's folder"
    assert not pv.is_lab_only_file("custom_components/other/akuvox_lab_service.py")


def test_the_verify_tool_and_the_service_refuse_a_lab_only_file_in_a_stable_package(site, capsys):
    p = build_with(site["tmp"] / "tool", site["key"], {"client/akuvox_lab.py": LAB_BODY})
    verify_tool = _script("wiskey_pkg_verify")
    assert verify_tool.main([str(p), "--pubkey", pv.public_key_b64(site["key"].public_key())]) == 1
    out = capsys.readouterr().out.strip().splitlines()
    assert out[-1] == "REFUSED" and any("lab_file_in_stable_package" in line for line in out)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.accept(site["settings"], p, site_is_lab=False, source="upload")
    assert exc.value.code == "package_refused" and {f["code"] for f in exc.value.findings} == {"lab_file_in_stable_package"}
    assert not site["target"].exists(), "nothing installed"


def test_the_lab_only_finding_has_a_hebrew_and_an_english_text():
    he = (REPO / "frontend" / "src" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    en = (REPO / "frontend" / "src" / "i18n" / "lang" / "en" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    assert "f_lab_file_in_stable_package: 'קובץ מעבדה בחבילה יציבה'" in he
    assert "f_lab_file_in_stable_package: 'A lab-only file in a stable package'" in en


def test_arx_never_calls_the_akuvox_lab_test_service(settings, monkeypatch):
    """Arx's promise to WisKey (08.12): hikvision_intercom.akuvox_lab_test is never called. ha_client.call_service is the add-on's one
    generic service-by-name path: the name is in DENIED_SERVICES and refused before any request (the bridge's execute and builder paths
    are allow-lists without it)."""
    from smplwise.errors import ApiError
    from smplwise.services import ha_client

    assert ("hikvision_intercom", "akuvox_lab_test") in ha_client.DENIED_SERVICES
    sent: list[str] = []

    class _Client:
        def post(self, url: str, **kw: Any) -> Any:
            sent.append(url)
            raise AssertionError("no request may leave for a denied service")

    monkeypatch.setattr(ha_client, "_rest_client", lambda s: _Client())
    monkeypatch.setattr(ha_client, "configured", lambda s: True)
    for domain, service in (("hikvision_intercom", "akuvox_lab_test"), ("HIKVISION_INTERCOM", " akuvox_lab_test ")):
        with pytest.raises(ApiError) as exc:
            ha_client.call_service(settings, domain, service, {})
        assert exc.value.status == 403 and exc.value.code == "service_denied"
    assert sent == []
    en = json.loads((REPO / "smplwise_vms" / "backend" / "smplwise" / "error_text_en.json").read_text(encoding="utf-8"))
    assert en["השירות חסום ואינו נקרא מהמערכת."] == "This service is blocked and is never called by the system."
    # the bridge: its execute allow-list and the automation builder's service rule never admit the name; no bridge source names it
    from bridge_loader import MIRROR, SRC, init_allowed_services, load
    assert ("hikvision_intercom", "akuvox_lab_test") not in init_allowed_services()
    assert load("config_policy").classify_service("hikvision_intercom.akuvox_lab_test") == (None, "service_not_allowed")
    for root in (SRC, MIRROR):
        for f in sorted(root.rglob("*.py")):
            assert "akuvox_lab_test" not in f.read_text(encoding="utf-8"), f"{f}: the bridge never names the service"


def test_oversize_and_zip_bomb_are_refused(tmp_path, key, monkeypatch):
    big = tmp_path / "big.zip"
    with open(big, "wb") as fh:
        fh.truncate(pv.MAX_ZIP_BYTES + 1)
    assert codes(pv.verify(big, keys={})) == {"zip_too_large"}
    # a bomb: 121 MB of zeros compress to almost nothing; the declared size refuses it before a byte is inflated
    entries = entries_of(build(tmp_path, key))
    bomb = tmp_path / "bomb.zip"
    with zipfile.ZipFile(bomb, "w") as zf:
        for name, body in entries:
            zi = zipfile.ZipInfo(name, date_time=pv.FIXED_DATE_TIME)
            zi.external_attr = pv.FIXED_EXTERNAL_ATTR
            zf.writestr(zi, body, compress_type=zipfile.ZIP_DEFLATED)
        zi = zipfile.ZipInfo("custom_components/hikvision_intercom/zeros.bin", date_time=pv.FIXED_DATE_TIME)
        zi.external_attr = pv.FIXED_EXTERNAL_ATTR
        zi.compress_type = zipfile.ZIP_DEFLATED
        with zf.open(zi, "w") as dst:
            chunk = bytes(1024 * 1024)
            for _ in range(121):
                dst.write(chunk)
    assert bomb.stat().st_size < 2 * 1024 * 1024
    assert "too_large_uncompressed" in codes(pv.verify(bomb, keys={KID: key.public_key()}))
    # a header that LIES (declares 10 bytes for 2 MB): the real size is counted while reading, never trusted
    liar = tmp_path / "liar.zip"
    write_zip(liar, entries + [("custom_components/hikvision_intercom/zz.bin", bytes(2 * 1024 * 1024))])
    raw = bytearray(liar.read_bytes())
    name = b"custom_components/hikvision_intercom/zz.bin"
    for sig, off_size in ((b"PK\x03\x04", 22), (b"PK\x01\x02", 24)):
        i = 0
        while (i := raw.find(sig, i)) != -1:
            nlen_off = 26 if sig == b"PK\x03\x04" else 28
            nlen = int.from_bytes(raw[i + nlen_off:i + nlen_off + 2], "little")
            hdr = 30 if sig == b"PK\x03\x04" else 46
            if raw[i + hdr:i + hdr + nlen] == name:
                raw[i + off_size:i + off_size + 4] = (10).to_bytes(4, "little")
            i += 4
    liar.write_bytes(bytes(raw))
    assert "zip_entry_corrupt" in codes(pv.verify(liar, keys={KID: key.public_key()}))
    # the file count
    monkeypatch.setattr(pv, "MAX_ENTRIES", 3)
    assert "too_many_files" in codes(ok_verify(build(tmp_path / "c", key), key))


def test_a_non_deterministic_zip_is_refused(tmp_path, key):
    entries = entries_of(build(tmp_path, key))
    stamped = [(n, b, {"date_time": (2026, 12, 8, 10, 0, 0)}) if n.endswith("__init__.py") else (n, b) for n, b in entries]
    assert codes(ok_verify(write_zip(tmp_path / "t.zip", stamped), key)) == {"not_deterministic"}
    stored = [(n, b, {"compress": zipfile.ZIP_STORED}) if n.endswith("panel.js") else (n, b) for n, b in entries]
    assert codes(ok_verify(write_zip(tmp_path / "s.zip", stored), key)) == {"not_deterministic"}
    exe = [(n, b, {"mode": 0o100755}) if n.endswith("panel.js") else (n, b) for n, b in entries]
    assert codes(ok_verify(write_zip(tmp_path / "x.zip", exe), key)) == {"not_deterministic"}
    unsorted = list(reversed(entries))
    assert codes(ok_verify(write_zip(tmp_path / "u.zip", unsorted, sort=False), key)) == {"not_deterministic"}


@pytest.mark.parametrize("body", [b"HOST = '192.168.1.64'\n", b"MAC = 'aa:bb:cc:dd:ee:ff'\n", b"K = '''-----BEGIN PRIVATE KEY-----'''\n"])
def test_a_secret_pattern_is_refused_by_path_only(tmp_path, key, body):
    src = component(tmp_path, "2.0.1-rc.12", extra={"leak.py": body})
    _, data = pv.build_package(src, meta(), key)
    (tmp_path / "l.zip").write_bytes(data)
    r = ok_verify(tmp_path / "l.zip", key)
    assert codes(r) == {"secret_pattern"}
    assert all(body.strip().decode(errors="ignore")[-12:] not in f.detail for f in r.findings), "the match itself is never printed"


# ---------------------------------------------------------------- SEC-2600-LOW finding 8b: the directory size before ZipFile()

_CD_ENTRY = struct.pack("<4s4B4HL2L5H2L", b"PK", 20, 3, 20, 0, 0, 8, 0, 0x21, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0) + b"a"  # 47 bytes


def crafted_directory(n: int, *, count: int | None, zip64: bool = False) -> bytes:
    """A file that is only a central directory of `n` one-letter entries (no local headers, no data: ZipFile reads only the directory
    when it opens a file). `count`: the entry count the end record declares; `zip64`: the counts are in a Zip64 end record."""
    cd = _CD_ENTRY * n
    if not zip64:
        c = min(count if count is not None else n, 0xFFFF)
        return cd + struct.pack("<4s4H2LH", b"PK", 0, 0, c, c, len(cd), 0, 0)
    c64 = count if count is not None else n
    rec = struct.pack("<4sQ2H2L4Q", b"PK", 44, 45, 45, 0, 0, c64, c64, len(cd), 0)
    loc = struct.pack("<4sLQL", b"PK", 0, len(cd), 1)
    return cd + rec + loc + struct.pack("<4s4H2LH", b"PK", 0, 0, 0xFFFF, 0xFFFF, 0xFFFFFFFF, 0xFFFFFFFF, 0)


@pytest.mark.parametrize("n, count, zip64", [
    (750_000, None, False),  # the review's case: 750,000 entries (the 16-bit count field says 65,535)
    (750_000, 1, False),  # the end record lies (one entry) over the same huge directory: ZipFile walks the directory by its size
    (200_000, None, True),  # the Zip64 end record carries the real count
    (200_000, 2, True),  # the Zip64 end record lies
])
def test_a_huge_zip_directory_is_refused_before_zipfile_parses_it(tmp_path, monkeypatch, key, n, count, zip64):
    p = tmp_path / "wiskey-ha-2.0.1.zip"
    p.write_bytes(crafted_directory(n, count=count, zip64=zip64))
    assert p.stat().st_size <= pv.MAX_ZIP_BYTES

    def parse(*a: Any, **kw: Any) -> Any:
        raise AssertionError("ZipFile() must not parse an oversize directory")

    monkeypatch.setattr(pv.zipfile, "ZipFile", parse)
    t0 = time.perf_counter()
    r = ok_verify(p, key)
    took = time.perf_counter() - t0
    assert codes(r) == {"too_many_files"}
    assert took < 2.0, f"refused in {took:.2f} s"


def test_the_directory_count_of_real_packages(tmp_path, key):
    p = build(tmp_path, key)
    data = p.read_bytes()
    with zipfile.ZipFile(p) as zf:
        n = len(zf.infolist())
    assert pv.directory_entries(data) == n
    commented = tmp_path / "c.zip"  # an archive comment moves the end record away from the file's end
    with zipfile.ZipFile(commented, "w") as zf:
        zf.writestr("a", b"x")
        zf.writestr("b", b"y")
        zf.comment = b"a comment"
    assert pv.directory_entries(commented.read_bytes()) == 2
    assert pv.directory_entries(b"not a zip file at all") is None
    assert pv.directory_entries(crafted_directory(3, count=None)) == 3
    assert pv.directory_entries(crafted_directory(3, count=40_000, zip64=True)) == 40_000
    assert ok_verify(p, key).ok, "a good package still verifies"


# ---------------------------------------------------------------- SEC-2600-LOW finding 8a: a pinned key's version floor

def test_a_key_floor_refuses_older_packages_and_no_floor_keeps_todays_behaviour(tmp_path, key):
    old, same, new = (build(tmp_path / v, key, v) for v in ("2.0.1-rc.10", "2.0.1-rc.11", "2.0.2"))
    for p in (old, same, new):
        assert ok_verify(p, key).ok, "no floor: every signed version verifies, as before"
        assert ok_verify(p, key, min_versions={"another-key": "9.0.0"}).ok, "another key's floor does not apply"
    floor = {KID: "2.0.1-rc.11"}
    r = ok_verify(old, key, min_versions=floor)
    assert codes(r) == {"below_min_version"} and r.signature_ok
    assert [f.detail for f in r.findings if f.code == "below_min_version"] == [f"below 2.0.1-rc.11, the lowest version key {KID} may deliver"]
    assert ok_verify(same, key, min_versions=floor).ok and ok_verify(new, key, min_versions=floor).ok
    # a bad signature is refused for that alone (the floor is applied to a package whose signature holds)
    other = Ed25519PrivateKey.generate()
    assert codes(pv.verify(old, keys={KID: other.public_key()}, min_versions=floor)) == {"signature_bad"}


def test_the_key_file_floor_loader(tmp_path, key):
    assert pv.load_key_floors(wp.PINNED_KEYS_PATH) == {}, "the shipped key has no floor: today's behaviour"
    pub = pv.public_key_b64(key.public_key())
    f = tmp_path / "keys.json"
    f.write_text(json.dumps({"keys": [
        {"key_id": KID, "public_key": pub, "min_version": "2.0.1-rc.11"},
        {"key_id": "plain", "public_key": pub},
        {"key_id": "null-floor", "public_key": pub, "min_version": None},
        {"key_id": "bad-floor", "public_key": pub, "min_version": "not a version"},
        {"key_id": "num-floor", "public_key": pub, "min_version": 2},
        {"key_id": "revoked", "public_key": pub, "min_version": "1.0.0", "revoked": True},
    ]}), encoding="utf-8")
    assert sorted(pv.load_pinned_keys(f)) == sorted([KID, "plain", "null-floor"]), "an unreadable floor pins nothing (fail closed)"
    assert pv.load_key_floors(f) == {KID: "2.0.1-rc.11"}
    assert codes(pv.verify(build(tmp_path, key, "2.0.1-rc.10"), keys=pv.load_pinned_keys(f), min_versions=pv.load_key_floors(f))) == {
        "below_min_version"}


def test_the_file_name_must_carry_the_version(tmp_path, key):
    p = build(tmp_path, key)
    assert codes(ok_verify(p, key, file_name="wiskey-ha-latest.zip")) == {"file_name_mismatch"}


# the one WisKey key the owner approved on 08.12.2026 (public part only; PEM sha256 57cab321...cd983e)
WISKEY_2026_12 = "lR+i8MTbmyDcJCmp/3pKHOWHnaq36+y2J7h3kFuaiCY="


def test_the_pinned_key_file_pins_only_the_approved_key_and_the_loader_is_strict(tmp_path, key):
    shipped = json.loads(wp.PINNED_KEYS_PATH.read_text(encoding="utf-8"))
    assert [k["key_id"] for k in shipped["keys"]] == ["wiskey-2026-12"], "only the owner-approved WisKey key is pinned"
    assert all("private" not in k and "d" not in k for k in shipped["keys"]), "never a private key"
    loaded = pv.load_pinned_keys(wp.PINNED_KEYS_PATH)
    assert list(loaded) == ["wiskey-2026-12"]
    assert pv.public_key_b64(loaded["wiskey-2026-12"]) == WISKEY_2026_12
    other = Ed25519PrivateKey.generate()
    f = tmp_path / "keys.json"
    f.write_text(json.dumps({"keys": [{"key_id": KID, "public_key": pv.public_key_b64(key.public_key())},
                                      {"key_id": "old", "public_key": pv.public_key_b64(other.public_key()), "revoked": True},
                                      {"key_id": "bad", "public_key": "!!"}, {"key_id": "../x", "public_key": pv.public_key_b64(key.public_key())}]}),
                 encoding="utf-8")
    assert list(pv.load_pinned_keys(f)) == [KID]
    pem = key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    assert pv.public_key_b64(pv.public_key_from_text(pem.decode())) == pv.public_key_b64(key.public_key())
    assert codes(pv.verify(build(tmp_path, key), keys=pv.load_pinned_keys(f))) == set()


# ================================================================ the service: store, install, rollback

@pytest.fixture()
def site(tmp_path, monkeypatch, settings, key):
    cfg = tmp_path / "ha"
    (cfg / "custom_components").mkdir(parents=True)
    (cfg / "configuration.yaml").write_text("default_config:\n", encoding="utf-8")
    (cfg / "custom_components" / "other_integration").mkdir()
    (cfg / "custom_components" / "other_integration" / "manifest.json").write_text("{}", encoding="utf-8")
    vendor = tmp_path / "vendor"
    vendor.mkdir()
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(cfg))
    monkeypatch.setenv("SW_WISKEY_VENDOR_DIR", str(vendor))
    pin_ha_version(monkeypatch, None)
    wp.EXTRA_KEYS[KID] = key.public_key()
    return {"cfg": cfg, "target": cfg / "custom_components" / "hikvision_intercom", "vendor": vendor, "settings": settings, "key": key,
            "tmp": tmp_path}


_REAL_HA_VERSION = wp._ha_version


def pin_ha_version(monkeypatch, version: str | None) -> None:
    """The Home Assistant version the package rule `ha_min` is checked against (wiskey_package._ha_version reads ha_sync.STATE).
    Gate 2620r1: STATE.ha_version is process-wide and not reset between tests (ha_sync's reset puts back only the link), so a test
    run earlier in the same process whose app synced with a fake Home Assistant (2026.9.x) left it older than these packages'
    ha_min 2026.11.0, and every package was refused `ha_too_old`. Pinned per test; None = unknown, so the rule is not checked
    (a site whose sync has not answered yet). Both the state and the reader are pinned: a sync thread a previous test left running
    cannot change the answer in the middle of this test."""
    from smplwise.services import ha_sync

    monkeypatch.setattr(ha_sync.STATE, "ha_version", version)
    monkeypatch.setattr(wp, "_ha_version", lambda: version)


def test_a_package_for_a_newer_home_assistant_is_refused_and_an_unknown_version_is_not_checked(site, monkeypatch):
    """The `ha_min` rule itself, read from the sync state the way the service reads it: an older known Home Assistant refuses,
    the same or a newer one passes, an unknown one is not checked."""
    from smplwise.services import ha_sync

    monkeypatch.setattr(wp, "_ha_version", _REAL_HA_VERSION)
    monkeypatch.setattr(ha_sync.STATE, "ha_version", "2026.10.4")
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.12")
    assert {f["code"] for f in exc.value.findings} == {"ha_too_old"}
    for ok in ("2026.11.0", "2026.12.1", None):
        monkeypatch.setattr(ha_sync.STATE, "ha_version", ok)
        found = wp.check(build(site["tmp"] / f"c-{ok}", site["key"]), site_is_lab=False).findings
        assert "ha_too_old" not in {f.code for f in found}, (ok, found)


def tree(d: Path) -> dict[str, str]:
    return {p.relative_to(d).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(d.rglob("*")) if p.is_file()}


def accept(site: dict[str, Any], version: str, *, lab: bool = False, **meta_over: Any) -> dict[str, Any]:
    p = build(site["tmp"] / f"b-{version}-{len(meta_over)}-{hashlib.sha256(repr(meta_over).encode()).hexdigest()[:6]}", site["key"], version, **meta_over)
    return wp.accept(site["settings"], p, site_is_lab=lab, source="upload")


def test_good_package_installs_and_reports_restart(site):
    res = accept(site, "2.0.1-rc.12")
    assert res["ok"] and res["code"] == "stored"
    assert accept(site, "2.0.1-rc.12")["code"] == "already_stored", "the same bytes again change nothing"
    other_before = tree(site["cfg"] / "custom_components" / "other_integration")
    out = wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    assert out["code"] == "installed" and out["restart_needed"] is True and out["files"] == len(BASE_FILES) + 1
    assert wp.read_installed_version(site["target"]) == "2.0.1-rc.12"
    assert set(tree(site["target"])) == {"manifest.json", *BASE_FILES}
    st = wp.status(site["settings"], site_is_lab=False)
    assert st["installed"]["integrity"] == "match" and st["restart_needed"] is True and st["packages"][0]["installed"] is True
    assert tree(site["cfg"] / "custom_components" / "other_integration") == other_before, "no other integration is touched"
    assert [p.name for p in (site["cfg"] / "custom_components").iterdir() if p.name.startswith(".")] == [], "no staging left"
    assert wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)["code"] == "already_installed"
    assert wp.acknowledge_restart(site["settings"]) is True and wp.status(site["settings"], site_is_lab=False)["restart_needed"] is False


def test_a_changed_installed_file_is_reported_as_modified(site):
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    (site["target"] / "client" / "api.py").write_text("tampered = True\n", encoding="utf-8")
    inst = wp.status(site["settings"], site_is_lab=False)["installed"]
    assert inst["integrity"] == "modified" and inst["changed"] == 1
    out = wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    assert out["code"] == "installed", "the same version over a changed tree is a repair, not a no-op"
    assert wp.status(site["settings"], site_is_lab=False)["installed"]["integrity"] == "match"
    (site["target"] / "manifest.json").write_text(json.dumps({"domain": "hikvision_intercom", "version": "9.9.9"}), encoding="utf-8")
    assert wp.status(site["settings"], site_is_lab=False)["installed"]["integrity"] == "replaced"


def test_a_lab_package_is_refused_unless_the_site_is_the_lab(site):
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.12", channel="lab")
    assert exc.value.code == "package_refused" and {f["code"] for f in exc.value.findings} == {"lab_package_at_customer_site"}
    assert accept(site, "2.0.1-rc.12", lab=True, channel="lab")["ok"]
    with pytest.raises(wp.PackageRefused) as exc:  # the lab flag was turned off after the upload: install checks again
        wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    assert exc.value.code == "package_refused" and not site["target"].exists()
    assert wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=True)["code"] == "installed"


def test_a_failed_acceptance_and_a_too_new_arx_are_refused(site):
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.12", acceptance={"suite": "s", "passed": 3, "failed": 2, "not_run": 0, "report_sha256": "c" * 64})
    assert {f["code"] for f in exc.value.findings} == {"acceptance_failed"}
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.13", arx_min="99.0.0")
    assert {f["code"] for f in exc.value.findings} == {"arx_too_old"}
    assert wp.status(site["settings"], site_is_lab=False)["packages"] == []


def test_a_package_below_the_key_floor_is_refused_on_a_site_without_a_folder(site):
    """SEC-2600-LOW finding 8a: the replay case - no WisKey folder installed yet, so the downgrade rules do not apply; the key's
    `min_version` still refuses an old signed package, at upload and again at install (a package stored before the floor was pinned)."""
    assert accept(site, "2.0.1-rc.10")["ok"], "no floor yet: today's behaviour"
    wp.EXTRA_FLOORS[KID] = "2.0.1-rc.11"
    row = [p for p in wp.status(site["settings"], site_is_lab=False)["packages"] if p["version"] == "2.0.1-rc.10"]
    assert row and row[0]["refused"] == "below_min_version" and row[0]["installed"] is False
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.10", site_is_lab=False)
    assert exc.value.code == "package_refused" and {f["code"] for f in exc.value.findings} == {"below_min_version"}
    assert not site["target"].exists() and wp.status(site["settings"], site_is_lab=False)["last_result"]["code"] == "package_refused"
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.9")
    assert {f["code"] for f in exc.value.findings} == {"below_min_version"}
    assert accept(site, "2.0.1-rc.11")["ok"]
    assert wp.install(site["settings"], "2.0.1-rc.11", site_is_lab=False)["code"] == "installed"


def test_the_same_version_with_other_content_is_never_overwritten(site):
    accept(site, "2.0.1-rc.12")
    with pytest.raises(wp.PackageRefused) as exc:
        accept(site, "2.0.1-rc.12", migrations="a different build of the same version")
    assert exc.value.code == "version_conflict"


def test_downgrade_is_refused_and_allowed_only_within_rollback_safe_to(site):
    accept(site, "2.0.1-rc.10")
    accept(site, "2.0.1-rc.12", rollback_safe_to="2.0.1-rc.11")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.10", site_is_lab=False)
    assert exc.value.code == "downgrade_refused"
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.10", site_is_lab=False, allow_downgrade=True)
    assert exc.value.code == "downgrade_not_safe", "rc.10 is older than the installed package's rollback_safe_to (rc.11)"
    assert wp.read_installed_version(site["target"]) == "2.0.1-rc.12"
    # a package whose rollback_safe_to allows it
    accept(site, "2.0.1-rc.13", rollback_safe_to="2.0.1-rc.10")
    wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    out = wp.install(site["settings"], "2.0.1-rc.10", site_is_lab=False, allow_downgrade=True)
    assert out["code"] == "installed" and wp.read_installed_version(site["target"]) == "2.0.1-rc.10"
    # an empty rollback_safe_to (a migration forbids rollback) refuses every downgrade
    accept(site, "2.0.2", rollback_safe_to="")
    wp.install(site["settings"], "2.0.2", site_is_lab=False)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False, allow_downgrade=True)
    assert exc.value.code == "downgrade_not_safe"


def test_a_failure_half_way_through_the_extraction_leaves_the_old_version_intact(site):
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    before = tree(site["target"])
    accept(site, "2.0.1-rc.13")

    def boom(index: int, name: str) -> None:
        if index == 2:
            raise OSError("disk full (simulated)")

    wp.EXTRACT_HOOK = boom
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    assert exc.value.code == "extract_failed"
    assert tree(site["target"]) == before and wp.read_installed_version(site["target"]) == "2.0.1-rc.12"
    assert [p.name for p in (site["cfg"] / "custom_components").iterdir() if p.name.startswith(".")] == []
    assert wp.status(site["settings"], site_is_lab=False)["backups"] == [], "nothing changed, so no backup was kept"
    assert wp.status(site["settings"], site_is_lab=False)["last_result"]["code"] == "extract_failed"


def test_a_failed_swap_puts_the_old_folder_back(site, monkeypatch):
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    before = tree(site["target"])
    accept(site, "2.0.1-rc.13")
    real = Path.rename

    def rename(self: Path, target: Any) -> Any:
        if self.name.startswith(wp.STAGING_PREFIX):
            raise OSError("rename refused (simulated)")
        return real(self, target)

    monkeypatch.setattr(Path, "rename", rename)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    monkeypatch.setattr(Path, "rename", real)
    assert exc.value.code == "swap_failed" and tree(site["target"]) == before
    assert [p.name for p in (site["cfg"] / "custom_components").iterdir() if p.name.startswith(".")] == []


class _Stop(BaseException):
    """The add-on process stopping (not an OSError: nothing in the module catches it, as nothing runs after a real kill)."""


def _hidden(site: dict[str, Any]) -> list[str]:
    return sorted(p.name for p in (site["cfg"] / "custom_components").iterdir() if p.name.startswith("."))


def test_a_stop_between_the_two_renames_puts_the_old_folder_back(site, monkeypatch):
    """SEC-2600-LOW finding 7: the add-on stops after the old folder was set aside and before the staged one was renamed in. The next
    status read (GET /wiskey/package) must put the old folder back, not delete it."""
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    before = tree(site["target"])
    accept(site, "2.0.1-rc.13")
    real = Path.rename

    def rename(self: Path, target: Any) -> Any:
        if self.name.startswith(wp.STAGING_PREFIX):
            raise _Stop()
        return real(self, target)

    monkeypatch.setattr(Path, "rename", rename)
    with pytest.raises(_Stop):
        wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    monkeypatch.setattr(Path, "rename", real)
    # the crash state: no integration folder, the old tree aside, the staged tree beside it
    assert not site["target"].exists()
    hidden = _hidden(site)
    assert len(hidden) == 2 and sum(n.startswith(wp.OLD_PREFIX) for n in hidden) == 1 and sum(n.startswith(wp.STAGING_PREFIX) for n in hidden) == 1
    st = wp.status(site["settings"], site_is_lab=False)
    assert tree(site["target"]) == before and wp.read_installed_version(site["target"]) == "2.0.1-rc.12"
    assert st["installed"]["state"] == "present" and st["installed"]["version"] == "2.0.1-rc.12" and st["installed"]["integrity"] == "match"
    assert _hidden(site) == [], "the staged copy is removed, the old one is back in place"
    assert wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)["code"] == "installed"
    assert wp.read_installed_version(site["target"]) == "2.0.1-rc.13" and _hidden(site) == []


def test_the_install_sweep_also_puts_the_old_folder_back(site):
    """The same crash state found by the next install (not a status read): the old folder comes back first, so the downgrade rules and
    the backup see the real installed version."""
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    before = tree(site["target"])
    cc = site["cfg"] / "custom_components"
    site["target"].rename(cc / (wp.OLD_PREFIX + "aaaaaaaaaaaa"))
    accept(site, "2.0.1-rc.11")
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.11", site_is_lab=False)
    assert exc.value.code == "downgrade_refused", "the put-back rc.12 is what the downgrade rule compares with"
    assert tree(site["target"]) == before and _hidden(site) == []


def test_with_two_old_folders_and_no_target_nothing_is_deleted(site):
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    cc = site["cfg"] / "custom_components"
    shutil.copytree(site["target"], cc / (wp.OLD_PREFIX + "bbbbbbbbbbbb"))
    site["target"].rename(cc / (wp.OLD_PREFIX + "aaaaaaaaaaaa"))
    (cc / (wp.STAGING_PREFIX + "cccccccccccc")).mkdir()
    wp.status(site["settings"], site_is_lab=False)
    assert not site["target"].exists(), "which folder was the integration last is not known: nothing is guessed"
    assert _hidden(site) == [wp.OLD_PREFIX + "aaaaaaaaaaaa", wp.OLD_PREFIX + "bbbbbbbbbbbb"], "both kept; only the staging folder went"


def test_an_old_folder_beside_a_present_target_is_still_removed(site):
    accept(site, "2.0.1-rc.12")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    before = tree(site["target"])
    cc = site["cfg"] / "custom_components"
    shutil.copytree(site["target"], cc / (wp.OLD_PREFIX + "aaaaaaaaaaaa"))
    wp.status(site["settings"], site_is_lab=False)
    assert _hidden(site) == [] and tree(site["target"]) == before


def test_rollback_restores_the_newest_backup(site):
    accept(site, "2.0.1-rc.12", rollback_safe_to="2.0.1-rc.10")
    accept(site, "2.0.1-rc.13", rollback_safe_to="2.0.1-rc.12")
    with pytest.raises(wp.PackageRefused) as exc:
        wp.rollback(site["settings"])
    assert exc.value.code == "no_backup"
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    first = tree(site["target"])
    wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    assert [b["version"] for b in wp.status(site["settings"], site_is_lab=False)["backups"]] == ["2.0.1-rc.12"]
    wp.acknowledge_restart(site["settings"])
    out = wp.rollback(site["settings"])
    assert out["code"] == "rolled_back" and out["version"] == "2.0.1-rc.12" and out["from_version"] == "2.0.1-rc.13"
    assert tree(site["target"]) == first
    st = wp.status(site["settings"], site_is_lab=False)
    assert st["restart_needed"] is True and st["installed"]["integrity"] == "match", "the record of rc.12 came back with its backup"
    assert st["backups"] == [], "the used backup is gone; rc.13 is still a stored package"


def test_rollback_is_refused_past_rollback_safe_to(site):
    accept(site, "2.0.1-rc.12")
    accept(site, "2.0.1-rc.13", rollback_safe_to="")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    wp.install(site["settings"], "2.0.1-rc.13", site_is_lab=False)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.rollback(site["settings"])
    assert exc.value.code == "rollback_not_safe" and wp.read_installed_version(site["target"]) == "2.0.1-rc.13"


def test_a_manual_install_is_backed_up_before_the_first_package(site):
    site["target"].mkdir()
    (site["target"] / "manifest.json").write_text(json.dumps({"domain": "hikvision_intercom", "version": "2.0.0-rc.37"}), encoding="utf-8")
    (site["target"] / "old.py").write_text("OLD = True\n", encoding="utf-8")
    manual = tree(site["target"])
    assert wp.status(site["settings"], site_is_lab=False)["installed"] | {} == {
        "state": "present", "version": "2.0.0-rc.37", "integrity": "unknown", "changed": 0, "from_package": False, "installed_at": None,
        "rollback_safe_to": None}
    accept(site, "2.0.1-rc.12", rollback_safe_to="2.0.0-rc.30")
    wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    assert "old.py" not in tree(site["target"])
    wp.rollback(site["settings"])
    assert tree(site["target"]) == manual, "the hand-installed tree comes back exactly"


def test_keeps_three_packages_and_three_backups(site):
    for i in range(10, 15):
        accept(site, f"2.0.1-rc.{i}")
        wp.install(site["settings"], f"2.0.1-rc.{i}", site_is_lab=False)
    st = wp.status(site["settings"], site_is_lab=False)
    assert [p["version"] for p in st["packages"]] == ["2.0.1-rc.14", "2.0.1-rc.13", "2.0.1-rc.12", "2.0.1-rc.11"]
    assert [b["version"] for b in st["backups"]] == ["2.0.1-rc.13", "2.0.1-rc.12", "2.0.1-rc.11"]


def test_a_bundled_package_is_offered_and_installed(site):
    """WISKEY-BUNDLE-2631 changed the bundled folder into the slot: ONE package with its checksum line (tests/test_wiskey_bundle_2631.py
    has every slot rule); a second file makes the whole slot invalid and nothing of it is offered."""
    p = build(site["tmp"] / "vb", site["key"], "2.0.1-rc.20")
    (site["vendor"] / p.name).write_bytes(p.read_bytes())
    (site["vendor"] / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n", encoding="ascii")
    st = wp.status(site["settings"], site_is_lab=False)
    assert [(b["file"], b["ok"]) for b in st["bundled"]] == [("wiskey-ha-2.0.1-rc.20.zip", True)]
    assert st["packages"][0]["version"] == "2.0.1-rc.20" and st["packages"][0]["source"] == "bundled"
    (site["vendor"] / "wiskey-ha-9.9.9.zip").write_bytes(b"not a zip")
    st = wp.status(site["settings"], site_is_lab=False)
    assert [(b["file"], b["ok"]) for b in st["bundled"]] == [("wiskey-ha-2.0.1-rc.20.zip", False), ("wiskey-ha-9.9.9.zip", False)]
    assert st["packages"] == [] and st["bundle"]["state"] == "invalid" and "bundle_multiple_packages" in st["bundle"]["codes"]
    (site["vendor"] / "wiskey-ha-9.9.9.zip").unlink()
    assert wp.install(site["settings"], "2.0.1-rc.20", site_is_lab=False)["code"] == "installed"
    assert wp.status(site["settings"], site_is_lab=False)["packages"][0]["accepted_at"], "installing stored it"


def test_no_ha_config_mapping_is_a_closed_refusal(site, monkeypatch):
    accept(site, "2.0.1-rc.12")
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(site["tmp"] / "nowhere"))
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.0.1-rc.12", site_is_lab=False)
    assert exc.value.code == "ha_config_not_mapped"


# ================================================================ the API: permissions, audit, upload

def _audit_rows(settings, prefix: str) -> list[dict[str, Any]]:
    db = Database(settings.db_path)
    with db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT action, decision, reason, details_json FROM audit_log WHERE action LIKE ? ORDER BY id",
                                              (prefix + "%",))]


def _zip_bytes(site: dict[str, Any], version: str, **over: Any) -> bytes:
    return build(site["tmp"] / f"api-{version}-{len(over)}", site["key"], version, **over).read_bytes()


def test_api_upload_install_rollback_and_audit(client, site, settings):
    r = client.get(API)
    assert r.status_code == 200, r.text
    assert r.json()["installed"]["state"] == "absent" and r.json()["keys_pinned"] == 2 and r.json()["lab_site"] is False
    r = client.post(API + "/upload", files={"file": ("wiskey-ha-2.0.1-rc.12.zip", _zip_bytes(site, "2.0.1-rc.12"), "application/zip")})
    assert r.status_code == 200, r.text
    assert r.json()["packages"][0]["version"] == "2.0.1-rc.12" and r.json()["last_result"]["code"] == "stored"
    r = client.post(API + "/upload", files={"file": ("x.zip", _zip_bytes(site, "2.0.1-rc.13", channel="lab"), "application/zip")})
    assert r.status_code == 422 and r.json()["code"] == "package_refused", r.text
    assert {f["code"] for f in r.json()["details"]["findings"]} == {"lab_package_at_customer_site"}
    r = client.post(API + "/install", json={"version": "2.0.1-rc.12"})
    assert r.status_code == 200 and r.json()["restart_needed"] is True and r.json()["installed"]["version"] == "2.0.1-rc.12", r.text
    r = client.post(API + "/install", json={"version": "1.0.0", "allow_downgrade": True})
    assert r.status_code == 404 and r.json()["code"] == "package_not_found"
    r = client.post(API + "/rollback")
    assert r.status_code == 409 and r.json()["code"] == "no_backup"
    r = client.post(API + "/restart-done")
    assert r.status_code == 200 and r.json()["restart_needed"] is False
    r = client.put(API + "/site", json={"lab": True})
    assert r.status_code == 200 and r.json()["lab_site"] is True
    r = client.post(API + "/install", json={"version": "2.0.1-rc.12", "extra": 1})
    assert r.status_code == 422, "the request body is strict"
    rows = _audit_rows(settings, "wiskey.package.")
    assert [(x["action"], x["decision"], x["reason"]) for x in rows] == [
        ("wiskey.package.uploaded", "allowed", None),
        ("wiskey.package.uploaded", "denied", "package_refused"),
        ("wiskey.package.installed", "allowed", None),
        ("wiskey.package.installed", "denied", "package_not_found"),
        ("wiskey.package.rolled_back", "denied", "no_backup"),
        ("wiskey.package.restart_acknowledged", "allowed", None),
    ]
    assert json.loads(rows[1]["details_json"])["codes"] == ["lab_package_at_customer_site"]
    up = json.loads(rows[0]["details_json"])
    assert up["version"] == "2.0.1-rc.12" and len(up["zip_sha256"]) == 64
    site_rows = [x for x in _audit_rows(settings, "settings.changed") if '"wiskey.package.lab_site"' in (x["details_json"] or "")]
    assert [json.loads(x["details_json"]) for x in site_rows] == [{"key": wp.LAB_KEY, "before": "off", "after": "on"}]


def test_api_refuses_a_non_system_admin_and_audits_it(client, site, settings):
    bind(client, settings, "otto", "site_admin", "installation", "*")
    zb = _zip_bytes(site, "2.0.1-rc.12")
    for method, path, kw in (("get", API, {}), ("post", API + "/upload", {"files": {"file": ("a.zip", zb, "application/zip")}}),
                             ("post", API + "/install", {"json": {"version": "2.0.1-rc.12"}}), ("post", API + "/rollback", {}),
                             ("put", API + "/site", {"json": {"lab": True}}), ("post", API + "/restart-done", {})):
        r = getattr(client, method)(path, headers=as_user("otto"), **kw)
        assert r.status_code == 403, (path, r.text)
    assert wp.status(settings, site_is_lab=False)["packages"] == [] and not site["target"].exists()
    # a site administrator lacks system.configure at the installation: require() writes one denied row per call
    denied = [x for x in _audit_rows(settings, "system.configure") if x["decision"] == "denied"]
    assert len(denied) == 6, denied
    # one who holds system.configure but is not a system administrator: the gate's own row names the action
    r = client.get(API, headers=as_user("nobody"))
    assert r.status_code == 403


def test_api_upload_has_a_size_cap(client, site):
    from smplwise import body_limit

    n, name = body_limit.route_limit("POST", "/api/v1/wiskey/package/upload", site["settings"])
    assert name == "wiskey_package" and n == pv.MAX_ZIP_BYTES + body_limit.MULTIPART_SLACK


def test_the_service_cap_stops_an_oversize_stream(site, monkeypatch):
    monkeypatch.setattr(wp, "UPLOAD_MAX_BYTES", 1000)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.receive_upload(site["settings"], io.BytesIO(bytes(5000)), site_is_lab=False)
    assert exc.value.code == "too_large" and exc.value.status == 413
    assert list(wp.incoming_dir(site["settings"]).iterdir()) == [], "the partial upload is removed"


# ================================================================ the developer tools

def _script(name: str):
    path = REPO / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.path.insert(0, str(path.parent))
    try:
        spec.loader.exec_module(mod)
    finally:
        sys.path.remove(str(path.parent))
    return mod


def test_the_tools_build_the_same_bytes_twice_and_verify_ok(tmp_path, key, capsys):
    build_tool = _script("wiskey_pkg_build_example")
    verify_tool = _script("wiskey_pkg_verify")
    src = component(tmp_path, "2.0.1-rc.12")
    keyfile = tmp_path / "k.pem"
    keyfile.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    metafile = tmp_path / "meta.json"
    metafile.write_text(json.dumps(meta()), encoding="utf-8")
    shas = []
    for out in ("o1", "o2"):
        assert build_tool.main([str(src), "--key", str(keyfile), "--meta", str(metafile), "--out", str(tmp_path / out)]) == 0
        assert capsys.readouterr().out.strip().splitlines()[-1] == "OK"
        shas.append(hashlib.sha256((tmp_path / out / "wiskey-ha-2.0.1-rc.12.zip").read_bytes()).hexdigest())
    assert shas[0] == shas[1]
    pub = tmp_path / "k.pub.pem"
    pub.write_bytes(key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))
    pkg = tmp_path / "o1" / "wiskey-ha-2.0.1-rc.12.zip"
    assert verify_tool.main([str(pkg), "--pubkey", str(pub)]) == 0
    out = capsys.readouterr().out.strip().splitlines()
    assert out[-1] == "OK" and any("channel" in line for line in out)
    assert verify_tool.main([str(pkg), "--pubkey", pv.public_key_b64(key.public_key()), "--site", "customer"]) == 0
    assert capsys.readouterr().out.strip().splitlines()[-1] == "OK"
    assert verify_tool.main([str(pkg)]) == 1, "nothing pinned in this build: refused"
    out = capsys.readouterr().out.strip().splitlines()
    assert out[-1] == "REFUSED" and any("unknown_key_id" in line for line in out)
    assert verify_tool.main([str(pkg), "--pubkey", str(keyfile)]) == 1, "a private key is never accepted as --pubkey"
    assert "pubkey_is_private" in capsys.readouterr().out
    other = Ed25519PrivateKey.generate()
    assert verify_tool.main([str(pkg), "--pubkey", pv.public_key_b64(other.public_key())]) == 1
    assert capsys.readouterr().out.strip().splitlines()[-1] == "REFUSED"


def test_the_build_tool_never_writes_into_the_repository(tmp_path, key, capsys):
    build_tool = _script("wiskey_pkg_build_example")
    src = component(tmp_path, "2.0.1-rc.12")
    keyfile = tmp_path / "k.pem"
    keyfile.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    metafile = tmp_path / "meta.json"
    metafile.write_text(json.dumps(meta()), encoding="utf-8")
    assert build_tool.main([str(src), "--key", str(keyfile), "--meta", str(metafile), "--out", str(REPO / "should-not-exist")]) == 1
    assert "output_inside_repository" in capsys.readouterr().out and not (REPO / "should-not-exist").exists()
    assert build_tool.main(["--new-key", str(REPO / "should-not-exist.pem")]) == 1 and not (REPO / "should-not-exist.pem").exists()


def test_the_verifier_core_is_standalone():
    """WisKey runs the verifier outside Arx: the shared core imports only the standard library and `cryptography`."""
    import ast

    tree = ast.parse((Path(pv.__file__)).read_text(encoding="utf-8"))
    mods = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            mods |= {a.name.split(".")[0] for a in node.names}
        elif isinstance(node, ast.ImportFrom):
            assert node.level == 0, "no relative import"
            mods.add((node.module or "").split(".")[0])
    assert mods <= {"__future__", "base64", "binascii", "hashlib", "io", "json", "os", "re", "stat", "struct", "zipfile", "zlib", "dataclasses",
                    "pathlib", "typing", "cryptography"}, mods


def test_no_wiskey_package_or_key_is_tracked():
    """WISKEY-BUNDLE-2631 (owner decision 11.12): a signed stable package may ship ONLY in the slot smplwise_vms/wiskey_bundled/ (its
    notice + at most one package + its checksum line); the 2.59 vendor folder is retired and ignored; no key is ever in the slot."""
    assert not (REPO / "smplwise_vms" / "vendor" / "wiskey" / "README.txt").exists()
    slot = REPO / "smplwise_vms" / "wiskey_bundled"
    names = sorted(p.name for p in slot.iterdir())
    zips = [n for n in names if n.endswith(".zip")]
    assert names == sorted(["NOTICE.txt", *zips, *(["CHECKSUMS.sha256"] if zips else [])]) and len(zips) <= 1, names
    assert not [n for n in names if n.endswith((".pem", ".key", ".sig", ".json"))]
    rules = [ln.strip() for ln in (REPO / ".gitignore").read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.startswith("#")]
    assert "smplwise_vms/vendor/" in rules and not [r for r in rules if "wiskey_bundled" in r], "the slot itself is tracked"
