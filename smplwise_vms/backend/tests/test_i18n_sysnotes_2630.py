"""I18N-SYSNOTES-2630: system notes - the texts the server writes itself beside a stored record and later shows to people - follow the
reader's interface language (`ui.lang`). A Hebrew reader and every stored row keep the old bytes: each note is a `Msg` of the `note`
catalogue (smplwise/sysnote_text.py) whose value IS the old Hebrew; the row keeps that Hebrew where it always did and its key + params
beside it (nvr_changes.note_i18n, plan_versions.notes_i18n, case_items.note_i18n, ticket_events.data_json.note_i18n, a notification's
params `_i18n.keys`). A row written before is matched against the catalogue; anything else is shown as stored."""
from __future__ import annotations

import importlib.util
import json
import re
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from smplwise import sysnote
from smplwise.db import Database
from smplwise.i18n import CATALOGUE, Cat, Msg, localize
from smplwise.sysnote import note

REPO = Path(__file__).resolve().parents[3]
API = "/api/v1"
HEB = re.compile("[֐-׿]")
SLOT = re.compile(r"\{(\w+)\}")


def english(c: TestClient, headers: dict[str, str] | None = None) -> None:
    r = c.put(f"{API}/me/prefs", json={"ui.lang": "en"}, headers=headers or {})
    assert r.status_code == 200 and r.json()["prefs"]["ui.lang"] == "en", r.text


# ---------------------------------------------------------------- the catalogue


def test_every_note_has_english_with_the_same_slots():
    keys = [k for k in CATALOGUE if k.startswith("note.")]
    assert len(keys) >= 120
    for key in keys:
        entry = CATALOGUE[key]
        assert entry["en"].strip() and not HEB.search(entry["en"]), key
        assert sorted(SLOT.findall(entry["he"])) == sorted(SLOT.findall(entry["en"])), key


def test_the_notes_keep_the_old_hebrew_bytes():
    from smplwise.services import nvr_write, offbox_runtime, recorder_health

    # the f-strings / literals the producers wrote before (smplwise/sysnote_text.py names the producer of each)
    parts = ["רשת", f"רגישות {40}", "הפעלה"]
    assert note("nvr.motion", parts=sysnote.notes_join(" + ", [note("nvr.part.grid"), note("nvr.part.sensitivity", value=40), note("nvr.part.enabled")])) \
        == "זיהוי תנועה: " + " + ".join(parts)
    assert note("nvr.notify_on") == "הפעלת" + " Notify Surveillance Center" and note("nvr.notify_off") == "כיבוי" + " Notify Surveillance Center"
    for code, label in nvr_write.TYPE_LABEL.items():
        assert note(f"nvr.type.{code}") == label, code
        assert note("nvr.arming", type=note(f"nvr.type.{code}"), count=3) == f"לוח זימון {label}: {3} טווחים"
    assert note("nvr.record_schedule", parts=sysnote.notes_join(" + ", [note("nvr.part.week"), note("nvr.part.schedule_on")])) == "לוח הקלטה: " + " + ".join(["לוח שבועי", "לוח פעיל"])
    assert note("nvr.enable_refused", note=note("nvr.smart_line", count=2)) == "חציית קו: 2 קווים" + " (ההפעלה נדחתה)"
    assert note("nvr.clock_mode", mode="NTP") == f"מצב שעון: {'NTP'}" and note("nvr.ntp", host="pool.ntp.org") == f"שרת NTP: {'pool.ntp.org'}"
    assert note("nvr.channel_name", channel=3, name="כניסה") == f"שם ערוץ {3}: {'כניסה'}"
    assert note("nvr.outcome_unknown", note=note("nvr.output_failed")) == f"{'הפעלת יציאה'} - לא ידוע, לבדוק"
    assert note("nvr.smart_test", kind="short") == f"בדיקת SMART {'short'}" and note("nvr.restart_done") == "הפעלה מחדש של ה־NVR"
    assert note("nvr.rollback", id="abc") == f"החזר של {'abc'}" and note("nvr.camera_restart", channel=4) == f"הפעלה מחדש של מצלמה בערוץ {4}"
    assert note("ticket.intake_review") == "נפתחה מפנייה בטקסט חופשי (וואטסאפ) - לבדיקה"
    assert note("ticket.scenario_source", name="ערב", identity="svc-1", text="x\ny") == f"נפתח על ידי התרחיש \"{'ערב'}\" (זהות שירות {'svc-1'}).\n{'x' + chr(10) + 'y'}"
    assert note("plan.restored", at="2026-12-01T10:00:00Z") == f"שחזור של גרסה שפורסמה ב־{'2026-12-01T10:00:00Z'}"
    assert note("geometry.dropped", count=3) == f"{3} פריטים שמחוץ לחיתוך החדש הושמטו." and note("geometry.dropped_one") == "פריט אחד שמחוץ לחיתוך החדש הושמט."
    # the health and recorder texts inside a notification
    assert recorder_health._error_note("source_forbidden") == recorder_health.NOTIFY_DETAIL["source_forbidden"]
    for code in ("source_unavailable", "source_timeout", "deadline_exceeded", "tls_pin_mismatch", "tls_pin_missing", "vendor_not_supported",
                 "recorder_unavailable", None, "anything"):
        assert recorder_health._error_note(code) == recorder_health.error_text(code), code
    for state, text in recorder_health.DISK_TEXT.items():
        assert recorder_health._disk_note("1", state) == ("אין דיסק במקליט" if state == "missing" else f"דיסק {'1'}: {text}"), state
    assert recorder_health._disk_note("2", "weird") == f"דיסק {'2'}: {'weird'}", "an unknown state is data"
    assert note("recorder.latency", ms=812) == f"זמן תגובה {812} מ״ש" and note("recorder.fill_days", days=4.5) == f"יתמלא בעוד כ־{4.5} ימים"
    assert note("recorder.clock_ahead", seconds=7) == f"{'מקדים'} ב־{7} שניות" and note("recorder.clock_behind", seconds=7) == f"{'מאחר'} ב־{7} שניות"
    assert note("recorder.not_recording", minutes=10) == f"לא מקליט יותר מ־{10} דקות" and note("recorder.cert_days", days=9) == f"פגה בעוד {9} ימים"
    old_reasons = {"auth_failed": "הפרטים לכניסה נדחו", "remote_error": "תשובה לא צפויה מהיעד", "gdrive_client_type": "סוג הלקוח ב־Google שגוי (צריך TVs and Limited Input devices)"}
    assert len(offbox_runtime.REASON_HE) == 22 and all(offbox_runtime.REASON_HE[k] == v for k, v in old_reasons.items())


def test_the_video_services_suffix_keeps_its_hebrew(monkeypatch):
    from smplwise.services import notify_sources, video_services

    monkeypatch.setattr(video_services, "cached", lambda: {"candidates": [{"name": "go2rtc", "state": "started"}, {"name": "frigate", "state": "zzz"}]})
    got = video_services.notice_suffix()
    assert got == " · שירותי וידאו שנמצאו: " + ", ".join(["go2rtc (פועל)", "frigate (מצב לא ידוע)"]) + " — אפשר לבחור בהגדרות › וידאו ומדיה › שירות וידאו"
    assert got.render("en") == " · video services found: go2rtc (running), frigate (state unknown) - you can choose one in Settings › Video and media › Video service"
    monkeypatch.setattr(video_services, "cached", lambda: None)
    assert video_services.notice_suffix() == ""
    assert notify_sources.HEALTH_ITEMS["nvr_push"] == "לא מתקבלים אירועים מהמקליט" and isinstance(notify_sources.HEALTH_ITEMS["nvr_push"], Msg)


# ---------------------------------------------------------------- the stored form and the fallback


