"""TENANTS-LINK-2690: the app link of Tenant Relations - one link per building, sending it to one card or to many with a preview, the
release offer and the package file on the residents' gate (docs/changes/CR-TENANTS-2690.md 5.6, 8.1, 8.2, 10.3, 10.4, 13 "App link";
docs/security/TENANTS_RESIDENT_GATE.md section 9, T15, T16, T18).

No real package anywhere: `make_apk` builds a small zip with a compiled manifest and an APK signature block (scheme v2) carrying a
certificate made here, plus its sidecar - enough for every check of services/tenants/app_release.py. The WhatsApp side is
tests/tenants_wa_fake.py; every number, name and address is invented (050-000-0xxx, example.test)."""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import json
import os
import struct
import zipfile
from pathlib import Path
from typing import Any

import pytest
from tenants_gate_world import API, BASE, PHONE_A, PREFIX, build_gate, net, set_switch

RESIDENT_ID = "com.smplwise.resident"
PHONE_D = "050-000-0104"
PHONE_E = "050-000-0105"


# ================================================================ a package like the release build's (no real APK)

def _lp(b: bytes) -> bytes:
    return struct.pack("<I", len(b)) + b


def certificate(cn: str = "SmplWise Resident") -> bytes:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID

    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, cn), x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Android" if cn == "Android Debug" else "Example")])
    now = dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(7)
            .not_valid_before(now).not_valid_after(now + dt.timedelta(days=9000)).sign(key, hashes.SHA256()))
    return cert.public_bytes(serialization.Encoding.DER)


def _element(name: int, attrs: list[bytes]) -> bytes:
    no = 0xFFFFFFFF
    body = struct.pack("<II", 1, no) + struct.pack("<IIHHHHHH", no, name, 20, 20, len(attrs), 0, 0, 0) + b"".join(attrs)
    return struct.pack("<HHI", 0x0102, 16, 8 + len(body)) + body


ATTR_VERSION_CODE, ATTR_MIN_SDK = 0x0101021B, 0x0101020C  # android:versionCode, android:minSdkVersion (the platform's resource ids)


def manifest(package: str, version_code: int, min_sdk: int | None = 26, *, resource_map: bool = True, sdk_id: int = ATTR_MIN_SDK,
             uses_sdk: int = 1, extra_codes: tuple[int, ...] = ()) -> bytes:
    """A compiled AndroidManifest.xml (binary XML) with <manifest package=... android:versionCode=...> and, unless `min_sdk` is None,
    <uses-sdk android:minSdkVersion=...> (`uses_sdk` of them). As aapt2 builds it, the attribute names that carry a resource id come
    first in the string pool and the resource map gives their ids (`resource_map=False` leaves the map out; `sdk_id` is the id given
    to the attribute named minSdkVersion; `extra_codes`: more android:versionCode attributes on <manifest>, after the first)."""
    no = 0xFFFFFFFF
    strings = ["versionCode", "minSdkVersion", "manifest", "package", package, "uses-sdk"]
    data, offsets = b"", []
    for s in strings:
        offsets.append(len(data))
        data += struct.pack("<H", len(s)) + s.encode("utf-16-le") + b"\x00\x00"
    while len(data) % 4:
        data += b"\x00"
    hsize = 28
    start = hsize + 4 * len(strings)
    pool = struct.pack("<HHIIIIII", 0x0001, hsize, start + len(data), len(strings), 0, 0, start, 0) + struct.pack(f"<{len(strings)}I", *offsets) + data
    ids = struct.pack("<HHI", 0x0180, 8, 16) + struct.pack("<II", ATTR_VERSION_CODE, sdk_id) if resource_map else b""
    elems = _element(2, [struct.pack("<IIIHBBI", no, 3, 4, 8, 0, 0x03, 4)]
                     + [struct.pack("<IIIHBBI", no, 0, no, 8, 0, 0x10, code) for code in (version_code, *extra_codes)])
    if min_sdk is not None:
        for _ in range(uses_sdk):
            elems += _element(5, [struct.pack("<IIIHBBI", no, 1, no, 8, 0, 0x10, min_sdk)])
    return struct.pack("<HHI", 0x0003, 8, 8 + len(pool) + len(ids) + len(elems)) + pool + ids + elems


V2, V3, V31 = 0x7109871A, 0xF05368C0, 0x1B93AD61
ROTATION_ATTR = 0x3BA06F8C  # the v3 signer's proof-of-rotation attribute


def v2_signer(cert: bytes) -> bytes:
    signed_data = _lp(b"") + _lp(_lp(cert)) + _lp(b"")
    return _lp(signed_data) + _lp(b"") + _lp(b"public-key")


def v3_signer(cert: bytes, *, rotation: bool = False) -> bytes:
    attrs = _lp(struct.pack("<I", ROTATION_ATTR) + b"lineage") if rotation else b""
    signed_data = _lp(b"") + _lp(_lp(cert)) + struct.pack("<II", 24, 0x7FFFFFFF) + _lp(attrs)
    return _lp(signed_data) + struct.pack("<II", 24, 0x7FFFFFFF) + _lp(b"") + _lp(b"public-key")


def scheme(pid: int, *signers: bytes) -> tuple[int, bytes]:
    """One scheme block of the APK signing block: its id and its value (the length-prefixed sequence of signers)."""
    return pid, _lp(b"".join(_lp(s) for s in signers))


