"""Android app download offer on the Arx sign-in page: validation, the public route's exposure, audit."""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from smplwise.services import app_download

from test_remote_access import arx  # noqa: F401 - the remote-channel fixture

SHA = "ab" * 32

# ANDROID-DEFAULT-URL-2610: with no administrator address and no bundled APK the built-in default (GitHub release asset) is offered
DEFAULT_OFFER = {"android": {
    "url": "https://github.com/jonioliel/smplwise-bms/releases/download/android-2.1.2/SmplWiseArx-2.1.2.apk",
    "version": "2.1.2", "sha256": "36f551b8221c22d9772e36b8533d2430514856203f0291388c71a1993d12534b", "size": 1997218, "builtin": True,
}}


def _patch(admin, body):
    return admin.patch("/api/v1/settings", json=body)


@pytest.mark.parametrize("url", [
    "https://downloads.example.com/arx.apk",
    "https://example.com:8443/a/b.apk?x=1",
])
def test_valid_https_urls(url):
    assert app_download.valid_url(url) == url


@pytest.mark.parametrize("url", [
    "", "http://example.com/a.apk", "javascript:alert(1)", "ftp://example.com/a.apk", "//example.com/a.apk", "https://",
    "https://user:pw@example.com/a.apk", "https://exa mple.com/a.apk", "https://example.com/a.apk\nSet-Cookie: x",
    "https://example.com:99999/a.apk", "https:\\example.com\a.apk", "https://example.com/" + "a" * 2000, None, 5,
])
def test_invalid_urls(url):
    assert app_download.valid_url(url) is None


def test_builtin_default_when_nothing_is_configured(arx):  # noqa: F811
    """ANDROID-DEFAULT-URL-2610: no setting, no bundled file -> the built-in GitHub release asset, with version, size, hash."""
    assert arx.app.state.settings.downloads_dir is None
    r = arx.client.get("/arx/api/v1/auth/app-download")
    assert r.status_code == 200 and r.json() == DEFAULT_OFFER
    assert r.headers["cache-control"] == "no-store"
    assert TestClient(arx.app).get("/api/v1/auth/app-download").status_code == 404  # not on the local channel


def test_settings_validated_and_public_route_returns_only_url_version_hash(arx):  # noqa: F811
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    s = admin.get("/api/v1/settings").json()["settings"]
    assert s["app.android_url"] == "" and s["app.android_version"] == "" and s["app.android_sha256"] == ""
    for bad in ({"app.android_url": "http://example.com/a.apk"}, {"app.android_url": "https://u:p@example.com/a.apk"},
                {"app.android_url": "javascript:alert(1)"}, {"app.android_version": "1.0 <b>"}, {"app.android_sha256": "xyz"},
                {"app.android_sha256": "ab" * 31}):
        assert _patch(admin, bad).status_code == 422, bad
    assert arx.client.get("/arx/api/v1/auth/app-download").json() == DEFAULT_OFFER  # nothing stored by the refused calls
    ok = _patch(admin, {"app.android_url": " https://downloads.example.com/arx.apk ", "app.android_version": "3.0.1", "app.android_sha256": SHA.upper()})
    assert ok.status_code == 200
    pub = arx.client.get("/arx/api/v1/auth/app-download")
    assert pub.status_code == 200
    assert pub.json() == {"android": {"url": "https://downloads.example.com/arx.apk", "version": "3.0.1", "sha256": SHA}}
    assert json.loads(arx.audit("settings.update")[-1]["details_json"])["app.android_url"] == "https://downloads.example.com/arx.apk"
    # clearing the address returns to the built-in default (ANDROID-DEFAULT-URL-2610; it switched the offer off before)
    assert _patch(admin, {"app.android_url": ""}).status_code == 200
    assert arx.client.get("/arx/api/v1/auth/app-download").json() == DEFAULT_OFFER