def test_pack_restore_and_the_guard():
    m = note("nvr.osd", parts=sysnotes_parts())
    packed = sysnote.dumps(m)
    assert packed and json.loads(packed)["k"] == "note.nvr.osd"
    back = sysnote.restore(str(m), packed)
    assert isinstance(back, Msg) and back == m and back.render("en") == "OSD: name + date and time"
    assert sysnote.restore("נערך בידי אדם", packed) == "נערך בידי אדם", "a stored text the key does not give is shown as stored"
    assert sysnote.restore(str(m), '{"k":"note.gone","p":{}}') == m, "an unknown key falls back to the catalogue match"
    assert sysnote.restore("טקסט חופשי", '{"k":"note.gone","p":{}}') == "טקסט חופשי"
    assert sysnote.dumps("טקסט") is None and sysnote.plain(m).__class__ is str
    c = Cat(note("case.route_origin"), " · ", "הערה של המפעיל")
    assert sysnote.restore(str(c), sysnote.dumps(c)).render("en") == "The starting point of the proposed route · הערה של המפעיל"


def sysnotes_parts():
    return sysnote.notes_join(" + ", [note("nvr.part.name"), note("nvr.part.datetime")])


def test_the_fallback_matches_old_rows_only_exactly_and_only_in_the_named_family():
    assert sysnote.match("החזר של 01HXYZ", ("nvr",)).render("en") == "Undo of 01HXYZ"
    assert sysnote.match("זיהוי תנועה: רשת + רגישות 60", ("nvr",)).render("en") == "Motion detection: grid + sensitivity 60"
    assert sysnote.match("חציית קו: 2 קווים (ההפעלה נדחתה)", ("nvr",)).render("en") == "Line crossing: 2 lines (turning it on was refused)"
    assert sysnote.match("מסכת פרטיות: פעילה · 2 אזורים", ("nvr",)).render("en") == "Privacy mask: on · 2 areas"
    assert sysnote.match("שם ערוץ 3: כניסה ראשית", ("nvr",)).render("en") == "Channel 3 name: כניסה ראשית", "the name is data"
    assert sysnote.match("החזר של 01HXYZ", ("ticket",)) is None, "another family"
    assert sysnote.match("נמוכה", ("health",)) is None and sysnote.match("נמוכה", ("sensor",)).render("en") == "low"
    assert sysnote.match("משהו שאדם כתב") is None and sysnote.match("החזר של") is None
    assert sysnote.match("x (y)") is None, "a template with almost no fixed text never explains a whole stored text"
    assert sysnote.shown("החזר של 9", None, "he", ("nvr",)) == "החזר של 9" and sysnote.shown("החזר של 9", None, "en", ("nvr",)) == "Undo of 9"


# ---------------------------------------------------------------- the migration


def test_the_migration_adds_the_three_columns(client: TestClient, settings):
    client.get(f"{API}/me")
    with Database(settings.db_path).connection(mode="read") as conn:
        for table, col in (("nvr_changes", "note_i18n"), ("plan_versions", "notes_i18n"), ("case_items", "note_i18n")):
            assert col in {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}, table


# ---------------------------------------------------------------- the NVR change log


def test_the_nvr_change_log_in_the_readers_language(client: TestClient, settings):
    from smplwise.db import new_id, now_iso
    from smplwise.services import nvr_write

    client.get(f"{API}/me")
    with Database(settings.db_path).connection() as conn:
        new = nvr_write._record(conn, None, kind="time", permission="nvr.config.time", target="time", path="/ISAPI/System/time/ntpServers",
                                before=None, after=None, status="applied", note=note("nvr.ntp", host="pool.ntp.org"))
        row = conn.execute("SELECT note, note_i18n FROM nvr_changes WHERE id = ?", (new["id"],)).fetchone()
        assert row["note"] == "שרת NTP: pool.ntp.org" and type(row["note"]) is str and json.loads(row["note_i18n"])["k"] == "note.nvr.ntp"
        for text in ("החזר של old-1", "שינוי שנכתב ידנית"):  # a row written before (no key) and a text no note explains
            conn.execute("INSERT INTO nvr_changes(id, kind, permission, target, path, status, note, created_at) VALUES (?,?,?,?,?,?,?,?)",
                         (new_id(), "time", "nvr.config.time", "time", "/x", "applied", text, now_iso()))
    he = client.get(f"{API}/nvr/changes").json()["changes"]
    assert sorted(c["note"] for c in he) == sorted(["שרת NTP: pool.ntp.org", "החזר של old-1", "שינוי שנכתב ידנית"])
    assert all("note_i18n" not in c for c in he)
    assert client.get(f"{API}/nvr/changes/{new['id']}").json()["note"] == "שרת NTP: pool.ntp.org"
    english(client)
    en = client.get(f"{API}/nvr/changes").json()["changes"]
    assert sorted(c["note"] for c in en) == sorted(["NTP server: pool.ntp.org", "Undo of old-1", "שינוי שנכתב ידנית"])
    detail = client.get(f"{API}/nvr/changes/{new['id']}").json()
    assert detail["note"] == "NTP server: pool.ntp.org" and "note_i18n" not in detail


# ---------------------------------------------------------------- tickets


@pytest.fixture()
def w(settings):
    from tickets_world import build

    return build(settings)


def _tick(w):
    from smplwise.services.tickets import rule_engine

    return rule_engine.tick(Database(w.settings.db_path), force=True)


def _rule_ticket(w):
    with Database(w.settings.db_path).connection(mode="read") as conn:
        return dict(conn.execute("SELECT * FROM tickets WHERE origin = 'rule'").fetchone())


def test_ticket_system_notes_in_the_readers_language(w):
    from smplwise.services import notify
    from smplwise.services.tickets import store
    from tickets_world import API as TAPI, MAINT

    rev = w.c.get(f"{TAPI}/tickets/rules", headers=w.h("joni")).json()["revision"]
    rule = {"name": "דליפה לאחזקה", "enabled": True, "source": "sensor.leak", "subject_id": "", "hold_min": 0, "department_id": MAINT, "priority_id": None,
            "category_id": None, "title": "{alert} - {place}", "description": "{details}", "on_clear": "comment", "daily_limit": None}
    r = w.c.put(f"{TAPI}/tickets/rules", json={"revision": rev, "enabled": True, "daily_limit_default": 20, "rules": [rule]}, headers=w.h("joni"))
    assert r.status_code == 200, r.text
    db = Database(w.settings.db_path)
    with db.connection() as conn:
        notify.emit_full(conn, notify.Signal("sensor.leak", "entity", "binary_sensor.leak_1", params={"name": "חיישן מים", "place": "קומה 1"}))
    assert _tick(w)["created"] == 1
    t = _rule_ticket(w)
    with db.connection() as conn:
        [src] = [dict(e) for e in store.events(conn, t["id"]) if e["kind"] == "note"]
        assert src["body"].startswith('נפתח אוטומטית מהכלל "דליפה לאחזקה".') and "מקום: קומה 1" in src["body"], "the stored Hebrew as before"
        assert json.loads(src["data_json"])["note_i18n"]["engine"] == ["source"]
        # a row written before (no key) and a note a person typed
        store.insert_event(conn, t["id"], "note", actor_kind="system", actor_name="מערכת", via="system", body="תזכורת נוספת מתוכנית האחזקה.", data={})
        store.insert_event(conn, t["id"], "note", actor_kind="user", actor_name="joni", via="app", body="תזכורת נוספת מתוכנית האחזקה.", data={})
        notify.emit_full(conn, notify.Signal("sensor.leak", "entity", "binary_sensor.leak_1", resolve=True))
    assert _tick(w)["cleared"] == 1

    def bodies(user: str = "joni") -> list[str]:
        r = w.c.get(f"{TAPI}/tickets/{t['id']}/timeline", headers=w.h(user))
        assert r.status_code == 200, r.text
        return [i["body"] for i in r.json()["items"] if i["kind"] == "note"]

    he = bodies()
    assert any(b.startswith("נפתח אוטומטית מהכלל") for b in he) and any(b.startswith("ההתראה הסתיימה") for b in he)
    english(w.c, w.h("joni"))
    en = bodies()
    src_en = next(b for b in en if b.startswith("Opened automatically by the rule"))
    assert src_en.startswith('Opened automatically by the rule "דליפה לאחזקה".') and "Place: קומה 1" in src_en, "the rule's name and the place are data"
    assert "The alert ended: " in "\n".join(en)
    assert en.count("Another reminder from the maintenance plan.") == 1, "the old system row is matched; the person's note is not"
    assert en.count("תזכורת נוספת מתוכנית האחזקה.") == 1
    detail = w.c.get(f"{TAPI}/tickets/{t['id']}", headers=w.h("joni")).json()
    assert any((e["body"] or "").startswith("Opened automatically by the rule") for e in detail["events"])
    assert all("note_i18n" not in e["data"] for e in detail["events"]), "the stored form is internal"
    assert any((b or "").startswith("נפתח אוטומטית מהכלל") for b in bodies("mona")), "another reader keeps Hebrew"