def make_apk(path: Path, *, package: str = RESIDENT_ID, version_code: int = 3, cert: bytes | None = None, signed: bool = True,
             min_sdk: int | None = 26, blocks: list[tuple[int, bytes]] | None = None, manifest_bytes: bytes | None = None) -> bytes:
    """Write the package; returns its signer certificate (DER) - b"" when unsigned. `blocks` replaces the default signing block (one v2
    signer with `cert`)."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
        z.writestr("AndroidManifest.xml", manifest_bytes or manifest(package, version_code, min_sdk))
        z.writestr("classes.dex", b"dex\n035\x00" + os.urandom(4096))
    raw = buf.getvalue()
    if not signed:
        path.write_bytes(raw)
        return b""
    cert = cert or TEST_CERT
    pairs = b""
    for pid, value in blocks or [scheme(V2, v2_signer(cert))]:
        pairs += struct.pack("<Q", 4 + len(value)) + struct.pack("<I", pid) + value
    size = len(pairs) + 8 + 16
    block = struct.pack("<Q", size) + pairs + struct.pack("<Q", size) + b"APK Sig Block 42"
    eocd = raw.rfind(b"PK\x05\x06")
    cd_size, cd_off = struct.unpack_from("<II", raw, eocd + 12)
    out = raw[:cd_off] + block + raw[cd_off:eocd] + raw[eocd:eocd + 16] + struct.pack("<I", cd_off + len(block)) + raw[eocd + 20:]
    path.write_bytes(out)
    return cert


def stage(folder: Path, *, cert: bytes | None = None, version_code: int = 3, version_name: str = "1.0.2", package: str = RESIDENT_ID,
          signed: bool = True, min_sdk: int | None = 26, blocks: list[tuple[int, bytes]] | None = None, manifest_bytes: bytes | None = None,
          **sidecar: Any) -> dict[str, Any]:
    """The package and its sidecar in `folder`, as the release process places them. Keyword arguments override sidecar fields."""
    folder.mkdir(parents=True, exist_ok=True)
    apk = folder / "SmplWiseResident.apk"
    der = make_apk(apk, package=package, version_code=version_code, cert=cert, signed=signed, min_sdk=min_sdk, blocks=blocks,
                   manifest_bytes=manifest_bytes)
    meta = {"applicationId": RESIDENT_ID, "versionCode": version_code, "versionName": version_name,
            "sha256": hashlib.sha256(apk.read_bytes()).hexdigest(), "signing": "release",
            "certSha256": hashlib.sha256(der).hexdigest() if der else "0" * 64}
    meta.update(sidecar)
    (folder / "SmplWiseResident.apk.json").write_text(json.dumps(meta), encoding="utf-8")
    return meta


def touch(path: Path) -> None:
    st = path.stat()
    os.utime(path, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000_000))


# the residents' release certificate of these tests (the owner's real fingerprint is recorded by the Android row's first release; until
# then the code holds none and nothing is offered - test_without_the_owner_pin_nothing_is_offered)
TEST_CERT = certificate()
TEST_PIN = hashlib.sha256(TEST_CERT).hexdigest()


@pytest.fixture()
def ar(monkeypatch):
    from smplwise.services.tenants import app_release

    app_release.reset_cache_for_tests()
    monkeypatch.setattr(app_release, "RESIDENT_CERT_SHA256", TEST_PIN)
    yield app_release
    app_release.reset_cache_for_tests()


# ================================================================ the package checks (T16)

def test_release_offer_carries_version_size_and_sha256(tmp_path, ar):
    meta = stage(tmp_path)
    st = ar.status(tmp_path)
    assert st.problem is None and st.release is not None
    offer = st.release.offer()
    apk = (tmp_path / "SmplWiseResident.apk").read_bytes()
    assert offer == {"version_code": 3, "version_name": "1.0.2", "size": len(apk), "sha256": hashlib.sha256(apk).hexdigest()}
    assert offer["sha256"] == meta["sha256"]


def test_offer_refuses_wrong_id_or_debug_package(tmp_path, ar):
    stage(tmp_path / "a", applicationId="com.smplwise.arx.app")
    assert ar.status(tmp_path / "a").problem == "wrong_app_id", "the sidecar names another application"
    stage(tmp_path / "b", package="com.smplwise.arx.app")
    assert ar.status(tmp_path / "b").problem == "wrong_app_id", "the package's own manifest names another application"
    stage(tmp_path / "c", cert=certificate("Android Debug"))
    assert ar.status(tmp_path / "c").problem == "debug_signed"
    stage(tmp_path / "d", signed=False)
    assert ar.status(tmp_path / "d").problem == "unsigned"
    stage(tmp_path / "e", signing="debug")
    assert ar.status(tmp_path / "e").problem == "not_release"
    stage(tmp_path / "f", certSha256="ab" * 32)
    assert ar.status(tmp_path / "f").problem == "cert_mismatch", "the sidecar's certificate is not the one in the package"
    stage(tmp_path / "g", version_code=4, versionCode=5)
    assert ar.status(tmp_path / "g").problem == "manifest_mismatch"
    for d in "abcdefg":
        assert ar.load(tmp_path / d) is None


def test_pinned_release_certificate(tmp_path, ar, monkeypatch):
    cert = certificate()
    stage(tmp_path, cert=cert)
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", "cd" * 32)
    assert ar.status(tmp_path).problem == "cert_mismatch", "another key than the owner's"
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", hashlib.sha256(cert).hexdigest())
    assert ar.status(tmp_path).problem is None


@pytest.mark.parametrize("sidecar", [
    "not json", "[]", "{}",
    {"applicationId": RESIDENT_ID, "versionCode": 3, "versionName": "1.0.2", "signing": "release", "certSha256": "0" * 64},  # no sha256
    "extra",
    "code_string", "code_bool", "code_zero", "name_bad", "sha_upper", "cert_short",
])
def test_broken_sidecar_offers_nothing(tmp_path, ar, sidecar):
    meta = stage(tmp_path)
    side = tmp_path / "SmplWiseResident.apk.json"
    variants = {"extra": {**meta, "url": "https://evil.example.test/x.apk"}, "code_string": {**meta, "versionCode": "3"},
                "code_bool": {**meta, "versionCode": True}, "code_zero": {**meta, "versionCode": 0}, "name_bad": {**meta, "versionName": "<b>1</b>"},
                "sha_upper": {**meta, "sha256": meta["sha256"].upper()}, "cert_short": {**meta, "certSha256": "ab"}}
    value = variants.get(sidecar, sidecar) if isinstance(sidecar, str) else sidecar
    side.write_text(value if isinstance(value, str) else json.dumps(value), encoding="utf-8")
    assert ar.status(tmp_path).problem == "sidecar_invalid"


def test_sidecar_validated_each_read(tmp_path, ar):
    meta = stage(tmp_path)
    side, apk = tmp_path / "SmplWiseResident.apk.json", tmp_path / "SmplWiseResident.apk"
    assert ar.load(tmp_path) is not None
    side.write_text("{broken", encoding="utf-8")
    touch(side)
    assert ar.status(tmp_path).problem == "sidecar_invalid", "a changed sidecar is read again at once"
    side.write_text(json.dumps(meta), encoding="utf-8")
    touch(side)
    assert ar.load(tmp_path) is not None
    data = bytearray(apk.read_bytes())
    data[200] ^= 0xFF
    apk.write_bytes(bytes(data))
    touch(apk)
    assert ar.status(tmp_path).problem == "hash_mismatch", "a changed package no longer matches its sidecar"
    assert ar.status(None).problem == "no_folder"
    assert ar.status(tmp_path / "nothing").problem == "absent"


def test_package_and_sidecar_must_be_regular_files_in_the_folder(tmp_path, ar):
    stage(tmp_path / "real")
    (tmp_path / "dl").mkdir()
    try:
        os.symlink(tmp_path / "real" / "SmplWiseResident.apk", tmp_path / "dl" / "SmplWiseResident.apk")
    except (OSError, NotImplementedError):
        pytest.skip("symbolic links are not available here")
    (tmp_path / "dl" / "SmplWiseResident.apk.json").write_bytes((tmp_path / "real" / "SmplWiseResident.apk.json").read_bytes())
    assert ar.status(tmp_path / "dl").problem == "absent"


def test_operator_app_offer_unchanged(tmp_path, ar):
    """The operator app's own bundled offer ignores the residents' package (a separate file name and application id)."""
    from smplwise.services import app_download

    stage(tmp_path)
    app_download.reset_cache_for_tests()
    assert app_download.load_bundled(tmp_path) is None
    assert app_download.APPLICATION_ID == "com.smplwise.arx.app" and app_download.APK_NAME == "SmplWiseArx.apk"


# ================================================================ the world: gate, building links, cards, the fake WhatsApp

@pytest.fixture()
def g(settings, monkeypatch, tmp_path, ar):
    from smplwise.services.tenants import link_send, wa

    world = build_gate(settings, monkeypatch)
    world.real_estimate = wa.estimate
    # the read side of the WhatsApp interface: a number serves the residents' messages (the sending side is the fake)
    monkeypatch.setattr(wa, "estimate", lambda conn, count, **kw: {"count": int(count), "mapped": True, "minutes": int(count)})
    folder = tmp_path / "downloads"
    stage(folder)
    monkeypatch.setattr(ar, "DOWNLOADS_DIR", folder)
    world.downloads = folder
    page = tmp_path / "www-resident"  # the residents' page bundle (row PAGE) - the link is never sent to a page that is not there
    page.mkdir()
    (page / "index.html").write_text("<!doctype html><title>Arx</title>", encoding="utf-8")
    monkeypatch.setattr(link_send, "PAGE_DIR", page)
    world.page = page
    set_base_url(world, BASE)
    link_send.reset_for_tests()
    # Dana (A-5) consented; Eli (A-9) did not answer; Bina (B-1, the other building) consented; Dafna (A-5) consented; Noam (A-9) no phone
    for name in ("דנה לוי", "בינה כץ"):
        world.c.patch(f"{API}/tenants/cards/{world.cards[name]['id']}", json={"revision": world.cards[name]["revision"], "wa_consent": "yes"})
        world.card_now(name)
    world.card("a5", "דפנה רון", PHONE_D, wa_consent="yes")
    world.card("a9", "נועם בר", None)
    return world


def set_base_url(g, value: str) -> None:
    """The site's public address (the public pages' setting `tickets.settings` public.base_url - stored here directly: the tickets
    module, whose settings route writes it, is off in this world)."""
    from smplwise.services.tickets import settings_doc as tickets_settings

    with g.db.connection() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (tickets_settings.SETTING_KEY,)).fetchone()
        doc = json.loads(row[0]) if row else {}
        doc.setdefault("public", {})["base_url"] = value
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (tickets_settings.SETTING_KEY, json.dumps(doc)))
    with g.db.connection(mode="read") as conn:
        assert tickets_settings.read(conn)["public"]["base_url"] == value


def link_of(g, building: str = "building") -> dict[str, Any]:
    r = g.c.get(f"{API}/tenants/buildings/{g.ids[building]}/link")
    assert r.status_code == 200, r.text
    return r.json()


def preview(g, body: dict[str, Any], headers: dict[str, str] | None = None, expect: int = 200) -> dict[str, Any]:
    r = g.c.post(f"{API}/tenants/link/send/preview", json=body, headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def send(g, body: dict[str, Any], expect: int = 200) -> dict[str, Any]:
    r = g.c.post(f"{API}/tenants/link/send", json=body)
    assert r.status_code == expect, r.text
    return r.json()


def names(group: list[dict[str, Any]]) -> set[str]:
    return {p["name"] for p in group}


# ================================================================ one link per building (T15)

def test_building_link_names_the_building_and_nothing_else(g):
    body = link_of(g)
    url = body["url"]
    value = g.link()
    assert url == f"{BASE}/{PREFIX}/d#{value}"
    assert "?" not in url and g.ids["building"] not in url
    for card in g.cards.values():
        assert card["id"] not in url and card["unit_id"] not in url
    assert body["building"]["name"] and body["gate_on"] is True and body["address_ready"] is True
    assert set(body["counts"]) == {"cards", "paired", "sent_not_paired", "not_sent"}
    assert body["release"]["available"] is True and body["release"]["version_name"] == "1.0.2" and body["release"]["problem"] is None
    assert link_of(g, "building_b")["url"] != url
    r = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": value})
    assert r.status_code == 200 and r.json()["building"] == body["building"]["name"]


def test_replacing_the_link_ends_the_old_one_at_once(g):
    old = g.link()
    r = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace")
    assert r.status_code == 200, r.text
    new = g.link()
    assert new != old and r.json()["url"].endswith("#" + new)
    cl = g.public(net(40))
    assert cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": old}).status_code == 404
    assert cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": old}).status_code == 404
    assert cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": new}).status_code == 200
    rows = g.rows("SELECT action, detail_json FROM tenant_activity WHERE action = 'link.replaced'")
    assert rows and old not in json.dumps(rows) and new not in json.dumps(rows)


def test_link_routes_permissions_and_scope(g):
    viewer = g.bind("ruth", "tenants_committee", "building", g.ids["building"])
    other = g.bind("omer", "tenants_manager", "building", g.ids["building_b"])
    assert g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link", headers=other).status_code == 404
    assert g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link", headers=viewer).status_code == 403
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace", headers=viewer).status_code == 403
    assert g.c.post(f"{API}/tenants/link/send/preview", json={"building_id": g.ids["building"]}, headers=viewer).status_code == 403
    assert g.c.post(f"{API}/tenants/link/send/preview", json={"building_id": g.ids["building"]}, headers=other).status_code == 404
    assert g.c.post(f"{API}/tenants/link/send/preview", json={"building_id": g.ids["building_b"], "unit_ids": [g.ids["a5"]]}, headers=other).status_code == 404
    set_switch(g.db, "tenants.enabled", False)
    assert g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link").status_code == 404


# ================================================================ send to one or to many: the preview

def test_preview_shows_who_gets_it_who_got_it_and_who_cannot(g):
    paired = g.pair(PHONE_A)  # Dana pairs: she is not in the audience any more
    assert paired["device_id"]
    p = preview(g, {"building_id": g.ids["building"]})
    assert names(p["gets"]) == {"דפנה רון"}
    assert p["again"] == []
    reasons = {c["reason"]: names(c["people"]) for c in p["cannot"]}
    assert reasons == {"no_consent": {"אלי מזרחי"}, "no_phone": {"נועם בר"}}
    assert p["paired"] == 1 and p["blockers"] == [] and p["whatsapp"]["count"] == 1
    assert "בינה כץ" not in json.dumps(p, ensure_ascii=False), "another building's card is never in the audience"
    for group in (p["gets"], *[c["people"] for c in p["cannot"]]):
        for person in group:
            assert set(person) == {"card_id", "name", "unit", "unit_name"}, "no phone number in a preview"
    floor = preview(g, {"building_id": g.ids["building"], "floor_ids": [g.ids["floor3"]]})
    assert floor["gets"] == [] and {c["reason"] for c in floor["cannot"]} == {"no_consent", "no_phone"}
    unit = preview(g, {"building_id": g.ids["building"], "unit_ids": [g.ids["a5"]]})
    assert names(unit["gets"]) == {"דפנה רון"} and unit["paired"] == 1
    one = preview(g, {"card_id": g.cards["אלי מזרחי"]["id"]})
    assert one["gets"] == [] and one["cannot"][0]["reason"] == "no_consent"


def test_send_goes_through_the_whatsapp_interface_only_to_consent(g):
    p = preview(g, {"building_id": g.ids["building"]})
    assert names(p["gets"]) == {"דנה לוי", "דפנה רון"}
    out = send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    assert out["queued"] == 2
    sent_to = {m.card_id for m in g.wa.messages}
    assert sent_to == {g.cards["דנה לוי"]["id"], g.cards["דפנה רון"]["id"]}
    url = link_of(g)["url"]
    for m in g.wa.messages:
        assert url in m.text and m.urgent is False and m.publishing is False
        assert "דנה" not in m.text and "דפנה" not in m.text, "the message names no resident"
    dana = g.card_now("דנה לוי")
    assert dana["app"]["state"] == "link_sent" and dana["app"]["link_sent_at"] and dana["link_sent_count"] == 1
    assert g.card_now("אלי מזרחי")["app"]["state"] == "none"
    rows = g.rows("SELECT card_id, state, channel FROM tenant_link_sends ORDER BY card_id")
    assert {r["state"] for r in rows} == {"sent"} and {r["channel"] for r in rows} == {"whatsapp"} and len(rows) == 2
    acts = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'link.sent'")
    assert len(acts) == 2 and g.link() not in json.dumps(acts) and "http" not in json.dumps(acts)


def test_after_sending_the_preview_lists_who_got_it_and_did_not_install(g, monkeypatch):
    from smplwise.services.tenants import link_send

    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    again = preview(g, {"building_id": g.ids["building"]})
    assert again["gets"] == []
    recent = {c["reason"]: names(c["people"]) for c in again["cannot"]}
    assert recent["sent_recently"] == {"דנה לוי", "דפנה רון"}, "no second message within a day"
    monkeypatch.setattr(link_send, "_now", lambda: dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=2))
    later = preview(g, {"building_id": g.ids["building"]})
    assert names(later["again"]) == {"דנה לוי", "דפנה רון"} and later["gets"] == []
    g.pair(PHONE_A)
    after = preview(g, {"building_id": g.ids["building"]})
    assert names(after["again"]) == {"דפנה רון"} and after["paired"] == 1
    assert g.card_now("דנה לוי")["app"]["state"] == "paired"


def test_a_stale_plan_is_refused(g):
    p = preview(g, {"building_id": g.ids["building"]})
    g.card("a9", "יעל שחר", PHONE_E, wa_consent="yes")
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "plan_changed"
    assert g.wa.messages == []
    assert g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"]}).status_code == 422, "a send needs its preview"


def test_send_to_one_card(g):
    card = g.cards["דפנה רון"]
    p = preview(g, {"card_id": card["id"]})
    out = send(g, {"card_id": card["id"], "plan": p["plan"]})
    assert out["queued"] == 1 and [m.card_id for m in g.wa.messages] == [card["id"]]


def test_an_outcome_other_than_sent_does_not_mark_the_card(g, monkeypatch):
    from tenants_wa_fake import FakeTenantsWa

    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    p = preview(g, {"card_id": g.cards["דנה לוי"]["id"]})
    send(g, {"card_id": g.cards["דנה לוי"]["id"], "plan": p["plan"]})
    assert g.rows("SELECT state FROM tenant_link_sends")[0]["state"] == "queued"
    assert g.card_now("דנה לוי")["app"]["state"] == "none"
    fake.settle_all("not_sent", "no_consent")
    assert g.rows("SELECT state, reason FROM tenant_link_sends")[0] == {"state": "not_sent", "reason": "no_consent"}
    assert g.card_now("דנה לוי")["app"]["state"] == "none" and g.card_now("דנה לוי")["link_sent_count"] == 0


def test_blockers_stop_the_send(g):
    set_switch(g.db, "tenants.gate.enabled", False)
    g.refresh()
    p = preview(g, {"building_id": g.ids["building"]})
    assert "gate_off" in p["blockers"]
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "blocked"
    set_switch(g.db, "tenants.gate.enabled", True)
    set_base_url(g, "")
    p = preview(g, {"building_id": g.ids["building"]})
    assert p["blockers"] == ["no_address"] and link_of(g)["address_ready"] is False
    assert g.wa.messages == []


def test_no_number_serves_the_residents_messages(g, monkeypatch):
    from smplwise.services.tenants import wa

    monkeypatch.setattr(wa, "estimate", g.real_estimate)  # this world maps no WhatsApp number at all
    p = preview(g, {"building_id": g.ids["building"]})
    assert p["blockers"] == ["no_channel"] and p["whatsapp"]["mapped"] is False
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 409 and g.wa.messages == []


def test_link_send_retention(g, monkeypatch):
    from smplwise.services.tenants import link_send

    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    with g.db.connection() as conn:
        assert link_send.retention(conn) == 0
    monkeypatch.setattr(link_send, "_now", lambda: dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=370))
    with g.db.connection() as conn:
        assert link_send.retention(conn) == 2
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_link_sends")[0]["n"] == 0


# ================================================================ the gate: release offer, package file, the installed app

def test_release_offer_on_the_gate_needs_a_live_link(g):
    cl = g.public(net(50))
    r = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.status_code == 200, r.text
    body = r.json()
    apk = (g.downloads / "SmplWiseResident.apk").read_bytes()
    assert body["available"] is True and body["version_code"] == 3 and body["version_name"] == "1.0.2"
    assert body["size"] == len(apk) and body["sha256"] == hashlib.sha256(apk).hexdigest()
    assert body["file"].startswith(f"/{PREFIX}/app/file/") and g.link() not in body["file"] and "?" not in body["file"]
    assert body["filename"] == "SmplWiseResident-1.0.2.apk"
    assert cl.get(f"/{PREFIX}/api/app/release").status_code == 404
    assert cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": "A" * 32}).status_code == 404
    assert cl.get(f"/{PREFIX}/api/app/release?x=1", headers={"x-gate-building": g.link()}).status_code == 404


def test_release_offer_without_a_valid_package_offers_nothing(g, ar):
    (g.downloads / "SmplWiseResident.apk.json").write_text("{}", encoding="utf-8")
    ar.reset_cache_for_tests()
    r = g.public(net(51)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.status_code == 200 and r.json() == {"available": False}, "the public answer never says why"
    assert link_of(g)["release"] == {"available": False, "problem": "sidecar_invalid"}


def test_package_file_download(g):
    cl = g.public(net(52))
    offer = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()}).json()
    r = cl.get(offer["file"])
    assert r.status_code == 200
    assert r.content == (g.downloads / "SmplWiseResident.apk").read_bytes()
    assert r.headers["content-type"].startswith("application/vnd.android.package-archive")
    assert cl.get(f"/{PREFIX}/app/file/" + "x" * 32).status_code == 404
    g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace")
    assert cl.get(offer["file"]).status_code == 404, "a file address from a replaced link is dead too"


def test_gate_download_routes_off_with_the_gate(g):
    link = g.link()
    set_switch(g.db, "tenants.gate.enabled", False)
    g.refresh()
    assert g.public(net(54)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": link}).status_code == 404


def test_installed_app_update_and_seen(g):
    p = g.pair(PHONE_A, kind="android")
    g.session(p)
    me = g.get(p, "/api/me").json()
    assert "download" in me["features"]
    r = g.get(p, "/api/app/update")
    assert r.status_code == 200, r.text
    assert r.json()["available"] is True and r.json()["version_code"] == 3 and r.json()["file"].startswith(f"/{PREFIX}/app/file/")
    assert p["client"].get(r.json()["file"]).status_code == 200
    w = g.post(p, "/api/app/seen", {"version_code": 2, "version_name": "1.0.1", "client_request_id": "seen-0001-abcd"})
    assert w.status_code == 200 and w.json() == {"update_available": True}
    row = g.rows("SELECT version_code, version_name FROM tenant_app_seen WHERE device_id = ?", p["device_id"])
    assert row == [{"version_code": 2, "version_name": "1.0.1"}]
    w = g.post(p, "/api/app/seen", {"version_code": 3, "version_name": "1.0.2", "client_request_id": "seen-0002-abcd"})
    assert w.json() == {"update_available": False}
    assert g.post(p, "/api/app/seen", {"version_code": "3", "version_name": "1.0.2", "client_request_id": "seen-0003-abcd"}).status_code == 422
    assert p["client"].get(f"/{PREFIX}/api/app/update").status_code == 401, "the app's route needs its session"


def test_no_link_or_number_in_logs_of_a_send(g, caplog):
    import logging

    caplog.set_level(logging.DEBUG)
    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    cl = g.public(net(55))
    offer = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()}).json()
    cl.get(offer["file"])
    text = caplog.text + json.dumps(g.rows("SELECT * FROM audit_log")) + json.dumps(g.rows("SELECT * FROM tenant_link_sends"))
    for secret in (g.link(), "0500000101", "500000101", offer["file"].rsplit("/", 1)[1]):
        assert secret not in text


# ================================================================ security review 2026-12-15 (docs/changes/TENANTS-LINK-2690.md "Review fixes")

def manage_only(g, user: str = "mira") -> dict[str, str]:
    """A user who may manage the building's residents but not configure the module (a custom role: tenants.view + tenants.manage)."""
    r = g.c.post(f"{API}/access/roles", json={"name": f"residents desk {user}", "description": "LINK review test",
                                              "permissions": ["tenants.view", "tenants.manage"], "sensitive": []})
    assert r.status_code == 201, r.text
    return g.bind(user, r.json()["id"], "building", g.ids["building"])


