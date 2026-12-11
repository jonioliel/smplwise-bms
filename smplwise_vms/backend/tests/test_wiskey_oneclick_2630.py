"""WISKEY-ONECLICK-2630: "install the latest" - Arx fetches the newest signed WisKey package from the download service with the site's
key, verifies it exactly as a manual upload and installs it (docs/changes/WISKEY-ONECLICK-2630.md).

SYNTHETIC ONLY: the LOCAL FAKE download service of scripts/wiskey_fake_download_service.py on a loopback port (real sockets, so a cut
download is a real broken connection), packages of a tiny made-up integration, an ed25519 key made at test time and injected the way the
2.59 / 2.60 tests inject theirs. No WisKey code or key, no cloud service, no Home Assistant."""
from __future__ import annotations

import hashlib
import importlib.util
import json
import logging
import sys
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind

import test_wiskey_feed_2600 as F
import test_wiskey_pkg_2590 as P
from smplwise.db import Database
from smplwise.services import wiskey_feed as wf
from smplwise.services import wiskey_package as wp
from smplwise.services.partner import ssrf

API = "/api/v1/wiskey/package/feed"
SCRIPT = P.REPO / "scripts" / "wiskey_fake_download_service.py"


def _load_script():
    name = "wiskey_fake_download_service"
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


S = _load_script()
SOURCE = S.PUBLIC_NAME


@pytest.fixture(autouse=True)
def _no_real_dns(monkeypatch):
    monkeypatch.setattr(ssrf, "RESOLVE", lambda h: [S.PUBLIC_ADDRESS] if h.endswith(".example.test") else [])
    monkeypatch.setattr(ssrf, "HOSTNAME", lambda: "arx-test-host")
    monkeypatch.setattr(ssrf, "LOCAL_ADDRESSES", lambda: set())


@pytest.fixture()
def download_service(monkeypatch):
    """The local fake download service, listening on a loopback port for the length of one test; Arx reaches it under its public test
    name through the loopback carrier (services/wiskey_feed.TRANSPORT) and trusts its throwaway signing key."""
    service = S.FakeDownloadService(key_id=P.KID).start()
    wp.EXTRA_KEYS[P.KID] = service.signing_key.public_key()
    transport = S.loopback_transport(service)
    monkeypatch.setattr(wf, "TRANSPORT", transport)
    sleeps: list[float] = []
    monkeypatch.setattr(wf, "SLEEP", sleeps.append)
    service.sleeps = sleeps
    try:
        yield service
    finally:
        service.stop()
        transport.close()


@pytest.fixture()
def env(client, settings, tmp_path, monkeypatch, download_service):
    """A fresh site (an empty Home Assistant config folder, WisKey absent) with the download service's address and this site's key."""
    cfg = tmp_path / "ha"
    (cfg / "custom_components").mkdir(parents=True)
    (cfg / "configuration.yaml").write_text("default_config:\n", encoding="utf-8")
    vendor = tmp_path / "vendor"
    vendor.mkdir()
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(cfg))
    monkeypatch.setenv("SW_WISKEY_VENDOR_DIR", str(vendor))
    P.pin_ha_version(monkeypatch, None)
    db = Database(settings.db_path)
    site_key = download_service.new_site_key()
    with db.connection() as conn:
        wf.update_settings(conn, settings.data_dir, {"url": SOURCE, "license": site_key})
    return {"cfg": cfg, "target": cfg / "custom_components" / "hikvision_intercom", "settings": settings, "tmp": tmp_path, "db": db,
            "client": client, "service": download_service, "site_key": site_key, "key": download_service.signing_key}


def pkg(env: dict[str, Any], version: str = "2.0.1", **meta_over: Any) -> Path:
    tag = hashlib.sha256(repr((version, sorted(meta_over.items()))).encode()).hexdigest()[:8]
    return P.build(env["tmp"] / f"oc-{tag}", env["key"], version, **meta_over)


def offer(env: dict[str, Any], version: str = "2.0.1", *, channel: str = "stable", row: dict[str, Any] | None = None, **meta_over: Any) -> Path:
    if channel != "stable":
        meta_over.setdefault("channel", channel)
    p = pkg(env, version, **meta_over)
    env["service"].add_package(p, channel=channel, **(row or {}))
    env["service"].publish(channel)
    return p


def one_click(env: dict[str, Any]) -> dict[str, Any]:
    return wf.check(env["db"], env["settings"], trigger="one_click", install=True)