def test_a_ticket_note_whose_module_name_changed_since_is_shown_as_stored(w, settings):
    from smplwise.services.tickets import rule_engine, sysnotes

    with Database(settings.db_path).connection() as conn:
        packed = sysnotes.packed_engine(["clear", "closed"], {"alert": "דליפה"})
        stored = rule_engine._fill(conn, rule_engine.CLEAR_NOTE + rule_engine.CLOSED_NOTE, {"alert": "דליפה"})
        ev = {"body": stored, "actor_kind": "system"}
        got = sysnotes.body_in(conn, ev, {"note_i18n": packed}, "en")
        assert got.startswith("The alert ended: דליפה.") and "was closed automatically" in got
        assert sysnotes.body_in(conn, ev, {"note_i18n": packed}, "he") == stored
        assert sysnotes.body_in(conn, {**ev, "body": stored + "x"}, {"note_i18n": packed}, "en") == stored + "x"
        assert sysnotes.body_in(conn, ev, {"note_i18n": {"engine": ["nope"], "values": {}}}, "en") == stored


# ---------------------------------------------------------------- plans and cases


def _row(**cols) -> sqlite3.Row:
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    names = list(cols)
    db.execute(f"CREATE TABLE t ({', '.join(names)})")
    db.execute(f"INSERT INTO t VALUES ({', '.join('?' * len(names))})", list(cols.values()))
    return db.execute("SELECT * FROM t").fetchone()


def test_a_restored_plan_versions_note_and_the_route_case_notes():
    from smplwise.routers import cases, plans

    m = note("plan.restored", at="2026-12-01T10:00:00Z")
    base = dict(id="v1", floor_id="f", asset_id="a", page=1, rotation=0, crop_json=None, width_px=1, height_px=1, scale_m_per_px=None, status="published",
                revision=1, calibration_json=None, created_at="x", published_at="x", archived_at=None, created_by=None, published_by=None,
                render_mode="source", stylized_path=None)
    keyed = plans.version_row(_row(**base, notes=str(m), notes_i18n=sysnote.dumps(m)))
    old = plans.version_row(_row(**base, notes=str(m), notes_i18n=None))
    typed = plans.version_row(_row(**base, notes="גרסה מהקבלן", notes_i18n=None))
    assert keyed["notes"] == old["notes"] == "שחזור של גרסה שפורסמה ב־2026-12-01T10:00:00Z"
    assert localize(keyed, "en")["notes"] == localize(old, "en")["notes"] == "Restore of the version published on 2026-12-01T10:00:00Z"
    assert localize(typed, "en")["notes"] == "גרסה מהקבלן"

    same = {"relation": "same_zone", "relation_label": "אותו חדר"}
    via = {"relation": "via_connector", "relation_label": "מדרגות ↑ קומה 2", "via": {"kind": "stairs", "floor_name": "קומה 2"}}
    odd = {"relation": "via_connector", "relation_label": "סולם חבלים ↓ גג", "via": {"kind": "rope", "floor_name": "גג"}}
    assert cases._relation_word(same).render("en") == "same room"
    assert cases._relation_word(via) == "מדרגות ↑ קומה 2" and cases._relation_word(via).render("en") == "stairs ↑ קומה 2"
    assert cases._relation_word(odd) == "סולם חבלים ↓ גג" and not isinstance(cases._relation_word(odd), Msg), "unknown: the label as data"
    hyp = note("case.route_hypothesis", relation=cases._relation_word(same), camera="לובי")
    assert hyp == "השערת מסלול · אותו חדר · מלובי — לא זיהוי של אותו אדם או רכב"
    item = _row(note=str(hyp), note_i18n=sysnote.dumps(hyp))
    assert localize(cases._note_of(item), "en") == "Route hypothesis · same room · from לובי - not an identification of the same person or vehicle"
    assert localize(cases._note_of(_row(note=str(hyp), note_i18n=None)), "en").startswith("Route hypothesis · same room"), "a row written before"
    assert cases._note_of(_row(note="הערה שלי", note_i18n=None)) == "הערה שלי"


# ---------------------------------------------------------------- notifications (the health texts in the bell)


def _stored(source: str, params: dict) -> dict:
    from smplwise.services import notify, notify_policy

    p = notify._note_params(dict(params))
    title, body = notify_policy.render(source, p)
    json.dumps(p)  # what the row stores
    return {"id": "n1", "source": source, "params": json.loads(json.dumps(p, ensure_ascii=False)), "title": title, "body": body}


def test_notification_note_params_in_the_readers_language():
    from smplwise.services import notify_delivery_lang as dl
    from smplwise.services import notify_sources, recorder_health

    n = _stored("system.health", {"name": notify_sources.HEALTH_ITEMS["discovery"]})
    assert n["params"]["name"] == "גילוי המצלמות נכשל" and n["params"]["_i18n"]["keys"]["name"]["k"] == "note.health.discovery"
    assert n["body"] == "גילוי המצלמות נכשל." and dl.note_in(n, "he") is n
    assert dl.note_in(n, "en")["body"] == "Camera discovery failed."
    old = _stored("system.health", {"name": "גילוי המצלמות נכשל"})
    assert "_i18n" not in old["params"] and dl.note_in(old, "en")["body"] == "Camera discovery failed.", "a row written before: matched"
    disk = _stored("recorder.disk", {"name": "NVR ראשי", "detail": recorder_health._disk_note("1", "error")})
    assert disk["body"] == "NVR ראשי: דיסק 1: תקלה." and dl.note_in(disk, "en")["body"] == "NVR ראשי: Disk 1: fault."
    battery = _stored("device.battery_low", {"name": "חיישן דלת", "level": note("sensor.battery_low")})
    assert dl.note_in(battery, "en")["body"] == "חיישן דלת: low."
    pct = _stored("device.battery_low", {"name": "חיישן דלת", "level": "12%"})
    assert dl.note_in(pct, "en")["body"] == "חיישן דלת: 12%."
    # a later fold keeps the key of a param that is still the note, and a param replaced by plain text is shown as written
    from smplwise.services import notify

    folded = notify._note_params({**disk["params"], "detail": "טקסט אחר"})
    assert folded["_i18n"]["keys"]["detail"]["k"] == "note.recorder.disk"
    from smplwise.services import notify_policy

    assert "טקסט אחר" in notify_policy.render("recorder.disk", folded, "en")[1]


# ---------------------------------------------------------------- I18N-SYSNOTES-2631: a door opening's answer


