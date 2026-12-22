"""SITE-HANDOVER-2640: the site handover report (PDF) and the equipment register.

Negative first: no permission = audited 403 everywhere; reports.handover without system.configure reads and generates but never edits
(settings, register) and never sees a serial in the register list. Then the model: an offline camera, a camera without a picture, a
Provision recorder with partial data, a camera the caller may not watch (no picture), the snapshot refresh through the snapshot route's
path (offline cameras are not asked), the serial / network privacy settings per copy, Hebrew RTL and English LTR HTML, the audit rows,
the renderer's failures, the register's validation and audit (never the serial's value), the warranty health warning, the guarded
migration in both upgrade orders, and a REAL fpdf2 render with Hebrew read back with pymupdf (skipped where fpdf2 is not installed).
Fakes only: no Home Assistant, device or network."""
from __future__ import annotations

import datetime as dt
import io
import json
import os
import shutil

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient
from PIL import Image

from smplwise import db as dbmod
from smplwise.db import Database, new_id, now_iso, permission_revision
from smplwise.services import site_handover as svc
from smplwise.services import site_handover_pdf as hpdf

API = "/api/v1"


def jpeg(color=(40, 120, 200), size=(1280, 720)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="JPEG", quality=80)
    return buf.getvalue()


def _no_device(settings, cam, rs, manual):
    raise OSError("no device in the tests")


@pytest.fixture()
def w(settings, monkeypatch):
    from smplwise.main import create_app
    from smplwise.routers import cameras as cam_router

    monkeypatch.setattr(cam_router, "_fetch_snapshot", _no_device)  # a refresh never reaches the network here (a test replaces it to answer)
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    captured: dict = {}

    def fake(model, pictures):
        captured["model"], captured["pictures"] = model, pictures
        return b"%PDF-1.4 fake"

    hpdf.set_renderer(fake)
    yield {"c": c, "db": Database(settings.db_path), "settings": settings, "captured": captured}
    hpdf.set_renderer(None)


def seed(db: Database) -> dict[str, str]:
    """Two recorders (a Hikvision with model and firmware, a Provision with nothing known), three cameras on them and one camera with
    its own address: online with stream settings, offline, unknown, and a disabled one."""
    at = now_iso()
    ids = {"cam_on": new_id(), "cam_off": new_id(), "cam_prov": new_id(), "cam_dis": new_id()}
    enc = {"encoding": {"main": {"codec": "H.264", "resolution": "2560x1440", "fps": 25.0}, "sub": {"codec": "H.264", "resolution": "640x360", "fps": 12.5}}}
    with db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at, vendor, enabled, sort_order) VALUES ('nvr-1', 'מקליט לובי', 'DS-7616NI-FAKE', 'V4.84.000', ?, ?, 'hikvision', 1, 1)", (at, at))
        conn.execute("INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at, vendor, enabled, sort_order) VALUES ('nvr-2', 'Provision חניון', NULL, NULL, NULL, ?, 'provision_isr', 1, 2)", (at,))
        rows = [(ids["cam_on"], "nvr-1", 1, "כניסה ראשית", 1, json.dumps(enc), "online"), (ids["cam_off"], "nvr-1", 2, "חצר אחורית", 1, "{}", "offline"),
                (ids["cam_prov"], "nvr-2", 1, None, 1, "{}", "unknown"), (ids["cam_dis"], "nvr-1", 3, "מושבתת", 0, "{}", "offline")]
        for cid, rid, ch, alias, enabled, caps, status in rows:
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, status, last_seen_at, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (cid, rid, ch, alias, enabled, ch, caps, status, at, at, at))
    return ids


def put_picture(settings, cid: str, data: bytes | None = None, age_s: float = 0) -> None:
    folder = settings.data_dir / "snapshots"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{cid}.jpg"
    path.write_bytes(data or jpeg())
    if age_s:
        t = path.stat().st_mtime - age_s
        os.utime(path, (t, t))


def set_setting(db: Database, key: str, value: str) -> None:
    with db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))


def audit_rows(db: Database, action: str) -> list:
    with db.connection(mode="read") as conn:
        return conn.execute("SELECT decision, details_json FROM audit_log WHERE action = ? ORDER BY id", (action,)).fetchall()


# ================================================================ permissions