def test_h1_only_the_configure_permission_replaces_the_link(g):
    """H1: one replace route only, behind `tenants.configure`; a holder of `tenants.manage` alone replaces nothing."""
    who = manage_only(g)
    before = g.link()
    assert g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link", headers=who).status_code == 200
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace", headers=who).status_code == 403
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/gate-link/replace", headers=who).status_code in (403, 404, 405)
    assert g.link() == before, "the link still works"
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_activity WHERE action = 'link.replaced'")[0]["n"] == 0
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/gate-link/replace").status_code in (404, 405), "the gate's copy is gone"
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace").status_code == 200


def test_l10_the_view_says_whether_the_caller_may_replace(g):
    assert link_of(g)["can_replace"] is True
    who = manage_only(g)
    assert g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link", headers=who).json()["can_replace"] is False


def test_h2_without_the_owner_pin_nothing_is_offered(tmp_path, ar, monkeypatch):
    """H2: no fingerprint of the owner's residents' key in the code -> no package is offered (fail closed), whatever the sidecar says."""
    stage(tmp_path)
    assert ar.status(tmp_path).problem is None
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", None)
    st = ar.status(tmp_path)
    assert st.problem == "no_pin" and st.release is None and ar.load(tmp_path) is None


def test_h2_gate_and_screen_without_the_pin(g, ar, monkeypatch):
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", None)
    r = g.public(net(56)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.status_code == 200 and r.json() == {"available": False}
    assert link_of(g)["release"] == {"available": False, "problem": "no_pin"}


def test_m1_step_up_on_replace_and_on_a_send_to_many(g, monkeypatch):
    """M1: with step-up applying and no fresh proof, replacing the link and a send to more than one person are refused (nothing written,
    nothing sent); a send to one card is not asked; with step-up off (the default) nothing is asked."""
    from smplwise.services import step_up

    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: None)
    monkeypatch.setattr(step_up, "session_key", lambda request, principal: "tenants-link-test-session")
    before = g.link()
    r = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace")
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert g.link() == before
    p = preview(g, {"building_id": g.ids["building"]})
    assert p["recipients"] == 2
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert g.wa.messages == [] and g.rows("SELECT COUNT(*) AS n FROM tenant_link_sends")[0]["n"] == 0
    one = preview(g, {"card_id": g.cards["דפנה רון"]["id"]})
    assert send(g, {"card_id": g.cards["דפנה רון"]["id"], "plan": one["plan"]})["queued"] == 1, "one card is not a send to many"
    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: "off")
    p = preview(g, {"building_id": g.ids["building"]})
    assert send(g, {"building_id": g.ids["building"], "plan": p["plan"]})["queued"] == 1
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace").status_code == 200