def test_the_door_answer_notes_keep_their_hebrew_and_have_english():
    from smplwise.services import intercom_sync

    old = {  # the literals of AKUVOX-UNLOCK-2621 (services/intercom_sync.RELEASE_NOTES) and of the devices tile's answer
        "received": "WisKey קיבל את הפקודה. זה אינו אישור שהדלת נפתחה בפועל.",
        "accepted": "הפקודה התקבלה בעמדה. זה אינו אישור שהדלת נפתחה בפועל.",
        "completed": "הפקודה התקבלה בעמדה והושלמה: מצב הממסר נקרא לפני הפעימה ואחריה, והממסר חזר למצבו ההתחלתי. זה אינו אישור שהדלת נפתחה בפועל.",
        # REVIEW-FIXES-2631 M1 (a catalogue note from the start; no older literal)
        "relay_not_restored": "הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה: בדקו שהדלת נעולה. זה אינו אישור שהדלת נפתחה בפועל.",
    }
    assert set(intercom_sync.RELEASE_NOTES) == set(old)
    for level, text in old.items():
        m = intercom_sync.RELEASE_NOTES[level]
        assert isinstance(m, Msg) and m == text and m.render("he") == text and type(m.render("he")) is str, level
        en = m.render("en")
        assert en.endswith("This is not a confirmation that the door actually opened.") and en.count("opened") == 1, en
    assert intercom_sync.RELEASE_NOTES["completed"].render("en").startswith("The station accepted the command and it completed")
    assert intercom_sync.RELEASE_NOTES["relay_not_restored"].render("en").startswith("The station accepted the command, but the relay did not read back at rest")
    assert intercom_sync.release_note({"accepted": True}).render("en").startswith("The station accepted the command.")
    assert note("door.tile_sent") == "נשלח. זה אינו אישור שהדלת נפתחה בפועל." and note("door.tile_sent").render("en").startswith("Sent.")


# ---------------------------------------------------------------- I18N-SYSNOTES-2631: a bill's notes


def test_the_bill_notes_keep_the_old_hebrew_bytes():
    import datetime as dt
    from types import SimpleNamespace

    from smplwise.services import energy_billing as eb

    name, at, tz = "לוח ראשי", dt.datetime(2026, 9, 25, 21, tzinfo=dt.timezone.utc), "Asia/Jerusalem"
    local = eb._fmt_local(at, tz)
    assert local == "26.09.2026 00:00"
    # the f-strings energy_billing / water_billing wrote before, against the catalogue notes (and the shared producers)
    assert eb.not_reporting_note("m1", name, at, tz)["text_he"] == f"המונה {name} לא מדווח {f'מאז {local}'}. הצריכה שלאחר מכן תחויב בחשבון הבא."
    assert eb.not_reporting_note("m1", name, None, tz)["text_he"] == f"המונה {name} לא מדווח {'מעולם'}. הצריכה שלאחר מכן תחויב בחשבון הבא."
    assert eb.first_reading_note("m1", name, at, tz)["text_he"] == f"קריאת הפתיחה של המונה {name} היא הקריאה הראשונה שנקלטה במערכת, ב-{local}. צריכה שלפניה לא נמדדה ולא חויבה."
    assert eb.manual_reading_note("m1", name, at, tz)["text_he"] == f"כולל קריאה ידנית של המונה {name} מ-{local}."
    pieces = [SimpleNamespace(start=dt.date(2026, 9, 1)), SimpleNamespace(start=dt.date(2026, 9, 15)), SimpleNamespace(start=dt.date(2026, 9, 20))]
    assert eb.period_split_note(pieces)["text_he"] == "התקופה פוצלה ב-" + ", ".join(["15.09.2026", "20.09.2026"]) + " בגלל שינוי מחיר או שיעור מע״מ."
    pruned = eb.pruned_note("m1", name)
    assert pruned["text_he"] == f"הקריאות הגולמיות של המונה {name} מתקופה זו כבר לא נשמרות במערכת, ולכן קריאת הפתיחה לא מוצגת. הצריכה מחושבת מנתוני רבע השעה שנמדדו."
    assert pruned["text_en"] == f"The raw readings of meter {name} for this period are no longer kept, so the opening reading is not shown. The consumption is calculated from the measured quarter-hour data."
    old = {
        note("bill.opening_unknown", name=name): f"קריאת הפתיחה של המונה {name} לא נקלטה. מנהל יכול להזין אותה ידנית; עד אז החשבון כולל רק צריכה שנמדדה.",
        note("bill.reading_difference", name=name, usage="13.85", delta="13.90"): f"הצריכה של המונה {name} ({'13.85'} קוט״ש) שונה מהפרש הקריאות ({'13.90'} קוט״ש) בגלל כיול או קריאה ידנית. החשבון לפי הצריכה שנמדדה.",
        note("bill.calibrated", name=name, day="16.09.2026", factor="1.1"): f"קריאות המונה {name} מכוילות לפי המונה הפיזי מ-{'16.09.2026'} (מקדם {'1.1'}).",
        note("bill.carried_in_kwh", amount="50.00", name=name): f"כולל {'50.00'} קוט״ש של {name} מתקופה קודמת שדווחו באיחור.",
        note("bill.carried_in_m3", amount="1.250", name=name): f"כולל {'1.250'} מ״ק של {name} מתקופה קודמת שדווחו באיחור.",
        note("bill.meter_reset", name=name, at=local): f"כולל איפוס מונה {name} ב-{local}.",
        note("bill.meter_reset_or_replaced", name=name, at=local): f"כולל איפוס או החלפה של המונה {name} ב-{local}.",
        note("bill.allocated_by_time", name=name, start=local, end=local): f"הצריכה של {name} בין {local} ל-{local} חולקה לפי זמן בגבול התקופה.",
        note("bill.tou_spread_gap", name=name, start=local, end=local): f"המונה {name} לא דיווח בין {local} ל-{local}; הצריכה בזמן זה חולקה לפי זמן בין פסי התעריף.",
        note("bill.tou_spread_gap_more", count=3): f"ועוד {3} פערי דיווח שהצריכה בהם חולקה לפי זמן.",
        note("bill.pdf_readings"): "הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה.",
        note("bill.pdf_previous", kwh="701.10"): f"צריכה בתקופה הקודמת: {'701.10'} קוט״ש.",
    }
    for m, text in old.items():
        assert m == text and isinstance(m, Msg), m.key
        assert not HEB.search(m.render("en").replace(name, "")), m.key
    # the special days: a day's own name is data, a day without one is named by its kind (energy_calendar.KIND_HE)
    from smplwise.i18n import cat
    from smplwise.services import energy_calendar as ecal

    items = sysnote.notes_join(", ", [cat("03.10.2026", " ", "שמיני עצרת"), cat("02.10.2026", " ", note("bill.day_kind.holiday_eve"))])
    old_items = ", ".join(["03.10.2026 שמיני עצרת", f"02.10.2026 {ecal.KIND_HE['holiday_eve']}"])
    assert note("bill.tou_special_days", items=items) == f"ימים מיוחדים בתקופה (חושבו כחג או ערב חג): {old_items}{''}."
    assert note("bill.tou_special_days_more", items=items, count=2) == f"ימים מיוחדים בתקופה (חושבו כחג או ערב חג): {old_items}{f' ועוד {2}'}."
    assert note("bill.tou_special_days", items=items).render("en") == "Special days in the period (calculated as a holiday or a holiday eve): 03.10.2026 שמיני עצרת, 02.10.2026 holiday eve."
    assert all(note(f"bill.day_kind.{k}") == ecal.KIND_HE[k] for k in ("holiday", "holiday_eve"))