def test_no_permission_is_an_audited_403_everywhere(w):
    c, s = w["c"], w["settings"]
    bind(c, s, "otto", "operator", "installation", "*")
    for who in (as_user("nobody"), as_user("otto")):
        assert c.get(f"{API}/reports/handover", headers=who).status_code == 403
        assert c.get(f"{API}/reports/handover.pdf", headers=who).status_code == 403
        assert c.get(f"{API}/reports/handover/settings", headers=who).status_code == 403
        assert c.get(f"{API}/equipment-register", headers=who).status_code == 403
        assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.show_network": True}}, headers=who).status_code == 403
        assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"serial": "X"}, headers=who).status_code == 403
    assert "model" not in w["captured"], "nothing was rendered"
    with w["db"].connection(mode="read") as conn:
        denied = conn.execute("SELECT COUNT(*) FROM audit_log WHERE decision = 'denied' AND action IN ('reports.handover', 'system.configure')").fetchone()[0]
    assert denied >= 6


def test_the_report_right_generates_but_never_edits_and_never_reads_a_serial(w):
    c, s, db = w["c"], w["settings"], w["db"]
    seed(db)
    bind(c, s, "sam", "site_admin", "installation", "*")
    sam = as_user("sam")
    assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"serial": "FAKESERIAL0001", "installed_on": "2026-12-01"}).status_code == 200
    body = c.get(f"{API}/reports/handover", headers=sam).json()
    assert body["can_generate"] is True and body["can_configure"] is False
    reg = c.get(f"{API}/equipment-register", headers=sam).json()
    assert reg["can_edit"] is False and all("serial" not in d for d in reg["devices"]), "the serial is answered only to whoever may edit"
    assert c.get(f"{API}/reports/handover.pdf", headers=sam).status_code == 200
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.show_network": True}}, headers=sam).status_code == 403
    assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"serial": "OTHER"}, headers=sam).status_code == 403
    admin = c.get(f"{API}/equipment-register").json()
    assert admin["can_edit"] is True and next(d for d in admin["devices"] if d["device_id"] == "nvr-1")["serial"] == "FAKESERIAL0001"


def test_unknown_settings_and_extra_keys_are_refused(w):
    c = w["c"]
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.nope": True}}).status_code == 422
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.snapshot_budget_s": 1000}}).status_code == 422
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.show_network": "yes"}}).status_code == 422
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {}, "extra": 1}).status_code == 422
    assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"colour": "red"}).status_code == 422
    assert c.get(f"{API}/reports/handover.pdf?copy=everyone").status_code == 422


def test_settings_are_saved_and_audited(w):
    c, db = w["c"], w["db"]
    r = c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.show_network": True, "handover.warranty_notice_days": 45, "handover.site_name": "  בית הדר  "}})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["changed"] == ["handover.show_network", "handover.site_name", "handover.warranty_notice_days"]
    assert body["settings"]["handover.show_network"] is True and body["settings"]["handover.warranty_notice_days"] == 45
    assert body["settings"]["handover.site_name"] == "בית הדר"
    rows = [json.loads(r["details_json"]) for r in audit_rows(db, "settings.changed") if json.loads(r["details_json"])["key"].startswith("handover.")]
    assert {r["key"] for r in rows} == set(body["changed"])
    assert c.put(f"{API}/reports/handover/settings", json={"changes": {"handover.show_network": True}}).json()["changed"] == [], "no change, no row"


# ================================================================ the model

