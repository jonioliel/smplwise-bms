"""WISKEY-FEED-2600: the WisKey updates source - Arx downloads signed packages by itself (services/wiskey_feed.py,
docs/wiskey/FEED_PROTOCOL_v1.md).

SYNTHETIC ONLY: a fake source answered by httpx.MockTransport in this process, packages of a tiny fake integration, and an ed25519 key
made at test time and injected the way the 2.59 package tests inject theirs (wiskey_package.EXTRA_KEYS). No WisKey code or key, no
network, no Home Assistant."""
from __future__ import annotations

import base64
import hashlib
import json
import logging
import re
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

import httpx
import pytest
from conftest import as_user, bind
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

import test_wiskey_pkg_2590 as P
from smplwise.db import Database
from smplwise.services import backup as backup_svc
from smplwise.services import wiskey_feed as wf
from smplwise.services import wiskey_package as wp
from smplwise.services import wiskey_package_verify as pv
from smplwise.services.partner import ssrf

FEED = "https://feed.example.test/wiskey"
OTHER = "https://objects.example.test"
LICENSE = "test-license-0123456789-abcdefWXYZ"  # a made-up test value
API = "/api/v1/wiskey/package/feed"
PUBLIC_IP = "93.184.216.34"  # the public address the partner webhook tests use (tests/test_partner_api_113.py); never a lab or site one
HA_NOW = "2026.12.0"  # a known Home Assistant new enough for the synthetic packages (ha_min 2026.11.0)


@pytest.fixture(autouse=True)
def _no_real_dns(monkeypatch):
    """FEED-SSRF-NAVFIT-2600: the address guard resolves every source name; here every *.example.test name answers a public address
    and nothing resolves a real name."""
    monkeypatch.setattr(ssrf, "RESOLVE", lambda h: [PUBLIC_IP] if h.endswith(".example.test") else [])
    monkeypatch.setattr(ssrf, "HOSTNAME", lambda: "arx-test-host")
    monkeypatch.setattr(ssrf, "LOCAL_ADDRESSES", lambda: set())


# ================================================================ the fake source

class FakeFeed:
    """An updates source in this process: `publish()` signs an index, `offer()` serves a package; every request is recorded."""

    def __init__(self, key: Ed25519PrivateKey) -> None:
        self.key = key
        self.requests: list[httpx.Request] = []
        self.envelopes: dict[str, bytes] = {}
        self.files: dict[str, bytes] = {}
        self.forced: dict[str, Callable[[httpx.Request], httpx.Response]] = {}
        self.offline = False
        self.sleeps: list[float] = []

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        url = str(request.url)
        if self.offline:
            raise httpx.ConnectError("offline", request=request)
        if url in self.forced:
            return self.forced[url](request)
        if url.endswith("/index.json"):
            body = self.envelopes.get(url.split("/")[-2])
            return httpx.Response(200, content=body) if body is not None else httpx.Response(404)
        if url in self.files:
            return httpx.Response(200, content=self.files[url])
        return httpx.Response(404)

    def publish(self, channel: str, entries: list[dict[str, Any]], *, sequence: int = 1, key: Ed25519PrivateKey | None = None,
                kid: str = P.KID, expires: datetime | None = None, raw: bytes | None = None) -> None:
        now = datetime.now(timezone.utc)
        index = {"format": 1, "kind": wf.INDEX_KIND, "channel": channel, "sequence": sequence, "generated_at": wf._iso(now),
                 "expires_at": wf._iso(expires or now + timedelta(days=7)), "key_id": kid, "packages": entries}
        self.envelopes[channel] = wf.sign_index(key or self.key, raw if raw is not None else wf.index_bytes_of(index), kid)

    def requests_to(self, part: str) -> list[httpx.Request]:
        return [r for r in self.requests if part in str(r.url)]


def manifest_of(path: Path) -> dict[str, Any]:
    with zipfile.ZipFile(path) as zf:
        return json.loads(zf.read(pv.MANIFEST_NAME))


def offer(feed: FakeFeed, path: Path, *, channel: str = "stable", url: str | None = None, base: str | None = None, **over: Any) -> dict[str, Any]:
    """The index row of a package file (from its own manifest), served at `<source>/v1/<channel>/<file>` or at `url`."""
    data = path.read_bytes()
    m = manifest_of(path)
    rel = url or path.name
    full = rel if rel.startswith("https://") else f"{base or FEED}/v1/{channel}/{rel}"
    feed.files[full] = data
    entry = {"version": m["version"], "channel": m["channel"], "sha256": hashlib.sha256(data).hexdigest(), "size": len(data), "url": rel,
             "min_arx": m["arx_min"], "rollback_safe_to": m["rollback_safe_to"]}
    entry.update(over)
    return entry


@pytest.fixture()
def key() -> Ed25519PrivateKey:
    return Ed25519PrivateKey.generate()


@pytest.fixture()
def site(tmp_path, monkeypatch, settings, key):
    cfg = tmp_path / "ha"
    (cfg / "custom_components").mkdir(parents=True)
    (cfg / "configuration.yaml").write_text("default_config:\n", encoding="utf-8")
    vendor = tmp_path / "vendor"
    vendor.mkdir()
    monkeypatch.setenv("SW_HA_CONFIG_DIR", str(cfg))
    monkeypatch.setenv("SW_WISKEY_VENDOR_DIR", str(vendor))
    P.pin_ha_version(monkeypatch, None)  # gate 2620r1: an earlier test's fake Home Assistant (2026.9.x) made every package `ha_too_old`
    wp.EXTRA_KEYS[P.KID] = key.public_key()
    return {"cfg": cfg, "target": cfg / "custom_components" / "hikvision_intercom", "settings": settings, "key": key, "tmp": tmp_path}


@pytest.fixture()
def env(client, site, settings, monkeypatch):
    """A configured source (address + license) answered by FakeFeed; the database of the test app."""
    feed = FakeFeed(site["key"])
    monkeypatch.setattr(wf, "TRANSPORT", httpx.MockTransport(feed.handle))
    monkeypatch.setattr(wf, "SLEEP", feed.sleeps.append)
    db = Database(settings.db_path)
    with db.connection() as conn:
        wf.update_settings(conn, settings.data_dir, {"url": FEED, "license": LICENSE})
    return {**site, "feed": feed, "db": db, "client": client}