def test_m2_replacing_the_link_cancels_the_messages_still_waiting(g, monkeypatch):
    """M2 (a): messages of the old link still in the queue do not leave after a replacement; their outcome no longer marks a card."""
    from tenants_wa_fake import FakeTenantsWa

    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    assert {r["state"] for r in g.rows("SELECT state FROM tenant_link_sends")} == {"queued"}
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace").status_code == 200
    assert all(m.handle.cancelled for m in fake.messages) and len(fake.messages) == 2
    rows = g.rows("SELECT state, reason FROM tenant_link_sends")
    assert rows == [{"state": "cancelled", "reason": "link_replaced"}] * 2
    for m in fake.messages:  # as the interface ends a withdrawn message
        fake.settle(m.handle, "cancelled", "withdrawn")
    assert {r["state"] for r in g.rows("SELECT state FROM tenant_link_sends")} == {"cancelled"}
    assert g.card_now("דנה לוי")["link_sent_count"] == 0 and g.card_now("דנה לוי")["app"]["state"] == "none"


def test_n5_a_message_withdrawn_too_late_is_recorded_as_left(g, monkeypatch):
    """The replacement withdrew a message that was already inside the provider call: it left. Its row says so (`sent`, reason
    `link_replaced`); the card is not marked and the row does not count for the new link."""
    from tenants_wa_fake import FakeTenantsWa

    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    assert g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace").status_code == 200
    fake.settle_all("sent")
    assert g.rows("SELECT state, reason FROM tenant_link_sends") == [{"state": "sent", "reason": "link_replaced"}] * 2
    assert g.card_now("דנה לוי")["link_sent_count"] == 0 and g.card_now("דנה לוי")["app"]["state"] == "none"
    again = preview(g, {"building_id": g.ids["building"]})
    assert names(again["gets"]) == {"דנה לוי", "דפנה רון"}, "the new link can still be sent to them"


def test_m2_after_a_replacement_the_new_link_can_be_sent_the_same_day(g):
    """M2 (b) and (c): who was sent the old link is not "sent recently" for the new one, and the card no longer says "link sent"."""
    p = preview(g, {"building_id": g.ids["building"]})
    send(g, {"building_id": g.ids["building"], "plan": p["plan"]})
    assert g.card_now("דנה לוי")["app"]["state"] == "link_sent"
    old_url = link_of(g)["url"]
    g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/link/replace")
    assert g.card_now("דנה לוי")["app"]["state"] == "none", "the link the card was sent opens nothing now"
    assert link_of(g)["counts"]["sent_not_paired"] == 0
    again = preview(g, {"building_id": g.ids["building"]})
    assert names(again["gets"]) == {"דנה לוי", "דפנה רון"} and "sent_recently" not in {c["reason"] for c in again["cannot"]}
    out = send(g, {"building_id": g.ids["building"], "plan": again["plan"]})
    assert out["queued"] == 2
    new_url = link_of(g)["url"]
    assert new_url != old_url and all(new_url in m.text for m in g.wa.messages[-2:])
    assert g.card_now("דנה לוי")["app"]["state"] == "link_sent"


def test_m5_no_send_before_the_download_page_is_installed(g, monkeypatch, tmp_path):
    """M5: while the residents' page bundle is absent the link would open the fallback page - nothing is sent (blocker `no_page`)."""
    from smplwise.services.tenants import link_send

    empty = tmp_path / "no-page"
    empty.mkdir()
    monkeypatch.setattr(link_send, "PAGE_DIR", empty)
    p = preview(g, {"building_id": g.ids["building"]})
    assert p["blockers"] == ["no_page"]
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "blocked" and g.wa.messages == []
    assert link_of(g)["page_ready"] is False
    monkeypatch.setattr(link_send, "PAGE_DIR", g.page)
    assert link_of(g)["page_ready"] is True and preview(g, {"building_id": g.ids["building"]})["blockers"] == []


def test_m7_a_send_to_many_writes_one_audit_row_with_who_started_it(g):
    p = preview(g, {"building_id": g.ids["building"], "floor_ids": [g.ids["floor2"]]})
    out = send(g, {"building_id": g.ids["building"], "floor_ids": [g.ids["floor2"]], "plan": p["plan"]})
    rows = g.rows("SELECT actor_user_id, action, decision, resource_type, resource_id, details_json FROM audit_log WHERE action = 'tenants.link.batch'")
    assert len(rows) == 1, rows
    row = rows[0]
    assert row["actor_user_id"] and row["decision"] == "allowed" and row["resource_type"] == "tenant_building" and row["resource_id"] == g.ids["building"]
    detail = json.loads(row["details_json"])
    assert detail["batch"] == out["batch_id"] and detail["recipients"] == 2 and detail["scope"] == "floors" and detail["again"] is True
    text = json.dumps(rows, ensure_ascii=False)
    for secret in ("דנה", "דפנה", g.link(), "http"):
        assert secret not in text


# ---------------------------------------------------------------- M3: every signature block, one signer, no rotation, Android 7+

@pytest.mark.parametrize("case", ["v2_v3_disagree", "two_signers", "v31_block", "v3_rotation", "v3_only"])
def test_m3_signature_blocks_must_agree_on_one_signer(tmp_path, ar, case):
    other = certificate("Someone Else")
    blocks = {
        "v2_v3_disagree": [scheme(V2, v2_signer(TEST_CERT)), scheme(V3, v3_signer(other))],
        "two_signers": [scheme(V2, v2_signer(TEST_CERT), v2_signer(other))],
        "v31_block": [scheme(V2, v2_signer(TEST_CERT)), scheme(V3, v3_signer(TEST_CERT)), scheme(V31, v3_signer(TEST_CERT))],
        "v3_rotation": [scheme(V2, v2_signer(TEST_CERT)), scheme(V3, v3_signer(TEST_CERT, rotation=True))],
        "v3_only": [scheme(V3, v3_signer(TEST_CERT))],
    }[case]
    stage(tmp_path, blocks=blocks, certSha256=TEST_PIN)
    assert ar.status(tmp_path).problem == "signer_mismatch"


def test_m3_v2_and_v3_by_the_same_signer_is_offered(tmp_path, ar):
    stage(tmp_path, blocks=[scheme(V2, v2_signer(TEST_CERT)), scheme(V3, v3_signer(TEST_CERT))], certSha256=TEST_PIN)
    assert ar.status(tmp_path).problem is None


@pytest.mark.parametrize("min_sdk", [23, None])
def test_m3_android_7_or_later_only(tmp_path, ar, min_sdk):
    """Below Android 7 a phone ignores the v2 block and installs on the old signature: such a package is never offered."""
    stage(tmp_path, min_sdk=min_sdk)
    assert ar.status(tmp_path).problem == "min_sdk"


def test_l3_a_damaged_archive_offers_nothing_and_does_not_fail(tmp_path, ar):
    meta = stage(tmp_path)
    apk = tmp_path / "SmplWiseResident.apk"
    data = bytearray(apk.read_bytes())
    for sig in (b"PK\x03\x04", b"PK\x01\x02"):  # mark the manifest entry encrypted in the local and the central header
        i = data.find(sig)
        flag_at = i + (6 if sig == b"PK\x03\x04" else 8)
        data[flag_at] |= 0x01
    apk.write_bytes(bytes(data))
    meta["sha256"] = hashlib.sha256(bytes(data)).hexdigest()
    (tmp_path / "SmplWiseResident.apk.json").write_text(json.dumps(meta), encoding="utf-8")
    assert ar.status(tmp_path).problem == "unreadable"


# ---------------------------------------------------------------- M4: the download budget fits a building; the file is streamed

def _offer(cl, g) -> dict[str, Any]:
    r = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.status_code == 200, r.text
    return r.json()


def test_m4_a_file_address_serves_a_few_fetches_only(g):
    from smplwise.services.tenants import gate_download

    cl = g.public(net(57))
    offer = _offer(cl, g)
    codes = [cl.get(offer["file"]).status_code for _ in range(gate_download.FETCHES_PER_TICKET + 1)]
    assert codes == [200] * gate_download.FETCHES_PER_TICKET + [404]
    assert cl.get(_offer(cl, g)["file"]).status_code == 200, "a new offer gives a new address"


def test_m4_one_network_downloads_for_a_building(g):
    """A building on one Wi-Fi (one address): many residents download within the hour; the network's budget ends far later than 6."""
    from smplwise.services.tenants import gate_download
    from smplwise.services.tenants.gate_limits import GateLimits

    limit = GateLimits().download_net[0][1]
    assert limit >= 30
    cl = g.public(net(58))
    codes: list[int] = []
    while len(codes) <= limit:
        offer = _offer(cl, g)
        codes += [cl.get(offer["file"]).status_code for _ in range(min(gate_download.FETCHES_PER_TICKET, limit + 1 - len(codes)))]
    assert codes[:limit] == [200] * limit and codes[limit] == 429


def test_m4_downloads_at_once_are_capped(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    cl = g.public(net(59))
    offer = _offer(cl, g)
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 0)
    r = cl.get(offer["file"])
    assert r.status_code == 429 and r.headers.get("retry-after")


def test_m4_the_package_is_streamed_in_parts(g, monkeypatch):
    """The listener passes the package on in parts (never the whole file in memory per download); the bytes are still the checked
    ones."""
    import asyncio

    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "CHUNK", 1024)
    offer = _offer(g.public(net(60)), g)
    messages: list[dict[str, Any]] = []

    async def run() -> None:
        scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "GET", "scheme": "https",
                 "path": offer["file"], "raw_path": offer["file"].encode("ascii"), "query_string": b"", "root_path": "",
                 "headers": [(b"host", b"arx.example.test")], "client": (net(60), 50000), "server": ("arx.example.test", 443)}

        done = asyncio.Event()
        asked = 0

        async def receive() -> dict[str, Any]:
            nonlocal asked
            asked += 1
            if asked == 1:
                return {"type": "http.request", "body": b"", "more_body": False}
            await done.wait()  # the client stays until the whole body arrived
            return {"type": "http.disconnect"}

        async def out(message: dict[str, Any]) -> None:
            messages.append(message)
            if message["type"] == "http.response.body" and not message.get("more_body"):
                done.set()

        await g.app(scope, receive, out)

    asyncio.run(run())
    start = [m for m in messages if m["type"] == "http.response.start"]
    bodies = [m for m in messages if m["type"] == "http.response.body"]
    apk = (g.downloads / "SmplWiseResident.apk").read_bytes()
    assert start and start[0]["status"] == 200
    headers = {k.decode("latin-1"): v.decode("latin-1") for k, v in start[0]["headers"]}
    assert headers["content-length"] == str(len(apk)) and headers["cache-control"] == "no-store"
    assert headers["content-type"].startswith("application/vnd.android.package-archive")
    assert len(bodies) > 2 and b"".join(m.get("body", b"") for m in bodies) == apk


