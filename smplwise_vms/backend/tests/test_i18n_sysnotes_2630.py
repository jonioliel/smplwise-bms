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
    for done in ("services/nvr_system.py", "routers/nvr_write.py", "services/recorder_health.py", "services/tickets/rule_engine.py"):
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