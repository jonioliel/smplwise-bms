"""HANDOVER-FIX-2641: the faults of the site handover report found on the released 2.64.0 (a read-only check in a real add-on).

1. REAL WeasyPrint renders (the engine of the add-on image), both languages and both copies, read back with pymupdf: no word of a camera
   card lies on a picture, label and value stand in reading order, a card never splits across pages (at whatever height it starts),
   "page X of Y" is one line - the same for the viewing report. Skipped only where WeasyPrint is not installed (a Windows PC); the
   runner and the gate have it.
2. Privacy, both copies: a hardware address inside a free-text name is never printed; a person's own device (phone, watch, vehicle) is
   never listed; a device that stands nowhere on the site is counted, never named.
3. Readiness: a site that never saved its time zone has a valid one; a connection nobody asked about now is not a failed one, and an
   answer that is at hand is judged as before.
4. Open issues: the English copy is English; the same fault on many devices is one issue; what does not fit is counted.

Fakes only: invented names, documentation hardware addresses (RFC 7042, 00:00:5E:00:53:xx)."""
from __future__ import annotations

import io
import json
import re

import pytest
from conftest import png_bytes, seed_tree
from fastapi.testclient import TestClient
from PIL import Image

from smplwise.db import Database, new_id, now_iso
from smplwise.services import media_reach, notify, readiness, recorder_health
from smplwise.services import site_handover as svc
from smplwise.services import site_handover_issues as sh
from smplwise.services import site_handover_pdf as hpdf
from smplwise.sysnote import note as sysnote

API = "/api/v1"
MM = 72 / 25.4
HEB = re.compile("[֐-׿]")
MAC = re.compile(r"00[:\-. ]?00[:\-. ]?5e", re.I)  # the documentation prefix in any of the spellings below
CAMS = 12


def jpeg(i: int) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (1280, 720), ((i * 37) % 200, 90, 160)).save(buf, format="JPEG", quality=80)
    return buf.getvalue()


@pytest.fixture()
def w(settings):
    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    got: dict = {}

    def fake(model, pictures):
        got["model"], got["pictures"] = model, pictures
        return b"%PDF-1.4 fake"

    hpdf.set_renderer(fake)
    yield {"c": c, "db": Database(settings.db_path), "settings": settings, "got": got}
    hpdf.set_renderer(None)


def put_setting(db: Database, key: str, value: str) -> None:
    with db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))


def model_of(w, *, lang: str = "he", copy: str = "installer") -> dict:
    r = w["c"].get(f"{API}/reports/handover.pdf?lang={lang}&copy={copy}")
    assert r.status_code == 200, r.text
    return w["got"]["model"]


def seed_cameras(w, monkeypatch, n: int = CAMS) -> None:
    """Two recorders (one with a Hebrew name), `n` cameras with a picture, every fact of a card filled; the last fact line of a card is
    its model (MODELnn), the first its name (CAMnn)."""
    at = now_iso()
    folder = w["settings"].data_dir / "snapshots"
    folder.mkdir(parents=True, exist_ok=True)
    own, stored = {}, {}
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at, vendor, enabled, sort_order) VALUES ('nvr-1', 'מקליט ראשי של בניין צפון', 'DS-FAKE', 'V4.0', ?, ?, 'hikvision', 1, 1)", (at, at))
        conn.execute("INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at, vendor, enabled, sort_order) VALUES ('nvr-2', 'Parking recorder', NULL, NULL, ?, ?, 'provision_isr', 1, 2)", (at, at))
        caps = json.dumps({"encoding": {"main": {"codec": "H.265", "resolution": "3840x2160", "fps": 25.0}, "sub": {"codec": "H.264", "resolution": "1280x720", "fps": 12.5}}})
        for i in range(1, n + 1):
            cid = new_id()
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, status, last_seen_at, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, 1, ?, ?, 'online', ?, ?, ?)", (cid, "nvr-1" if i % 3 else "nvr-2", i, f"כניסה צפונית (-{i}) CAM{i:02d}", i, caps, at, at, at))
            own[cid] = {"model": f"MODEL{i:02d}", "firmware": "V5.7.3", "make": None}
            stored[cid] = {"camera_id": cid, "bitrate_kbps": 4096, "retention_days": 14.0, "expiry": "14", "modes": ["CMR"], "_at": at}
            (folder / f"{cid}.jpg").write_bytes(jpeg(i))
    monkeypatch.setattr(svc, "onvif_descriptions", lambda conn: own)
    monkeypatch.setattr(svc, "_storage_entries", lambda: stored)