def pkg(env: dict[str, Any], version: str = "2.0.1", **meta_over: Any) -> Path:
    tag = hashlib.sha256(repr((version, sorted(meta_over.items()))).encode()).hexdigest()[:8]
    return P.build(env["tmp"] / f"feed-{tag}", env["key"], version, **meta_over)


def run(env: dict[str, Any], trigger: str = "manual", **kw: Any) -> dict[str, Any]:
    return wf.check(env["db"], env["settings"], trigger=trigger, **kw)


def audit_rows(env: dict[str, Any], prefix: str = "wiskey.feed.") -> list[dict[str, Any]]:
    with env["db"].connection(mode="read") as conn:
        rows = conn.execute("SELECT action, decision, reason, details_json FROM audit_log WHERE action LIKE ? ORDER BY id", (prefix + "%",))
        return [{**dict(r), "details": json.loads(r["details_json"] or "{}")} for r in rows]


def stored(env: dict[str, Any]) -> dict[str, str]:
    return {row["version"]: row["source"] for row in wp._stored(env["settings"])}


def set_cfg(env: dict[str, Any], **changes: Any) -> list[dict[str, Any]]:
    with env["db"].connection() as conn:
        return wf.update_settings(conn, env["settings"].data_dir, changes)


# ================================================================ the happy path and what Arx sends

def test_a_signed_index_is_checked_and_the_newest_package_is_downloaded_and_stored(env):
    feed = env["feed"]
    old, new = pkg(env, "2.0.0"), pkg(env, "2.0.1")
    feed.publish("stable", [offer(feed, old), offer(feed, new)], sequence=3)
    out = run(env)
    assert out == {"code": "downloaded", "http_status": None, "version": "2.0.1"}
    assert stored(env) == {"2.0.1": "feed"}, "only the newest offered version is downloaded"
    assert not env["target"].exists(), "automatic installation is OFF by default: nothing installed"
    v = wf.view(env["db"], env["settings"])
    assert v["state"] == "ok" and v["last_code"] == "downloaded" and v["index"]["sequence"] == 3
    assert {e["version"]: e["status"] for e in v["entries"]} == {"2.0.1": "downloaded", "2.0.0": "older"}
    st = wp.status(env["settings"], site_is_lab=False)
    assert st["packages"][0]["version"] == "2.0.1" and st["packages"][0]["source"] == "feed" and st["last_result"]["action"] == "download"
    rows = audit_rows(env)
    assert [(r["action"], r["decision"]) for r in rows] == [("wiskey.feed.checked", "allowed"), ("wiskey.feed.downloaded", "allowed")]
    assert rows[1]["details"]["version"] == "2.0.1" and rows[1]["details"]["sha256"] == hashlib.sha256(new.read_bytes()).hexdigest()
    # a second check finds nothing new and downloads nothing (an older version is never fetched by itself)
    n = len(feed.requests)
    assert run(env)["code"] == "up_to_date"
    assert [r.url.path for r in feed.requests[n:]] == ["/wiskey/v1/stable/index.json"]


def test_arx_sends_only_the_license_its_version_and_the_channel(env):
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env))])
    run(env)
    assert [r.url.path for r in feed.requests] == ["/wiskey/v1/stable/index.json", "/wiskey/v1/stable/wiskey-ha-2.0.1.zip"]
    for r in feed.requests:
        assert r.method == "GET" and r.content == b"" and not r.url.query
        sent = {k.lower() for k in r.headers}
        assert sent - {"host", "accept", "accept-encoding", "connection", "user-agent"} == {"authorization", "x-arx-version", "x-arx-channel"}
        assert r.headers["authorization"] == f"Bearer {LICENSE}" and r.headers["x-arx-channel"] == "stable"
        assert r.headers["x-arx-version"] == wf.__version__ and r.headers["user-agent"] == f"smplwise-arx/{wf.__version__}"


def test_the_license_never_goes_to_another_origin_also_after_a_redirect(env):
    feed = env["feed"]
    a, b = pkg(env, "2.0.1"), pkg(env, "2.0.2")
    entry_a = offer(feed, a, url=f"{OTHER}/bucket/{a.name}?X-Signature=abc")
    feed.publish("stable", [entry_a])
    assert run(env)["code"] == "downloaded"
    other = feed.requests_to(OTHER)
    assert len(other) == 1 and "authorization" not in other[0].headers and "x-arx-channel" not in other[0].headers
    # the source redirects a package to object storage: the second hop carries no license
    rel = f"{FEED}/v1/stable/{b.name}"
    entry_b = offer(feed, b, url=f"{OTHER}/bucket/{b.name}")
    entry_b["url"] = b.name
    feed.forced[rel] = lambda req: httpx.Response(302, headers={"location": f"{OTHER}/bucket/{b.name}"})
    feed.publish("stable", [entry_a, entry_b], sequence=2)
    assert run(env)["code"] == "downloaded" and "2.0.2" in stored(env)
    hops = feed.requests_to(b.name)
    assert hops[0].headers["authorization"] == f"Bearer {LICENSE}" and "authorization" not in hops[1].headers


def test_a_redirect_to_plain_http_is_refused(env):
    feed = env["feed"]
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(301, headers={"location": "http://feed.example.test/x.json"})
    assert run(env)["code"] == "redirect_refused"
    assert len(feed.requests) == 1


# ================================================================ the index: signature, channel, freshness, size

def test_an_index_signed_by_another_key_is_refused(env):
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env))], key=Ed25519PrivateKey.generate())
    assert run(env)["code"] == "index_signature_bad"
    assert stored(env) == {} and len(feed.requests) == 1, "nothing is downloaded after a bad index"
    rows = audit_rows(env)
    assert [(r["action"], r["decision"], r["reason"]) for r in rows] == [("wiskey.feed.checked", "denied", "index_signature_bad")]


def test_an_index_of_an_unknown_key_id_and_a_changed_index_are_refused(env):
    feed = env["feed"]
    feed.publish("stable", [], kid="not-pinned")
    assert run(env)["code"] == "index_unknown_key"
    feed.publish("stable", [offer(feed, pkg(env))])
    env_doc = json.loads(feed.envelopes["stable"])
    idx = json.loads(base64.b64decode(env_doc["index"]))
    idx["packages"][0]["sha256"] = "0" * 64  # changed after signing
    env_doc["index"] = base64.b64encode(json.dumps(idx).encode()).decode()
    feed.envelopes["stable"] = json.dumps(env_doc).encode()
    assert run(env)["code"] == "index_signature_bad"