def test_only_system_configure_may_set_it(arx):  # noqa: F811
    arx.bind("dev-dana", "viewer")
    r = TestClient(arx.app).patch("/api/v1/settings", json={"app.android_url": "https://example.com/a.apk"}, headers={"X-SW-Dev-User": "dana"})
    assert r.status_code == 403
    assert arx.client.get("/arx/api/v1/auth/app-download").json() == DEFAULT_OFFER


def test_a_setting_overrides_the_builtin_default(arx):  # noqa: F811
    """ANDROID-DEFAULT-URL-2610: an administrator's address wins over the built-in default; only what was saved is offered
    (no size, no builtin flag), and no field of the default leaks into it."""
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    assert _offer(arx) == DEFAULT_OFFER
    assert _patch(admin, {"app.android_url": "https://downloads.example.com/arx-3.apk", "app.android_version": "3.0.0"}).status_code == 200
    assert _offer(arx) == {"android": {"url": "https://downloads.example.com/arx-3.apk", "version": "3.0.0", "sha256": ""}}
    # a version or hash alone (no address) does not replace the default
    assert _patch(admin, {"app.android_url": "", "app.android_sha256": SHA}).status_code == 200
    assert _offer(arx) == DEFAULT_OFFER


def test_the_same_version_saved_by_an_administrator_wins(arx):  # noqa: F811
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    assert _patch(admin, {"app.android_url": "https://mirror.example.com/arx.apk", "app.android_version": "2.1.2"}).status_code == 200
    assert _offer(arx)["android"]["url"] == "https://mirror.example.com/arx.apk"
    s = admin.get("/api/v1/settings").json()["android_download"]
    assert s == {"source": "setting", "offered_version": "2.1.2", "saved_version": "2.1.2", "superseded": False}


@pytest.mark.parametrize("version", ["2.0.2", "2.1.0", "2.1.1", "", "beta"])
def test_an_older_or_unlabelled_saved_address_loses_to_the_default(arx, version):  # noqa: F811
    """Review M2 (lead decision): a site that saved the 2.0.x address (old signing key) must not silently keep offering it."""
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    r = _patch(admin, {"app.android_url": "https://old.example.com/arx-2.0.2.apk", "app.android_version": version})
    assert r.status_code == 200
    assert r.json()["android_download"] == {"source": "builtin", "offered_version": "2.1.2", "saved_version": version, "superseded": True}
    assert _offer(arx) == DEFAULT_OFFER
    assert admin.get("/api/v1/settings").json()["android_download"]["superseded"] is True


def test_settings_answer_reports_the_default_to_editors_only(arx):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    s = TestClient(arx.app).get("/api/v1/settings").json()
    assert s["android_download"] == {"source": "builtin", "offered_version": "2.1.2", "saved_version": "", "superseded": False}
    arx.bind("dev-dana", "viewer")
    v = TestClient(arx.app).get("/api/v1/settings", headers={"X-SW-Dev-User": "dana"}).json()
    assert v["can_edit"] is False and "android_download" not in v


@pytest.mark.parametrize(("raw", "key"), [
    ("2.1.1", (2, 1, 1)), ("2.10.0", (2, 10, 0)), ("9.9", (9, 9, 0)), (" 2.1.1-rc1 ", (2, 1, 1)), ("", None), ("beta", None), (None, None), ("2", None),
])
def test_version_key(raw, key):
    assert app_download.version_key(raw) == key


def test_builtin_default_constants_are_one_valid_https_offer():
    d = app_download.BUILTIN_DEFAULT
    assert app_download.valid_url(d.url) == d.url and d.url.startswith("https://github.com/")
    assert {"android": app_download.builtin_offer()} == DEFAULT_OFFER


def test_invalid_builtin_constants_offer_nothing(monkeypatch):
    for bad in ({"url": "http://github.com/a.apk"}, {"version": "<b>"}, {"sha256": "nothex"}, {"size": 0}):
        monkeypatch.setattr(app_download, "BUILTIN_DEFAULT", dataclasses.replace(app_download.BUILTIN_DEFAULT, **bad))
        assert app_download.builtin_offer() is None, bad