def view(env: dict[str, Any]) -> dict[str, Any]:
    return wf.view(env["db"], env["settings"])


def installed(env: dict[str, Any]) -> str | None:
    return wp.read_installed_version(env["target"]) if env["target"].is_dir() else None


def status(env: dict[str, Any]) -> dict[str, Any]:
    return wp.status(env["settings"], site_is_lab=False)


def actions(env: dict[str, Any], prefix: str = "wiskey.feed.") -> list[tuple[str, str, str | None]]:
    return [(r["action"], r["decision"], r["reason"]) for r in F.audit_rows(env, prefix)]


# ================================================================ the happy path

def test_one_click_downloads_verifies_and_installs_the_latest_on_a_fresh_site(env):
    svc = env["service"]
    offer(env, "2.0.0")
    new = offer(env, "2.0.1")
    v = view(env)
    assert v["one_click"] == {"state": "not_installed", "action": "install", "installed_version": None, "target_version": None,
                              "restart_needed": False, "problem_code": None}, "nothing is claimed before a check"
    assert one_click(env) == {"code": "installed", "http_status": None, "version": "2.0.1"}
    assert installed(env) == "2.0.1" and (env["target"] / "client" / "api.py").is_file()
    st = status(env)
    assert st["restart_needed"] is True and st["installed"]["integrity"] == "match" and st["installed"]["from_package"] is True
    assert st["packages"][0]["source"] == "feed" and st["last_result"]["action"] == "install" and st["backups"] == []
    v = view(env)
    assert v["state"] == "ok" and v["last_code"] == "installed"
    assert v["one_click"] == {"state": "restart_needed", "action": None, "installed_version": "2.0.1", "target_version": None,
                              "restart_needed": True, "problem_code": None}
    assert svc.paths() == ["/v1/stable/index.json", "/v1/stable/wiskey-ha-2.0.1.zip"], "only the newest version is fetched"
    assert actions(env) == [("wiskey.feed.checked", "allowed", None), ("wiskey.feed.downloaded", "allowed", None),
                            ("wiskey.feed.installed", "allowed", None)]
    row = F.audit_rows(env, "wiskey.feed.installed")[0]["details"]
    assert row == {"version": "2.0.1", "from_version": None, "result": "installed", "trigger": "one_click", "restart_needed": True}
    assert F.audit_rows(env, "wiskey.feed.downloaded")[0]["details"]["sha256"] == hashlib.sha256(new.read_bytes()).hexdigest()
    # the administrator restarted: the notice goes, the site is up to date, a second click changes nothing
    wp.acknowledge_restart(env["settings"])
    assert view(env)["one_click"]["state"] == "up_to_date" and view(env)["one_click"]["action"] is None
    assert one_click(env)["code"] == "up_to_date" and status(env)["restart_needed"] is False


def test_the_service_sees_only_the_key_the_version_and_the_channel(env):
    offer(env)
    one_click(env)
    reqs = env["service"].requests
    assert [r["key"] for r in reqs] == ["ok", "ok"]
    for r in reqs:
        assert set(r["headers"]) - {"accept", "accept-encoding", "connection", "user-agent", "host"} == {
            "authorization", "x-arx-version", "x-arx-channel"}, r["headers"]
        assert r["headers"]["x-arx-channel"] == "stable" and r["headers"]["x-arx-version"] == wf.__version__
        assert r["headers"]["user-agent"] == f"smplwise-arx/{wf.__version__}" and "?" not in r["path"]


def test_the_fake_service_speaks_the_contract_arx_verifies(env):
    """The script signs its index on its own (it does not import Arx's signer): Arx's parser accepts exactly those bytes."""
    offer(env, "2.0.1")
    from datetime import datetime, timezone

    idx = wf.parse_index(env["service"].envelopes["stable"], keys=wp.pinned_keys(), channel="stable", now=datetime.now(timezone.utc),
                         min_sequence=0)
    assert [e["version"] for e in idx["packages"]] == ["2.0.1"] and idx["sequence"] == env["service"].sequence
    assert S.SIG_CONTEXT == wf.SIG_CONTEXT and S.INDEX_KIND == wf.INDEX_KIND and tuple(S.INDEX_FIELDS) == wf.INDEX_FIELDS