# ================================================================ 1. the real render

def weasy(html: str, pictures: dict[str, bytes]):
    """The PDF of `html` from the engine the add-on uses, opened for reading."""
    try:
        import weasyprint  # noqa: F401 - needs Pango: an OSError on a PC without it
    except (ImportError, OSError):
        pytest.skip("WeasyPrint is not installed here")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    return pymupdf.open(stream=eng.render_weasyprint(html, pictures), filetype="pdf")


def words(page) -> list[tuple[float, float, float, float, str]]:
    return [(x0, y0, x1, y1, t) for x0, y0, x1, y1, t, *_ in page.get_text("words")]


def camera_pictures(page) -> list:
    """The camera pictures of a page (the logo of the running band lies in the top margin)."""
    return [im["bbox"] for im in page.get_image_info() if im["bbox"][1] > 29 * MM]


def same_word(a: str, b: str) -> bool:
    """Right-to-left text may come back in either character order."""
    return a.strip("·:,.") in (b, b[::-1])


def page_number(page) -> list[tuple[float, float, float, float, str]]:
    """The words of the page number: in the bottom margin, in its 8 pt (the digest line beside it is smaller). One line, clear of the digest."""
    foot = [(line["bbox"], sp) for bl in page.get_text("dict")["blocks"] for line in bl.get("lines", []) for sp in line["spans"]
            if sp["bbox"][1] > page.rect.height - 18 * MM and sp["text"].strip()]
    number = [sp["bbox"] for _l, sp in foot if sp["size"] > 7.5]
    other = [sp["bbox"] for _l, sp in foot if sp["size"] <= 7.5]
    assert number and other
    x0, y0, x1, y1 = (f(b[i] for b in number) for i, f in ((0, min), (1, min), (2, max), (3, max)))
    assert y1 - y0 < 14, "the page number breaks over two lines"
    assert all(b[0] >= x1 + 2 * MM or b[2] <= x0 - 2 * MM for b in other), "the digest line touches the page number"
    return [x for x in words(page) if x[0] >= x0 - 1 and x[2] <= x1 + 1 and x[1] >= y0 - 2]