def test_the_model_lists_offline_unknown_and_partial_devices_without_inventing_data(w):
    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"])
    assert c.get(f"{API}/reports/handover.pdf?lang=he").status_code == 200
    m = w["captured"]["model"]
    assert m["counts"] == {**m["counts"], "recorders": 2, "cameras": 3, "online": 1, "offline": 1, "unknown": 1, "disabled": 1}
    cams = {x["id"]: x for x in m["cameras"]}
    assert ids["cam_dis"] not in cams, "a disabled camera is not in the report (only counted)"
    on, off, prov = cams[ids["cam_on"]], cams[ids["cam_off"]], cams[ids["cam_prov"]]
    assert on["state"] == "online" and on["main"]["resolution"] == "2560x1440" and on["sub"]["fps"] == 12.5
    assert on["snapshot"]["state"] == "fresh" and on["snapshot"]["ref"] in w["captured"]["pictures"]
    assert off["state"] == "offline" and off["snapshot"] == {"state": "none"}, "missing picture: none, never an invented one"
    assert prov["name"] == "ערוץ 1" and prov["main"] is None and prov["retention"] is None and prov["model"] is None
    provision = next(r for r in m["recorders"] if r["id"] == "nvr-2")
    assert provision["vendor"] == "Provision-ISR" and provision["model"] is None and provision["firmware"] is None and provision["state"] == "unknown"
    assert "address" not in provision, "network addresses are off by default"
    assert m["readiness"]["score"] >= 0 and m["readiness"]["checks"]
    html = svc.html_of(m)
    assert 'dir="rtl"' in html and "דוח מסירת אתר" in html and "עותק המתקין" in html
    assert f'src="{svc.SNAP_SCHEME}{on["snapshot"]["ref"]}"' in html
    assert html.count(svc.SNAP_SCHEME) == 1, "only cameras with a picture reference one"
    assert "אין תמונה" in html and "לא נמדד" in html
    assert "http://" not in html.replace("http://www.w3.org", "") and "rtsp" not in html.lower()
    assert '"עמוד " counter(page) " מתוך " counter(pages)' in html and html.count('class="band"') == 1, "the running band repeats on every page"
    assert html.index('class="band"') < html.index(svc.BRAND_URL_REF) < html.index('class="hd"'), "the logo is in the band"


def test_english_copy_for_the_customer_is_ltr(w):
    c, db = w["c"], w["db"]
    seed(db)
    assert c.get(f"{API}/reports/handover.pdf?lang=en&copy=customer").status_code == 200
    m = w["captured"]["model"]
    assert m["lang"] == "en" and m["copy"] == "customer"
    html = svc.html_of(m)
    assert 'dir="ltr"' in html and "Site handover report" in html and "Customer&#x27;s copy" in html
    assert svc.filename(m).startswith("site-handover-") and svc.filename(m).endswith("-customer.pdf")
    facts = svc.camera_facts(m["cameras"][0], m)
    assert [f[0] for f in facts][:3] == ["Recorder", "Location", "State"] and facts[2][2] == m["cameras"][0]["state"]
    assert 'class="band"' in html and "counter(page)" in html and '"Page " counter(page) " of " counter(pages)' in html, "every page: the band and page X of Y"


def test_a_camera_the_caller_may_not_watch_has_no_picture(w):
    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"])
    bind(c, s, "sam", "site_admin", "installation", "*")
    with db.connection() as conn:  # an explicit deny of live video alone on that one camera (CAMERA-DENY-REPORTS-2780: he still has it in his camera list)
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('liveonly', 'שידור חי', '[\"video.live\"]', ?, ?)", (now_iso(), now_iso()))
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', 'dev-sam', 'liveonly', 'camera', ?, 'deny', ?, 'test', ?)", (new_id(), ids["cam_on"], permission_revision(conn), now_iso()))
    assert c.get(f"{API}/reports/handover.pdf", headers=as_user("sam")).status_code == 200
    m, pics = w["captured"]["model"], w["captured"]["pictures"]
    cam = next(x for x in m["cameras"] if x["id"] == ids["cam_on"])
    assert cam["snapshot"] == {"state": "not_permitted"} and not pics
    assert "אין הרשאת צפייה במצלמה" in svc.html_of(m)


def test_pictures_can_be_turned_off(w):
    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"])
    set_setting(db, "handover.include_snapshots", "false")
    assert c.get(f"{API}/reports/handover.pdf").status_code == 200
    assert not w["captured"]["pictures"]
    assert all(x["snapshot"] == {"state": "off"} for x in w["captured"]["model"]["cameras"])