def test_bill_notes_for_the_reader_keyed_old_and_tampered():
    import datetime as dt

    from smplwise.services import energy_billing as eb

    keyed = eb.not_reporting_note("m1", "לוח ראשי", dt.datetime(2026, 9, 25, 21, tzinfo=dt.timezone.utc), "Asia/Jerusalem")
    assert set(keyed) == {"code", "meter_id", "at", "text_he", "text_i18n"} and json.loads(json.dumps(keyed, ensure_ascii=False)) == keyed
    old = {k: v for k, v in keyed.items() if k != "text_i18n"}  # a bill computed before this version
    tampered = {**keyed, "text_he": keyed["text_he"].replace("לוח ראשי", "לוח אחר")}  # the key no longer gives the stored text
    typed = {"code": "x", "text_he": "הערה שנכתבה ידנית"}
    he = eb.note_texts([keyed, old, tampered, typed, "junk"], "he")
    assert [n["text"] for n in he] == [keyed["text_he"], keyed["text_he"], tampered["text_he"], typed["text_he"]], "Hebrew: the stored bytes"
    en = eb.note_texts([keyed, old, tampered, typed], "en")
    want = "Meter לוח ראשי has not reported since 26.09.2026 00:00. The usage after that will be billed in the next bill."
    assert [n["text"] for n in en] == [want, want, "Meter לוח אחר has not reported since 26.09.2026 00:00. The usage after that will be billed in the next bill.", typed["text_he"]]
    assert all(set(n) <= set(eb.NOTE_KEYS) for n in en), "nothing internal leaves"
    never = eb.not_reporting_note("m2", "מזגן", None, "Asia/Jerusalem")
    assert eb.note_texts([{k: v for k, v in never.items() if k != "text_i18n"}], "en")[0]["text"] == "Meter מזגן has not reported at all. The usage after that will be billed in the next bill."
    pruned = {k: v for k, v in eb.pruned_note("m1", "לוח").items() if k != "text_i18n"}
    assert eb.note_texts([pruned], "en")[0]["text"] == pruned["text_en"], "the catalogue's English is the English CAL-BILL-2580 stored"


SINCE = {"k": "note.bill.since", "p": {"at": "29.09.2026 07:10"}}


@pytest.mark.parametrize("key, params, text, english", [
    ("opening_unknown", {"name": "לוח א"}, "קריאת הפתיחה של המונה לוח א לא נקלטה. מנהל יכול להזין אותה ידנית; עד אז החיוב כולל רק צריכה שנמדדה.",
     "The opening reading of meter לוח א was not captured. An administrator can enter it manually; until then the bill includes only measured usage."),
    ("reading_difference", {"name": "לוח א", "usage": "13.85", "delta": "13.90"},
     "הצריכה של המונה לוח א (13.85 קוט״ש) שונה מהפרש הקריאות (13.90 קוט״ש) בגלל כיול או קריאה ידנית. החיוב לפי הצריכה שנמדדה.",
     "The usage of meter לוח א (13.85 kWh) differs from the difference of its readings (13.90 kWh) because of a calibration or a manual reading. "
     "The bill follows the measured usage."),
    ("not_reporting", {"name": "לוח א", "since": SINCE}, "המונה לוח א לא מדווח מאז 29.09.2026 07:10. הצריכה שלאחר מכן תחויב בחיוב הבא.",
     "Meter לוח א has not reported since 29.09.2026 07:10. The usage after that will be billed in the next bill."),
])
def test_a_bill_of_before_2810_keeps_its_words_and_its_english(key, params, text, english):
    """BILL-ONE-WORD-2810 changed the Hebrew of three notes. A bill that was issued before keeps the words it was sealed with, and they are still
    known: with the key that was sealed beside them and, in an older bill, without it."""
    from smplwise.services import energy_billing as eb

    keyed = {"code": "x", "text_he": text, "text_i18n": {"k": f"note.bill.{key}", "p": params}}
    old = {"code": "x", "text_he": text}
    assert [n["text"] for n in eb.note_texts([keyed, old], "he")] == [text, text]
    assert [n["text"] for n in eb.note_texts([keyed, old], "en")] == [english, english]


# ---------------------------------------------------------------- I18N-SYSNOTES-2631: notes computed per request


def test_the_answer_notes_keep_the_old_hebrew_bytes():
    from smplwise.routers import events
    from smplwise.services import storage

    assert [str(n) for n in storage.LIMITS["notes"]] == [
        "קריאה בלבד: אין format, אין RAID, אין מחיקת הקלטות ואין שינוי quota מתוך המערכת.",
        "שינוי מצב הקלטה, pre/post או quota דורש תמיכה מוכחת ב־ISAPI של הדגם, diff, אישור ותוכנית חזרה (לא בפיילוט).",
        "ISAPI ContentMgmt/Storage/quota ו־System/Video/inputs/…/overwrite מחזירים 403 ב־NVR של המעבדה (KNOWN_QUIRKS S9): מדיניות הדריסה אינה נקראת.",
    ] and all(isinstance(n, Msg) for n in storage.LIMITS["notes"])
    old_reasons = {
        "person": "ה־NVR לא שלח אירוע זיהוי אדם ב־{days} הימים האחרונים; דורש אירועים חכמים (VCA) במצלמה או ב־NVR",
        "vehicle": "ה־NVR לא שלח אירוע זיהוי רכב ב־{days} הימים האחרונים; דורש אירועים חכמים (VCA) במצלמה או ב־NVR",
        "line": "ה־NVR לא שלח חציית קו ב־{days} הימים האחרונים; דורש הגדרת line crossing במצלמה",
        "field": "ה־NVR לא שלח חדירה לאזור ב־{days} הימים האחרונים; דורש הגדרת intrusion במצלמה",
        "door": "לא נרשמו מעברי מצב של חיישני דלת או מנעולים ב־{days} הימים האחרונים",
        "coverage_gap": "לא נרשמו פערי כיסוי ב־{days} הימים האחרונים (זה טוב)",
        "motion": "סוג האירוע לא הופיע ב־{days} הימים האחרונים; המערכת מציגה רק סוגים שהמקורות שלה מפיקים בפועל",
    }
    for t, text in old_reasons.items():
        assert events._type_reason(t, 90) == text.format(days=90) and not HEB.search(events._type_reason(t, 90).render("en")), t
    lag, name, state = 95, "חיישן דלת", "unavailable"
    assert note("correlation.delayed_clock", seconds=lag) == f"האירוע התקבל {lag} שניות אחרי זמן ההתרחשות שדווח; ייתכן שעון מכשיר לא מסונכרן או עיכוב מסירה. חלון ההשוואה מבוסס על זמן ההתרחשות המדווח."
    assert note("correlation.missing_state", name=name, state=state) == f"{name}: אין מצב ידוע כרגע ({state or 'ללא מצב'}); היעדר אירוע מחיישן זה אינו הוכחה שדבר לא קרה."
    assert note("correlation.missing_state", name=name, state=note("correlation.no_state")) == f"{name}: אין מצב ידוע כרגע ({None or 'ללא מצב'}); היעדר אירוע מחיישן זה אינו הוכחה שדבר לא קרה."
    assert note("correlation.missing_state", name=name, state=note("correlation.no_state")).render("en") == \
        f"{name}: no known state right now (no state); the lack of an event from this sensor does not prove that nothing happened."
    assert note("events.no_device_events") == "אין אירועי חיישני התקנים בתקופה: או שתשתית המערכת לא מחוברת, או שאין חיישני דלת / תנועה / מנעולים שהשתנו"
    assert note("events.no_camera_placed") == "אף מצלמה לא מוצבת על תוכנית: חיפוש לפי מקום אינו אפשרי עד שמציבים מצלמות בעורך התוכנית"
    assert note("correlation.route_no_camera") == "אירוע ללא מצלמה; אין נקודת מוצא למסלול."
    assert note("correlation.route_twin_unpublished") == "לחלק ממעברי הקומה אין תאום מפורסם בקומה השנייה; מיקומו שם הונח לפי אותה מסגרת תוכנית."