def test_a_package_manifest_signature_is_not_an_index_signature(env):
    """The index signature covers a context string: the signature of a package manifest (same key) never verifies an index."""
    feed = env["feed"]
    p = pkg(env)
    with zipfile.ZipFile(p) as zf:
        mbytes, sig = zf.read(pv.MANIFEST_NAME), zf.read(pv.SIG_NAME).strip()
    feed.envelopes["stable"] = json.dumps({"format": 1, "key_id": P.KID, "index": base64.b64encode(mbytes).decode(),
                                           "signature": sig.decode()}).encode()
    assert run(env)["code"] == "index_signature_bad"


def test_the_wrong_channel_an_expired_and_a_replayed_index_are_refused(env):
    feed = env["feed"]
    feed.publish("lab", [])
    feed.envelopes["stable"] = feed.envelopes["lab"]  # the lab index served at the stable address
    assert run(env)["code"] == "index_wrong_channel"
    feed.publish("stable", [], expires=datetime.now(timezone.utc) - timedelta(minutes=1))
    assert run(env)["code"] == "index_expired"
    feed.publish("stable", [], sequence=7)
    assert run(env)["code"] == "up_to_date"
    feed.publish("stable", [], sequence=6)
    assert run(env)["code"] == "index_replayed", "an older index (a replay) is refused"
    feed.publish("stable", [], sequence=7)
    assert run(env)["code"] == "up_to_date"


def test_a_malformed_or_oversized_index_is_refused(env, monkeypatch):
    feed = env["feed"]
    now = datetime.now(timezone.utc)
    extra = {"format": 1, "kind": wf.INDEX_KIND, "channel": "stable", "sequence": 1, "generated_at": wf._iso(now),
             "expires_at": wf._iso(now + timedelta(days=1)), "key_id": P.KID, "packages": [], "comment": "unknown field"}
    feed.publish("stable", [], raw=json.dumps(extra).encode())
    assert run(env)["code"] == "index_invalid"
    feed.publish("stable", [{"version": "2.0.1", "channel": "stable"}])
    assert run(env)["code"] == "index_invalid", "an incomplete row refuses the whole index"
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(200, content=b"{" * 100)
    assert run(env)["code"] == "index_invalid"
    monkeypatch.setattr(wf, "INDEX_MAX_BYTES", 64)
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(200, content=b" " * 200)
    assert run(env)["code"] == "index_too_large"


# ================================================================ the package: sha, size, signature, channel, the index's word

def test_a_wrong_sha256_is_refused_remembered_and_retried_only_on_request(env):
    feed = env["feed"]
    p = pkg(env)
    entry = offer(feed, p, sha256="f" * 64)
    feed.publish("stable", [entry])
    assert run(env) == {"code": "hash_mismatch", "http_status": None, "version": "2.0.1"}
    assert stored(env) == {} and list(wp.incoming_dir(env["settings"]).iterdir()) == [], "the download is removed"
    rows = audit_rows(env)
    assert [(r["action"], r["reason"]) for r in rows] == [("wiskey.feed.checked", None), ("wiskey.feed.rejected", "hash_mismatch")]
    assert rows[1]["details"]["version"] == "2.0.1" and rows[1]["details"]["codes"] == ["hash_mismatch"]
    n = len(feed.requests)
    assert run(env, trigger="schedule")["code"] == "up_to_date", "a refused package is not downloaded again by the schedule"
    assert len(feed.requests) == n + 1
    assert wf.view(env["db"], env["settings"])["entries"][0] == {
        "version": "2.0.1", "channel": "stable", "size": entry["size"], "min_arx": entry["min_arx"], "rollback_safe_to": "",
        "status": "rejected", "rejected_code": "hash_mismatch"}
    # the source fixes its index: the administrator's explicit download tries again
    feed.publish("stable", [offer(feed, p)], sequence=2)
    assert run(env, download_version="2.0.1")["code"] == "downloaded" and stored(env) == {"2.0.1": "feed"}


def test_an_oversized_package_is_refused_before_and_while_downloading(env, monkeypatch):
    feed = env["feed"]
    big = pkg(env, "2.0.2")
    feed.publish("stable", [offer(feed, big, size=pv.MAX_ZIP_BYTES + 1)])
    assert run(env)["code"] == "up_to_date"
    assert feed.requests_to(big.name) == [], "a package larger than the contract's cap is never requested"
    rows = audit_rows(env, "wiskey.feed.rejected")
    assert [(r["reason"], r["details"]["version"]) for r in rows] == [("too_large", "2.0.2")]
    assert wf.view(env["db"], env["settings"])["entries"][0]["status"] == "too_large"
    # the source sends more bytes than its signed index says: the stream is cut at the declared size
    p = pkg(env, "2.0.3")
    entry = offer(feed, p)
    entry["size"] -= 10
    feed.publish("stable", [entry], sequence=2)
    assert run(env)["code"] == "size_mismatch" and "2.0.3" not in stored(env)
    feed.forced[f"{FEED}/v1/stable/{p.name}"] = lambda req: httpx.Response(200, content=p.read_bytes(), headers={"content-length": str(10**9)})
    feed.publish("stable", [offer(feed, p)], sequence=3)
    assert run(env, download_version="2.0.3")["code"] == "size_mismatch", "a declared length above the index's size stops at once"


def test_a_package_with_a_bad_signature_is_refused_by_the_same_verifier(env):
    feed = env["feed"]
    forged = P.build(env["tmp"] / "forged", Ed25519PrivateKey.generate(), "2.0.4")  # same key_id, another private key
    feed.publish("stable", [offer(feed, forged)])
    out = run(env)
    assert out["code"] == "package_refused" and stored(env) == {}
    rej = audit_rows(env, "wiskey.feed.rejected")
    assert rej[0]["reason"] == "package_refused" and rej[0]["details"]["codes"] == ["signature_bad"]
    assert wp.status(env["settings"], site_is_lab=False)["last_result"]["findings"][0]["code"] == "signature_bad"