def test_a_stale_picture_is_refreshed_through_the_snapshot_path_but_an_offline_camera_is_not_asked(w, monkeypatch):
    from smplwise.routers import cameras as cam_router

    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"], jpeg((200, 0, 0)), age_s=7200)
    put_picture(s, ids["cam_off"], jpeg((0, 200, 0)), age_s=7200)
    asked: list[str] = []

    def fetch(settings, cam, rs, manual):
        asked.append(cam["id"])
        return jpeg((0, 0, 200))

    monkeypatch.setattr(cam_router, "_fetch_snapshot", fetch)
    assert c.get(f"{API}/reports/handover.pdf").status_code == 200
    assert sorted(asked) == sorted([ids["cam_on"], ids["cam_prov"]]), "a stale or missing picture is asked for - never of an offline camera"
    cams = {x["id"]: x for x in w["captured"]["model"]["cameras"]}
    assert cams[ids["cam_on"]]["snapshot"]["state"] == "fresh"
    assert cams[ids["cam_off"]]["snapshot"]["state"] == "stored" and cams[ids["cam_off"]]["snapshot"]["age_s"] >= 7000
    small = w["captured"]["pictures"][cams[ids["cam_on"]]["snapshot"]["ref"]]
    with Image.open(io.BytesIO(small)) as img:
        assert img.size[0] <= svc.SNAP_MAX[0] and img.size[1] <= svc.SNAP_MAX[1] and not img.info.get("exif")
    set_setting(db, "handover.refresh_snapshots", "false")
    put_picture(s, ids["cam_on"], jpeg(), age_s=7200)
    asked.clear()
    assert c.get(f"{API}/reports/handover.pdf").status_code == 200
    assert asked == [], "refresh off: the stored picture is used as it is"


def test_a_broken_stored_picture_is_no_picture(w):
    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"], b"not a jpeg at all")
    set_setting(db, "handover.refresh_snapshots", "false")
    assert c.get(f"{API}/reports/handover.pdf").status_code == 200
    assert next(x for x in w["captured"]["model"]["cameras"] if x["id"] == ids["cam_on"])["snapshot"] == {"state": "none"}


def test_serials_follow_the_copy_settings_and_addresses_only_when_switched_on(w, monkeypatch):
    c, db = w["c"], w["db"]
    seed(db)
    assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"serial": "FAKESERIAL0001", "warranty_until": "2028-12-31"}).status_code == 200
    c.get(f"{API}/reports/handover.pdf?copy=installer")
    m = w["captured"]["model"]
    assert m["options"]["serials"] is True and m["register"][0]["serial"] == "FAKESERIAL0001"
    assert "FAKESERIAL0001" in svc.html_of(m)
    c.get(f"{API}/reports/handover.pdf?copy=customer")
    m = w["captured"]["model"]
    assert m["options"]["serials"] is False and "serial" not in m["register"][0] and "FAKESERIAL0001" not in svc.html_of(m)
    assert "FAKESERIAL0001" not in json.dumps(m)
    set_setting(db, "handover.serial_installer", "false")
    c.get(f"{API}/reports/handover.pdf?copy=installer")
    assert "FAKESERIAL0001" not in json.dumps(w["captured"]["model"])
    monkeypatch.setattr(svc, "_address", lambda settings, rid: "192.0.2.10" if rid == "nvr-1" else None)
    c.get(f"{API}/reports/handover.pdf")
    assert all("address" not in r for r in w["captured"]["model"]["recorders"])
    set_setting(db, "handover.show_network", "true")
    c.get(f"{API}/reports/handover.pdf")
    m = w["captured"]["model"]
    assert next(r for r in m["recorders"] if r["id"] == "nvr-1")["address"] == "192.0.2.10" and "192.0.2.10" in svc.html_of(m)


def test_the_pdf_is_audited_without_private_values(w):
    c, db = w["c"], w["db"]
    seed(db)
    c.put(f"{API}/equipment-register/recorder/nvr-1", json={"serial": "FAKESERIAL0001"})
    r = c.get(f"{API}/reports/handover.pdf?copy=customer&lang=en")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert r.headers["cache-control"] == "private, no-store" and len(r.headers["x-report-digest"]) == 64
    assert 'filename="site-handover-' in r.headers["content-disposition"]
    rows = audit_rows(db, "reports.handover.pdf")
    assert len(rows) == 1
    d = json.loads(rows[0]["details_json"])
    assert d["copy"] == "customer" and d["lang"] == "en" and d["serials"] is False and d["cameras"] == 3
    assert "FAKESERIAL0001" not in rows[0]["details_json"]