@pytest.mark.parametrize("copy", ["installer", "customer"])
@pytest.mark.parametrize("lang", ["he", "en"])
def test_a_real_render_keeps_every_camera_card_readable_and_whole(w, monkeypatch, lang, copy):
    seed_cameras(w, monkeypatch)
    m = model_of(w, lang=lang, copy=copy)
    doc = weasy(svc.html_of(m), w["got"]["pictures"])
    L = svc.LABELS[lang]
    covered, seen, cards = [], {}, 0
    for no, page in enumerate(doc):
        pics = camera_pictures(page)
        cards += len(pics)
        for x0, y0, x1, y1, text in words(page):
            for px0, py0, px1, py1 in pics:
                if min(x1, px1) - max(x0, px0) > 1 and min(y1, py1) - max(y0, py0) > 1:
                    covered.append((no + 1, text))
            for tag in ("CAM", "MODEL"):
                hit = re.search(rf"\b{tag}(\d\d)\b", text)
                if hit:
                    seen.setdefault((tag, hit.group(1)), []).append((no, x0, y0, x1, y1))
    assert covered == [], f"{len(covered)} words lie on a camera's picture"
    assert cards == CAMS, "every camera has its picture"
    for i in range(1, CAMS + 1):
        name, model = seen[("CAM", f"{i:02d}")], seen[("MODEL", f"{i:02d}")]
        assert len(name) == 1 and len(model) == 1, i
        page_no, mx0, my0, mx1, _y = model[0]
        assert name[0][0] == page_no, f"the card of camera {i} is split across pages"
        page = doc[page_no]
        pic = [p for p in camera_pictures(page) if p[1] - 4 <= name[0][2] <= p[3]]
        assert len(pic) == 1, f"the picture of camera {i} is not beside its name"
        # the label beside the model: right of the value in Hebrew, left of it in English, on the same line, and not wrapped
        label = [x for x in words(page) if same_word(x[4], L["model"]) and abs(x[1] - my0) < 2]
        assert len(label) == 1, (i, label)
        assert label[0][0] >= mx1 if lang == "he" else label[0][2] <= mx0, "label and value in reading order"
    for page in doc:  # a label of two words stays on one line
        first, second = L["last_seen"].split(" ", 1)
        top = min((p[1] for p in camera_pictures(page)), default=page.rect.height)  # below the recorders' table: its heading may wrap
        for x in [x for x in words(page) if same_word(x[4], second) and x[1] >= top]:
            assert any(same_word(y[4], first) and abs(y[1] - x[1]) < 1.5 for y in words(page)), "the label wrapped"


@pytest.mark.parametrize(("lang", "ago"), [("he", "מלפני"), ("en", "ago")])
def test_a_camera_card_never_leaves_its_last_line_on_the_next_page(w, monkeypatch, lang, ago):
    """The real report had a card whose "picture from ..." line alone stood on the next page. One card a page here, each starting 2 mm lower
    than the one before, so the page edge runs through the lower half of the card line by line."""
    seed_cameras(w, monkeypatch, 2)
    html = svc.html_of(model_of(w, lang=lang))
    first, second = (m.start() for m in re.finditer('<div class="cam"', html))
    card = html[first:second]
    steps = range(172, 212, 2)  # the page has 247 mm, a card about 60: from "it still fits" to "half of it would not" (under the page limit of a report)
    doc = weasy(html[:first] + "".join(f'<div style="break-before: page; height: {mm}mm"></div>{card}' for mm in steps) + html[second:], w["got"]["pictures"])
    split, cards, moved = [], 0, 0
    for no, page in enumerate(doc):
        text = [x[4] for x in words(page)]
        parts = (len(camera_pictures(page)), *(sum(bool(re.search(rf"\b{tag}\d\d\b", t)) for t in text) for tag in ("CAM", "MODEL")), sum(same_word(t, ago) for t in text))
        cards += parts[0]
        moved += parts[0] == 1 and min(p[1] for p in camera_pictures(page)) < 60 * MM
        if len(set(parts)) > 1:
            split.append((no + 1, parts))
    assert cards == len(steps) + 1 and moved > 5, "the sweep reaches the page edge"
    assert split == [], "a card (picture, name, model, age of the picture) is split across pages"


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_page_number_is_one_line_in_the_handover_report(w, monkeypatch, lang):
    seed_cameras(w, monkeypatch)
    doc = weasy(svc.html_of(model_of(w, lang=lang)), w["got"]["pictures"])
    assert len(doc) >= 3
    parts = re.split(r"\{n\}|\{total\}", svc.LABELS[lang]["page_of"])
    for no, page in enumerate(doc):
        line = [x[4] for x in page_number(page)]
        assert len(line) == 4 and str(len(doc)) in line and str(no + 1) in line, line
        assert all(any(same_word(x, p.strip()) for x in line) for p in parts[:2]), line


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_page_number_is_one_line_in_the_viewing_report(lang):
    from smplwise.services import viewing_report as vr
    from smplwise.services import viewing_report_doc as vdoc

    row = {"camera": "c1", "camera_kind": "camera", "camera_name": "לובי", "place": "קומה 1", "removed": False, "user": "דנה", "user_id": "u1", "remote": False,
           "inside_seconds": 60, "start": "2026-12-10T10:00:00Z", "end": "2026-12-10T10:01:00Z", "seconds": 60, "state": "closed", "kind": "live"}
    model = {"lang": lang, "period": {"from": "2026-12-01", "to": "2026-12-10", "zone": "Asia/Jerusalem", "clamped": False, "earliest": "2026-01-01",
                                      "retention_days": 365, "generated_at": "2026-12-10T12:00:00Z"},
             "filters": {"user": None, "camera": None, "area": None, "kinds": list(vr.KINDS)}, "filter_names": {},
             "totals": {k: 120 for k in ("sessions", "watch_seconds", "users", "cameras", "exports", "downloads", "refused")},
             "by_user": [], "by_camera": [], "lines": [dict(row) for _ in range(90)], "lines_total": 90, "digest": "0" * 64}
    doc = weasy(vdoc.html_of(model), {})
    assert len(doc) >= 2
    for no, page in enumerate(doc):
        assert "".join(x[4] for x in sorted(page_number(page))) == f"{no + 1}/{len(doc)}", "read from the left in both languages"