def test_answer_notes_in_the_readers_language(client: TestClient, settings):
    from smplwise.services import correlation

    client.get(f"{API}/me")
    he = client.get(f"{API}/events/facets").json()
    assert he["notes"] == [note("events.no_device_events"), note("events.no_camera_placed")] and all(type(n) is str for n in he["notes"])
    assert any(u["reason"] == "ה־NVR לא שלח חציית קו ב־90 הימים האחרונים; דורש הגדרת line crossing במצלמה" for u in he["unavailable_types"])
    st = client.get(f"{API}/storage")
    assert st.status_code == 200, st.text
    assert st.json()["limits"]["notes"][0] == "קריאה בלבד: אין format, אין RAID, אין מחיקת הקלטות ואין שינוי quota מתוך המערכת."
    english(client)
    en = client.get(f"{API}/events/facets").json()
    assert en["notes"][0].startswith("No device sensor events in the period") and en["notes"][1].startswith("No camera is placed on a floor plan")
    assert any(u["reason"] == "The NVR sent no line crossing in the last 90 days; this needs line crossing set up in the camera" for u in en["unavailable_types"])
    assert client.get(f"{API}/storage").json()["limits"]["notes"][0] == "Read only: no format, no RAID, no deleting recordings and no quota change from the system."
    assert [str(n) for n in client.get(f"{API}/events/facets").json()["notes"]] == en["notes"], "the cached answer is rendered, never changed"
    # the correlation and the route notes (the route renders them with localize_for, as the facets above)
    ev = {"id": "e1", "occurred_at": "2026-12-01T10:00:00Z", "received_at": "2026-12-01T10:05:00Z", "details": {}}
    with Database(settings.db_path).connection(mode="read") as conn:
        out = correlation.correlate(conn, ev, include_entities=False)
        route = correlation.suggest_route(conn, ev)
    codes = {n["code"]: n["text"] for n in out["notes"]}
    assert codes["delayed_clock"].startswith("האירוע התקבל 300 שניות") and set(codes) == {"delayed_clock", "unplaced", "entities_hidden"}
    en_notes = {n["code"]: n["text"] for n in localize(out, "en")["notes"]}
    assert en_notes["delayed_clock"].startswith("The event arrived 300 seconds after") and en_notes["entities_hidden"] == "No permission to read device states; only camera events are shown."
    assert route["notes"] == ["אירוע ללא מצלמה; אין נקודת מוצא למסלול."] and localize(route, "en")["notes"] == ["An event without a camera; there is no starting point for a route."]
    assert out["notes"][0]["text"] == codes["delayed_clock"], "localize copies: the answer itself is not changed"


# ---------------------------------------------------------------- I18N-FOLLOWUP-2632: the bell's own words, the work-mobile notices, the correlation


def test_the_followup_notes_keep_the_old_hebrew_bytes():
    from smplwise.services import correlation, device_bulk, notify_sources as ns

    name, bad, total, step = "ערב", 2, 5, "הדלק את האור בלובי"
    # the literals / f-strings services/notify_sources.py and services/automation_runs.py wrote before
    old = {
        note("bell.scene", name=name): f"סצנה · {name}",
        note("bell.scene_not_confirmed"): "ההפעלה לא אושרה", note("bell.scene_failed"): "ההפעלה נכשלה",
        note("bell.schedule"): "תזמון", note("bell.run_not_confirmed"): "הריצה לא אושרה במלואה", note("bell.run_skipped"): "הריצה דולגה: התקן לא זמין",
        note("bell.automation"): "אוטומציה", note("bell.step_not_completed", step=step[:60]): f"הצעד \"{step[:60]}\" לא הושלם",
        note("bell.run_error"): "הריצה נעצרה בשגיאה", note("bell.action"): "פעולה", note("bell.not_confirmed_of", bad=bad, total=total): f"{bad} מתוך {total} לא אושרו",
        note("bell.alarm_code"): "קוד אזעקה", note("bell.alarm"): "אזעקה", note("bell.unknown_device"): "מכשיר לא מזוהה", note("bell.station"): "העמדה",
        # services/tickets/phone_verify._tell_marked, staff_links.tell_user
        note("mobile.marked_title"): "מנהל אישר את הנייד שלך לקישורי עבודה",
        note("mobile.marked_body"): "אם זה לא המספר שלך, בטלו את האישור בתפריט החשבון שלי.",
        note("mobile.changed_title"): "הנייד שלך לקישורי עבודה עודכן",
        note("mobile.changed_body"): "מנהל עדכן את הנייד שלך לקישורי עבודה בוואטסאפ. בדקו ואשרו אותו בתפריט החשבון שלי; עד האישור לא יישלחו קישורים.",
        # services/correlation.py
        note("correlation.sensor_lost"): "החיישן איבד קשר", note("correlation.sensor_restored"): "החיישן חזר לדווח",
        note("correlation.sensor_measured"): "מצב שנמדד בחיישן (זמן מדווח)", note("correlation.camera_inferred"): "נגזר ממטא־דאטה של הקלטה",
        note("correlation.camera_nvr"): "התראה מה־NVR", note("correlation.command", action="lock.unlock", status="sent", entity="lock.x"): f"פקודה {'lock.unlock'} ({'sent'}) על {'lock.x'}",
    }
    for m, text in old.items():
        assert m == text and isinstance(m, Msg), m.key
        assert not HEB.search(m.render("en").replace(name, "").replace(step, "")), m.key
    assert ns.CHANNEL_NAMES_HE == {"remote": "מרחוק", "local": "מהרשת המקומית"} and all(isinstance(v, Msg) for v in ns.CHANNEL_NAMES_HE.values())
    assert ns.FACTOR_NAMES_HE == {"totp": "אפליקציית אימות", "passkey": "מפתח גישה"} and all(isinstance(v, Msg) for v in ns.FACTOR_NAMES_HE.values())
    # every bulk action's label is a note with the same Hebrew (a new kind without one stays data - its label as written)
    assert {k[len("note.bell.bulk."):] for k in CATALOGUE if k.startswith("note.bell.bulk.")} == set(device_bulk.KIND_LABELS)
    for kind, label in device_bulk.KIND_LABELS.items():
        assert ns._bulk_word(kind, label) == label and isinstance(ns._bulk_word(kind, label), Msg), kind
    assert not isinstance(ns._bulk_word("lights_off", "כיבוי תאורה בלובי"), Msg) and ns._bulk_word("new_kind", None) == "new_kind"
    # the command note was the two halves joined by " · "; the policies and the relation / connector words are the old literals
    for confirmed, first in ((True, "הפקודה אושרה לפי מצב הישות"), (False, "הפקודה לא אושרה לפי מצב")):
        joined = Cat(note("correlation.command_confirmed" if confirmed else "correlation.command_not_confirmed"), " · ", note("correlation.open_not_proof"))
        assert joined == first + " · פקודת פתיחה אינה הוכחה שהדלת נפתחה בפועל"
    assert correlation.POLICY == "הקורלציה מציגה ראיות בלבד. שום פעולה (פתיחה, נטרול, unlock/disarm) אינה מופעלת אוטומטית מתוצאה של קורלציה או של ניתוח וידאו."
    assert correlation.ROUTE_POLICY == ("הצעה לפי טופולוגיית המפה בלבד (אותו חדר, חדר סמוך, קרבה, מעבר קומה במדרגות או במעלית). אין כאן טענה שמדובר באותו "
                                        "אדם או רכב; המפעיל בוחר את הרצף ומאשר אותו בתיק. שום פעולת אבטחה אינה מופעלת מהצעה.")
    assert correlation.RELATION_LABEL == {"same_zone": "אותו חדר", "adjacent_zone": "חדר סמוך", "nearby": "בקרבת מקום", "via_connector": "דרך מעבר קומה"}
    assert correlation.CONNECTOR_KIND_LABEL == {"stairs": "מדרגות", "elevator": "מעלית", "ramp": "רמפה", "corridor": "מעבר", "ladder": "סולם"}
    assert note("case.relation.via", kind=correlation.CONNECTOR_KIND_LABEL["stairs"], arrow="↑", floor="קומה 3") == f"{'מדרגות'} {'↑'} {'קומה 3'}"