def test_the_server_never_fetches_an_external_address():
    """The browser follows the link; the service has no outbound client at all (no SSRF surface)."""
    import inspect

    src = inspect.getsource(app_download)
    for client in ("httpx", "requests", "aiohttp", "urlopen", "urllib.request", "socket", "http.client"):
        assert client not in src, client


def test_a_corrupt_stored_row_falls_back_to_the_default(arx):  # noqa: F811
    from smplwise.db import set_setting

    with arx.app.state.db.connection(mode="write", label="test") as conn:
        set_setting(conn, "app.android_url", "http://insecure.example.com/a.apk")
        set_setting(conn, "app.android_sha256", "nothex")
    assert arx.client.get("/arx/api/v1/auth/app-download").json() == DEFAULT_OFFER


# ---- the APK bundled in the image (owner decision 2026-10-06) -------------------------------------------------------

import dataclasses
import hashlib
from pathlib import Path

APK_BYTES = b"PK\x03\x04" + bytes(range(256)) * 40
APK_SHA = hashlib.sha256(APK_BYTES).hexdigest()
GOOD_META = {"version": "1.4.2", "applicationId": "com.smplwise.arx.app"}


def _bundle(tmp_path, meta=GOOD_META, data=APK_BYTES):
    d = tmp_path / "downloads"
    d.mkdir(exist_ok=True)
    (d / "SmplWiseArx.apk").write_bytes(data)
    if meta is not None:
        (d / "SmplWiseArx.apk.json").write_text(meta if isinstance(meta, str) else json.dumps(meta), encoding="utf-8")
    app_download.reset_cache_for_tests()
    return d


@pytest.fixture()
def bundled(arx, tmp_path):  # noqa: F811
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=_bundle(tmp_path))
    return arx


def _offer(arx):
    return arx.client.get("/arx/api/v1/auth/app-download").json()


def test_absent_file_offers_the_default_and_the_route_is_404(arx, tmp_path):  # noqa: F811
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=tmp_path / "nope")
    assert _offer(arx) == DEFAULT_OFFER
    assert arx.client.get("/arx/api/v1/auth/app-download/file").status_code == 404
    assert arx.client.get("/arx/api/v1/auth/app-download/file").status_code == 404


def test_bundled_offer_carries_computed_hash_size_version(bundled):
    a = _offer(bundled)["android"]
    assert a == {"url": "api/v1/auth/app-download/file", "version": "1.4.2", "sha256": APK_SHA, "size": len(APK_BYTES), "bundled": True}


def test_a_bundled_file_overrides_the_builtin_default(arx, tmp_path):  # noqa: F811
    """ANDROID-DEFAULT-URL-2610: precedence setting > bundled file > built-in default; removing the file returns to the default."""
    assert _offer(arx) == DEFAULT_OFFER
    d = _bundle(tmp_path)
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=d)
    a = _offer(arx)["android"]
    assert a["bundled"] is True and a["url"] == app_download.BUNDLED_URL and a["version"] == "1.4.2" and "builtin" not in a
    (d / "SmplWiseArx.apk").unlink()
    app_download.reset_cache_for_tests()
    assert _offer(arx) == DEFAULT_OFFER


STAGED = Path(__file__).resolve().parents[2] / "downloads"  # smplwise_vms/downloads (scripts/stage_apk.py; gitignored)


@pytest.mark.skipif(not (STAGED / "SmplWiseArx.apk.json").is_file(), reason="no release APK staged (scripts/stage_apk.py)")
def test_staged_release_apk_is_offered_with_its_sidecar_version(arx):  # noqa: F811
    """ANDROID-STAGE-2610: when a release APK is staged in the build context, the public offer reports exactly the sidecar's
    version and the file's real hash and size, and the file route serves it. Runs only where an APK was staged (never in CI)."""
    meta = json.loads((STAGED / "SmplWiseArx.apk.json").read_text(encoding="utf-8"))
    data = (STAGED / "SmplWiseArx.apk").read_bytes()
    app_download.reset_cache_for_tests()
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=STAGED)
    a = _offer(arx)["android"]
    assert a == {"url": "api/v1/auth/app-download/file", "version": meta["version"], "sha256": hashlib.sha256(data).hexdigest(),
                 "size": len(data), "bundled": True}
    assert meta["sha256"] == a["sha256"]
    h = arx.client.head("/arx/api/v1/auth/app-download/file")
    assert h.status_code == 200 and h.headers["content-length"] == str(len(data))
    assert h.headers["content-disposition"] == f'attachment; filename="SmplWiseArx-{meta["version"]}.apk"'


