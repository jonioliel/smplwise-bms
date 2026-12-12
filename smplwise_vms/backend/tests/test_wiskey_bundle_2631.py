"""WISKEY-BUNDLE-2631: the WisKey package included in the add-on (owner decision 11.12) - the bundle slot, its state against the
installed WisKey, the one-click install through the existing install route, the automatic switch (default off), the lead's tool
scripts/wiskey_bundle.py and the release check row (docs/changes/WISKEY-BUNDLE-2631.md).

SYNTHETIC ONLY: the tiny made-up integration and the ed25519 key generated at test time of tests/test_wiskey_pkg_2590.py (`P.key`,
key_id `test-key-2590`), injected the way the 2.59 tests inject it. No WisKey code, no real key, no Home Assistant, no device."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

import test_wiskey_pkg_2590 as P
from smplwise.db import Database
from smplwise.services import wiskey_package as wp
from smplwise.services import wiskey_package_verify as pv

API = "/api/v1/wiskey/package"
key = P.key  # the fixture (a key made at test time)
HA_NOW = "2026.12.0"  # a known Home Assistant new enough for the synthetic packages (ha_min 2026.11.0)


@pytest.fixture()
def site(tmp_path, monkeypatch, client, settings, key):
    """A site with an empty Home Assistant config folder (WisKey absent) and an empty bundle slot (its notice only); `client` builds the
    application, so the database is migrated."""
    cfg = tmp_path / "ha"
    (cfg / "custom_components").mkdir(parents=True)
    (cfg / "configuration.yaml").write_text("default_config:\n", encoding="utf-8")
    slot = tmp_path / "slot"
    slot.mkdir()
    (slot / "NOTICE.txt").write_text("synthetic notice\n", encoding="utf-8")
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(cfg))
    monkeypatch.delenv("SW_WISKEY_VENDOR_DIR", raising=False)
    monkeypatch.setenv("SW_WISKEY_BUNDLE_DIR", str(slot))
    P.pin_ha_version(monkeypatch, None)
    wp.EXTRA_KEYS[P.KID] = key.public_key()
    return {"cfg": cfg, "target": cfg / "custom_components" / "hikvision_intercom", "slot": slot, "settings": settings, "key": key,
            "tmp": tmp_path, "db": Database(settings.db_path)}


def build(site: dict[str, Any], version: str = "2.1.0", *, key: Ed25519PrivateKey | None = None, **meta_over: Any) -> Path:
    tag = hashlib.sha256(repr((version, sorted(meta_over.items()), key is None)).encode()).hexdigest()[:8]
    return P.build(site["tmp"] / f"b-{tag}", key or site["key"], version, **meta_over)


def place(site: dict[str, Any], p: Path, *, checksum: str | None = None) -> Path:
    """What scripts/wiskey_bundle.py leaves in the slot: the zip byte-exact and its one checksum line."""
    dest = site["slot"] / p.name
    shutil.copyfile(p, dest)
    digest = checksum or hashlib.sha256(p.read_bytes()).hexdigest()
    (site["slot"] / "CHECKSUMS.sha256").write_text(f"{digest}  {p.name}\n", encoding="ascii")
    return dest


def bundle(site: dict[str, Any], *, lab: bool = False, auto: bool = False) -> dict[str, Any]:
    return wp.status(site["settings"], site_is_lab=lab, bundle_auto=auto)["bundle"]


def install_by_hand(site: dict[str, Any], version: str) -> None:
    """A WisKey already installed at the site (from an uploaded package)."""
    wp.accept(site["settings"], build(site, version), site_is_lab=False, source="upload")
    wp.install(site["settings"], version, site_is_lab=False)


def audit_rows(site: dict[str, Any], prefix: str) -> list[dict[str, Any]]:
    with site["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT action, decision, reason, details_json FROM audit_log WHERE action LIKE ? ORDER BY id",
                                              (prefix + "%",))]


def set_auto(site: dict[str, Any], on: bool) -> None:
    with site["db"].connection() as conn:
        wp.set_bundle_auto_install(conn, on)


# ================================================================ the states

def test_an_empty_slot_is_none_and_adds_nothing_to_the_view(site):
    st = wp.status(site["settings"], site_is_lab=False)
    assert st["bundle"] == {"state": "none", "file": None, "version": None, "channel": None, "installed_version": None, "codes": [],
                            "blocked": None, "auto_install": False}
    assert st["bundled"] == [] and st["packages"] == []
    assert wp.bundle_startup(site["db"], site["settings"]) is None, "an empty slot: nothing at start-up"
    assert audit_rows(site, "wiskey.package.") == []


def test_no_slot_at_all_is_none(site, monkeypatch):
    monkeypatch.setenv("SW_WISKEY_BUNDLE_DIR", str(site["tmp"] / "nowhere"))
    assert bundle(site)["state"] == "none"


def test_the_shipped_slot_holds_the_notice_and_nothing_unverified(monkeypatch):
    """The repository's own slot (smplwise_vms/wiskey_bundled): the notice, and today nothing else (no signed stable package yet)."""
    monkeypatch.delenv("SW_WISKEY_BUNDLE_DIR", raising=False)
    monkeypatch.delenv("SW_WISKEY_VENDOR_DIR", raising=False)
    d = wp.bundle_dir()
    assert d is not None and d.resolve() == (P.REPO / "smplwise_vms" / "wiskey_bundled").resolve()
    notice = (d / "NOTICE.txt").read_text(encoding="utf-8")
    assert "proprietary" in notice and "NOT covered by the" in notice and "LICENSE" in notice
    assert wp.bundle_scan(site_is_lab=False).state in ("none", "package")