def test_an_update_keeps_a_backup_and_rollback_puts_the_previous_version_back(env):
    offer(env, "2.0.0", rollback_safe_to="")
    assert one_click(env)["code"] == "installed"
    wp.acknowledge_restart(env["settings"])
    offer(env, "2.0.1", rollback_safe_to="2.0.0")
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "downloaded", "automatic installation is OFF by default"
    assert installed(env) == "2.0.0"
    one = view(env)["one_click"]
    assert (one["state"], one["action"], one["installed_version"], one["target_version"]) == ("update_available", "update", "2.0.0", "2.0.1")
    n = len(env["service"].requests)
    assert one_click(env) == {"code": "installed", "http_status": None, "version": "2.0.1"}
    assert env["service"].paths()[n:] == ["/v1/stable/index.json"], "the package downloaded before is installed, not fetched again"
    st = status(env)
    assert installed(env) == "2.0.1" and st["restart_needed"] is True and [b["version"] for b in st["backups"]] == ["2.0.0"]
    assert F.audit_rows(env, "wiskey.feed.installed")[-1]["details"]["from_version"] == "2.0.0"
    out = wp.rollback(env["settings"])
    assert out["code"] == "rolled_back" and installed(env) == "2.0.0"
    assert view(env)["one_click"]["installed_version"] == "2.0.0", "the view follows the files on disk"


# ================================================================ refusals: the key, the package, the versions

def test_a_wrong_key_is_refused_and_nothing_is_installed(env):
    offer(env)
    with env["db"].connection() as conn:
        wf.update_settings(conn, env["settings"].data_dir, {"license": "wrong-" + env["site_key"]})
    assert one_click(env) == {"code": "license_invalid", "http_status": 401, "version": None}
    assert installed(env) is None and F.stored(env) == {} and env["service"].paths() == ["/v1/stable/index.json"], "no retry, no download"
    one = view(env)["one_click"]
    assert (one["state"], one["problem_code"], one["action"], one["installed_version"]) == ("problem", "license_invalid", "install", None)
    assert actions(env) == [("wiskey.feed.checked", "denied", "license_invalid")]
    assert env["service"].requests[0]["key"] == "unknown"


def test_a_key_that_may_not_read_the_channel_and_a_missing_key(env):
    offer(env)
    env["service"].site_keys[env["site_key"]] = {"lab"}
    assert one_click(env)["code"] == "license_forbidden" and installed(env) is None
    with env["db"].connection() as conn:
        wf.update_settings(conn, env["settings"].data_dir, {"clear_license": True})
    assert one_click(env)["code"] == "not_configured"
    assert view(env)["one_click"]["state"] == "needs_key" and view(env)["one_click"]["action"] is None
    assert len(env["service"].requests) == 1, "without a key nothing is requested"


def test_a_package_tampered_on_the_way_is_refused_and_removed(env):
    p = offer(env)
    env["service"].tamper.add(f"/v1/stable/{p.name}")
    assert one_click(env) == {"code": "hash_mismatch", "http_status": None, "version": "2.0.1"}
    assert installed(env) is None and F.stored(env) == {} and list(wp.incoming_dir(env["settings"]).iterdir()) == []
    assert actions(env) == [("wiskey.feed.checked", "allowed", None), ("wiskey.feed.rejected", "denied", "hash_mismatch")]
    assert view(env)["one_click"]["state"] == "problem" and view(env)["one_click"]["problem_code"] == "hash_mismatch"
    # the service serves the right bytes again: the administrator's next click tries the once-refused package again
    env["service"].tamper.clear()
    assert one_click(env)["code"] == "installed" and installed(env) == "2.0.1"


def test_a_package_signed_by_another_key_is_refused_by_the_same_verifier_as_an_upload(env):
    """The index is honest about the bytes, but the package itself carries a signature of a key Arx does not pin."""
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

    forged = P.build(env["tmp"] / "forged", Ed25519PrivateKey.generate(), "2.0.1")
    env["service"].add_package(forged)
    env["service"].publish()
    assert one_click(env)["code"] == "package_refused" and installed(env) is None and F.stored(env) == {}
    row = F.audit_rows(env, "wiskey.feed.rejected")[0]
    assert row["reason"] == "package_refused" and "signature_bad" in row["details"]["codes"]
    with pytest.raises(wp.PackageRefused) as exc:  # the manual path refuses the same file for the same reason
        wp.accept(env["settings"], forged, site_is_lab=False, source="upload")
    assert "signature_bad" in {f["code"] for f in exc.value.findings}


def test_a_version_below_the_signing_keys_floor_is_refused(env):
    """Too old: the pinned key carries a minimum version (the key floor, SEC-2600-LOW 8a) - the same rule as a manual upload."""
    wp.EXTRA_FLOORS[P.KID] = "2.0.0"
    offer(env, "1.9.0")
    assert one_click(env)["code"] == "package_refused" and installed(env) is None
    assert "below_min_version" in F.audit_rows(env, "wiskey.feed.rejected")[0]["details"]["codes"]