def test_l4_file_addresses_are_capped_per_link():
    """One link's offers never push out another holder's; past the link's cap its own oldest go - one resident a second, each on a
    network of their own (the second review's N8 keeps an address younger than two minutes: see the N8 tests)."""
    from smplwise.services.tenants import gate_download

    now = [0.0]
    book = gate_download.TicketBook(lambda: now[0])

    def ticket(link_hash: str, net_key: str = "n") -> Any:
        return gate_download._Ticket("link", "b", link_hash, "", "s" * 64, 100_000.0, net=net_key)  # noqa: SLF001

    other = book.issue(ticket("B"))
    phone = book.issue(gate_download._Ticket("device", "b", "", "dev-1", "s" * 64, 100_000.0))  # noqa: SLF001
    mine = []
    for i in range(gate_download.TICKETS_PER_LINK + 5):
        mine.append(book.issue(ticket("A", f"net-{i}")))
        now[0] += 1.0
    assert book.get(other) is not None and book.get(phone) is not None, "one link's offers never push out another holder's"
    assert book.get(mine[0]) is None and book.get(mine[-1]) is not None
    assert book.get(mine[5]) is not None, "a whole building's residents keep their own addresses (the cap is per link, not tiny)"
    assert gate_download.TICKETS_PER_LINK >= 200 and gate_download.TICKETS_PER_LINK * 10 <= gate_download.TICKETS_MAX
    devs = [book.issue(gate_download._Ticket("device", "b", "", "dev-2", "s" * 64, 100_000.0)) for _ in range(gate_download.TICKETS_PER_DEVICE + 1)]  # noqa: SLF001
    assert book.get(devs[0]) is None and book.get(devs[-1]) is not None and book.get(phone) is not None


# ---------------------------------------------------------------- the low ones

def test_l1_messages_left_waiting_by_a_restart_are_settled(g):
    from smplwise.services.tenants import link_send

    old = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=30)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                     "VALUES ('row-lost', 'batch-lost', ?, ?, 'whatsapp', 'queued', 'u', ?)", (g.cards["דנה לוי"]["id"], g.ids["building"], old))
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                     "VALUES ('row-new', 'batch-new', ?, ?, 'whatsapp', 'queued', 'u', ?)",
                     (g.cards["דנה לוי"]["id"], g.ids["building"], link_send._iso(link_send._now())))  # noqa: SLF001
        link_send.retention(conn)
    rows = {r["id"]: (r["state"], r["reason"]) for r in g.rows("SELECT id, state, reason FROM tenant_link_sends")}
    assert rows == {"row-lost": ("unknown", "lost"), "row-new": ("queued", None)}


def test_l2_the_link_screen_reads_without_the_write_lock(g, monkeypatch):
    link_of(g)  # the first view makes the link (a write)
    db = g.c.app.state.db
    seen: list[tuple[str, str]] = []
    real = db.connection

    def spy(*args: Any, **kwargs: Any) -> Any:
        seen.append((str(kwargs.get("label", "")), str(kwargs.get("mode", "write"))))
        return real(*args, **kwargs)

    monkeypatch.setattr(db, "connection", spy)
    link_of(g)
    views = [mode for label, mode in seen if label == "tenants.link.view"]
    assert views == ["read"], seen


def test_l6_after_three_sends_a_card_leaves_the_send_to_many(g, monkeypatch):
    from smplwise.services.tenants import link_send

    dana = g.cards["דנה לוי"]["id"]
    base = dt.datetime.now(dt.timezone.utc)
    for day in range(link_send.SEND_CEILING):
        monkeypatch.setattr(link_send, "_now", lambda d=day: base + dt.timedelta(days=2 * d))
        p = preview(g, {"card_id": dana})
        send(g, {"card_id": dana, "plan": p["plan"]})
    monkeypatch.setattr(link_send, "_now", lambda: base + dt.timedelta(days=30))
    bulk = preview(g, {"building_id": g.ids["building"]})
    reasons = {c["reason"]: names(c["people"]) for c in bulk["cannot"]}
    assert reasons.get("sent_enough") == {"דנה לוי"} and "דנה לוי" not in names(bulk["again"])
    one = preview(g, {"card_id": dana})
    assert names(one["again"]) == {"דנה לוי"}, "from the card itself it can still be sent"


def test_l8_a_building_name_is_put_in_once():
    from smplwise.services.tenants import link_send

    text = link_send.message_text("he", "בית {url} {building}", "https://example.test/r/d#abc")
    assert "בית {url} {building}" in text and text.count("https://example.test/r/d#abc") == 1


def test_gate_feature_names_follow_each_router_not_its_place(g, monkeypatch):
    """The gate's `/api/me` names each feature by its own router: with only the payments row's router before this one, the features are
    "payments" and "download" - never "messages" or "inquiries" (the names of rows that are not there)."""
    import sys
    import types

    from fastapi import APIRouter, Request
    from smplwise.services.tenants import registry

    pkg = registry.__name__.rsplit(".", 1)[0]
    pay = types.ModuleType(f"{pkg}.gate_payments")
    pay.router = APIRouter()

    @pay.router.get("/api/payments")
    def _payments(request: Request) -> dict[str, Any]:
        return {}

    monkeypatch.setattr(registry, "GATE_ROUTER_MODULES", ("gate_messages", "gate_inquiries", "gate_payments", "gate_download"))
    monkeypatch.setitem(sys.modules, f"{pkg}.gate_messages", None)
    monkeypatch.setitem(sys.modules, f"{pkg}.gate_inquiries", None)
    monkeypatch.setitem(sys.modules, f"{pkg}.gate_payments", pay)
    g.rebuild()
    p = g.pair(PHONE_A)
    g.session(p)
    features = g.get(p, "/api/me").json()["features"]
    assert "payments" in features and "download" in features
    assert "messages" not in features and "inquiries" not in features


def test_file_address_ends_with_time_and_with_a_new_package(g, ar):
    """Review, tests asked for: a file address ends after 30 minutes and when the package changes after the offer; the offer, the file
    and the page are never cached."""
    from smplwise.services.tenants import gate_download

    cl = g.public(net(61))
    r = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.headers["cache-control"] == "no-store"
    offer = r.json()
    assert cl.get(f"/{PREFIX}/d").headers["cache-control"] == "no-store"
    g.clock.advance(gate_download.TICKET_TTL_S + 1)
    assert cl.get(offer["file"]).status_code == 404, "30 minutes later the address is dead"
    offer = _offer(cl, g)
    stage(g.downloads, version_code=4, version_name="1.0.3")
    ar.reset_cache_for_tests()
    assert cl.get(offer["file"]).status_code == 404, "a package changed after the offer is not served on the old address"
    fresh = _offer(cl, g)
    assert fresh["version_name"] == "1.0.3" and cl.get(fresh["file"]).status_code == 200


def test_the_same_plan_sent_twice_goes_out_once(g):
    p = preview(g, {"building_id": g.ids["building"]})
    assert send(g, {"building_id": g.ids["building"], "plan": p["plan"]})["queued"] == 2
    r = g.c.post(f"{API}/tenants/link/send", json={"building_id": g.ids["building"], "plan": p["plan"]})
    assert r.status_code == 409 and r.json()["code"] == "plan_changed" and len(g.wa.messages) == 2


# ================================================================ the second review of the fixes (2026-12-16): N1-N10, N12

def _scope(path: str, peer: str) -> dict[str, Any]:
    """A request as the public listener hands it over (it speaks ASGI 2.3: a streamed answer listens for the client leaving)."""
    return {"type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"}, "http_version": "1.1", "method": "GET", "scheme": "https",
            "path": path, "raw_path": path.encode("ascii"), "query_string": b"", "root_path": "",
            "headers": [(b"host", b"arx.example.test")], "client": (peer, 50000), "server": ("arx.example.test", 443)}


def _stream(g, path: str, peer: str, *, leave: str = "end", pause: float = 0.0) -> list[dict[str, Any]]:
    """One download through the gate's edge. The client: `leave` "at_once" (gone before the first part), "first" (gone after the first
    part) or "end" (stays to the end); `pause`: the seconds it takes for each part (a slow reader). Returns what was sent to it."""
    import asyncio

    got: list[dict[str, Any]] = []

    async def run() -> None:
        first = asyncio.Event()
        done = asyncio.Event()
        asked = 0

        async def receive() -> dict[str, Any]:
            nonlocal asked
            asked += 1
            if asked == 1:
                return {"type": "http.request", "body": b"", "more_body": False}
            if leave == "first":
                await first.wait()
            elif leave == "end":
                await done.wait()
            return {"type": "http.disconnect"}

        async def out(message: dict[str, Any]) -> None:
            got.append(message)
            if message["type"] == "http.response.body":
                first.set()
                await asyncio.sleep(pause or 0.01)
                if not message.get("more_body"):
                    done.set()

        await g.app(_scope(path, peer), receive, out)

    asyncio.run(run())
    return got


def _status(got: list[dict[str, Any]]) -> int | None:
    return next((m["status"] for m in got if m["type"] == "http.response.start"), None)


def _body(got: list[dict[str, Any]]) -> bytes:
    return b"".join(m.get("body", b"") for m in got if m["type"] == "http.response.body")


def _apk(g) -> bytes:
    return (g.downloads / "SmplWiseResident.apk").read_bytes()


# ---------------------------------------------------------------- N4: only a live file address counts against the network's budget

def test_n4_made_up_file_addresses_open_no_hour_long_series(g):
    """Six requests a second, each from a network of its own, with made-up file addresses: no series of the hour-long download budget
    is opened - each pays only the one-minute window every unmatched path pays (round 3 L1) - and a resident on a network the gate has
    not seen still downloads, also while the map is full."""
    import dataclasses

    fam = g.app.gate_family
    fam.gate.limits = dataclasses.replace(fam.gate.limits, max_keys=40)
    for second in range(10):
        for i in range(6):
            r = g.public(net(1000 + second * 6 + i)).get(f"/{PREFIX}/app/file/madeup{second}x{i}")
            assert r.status_code == 404
        g.clock.advance(1)
    hits = set(fam.gate._hits) | set(fam.gate._fixed)  # noqa: SLF001
    assert not [k for k in hits if k[0] == "download_net"], "a request for an address that does not exist opens no download series"
    cl = g.public(net(1100))
    assert cl.get(_offer(cl, g)["file"]).status_code == 200


# ---------------------------------------------------------------- N1: the download slot comes back on every way out

def test_n1_a_client_gone_before_the_first_part_gives_the_slot_back(g):
    from smplwise.services.tenants import gate_download

    fam = g.app.gate_family
    for i in range(gate_download.DOWNLOADS_AT_ONCE):
        offer = _offer(g.public(net(70 + i)), g)
        _stream(g, offer["file"], net(70 + i), leave="at_once")
    assert gate_download._downloads(fam).now == 0, "no slot is held by a client that left"  # noqa: SLF001 - and no garbage collection needed
    cl = g.public(net(90))
    assert cl.get(_offer(cl, g)["file"]).status_code == 200, "the fifth download is served"


