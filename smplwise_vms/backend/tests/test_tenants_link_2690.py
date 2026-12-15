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
from tenants_gate_world import API, BASE, PHONE_A, PHONE_B, PHONE_C, PREFIX, build_gate, net, set_switch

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


def manifest(package: str, version_code: int, min_sdk: int | None = 26) -> bytes:
    """A compiled AndroidManifest.xml (binary XML) with <manifest package=... android:versionCode=...> and, unless `min_sdk` is None,
    <uses-sdk android:minSdkVersion=...>."""
    no = 0xFFFFFFFF
    strings = ["manifest", "package", "versionCode", package, "uses-sdk", "minSdkVersion"]
    data, offsets = b"", []
    for s in strings:
        offsets.append(len(data))
        data += struct.pack("<H", len(s)) + s.encode("utf-16-le") + b"\x00\x00"
    while len(data) % 4:
        data += b"\x00"
    hsize = 28
    start = hsize + 4 * len(strings)
    pool = struct.pack("<HHIIIIII", 0x0001, hsize, start + len(data), len(strings), 0, 0, start, 0) + struct.pack(f"<{len(strings)}I", *offsets) + data
    elems = _element(0, [struct.pack("<IIIHBBI", no, 1, 3, 8, 0, 0x03, 3), struct.pack("<IIIHBBI", no, 2, no, 8, 0, 0x10, version_code)])
    if min_sdk is not None:
        elems += _element(4, [struct.pack("<IIIHBBI", no, 5, no, 8, 0, 0x10, min_sdk)])
    return struct.pack("<HHI", 0x0003, 8, 8 + len(pool) + len(elems)) + pool + elems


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
             min_sdk: int | None = 26, blocks: list[tuple[int, bytes]] | None = None) -> bytes:
    """Write the package; returns its signer certificate (DER) - b"" when unsigned. `blocks` replaces the default signing block (one v2
    signer with `cert`)."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
        z.writestr("AndroidManifest.xml", manifest(package, version_code, min_sdk))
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
          signed: bool = True, min_sdk: int | None = 26, blocks: list[tuple[int, bytes]] | None = None, **sidecar: Any) -> dict[str, Any]:
    """The package and its sidecar in `folder`, as the release process places them. Keyword arguments override sidecar fields."""
    folder.mkdir(parents=True, exist_ok=True)
    apk = folder / "SmplWiseResident.apk"
    der = make_apk(apk, package=package, version_code=version_code, cert=cert, signed=signed, min_sdk=min_sdk, blocks=blocks)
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
            assert set(person) == {"card_id", "name", "unit"}, "no number in a preview"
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
    fake.settle_all("sent")
    assert {r["state"] for r in g.rows("SELECT state FROM tenant_link_sends")} == {"cancelled"}
    assert g.card_now("דנה לוי")["link_sent_count"] == 0 and g.card_now("דנה לוי")["app"]["state"] == "none"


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
    from smplwise.services.tenants import gate_download

    book = gate_download.TicketBook(lambda: 0.0)

    def ticket(link_hash: str) -> Any:
        return gate_download._Ticket("link", "b", link_hash, "", "s" * 64, 100.0)  # noqa: SLF001

    other = book.issue(ticket("B"))
    phone = book.issue(gate_download._Ticket("device", "b", "", "dev-1", "s" * 64, 100.0))  # noqa: SLF001
    mine = [book.issue(ticket("A")) for _ in range(gate_download.TICKETS_PER_LINK + 5)]
    assert book.get(other) is not None and book.get(phone) is not None, "one link's offers never push out another holder's"
    assert book.get(mine[0]) is None and book.get(mine[-1]) is not None
    assert book.get(mine[5]) is not None, "a whole building's residents keep their own addresses (the cap is per link, not tiny)"
    assert gate_download.TICKETS_PER_LINK >= 200 and gate_download.TICKETS_PER_LINK * 10 <= gate_download.TICKETS_MAX
    devs = [book.issue(gate_download._Ticket("device", "b", "", "dev-2", "s" * 64, 100.0)) for _ in range(gate_download.TICKETS_PER_DEVICE + 1)]  # noqa: SLF001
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