def test_renderer_failures_answer_503_or_422_never_a_traceback(w):
    c, db = w["c"], w["db"]
    seed(db)
    for code, status in (("pdf_unavailable", 503), ("pdf_timeout", 503), ("pdf_page_limit", 422), ("pdf_too_large", 422)):
        def boom(model, pictures, code=code):
            raise hpdf.PdfError(code)

        hpdf.set_renderer(boom)
        r = c.get(f"{API}/reports/handover.pdf")
        assert r.status_code == status and "Traceback" not in r.text
        assert r.json()["code"] == code
    hpdf.set_renderer(None)


def test_the_summary_counts_what_the_pdf_will_hold(w):
    c, db = w["c"], w["db"]
    seed(db)
    body = c.get(f"{API}/reports/handover").json()
    assert body["counts"] == {"recorders": 2, "cameras": 3, "online": 1, "offline": 1, "unknown": 1, "disabled": 1, "stations": 0}
    assert body["copies"] == ["installer", "customer"] and body["can_generate"] and body["can_configure"]
    assert body["equipment"] == {"devices": 5, "recorded": 0, "warranty_soon": 0}
    assert body["settings"]["handover.serial_installer"] is True and body["settings"]["handover.serial_customer"] is False
    assert body["settings"]["handover.show_network"] is False


# ================================================================ the equipment register

def test_register_validation_and_unknown_devices(w):
    c, db = w["c"], w["db"]
    ids = seed(db)
    for bad in ({"installed_on": "2026-13-01"}, {"installed_on": "12/01/2026"}, {"warranty_until": "1999-01-01"},
                {"supplier_note": "x" * 201}, {"serial": "a\nb"}):
        r = c.put(f"{API}/equipment-register/camera/{ids['cam_on']}", json=bad)
        assert r.status_code == 422, (bad, r.text)
    r = c.put(f"{API}/equipment-register/camera/{ids['cam_on']}", json={"installed_on": "2026-12-01", "warranty_until": "2026-11-30"})
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["warranty_until"]
    assert c.put(f"{API}/equipment-register/camera/no-such-camera", json={"serial": "X"}).status_code == 404
    assert c.put(f"{API}/equipment-register/camera/{ids['cam_dis']}", json={"serial": "X"}).status_code == 404, "a disabled camera is not in the register"
    assert c.put(f"{API}/equipment-register/door/{ids['cam_on']}", json={"serial": "X"}).status_code == 422


def test_register_saves_audits_without_the_serial_and_forgets_an_empty_row(w):
    c, db = w["c"], w["db"]
    ids = seed(db)
    url = f"{API}/equipment-register/camera/{ids['cam_on']}"
    r = c.put(url, json={"installed_on": "2026-12-01", "warranty_until": "2028-11-30", "supplier_note": "חשבונית 1234 · ספק דוגמה", "serial": "FAKESERIAL0002"})
    assert r.status_code == 200, r.text
    dev = r.json()["device"]
    assert dev["installed_on"] == "2026-12-01" and dev["serial"] == "FAKESERIAL0002" and dev["warranty_days_left"] > 300
    assert sorted(r.json()["changed"]) == ["installed_on", "serial", "supplier_note", "warranty_until"]
    rows = audit_rows(db, "equipment_register.changed")
    assert len(rows) == 1 and "FAKESERIAL0002" not in rows[0]["details_json"]
    d = json.loads(rows[0]["details_json"])
    assert d["serial"] == "set" and d["installed_on"] == {"before": None, "after": "2026-12-01"}
    assert c.put(url, json={"installed_on": "2026-12-01", "warranty_until": "2028-11-30", "supplier_note": "חשבונית 1234 · ספק דוגמה", "serial": "FAKESERIAL0002"}).json()["changed"] == []
    assert len(audit_rows(db, "equipment_register.changed")) == 1, "no change, no row"
    assert c.put(url, json={}).json()["changed"] == ["installed_on", "warranty_until", "supplier_note", "serial"]
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM equipment_register").fetchone()[0] == 0
    assert json.loads(audit_rows(db, "equipment_register.changed")[-1]["details_json"])["serial"] == "cleared"