def test_download_headers_body_and_etag(bundled):
    r = bundled.client.get("/arx/api/v1/auth/app-download/file")
    assert r.status_code == 200 and r.content == APK_BYTES
    assert r.headers["content-type"] == "application/vnd.android.package-archive"
    assert r.headers["content-disposition"] == 'attachment; filename="SmplWiseArx-1.4.2.apk"'
    assert r.headers["etag"] == f'"{APK_SHA}"' and r.headers["x-content-type-options"] == "nosniff"
    assert bundled.client.get("/arx/api/v1/auth/app-download/file", headers={"If-None-Match": f'"{APK_SHA}"'}).status_code == 304
    h = bundled.client.head("/arx/api/v1/auth/app-download/file")
    assert h.status_code == 200 and h.content == b"" and h.headers["content-length"] == str(len(APK_BYTES))
    rng = bundled.client.get("/arx/api/v1/auth/app-download/file", headers={"Range": "bytes=0-9"})
    assert rng.status_code == 206 and rng.content == APK_BYTES[:10]


def test_file_route_has_unique_openapi_operation_ids(bundled):
    """Regression: the GET+HEAD api_route registered one operationId twice (FastAPI 'Duplicate Operation ID' warning)."""
    import warnings
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        bundled.app.openapi()
    assert [str(w.message) for w in caught if "Duplicate Operation ID" in str(w.message)] == []


def test_local_channel_has_no_file_route(bundled):
    assert TestClient(bundled.app).get("/api/v1/auth/app-download/file").status_code == 404


@pytest.mark.parametrize("path", [
    "/arx/api/v1/auth/app-download/file/../../me", "/arx/api/v1/auth/app-download/file/%2e%2e/%2e%2e/etc/passwd",
    "/arx/api/v1/auth/app-download/SmplWiseArx.apk", "/arx/api/v1/auth/app-download/..%2f..%2fdata", "/arx/api/v1/auth/app-download/file/x",
])
def test_no_traversal_or_alternate_names(bundled, path):
    r = bundled.client.get(path)
    assert r.status_code in (404, 405) and r.content != APK_BYTES


@pytest.mark.parametrize("meta", [
    None, "not json", "[]", {"version": "1.0"}, {"applicationId": "com.smplwise.arx.app"},
    {"version": "1.0", "applicationId": "com.evil.app"}, {"version": "<b>1</b>", "applicationId": "com.smplwise.arx.app"},
    {"version": "1.0", "applicationId": "com.smplwise.arx.app", "sha256": "00" * 32},
])
def test_invalid_sidecar_offers_the_default(arx, tmp_path, meta):  # noqa: F811
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=_bundle(tmp_path, meta))
    assert _offer(arx) == DEFAULT_OFFER
    assert arx.client.get("/arx/api/v1/auth/app-download/file").status_code == 404


def test_sidecar_hash_matching_the_file_is_accepted(arx, tmp_path):  # noqa: F811
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=_bundle(tmp_path, {**GOOD_META, "sha256": APK_SHA.upper()}))
    assert _offer(arx)["android"]["sha256"] == APK_SHA


def test_oversized_or_empty_file_is_refused(arx, tmp_path, monkeypatch):  # noqa: F811
    monkeypatch.setattr(app_download, "MAX_APK_BYTES", 100)
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=_bundle(tmp_path))
    assert _offer(arx) == DEFAULT_OFFER
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=_bundle(tmp_path, data=b""))
    assert _offer(arx) == DEFAULT_OFFER