def _settings_conn() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.execute("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT)")
    return db


def test_a_tickets_module_note_goes_through_the_display_name_layer(monkeypatch):
    from smplwise.services.tickets import access

    conn = _settings_conn()
    m = access.note(conn, "mobile.changed_body")
    assert isinstance(m, Msg) and m.key == "note.mobile.changed_body", "no name token: the catalogue note itself (its key is stored)"
    assert m == access.text(conn, "מנהל עדכן את הנייד שלך לקישורי עבודה בוואטסאפ. בדקו ואשרו אותו בתפריט החשבון שלי; עד האישור לא יישלחו קישורים.")
    # a note whose texts hold the module's name tokens: each language worded with that language's configured name; a value is data
    monkeypatch.setitem(CATALOGUE, "note.mobile.zz_named", {"he": "{the_ticket} {n} {f:נסגרה|m:נסגר}", "en": "{ticket} {n} was closed"})
    named = access.note(conn, "mobile.zz_named", n="{ticket}")
    assert access.text(conn, "{the_ticket} {f:נסגרה|m:נסגר}") == "בקשת השירות נסגרה"
    assert named == "בקשת השירות {ticket} נסגרה" and named.render("en") == "Ticket {ticket} was closed", "the tokens first; a value is never a token"
    conn.execute("INSERT INTO settings(key, value) VALUES ('tickets.name', ?)",
                 (json.dumps({"revision": 1, "he": {"one": "קריאה", "many": "קריאות", "gender": "f"}, "en": {"one": "Call", "many": "Calls", "gender": ""}}),))
    again = access.note(conn, "mobile.zz_named", n=7)
    assert again == "הקריאה 7 נסגרה" and again.render("en") == "Call 7 was closed"
    assert sysnote.restore(str(again), sysnote.pack(again), ()).render("en") == "Call 7 was closed", "what a notification stores beside it"


def test_bell_words_and_work_mobile_params_for_the_reader():
    from smplwise.services import notify, notify_delivery_lang as dl, notify_policy
    from smplwise.services import notify_sources as ns

    lock = _stored("security.lockout", {"name": note("bell.alarm_code"), "place": note("bell.alarm")})
    lock["place"] = lock["params"]["place"]
    assert (lock["params"]["name"], lock["place"]) == ("קוד אזעקה", "אזעקה") and dl.note_in(lock, "he") is lock
    en = dl.note_in(lock, "en")
    assert (en["title"], en["place"]) == ("Code lockout", "Alarm") and lock["place"] == "אזעקה", "a copy; the row is not changed"
    old = _stored("security.lockout", {"name": "קוד אזעקה", "place": "אזעקה"})
    old["place"] = "אזעקה"
    assert "_i18n" not in old["params"] and dl.note_in(old, "en")["place"] == "Alarm", "a row written before: matched"
    room = {**old, "params": {"name": "x", "place": "לובי"}, "place": "לובי"}
    room["title"], room["body"] = notify_policy.render("security.lockout", room["params"])
    assert dl.note_in(room, "en")["place"] == "לובי", "a place that is no note is data"
    # a bulk action's result: the label and the count in the reader's language, the scope's name as written
    bulk = _stored("bulk.partial", {"name": Cat(ns._bulk_word("lights_off", "כיבוי תאורה"), " · קומה 1"), "place": "קומה 1",
                                    "detail": note("bell.not_confirmed_of", bad=2, total=5)})
    assert bulk["body"] == "כיבוי תאורה · קומה 1: 2 מתוך 5 לא אושרו."
    assert dl.note_in(bulk, "en")["body"] == "Turn off the lights · קומה 1: 2 of 5 were not confirmed."
    scene = _stored("bulk.partial", {"name": note("bell.scene", name="ערב"), "place": "", "detail": note("bell.scene_failed")})
    assert scene["body"] == "סצנה · ערב: ההפעלה נכשלה." and dl.note_in(scene, "en")["body"] == "Scene · ערב: The activation failed."
    old_scene = _stored("bulk.partial", {"name": "סצנה · ערב", "place": "", "detail": "ההפעלה נכשלה"})
    assert dl.note_in(old_scene, "en")["body"] == "Scene · ערב: The activation failed.", "a row written before: matched"
    sched = _stored("schedule.not_confirmed", {"name": "השקיה", "place": "השקיה", "detail": note("bell.run_skipped")})
    assert dl.note_in(sched, "en")["body"] == "השקיה: The run was skipped: the device is unavailable.", "the schedule's own name is data"
    reset = _stored("security.second_factor_reset_by_admin", {"channel": ns.CHANNEL_NAMES_HE["local"]})
    assert "(from the local network)" in dl.note_in(reset, "en")["body"] and "(מהרשת המקומית)" in reset["body"]
    added = _stored("security.second_factor_added", {"name": ns.FACTOR_NAMES_HE["passkey"]})
    assert dl.note_in(added, "en")["body"].startswith("A sign-in method was added to your account: Passkey.")
    # the work-mobile notice (a source whose templates are "{title}" / "{body}"): keyed, written before, and another ticket row
    conn = _settings_conn()
    from smplwise.services.tickets import access

    mob = _stored("ticket.staff_mobile", {"title": access.note(conn, "mobile.marked_title"), "body": access.note(conn, "mobile.marked_body")})
    assert (mob["title"], mob["body"]) == ("מנהל אישר את הנייד שלך לקישורי עבודה", "אם זה לא המספר שלך, בטלו את האישור בתפריט החשבון שלי.")
    assert dl.note_in(mob, "he") is mob
    shown = dl.note_in(mob, "en")
    assert (shown["title"], shown["body"]) == ("An administrator confirmed your mobile number for work links",
                                               "If this is not your number, cancel the confirmation in the My account menu.")
    before = _stored("ticket.staff_mobile", {"title": "הנייד שלך לקישורי עבודה עודכן", "body": "טקסט אחר"})
    assert (dl.note_in(before, "en")["title"], dl.note_in(before, "en")["body"]) == ("Your mobile number for work links was updated", "טקסט אחר")
    other = _stored("ticket.assigned", {"title": "בקשת שירות #12 הועברה אליך", "body": "לובי"})
    assert dl.note_in(other, "en") is other, "a ticket row without a note keeps its Hebrew (no English template)"
    assert notify._note_params({"title": "x"}) == {"title": "x"}