def test_an_included_package_is_newer_than_nothing_and_than_an_older_install(site):
    place(site, build(site, "2.1.0"))
    b = bundle(site)
    assert b | {} == {"state": "included_newer", "file": "wiskey-ha-2.1.0.zip", "version": "2.1.0", "channel": "stable",
                      "installed_version": None, "codes": [], "blocked": None, "auto_install": False}
    st = wp.status(site["settings"], site_is_lab=False)
    assert [(r["file"], r["ok"]) for r in st["bundled"]] == [("wiskey-ha-2.1.0.zip", True)]
    assert st["packages"][0]["version"] == "2.1.0" and st["packages"][0]["source"] == "bundled" and st["packages"][0]["refused"] is None
    install_by_hand(site, "2.0.9")
    b = bundle(site)
    assert b["state"] == "included_newer" and b["installed_version"] == "2.0.9"


def test_the_same_and_an_older_version_are_reported_and_never_offered(site):
    install_by_hand(site, "2.1.0")
    place(site, build(site, "2.1.0"))
    assert bundle(site)["state"] == "included_same"
    for f in site["slot"].iterdir():
        if f.name != "NOTICE.txt":
            f.unlink()
    place(site, build(site, "2.0.5"))
    b = bundle(site)
    assert b["state"] == "included_older" and b["version"] == "2.0.5" and b["installed_version"] == "2.1.0"
    row = [p for p in wp.status(site["settings"], site_is_lab=False)["packages"] if p["version"] == "2.0.5"][0]
    assert row["refused"] == "downgrade", "the generic list offers an older version only behind its explicit approval"


def test_a_blocked_comparison(site, monkeypatch):
    place(site, build(site, "2.1.0"))
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(site["tmp"] / "nowhere"))
    b = bundle(site)
    assert b["state"] == "included_blocked" and b["blocked"] == "ha_config_not_mapped"
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(site["cfg"]))
    site["target"].mkdir()
    (site["target"] / "manifest.json").write_text("{}", encoding="utf-8")  # a hand-made folder without a version
    b = bundle(site)
    assert b["state"] == "included_blocked" and b["blocked"] == "installed_version_unknown"


# ================================================================ invalid slots: refused with a reason, never installed

def _invalid(site: dict[str, Any], *codes: str, lab: bool = False) -> dict[str, Any]:
    b = bundle(site, lab=lab)
    assert b["state"] == "invalid", b
    assert set(codes) <= set(b["codes"]), (codes, b["codes"])
    st = wp.status(site["settings"], site_is_lab=lab)
    assert st["packages"] == [] and all(not r["ok"] for r in st["bundled"])
    return b


def _refused_install(site: dict[str, Any], version: str, *, lab: bool = False) -> wp.PackageRefused:
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], version, site_is_lab=lab)
    assert not site["target"].exists(), "nothing was installed"
    return exc.value


def test_a_tampered_package_is_invalid_and_refused(site):
    p = build(site, "2.1.0")
    entries = P.entries_of(p)
    entries = [(n, b + b"# changed\n" if n.endswith("client/api.py") else b) for n, b in entries]
    (site["tmp"] / "tampered").mkdir()
    bad = P.write_zip(site["tmp"] / "tampered" / p.name, entries)
    place(site, bad)
    _invalid(site, "hash_mismatch")
    exc = _refused_install(site, "2.1.0")
    assert exc.code == "bundle_invalid" and exc.status == 422 and "hash_mismatch" in {f["code"] for f in exc.findings}


def test_a_package_signed_with_another_key_is_invalid(site):
    other = Ed25519PrivateKey.generate()
    place(site, build(site, "2.1.0", key=other))
    _invalid(site, "signature_bad")
    assert _refused_install(site, "2.1.0").code == "bundle_invalid"


def test_an_unknown_key_id_is_invalid(site):
    place(site, build(site, "2.1.0", key_id="not-pinned-key"))
    _invalid(site, "unknown_key_id")


def test_a_lab_build_is_invalid_also_at_the_lab(site):
    place(site, build(site, "2.1.0-rc.3", channel="lab"))
    _invalid(site, "bundle_not_stable", "lab_package_at_customer_site")
    b = _invalid(site, "bundle_not_stable", lab=True)
    assert "lab_package_at_customer_site" not in b["codes"], "at the lab the package itself is fine; the slot still refuses it"
    assert _refused_install(site, "2.1.0-rc.3", lab=True).code == "bundle_invalid"