def test_n1_a_client_gone_in_mid_stream_gives_the_slot_back(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "CHUNK", 512)
    offer = _offer(g.public(net(60)), g)
    got = _stream(g, offer["file"], net(60), leave="first")
    assert _status(got) == 200 and 0 < len(_body(got)) < len(_apk(g))
    assert gate_download._downloads(g.app.gate_family).now == 0  # noqa: SLF001


def test_n1_a_slot_no_way_out_gave_back_is_taken_back_by_age(g):
    from smplwise.services.tenants import gate_download

    slots = gate_download._downloads(g.app.gate_family)  # noqa: SLF001
    held = [slots.enter(f"net-{i}", f"link:{i}") for i in range(gate_download.DOWNLOADS_AT_ONCE)]
    assert all(held) and slots.enter("net-x", "link:x") is None
    g.clock.advance(gate_download.DOWNLOAD_MAX_S + gate_download.LEASE_GRACE_S + 1)
    assert slots.enter("net-x", "link:x") is not None and slots.now == 1
    held[0].release()  # a late release of a slot already taken back changes nothing
    assert slots.now == 1


def test_n1_an_answer_never_sent_gives_the_slot_back(g):
    """The client left while the route still ran: the answer is never sent; dropping it closes the file and gives the slot back."""
    from smplwise.services.tenants import gate_download

    slots = gate_download._downloads(g.app.gate_family)  # noqa: SLF001
    lease = slots.enter("net-a", "link:a")
    fh = open(g.downloads / "SmplWiseResident.apk", "rb")  # noqa: SIM115 - the answer owns it
    answer = gate_download._PackageStream(fh, 0, 9, 10, lease, status_code=200, headers={})  # noqa: SLF001
    assert slots.now == 1
    del answer
    assert slots.now == 0 and fh.closed


# ---------------------------------------------------------------- N2: slow readers

def test_n2_the_numbers():
    from smplwise.services.tenants import gate_download

    assert gate_download.DOWNLOADS_PER_NET == 2 and gate_download.DOWNLOADS_PER_NET < gate_download.DOWNLOADS_AT_ONCE
    assert gate_download.MIN_RATE_BPS == 16 * 1024 and gate_download.MIN_RATE_AFTER_S == 10
    assert 60 <= gate_download.DOWNLOAD_MAX_S <= 3600


def test_n2_one_network_runs_at_most_two_downloads(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    seen: list[str] = []
    real = gate_download._Downloads.enter  # noqa: SLF001

    def spy(self: Any, net_key: str, *rest: Any) -> Any:
        seen.append(net_key)
        return real(self, net_key, *rest)

    monkeypatch.setattr(gate_download._Downloads, "enter", spy)  # noqa: SLF001
    cl = g.public(net(80))
    assert cl.get(_offer(cl, g)["file"]).status_code == 200
    slots = gate_download._downloads(g.app.gate_family)  # noqa: SLF001
    held = [real(slots, seen[-1], f"device:held-{i}") for i in range(gate_download.DOWNLOADS_PER_NET)]  # this network, other holders
    assert all(held)
    r = cl.get(_offer(cl, g)["file"])
    assert r.status_code == 429 and r.headers.get("retry-after")
    other = g.public(net(81))
    assert other.get(_offer(other, g)["file"]).status_code == 200, "another network still downloads"


def test_n2_a_slow_reader_is_cut_and_the_address_is_not_used_up(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "CHUNK", 512)
    monkeypatch.setattr(gate_download, "MIN_RATE_AFTER_S", 0.05)
    monkeypatch.setattr(gate_download, "MIN_RATE_BPS", 64 * 1024)
    cl = g.public(net(82))
    offer = _offer(cl, g)
    got = _stream(g, offer["file"], net(82), pause=0.05)  # about 10 KiB a second
    assert _status(got) == 200 and len(_body(got)) < len(_apk(g))
    assert not any(m["type"] == "http.response.body" and not m.get("more_body") for m in got), "the answer never says it ended"
    assert gate_download._downloads(g.app.gate_family).now == 0  # noqa: SLF001
    assert g.app.gate_family.gate.refused().get("download_cut", 0) == 1
    codes = [cl.get(offer["file"]).status_code for _ in range(gate_download.FETCHES_PER_TICKET)]
    assert codes == [200] * gate_download.FETCHES_PER_TICKET, "a cut download used up nothing of the address"


def test_n2_a_download_has_a_deadline(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "CHUNK", 512)
    monkeypatch.setattr(gate_download, "MIN_RATE_BPS", 1)
    monkeypatch.setattr(gate_download, "DOWNLOAD_MAX_S", 0.15)
    offer = _offer(g.public(net(83)), g)
    got = _stream(g, offer["file"], net(83), pause=0.04)
    assert _status(got) == 200 and len(_body(got)) < len(_apk(g))
    assert gate_download._downloads(g.app.gate_family).now == 0  # noqa: SLF001


# ---------------------------------------------------------------- N3 and N6: resuming; what an attempt is

def test_n3_a_download_resumes_with_a_range_on_the_same_address(g):
    from smplwise.services.tenants import gate_download

    apk = _apk(g)
    cl = g.public(net(84))
    offer = _offer(cl, g)
    whole = cl.get(offer["file"])
    assert whole.status_code == 200 and whole.content == apk
    assert whole.headers["accept-ranges"] == "bytes" and whole.headers["etag"] == f'"{offer["sha256"]}"'
    tag = whole.headers["etag"]
    for _ in range(5):  # cut downloads, resumed: none reaches the end, none uses up an attempt
        r = cl.get(offer["file"], headers={"range": "bytes=0-99"})
        assert r.status_code == 206 and r.content == apk[:100] and r.headers["content-range"] == f"bytes 0-99/{len(apk)}"
    r = cl.get(offer["file"], headers={"range": "bytes=100-", "if-range": tag})
    assert r.status_code == 206 and r.content == apk[100:] and r.headers["content-length"] == str(len(apk) - 100)
    # delivered to the end twice now (the whole file, then its rest): one more, then the address is used up
    assert gate_download.FETCHES_PER_TICKET == 3
    assert cl.get(offer["file"]).status_code == 200
    assert cl.get(offer["file"]).status_code == 404


def test_n3_range_edges(g):
    apk = _apk(g)
    cl = g.public(net(85))
    offer = _offer(cl, g)
    r = cl.get(offer["file"], headers={"range": "bytes=10-", "if-range": '"' + "0" * 64 + '"'})
    assert r.status_code == 200 and r.content == apk, "another version than the one asked to resume: the whole file"
    assert cl.get(offer["file"], headers={"range": f"bytes={len(apk)}-"}).status_code == 416
    r = cl.get(offer["file"], headers={"range": "bytes=0-1,5-9"})
    assert r.status_code == 200 and r.content == apk, "several ranges: the whole file"
    r = cl.get(offer["file"], headers={"range": "bytes=-10"})
    assert r.status_code == 206 and r.content == apk[-10:]


def test_n6_a_busy_answer_uses_up_nothing(g, monkeypatch):
    """"Slow down" answers burn neither an attempt of the address nor the network's download budget (here: one an hour)."""
    import dataclasses

    from smplwise.services.tenants import gate_download

    fam = g.app.gate_family
    fam.gate.limits = dataclasses.replace(fam.gate.limits, download_net=((3600.0, 1),))
    cl = g.public(net(86))
    offer = _offer(cl, g)
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 0)
    codes = [cl.get(offer["file"]).status_code for _ in range(4)]
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 4)
    assert codes == [429] * 4
    assert cl.get(offer["file"]).status_code == 200
    r = cl.get(offer["file"])
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 60, "the network's one download of the hour went to the delivered one"


def test_train_head_of_a_file_address_is_a_probe_that_counts_nothing(g, monkeypatch):
    """RELEASE-2690-TRAIN (the lead's extension of the approved download-page change): the page asks with HEAD before it follows the
    address. 200 while the download would start, 429 with Retry-After when no slot is free or the network's hour budget is spent, the
    uniform 404 for a made-up address - and nothing is counted: no slot, no open or delivery of the address, no hour-long series. (A
    GET with `Range: bytes=0-0` would be a 206, which opens the address and counts the hour budget - so the probe is HEAD.)"""
    import dataclasses

    from smplwise.services.tenants import gate_download

    fam = g.app.gate_family
    fam.gate.limits = dataclasses.replace(fam.gate.limits, download_net=((3600.0, 1),))
    cl = g.public(net(1210))
    offer = _offer(cl, g)
    for _ in range(gate_download.OPENS_PER_TICKET + 2):
        r = cl.head(offer["file"])
        assert r.status_code == 200 and r.content == b"" and r.headers["cache-control"] == "no-store"
    assert not [k for k in fam.gate._hits if k[0] == "download_net"], "a probe opens no hour-long series"  # noqa: SLF001
    assert gate_download._downloads(fam).now == 0, "and holds no slot"  # noqa: SLF001
    assert cl.head(f"/{PREFIX}/app/file/" + "x" * 32).status_code == 404
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 0)
    r = cl.head(offer["file"])
    assert r.status_code == 429 and r.headers.get("retry-after"), "no free slot: the page says to try again in a moment"
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 6)
    r = cl.get(offer["file"])
    assert r.status_code == 200 and r.content == (g.downloads / "SmplWiseResident.apk").read_bytes(), "the probes used up none of it"
    r = cl.head(offer["file"])
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 60, "the network's one download of the hour is spent: slow down"


# ---------------------------------------------------------------- N7: the package is hashed once per file