def test_the_register_lists_every_known_device_and_reaches_the_pdf(w):
    c, db = w["c"], w["db"]
    ids = seed(db)
    c.put(f"{API}/equipment-register/recorder/nvr-2", json={"installed_on": "2026-12-10", "supplier_note": "ספק"})
    body = c.get(f"{API}/equipment-register").json()
    kinds = [(d["kind"], d["device_id"]) for d in body["devices"]]
    assert kinds[:2] == [("recorder", "nvr-1"), ("recorder", "nvr-2")]
    assert ("camera", ids["cam_on"]) in kinds and ("camera", ids["cam_dis"]) not in kinds
    assert body["warranty_notice_days"] == 30 and len(body["today"]) == 10
    c.get(f"{API}/reports/handover.pdf")
    m = w["captured"]["model"]
    assert [r["device_id"] for r in m["register"]] == ["nvr-2"], "only devices with something recorded are printed"
    assert "10.12.2026" in svc.html_of(m)
    set_setting(db, "handover.include_register", "false")
    c.get(f"{API}/reports/handover.pdf")
    assert w["captured"]["model"]["register"] == [] and 'data-section="register"' not in svc.html_of(w["captured"]["model"])


def test_a_warranty_ending_soon_is_an_orange_health_warning(w):
    c, db = w["c"], w["db"]
    ids = seed(db)
    from smplwise.services import equipment_register

    with db.connection(mode="read") as conn:
        day = equipment_register.today(conn)
    c.put(f"{API}/equipment-register/camera/{ids['cam_on']}", json={"warranty_until": (day + dt.timedelta(days=10)).isoformat()})
    c.put(f"{API}/equipment-register/camera/{ids['cam_off']}", json={"warranty_until": (day - dt.timedelta(days=3)).isoformat()})
    health = c.get(f"{API}/health/report").json()
    check = next(x for x in health["checks"] if x["id"] == "warranty")
    assert check["status"] == "warn" and check["level"] == "warning" and check["meta"]["items"] == 1, "an ended warranty is not 'soon'"
    assert "כניסה ראשית" in check["detail"]
    assert c.get(f"{API}/reports/handover").json()["equipment"]["warranty_soon"] == 1
    set_setting(db, "handover.warranty_notice_days", "5")
    assert not any(x["id"] == "warranty" for x in c.get(f"{API}/health/report").json()["checks"])
    set_setting(db, "handover.warranty_notice_days", "0")
    assert not any(x["id"] == "warranty" for x in c.get(f"{API}/health/report").json()["checks"])


# ================================================================ the migration (self-healing in both upgrade orders)

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR


def _history(tmp_path, name: str, below: int, extra: dict[str, str]):
    folder = tmp_path / name
    folder.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < below:
            shutil.copy(f, folder / f.name)
    for target, content in extra.items():
        (folder / target).write_text(content, encoding="utf-8")
    return folder


def _has_table(database, name: str) -> bool:
    with database.connection(mode="read") as conn:
        return conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (name,)).fetchone() is not None