def test_the_checksum_line_must_match_and_be_there(site):
    p = build(site, "2.1.0")
    place(site, p, checksum="0" * 64)
    _invalid(site, "bundle_checksum_mismatch")
    assert _refused_install(site, "2.1.0").code == "bundle_invalid"
    (site["slot"] / "CHECKSUMS.sha256").unlink()
    _invalid(site, "bundle_checksums_missing")
    (site["slot"] / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  other.zip\n", encoding="ascii")
    _invalid(site, "bundle_checksums_invalid")
    (site["slot"] / "CHECKSUMS.sha256").write_text("not a checksum line\n", encoding="ascii")
    _invalid(site, "bundle_checksums_invalid")


def test_anything_else_in_the_slot_makes_it_invalid(site):
    place(site, build(site, "2.1.0"))
    (site["slot"] / "README.md").write_text("x", encoding="utf-8")
    _invalid(site, "bundle_unexpected_entry")
    (site["slot"] / "README.md").unlink()
    (site["slot"] / "sub").mkdir()
    _invalid(site, "bundle_unexpected_entry")
    (site["slot"] / "sub").rmdir()
    second = build(site, "2.1.1")
    shutil.copyfile(second, site["slot"] / second.name)
    _invalid(site, "bundle_multiple_packages")
    (site["slot"] / second.name).unlink()
    assert bundle(site)["state"] == "included_newer"


def test_a_checksum_file_without_a_package_is_invalid(site):
    (site["slot"] / "CHECKSUMS.sha256").write_text(f"{'a' * 64}  wiskey-ha-2.1.0.zip\n", encoding="ascii")
    _invalid(site, "bundle_checksums_without_package")


def test_a_package_that_needs_a_newer_arx_is_invalid(site):
    place(site, build(site, "2.1.0", arx_min="99.0.0"))
    _invalid(site, "arx_too_old")


def test_the_verdict_is_cached_and_follows_a_change_of_the_slot(site, monkeypatch):
    place(site, build(site, "2.1.0"))
    calls = []
    real = wp.check
    monkeypatch.setattr(wp, "check", lambda *a, **k: calls.append(1) or real(*a, **k))
    for _ in range(3):
        assert bundle(site)["state"] == "included_newer"
    assert len(calls) == 1, "one verification for three views"
    place(site, build(site, "2.1.0"), checksum="1" * 64)  # a new checksum file: the slot changed
    assert bundle(site)["state"] == "invalid" and len(calls) == 2


# ================================================================ install: the existing route, permissions, audit, restart

def test_install_the_included_version_through_the_existing_route(client, site, settings):
    place(site, build(site, "2.1.0"))
    r = client.get(API)
    assert r.status_code == 200, r.text
    assert r.json()["bundle"]["state"] == "included_newer" and r.json()["bundle"]["auto_install"] is False
    r = client.post(API + "/install", json={"version": "2.1.0"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["installed"]["version"] == "2.1.0" and body["restart_needed"] is True, "the same restart notice as a manual install"
    assert body["bundle"]["state"] == "included_same" and body["last_result"]["code"] == "installed"
    assert wp.read_installed_version(site["target"]) == "2.1.0"
    rows = [(x["action"], x["decision"], json.loads(x["details_json"])) for x in audit_rows(site, "wiskey.package.installed")]
    assert rows[-1][:2] == ("wiskey.package.installed", "allowed")
    assert rows[-1][2] | {} == {"version": "2.1.0", "from_version": None, "result": "installed", "allow_downgrade": False, "source": "bundled"}
    r = client.post(API + "/install", json={"version": "2.1.0"})
    assert r.status_code == 200 and r.json()["last_result"]["code"] == "already_installed"


def test_an_invalid_bundle_is_refused_by_the_route_with_its_reason_and_audited(client, site, settings):
    place(site, build(site, "2.1.0"), checksum="0" * 64)
    r = client.post(API + "/install", json={"version": "2.1.0"})
    assert r.status_code == 422 and r.json()["code"] == "bundle_invalid", r.text
    assert "bundle_checksum_mismatch" in {f["code"] for f in r.json()["details"]["findings"]}
    row = audit_rows(site, "wiskey.package.installed")[-1]
    assert (row["decision"], row["reason"]) == ("denied", "bundle_invalid")
    assert "bundle_checksum_mismatch" in json.loads(row["details_json"])["codes"]
    assert not site["target"].exists()


def test_a_non_administrator_cannot_read_install_or_switch(client, site, settings):
    place(site, build(site, "2.1.0"))
    bind(client, settings, "otto", "site_admin", "installation", "*")
    for method, path, kw in (("get", API, {}), ("post", API + "/install", {"json": {"version": "2.1.0"}}),
                             ("put", API + "/bundle", {"json": {"auto_install": True}})):
        r = getattr(client, method)(path, headers=as_user("otto"), **kw)
        assert r.status_code == 403, (path, r.text)
    assert not site["target"].exists()
    with site["db"].connection(mode="read") as conn:
        assert wp.bundle_auto_install(conn) is False


# ================================================================ the automatic switch (default OFF)

def test_the_switch_is_off_by_default_and_start_up_only_reports(site):
    place(site, build(site, "2.1.0"))
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out is not None and out["state"] == "included_newer" and out["auto_result"] is None
    assert not site["target"].exists() and audit_rows(site, "wiskey.package.auto_installed") == []


def test_the_switch_on_installs_a_newer_version_at_start_up_also_the_first_time(client, site, settings, monkeypatch):
    P.pin_ha_version(monkeypatch, HA_NOW)  # REVIEW-2630 M3: the automatic install needs a known Home Assistant version
    place(site, build(site, "2.1.0"))
    r = client.put(API + "/bundle", json={"auto_install": True})
    assert r.status_code == 200 and r.json()["bundle"]["auto_install"] is True, r.text
    changed = [json.loads(x["details_json"]) for x in audit_rows(site, "settings.changed") if wp.BUNDLE_AUTO_KEY in (x["details_json"] or "")]
    assert changed == [{"key": wp.BUNDLE_AUTO_KEY, "before": "off", "after": "on"}]
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out["auto_result"] == "installed" and wp.read_installed_version(site["target"]) == "2.1.0"
    assert wp.status(site["settings"], site_is_lab=False)["restart_needed"] is True, "a restart is asked for, never done"
    rows = audit_rows(site, "wiskey.package.auto_installed")
    assert [(x["decision"], x["reason"]) for x in rows] == [("allowed", None)]
    assert json.loads(rows[0]["details_json"]) | {} == {"version": "2.1.0", "from_version": None, "trigger": "bundle_startup",
                                                        "source": "bundled", "result": "installed", "restart_needed": True}
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out["state"] == "included_same" and out["auto_result"] is None, "the same version is never installed again"
    assert len(audit_rows(site, "wiskey.package.auto_installed")) == 1
    r = client.put(API + "/bundle", json={"auto_install": False})
    assert r.status_code == 200 and r.json()["bundle"]["auto_install"] is False
    r = client.put(API + "/bundle", json={"auto_install": True, "extra": 1})
    assert r.status_code == 422, "the request body is strict"


def test_the_switch_on_upgrades_but_never_downgrades_and_never_installs_an_invalid_package(site, monkeypatch):
    P.pin_ha_version(monkeypatch, HA_NOW)
    install_by_hand(site, "2.0.9")
    set_auto(site, True)
    place(site, build(site, "2.1.0"))
    assert wp.bundle_startup(site["db"], site["settings"])["auto_result"] == "installed"
    assert wp.read_installed_version(site["target"]) == "2.1.0"
    assert [b["version"] for b in wp.status(site["settings"], site_is_lab=False)["backups"]] == ["2.0.9"], "the previous version is kept"
    for f in site["slot"].iterdir():
        if f.name != "NOTICE.txt":
            f.unlink()
    place(site, build(site, "2.0.5"))
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out["state"] == "included_older" and out["auto_result"] is None
    assert wp.read_installed_version(site["target"]) == "2.1.0", "downgrade never automatic"
    for f in site["slot"].iterdir():
        if f.name != "NOTICE.txt":
            f.unlink()
    place(site, build(site, "2.2.0"), checksum="0" * 64)
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out["state"] == "invalid" and out["auto_result"] is None
    assert wp.read_installed_version(site["target"]) == "2.1.0"
    assert [(x["decision"]) for x in audit_rows(site, "wiskey.package.auto_installed")] == ["allowed"]


def test_an_automatic_install_that_fails_is_audited_and_changes_nothing(site, monkeypatch):
    P.pin_ha_version(monkeypatch, HA_NOW)
    set_auto(site, True)
    place(site, build(site, "2.1.0"))
    monkeypatch.setattr(wp, "EXTRACT_HOOK", lambda i, name: (_ for _ in ()).throw(OSError("disk")) if i == 1 else None)
    out = wp.bundle_startup(site["db"], site["settings"])
    assert out["auto_result"] == "extract_failed" and not site["target"].exists()
    rows = audit_rows(site, "wiskey.package.auto_installed")
    assert [(x["decision"], x["reason"]) for x in rows] == [("denied", "extract_failed")]


# ================================================================ REVIEW-2630 M3: an unknown Home Assistant / bridge version is "not yet"

def _ha_later(monkeypatch, value: str | None, *, on_sleep: Any = None) -> list[float]:
    """Home Assistant's version is unknown at start-up and becomes `value` at the first wait (HA sync connected)."""
    known: dict[str, str | None] = {"v": None}
    monkeypatch.setattr(wp, "_ha_version", lambda: known["v"])
    sleeps: list[float] = []

    def sleep(s: float) -> None:
        sleeps.append(s)
        if on_sleep is not None:
            on_sleep()
        known["v"] = value

    monkeypatch.setattr(wp, "SLEEP", sleep)
    return sleeps


def test_m3_an_unknown_home_assistant_version_installs_verifies_and_audits_nothing_at_start_up(site):
    """Before HA sync has answered, `ha_min` cannot be checked: the automatic start-up waits (wait_s=0: it gives up at once) - no
    install, no verification of the package for an install, no denied audit row."""
    set_auto(site, True)
    place(site, build(site, "2.1.0"))
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=0)
    assert out["state"] == "included_newer" and out["auto_result"] == "ha_version_unknown"
    assert not site["target"].exists() and audit_rows(site, "wiskey.package.auto_installed") == []
    assert wp.status(site["settings"], site_is_lab=False)["last_result"] is None, "no install was tried"


def test_m3_the_start_up_waits_for_the_home_assistant_version_and_installs_when_it_is_new_enough(site, monkeypatch):
    set_auto(site, True)
    place(site, build(site, "2.1.0"))
    sleeps = _ha_later(monkeypatch, HA_NOW)
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=600)
    assert sleeps == [wp.VERSION_POLL_S], "it looked again after one poll"
    assert out["auto_result"] == "installed" and wp.read_installed_version(site["target"]) == "2.1.0"
    assert [(x["decision"], x["reason"]) for x in audit_rows(site, "wiskey.package.auto_installed")] == [("allowed", None)]


def test_m3_the_start_up_applies_ha_min_once_the_version_is_known(site, monkeypatch):
    """The finding's scenario: the included WisKey needs a newer Home Assistant than the site has - refused like the click would be."""
    set_auto(site, True)
    place(site, build(site, "2.1.0", ha_min="2026.12.1"))
    _ha_later(monkeypatch, HA_NOW)
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=600)
    assert out["auto_result"] == "package_refused" and not site["target"].exists()
    rows = audit_rows(site, "wiskey.package.auto_installed")
    assert [(x["decision"], x["reason"]) for x in rows] == [("denied", "package_refused")]
    assert json.loads(rows[0]["details_json"])["codes"] == ["ha_too_old"]