def test_n7_the_package_is_hashed_once_per_file(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    calls: list[int] = []
    real = gate_download._hash_file  # noqa: SLF001
    monkeypatch.setattr(gate_download, "_hash_file", lambda fh: calls.append(1) or real(fh))
    cl = g.public(net(87))
    for _ in range(3):
        assert cl.get(_offer(cl, g)["file"]).status_code == 200
    assert len(calls) == 1
    touch(g.downloads / "SmplWiseResident.apk")  # the same bytes, another file identity: hashed again
    assert cl.get(_offer(cl, g)["file"]).status_code == 200 and len(calls) == 2


# ---------------------------------------------------------------- N8: a share per holder inside one building

def _link_ticket(net_key: str) -> Any:
    from smplwise.services.tenants import gate_download

    return gate_download._Ticket("link", "b", "A", "", "s" * 64, 100_000.0, net=net_key)  # noqa: SLF001


def test_n8_one_network_turns_over_only_its_own_addresses():
    from smplwise.services.tenants import gate_download

    book = gate_download.TicketBook(lambda: 0.0)
    resident = book.issue(_link_ticket("home"))
    flood = [book.issue(_link_ticket("busy")) for _ in range(gate_download.TICKETS_PER_NET * 3)]
    assert book.get(resident) is not None, "another network's address stays"
    assert book.get(flood[0]) is None and book.get(flood[-1]) is not None
    assert sum(book.get(v) is not None for v in flood) == gate_download.TICKETS_PER_NET
    assert gate_download.TICKETS_PER_NET * 5 <= gate_download.TICKETS_PER_LINK


def test_n8_a_young_address_is_never_pushed_out():
    from smplwise.services.tenants import gate_download

    now = [0.0]
    book = gate_download.TicketBook(lambda: now[0])
    first = book.issue(_link_ticket("net-0"))
    for i in range(1, gate_download.TICKETS_PER_LINK):
        book.issue(_link_ticket(f"net-{i}"))
    with pytest.raises(gate_download.Full) as caught:
        book.issue(_link_ticket("net-new"))
    assert 0 < caught.value.wait_s <= gate_download.TICKET_KEEP_S
    assert book.get(first) is not None
    now[0] = gate_download.TICKET_KEEP_S + 1
    assert book.get(book.issue(_link_ticket("net-new"))) is not None and book.get(first) is None, "then the oldest goes"


def test_n8_a_full_link_refuses_the_offer_instead(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "TICKETS_PER_LINK", 2)
    first = _offer(g.public(net(88)), g)
    _offer(g.public(net(89)), g)
    r = g.public(net(91)).get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link()})
    assert r.status_code == 429 and 0 < int(r.headers["retry-after"]) <= gate_download.TICKET_KEEP_S
    assert g.public(net(88)).get(first["file"]).status_code == 200, "the first resident's address still works"


# ---------------------------------------------------------------- N5: a replacement while a send is handed over; a restart

def test_n5_a_replacement_before_the_hand_off_stops_the_old_link(g, monkeypatch):
    from smplwise.services.tenants import gate_app, link_send

    old_url = link_of(g)["url"]
    bid = g.ids["building"]
    real = link_send.dispatch

    def racing(db: Any, out: dict[str, Any]) -> dict[str, Any]:
        with db.connection(label="test.replace") as conn:  # as the replace route does it
            gate_app.operator_link(conn, g.settings.data_dir, bid, link_send.base_url(conn), replace=True)
            done = link_send.on_replaced(conn, bid)
        link_send.replaced(done)  # after the commit (round 3 L7)
        return real(db, out)

    monkeypatch.setattr(link_send, "dispatch", racing)
    p = preview(g, {"building_id": bid})
    send(g, {"building_id": bid, "plan": p["plan"]})
    assert link_of(g)["url"] != old_url
    assert [m for m in g.wa.messages if old_url in m.text] == [], "nothing leaves with the replaced link"
    assert g.rows("SELECT state, reason FROM tenant_link_sends") == [{"state": "cancelled", "reason": "link_replaced"}] * 2


def test_n5_a_replacement_during_the_hand_off_withdraws_what_was_handed(g, monkeypatch):
    from tenants_wa_fake import FakeTenantsWa

    from smplwise.services.tenants import gate_app, link_send, wa

    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    bid = g.ids["building"]
    real = wa.send_message
    calls = 0

    def racing(db: Any, **kw: Any) -> Any:
        nonlocal calls
        calls += 1
        handle = real(db, **kw)
        if calls == 1:  # the replacement lands right after the first message was handed over, before its handle is kept
            with db.connection(label="test.replace") as conn:
                gate_app.operator_link(conn, g.settings.data_dir, bid, link_send.base_url(conn), replace=True)
                done = link_send.on_replaced(conn, bid)
            link_send.replaced(done)
        return handle

    monkeypatch.setattr(wa, "send_message", racing)
    p = preview(g, {"building_id": bid})
    send(g, {"building_id": bid, "plan": p["plan"]})
    assert len(fake.messages) == 1 and fake.messages[0].handle.cancelled, "the one handed over is withdrawn, the next is never handed"
    assert {r["state"] for r in g.rows("SELECT state FROM tenant_link_sends")} == {"cancelled"}


def test_n5_messages_left_waiting_by_an_earlier_start_block_nothing(g, monkeypatch):
    """The add-on restarted after a send: its queue was in memory, nothing of it will leave. The card can be sent the link at once."""
    from smplwise.services.tenants import link_send

    bid = g.ids["building"]
    dana = g.cards["דנה לוי"]["id"]
    link_of(g)
    earlier = link_send._iso(link_send._now() - dt.timedelta(minutes=5))  # noqa: SLF001
    with g.db.connection() as conn:
        ref = link_send.link_ref(conn, bid)
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, link_ref, created_at) "
                     "VALUES ('row-earlier', 'batch-earlier', ?, ?, 'whatsapp', 'queued', 'u', ?, ?)", (dana, bid, ref, earlier))
    monkeypatch.setattr(link_send, "_STARTED", link_send._iso(link_send._now() - dt.timedelta(minutes=1)))  # noqa: SLF001
    p = preview(g, {"building_id": bid, "again": False})
    assert "דנה לוי" in names(p["gets"]), "a message of an earlier start is not 'sent recently'"
    send(g, {"building_id": bid, "again": False, "plan": p["plan"]})
    rows = {r["id"]: (r["state"], r["reason"]) for r in g.rows("SELECT id, state, reason FROM tenant_link_sends")}
    assert rows["row-earlier"] == ("unknown", "lost")


# ---------------------------------------------------------------- N10: many sends to one card ask the step-up too

def test_n10_many_single_sends_ask_the_step_up(g, monkeypatch):
    from smplwise.services import step_up
    from smplwise.services.tenants import link_send

    monkeypatch.setattr(step_up, "not_applicable", lambda *args, **kwargs: None)
    monkeypatch.setattr(step_up, "session_key", lambda request, principal: "tenants-link-test-session")
    assert link_send.SINGLE_SENDS_FREE == 4 and link_send.SINGLE_SENDS_WINDOW_S == 600
    for i, phone in enumerate(("050-000-0106", "050-000-0107", "050-000-0108")):
        g.card("a9", f"דייר {i}", phone, wa_consent="yes")
    people = [g.cards[n]["id"] for n in ("דנה לוי", "דפנה רון", "בינה כץ", "דייר 0", "דייר 1")]
    for card in people[:link_send.SINGLE_SENDS_FREE]:
        p = preview(g, {"card_id": card})
        assert send(g, {"card_id": card, "plan": p["plan"]})["queued"] == 1
    p = preview(g, {"card_id": people[4]})
    r = g.c.post(f"{API}/tenants/link/send", json={"card_id": people[4], "plan": p["plan"]})
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    later = link_send._now() + dt.timedelta(seconds=link_send.SINGLE_SENDS_WINDOW_S + 60)  # noqa: SLF001
    monkeypatch.setattr(link_send, "_now", lambda: later)
    p = preview(g, {"card_id": people[4]})
    assert send(g, {"card_id": people[4], "plan": p["plan"]})["queued"] == 1, "ten minutes later one card is free again"


# ---------------------------------------------------------------- N9: the package reader

def _android_eocd(data: bytes) -> int:
    """The platform's way: from the end backwards, the record whose comment length reaches the end of the file."""
    for comment in range(0, min(len(data) - 22, 0xFFFF) + 1):
        pos = len(data) - 22 - comment
        if data[pos:pos + 4] == b"PK\x05\x06" and struct.unpack_from("<H", data, pos + 20)[0] == comment:
            return pos
    return -1


def test_n9_a_second_end_record_in_the_comment_is_refused(tmp_path, ar):
    """A package signed by another key that carries, inside its ZIP comment, a second end record, a copy of the central directory and a
    block that only quotes the pinned certificate: nothing is offered."""
    apk = tmp_path / "SmplWiseResident.apk"
    make_apk(apk, cert=certificate("Somebody Else"))
    real = apk.read_bytes()
    real_eocd = real.rfind(b"PK\x05\x06")
    cd_size, cd_off = struct.unpack_from("<II", real, real_eocd + 12)
    pid, value = scheme(V2, v2_signer(TEST_CERT))
    pairs = struct.pack("<Q", 4 + len(value)) + struct.pack("<I", pid) + value
    size = len(pairs) + 8 + 16
    fake_block = struct.pack("<Q", size) + pairs + struct.pack("<Q", size) + b"APK Sig Block 42"
    fake_eocd = real[real_eocd:real_eocd + 12] + struct.pack("<II", cd_size, len(real) + len(fake_block)) + struct.pack("<H", 7)
    comment = fake_block + real[cd_off:cd_off + cd_size] + fake_eocd
    data = real[:-2] + struct.pack("<H", len(comment)) + comment
    apk.write_bytes(data)
    assert _android_eocd(data) == real_eocd
    meta = {"applicationId": RESIDENT_ID, "versionCode": 3, "versionName": "1.0.2", "sha256": hashlib.sha256(data).hexdigest(),
            "signing": "release", "certSha256": TEST_PIN}
    (tmp_path / "SmplWiseResident.apk.json").write_text(json.dumps(meta), encoding="utf-8")
    st = ar.status(tmp_path)
    assert st.release is None and st.problem == "unreadable"


@pytest.mark.parametrize("case,problem", [
    ("no_resource_map", "manifest_mismatch"),  # names without ids: the platform reads none of them
    ("minsdk_named_but_another_id", "min_sdk"),
    ("two_uses_sdk", "min_sdk"),
])
def test_n9_the_manifest_is_read_by_resource_id(tmp_path, ar, case, problem):
    kw = {"no_resource_map": {"resource_map": False}, "minsdk_named_but_another_id": {"sdk_id": 0x0101020D},
          "two_uses_sdk": {"uses_sdk": 2}}[case]
    stage(tmp_path, manifest_bytes=manifest(RESIDENT_ID, 3, 26, **kw))
    st = ar.status(tmp_path)
    assert st.release is None and st.problem == problem


def test_n9_a_manifest_as_the_build_writes_it_is_offered(tmp_path, ar):
    stage(tmp_path, manifest_bytes=manifest(RESIDENT_ID, 3, 26))
    st = ar.status(tmp_path)
    assert st.problem is None and st.release is not None


# ---------------------------------------------------------------- N12: the residents' key fingerprint

def test_n12_the_fingerprint_is_one_line_of_code_and_read_nowhere_else():
    import re

    from smplwise.services.tenants import app_release

    pin = app_release.RESIDENT_CERT_SHA256
    assert pin is None or re.fullmatch(r"[0-9a-f]{64}", pin)
    package = Path(app_release.__file__).resolve().parents[2]
    hits = [(p.name, line) for p in package.rglob("*.py") for line in p.read_text(encoding="utf-8").splitlines() if "RESIDENT_CERT_SHA256" in line]
    assert {name for name, _ in hits} == {"app_release.py"}, hits
    assert len([line for _, line in hits if re.match(r"\s*RESIDENT_CERT_SHA256\s*(:[^=]*)?=[^=]", line)]) == 1
    assert not any(word in line for _, line in hits for word in ("environ", "getenv", "effective(", "settings"))