def test_bell_words_end_to_end_in_the_notification_centre(client: TestClient, settings):
    from smplwise.services import notify_sources as ns
    from smplwise.services.tickets import phone_verify, staff_links

    client.get(f"{API}/me")
    with Database(settings.db_path).connection() as conn:
        uid = conn.execute("SELECT id FROM users WHERE username = 'joni'").fetchone()[0]
        conn.execute("INSERT INTO settings(key, value) VALUES ('tickets.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
        ns.on_bulk_finished(conn, {"id": "b1", "kind": "lights_off", "kind_label": "כיבוי תאורה", "scope_name": "קומה 1",
                                   "counts": {"total": 5, "not_confirmed": 2}, "principal_user_id": uid})
        ns.code_lockout(conn, uid)
        phone_verify._tell_marked(conn, uid)
        staff_links.tell_user(conn, uid)
        stored = {r["source"]: dict(r) for r in conn.execute("SELECT source, title, body, place, params_json FROM notifications").fetchall()}
    assert stored["bulk.partial"]["body"] == "כיבוי תאורה · קומה 1: 2 מתוך 5 לא אושרו." and stored["security.lockout"]["place"] == "אזעקה"
    assert json.loads(stored["security.lockout"]["params_json"])["_i18n"]["keys"]["place"]["k"] == "note.bell.alarm"
    mobile_titles = {"מנהל אישר את הנייד שלך לקישורי עבודה", "הנייד שלך לקישורי עבודה עודכן"}

    def centre() -> list[dict]:
        r = client.get(f"{API}/notifications")
        assert r.status_code == 200, r.text
        return r.json()["notifications"]

    he = centre()
    assert {n["title"] for n in he if n["source"] == "ticket.staff_mobile"} == mobile_titles
    assert next(n for n in he if n["source"] == "security.lockout")["place_name"] == "אזעקה"
    english(client)
    en = centre()
    assert {n["title"] for n in en if n["source"] == "ticket.staff_mobile"} == {"An administrator confirmed your mobile number for work links",
                                                                                 "Your mobile number for work links was updated"}
    assert next(n for n in en if n["source"] == "bulk.partial")["body"] == "Turn off the lights · קומה 1: 2 of 5 were not confirmed."
    lockout = next(n for n in en if n["source"] == "security.lockout")
    assert (lockout["title"], lockout["place_name"]) == ("Code lockout", "Alarm")
    with Database(settings.db_path).connection(mode="read") as conn:
        assert conn.execute("SELECT place FROM notifications WHERE source = 'security.lockout'").fetchone()[0] == "אזעקה", "nothing is written back"


# ---------------------------------------------------------------- the ratchet


def _ratchet_module():
    spec = importlib.util.spec_from_file_location("i18n_system_notes", REPO / "scripts" / "i18n_system_notes.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_new_hebrew_only_system_notes_fail():
    mod = _ratchet_module()
    now = mod.ratchet_of(mod.inventory())
    ratchet = json.loads((REPO / "docs" / "i18n" / "SYSNOTES_RATCHET.json").read_text(encoding="utf-8"))
    grown = {m: (ratchet["modules"].get(m, 0), n) for m, n in now["modules"].items() if n > ratchet["modules"].get(m, 0)}
    assert not grown, ("new Hebrew-only system notes: write them as smplwise/sysnote.note(...) with their English in smplwise/sysnote_text.py "
                       f"(scripts/i18n_system_notes.py --list): {grown}")
    assert now["total"] <= ratchet["total"]
    for done in ("services/nvr_system.py", "routers/nvr_write.py", "services/recorder_health.py", "services/tickets/rule_engine.py",
                 # I18N-SYSNOTES-2631
                 "services/intercom_sync.py", "services/energy_billing.py", "services/water_billing.py", "services/bill_pdf_engine.py",
                 "services/correlation.py", "services/storage.py", "routers/events.py",
                 # I18N-FOLLOWUP-2632
                 "services/notify_sources.py", "services/tickets/phone_verify.py", "services/tickets/staff_links.py"):
        assert ratchet["modules"].get(done, 0) == 0, done


def test_the_ratchet_sees_each_kind_of_sink(tmp_path: Path):
    mod = _ratchet_module()
    (tmp_path / "m.py").write_text(
        "SOME_NOTE = 'הערה'\n"
        "OTHER_NOTE = 'x'  # i18n-sysnote: paired\n"
        "def a(conn, ch, notes):\n"
        "    apply_change(conn, note=f'ערוץ {ch}')\n"
        "    _record(conn, 'מערכת')\n"
        "    insert_event(conn, 't', body='גוף', actor_name='לא נספר')\n"
        "    create_by_rule(conn, s, source_note='מקור', absorb_note=note('x'))\n"
        "    Signal('s', params={'name': 'שם', 'n': ch})\n"
        "    Cond('s', detail='נמוכה')\n"
        "    notes.append('נוסף')\n"
        "    other(note='אחר', title='כותרת')\n"
        "    other2(conn, 'לא נספר')\n",
        encoding="utf-8",
    )
    inv = mod.inventory(tmp_path)
    kinds = sorted(k for _, k, _ in inv["sites"]["m.py"])
    assert kinds == ["call", "call", "call", "call", "call", "constant", "list", "params", "params"], inv


# ---------------------------------------------------------------- REVIEW-FIXES-2631 L5: the fallback matcher is linear


def _adversarial_texts(size: int) -> list[str]:
    """For every slotted note: its fixed head, the fixed parts between its slots repeated to `size` characters, and a tail that does not
    (or, once, does) end it - the text that made the anchored lazy pattern backtrack quadratically - plus person-typed notes."""
    out: list[str] = []
    for key in (k for k in CATALOGUE if k.startswith("note.")):
        lits = SLOT.split(CATALOGUE[key]["he"])[0::2]
        if len(lits) < 2:
            continue
        mids = [x for x in lits[1:-1] if x] or [" "]
        body = "".join(mids) * (size // max(1, sum(len(m) for m in mids)))
        out += [lits[0] + body + "x", lits[0] + body + lits[-1] + "x", "x" + body + lits[-1], lits[0] + body + lits[-1]]
    out += [("השערת מסלול · קשר · מ" * (size // 21))[:size], ("א · " * size)[:size], "ב" * size, (" + " * size)[:size]]
    return out


def test_l5_a_long_person_typed_note_is_matched_in_linear_time():
    """Review 2630 L5: the fallback for a row without a key matched the stored text against each template as `^head(.+?)sep(.+?)tail$` -
    on a long person-typed note that repeats a separator (a route case's free note, an NVR change's note) the lazy groups backtracked
    quadratically: 15 s for 48k characters of `note.case.route_hypothesis`, ~300 ms at 4k for `note.nvr.arming`. The split is now
    computed directly (the same leftmost split, in linear time), so every such text is answered at once - shown as stored."""
    import time

    texts = _adversarial_texts(48_000)
    assert len(texts) > 60
    slowest = 0.0
    for text in texts:
        best = min(_timed(time, text) for _ in range(3))  # the best of three: a CI scheduler hiccup is not the matcher
        slowest = max(slowest, best)
        assert best < 0.05, (round(best * 1000, 1), text[:60])
    print(f"slowest of {len(texts)} 48k-character texts: {slowest * 1000:.1f} ms")


def _timed(time, text: str) -> float:
    t0 = time.perf_counter()
    sysnote.restore(text, None, None)
    sysnote.restore(text, None, ("case", "nvr"))
    return time.perf_counter() - t0


def test_l5_the_linear_split_takes_exactly_what_the_pattern_took():
    """The same leftmost split as the old anchored pattern: a value that itself contains a separator's text stays whole when the next
    fixed part does not follow it; each slot needs at least one character; head and tail must both be there."""
    m = note("case.route_hypothesis", relation="אותו כיוון · המשך", camera="לובי · צפון")
    got = sysnote.match(str(m), ("case",))
    assert isinstance(got, Msg) and str(got) == str(m)
    assert got.key == "note.case.route_hypothesis" and got.params == {"relation": "אותו כיוון · המשך", "camera": "לובי · צפון"}
    for key in (k for k in CATALOGUE if k.startswith("note.")):
        he = CATALOGUE[key]["he"]
        slots = SLOT.findall(he)
        if not slots:
            continue
        lits = SLOT.split(he)[0::2]
        # the old anchored lazy pattern, on texts it handles fast: the same values
        rx = re.compile("^" + "".join(re.escape(lit) + ("(.+?)" if i < len(slots) else "") for i, lit in enumerate(lits)) + "$", re.S)
        for values in (["א"] * len(slots), ["שם ארוך" + lits[1 if len(lits) > 2 else 0]] + ["ב"] * (len(slots) - 1), ["7"] * len(slots)):
            text = SLOT.sub(lambda mm, it=iter(values): next(it), he)
            want = rx.match(text)
            assert sysnote._split(text, tuple(lits)) == (list(want.groups()) if want else None), (key, text)
        assert sysnote._split(lits[0] + lits[-1], tuple(lits)) is None or len(slots) == 0, key  # a slot is never empty