def test_m3_what_changed_while_waiting_is_read_again(site, monkeypatch):
    set_auto(site, True)
    place(site, build(site, "2.1.0"))
    _ha_later(monkeypatch, HA_NOW, on_sleep=lambda: set_auto(site, False))  # the administrator turned the switch off meanwhile
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=600)
    assert out["auto_result"] is None and out["auto_install"] is False and not site["target"].exists()
    set_auto(site, True)
    _ha_later(monkeypatch, HA_NOW, on_sleep=lambda: install_by_hand(site, "2.1.0"))  # ... or clicked "install"
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=600)
    assert out["state"] == "included_same" and out["auto_result"] is None
    assert audit_rows(site, "wiskey.package.auto_installed") == []


def test_m3_an_unknown_bridge_version_is_not_yet_and_is_not_waited_for(site, monkeypatch):
    """The bridge shipped in the image does not appear later: no wait, no install, no audit row."""
    set_auto(site, True)
    P.pin_ha_version(monkeypatch, HA_NOW)
    place(site, build(site, "2.1.0"))
    monkeypatch.setattr(wp, "_bridge_version", lambda: None)
    monkeypatch.setattr(wp, "SLEEP", lambda s: pytest.fail("no wait for the bridge version"))
    out = wp.bundle_startup(site["db"], site["settings"], wait_s=600)
    assert out["auto_result"] == "bridge_version_unknown" and not site["target"].exists()
    assert audit_rows(site, "wiskey.package.auto_installed") == []