def test_n12_without_the_pin_the_screen_says_so_first(tmp_path, ar, monkeypatch):
    stage(tmp_path, certSha256="0" * 64)
    monkeypatch.setattr(ar, "RESIDENT_CERT_SHA256", None)
    assert ar.status(tmp_path).problem == "no_pin"


# ================================================================ the review of the second fixes (2026-12-16, round 3): L1, L2, L4-L7

# ---------------------------------------------------------------- L1: every request of the file route pays the one-minute window

def test_r3_l1_made_up_file_addresses_are_told_to_slow_down(g):
    """One network, made-up file addresses as fast as it can: 404 up to the one-minute window every unmatched path pays, then 429 at
    the edge (no route, no database); a resident on another network still downloads."""
    from smplwise.services.tenants.gate_limits import GateLimits

    per_minute = GateLimits().static_net[0][1]
    cl = g.public(net(1200))
    codes = [cl.get(f"/{PREFIX}/app/file/madeup{i}").status_code for i in range(200)]
    assert codes[:per_minute] == [404] * per_minute and set(codes[per_minute:]) == {429}
    other = g.public(net(1201))
    assert other.get(_offer(other, g)["file"]).status_code == 200


def test_r3_l1_a_range_past_the_end_and_a_busy_answer_pay_the_window_too(g, monkeypatch):
    from smplwise.services.tenants import gate_download
    from smplwise.services.tenants.gate_limits import window_key
    from smplwise.services.tickets.ratelimit import network_key, parse_address

    fam = g.app.gate_family
    key = window_key(network_key(parse_address(net(1202))))  # GATE-WINDOWS-V6-48-2750: the window counts IPv6 by its /56

    def paid() -> int:
        return len(fam.gate._hits.get(("static_net", key), ()))  # noqa: SLF001

    cl = g.public(net(1202))
    offer = _offer(cl, g)
    before = paid()
    assert cl.get(offer["file"], headers={"range": f"bytes={len(_apk(g))}-"}).status_code == 416
    monkeypatch.setattr(gate_download, "DOWNLOADS_AT_ONCE", 0)
    assert cl.get(offer["file"]).status_code == 429
    assert paid() == before + 2, "each answer of the file route pays one unit of the one-minute window"
    assert not [k for k in fam.gate._hits if k[0] == "download_net"], "and nothing of the hour-long download budget"  # noqa: SLF001


# ---------------------------------------------------------------- L2: the slots are shared by IPv6 /48 and by building link

def _holding(monkeypatch) -> list[Any]:
    """Every download the route starts from now on stays "in progress": its answer is kept and never sent, so its slot stays taken (the
    edge answers 500 for an answer that never started). Returns the kept answers."""
    from smplwise.services.tenants import gate_download

    held: list[Any] = []

    async def hold(self: Any, scope: Any, receive: Any, send: Any) -> None:
        held.append(self)

    monkeypatch.setattr(gate_download._PackageStream, "__call__", hold)  # noqa: SLF001
    return held


def _try(g, peer: str, building: str = "building") -> int:
    """An offer on `building`'s link and a download from `peer`: 500 = it took a slot (held, above); 429 = no slot."""
    cl = g.public(peer)
    r = cl.get(f"/{PREFIX}/api/app/release", headers={"x-gate-building": g.link(building)})
    assert r.status_code == 200, r.text
    return cl.get(r.json()["file"]).status_code


def test_r3_l2_one_ipv6_48_holds_two_slots(g, monkeypatch):
    held = _holding(monkeypatch)
    assert _try(g, "2001:db8:50:1::7") == 500
    assert _try(g, "2001:db8:50:2::7", "building_b") == 500
    assert _try(g, "2001:db8:50:3::7", "building_b") == 429, "a third /64 of the same /48: no slot"
    assert _try(g, net(0x51)) == 500, "another /48 still gets one"
    assert len(held) == 3


def test_r3_l2_one_building_link_holds_two_slots_another_building_still_downloads(g, monkeypatch):
    """The review's case: one leaked building link, two networks, two slow downloads each. The link gets two slots in all; a third
    network on another building's link still gets one."""
    _holding(monkeypatch)
    codes = [_try(g, net(0x60 + i // 2)) for i in range(4)]
    assert codes == [500, 500, 429, 429]
    assert _try(g, net(0x70), "building_b") == 500, "another building's resident still downloads"


def test_r3_l2_the_numbers():
    from smplwise.services.tenants import gate_download

    assert gate_download.DOWNLOADS_AT_ONCE == 6
    assert gate_download.DOWNLOADS_PER_NET == 2 and gate_download.DOWNLOADS_PER_HOLDER == 2
    slots = gate_download._Downloads(lambda: 0.0)  # noqa: SLF001
    held = [slots.enter(f"192.0.2{i}.0/24", f"link:{i}") for i in range(gate_download.DOWNLOADS_AT_ONCE)]
    assert all(held) and slots.enter("198.51.100.0/24", "link:x") is None, "six in all"
    held[0].release()
    assert slots.enter("198.51.100.0/24", "device:d") is not None


# ---------------------------------------------------------------- L4: an address serves at most four files' worth of bytes

def test_r3_l4_near_whole_copies_end_at_the_byte_cap(g):
    from smplwise.services.tenants import gate_download

    apk = _apk(g)
    cl = g.public(net(0x80))
    offer = _offer(cl, g)
    near = {"range": f"bytes=0-{len(apk) - 2}"}  # the whole file but its last byte: never "delivered"
    codes = [cl.get(offer["file"], headers=near).status_code for _ in range(6)]
    assert codes == [206] * 4 + [404] * 2
    assert gate_download.BYTES_PER_TICKET == gate_download.FETCHES_PER_TICKET + 1
    assert cl.get(_offer(cl, g)["file"]).status_code == 200, "a new offer gives a new address"


def test_r3_l4_what_a_cut_download_did_not_send_is_not_counted(g, monkeypatch):
    from smplwise.services.tenants import gate_download

    monkeypatch.setattr(gate_download, "CHUNK", 512)
    cl = g.public(net(0x81))
    offer = _offer(cl, g)
    for _ in range(3):  # three downloads cut after their first part
        got = _stream(g, offer["file"], net(0x81), leave="first")
        assert _status(got) == 200 and len(_body(got)) < len(_apk(g))
    codes = [cl.get(offer["file"]).status_code for _ in range(gate_download.FETCHES_PER_TICKET + 1)]
    assert codes == [200] * gate_download.FETCHES_PER_TICKET + [404]


# ---------------------------------------------------------------- L5: the package reader, one string pool and one resource map

def _insert(m: bytes, after: int, chunk: bytes) -> bytes:
    """`m` (a compiled manifest) with `chunk` put after its top-level chunk number `after` (0 the string pool, 1 the resource map,
    2 <manifest>); the document's size follows."""
    off = 8
    for _ in range(after + 1):
        off += struct.unpack_from("<I", m, off + 4)[0]
    out = m[:off] + chunk + m[off:]
    return out[:4] + struct.pack("<I", len(out)) + out[8:]


def _resource_map(*ids: int) -> bytes:
    return struct.pack("<HHI", 0x0180, 8, 8 + 4 * len(ids)) + struct.pack(f"<{len(ids)}I", *ids)


def _pool_of(m: bytes) -> bytes:
    return m[8:8 + struct.unpack_from("<I", m, 12)[0]]


OTHER_ID = 0x01010270  # android:targetSdkVersion - an id that is not minSdkVersion


@pytest.mark.parametrize("case", ["second_map_after_the_first_element", "second_map_before_it", "second_pool_after_the_first_element",
                                  "two_version_codes", "a_second_manifest_element"])
def test_r3_l5_a_second_pool_map_or_code_is_refused(tmp_path, ar, case):
    """Under the first map the attribute is not minSdkVersion (the platform reads no minimum), under the second it is; or the code is
    given twice: the platform takes one, this reader must not pick the other. Each such manifest is refused, like two <uses-sdk>."""
    from smplwise.services.tenants import app_release

    if case == "second_map_after_the_first_element":
        m = _insert(manifest(RESIDENT_ID, 3, 26, sdk_id=OTHER_ID), 2, _resource_map(ATTR_VERSION_CODE, ATTR_MIN_SDK))
    elif case == "second_map_before_it":
        m = _insert(manifest(RESIDENT_ID, 3, 26, sdk_id=OTHER_ID), 1, _resource_map(ATTR_VERSION_CODE, ATTR_MIN_SDK))
    elif case == "second_pool_after_the_first_element":
        plain = manifest(RESIDENT_ID, 3, 26)
        m = _insert(plain, 2, _pool_of(plain))
    elif case == "two_version_codes":
        m = manifest(RESIDENT_ID, 2, 26, extra_codes=(3,))
    else:
        m = _insert(manifest(RESIDENT_ID, 2, 26), 2, _element(2, [struct.pack("<IIIHBBI", 0xFFFFFFFF, 0, 0xFFFFFFFF, 8, 0, 0x10, 3)]))
    stage(tmp_path, version_code=3, manifest_bytes=m)
    st = ar.status(tmp_path)
    assert st.release is None and st.problem is not None, (case, app_release.manifest_identity(m))
    assert app_release.manifest_identity(manifest(RESIDENT_ID, 3, 26)) == (RESIDENT_ID, 3, 26)


# ---------------------------------------------------------------- L6: a download ends before the listener cuts its connection

def test_r3_l6_a_download_ends_before_the_listener_cuts_it():
    from smplwise.services.tenants import gate_download
    from smplwise.services.tickets import public_server

    assert gate_download.DOWNLOAD_MAX_S == 400
    assert gate_download.DOWNLOAD_MAX_S < public_server.MAX_CONNECTION_S + public_server.LIFETIME_GRACE_S


# ---------------------------------------------------------------- L7: a replacement acts on the sends only once it committed

def test_r3_l7_a_replacement_that_rolls_back_stops_no_send(g, monkeypatch):
    from smplwise.services.tenants import gate_app, link_send

    old_url = link_of(g)["url"]
    bid = g.ids["building"]
    real = link_send.dispatch

    def failed_replacement(db: Any, out: dict[str, Any]) -> dict[str, Any]:
        with pytest.raises(RuntimeError):
            with db.connection(label="test.replace") as conn:
                gate_app.operator_link(conn, g.settings.data_dir, bid, link_send.base_url(conn), replace=True)
                link_send.on_replaced(conn, bid)
                raise RuntimeError("the replacement's transaction fails before its commit")
        return real(db, out)

    monkeypatch.setattr(link_send, "dispatch", failed_replacement)
    p = preview(g, {"building_id": bid})
    send(g, {"building_id": bid, "plan": p["plan"]})
    assert link_of(g)["url"] == old_url, "the link was not replaced"
    assert len([m for m in g.wa.messages if old_url in m.text]) == 2, "both messages left"
    assert {r["state"] for r in g.rows("SELECT state FROM tenant_link_sends")} == {"sent"}