def test_a_package_that_contradicts_the_signed_index_is_refused(env):
    feed = env["feed"]
    p = pkg(env, "2.0.5")
    feed.publish("stable", [offer(feed, p, rollback_safe_to="2.0.0")])  # the manifest says ""
    assert run(env)["code"] == "package_refused"
    assert audit_rows(env, "wiskey.feed.rejected")[0]["details"]["codes"] == ["index_mismatch"]
    assert stored(env) == {}


def test_a_lab_package_is_never_downloaded_at_a_customer_site(env):
    feed = env["feed"]
    lab = pkg(env, "2.0.6", channel="lab")
    feed.publish("stable", [offer(feed, lab)])
    assert run(env)["code"] == "up_to_date" and feed.requests_to(lab.name) == []
    assert audit_rows(env, "wiskey.feed.rejected")[0]["reason"] == "wrong_channel"
    assert wf.view(env["db"], env["settings"])["entries"][0]["status"] == "wrong_channel"


def test_the_lab_channel_needs_a_lab_site_and_falls_back_to_stable(env):
    with pytest.raises(wf.FeedError) as exc:
        set_cfg(env, channel="lab")
    assert exc.value.code == "channel_needs_lab_site" and exc.value.status == 409
    with env["db"].connection() as conn:
        wp.set_lab_site(conn, True)
    set_cfg(env, channel="lab")
    feed = env["feed"]
    lab = pkg(env, "2.0.7-rc.1", channel="lab")
    feed.publish("lab", [offer(feed, lab, channel="lab")])
    assert run(env)["code"] == "downloaded" and stored(env) == {"2.0.7-rc.1": "feed"}
    assert feed.requests[0].headers["x-arx-channel"] == "lab"
    with env["db"].connection() as conn:
        wp.set_lab_site(conn, False)  # the site becomes a customer site again: the source is read on stable
    feed.publish("stable", [])
    run(env)
    assert feed.requests[-1].url.path == "/wiskey/v1/stable/index.json" and feed.requests[-1].headers["x-arx-channel"] == "stable"


def test_a_package_that_needs_a_newer_arx_is_offered_but_not_downloaded(env):
    feed = env["feed"]
    p = pkg(env, "2.0.8", arx_min="99.0.0")
    feed.publish("stable", [offer(feed, p)])
    assert run(env)["code"] == "up_to_date" and feed.requests_to(p.name) == []
    assert wf.view(env["db"], env["settings"])["entries"][0]["status"] == "needs_newer_arx"


# ================================================================ the source's answers: 401, 403, 404, 5xx, offline