def test_m3_the_automatic_install_refuses_rules_it_cannot_check_and_the_click_keeps_its_rules(client, site, monkeypatch):
    """The second line: install(automatic=True) refuses an unknown Home Assistant / bridge version itself. The administrator's click
    keeps the 2.59 semantics (a version that is not known is not checked) - through the route as before."""
    place(site, build(site, "2.1.0"))
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.1.0", site_is_lab=False, automatic=True)
    assert exc.value.code == "package_refused" and "ha_version_unknown" in {f["code"] for f in exc.value.findings}
    P.pin_ha_version(monkeypatch, HA_NOW)
    monkeypatch.setattr(wp, "_bridge_version", lambda: None)
    with pytest.raises(wp.PackageRefused) as exc:
        wp.install(site["settings"], "2.1.0", site_is_lab=False, automatic=True)
    assert {f["code"] for f in exc.value.findings if f["level"] == "error"} == {"bridge_version_unknown"}
    P.pin_ha_version(monkeypatch, None)
    r = client.post(API + "/install", json={"version": "2.1.0"})
    assert r.status_code == 200 and r.json()["last_result"]["code"] == "installed", r.text
    assert wp.read_installed_version(site["target"]) == "2.1.0"


def test_the_setting_is_kept_by_the_settings_backup_prefix():
    from smplwise.services import backup

    assert wp.BUNDLE_AUTO_KEY.startswith("wiskey.package.")
    assert any(wp.BUNDLE_AUTO_KEY.startswith(p) for p in backup.SETTINGS_KEEP_PREFIXES)


def test_the_start_up_thread_is_off_in_tests_and_safe():
    import os

    from smplwise import main

    assert os.environ.get("SW_WISKEY_BUNDLE_STARTUP") == "0"

    class Boom:
        @staticmethod
        def bundle_startup(db, settings):
            raise RuntimeError("x")

    main._bundle_startup_safe(Boom, None, None)  # logged, never raised


# ================================================================ the lead's tool: scripts/wiskey_bundle.py