def test_replaced_file_is_rehashed(bundled, tmp_path):
    assert _offer(bundled)["android"]["sha256"] == APK_SHA
    new = APK_BYTES + b"x"
    (tmp_path / "downloads" / "SmplWiseArx.apk").write_bytes(new)
    assert _offer(bundled)["android"]["sha256"] == hashlib.sha256(new).hexdigest()


def test_symlinked_apk_is_refused_and_the_default_offered(arx, tmp_path):  # noqa: F811
    d = _bundle(tmp_path)
    real = tmp_path / "real.apk"
    real.write_bytes(APK_BYTES)
    (d / "SmplWiseArx.apk").unlink()
    try:
        (d / "SmplWiseArx.apk").symlink_to(real)
    except (OSError, NotImplementedError):
        pytest.skip("symlinks not permitted on this host")
    arx.app.state.settings = dataclasses.replace(arx.app.state.settings, downloads_dir=d)
    app_download.reset_cache_for_tests()
    assert _offer(arx) == DEFAULT_OFFER


def test_admin_url_overrides_the_bundled_file(bundled):
    admin = TestClient(bundled.app)
    bundled.bind("dev-joni", "system_admin")
    assert _patch(admin, {"app.android_url": "https://downloads.example.com/arx.apk", "app.android_version": "9.9"}).status_code == 200
    a = _offer(bundled)["android"]
    assert a["url"] == "https://downloads.example.com/arx.apk" and "bundled" not in a
    # review M2: a saved address older than the bundled file loses to it
    assert _patch(admin, {"app.android_version": "1.0.0"}).status_code == 200
    assert _offer(bundled)["android"]["bundled"] is True
    assert admin.get("/api/v1/settings").json()["android_download"]["source"] == "bundled"
    assert _patch(admin, {"app.android_url": ""}).status_code == 200
    assert _offer(bundled)["android"]["bundled"] is True


# ---- ANDROID-OFFER-SWITCH-2610 (owner decision 2026-12-09): "Offer the app download on the sign-in page" -------------------------

OFF = {"android": None}


def test_offer_switch_defaults_on_and_offers_the_builtin_default(arx):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    admin = TestClient(arx.app)
    s = admin.get("/api/v1/settings").json()
    assert s["settings"]["app.android_offer"] == "true"
    assert app_download.DEFAULTS[app_download.KEY_OFFER] == "true"
    assert _offer(arx) == DEFAULT_OFFER
    # switched on explicitly: the same
    assert _patch(admin, {"app.android_offer": "true"}).status_code == 200
    assert _offer(arx) == DEFAULT_OFFER


def test_offer_switch_off_offers_nothing_instead_of_the_builtin_default(arx):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    admin = TestClient(arx.app)
    r = _patch(admin, {"app.android_offer": "false"})
    assert r.status_code == 200
    assert r.json()["settings"]["app.android_offer"] == "false"
    assert r.json()["android_download"] == {"source": "off", "offered_version": "", "saved_version": "", "superseded": False}
    pub = arx.client.get("/arx/api/v1/auth/app-download")
    assert pub.status_code == 200 and pub.json() == OFF and pub.headers["cache-control"] == "no-store"
    # back on: the default again
    assert _patch(admin, {"app.android_offer": "true"}).status_code == 200
    assert _offer(arx) == DEFAULT_OFFER


def test_offer_switch_off_hides_a_saved_address(arx):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    admin = TestClient(arx.app)
    assert _patch(admin, {"app.android_url": "https://downloads.example.com/arx-9.apk", "app.android_version": "9.0.0"}).status_code == 200
    assert _offer(arx)["android"]["url"] == "https://downloads.example.com/arx-9.apk"
    r = _patch(admin, {"app.android_offer": "false"})
    assert r.json()["android_download"] == {"source": "off", "offered_version": "", "saved_version": "9.0.0", "superseded": False}
    assert _offer(arx) == OFF
    # the saved address is kept, and offered again once the switch is back on
    assert admin.get("/api/v1/settings").json()["settings"]["app.android_url"] == "https://downloads.example.com/arx-9.apk"
    assert _patch(admin, {"app.android_offer": "true"}).status_code == 200
    assert _offer(arx)["android"]["url"] == "https://downloads.example.com/arx-9.apk"