@pytest.mark.parametrize("status,code", [(401, "license_invalid"), (403, "license_forbidden"), (404, "channel_not_found")])
def test_a_refusing_source_is_not_retried_and_waits_for_the_interval(env, status, code):
    feed = env["feed"]
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(status, text="denied")
    t0 = datetime.now(timezone.utc)
    out = run(env, trigger="schedule")
    assert out == {"code": code, "http_status": status, "version": None}
    assert len(feed.requests) == 1 and feed.sleeps == [], "no retry: the license or the channel must change first"
    v = wf.view(env["db"], env["settings"])
    assert v["state"] == "error" and v["last_error"]["code"] == code and v["last_error"]["http_status"] == status
    nxt = datetime.strptime(v["next_check_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    assert timedelta(hours=11, minutes=59) < nxt - t0 <= timedelta(hours=12, minutes=1)
    assert audit_rows(env)[0]["reason"] == code


@pytest.mark.parametrize("mode", ["5xx", "offline"])
def test_a_server_error_or_no_network_is_retried_with_backoff_then_waits_an_hour(env, mode):
    feed = env["feed"]
    if mode == "5xx":
        feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(503)
    else:
        feed.offline = True
    t0 = datetime.now(timezone.utc)
    out = run(env, trigger="schedule")
    assert out["code"] == ("feed_unavailable" if mode == "5xx" else "feed_offline")
    assert len(feed.requests) == wf.ATTEMPTS == 3 and feed.sleeps == [2.0, 8.0]
    v = wf.view(env["db"], env["settings"])
    nxt = datetime.strptime(v["next_check_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    assert timedelta(minutes=59) < nxt - t0 <= timedelta(hours=1, minutes=1)
    assert stored(env) == {}


def test_a_download_that_fails_mid_way_is_retried_from_the_start(env):
    feed = env["feed"]
    p = pkg(env, "2.0.9")
    calls = []

    def flaky(req: httpx.Request) -> httpx.Response:
        calls.append(1)
        if len(calls) == 1:
            raise httpx.ReadError("cut", request=req)
        return httpx.Response(200, content=p.read_bytes())

    entry = offer(feed, p)
    feed.forced[f"{FEED}/v1/stable/{p.name}"] = flaky
    feed.publish("stable", [entry])
    assert run(env)["code"] == "downloaded" and len(calls) == 2 and feed.sleeps == [2.0]


def test_not_configured_and_a_license_that_cannot_be_read(env):
    set_cfg(env, clear_license=True)
    assert run(env)["code"] == "not_configured" and env["feed"].requests == []
    assert wf.view(env["db"], env["settings"])["state"] == "not_configured"
    with env["db"].connection() as conn:
        conn.execute("UPDATE settings SET value = 'v1:AAAA' WHERE key = ?", (wf.URL_KEY,))  # nonsense, not a URL
        conn.execute("INSERT INTO settings(key, value) VALUES(?, ?)", (wf.LICENSE_KEY, "v1:" + base64.b64encode(b"x" * 40).decode()))
    v = wf.view(env["db"], env["settings"])
    assert v["license_unreadable"] is True and v["license_set"] is False and v["url"] is None


# ================================================================ automatic download / installation

def test_with_automatic_download_off_the_package_is_only_offered(env):
    set_cfg(env, auto_download=False)
    feed = env["feed"]
    p = pkg(env, "2.1.0")
    feed.publish("stable", [offer(feed, p)])
    assert run(env) == {"code": "available", "http_status": None, "version": "2.1.0"}
    assert stored(env) == {} and feed.requests_to(p.name) == []
    assert run(env, download_version="2.1.0")["code"] == "downloaded" and stored(env) == {"2.1.0": "feed"}
    assert run(env, download_version="9.9.9")["code"] == "not_offered"


def test_automatic_installation_upgrades_an_installed_wiskey_only_when_switched_on(env, monkeypatch):
    P.pin_ha_version(monkeypatch, HA_NOW)  # REVIEW-2630 M3: an automatic install needs a known Home Assistant version
    first = pkg(env, "2.0.0")
    wp.accept(env["settings"], first, site_is_lab=False, source="upload")
    wp.install(env["settings"], "2.0.0", site_is_lab=False)
    wp.acknowledge_restart(env["settings"])
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    assert run(env)["code"] == "downloaded" and wp.read_installed_version(env["target"]) == "2.0.0", "default OFF: not installed"
    rows = set_cfg(env, auto_install=True)
    assert rows == [{"key": wf.AUTO_INSTALL_KEY, "before": "off", "after": "on"}]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.2"))], sequence=2)
    assert run(env)["code"] == "installed"
    assert wp.read_installed_version(env["target"]) == "2.0.2"
    st = wp.status(env["settings"], site_is_lab=False)
    assert st["restart_needed"] is True and st["backups"][0]["version"] == "2.0.0", "the same install: backup + restart notice"
    assert [r["details"].get("from_version") for r in audit_rows(env, "wiskey.feed.auto_installed")] == ["2.0.0"]


def _installed_by_hand(env: dict[str, Any], version: str = "2.0.0") -> None:
    """An installed WisKey (uploaded and installed by the administrator; the restart acknowledged)."""
    wp.accept(env["settings"], pkg(env, version), site_is_lab=False, source="upload")
    wp.install(env["settings"], version, site_is_lab=False)
    wp.acknowledge_restart(env["settings"])


def test_m3_an_automatic_install_waits_for_the_home_assistant_version_and_runs_once_it_is_known(env, monkeypatch):
    """REVIEW-2630 M3: a check that runs before HA sync has answered (the first one, 2 minutes after start-up) downloads, but the
    automatic install is "not yet": nothing verified for an install, no denied audit row. The next minute's tick runs ONE check as
    soon as the version is known, and that check installs."""
    _installed_by_hand(env)
    set_cfg(env, auto_install=True)
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    assert run(env, "schedule")["code"] == "downloaded" and wp.read_installed_version(env["target"]) == "2.0.0"
    assert audit_rows(env, "wiskey.feed.auto_installed") == [], "not yet: no denied row"
    assert wp.status(env["settings"], site_is_lab=False)["last_result"]["action"] == "download", "no install was tried"
    assert wf.read_state(env["settings"])["auto_wait"] == {"version": "2.0.1", "reason": "ha_version_unknown"}
    n = len(feed.requests)
    assert wf.tick(env["db"], env["settings"]) is None and len(feed.requests) == n, "still unknown: nothing runs"
    P.pin_ha_version(monkeypatch, HA_NOW)  # HA sync connected
    assert wf.tick(env["db"], env["settings"]) == {"code": "installed", "http_status": None, "version": "2.0.1"}
    assert wp.read_installed_version(env["target"]) == "2.0.1"
    rows = audit_rows(env, "wiskey.feed.auto_installed")
    assert [(r["decision"], r["details"]["trigger"]) for r in rows] == [("allowed", "versions_known")]
    assert wf.read_state(env["settings"]).get("auto_wait") is None
    n = len(feed.requests)
    assert wf.tick(env["db"], env["settings"]) is None and len(feed.requests) == n, "one check, not a loop"


def test_m3_an_unknown_bridge_version_holds_the_automatic_install_without_a_retry_loop(env, monkeypatch):
    _installed_by_hand(env)
    set_cfg(env, auto_install=True)
    P.pin_ha_version(monkeypatch, HA_NOW)
    monkeypatch.setattr(wp, "_bridge_version", lambda: None)
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    assert run(env, "schedule")["code"] == "downloaded" and wp.read_installed_version(env["target"]) == "2.0.0"
    assert wf.read_state(env["settings"])["auto_wait"] == {"version": "2.0.1", "reason": "bridge_version_unknown"}
    n = len(feed.requests)
    assert wf.tick(env["db"], env["settings"]) is None and len(feed.requests) == n
    assert audit_rows(env, "wiskey.feed.auto_installed") == []


def test_m3_the_administrators_install_is_not_held_back_by_an_unknown_version(env):
    """The click keeps its rules: an unknown Home Assistant version is not checked (as in 2.59 / 2.63)."""
    _installed_by_hand(env)
    set_cfg(env, auto_install=True)
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    assert run(env, install=True)["code"] == "installed" and wp.read_installed_version(env["target"]) == "2.0.1"
    assert [r["decision"] for r in audit_rows(env, "wiskey.feed.installed")] == ["allowed"]


def _spy_checks(monkeypatch) -> list[int]:
    calls: list[int] = []
    real = wp.check
    monkeypatch.setattr(wp, "check", lambda *a, **k: calls.append(1) or real(*a, **k))
    return calls


def test_l7_a_refused_automatic_install_is_not_tried_again_until_something_relevant_changes(env, monkeypatch):
    """REVIEW-2630 L7: a stored newer package whose automatic install is refused is remembered per (version, sha256, reason) with
    what the decision depended on (Arx, Home Assistant and bridge versions, the installed WisKey, the lab mark); the following
    scheduled checks do not verify the zip again and write no further denied row until one of those changes, the feed's settings
    change, or a new package comes. The administrator's click always tries."""
    _installed_by_hand(env)  # 2.0.0; Home Assistant not known yet
    set_cfg(env, auto_install=True)
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1", ha_min="2027.1.0"))])
    assert run(env, "schedule")["code"] == "downloaded"  # stored; its install waits for the version (M3)
    P.pin_ha_version(monkeypatch, HA_NOW)  # HA sync connected: 2026.12.0 is older than 2.0.1 needs
    assert wf.tick(env["db"], env["settings"])["code"] == "downloaded"
    rows = audit_rows(env, "wiskey.feed.auto_installed")
    assert [(r["decision"], r["reason"], r["details"]["codes"]) for r in rows] == [("denied", "package_refused", ["ha_too_old"])]
    memo = wf.read_state(env["settings"])["auto_refused"]
    assert (memo["version"], memo["code"], memo["context"]["ha"]) == ("2.0.1", "package_refused", HA_NOW)
    checks = _spy_checks(monkeypatch)
    for _ in range(3):
        assert run(env, "schedule")["code"] == "downloaded"
    assert checks == [] and len(audit_rows(env, "wiskey.feed.auto_installed")) == 1, "no re-verification, no new denied row"
    # a setting of the source changed: one more try (refused again, remembered again)
    set_cfg(env, interval_h=6)
    assert run(env, "schedule")["code"] == "downloaded" and len(checks) == 1
    assert run(env, "schedule")["code"] == "downloaded" and len(checks) == 1
    # another bridge (an Arx update): one more try
    monkeypatch.setattr(wp, "_bridge_version", lambda: "9.9.9")
    assert run(env, "schedule")["code"] == "downloaded" and len(checks) == 2
    assert run(env, "schedule")["code"] == "downloaded" and len(checks) == 2
    assert [r["decision"] for r in audit_rows(env, "wiskey.feed.auto_installed")] == ["denied"] * 3
    # the administrator's click is never held back by the memory
    assert run(env, install=True)["code"] == "install_refused" and len(checks) == 3
    # Home Assistant was upgraded: installed, and the memory is gone
    P.pin_ha_version(monkeypatch, "2027.1.2")
    assert run(env, "schedule")["code"] == "installed" and wp.read_installed_version(env["target"]) == "2.0.1"
    assert "auto_refused" not in wf.read_state(env["settings"])
    assert [r["decision"] for r in audit_rows(env, "wiskey.feed.auto_installed")] == ["denied"] * 3 + ["allowed"]


def test_l7_a_new_package_is_tried_even_while_an_older_refusal_is_remembered(env, monkeypatch):
    _installed_by_hand(env)
    set_cfg(env, auto_install=True)
    feed = env["feed"]
    refused = offer(feed, pkg(env, "2.0.1", ha_min="2027.1.0"))
    feed.publish("stable", [refused])
    run(env, "schedule")
    P.pin_ha_version(monkeypatch, HA_NOW)
    wf.tick(env["db"], env["settings"])
    assert wf.read_state(env["settings"])["auto_refused"]["version"] == "2.0.1"
    feed.publish("stable", [refused, offer(feed, pkg(env, "2.0.2"))], sequence=2)
    assert run(env, "schedule")["code"] == "installed" and wp.read_installed_version(env["target"]) == "2.0.2"


def test_l7_a_transient_failure_of_an_automatic_install_is_not_remembered(env, monkeypatch):
    """A disk or busy failure is not a verdict on the package: the next scheduled check tries again."""
    P.pin_ha_version(monkeypatch, HA_NOW)
    _installed_by_hand(env)
    set_cfg(env, auto_install=True)
    monkeypatch.setattr(wp, "EXTRACT_HOOK", lambda i, rel: (_ for _ in ()).throw(OSError("disk full (synthetic)")))
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    assert run(env, "schedule")["code"] == "downloaded"
    assert run(env, "schedule")["code"] == "downloaded"
    assert [r["reason"] for r in audit_rows(env, "wiskey.feed.auto_installed")] == ["extract_failed", "extract_failed"]
    assert "auto_refused" not in wf.read_state(env["settings"])
    monkeypatch.setattr(wp, "EXTRACT_HOOK", None)
    assert run(env, "schedule")["code"] == "installed"


# ================================================================ settings, secrets, the scheduler

def test_settings_are_validated_and_the_license_is_sealed_and_write_only(env):
    for changes, code in (({"url": "http://feed.example.test"}, "feed_url_invalid"), ({"url": "https://u:p@feed.example.test"}, "feed_url_invalid"),
                          ({"url": "https://feed.example.test/?q=1"}, "feed_url_invalid"), ({"license": "short"}, "license_invalid_format"),
                          ({"license": "has space in it"}, "license_invalid_format"), ({"interval_h": 169}, "interval_invalid"),
                          ({"interval_h": -1}, "interval_invalid"), ({"channel": "beta"}, "channel_invalid")):
        with pytest.raises(wf.FeedError) as exc:
            set_cfg(env, **changes)
        assert exc.value.code == code, changes
    with env["db"].connection(mode="read") as conn:
        blob = conn.execute("SELECT value FROM settings WHERE key = ?", (wf.LICENSE_KEY,)).fetchone()[0]
    assert blob.startswith("v1:") and LICENSE not in blob
    v = wf.view(env["db"], env["settings"])
    assert v["license_set"] is True and v["license_last4"] == LICENSE[-4:] and LICENSE not in json.dumps(v)
    assert v["interval_h"] == 12 and v["auto_download"] is True and v["auto_install"] is False and v["channel"] == "stable"
    assert set_cfg(env, interval_h=0, license=LICENSE + "2") == [
        {"key": wf.LICENSE_KEY, "before": "set", "after": "set"}, {"key": wf.INTERVAL_KEY, "before": 12, "after": 0}]


def test_every_outcome_code_has_a_hebrew_and_an_english_text_and_the_source_codes_are_closed():
    he = (P.REPO / "frontend" / "src" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    en = (P.REPO / "frontend" / "src" / "i18n" / "lang" / "en" / "i18n" / "wiskey-package.ts").read_text(encoding="utf-8")
    def has(text: str, key: str) -> bool:
        return f"  {key}: '" in text or f'  {key}: "' in text

    for code in wf.ERROR_CODES:
        assert has(he, f"fe_{code}") and has(en, f"fe_{code}"), code
    for code in wf.OK_CODES:
        assert has(he, f"fd_{code}") and has(en, f"fd_{code}"), code
    src = Path(wf.__file__).read_text(encoding="utf-8")
    raised = set(re.findall(r'_(?:Fail|Transient)\("([a-z_]+)"', src)) | {"not_configured", "license_unreadable", "not_offered"}
    assert raised - {"not_found"} <= set(wf.ERROR_CODES), raised - set(wf.ERROR_CODES)


def test_the_settings_are_kept_by_the_settings_backup():
    for k in wf.SETTING_KEYS:
        assert any(k.startswith(p) for p in backup_svc.SETTINGS_KEEP_PREFIXES), k


def test_the_scheduler_runs_a_check_only_when_one_is_due(env, monkeypatch):
    feed = env["feed"]
    feed.publish("stable", [])
    now = datetime.now(timezone.utc)
    monkeypatch.setattr(wf, "CLOCK", lambda: now)
    assert wf.tick(env["db"], env["settings"])["code"] == "up_to_date", "the first check is due at once"
    assert wf.tick(env["db"], env["settings"]) is None
    now += timedelta(hours=11, minutes=59)
    assert wf.tick(env["db"], env["settings"]) is None
    now += timedelta(minutes=2)
    assert wf.tick(env["db"], env["settings"])["code"] == "up_to_date"
    set_cfg(env, interval_h=0)
    now += timedelta(days=30)
    assert wf.tick(env["db"], env["settings"]) is None and wf.view(env["db"], env["settings"])["next_check_at"] is None


def test_no_secret_in_logs_state_audit_or_answers(env, caplog):
    caplog.set_level(logging.DEBUG)
    feed = env["feed"]
    feed.publish("stable", [offer(feed, pkg(env, "2.0.1"))])
    run(env)
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(401, text=f"bad {LICENSE}")
    run(env)
    feed.offline = True
    run(env)
    texts = [caplog.text, wf._state_path(env["settings"]).read_text(encoding="utf-8"), json.dumps(audit_rows(env, "")),
             json.dumps(wf.view(env["db"], env["settings"])), env["client"].get(API).text]
    for t in texts:
        assert LICENSE not in t and LICENSE[:-4] not in t
    assert "X-Signature" not in caplog.text


# ================================================================ the API

def test_api_settings_check_download_and_audit(env):
    c, feed = env["client"], env["feed"]
    r = c.get(API)
    assert r.status_code == 200, r.text
    assert r.json()["license_set"] is True and r.json()["state"] == "never" and r.json()["url"] == FEED
    r = c.put(API, json={"license": "bad license with spaces " + LICENSE})
    assert r.status_code == 422 and r.json()["code"] == "license_invalid_format" and LICENSE not in r.text
    r = c.put(API, json={"auto_download": False, "interval_h": 24, "license": LICENSE[::-1]})
    assert r.status_code == 200 and r.json()["auto_download"] is False and r.json()["license_last4"] == LICENSE[::-1][-4:], r.text
    assert LICENSE[::-1] not in r.text
    r = c.put(API, json={"channel": "lab"})
    assert r.status_code == 409 and r.json()["code"] == "channel_needs_lab_site"
    r = c.put(API, json={"nope": 1})
    assert r.status_code == 422, "the body is strict"
    p = pkg(env, "2.0.1")
    feed.publish("stable", [offer(feed, p)])
    r = c.post(API + "/check")
    assert r.status_code == 200 and r.json()["last_code"] == "available" and r.json()["entries"][0]["status"] == "available", r.text
    r = c.post(API + "/download", json={"version": "2.0.1"})
    assert r.status_code == 200 and r.json()["last_code"] == "downloaded" and r.json()["entries"][0]["status"] == "downloaded", r.text
    assert c.get("/api/v1/wiskey/package").json()["packages"][0]["source"] == "feed"
    changed = [x for x in audit_rows(env, "settings.changed") if x["details"].get("key", "").startswith(wf.PREFIX) or x["reason"]]
    assert [(x["decision"], x["details"].get("key"), x["reason"]) for x in changed] == [
        ("denied", None, "license_invalid_format"),
        ("allowed", wf.LICENSE_KEY, None), ("allowed", wf.INTERVAL_KEY, None), ("allowed", wf.AUTO_DOWNLOAD_KEY, None),
        ("denied", None, "channel_needs_lab_site"),
    ]
    assert LICENSE[::-1] not in json.dumps(changed) and LICENSE not in json.dumps(changed)
    assert [(x["action"], x["decision"]) for x in audit_rows(env)] == [
        ("wiskey.feed.checked", "allowed"), ("wiskey.feed.checked", "allowed"), ("wiskey.feed.downloaded", "allowed")]


def test_api_check_while_a_run_is_going_is_refused(env):
    assert wf._run_lock.acquire(blocking=False)
    try:
        r = env["client"].post(API + "/check")
        assert r.status_code == 409 and r.json()["code"] == "feed_busy"
        assert env["client"].get(API).json()["state"] == "running"
    finally:
        wf._run_lock.release()
    assert audit_rows(env)[-1]["reason"] == "feed_busy"


def test_api_refuses_a_non_system_admin(env, settings):
    c = env["client"]
    bind(c, settings, "otto", "site_admin", "installation", "*")
    for method, path, kw in (("get", API, {}), ("put", API, {"json": {"interval_h": 1}}), ("post", API + "/check", {}),
                             ("post", API + "/download", {"json": {"version": "2.0.1"}})):
        r = getattr(c, method)(path, headers=as_user("otto"), **kw)
        assert r.status_code == 403, (path, r.text)
    assert env["feed"].requests == [] and wf.view(env["db"], settings)["interval_h"] == 12


# ================================================================ review fixes (Fable 09.12)

NEW_ORIGIN = "https://other-feed.example.test/x"


def test_a_new_origin_clears_the_license_and_the_audit_names_both_hosts(env):
    """Finding 3: changing the address to another origin must not carry the stored license to it."""
    feed = env["feed"]
    feed.publish("stable", [])
    rows = set_cfg(env, url=NEW_ORIGIN)
    url_row = next(r for r in rows if r["key"] == wf.URL_KEY)
    assert url_row["before_host"] == "feed.example.test" and url_row["after_host"] == "other-feed.example.test"
    assert "/x" not in json.dumps(url_row) and "/wiskey" not in json.dumps(url_row), "host names only: no path, no query"
    assert {"key": wf.LICENSE_KEY, "before": "set", "after": "unset", "reason": "origin_changed"} in rows
    v = wf.view(env["db"], env["settings"])
    assert v["license_set"] is False and v["license_last4"] is None
    run(env)
    assert all("authorization" not in r.headers for r in feed.requests), "no license to the new origin"
    assert not any(LICENSE in str(dict(r.headers)) for r in feed.requests)


def test_a_new_origin_with_a_new_license_in_the_same_request_keeps_the_new_one(env):
    feed = env["feed"]
    feed.publish("stable", [])
    new_lic = "second-license-0123456789"
    rows = set_cfg(env, url=NEW_ORIGIN, license=new_lic)
    assert {"key": wf.LICENSE_KEY, "before": "set", "after": "set"} in rows
    run(env)
    assert [r.headers["authorization"] for r in feed.requests] == [f"Bearer {new_lic}"]
    assert feed.requests[0].url.host == "other-feed.example.test"


def test_a_path_change_on_the_same_origin_keeps_the_license(env):
    feed = env["feed"]
    feed.publish("stable", [])
    rows = set_cfg(env, url="https://feed.example.test/other-path")
    assert [r["key"] for r in rows] == [wf.URL_KEY]
    run(env)
    assert feed.requests[0].headers["authorization"] == f"Bearer {LICENSE}"


def test_api_audit_of_an_address_change_names_both_hosts(env):
    r = env["client"].put(API, json={"url": NEW_ORIGIN})
    assert r.status_code == 200 and r.json()["license_set"] is False, r.text
    rows = [x for x in audit_rows(env, "settings.changed") if x["details"].get("key", "").startswith(wf.PREFIX)]
    by_key = {x["details"]["key"]: x["details"] for x in rows}
    assert by_key[wf.URL_KEY]["before_host"] == "feed.example.test" and by_key[wf.URL_KEY]["after_host"] == "other-feed.example.test"
    assert by_key[wf.LICENSE_KEY]["after"] == "unset" and by_key[wf.LICENSE_KEY]["reason"] == "origin_changed"


def test_an_unexpected_error_records_feed_bad_answer_and_waits_for_the_interval(env, monkeypatch):
    """Finding 8: a body that cannot be decoded (not a TransportError) must leave a state, an audit row and the interval."""
    feed = env["feed"]
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(
        200, content=b"this is not gzip", headers={"content-encoding": "gzip"})
    now = datetime.now(timezone.utc)
    monkeypatch.setattr(wf, "CLOCK", lambda: now)
    outs = [wf.tick(env["db"], env["settings"]) for _ in range(3)]
    assert outs[0] == {"code": "feed_bad_answer", "http_status": None, "version": None} and outs[1:] == [None, None]
    assert len(feed.requests) == 1, "one request: the next check waits for the interval"
    v = wf.view(env["db"], env["settings"])
    assert v["state"] == "error" and v["last_error"]["code"] == "feed_bad_answer"
    assert v["next_check_at"] == wf._iso(now + timedelta(hours=12))
    rows = audit_rows(env)
    assert [(r["action"], r["decision"], r["reason"]) for r in rows] == [("wiskey.feed.checked", "denied", "feed_bad_answer")]


def test_the_state_file_keeps_no_package_address(env):
    """Finding 11: a package address (it may carry a pre-signed query) is never written to feed.json."""
    feed = env["feed"]
    p = pkg(env, "2.0.1")
    feed.publish("stable", [offer(feed, p, url=f"{OTHER}/bucket/{p.name}?X-Signature=abc")])
    assert run(env, trigger="schedule")["code"] == "downloaded"
    text = wf._state_path(env["settings"]).read_text(encoding="utf-8")
    assert "X-Signature" not in text and OTHER not in text and p.name not in text
    assert all("url" not in e for e in json.loads(text)["index"]["packages"])
    assert [e["version"] for e in wf.view(env["db"], env["settings"])["entries"]] == ["2.0.1"], "the view still lists the entries"


def test_a_new_origin_resets_the_replay_floor_and_the_old_sources_offer(env):
    """Finding 12: the sequence floor, the index and the refused list of the old source do not hold the new one."""
    feed = env["feed"]
    bad = offer(feed, pkg(env, "2.0.1"), sha256="f" * 64)
    feed.publish("stable", [bad], sequence=50)
    assert run(env)["code"] == "hash_mismatch"
    st = wf.read_state(env["settings"])
    assert st["sequence"] == {"stable": 50} and st["rejected"] and st["index"]
    set_cfg(env, url=NEW_ORIGIN, license=LICENSE)
    st = wf.read_state(env["settings"])
    assert not st.get("sequence") and not st.get("index") and not st.get("rejected")
    assert wf.view(env["db"], env["settings"])["entries"] == [] and wf.view(env["db"], env["settings"])["index"] is None
    feed.publish("stable", [], sequence=3)
    assert run(env)["code"] == "up_to_date", "the new source's sequence 3 is not a replay"


def test_the_index_read_has_an_overall_deadline(env, monkeypatch):
    """Finding 13a: a source that trickles the index is cut at a deadline, as a download is."""
    feed = env["feed"]
    feed.publish("stable", [])
    monkeypatch.setattr(wf, "INDEX_DEADLINE_S", -1.0)  # the deadline has passed at the first chunk
    out = run(env, trigger="schedule")
    assert out["code"] == "feed_unavailable"
    assert len(feed.requests) == wf.ATTEMPTS and feed.sleeps == [2.0, 8.0]


def test_a_size_mismatch_is_not_remembered_but_a_hash_mismatch_is(env):
    """Finding 13b: a download cut early by a proxy must not block that version for good."""
    feed = env["feed"]
    p = pkg(env, "2.0.3")
    entry = offer(feed, p)
    entry["size"] += 10  # the source sends fewer bytes than signed (a cut download)
    feed.publish("stable", [entry])
    assert run(env, trigger="schedule")["code"] == "size_mismatch"
    assert wf.read_state(env["settings"])["rejected"] == {}
    assert wf.view(env["db"], env["settings"])["entries"][0]["status"] == "available"
    n = len(feed.requests_to(p.name))
    assert run(env, trigger="schedule")["code"] == "size_mismatch"
    assert len(feed.requests_to(p.name)) == n + 1, "the schedule tries the download again"
    entry2 = offer(feed, p, sha256="e" * 64)
    feed.publish("stable", [entry2], sequence=2)
    assert run(env, trigger="schedule")["code"] == "hash_mismatch"
    assert set(wf.read_state(env["settings"])["rejected"]) == {"e" * 64}


@pytest.mark.parametrize("lic,last4", [("abcd1234", None), ("abcdefgh1234567", None), ("abcdefgh12345678", "5678")])
def test_the_last_four_are_shown_only_for_a_license_of_16_or_more(env, lic, last4):
    """Finding 13c: the last 4 of an 8-character license would be half of it."""
    set_cfg(env, license=lic)
    v = wf.view(env["db"], env["settings"])
    assert v["license_set"] is True and v["license_last4"] == last4