def test_a_package_for_a_newer_arx_is_not_downloaded_and_the_site_is_not_called_up_to_date(env):
    """Too new: the only version needs a newer Arx."""
    p = offer(env, "3.0.0", arx_min="99.0.0")
    assert one_click(env) == {"code": "needs_newer_arx", "http_status": None, "version": "3.0.0"}
    assert installed(env) is None and env["service"].paths(p.name) == []
    assert view(env)["one_click"]["state"] == "problem" and view(env)["entries"][0]["status"] == "needs_newer_arx"


def test_a_package_for_a_newer_home_assistant_is_refused_as_on_the_manual_path(env, monkeypatch):
    P.pin_ha_version(monkeypatch, "2026.9.1")
    offer(env, "2.0.1")  # ha_min 2026.11.0
    assert one_click(env)["code"] == "package_refused" and installed(env) is None
    assert "ha_too_old" in F.audit_rows(env, "wiskey.feed.rejected")[0]["details"]["codes"]


def test_an_older_version_is_never_installed_over_a_newer_one(env):
    offer(env, "2.0.5")
    assert one_click(env)["code"] == "installed"
    env["service"].rows["stable"] = []
    p = offer(env, "2.0.1")
    assert one_click(env)["code"] == "up_to_date" and installed(env) == "2.0.5" and env["service"].paths(p.name) == []


def test_an_empty_source_on_a_fresh_site_says_there_is_no_package(env):
    env["service"].publish()
    assert one_click(env)["code"] == "no_package" and installed(env) is None
    assert view(env)["one_click"]["state"] == "problem"


def test_a_lab_package_is_never_installed_at_a_customer_site(env):
    env["service"].site_keys[env["site_key"]] = {"stable", "lab"}
    p = pkg(env, "2.1.0-rc.1", channel="lab")
    env["service"].add_package(p, channel="stable")  # a lab build listed on the stable channel by mistake
    env["service"].publish()
    assert one_click(env)["code"] == "no_package" and installed(env) is None and env["service"].paths(p.name) == []


# ================================================================ the network

def test_network_down_is_retried_then_reported_and_nothing_changes(env):
    offer(env)
    env["service"].stop()
    assert one_click(env) == {"code": "feed_offline", "http_status": None, "version": None}
    assert env["service"].sleeps == [2.0, 8.0], "3 attempts with the two waits"
    assert installed(env) is None and F.stored(env) == {}
    v = view(env)
    assert v["state"] == "error" and v["one_click"]["state"] == "problem" and v["one_click"]["problem_code"] == "feed_offline"
    assert actions(env) == [("wiskey.feed.checked", "denied", "feed_offline")]