# ================================================================ 2. privacy

def entity(conn, entity_id: str, name: str, *, platform: str, area: str | None = None) -> None:
    at = now_iso()
    conn.execute("INSERT INTO ha_entities(entity_id, name, domain, platform, area_id, area_name, state, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'unavailable', ?, ?)",
                 (entity_id, name, entity_id.split(".")[0], platform, area, f"אזור {area}" if area else None, at, at))
    notify.emit_full(conn, notify.Signal("device.unavailable", "entity", entity_id, params={"name": name, "place": f"אזור {area}" if area else ""},
                                         place=f"אזור {area}" if area else None, origin={"entity_id": entity_id}))


SPELLINGS = ["00:00:5e:00:53:01", "00-00-5E-00-53-02", "00005e005303", "00005E005304", "0000.5e00.5305", "0x00005e0053000006", "00:00:5e:00:53:00:00:07"]


@pytest.mark.parametrize("text", SPELLINGS)
def test_a_hardware_address_in_any_spelling_is_masked(text):
    for shown in (text, f"relay-{text} Input 0", f"מפסק ({text})", f"a_{text}_b"):
        out = sh.mask_hardware(shown)
        assert not MAC.search(out) and text.lower() not in out.lower(), (shown, out)
    assert sh.mask_hardware(f"relay-{text} Input 0").startswith("relay-") and sh.mask_hardware(f"relay-{text} Input 0").endswith(" Input 0")


@pytest.mark.parametrize("text", ["חשבונית 202612140001", "DS-2CD2143G2-I", "V5.7.3 build 220315", "כניסה צפונית (-1)", "03-5551234", "14.12.2026 10:30",
                                  "2560x1440", "972500000000", "Relay-12", "face detection", "192.0.2.10:8000"])
def test_ordinary_text_is_not_masked(text):
    assert sh.mask_hardware(text) == text


@pytest.mark.parametrize("copy", ["installer", "customer"])
def test_no_hardware_address_in_any_name_of_either_copy(w, copy):
    c, db = w["c"], w["db"]
    at = now_iso()
    cid = new_id()
    with db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at, vendor, enabled, sort_order) VALUES ('nvr-1', 'NVR 00:00:5E:00:53:01', 'DS-FAKE', 'V4', ?, ?, 'hikvision', 1, 1)", (at, at))
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, status, last_seen_at, created_at, updated_at) "
                     "VALUES (?, 'nvr-1', 1, 'cam-00005e005302', 1, 1, '{}', 'online', ?, ?, ?)", (cid, at, at, at))
        entity(conn, "switch.relay_one", "relaypro2-00005e005303 Input 0", platform="shelly", area="a1")
        entity(conn, "switch.relay_two", "relaypro2-00005e005304 Input 1", platform="shelly", area="a2")
    put_setting(db, "handover.site_name", "אתר 00-00-5e-00-53-05")
    assert c.put(f"{API}/equipment-register/recorder/nvr-1", json={"installed_on": "2026-12-01", "supplier_note": "ספק, 0000.5e00.5306", "serial": "FAKESERIAL0001"}).status_code == 200
    for lang in ("he", "en"):
        m = model_of(w, lang=lang, copy=copy)
        html = svc.html_of(m)
        assert not MAC.search(re.sub(r"<[^>]+>", " ", html)), "the printed text"
        assert not MAC.search(json.dumps({k: v for k, v in m.items() if k != "digest"}, ensure_ascii=False)), "the fallback engine's model"
        assert "relaypro2-" in html and "cam-" in html, "the rest of the name stays"
        assert m["cameras"][0]["id"] == cid, "ids are not names"
        assert ("FAKESERIAL0001" in html) is (copy == "installer"), "the serial follows its own switch"