def test_offer_switch_off_hides_the_bundled_file_and_closes_its_route(bundled):
    bundled.bind("dev-joni", "system_admin")
    admin = TestClient(bundled.app)
    assert _offer(bundled)["android"]["bundled"] is True
    assert bundled.client.get("/arx/api/v1/auth/app-download/file").status_code == 200
    assert _patch(admin, {"app.android_offer": "false"}).status_code == 200
    assert _offer(bundled) == OFF
    assert bundled.client.get("/arx/api/v1/auth/app-download/file").status_code == 404
    assert bundled.client.head("/arx/api/v1/auth/app-download/file").status_code == 404
    assert admin.get("/api/v1/settings").json()["android_download"]["source"] == "off"
    assert _patch(admin, {"app.android_offer": "true"}).status_code == 200
    assert _offer(bundled)["android"]["bundled"] is True
    assert bundled.client.get("/arx/api/v1/auth/app-download/file").status_code == 200


@pytest.mark.parametrize("bad", ["off", "no", "", "False", True, False, 0])
def test_offer_switch_value_is_validated(arx, bad):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    admin = TestClient(arx.app)
    assert _patch(admin, {"app.android_offer": bad}).status_code == 422, bad
    assert _offer(arx) == DEFAULT_OFFER


def test_offer_switch_normalize_refuses_anything_but_true_or_false():
    for good in ("true", "false"):
        changes = {app_download.KEY_OFFER: good}
        app_download.normalize(changes)
        assert changes == {app_download.KEY_OFFER: good}
    for bad in ("on", "", None, 1):
        with pytest.raises(app_download.ApiError) as exc:
            app_download.normalize({app_download.KEY_OFFER: bad})
        assert exc.value.status == 422


def test_offer_switch_only_system_configure_may_change_it(arx):  # noqa: F811
    arx.bind("dev-dana", "viewer")
    r = TestClient(arx.app).patch("/api/v1/settings", json={"app.android_offer": "false"}, headers={"X-SW-Dev-User": "dana"})
    assert r.status_code == 403
    assert _offer(arx) == DEFAULT_OFFER
    assert [json.loads(a["details_json"] or "{}").get("app.android_offer") for a in arx.audit("settings.update")] == []


def test_offer_switch_change_is_audited(arx):  # noqa: F811
    arx.bind("dev-joni", "system_admin")
    admin = TestClient(arx.app)
    assert _patch(admin, {"app.android_offer": "false"}).status_code == 200
    assert _patch(admin, {"app.android_offer": "true"}).status_code == 200
    rows = [a for a in arx.audit("settings.update") if "app.android_offer" in json.loads(a["details_json"] or "{}")]
    assert [json.loads(a["details_json"])["app.android_offer"] for a in rows] == ["false", "true"]
    assert all(a["decision"] == "allowed" and a["actor_user_id"] == "dev-joni" and a["resource_type"] == "installation" for a in rows)


def test_a_corrupt_offer_switch_row_reads_as_on(arx):  # noqa: F811
    arx.setting("app.android_offer", "garbage")
    assert _offer(arx) == DEFAULT_OFFER
    arx.setting("app.android_offer", "false")
    assert _offer(arx) == OFF


def test_file_route_is_rate_limited(bundled):
    codes = [bundled.client.head("/arx/api/v1/auth/app-download/file", headers={"CF-Connecting-IP": "198.51.100.9"}).status_code for _ in range(8)]
    assert codes[:6] == [200] * 6 and codes[6:] == [429, 429]
    assert bundled.client.head("/arx/api/v1/auth/app-download/file", headers={"CF-Connecting-IP": "198.51.100.10"}).status_code == 200