def _tool(monkeypatch, tmp_path, key):
    name = "wiskey_bundle_tool"
    spec = importlib.util.spec_from_file_location(name, P.REPO / "scripts" / "wiskey_bundle.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    pinned = tmp_path / "pinned.json"
    pinned.write_text(json.dumps({"keys": [{"key_id": P.KID, "public_key": pv.public_key_b64(key.public_key())}]}), encoding="utf-8")
    monkeypatch.setattr(mod, "PINNED", pinned)
    return mod


def _delivery(site: dict[str, Any], version: str = "2.1.0", *, checksums: bool = True, **meta_over: Any) -> Path:
    p = build(site, version, **meta_over)
    d = site["tmp"] / "wiskey-releases" / version
    d.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(p, d / p.name)
    (d / "VERIFY.txt").write_text("OK\n", encoding="utf-8")
    if checksums:
        (d / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
                                            f"{'c' * 64}  VERIFY.txt\n", encoding="ascii")
    return d


def _last(capsys) -> list[str]:
    return capsys.readouterr().out.strip().splitlines()


def test_the_tool_places_a_delivered_package_after_its_checks(site, monkeypatch, capsys):
    tool = _tool(monkeypatch, site["tmp"], site["key"])
    slot = str(site["slot"])
    d = _delivery(site)
    assert tool.main(["place", str(d), "--slot", slot, "--dry-run"]) == 0 and _last(capsys)[-1] == "OK"
    assert sorted(p.name for p in site["slot"].iterdir()) == ["NOTICE.txt"], "a dry run changes nothing"
    assert tool.main(["place", str(d), "--slot", slot]) == 0
    assert _last(capsys)[-1] == "OK"
    assert sorted(p.name for p in site["slot"].iterdir()) == ["CHECKSUMS.sha256", "NOTICE.txt", "wiskey-ha-2.1.0.zip"]
    assert (site["slot"] / "wiskey-ha-2.1.0.zip").read_bytes() == (d / "wiskey-ha-2.1.0.zip").read_bytes(), "byte-exact, never re-signed"
    assert bundle(site)["state"] == "included_newer", "the add-on accepts what the tool placed"
    assert tool.main(["check", "--slot", slot]) == 0 and _last(capsys)[-1] == "OK"
    newer = _delivery(site, "2.1.1")
    assert tool.main(["place", str(newer), "--slot", slot]) == 1
    out = _last(capsys)
    assert out[-1] == "REFUSED" and any("slot_not_empty" in x for x in out)
    assert tool.main(["place", str(newer), "--slot", slot, "--replace"]) == 0
    assert sorted(p.name for p in site["slot"].iterdir()) == ["CHECKSUMS.sha256", "NOTICE.txt", "wiskey-ha-2.1.1.zip"]
    capsys.readouterr()
    assert tool.main(["clear", "--slot", slot]) == 0
    assert sorted(p.name for p in site["slot"].iterdir()) == ["NOTICE.txt"]


@pytest.mark.parametrize("case, code", [
    ("lab", "lab_channel_refused"),
    ("other_key", "package_refused"),
    ("bad_checksum", "checksum_mismatch"),
    ("no_checksum", "checksums_missing"),
    ("sha_disagrees", "checksums_conflict"),
])
def test_the_tool_refuses_and_leaves_the_slot_alone(site, monkeypatch, capsys, case, code):
    tool = _tool(monkeypatch, site["tmp"], site["key"])
    args: list[str] = []
    if case == "lab":
        d = _delivery(site, "2.1.0-rc.4", channel="lab")
    elif case == "other_key":
        p = build(site, "2.1.0", key=Ed25519PrivateKey.generate())
        d = site["tmp"] / "other"
        d.mkdir()
        shutil.copyfile(p, d / p.name)
        (d / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n", encoding="ascii")
    elif case == "bad_checksum":
        d = _delivery(site)
        (d / "CHECKSUMS.sha256").write_text(f"{'0' * 64}  wiskey-ha-2.1.0.zip\n", encoding="ascii")
    elif case == "no_checksum":
        d = _delivery(site, checksums=False)
    else:
        d = _delivery(site)
        args = ["--sha256", "1" * 64]
    assert tool.main(["place", str(d), "--slot", str(site["slot"]), *args]) == 1
    out = _last(capsys)
    assert out[-1] == "REFUSED" and any(code in x for x in out), out
    assert sorted(p.name for p in site["slot"].iterdir()) == ["NOTICE.txt"]


def test_the_tool_takes_the_sha256_of_the_inbox_line_when_no_checksum_file_names_the_zip(site, monkeypatch, capsys):
    tool = _tool(monkeypatch, site["tmp"], site["key"])
    d = _delivery(site, checksums=False)
    digest = hashlib.sha256((d / "wiskey-ha-2.1.0.zip").read_bytes()).hexdigest()
    assert tool.main(["place", str(d / "wiskey-ha-2.1.0.zip"), "--slot", str(site["slot"]), "--sha256", digest.upper()]) == 0
    assert _last(capsys)[-1] == "OK"
    assert (site["slot"] / "CHECKSUMS.sha256").read_text(encoding="ascii") == f"{digest}  wiskey-ha-2.1.0.zip\n"


def test_the_tool_has_no_key_option_and_never_writes_a_key():
    src = (P.REPO / "scripts" / "wiskey_bundle.py").read_text(encoding="utf-8")
    assert "--pubkey" not in src and "--key" not in src and "PRIVATE KEY" not in src and ".sign(" not in src


# ================================================================ the release check row

def _release_check():
    spec = importlib.util.spec_from_file_location("release_check_2631", P.REPO / "scripts" / "release_check.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


def _fake_root(site: dict[str, Any]) -> Path:
    root = site["tmp"] / "repo"
    core = root / "smplwise_vms" / "backend" / "smplwise" / "services"
    core.mkdir(parents=True)
    shutil.copyfile(Path(pv.__file__), core / "wiskey_package_verify.py")
    (core / "wiskey_package_keys.json").write_text(
        json.dumps({"keys": [{"key_id": P.KID, "public_key": pv.public_key_b64(site["key"].public_key())}]}), encoding="utf-8")
    slot = root / "smplwise_vms" / "wiskey_bundled"
    slot.mkdir()
    (slot / "NOTICE.txt").write_text("synthetic notice\n", encoding="utf-8")
    return root


def test_the_release_check_row(site):
    rc = _release_check()
    ok, detail = rc.wiskey_bundle_check(P.REPO, "2.63.0")
    assert ok, detail
    root = _fake_root(site)
    slot = root / "smplwise_vms" / "wiskey_bundled"
    assert rc.wiskey_bundle_check(root, "2.63.0") == (True, "empty: no WisKey package is included in this release")
    p = build(site, "2.1.0")
    shutil.copyfile(p, slot / p.name)
    (slot / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n", encoding="ascii")
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert ok and "WisKey 2.1.0" in detail, detail
    ok, detail = rc.wiskey_bundle_check(root, "1.9.0")  # this release is older than the package's arx_min 2.0.0
    assert not ok and "arx_too_old" in detail
    (slot / "CHECKSUMS.sha256").write_text(f"{'0' * 64}  {p.name}\n", encoding="ascii")
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert not ok and "bundle_checksum_mismatch" in detail
    (slot / "CHECKSUMS.sha256").write_text(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n", encoding="ascii")
    (slot / "stray.txt").write_text("x", encoding="utf-8")
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert not ok and "bundle_unexpected_entry" in detail
    (slot / "stray.txt").unlink()
    (root / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package_keys.json").write_text('{"keys": []}', encoding="utf-8")
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert not ok and "unknown_key_id" in detail, "only the keys pinned in the checked tree count"
    (slot / "NOTICE.txt").unlink()
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert not ok and "NOTICE.txt missing" in detail
    (slot / "NOTICE.txt").write_text("n\n", encoding="utf-8")
    (root / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package_verify.py").unlink()
    ok, detail = rc.wiskey_bundle_check(root, "2.63.0")
    assert not ok and "cannot be loaded" in detail, "a slot that cannot be verified fails"


def test_the_release_check_runs_the_row_on_the_repository(monkeypatch, tmp_path):
    rc = _release_check()
    monkeypatch.setenv("SW_RESULTS_DIR", str(tmp_path / "none"))
    by = {c["name"]: c for c in rc.run_checks(P.REPO)["checks"]}
    assert by["WisKey bundle slot: empty, or one verified signed stable package"]["ok"]
    assert by["no WisKey package tracked outside the bundle slot"]["ok"], by["no WisKey package tracked outside the bundle slot"]["detail"]
    assert by[COPY_ROW]["ok"], by[COPY_ROW]["detail"]  # REVIEW-2630 L8


# ================================================================ REVIEW-2630 L8: the image build cannot stop at a COPY

COPY_ROW = "every Dockerfile COPY source is in the add-on tree (tracked, not docker-ignored)"


def test_l8_every_copy_source_of_the_dockerfile_is_tracked_in_the_add_on_tree():
    """The repository's Dockerfile: each COPY source (also `wiskey_bundled/`, which holds only its NOTICE.txt today) is a tracked file
    or a folder with a tracked file - what the tag and the addon-branch refresh (smplwise_vms of the tag minus *.map) carry."""
    rc = _release_check()
    ok, detail = rc.dockerfile_copy_sources_check(P.REPO)
    assert ok, detail
    assert "tracked in git" in detail and "wiskey_bundled/" in detail
    assert rc.copy_sources((P.REPO / "smplwise_vms" / "Dockerfile").read_text(encoding="utf-8"))[-2:] == ["wiskey_bundled/", "run.sh"]
    tracked = subprocess.run(["git", "-C", str(P.REPO), "ls-tree", "-r", "--name-only", "HEAD", "--", "smplwise_vms/wiskey_bundled"],
                             capture_output=True, text=True, check=True).stdout.split()
    assert tracked == ["smplwise_vms/wiskey_bundled/NOTICE.txt"], "the committed slot carries its notice: the COPY always finds it"


def _docker_tree(tmp: Path, dockerfile: str, files: dict[str, str], ignore: str = "") -> Path:
    root = tmp / "dk"
    addon = root / "smplwise_vms"
    addon.mkdir(parents=True)
    (addon / "Dockerfile").write_text(dockerfile, encoding="utf-8")
    if ignore:
        (addon / ".dockerignore").write_text(ignore, encoding="utf-8")
    for rel, body in files.items():
        p = addon / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(body, encoding="utf-8")
    return root


DOCKERFILE = ("ARG BUILD_FROM=x\nFROM ${BUILD_FROM}\nCOPY backend/smplwise /app/smplwise\n# COPY nothing/ /x/\n"
              "COPY --chown=1:1 a.txt b.txt /app/\nCOPY wiskey_bundled/ /app/wiskey_bundled/\nCOPY --from=base /opt /opt\n"
              'COPY ["www", "/app/www"]\nADD run.sh /run.sh\n')


def test_l8_the_row_fails_for_a_copy_source_missing_from_the_tree(tmp_path):
    rc = _release_check()
    root = _docker_tree(tmp_path, DOCKERFILE, {"backend/smplwise/x.py": "", "a.txt": "", "www/index.html": "", "run.sh": ""})
    ok, detail = rc.dockerfile_copy_sources_check(root)
    assert not ok and "b.txt" in detail and "wiskey_bundled/" in detail, detail
    assert "/opt" not in detail and "nothing/" not in detail, "a stage copy and a comment are not build-context sources"
    (root / "smplwise_vms" / "wiskey_bundled").mkdir()
    ok, detail = rc.dockerfile_copy_sources_check(root)
    assert not ok and "wiskey_bundled/" in detail, "an empty folder is not carried by git: the COPY would fail"
    (root / "smplwise_vms" / "wiskey_bundled" / "NOTICE.txt").write_text("n", encoding="utf-8")
    (root / "smplwise_vms" / "b.txt").write_text("", encoding="utf-8")
    ok, detail = rc.dockerfile_copy_sources_check(root)
    assert ok and detail.startswith("6 COPY source(s)"), detail


def test_l8_a_source_the_dockerignore_removes_entirely_fails(tmp_path):
    rc = _release_check()
    root = _docker_tree(tmp_path, "FROM x\nCOPY www /app/www\nCOPY maps/ /app/maps/\n",
                        {"www/index.html": "", "www/a.js.map": "", "maps/a.js.map": "", "maps/sub/b.css.map": ""},
                        ignore="# debug maps\nwww/**/*.map\nmaps/**/*.map\n")
    ok, detail = rc.dockerfile_copy_sources_check(root)
    assert not ok and "maps/" in detail and "www" not in detail.split(":", 1)[1], detail
    assert rc.docker_ignored("www/assets/x.js.map", rc.dockerignore_rules("www/**/*.map"))
    assert not rc.docker_ignored("www/assets/x.js", rc.dockerignore_rules("www/**/*.map"))
    assert not rc.docker_ignored("www/keep.map", rc.dockerignore_rules("www/**/*.map\n!www/keep.map"))


def test_l8_an_untracked_folder_fails_in_a_git_checkout_and_a_ref_is_checked_as_committed(tmp_path):
    """What the tag / the addon branch carries is what git tracks: a folder present on disk but not committed fails, and
    `--addon-ref` checks a commit's own Dockerfile against that commit's tree (the addon branch right after its refresh)."""
    rc = _release_check()
    root = _docker_tree(tmp_path, "FROM x\nCOPY backend /app/backend\nCOPY wiskey_bundled/ /app/wiskey_bundled/\n", {"backend/m.py": ""})
    git = ["git", "-C", str(root), "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]
    subprocess.run([*git, "init", "-q"], check=True)
    subprocess.run([*git, "add", "-A"], check=True)
    subprocess.run([*git, "commit", "-q", "-m", "a"], check=True)
    (root / "smplwise_vms" / "wiskey_bundled").mkdir()
    (root / "smplwise_vms" / "wiskey_bundled" / "NOTICE.txt").write_text("n", encoding="utf-8")
    ok, detail = rc.dockerfile_copy_sources_check(root)
    assert not ok and "wiskey_bundled/" in detail and "tracked in git" in detail, detail
    assert rc.main(["--root", str(root), "--addon-ref", "HEAD"]) == 1
    subprocess.run([*git, "add", "-A"], check=True)
    subprocess.run([*git, "commit", "-q", "-m", "b"], check=True)
    assert rc.dockerfile_copy_sources_check(root)[0] is True
    ok, detail = rc.dockerfile_copy_sources_check(root, "HEAD")
    assert ok and "tracked at HEAD" in detail, detail
    assert rc.dockerfile_copy_sources_check(root, "HEAD~1")[0] is False, "the earlier commit did not carry the slot"
    assert rc.main(["--root", str(root), "--addon-ref", "HEAD"]) == 0


# ================================================================ the add-on image and the words

def test_the_image_copies_the_slot_and_no_longer_the_vendor_folder():
    docker = (P.REPO / "smplwise_vms" / "Dockerfile").read_text(encoding="utf-8")
    assert "COPY wiskey_bundled/ /app/wiskey_bundled/" in docker and "COPY vendor/" not in docker
    attrs = (P.REPO / ".gitattributes").read_text(encoding="utf-8")
    assert "smplwise_vms/wiskey_bundled/*.zip binary" in attrs


def test_the_refusal_and_the_slot_findings_have_hebrew_and_english_words():
    from smplwise.routers import wiskey_package as router

    he = router._TEXT["bundle_invalid"]
    en = json.loads((P.REPO / "smplwise_vms" / "backend" / "smplwise" / "error_text_en.json").read_text(encoding="utf-8"))
    assert he in en and "WisKey" in en[he]
    fe = P.REPO / "frontend" / "src" / "i18n"
    he_cat = (fe / "wiskey-package.ts").read_text(encoding="utf-8")
    en_cat = (fe / "lang" / "en" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    for code in ("bundle_unexpected_entry", "bundle_multiple_packages", "bundle_checksums_missing", "bundle_checksums_invalid",
                 "bundle_checksum_mismatch", "bundle_checksums_without_package", "bundle_not_stable", "bundle_unreadable"):
        assert f"f_{code}:" in he_cat and f"f_{code}:" in en_cat, code
    for k in ("code_bundle_invalid", "bl_included_newer", "blInstall", "blAuto"):
        assert f"{k}:" in he_cat and f"{k}:" in en_cat, k


def test_the_slot_scan_reads_no_zip_beyond_the_one_package(site, monkeypatch):
    """The verifier reads the one package; a stray file is reported by name only, never opened."""
    place(site, build(site, "2.1.0"))
    (site["slot"] / "wiskey-ha-x.zip.bak").write_bytes(b"PK")
    opened = []
    real = zipfile.ZipFile
    monkeypatch.setattr(zipfile, "ZipFile", lambda *a, **k: opened.append(1) or real(*a, **k))
    scan = pv.scan_bundle_slot(site["slot"], verify_package=lambda path, name: wp.check(path, site_is_lab=False, file_name=name))
    assert scan.state == "invalid" and [f.code for f in scan.findings] == ["bundle_unexpected_entry"] and len(opened) == 1