@pytest.mark.parametrize("copy", ["installer", "customer"])
def test_a_persons_own_devices_are_not_in_the_report(w, copy):
    db = w["db"]
    with db.connection() as conn:
        entity(conn, "sensor.dana_steps", "Dana Steps", platform="mobile_app")
        entity(conn, "sensor.dana_pace", "Dana Average Active Pace", platform="mobile_app", area="office")  # a phone given a room is still a phone
        entity(conn, "sensor.dana_car_name", "Dana car", platform="some_vehicle")                           # an integration nobody knows, standing nowhere
        entity(conn, "switch.lobby_light", "תאורת לובי", platform="shelly", area="lobby")
        entity(conn, "switch.stairs_light", "תאורת מדרגות", platform="shelly")                              # on the plan, without an area
    tree = seed_tree(w["c"])
    asset = w["c"].post(f"{API}/floors/{tree['floor2']}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    plan = w["c"].post(f"{API}/floors/{tree['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert w["c"].post(f"{API}/plan-versions/{plan['id']}/publish").status_code == 200
    put = w["c"].post(f"{API}/floors/{tree['floor2']}/anchors", json={"resource_type": "ha_entity", "resource_id": "switch.stairs_light", "x": 0.4, "y": 0.4})
    assert put.status_code == 201, put.text
    for lang in ("he", "en"):
        m = model_of(w, lang=lang, copy=copy)
        text = json.dumps(m, ensure_ascii=False) + svc.html_of(m)
        assert "Dana" not in text
        assert "תאורת לובי" in text and "תאורת מדרגות" in text, "the site's own devices stay"
        loose = [i for i in m["issues"] if i["kind"] == "unplaced"]
        assert len(loose) == 1 and loose[0]["count"] == 1, "a device that stands nowhere is counted, never named"
        assert svc.LABELS[lang]["personal_note"] in svc.html_of(m), "the document says what it leaves out"


# ================================================================ 3. readiness

def check_of(conn, settings, cid: str) -> dict:
    return next(x for x in readiness.evaluate(conn, settings)["checks"] if x["id"] == cid)


def test_a_site_that_never_saved_its_time_zone_has_a_valid_one(w):
    db, s = w["db"], w["settings"]
    with db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = 'time.zone'")
        got = check_of(conn, s, "time")
        assert got["status"] == "ok" and "Asia/Jerusalem" in got["summary"] and got["facts"][0]["value"] == "Asia/Jerusalem"
    put_setting(db, "time.zone", "Mars/Olympus")
    with db.connection() as conn:
        assert check_of(conn, s, "time")["status"] == "attention", "a stored name that is no zone is still a finding"


def _connections(conn, settings) -> dict:
    got = check_of(conn, settings, "integrations")
    return {**got, "by": {str(f["label"]): f for f in got["facts"]}}


@pytest.fixture()
def linked(settings, monkeypatch):
    """A recorder and a media server are set up; the platform sync and the bridge are fine, so only those two can lower the check."""
    import dataclasses

    from smplwise.services import health_report as hr

    monkeypatch.setattr(hr, "_ha_sync_check", lambda s: hr._check("ha_sync", "ha", "ok", ""))
    monkeypatch.setattr(hr, "_bridge_check", lambda c: hr._check("bridge", "bridge", "ok", ""))
    monkeypatch.setattr(readiness, "_doors_waiting", lambda c: None)
    for name in ("_probe_nvr", "_probe_go2rtc"):
        monkeypatch.setattr(hr, name, lambda s: pytest.fail("the readiness report never asks a device"))
    media_reach.REACH.reset()
    with recorder_health._LOCK:
        recorder_health.STORE.clear()
    yield dataclasses.replace(settings, nvr_host="nvr.test", nvr_user="arx", nvr_password="fake-pass", go2rtc_url="http://media.test:1984")
    media_reach.REACH.reset()
    with recorder_health._LOCK:
        recorder_health.STORE.clear()


def test_a_connection_nobody_asked_about_is_not_a_failed_one(w, linked):
    with w["db"].connection() as conn:
        got = _connections(conn, linked)
        assert got["status"] == "ok" and got["fraction"] == 1.0 and got["gain"] == 0, got
        assert "2 מתוך 2 חיבורים תקינים" in got["summary"] and "2 חיבורים לא נבדקו" in got["summary"], got["summary"]
        assert got["summary"].render("en") == "2 of 2 connections are OK. 2 were not checked now."
        assert [f["ok"] for f in got["facts"]].count(None) == 2 and [f["ok"] for f in got["facts"]].count(True) == 2


@pytest.mark.parametrize(("state", "status", "fraction", "summary"), [("ok", "ok", 1.0, "4 מתוך 4 חיבורים תקינים."), ("error", "attention", 0.5, "2 מתוך 4 חיבורים תקינים.")])
def test_an_answer_that_is_at_hand_still_counts(w, linked, monkeypatch, state, status, fraction, summary):
    """What the health report knows without asking (services/health_report.py, RECORDER-DOWN-2641) is judged as before."""
    from smplwise.services import health_report as hr

    monkeypatch.setattr(hr, "_device_checks", lambda *_a, **_k: [hr._check(i, i, state, "") for i in ("nvr", "go2rtc")])
    with w["db"].connection() as conn:
        got = _connections(conn, linked)
        assert (got["status"], got["fraction"], got["summary"]) == (status, fraction, summary), got


def test_a_missing_media_server_is_a_finding_without_asking_anybody(w, linked):
    import dataclasses

    with w["db"].connection() as conn:
        got = _connections(conn, dataclasses.replace(linked, go2rtc_url=None))
        assert got["status"] == "attention" and got["summary"].startswith("2 מתוך 3 חיבורים תקינים."), got["summary"]


# ================================================================ 4. the open issues

def proof(conn, i: int, *, recorder: str = "nvr-1", days: str = "6.8", detail=None) -> str:
    cid, at = new_id(), now_iso()
    conn.execute("INSERT OR IGNORE INTO recorders(id, name, created_at, vendor, enabled, sort_order) VALUES (?, ?, ?, 'hikvision', 1, 1)", (recorder, f"מקליט {recorder}", at))
    conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, status, last_seen_at, created_at, updated_at) "
                 "VALUES (?, ?, ?, ?, 1, ?, '{}', 'online', ?, ?, ?)", (cid, recorder, i, f"מצלמה {recorder} {i}", i, at, at, at))
    notify.emit_full(conn, notify.Signal("recording.proof", "camera", cid, params={"name": f"מצלמה {recorder} {i}", "detail": detail or sysnote("recproof.below", days=days, target=14)},
                                         dedupe_key=f"recording.proof:{cid}", link="#/system/storage"))
    return cid


def device_issues(m: dict) -> list[dict]:
    return [i for i in m["issues"] if i["kind"] != "readiness"]


def test_one_full_disk_is_one_issue_with_its_cameras(w):
    with w["db"].connection() as conn:
        for i in range(1, 17):
            proof(conn, i, days=("6.8", "7", "8")[i % 3])
        proof(conn, 1, recorder="nvr-2", days="3")
        conn.execute("UPDATE notifications SET first_at = '2026-12-14T10:00:00Z'")
    for lang, sentence, plural in (("he", "נשמרים 6.8-8 ימים מתוך 14 הנדרשים", "16 מצלמות"), ("en", "6.8-8 days kept of the 14 required", "16 cameras")):
        m = model_of(w, lang=lang)
        rows = device_issues(m)
        assert [r["count"] for r in rows] == [16, 1], "one issue per recorder and fault"
        assert sentence in rows[0]["detail"] and plural in rows[0]["detail"] and "מקליט nvr-1" in rows[0]["detail"], rows[0]["detail"]
        assert [n["name"] for n in rows[0]["names"]] == [f"מצלמה nvr-1 {i}" for i in range(1, 17)] and rows[0]["more"] == 0 and rows[0]["since"]
        html = svc.html_of(m)
        assert all(f"מצלמה nvr-1 {i}\u2069<" in html for i in range(1, 17)), "every camera is still named"


def test_faults_of_the_same_second_are_not_ordered_by_a_random_id(w):
    with w["db"].connection() as conn:
        for i in range(1, 5):
            proof(conn, i)
        proof(conn, 9, recorder="nvr-2")
        conn.execute("DELETE FROM notifications WHERE subject_id IN (SELECT id FROM cameras WHERE recorder_id = 'nvr-2')")
        conn.execute("UPDATE notifications SET first_at = '2026-12-14T10:00:00Z'")
        # the lowest id is the fault of a camera on its own recorder
        conn.execute("UPDATE cameras SET recorder_id = 'nvr-2' WHERE id = (SELECT subject_id FROM notifications WHERE subject_kind = 'camera' ORDER BY id LIMIT 1)")
    assert [r["count"] for r in device_issues(model_of(w))] == [3, 1], "the widest first"


def test_different_faults_of_one_kind_keep_their_own_words(w):
    with w["db"].connection() as conn:
        for i, (h, n) in enumerate(((2, 1), (5, 3), (9, 2)), 1):
            proof(conn, i, detail=sysnote("recproof.gap", day="13.12", longest=sysnote("recproof.hm", h=h, m=10), n=n))
        proof(conn, 9, detail=sysnote("recproof.nothing", day="13.12"))
    m = model_of(w, lang="en")
    rows = device_issues(m)
    assert sorted(r["count"] for r in rows) == [1, 3]
    gaps = next(r for r in rows if r["count"] == 3)
    assert len(gaps["names"]) == 3 and all("Recording gap on 13.12" in x["note"] for x in gaps["names"]) and any("9 h 10 min" in x["note"] for x in gaps["names"]), gaps


def test_the_english_copy_is_in_english(w):
    with w["db"].connection() as conn:
        entity(conn, "switch.lobby_light", "Lobby light", platform="shelly", area="lobby")
        proof(conn, 1)
        notify.emit_full(conn, notify.Signal("system.health", "system", "go2rtc", params={"name": sysnote("health.go2rtc")}))
    m = model_of(w, lang="en")
    for i in device_issues(m):
        text = f'{i["title"]} {i["detail"]}'.replace("מצלמה nvr-1 1", "").replace("אזור lobby", "")  # names are data
        assert not HEB.search(text), text
    titles = {i["title"] for i in device_issues(m)}
    assert {"Device unavailable", "Recording proof"} <= titles
    assert any("Lobby light is unavailable" in i["detail"] for i in device_issues(m))
    he = model_of(w, lang="he")
    assert {"התקן לא זמין", "הוכחת הקלטה"} <= {i["title"] for i in device_issues(he)}


@pytest.mark.parametrize("lang", ["he", "en"])
def test_what_does_not_fit_is_counted(w, monkeypatch, lang):
    with w["db"].connection() as conn:
        for i in range(1, 8):
            proof(conn, 1, recorder=f"nvr-{i}")
    whole = model_of(w, lang=lang)
    total = len(whole["issues"])
    assert whole["issues_hidden"] == 0 and whole["counts"]["issues"] == total and total > 7
    assert svc.LABELS[lang]["more_issues"].split("{n}")[1] not in svc.html_of(whole)
    monkeypatch.setattr(svc, "MAX_ISSUES", total - 3)
    m = model_of(w, lang=lang)
    assert len(m["issues"]) == total - 3 and m["issues_hidden"] == 3
    assert m["counts"]["issues"] == total, "the count is of all of them, shown or not"
    assert svc.LABELS[lang]["more_issues"].format(n=3) in svc.html_of(m)
    assert w["c"].get(f"{API}/reports/handover").json()["issues"] == total, "the screen's count is the same one"


def test_a_long_list_of_names_is_cut_with_its_count(w):
    with w["db"].connection() as conn:
        for i in range(1, sh.MAX_NAMES + 6):
            proof(conn, i)
    m = model_of(w)
    row = device_issues(m)[0]
    assert row["count"] == sh.MAX_NAMES + 5 and len(row["names"]) == sh.MAX_NAMES and row["more"] == 5
    assert svc.LABELS["he"]["and_more"].format(n=5) in svc.html_of(m) and svc.LABELS["he"]["and_more"].format(n=5) in sh.issue_text(row, "he")


def test_the_fallback_engine_prints_the_same_issues(w):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    with w["db"].connection() as conn:
        for i in range(1, 17):
            proof(conn, i)
        entity(conn, "sensor.dana_steps", "Dana Steps", platform="mobile_app")
    m = {**model_of(w, lang="en"), "issues_hidden": 2}
    text = " ".join(p.get_text() for p in pymupdf.open(stream=eng.render_fpdf2(m, {}), filetype="pdf"))
    flat = " ".join(text.split())
    assert "16 cameras" in flat and "Dana" not in flat
    assert svc.LABELS["en"]["more_issues"].format(n=2) in flat and svc.LABELS["en"]["personal_note"] in flat


def test_the_fallback_engine_keeps_a_hebrew_name_apart_from_the_numbers_beside_it(w):
    """The English copy of the fallback engine: "16 cameras · <Hebrew recorder> · 6.8-8 days" drew the numbers on the wrong side of the name;
    a camera name too long for its card ran off the page."""
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    assert eng.visual_ltr("3 cameras · \u2068מקליט 1\u2069 · 6.8-8 days") == "3 cameras · 1 טילקמ · 6.8-8 days"
    assert eng.rtl_value("\u2068לובי\u2069 · 2") == "לובי · 2"
    cid = new_id()
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at, vendor, enabled, sort_order) VALUES ('nvr-1', 'מקליט 1', ?, 'hikvision', 1, 1)", (now_iso(),))
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, created_at, updated_at) VALUES (?, 'nvr-1', 1, ?, 1, 1, '{}', ?, ?)",
                     (cid, "Camera " + "very long name " * 12, now_iso(), now_iso()))
    for lang in ("he", "en"):
        for page in pymupdf.open(stream=eng.render_fpdf2(model_of(w, lang=lang), {}), filetype="pdf"):
            assert all(x[0] >= 8 * MM and x[2] <= page.rect.width - 8 * MM for x in words(page)), lang


def test_a_makers_build_number_is_not_a_hardware_address():
    """Lead review: Provision firmware carries 12 characters that look like an address; the report printed "1.4.12.….N0W"."""
    from smplwise.services.site_handover_issues import mask_names

    row = {"name": "Relay 00005E005301", "model": "NVR12-32800FAN(1U)", "firmware": "1.4.12.79765B250627.N0W.U2(32A820)"}
    got = mask_names({"recorders": [row]})["recorders"][0]
    assert got["firmware"] == row["firmware"] and got["model"] == row["model"]
    assert got["name"] == "Relay …"
    assert mask_names({"firmware": "V1 00:00:5E:00:53:01"})["firmware"] == "V1 …"