def test_a_download_cut_half_way_is_retried_from_the_start(env):
    p = offer(env)
    path = f"/v1/stable/{p.name}"
    env["service"].cut[path] = [p.stat().st_size // 2, 1]
    assert one_click(env)["code"] == "installed" and installed(env) == "2.0.1"
    assert env["service"].paths(p.name) == [path, path] and env["service"].sleeps == [2.0]


def test_a_download_that_is_always_cut_leaves_nothing_behind(env):
    p = offer(env)
    env["service"].cut[f"/v1/stable/{p.name}"] = [p.stat().st_size // 2, 99]
    assert one_click(env) == {"code": "download_failed", "http_status": None, "version": "2.0.1"}
    assert installed(env) is None and F.stored(env) == {} and list(wp.incoming_dir(env["settings"]).iterdir()) == []
    assert len(env["service"].paths(p.name)) == 3
    # not remembered as refused: the next click (the service is well again) installs it
    env["service"].cut.clear()
    assert one_click(env)["code"] == "installed"


def test_a_server_error_on_the_package_is_retried_and_reported(env):
    p = offer(env)
    env["service"].status[f"/v1/stable/{p.name}"] = 503
    assert one_click(env) == {"code": "download_failed", "http_status": 503, "version": "2.0.1"} and installed(env) is None


# ================================================================ the install step fails: the old version stays

def test_an_install_that_fails_half_way_keeps_the_installed_version(env, monkeypatch):
    offer(env, "2.0.0")
    assert one_click(env)["code"] == "installed"
    wp.acknowledge_restart(env["settings"])
    before = sorted(p.name for p in env["target"].iterdir())
    offer(env, "2.0.1")

    def boom(i: int, rel: str) -> None:
        if i >= 2:
            raise OSError("disk full (synthetic)")

    monkeypatch.setattr(wp, "EXTRACT_HOOK", boom)
    assert one_click(env) == {"code": "install_refused", "http_status": None, "version": "2.0.1"}
    assert installed(env) == "2.0.0" and sorted(p.name for p in env["target"].iterdir()) == before
    assert status(env)["restart_needed"] is False and status(env)["backups"] == [], "no backup is made for an install that did not happen"
    assert not [p for p in env["target"].parent.iterdir() if p.name.startswith(wp.STAGING_PREFIX)]
    row = F.audit_rows(env, "wiskey.feed.installed")[-1]
    assert (row["decision"], row["reason"], row["details"]["version"]) == ("denied", "extract_failed", "2.0.1")
    one = view(env)["one_click"]
    assert (one["state"], one["problem_code"], one["installed_version"]) == ("problem", "install_refused", "2.0.0")
    monkeypatch.setattr(wp, "EXTRACT_HOOK", None)
    assert one_click(env)["code"] == "installed" and installed(env) == "2.0.1", "the stored package installs on the next click"


def test_without_a_mapped_config_folder_nothing_is_offered(env, monkeypatch):
    offer(env)
    monkeypatch.delenv("SW_HA_CONFIG_DIR")
    monkeypatch.setattr(wp, "ha_config_dir", lambda: None)
    assert view(env)["one_click"]["state"] == "no_target" and view(env)["one_click"]["action"] is None
    assert one_click(env)["code"] == "install_refused"
    assert F.audit_rows(env, "wiskey.feed.installed")[0]["reason"] == "ha_config_not_mapped"


# ================================================================ automatic installation: stable only, also a package downloaded before

def test_automatic_installation_installs_a_package_that_was_downloaded_before_the_switch(env, monkeypatch):
    P.pin_ha_version(monkeypatch, "2026.12.0")  # REVIEW-2630 M3: an automatic install needs a known Home Assistant version
    offer(env, "2.0.0")
    one_click(env)
    wp.acknowledge_restart(env["settings"])
    offer(env, "2.0.1")
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "downloaded" and installed(env) == "2.0.0"
    F.set_cfg(env, auto_install=True)
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "installed" and installed(env) == "2.0.1"
    assert F.audit_rows(env, "wiskey.feed.auto_installed")[-1]["details"]["from_version"] == "2.0.0"


def test_automatic_installation_never_makes_a_first_install_and_never_installs_a_lab_build(env, monkeypatch):
    P.pin_ha_version(monkeypatch, "2026.12.0")  # a known version: what is tested here is the rule, not the M3 wait
    F.set_cfg(env, auto_install=True)
    offer(env, "2.0.0")
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "downloaded" and installed(env) is None
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "up_to_date" and installed(env) is None
    one_click(env)
    wp.acknowledge_restart(env["settings"])
    # the lab: a lab build is downloaded but waits for the administrator's click
    with env["db"].connection() as conn:
        wp.set_lab_site(conn, True)
    F.set_cfg(env, channel="lab")
    env["service"].site_keys[env["site_key"]] = {"stable", "lab"}
    offer(env, "2.1.0-rc.1", channel="lab")
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "downloaded" and installed(env) == "2.0.0"
    assert wf.check(env["db"], env["settings"], trigger="schedule")["code"] == "up_to_date" and installed(env) == "2.0.0"
    assert F.audit_rows(env, "wiskey.feed.auto_installed") == []


# ================================================================ the built-in address

def test_the_built_in_address_is_used_until_one_is_typed_and_the_key_never_follows_a_move(env, monkeypatch):
    offer(env)
    F.set_cfg(env, url="")  # no typed address, no built-in one: the key went with the address
    v = view(env)
    assert v["url"] is None and v["url_default"] is False and v["license_set"] is False and v["one_click"]["state"] == "needs_source"
    monkeypatch.setattr(wf, "DEFAULT_SOURCE_URL", SOURCE)
    v = view(env)
    assert v["url"] == SOURCE and v["url_default"] is True and v["one_click"]["state"] == "needs_key", "only the key is missing"
    assert F.set_cfg(env, license=env["site_key"]) == [{"key": wf.LICENSE_KEY, "before": "unset", "after": "set"}]
    assert one_click(env)["code"] == "installed"
    # typing the same address keeps the key; another server deletes it; back to the built-in one deletes it again
    assert [r["key"] for r in F.set_cfg(env, url=SOURCE)] == [wf.URL_KEY]
    assert view(env)["license_set"] is True and view(env)["url_default"] is False
    rows = F.set_cfg(env, url=F.NEW_ORIGIN)
    assert rows[1] == {"key": wf.LICENSE_KEY, "before": "set", "after": "unset", "reason": "origin_changed"}
    F.set_cfg(env, license=env["site_key"])
    rows = F.set_cfg(env, url="")
    assert rows[1]["reason"] == "origin_changed" and view(env)["url"] == SOURCE and view(env)["license_set"] is False
    monkeypatch.setattr(wf, "DEFAULT_SOURCE_URL", "http://not-https.example.test")
    assert view(env)["url"] is None, "a built-in address that breaks the address rule is not used"


def test_the_shipped_built_in_address_is_empty_until_the_service_is_approved():
    assert wf.DEFAULT_SOURCE_URL == "", "no download service is deployed: setting an address is an owner decision"


# ================================================================ secrets, words, the API

def test_the_key_is_never_in_logs_state_audit_or_answers(env, caplog):
    caplog.set_level(logging.DEBUG)
    offer(env)
    one_click(env)
    with env["db"].connection() as conn:
        wf.update_settings(conn, env["settings"].data_dir, {"license": "wrong-" + env["site_key"]})
    one_click(env)
    texts = [caplog.text, wf._state_path(env["settings"]).read_text(encoding="utf-8"), json.dumps(F.audit_rows(env, "")),
             json.dumps(view(env)), env["client"].get(API).text, json.dumps(status(env)), json.dumps(env["service"].requests)]
    for t in texts:
        assert env["site_key"] not in t and env["site_key"][:-4] not in t


def test_every_one_click_state_and_code_has_hebrew_and_english_words():
    he = (P.REPO / "frontend" / "src" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    en = (P.REPO / "frontend" / "src" / "i18n" / "lang" / "en" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    for state in wf.ONE_CLICK_STATES:
        for text in (he, en):
            assert f"  oc_{state}: '" in text or f'  oc_{state}: "' in text, state
    for code in ("no_package", "needs_newer_arx", "install_refused"):
        assert code in wf.ERROR_CODES
    import re

    for text in (he, en):  # the words only (the values of the tables), not the comments or the key names
        words = " ".join(m.group(2) for m in re.finditer(r"""^  \w+: (['"])(.*)\1,$""", text, re.M))
        assert len(words) > 2000
        assert "רישיון" not in words and not re.search(r"licen[cs]e", words, re.I), \
            "the site's key is a download key, not a licence (owner, 11.12)"


def test_api_one_click_installs_and_is_audited(env):
    c = env["client"]
    offer(env)
    r = c.get(API)
    assert r.status_code == 200 and r.json()["one_click"]["state"] == "not_installed" and r.json()["url_default"] is False, r.text
    r = c.post(API + "/install-latest")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["last_code"] == "installed" and body["one_click"]["state"] == "restart_needed" and body["one_click"]["installed_version"] == "2.0.1"
    pk = c.get("/api/v1/wiskey/package").json()
    assert pk["installed"]["version"] == "2.0.1" and pk["restart_needed"] is True
    rows = F.audit_rows(env)
    assert [(x["action"], x["decision"]) for x in rows] == [("wiskey.feed.checked", "allowed"), ("wiskey.feed.downloaded", "allowed"),
                                                            ("wiskey.feed.installed", "allowed")]
    assert {x["details"]["trigger"] for x in rows} == {"one_click"}
    assert env["site_key"] not in r.text


def test_api_one_click_while_a_run_is_going_and_for_a_non_administrator(env, settings):
    c = env["client"]
    offer(env)
    assert wf._run_lock.acquire(blocking=False)
    try:
        r = c.post(API + "/install-latest")
        assert r.status_code == 409 and r.json()["code"] == "feed_busy"
        assert c.get(API).json()["one_click"]["state"] == "working"
    finally:
        wf._run_lock.release()
    assert F.audit_rows(env)[-1]["reason"] == "feed_busy"
    bind(c, settings, "otto", "site_admin", "installation", "*")
    r = c.post(API + "/install-latest", headers=as_user("otto"))
    assert r.status_code == 403 and installed(env) is None and env["service"].requests == []
    r = c.post(API + "/install-latest", json={"version": "2.0.1"})
    assert r.status_code == 200 and installed(env) == "2.0.1", "the route takes no body: the server picks the version"