def test_migration_0235_a_database_that_recorded_0235_for_another_migration_still_gets_the_register(settings, tmp_path, monkeypatch):
    """RELEASE-2640-ALL renumbered the register to 0235 (RECORDING-PROOF-2640 took 0234). A database that recorded 235 for something
    else never runs the real 0235 - the start-up guard creates the table, once."""
    proof = (REAL_MIGRATIONS / "0234_recording_proof.sql").read_text(encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _history(tmp_path, "other", 234, {"0234_recording_proof.sql": proof,
                                                                                 "0235_other_branch.sql": "CREATE TABLE IF NOT EXISTS other_branch_235 (x TEXT);"}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 235
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert 235 not in database.migrate()
    assert not _has_table(database, "equipment_register")
    assert database.ensure_migration_objects() == ["equipment_register"]
    assert _has_table(database, "equipment_register") and _has_table(database, "other_branch_235") and _has_table(database, "recording_proof_days")
    assert database.ensure_migration_objects() == [], "idempotent"


def test_migration_the_register_pilot_numbering_0234_then_the_release(settings, tmp_path, monkeypatch):
    """A database that ran this row's pilot (234 = the register, the very file now numbered 0235): the release's 0234 (the recording
    proof) is recorded as done and never runs; 0235 (IF NOT EXISTS) runs harmlessly; the register keeps its rows; the start-up guard
    creates the recording proof's table that the pilot numbering skipped."""
    register = (REAL_MIGRATIONS / "0235_equipment_register.sql").read_text(encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _history(tmp_path, "pilot", 234, {"0234_equipment_register.sql": register}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 234
    with database.connection() as conn:
        conn.execute("INSERT INTO equipment_register(device_kind, device_id, serial, updated_at) VALUES ('recorder', 'nvr-1', 'FAKESERIAL0001', ?)", (now_iso(),))
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert [v for v in database.migrate() if v <= 235] == [235]
    assert not _has_table(database, "recording_proof_days")
    assert database.ensure_migration_objects() == ["recording_proof_days"], "the guard creates the recording proof's table the pilot skipped"
    assert database.ensure_migration_objects() == [], "idempotent"
    with database.connection(mode="read") as conn:
        assert conn.execute("SELECT serial FROM equipment_register").fetchone()[0] == "FAKESERIAL0001"


def test_migration_the_recording_proof_pilot_then_the_release(settings, tmp_path, monkeypatch):
    """A database that ran RECORDING-PROOF-2640's pilot (234 = the recording proof, unchanged): the release runs 0235, nothing to guard."""
    proof = (REAL_MIGRATIONS / "0234_recording_proof.sql").read_text(encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _history(tmp_path, "proof", 234, {"0234_recording_proof.sql": proof}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 234
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert [v for v in database.migrate() if v <= 235] == [235]
    assert database.ensure_migration_objects() == []
    assert _has_table(database, "equipment_register") and _has_table(database, "recording_proof_days")


def test_migration_0235_the_normal_history(settings):
    database = dbmod.Database(settings.db_path)
    applied = database.migrate()
    assert 234 in applied and 235 in applied
    assert database.ensure_migration_objects() == []
    assert _has_table(database, "equipment_register") and _has_table(database, "recording_proof_days")
    assert {"0234", "0235"} <= set(dbmod.GUARDED_MIGRATIONS)


# ================================================================ a real render

def test_a_real_fpdf2_pdf_with_hebrew_and_a_picture(w):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    c, db, s = w["c"], w["db"], w["settings"]
    ids = seed(db)
    put_picture(s, ids["cam_on"])
    c.put(f"{API}/equipment-register/recorder/nvr-1", json={"installed_on": "2026-12-01", "serial": "FAKESERIAL0001"})
    c.get(f"{API}/reports/handover.pdf?lang=he")
    pdf = eng.render_fpdf2(w["captured"]["model"], w["captured"]["pictures"])
    assert pdf.startswith(b"%PDF")
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    text = "".join(p.get_text() for p in doc)
    assert any("א" <= ch <= "ת" for ch in text), "Hebrew text must survive the render"
    assert "FAKESERIAL0001" in text and "2560x1440" in text
    assert sum(len(p.get_images()) for p in doc) >= 1, "the camera's picture is in the PDF"


def test_the_english_copy_draws_hebrew_names_in_unicode_bidi_order():
    """fpdf2's shaping engine put a number that ends a Hebrew name on the wrong side in an English line; the English copy reorders its
    lines itself (Unicode bidi rule L2, brackets mirrored inside a right-to-left run) and leaves pure English lines alone."""
    pytest.importorskip("fpdf")
    from smplwise.services.site_handover_engine import visual_ltr

    assert visual_ltr("Site: אבג 1 · Date") == "Site: 1 גבא · Date"
    assert visual_ltr("Site: אבג דהו · זחט 1 · Date") == "Site: 1 טחז · והד גבא · Date"
    assert visual_ltr("Site: אבג (2) דהו · Date") == "Site: והד (2) גבא · Date"
    assert visual_ltr("Recorder: מקליט ראשי · Channel 1") == "Recorder: ישאר טילקמ · Channel 1"
    assert visual_ltr("Main stream: H.265 · 2560x1440 (25 fps)") == "Main stream: H.265 · 2560x1440 (25 fps)"


def test_a_real_fpdf2_english_copy_with_hebrew_names(w):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    c, db = w["c"], w["db"]
    seed(db)
    c.get(f"{API}/reports/handover.pdf?lang=en&copy=customer")
    pdf = eng.render_fpdf2(w["captured"]["model"], w["captured"]["pictures"])
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    text = "".join(p.get_text() for p in doc)
    assert "Site handover report" in text and "Signatures" in text
    assert any("א" <= ch <= "ת" for ch in text), "the Hebrew names are drawn (from the Hebrew fallback font)"
