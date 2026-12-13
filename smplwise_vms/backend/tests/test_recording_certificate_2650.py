"""RECORDING-CERT-2650: the signed monthly recording certificate, from the stored nightly rows of the recording proof (stage 1).

Covers the honest counting (a fine day is checked + no gap + target kept; not-checked and unknown nights are never fine; the percentage
rounds down), a camera added mid-month, a camera gone mid-month, an excluded camera, a month still running (interim), gap times in the
installation's zone on both DST days (the repeated autumn hour carries its offset), the signature, the verification code, the QR text (also
checked offline with the public key alone), the stored PDF checked byte for byte, tampering, the automatic certificate of the 1st (waiting
for the last night, the grace, once per month, the switches), the routes' rights, audit and rate limit, the e-mail pull, pruning, the
migration, and the real fpdf2 document read back as text (skipped where fpdf2 / PyMuPDF are not installed)."""
from __future__ import annotations

import base64
import datetime as dt
import hashlib
import json
import threading
import time
from dataclasses import replace
from types import SimpleNamespace

import pytest
from conftest import as_user, bind, make_client

from smplwise.db import set_setting
from smplwise.services import notify, signing
from smplwise.services import recording_certificate as rc
from smplwise.services import recording_certificate_engine as engine
from smplwise.services import recording_certificate_pdf as cert_pdf
from smplwise.services import recording_proof as rp

API = "/api/v1"
UTC = dt.timezone.utc
# 07:00 in Israel on 1.12.2026 (winter, UTC+2): November has ended, its last night was checked at 04:00
DEC1 = dt.datetime(2026, 12, 1, 5, 0, tzinfo=UTC)
OLDEST = "2026-10-20T22:00:00Z"


class Clock:
    def __init__(self, at: dt.datetime) -> None:
        self.now = at

    def __call__(self) -> dt.datetime:
        return self.now


@pytest.fixture()
def clock(monkeypatch):
    c = Clock(DEC1)
    monkeypatch.setattr(notify, "now_utc", c)
    return c


@pytest.fixture(autouse=True)
def _clean():
    rc.reset()
    cert_pdf.set_renderer(None)
    yield
    rc.reset()
    cert_pdf.set_renderer(None)


@pytest.fixture()
def w(settings, clock):
    s = replace(settings, nvr_host="nvr.local", nvr_user="u", nvr_password="p")
    c = make_client(s)
    db = c.app.state.db
    cams = {}
    for ch, name in ((1, "לובי"), (2, "חניון"), (3, "כניסה")):
        r = c.post(f"{API}/cameras", json={"channel": ch, "alias": name})
        assert r.status_code in (200, 201), r.text
        cams[name] = r.json()["id"]
    with db.connection() as conn:
        conn.execute("UPDATE cameras SET created_at = '2026-01-01T00:00:00Z'")
        rec = {str(r["id"]): str(r["recorder_id"]) for r in conn.execute("SELECT id, recorder_id FROM cameras").fetchall()}
    return SimpleNamespace(c=c, db=db, settings=s, cams=cams, rec=rec, clock=clock)


def put(w, name: str, day: str, gap: str = "ok", ret: str = "ok", gaps: tuple[tuple[str, str], ...] = (), expect: str = "continuous",
        kept: float | None = 20.0, oldest: str | None = OLDEST, target: int = 14) -> None:
    """One stored nightly row (what stage 1's poller writes), straight into recording_proof_days."""
    cam = w.cams[name]
    pairs = [list(p) for p in gaps]
    secs = [int((dt.datetime.fromisoformat(b.replace("Z", "+00:00")) - dt.datetime.fromisoformat(a.replace("Z", "+00:00"))).total_seconds()) for a, b in gaps]
    res = rp.DayResult(camera_id=cam, day=day, recorder_id=w.rec[cam], expect=expect, gap_state=gap, retention_state=ret,
                       coverage="partial" if gap == "unknown" else "complete", day_s=86400,
                       recorded_s=None if gap == "unknown" else 86400 - sum(secs), gap_s=sum(secs) if gap == "gap" else (0 if gap == "ok" else None),
                       longest_gap_s=max(secs, default=0) if gap != "unknown" else None, gaps=pairs, days_kept=kept,
                       days_source="oldest_recording" if kept is not None else "", oldest_at=oldest, target_days=target, gap_min=30,
                       checked_at="2026-12-01T02:00:00Z")
    with w.db.connection() as conn:
        rp.store_result(conn, res)


def month_days(month: str = "2026-11") -> list[str]:
    first, nxt = rp.month_span(month)
    return [(first + dt.timedelta(days=i)).isoformat() for i in range((nxt - first).days)]


def model(w, month: str = "2026-11", now: dt.datetime = DEC1) -> dict:
    with w.db.connection(mode="read") as conn:
        return rc.build_model(conn, month, now, cert_id="0123456789abcdef")


def cam_of(m: dict, name: str) -> dict:
    return next(c for c in m["cameras"] if c["name"] == name)


def november(w) -> None:
    """לובי: 30 fine nights. חניון: the 5th not checked, the 6th unknown, the 7th two gaps, the 8th below the target, the 9th gap + below.
    כניסה: added on the 17th (local), fine since."""
    for d in month_days():
        put(w, "לובי", d)
    for d in month_days():
        n = int(d[-2:])
        if n == 5:
            continue
        if n == 6:
            put(w, "חניון", d, gap="unknown", ret="unknown", kept=None, oldest=None)
        elif n == 7:
            put(w, "חניון", d, gap="gap", gaps=(("2026-11-07T07:00:00Z", "2026-11-07T10:15:00Z"), ("2026-11-07T20:00:00Z", "2026-11-07T20:45:00Z")))
        elif n == 8:
            put(w, "חניון", d, ret="below", kept=12.1)
        elif n == 9:
            put(w, "חניון", d, gap="gap", ret="below", kept=12.0, gaps=(("2026-11-08T22:00:00Z", "2026-11-09T22:00:00Z"),), expect="events")
        else:
            put(w, "חניון", d)
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET created_at = '2026-11-16T22:30:00Z' WHERE id = ?", (w.cams["כניסה"],))  # 00:30 on 17.11 in Israel
    for d in month_days()[16:]:
        put(w, "כניסה", d)


# ---------------------------------------------------------------- the model: honest counting

def test_fine_days_need_a_checked_night_without_gap_and_with_the_target(w):
    november(w)
    m = model(w)
    assert (m["first_day"], m["last_day"], m["days"], m["complete"], m["zone"]) == ("2026-11-01", "2026-11-30", 30, True, "Asia/Jerusalem")
    lobby, park, gate = cam_of(m, "לובי"), cam_of(m, "חניון"), cam_of(m, "כניסה")
    assert lobby["marks"] == "O" * 30 and lobby["ok_pct"] == "100.0" and lobby["days_ok"] == 30
    assert park["marks"] == "OOOONUGBX" + "O" * 21
    assert (park["days_in_service"], park["days_checked"], park["days_ok"], park["days_not_checked"], park["days_unknown"]) == (30, 29, 25, 1, 1)
    assert (park["days_gap"], park["days_below"], park["days_target_met"], park["gaps_count"]) == (2, 2, 26, 3)
    assert park["ok_pct"] == "83.3", "25 / 30 = 83.33 -> rounded down"
    assert park["gap_s"] == 11700 + 2700 + 86400 and park["longest_gap_s"] == 86400 and park["days_kept_min"] == 12.0
    assert park["expect"] == "mixed"
    whole = next(g for g in park["gaps"] if g["whole_day"])
    assert (whole["day"], whole["start_local"], whole["end_local"]) == ("2026-11-09", "09.11 00:00", "10.11 00:00")
    first = park["gaps"][0]
    assert (first["start_local"], first["end_local"], first["s"], first["whole_day"]) == ("07.11 09:00", "07.11 12:15", 11700, False)
    # added on the 17th in the local zone (22:30 UTC on the 16th): 14 days in service, the days before are not in service
    assert gate["in_service_from"] == "2026-11-17" and gate["marks"] == "-" * 16 + "O" * 14 and gate["days_in_service"] == 14 and gate["ok_pct"] == "100.0"
    t = m["totals"]
    assert (t["cameras"], t["camera_days"], t["ok_days"], t["not_checked_days"], t["unknown_days"], t["gaps"]) == (3, 74, 69, 1, 1, 3)
    assert t["ok_pct"] == "93.2" and t["clean"] is False and (t["target_min"], t["target_max"]) == (14, 14)
    assert t["cameras_all_ok"] == 2 and t["cameras_with_gaps"] == 1 and t["cameras_below"] == 1
    rec = m["recorders"]
    assert len(rec) == 1 and rec[0]["cameras"] == 3 and rec[0]["camera_days"] == 74 and rec[0]["ok_pct"] == "93.2"
    assert lobby["oldest_local"] == "2026-10-21" and lobby["oldest_at"] == OLDEST, "the oldest recording, as a local date"


def test_nights_never_checked_are_not_checked_never_fine(w):
    for d in month_days()[:10]:
        put(w, "לובי", d)
    m = model(w)
    lobby, park = cam_of(m, "לובי"), cam_of(m, "חניון")
    assert lobby["marks"] == "O" * 10 + "N" * 20 and lobby["ok_pct"] == "33.3" and lobby["days_not_checked"] == 20
    assert park["marks"] == "N" * 30 and park["days_checked"] == 0 and park["ok_pct"] == "0.0", "a camera in the system with no checked night"
    assert m["totals"]["clean"] is False and m["totals"]["ok_pct"] == "11.1"


def test_a_camera_gone_mid_month_counts_until_its_last_night_and_an_excluded_one_is_named(w):
    for d in month_days():
        put(w, "לובי", d)
    for d in month_days()[:10]:
        put(w, "חניון", d)
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET enabled = 0 WHERE id = ?", (w.cams["חניון"],))
        rp.save(conn, {"excluded": [w.cams["כניסה"]]})
    m = model(w)
    park = cam_of(m, "חניון")
    assert park["status"] == "removed" and park["in_service_to"] == "2026-11-10" and park["days_in_service"] == 10 and park["ok_pct"] == "100.0"
    assert park["marks"] == "O" * 10 + "-" * 20
    assert m["excluded"] == ["כניסה"] and "כניסה" not in {c["name"] for c in m["cameras"]}
    assert m["totals"]["clean"] is True and m["totals"]["camera_days"] == 40


def test_a_month_still_running_is_an_interim_certificate_up_to_yesterday(w):
    for d in ("2026-12-01", "2026-12-02"):
        put(w, "לובי", d)
    m = model(w, "2026-12", dt.datetime(2026, 12, 3, 8, 0, tzinfo=UTC))
    assert (m["first_day"], m["last_day"], m["days"], m["complete"]) == ("2026-12-01", "2026-12-02", 2, False)
    with w.db.connection(mode="read") as conn:
        with pytest.raises(rc.CertificateError) as e:
            rc.build_model(conn, "2026-12", dt.datetime(2026, 11, 30, 23, 0, tzinfo=UTC))  # 01:00 on 1.12 local: no day has ended
        assert e.value.code == "month_not_finished"
        for bad in ("2026-13", "26-11", "2026-1"):
            with pytest.raises(rc.CertificateError) as e:
                rc.build_model(conn, bad, DEC1)
            assert e.value.code == "month_invalid"


@pytest.mark.parametrize(("day", "start", "end", "texts", "secs"), [
    # spring forward, Friday 27.3.2026 02:00 -> 03:00: 01:00 IST to 04:30 IDT is 2.5 hours
    ("2026-03-27", "2026-03-26T23:00:00Z", "2026-03-27T01:30:00Z", ("27.03 01:00", "27.03 04:30"), 9000),
    # back, Sunday 25.10.2026 02:00 -> 01:00: 01:30 happens twice, so both ends carry their offset
    ("2026-10-25", "2026-10-24T22:30:00Z", "2026-10-24T23:45:00Z", ("25.10 01:30 (UTC+03:00)", "25.10 01:45 (UTC+02:00)"), 4500),
])
def test_gap_times_are_local_on_both_dst_days(w, day, start, end, texts, secs):
    month = day[:7]
    put(w, "לובי", day, gap="gap", gaps=((start, end),))
    g = cam_of(model(w, month, dt.datetime(2026, 12, 1, 5, 0, tzinfo=UTC)), "לובי")["gaps"][0]
    assert (g["start_local"], g["end_local"], g["s"]) == (*texts, secs)


def test_names_that_look_like_addresses_are_masked_and_the_site_name_falls_back(w):
    put(w, "לובי", "2026-11-01")
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET alias = 'cam 192.0.2.20' WHERE id = ?", (w.cams["לובי"],))
        set_setting(conn, "handover.site_name", "בית הדוגמה")
    m = model(w)
    assert cam_of(m, "cam •••")["name"] == "cam •••" and "192.0.2" not in json.dumps(m)
    assert m["site"] == "בית הדוגמה"
    with w.db.connection() as conn:
        rp.save(conn, {rp.SITE_NAME_KEY: "מגדל הים"})
    assert model(w)["site"] == "מגדל הים", "the certificate's own site name comes first"


def test_the_site_name_setting_is_validated(w):
    r = w.c.put(f"{API}/recording-proof/settings", json={"cert_site_name": "  מגדל הים  ", "cert_auto": False})
    assert r.status_code == 200, r.text
    assert r.json()["values"]["cert_site_name"] == "מגדל הים" and r.json()["values"]["cert_auto"] is False
    for bad in ({"cert_site_name": "x" * 81}, {"cert_site_name": "a\nb"}, {"cert_site_name": 5}, {"cert_auto": "yes"}):
        assert w.c.put(f"{API}/recording-proof/settings", json=bad).status_code == 422, bad


# ---------------------------------------------------------------- signed: statement, code, QR, offline, file

def _issue(w, month: str = "2026-11", trigger: str = "manual") -> dict:
    return rc.issue(w.db, w.settings, month, trigger=trigger, now=DEC1)


def test_issue_signs_the_statement_and_the_code_and_qr_verify(w):
    november(w)
    row = _issue(w)
    sig = json.loads(row["signature_json"])
    assert row["statement"].startswith("SWRC1|" + row["id"] + "|2026-11|2026-11-01|2026-11-30|1|")
    assert row["statement"].endswith("|" + row["model_sha256"])
    assert hashlib.sha256(row["model_json"].encode("utf-8")).hexdigest() == row["model_sha256"]
    check = signing.verify_signature(sig, row["statement"].encode("ascii"), signing.load_keyring(w.settings))
    assert check["valid"] and check["known"] and check["trust"] == "installation"
    assert len(row["code"]) == 16 and row["code"] == rc.code_of(sig["signature"])
    with w.db.connection(mode="read") as conn:
        typed = rc.code_text(row["code"]).lower().replace("-", " ").replace("0", "o")
        v = rc.verify_code(conn, w.settings, typed)
        assert v["found"] and v["valid"] and v["certificate"]["id"] == row["id"] and v["certificate"]["newest"] is True
        assert rc.verify_code(conn, w.settings, "ZZZZ-ZZZZ-ZZZZ-ZZZZ")["reason"] == "not_found"
        assert rc.verify_code(conn, w.settings, "abc")["reason"] == "malformed"
        qr = rc.qr_text(row["statement"], sig)
        good = rc.verify_qr(conn, w.settings, qr)
        assert good["found"] and good["valid"] and good["key"]["known"] is True
        # a changed number in the QR's statement breaks the signature
        parts = qr.split("|")
        parts[9] = str(int(parts[9]) + 1)  # the fine days
        bad = rc.verify_qr(conn, w.settings, "|".join(parts))
        assert bad["valid"] is False and bad["reason"] in ("statement_changed", "signature_invalid", "bad_signature")
        other_kid = "|".join(qr.split("|")[:-2] + ["ffffffffffffffff", qr.split("|")[-1]])
        assert rc.verify_qr(conn, w.settings, other_kid)["reason"] == "unknown_key"
        assert rc.verify_qr(conn, w.settings, "hello")["reason"] == "malformed"


def test_the_qr_is_checkable_offline_with_the_public_key_alone(w):
    from cryptography.hazmat.primitives.asymmetric import ed25519

    november(w)
    row = _issue(w)
    public = signing.load_keyring(w.settings)["keys"][0]["public_key"]  # what Settings > Storage > Evidence signing shows
    parts = rc.qr_text(row["statement"], json.loads(row["signature_json"])).split("|")
    statement, sig_b64u = "|".join(parts[:-2]), parts[-1]
    raw = base64.urlsafe_b64decode(sig_b64u + "=" * (-len(sig_b64u) % 4))
    ed25519.Ed25519PublicKey.from_public_bytes(base64.b64decode(public)).verify(raw, statement.encode("ascii"))  # raises when wrong
    fields = rc.parse_statement(statement)
    assert fields["ok_pct"] == "93.2" and fields["month"] == "2026-11" and fields["not_checked_days"] == "1"


def test_a_changed_stored_model_no_longer_verifies(w):
    november(w)
    row = _issue(w)
    with w.db.connection() as conn:
        m = json.loads(row["model_json"])
        m["totals"]["ok_pct"] = "100.0"
        conn.execute("UPDATE recording_certificates SET model_json = ? WHERE id = ?", (json.dumps(m), row["id"]))
    with w.db.connection(mode="read") as conn:
        v = rc.verify_code(conn, w.settings, row["code"])
    assert v["found"] and v["valid"] is False and v["reason"] == "model_changed"


def test_the_pdf_is_stored_once_and_an_uploaded_copy_is_checked_byte_for_byte(w):
    november(w)
    row = _issue(w)
    calls = []

    def fake(model):
        calls.append(model)
        return b"%PDF-1.7 certificate " + model["lang"].encode() + model["code"].encode()

    cert_pdf.set_renderer(fake)
    data, sha = rc.pdf_bytes(w.db, w.settings, row, "he")
    again, sha2 = rc.pdf_bytes(w.db, w.settings, row, "he")
    assert data == again and sha == sha2 and len(calls) == 1, "rendered once, then the stored file"
    m = calls[0]
    assert m["lang"] == "he" and m["code"] == rc.code_text(row["code"]) and m["qr"].startswith(row["statement"]) and "private" not in json.dumps(m)
    with w.db.connection(mode="read") as conn:
        ok = rc.verify_file(conn, w.settings, data)
        assert ok["found"] and ok["valid"] and ok["file"] == {"sha256": sha, "bytes": len(data), "lang": "he"}
        assert rc.verify_file(conn, w.settings, data + b" ")["reason"] == "file_unknown"
        assert rc.verify_file(conn, w.settings, b"PK\x03\x04")["reason"] == "not_pdf"
    # a stored file changed on disk is not served: it is made again from the stored model
    path = w.settings.data_dir / "recording_certificates" / f"{row['id']}-he.pdf"
    path.write_bytes(b"%PDF-1.7 tampered")
    fixed, _ = rc.pdf_bytes(w.db, w.settings, row, "he")
    assert fixed == data and len(calls) == 2


def test_two_downloads_of_a_new_certificate_render_it_once(w):
    november(w)
    row = _issue(w)
    calls: list[str] = []
    started = threading.Event()

    def slow(model):
        calls.append(model["lang"])
        started.set()
        time.sleep(0.4)
        return b"%PDF-1.7 slow " + model["lang"].encode()

    cert_pdf.set_renderer(slow)
    out: list[tuple[bytes, str]] = []
    first = threading.Thread(target=lambda: out.append(rc.pdf_bytes(w.db, w.settings, row, "en")))
    first.start()
    assert started.wait(5)
    out.append(rc.pdf_bytes(w.db, w.settings, row, "en"))  # waits for the first render, then serves its file
    first.join(5)
    assert calls == ["en"] and len(out) == 2 and out[0] == out[1]


def test_a_second_certificate_of_the_month_keeps_the_first_and_says_which_is_newer(w):
    november(w)
    first = _issue(w)
    put(w, "חניון", "2026-11-05")  # the missing night arrives later (a late check)
    second = rc.issue(w.db, w.settings, "2026-11", trigger="manual", now=DEC1 + dt.timedelta(hours=1))
    with w.db.connection(mode="read") as conn:
        entries = rc.list_entries(conn)
        assert [e["id"] for e in entries] == [second["id"], first["id"]] and [e["newest"] for e in entries] == [True, False]
        v = rc.verify_code(conn, w.settings, first["code"])
    assert v["valid"] is True and v["newer"]["id"] == second["id"], "an older certificate stays valid and points at the newer one"
    assert json.loads(second["totals_json"])["not_checked_days"] == 0


def test_no_checked_night_means_no_certificate(w):
    with pytest.raises(rc.CertificateError) as e:
        _issue(w)
    assert e.value.code == "no_data"


# ---------------------------------------------------------------- automatic on the 1st

def test_the_automatic_certificate_waits_for_the_last_night_then_comes_once(w):
    november(w)
    with w.db.connection() as conn:
        conn.execute("DELETE FROM recording_proof_days WHERE day = '2026-11-30' AND camera_id = ?", (w.cams["כניסה"],))
    at = lambda h, m=0: dt.datetime(2026, 12, 1, h, m, tzinfo=UTC)  # noqa: E731 - local = UTC+2
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, at(1, 59)) is None, "03:59 local: before the check hour"
        assert rc.auto_due(conn, at(2, 30)) is None, "the last night of one camera is not checked yet"
    put(w, "כניסה", "2026-11-30")
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, at(2, 30)) == "2026-11"
    got = rc.janitor(w.db, w.settings, at(2, 30).timestamp())
    assert got["issued"] is True
    rc.reset()
    assert rc.janitor(w.db, w.settings, at(3, 0).timestamp()) is None, "one automatic certificate per month"
    with w.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT trigger, month, issued_by FROM recording_certificates").fetchall()
        assert [tuple(r) for r in rows] == [("auto", "2026-11", None)]
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'recording_certificate.issue'").fetchone()[0] == 1


def test_the_automatic_certificate_stops_waiting_after_the_grace_and_obeys_the_switches(w):
    for d in month_days()[:-1]:  # the last night never comes
        put(w, "לובי", d)
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, dt.datetime(2026, 12, 1, 4, 59, tzinfo=UTC)) is None
        assert rc.auto_due(conn, dt.datetime(2026, 12, 1, 5, 0, tzinfo=UTC)) == "2026-11", "check hour + 3 h"
    with w.db.connection() as conn:
        rp.save(conn, {"cert_auto": False})
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, DEC1 + dt.timedelta(hours=6)) is None
    with w.db.connection() as conn:
        rp.save(conn, {"cert_auto": True, "enabled": False})
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, DEC1 + dt.timedelta(hours=6)) is None
    with w.db.connection() as conn:
        rp.save(conn, {"enabled": True})
    with w.db.connection(mode="read") as conn:
        assert rc.auto_due(conn, dt.datetime(2027, 1, 1, 8, 0, tzinfo=UTC)) is None, "December has no checked night"


def test_the_janitor_looks_at_most_every_five_minutes(w):
    november(w)
    t = DEC1.timestamp()
    assert rc.janitor(w.db, w.settings, t)["issued"] is True
    assert rc.janitor(w.db, w.settings, t + 60) is None


def test_the_unique_automatic_index_and_the_trigger_check(w):
    import sqlite3

    november(w)
    row = _issue(w, trigger="auto")
    with w.db.connection() as conn:
        cols = "id, month, first_day, last_day, complete, trigger, issued_at, code, kid, statement, signature_json, model_json, model_sha256, totals_json"
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(f"INSERT INTO recording_certificates({cols}) VALUES ('aaaaaaaaaaaaaaaa','2026-11','a','b',1,'auto','t','C','k','s','{{}}','{{}}','x','{{}}')")
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(f"INSERT INTO recording_certificates({cols}) VALUES ('bbbbbbbbbbbbbbbb','2026-11','a','b',1,'cron','t','D','k','s','{{}}','{{}}','x','{{}}')")
    assert row["trigger"] == "auto"


def test_the_guard_list_holds_this_migrations_real_number(w):
    """The migration plan of 13.12 moved this file from 0236 (SHIFT-HANDOVER's number in the 2.64 train) to 0237: the start-up guard must name
    the number the file really has, and a database that recorded that number for another branch's migration still gets both tables."""
    from smplwise import db as dbmod

    import re

    made_here = re.compile(r"^CREATE TABLE (?:IF NOT EXISTS )?recording_certificates \(", re.M)
    files = [f for f in dbmod.MIGRATIONS_DIR.glob("*.sql") if made_here.search(f.read_text(encoding="utf-8"))]
    assert [f.name for f in files] == ["0237_recording_certificates.sql"]
    assert files[0].name[:4] in dbmod.GUARDED_MIGRATIONS
    with w.db.connection() as conn:  # another numbering recorded 237 without these tables
        conn.execute("DROP TABLE recording_certificate_files")
        conn.execute("DROP TABLE recording_certificates")
    added = w.db.ensure_migration_objects()
    assert {"recording_certificates", "recording_certificate_files"} <= set(added)
    with w.db.connection(mode="read") as conn:
        names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master").fetchall()}
    assert {"recording_certificates", "recording_certificate_files", "idx_recording_certificates_auto", "idx_recording_certificate_files_sha"} <= names


def test_old_certificates_are_pruned_with_their_files(w):
    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(lambda m: b"%PDF-1.7 x")
    rc.pdf_bytes(w.db, w.settings, row, "en")
    path = w.settings.data_dir / "recording_certificates" / f"{row['id']}-en.pdf"
    assert path.is_file()
    with w.db.connection() as conn:
        assert rc.prune(conn, w.settings, dt.datetime(2031, 11, 1, tzinfo=UTC)) == 0, "60 months are kept"
        assert rc.prune(conn, w.settings, dt.datetime(2031, 12, 1, tzinfo=UTC)) == 1
        assert conn.execute("SELECT COUNT(*) FROM recording_certificate_files").fetchone()[0] == 0
    assert not path.exists()


def test_the_mail_pull_gives_the_months_newest_pdf_or_nothing(w):
    november(w)
    assert rc.attachment(w.db, w.settings, "2026-11") is None
    row = _issue(w)
    cert_pdf.set_renderer(lambda m: b"%PDF-1.7 mail " + m["lang"].encode())
    name, data = rc.attachment(w.db, w.settings, "2026-11", "en")
    assert name == f"recording-certificate-2026-11-{row['code'][:4].lower()}-en.pdf" and data == b"%PDF-1.7 mail en"

    def broken(_m):
        raise cert_pdf.PdfError("pdf_unavailable")

    cert_pdf.set_renderer(broken)
    assert rc.attachment(w.db, w.settings, "2026-11", "he") is None, "a render failure never fails the mail"


# ---------------------------------------------------------------- the project backup (lead 13.12): tables and PDFs travel

def _pdf(model) -> bytes:
    return b"%PDF-1.7 certificate " + model["lang"].encode() + model["code"].encode()


def _archive(w):
    from smplwise.services import backup as backup_svc

    with w.db.connection(mode="read") as conn:
        snap = backup_svc.snapshot(conn)
        schema = backup_svc.schema_version(conn)
    return backup_svc.write_zip(w.settings, snap, "manual", schema)


def _restore(w, path, mode: str = "replace") -> dict:
    from smplwise.services import backup as backup_svc

    with w.db.connection() as conn:
        return backup_svc.restore(w.settings, conn, path, mode=mode, process_hooks=False)


def _rewrite(path, change) -> None:
    """Rewrite an archive member by member: `change(name, bytes)` returns the new bytes, or None to leave the member out."""
    import zipfile

    with zipfile.ZipFile(path) as z:
        members = [(i.filename, z.read(i.filename)) for i in z.infolist()]
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for name, data in members:
            new = change(name, data)
            if new is not None:
                z.writestr(name, new)


def _lose_everything(w) -> None:
    import shutil

    with w.db.connection() as conn:
        for t in ("recording_certificate_files", "recording_certificates", "recording_proof_days"):
            conn.execute(f"DELETE FROM {t}")
    shutil.rmtree(w.settings.data_dir / "recording_certificates", ignore_errors=True)


def test_the_backup_lists_the_evidence_tables_and_keeps_them_from_an_older_archive():
    from smplwise.services import backup as backup_svc

    tables = ["recording_proof_days", "recording_certificates", "recording_certificate_files"]
    assert set(tables) <= set(backup_svc.PROJECT_TABLES) and set(tables) <= backup_svc.KEEP_WHEN_ABSENT
    assert not set(tables) & backup_svc.NEVER_EXPORTED_TABLES
    assert backup_svc.restorable("recording_certificates/0123456789abcdef-he.pdf")
    for bad in ("recording_certificates/../keys/evidence.key", "recording_certificates/x.db", "recording_certificates/keys/a.pdf"):
        assert not backup_svc.restorable(bad), bad


def test_a_restored_certificate_still_verifies_by_code_qr_and_file(w):
    """Back up, lose the tables and the PDFs, restore (replace): the certificate verifies by code, QR text and the PDF byte for byte, and
    its stored PDF comes back from the archive (not made again)."""
    import zipfile

    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(_pdf)
    data, sha = rc.pdf_bytes(w.db, w.settings, row, "he")
    with w.db.connection(mode="read") as conn:
        nights = conn.execute("SELECT COUNT(*) FROM recording_proof_days").fetchone()[0]
    assert nights == 30 + 29 + 14  # november(): every night of לובי, חניון without the 5th, כניסה from the 17th
    path = _archive(w)
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        assert {"data/recording_proof_days.json", "data/recording_certificates.json", "data/recording_certificate_files.json"} <= names
        assert z.read(f"files/recording_certificates/{row['id']}-he.pdf") == data
        manifest = json.loads(z.read("manifest.json"))
    assert manifest["tables"]["recording_certificates"] == 1 and manifest["tables"]["recording_proof_days"] == nights
    assert not any("recording_certificates/" in m for m in manifest["missing_files"])
    # a second certificate issued after the archive: the restore takes the project back to the archive, and its PDF goes too
    later = rc.issue(w.db, w.settings, "2026-11", trigger="manual", now=DEC1 + dt.timedelta(hours=1))
    rc.pdf_bytes(w.db, w.settings, later, "en")
    later_pdf = w.settings.data_dir / "recording_certificates" / f"{later['id']}-en.pdf"
    assert later_pdf.is_file()

    res = _restore(w, path)
    assert res["tables"]["recording_certificates"] == 1 and res["tables"]["recording_certificate_files"] == 1
    assert res["tables"]["recording_proof_days"] == nights and res["files"] >= 1 and not res["skipped_unsafe"]
    assert not later_pdf.exists(), "the PDF of a certificate the restored project does not have is removed"
    stored = w.settings.data_dir / "recording_certificates" / f"{row['id']}-he.pdf"
    assert stored.read_bytes() == data

    def boom(_m):
        raise AssertionError("the restored PDF is served as it is, never made again")

    cert_pdf.set_renderer(boom)
    assert rc.pdf_bytes(w.db, w.settings, row, "he") == (data, sha)
    with w.db.connection(mode="read") as conn:
        restored = rc.get_row(conn, row["id"])
        by_code = rc.verify_code(conn, w.settings, row["code"])
        by_qr = rc.verify_qr(conn, w.settings, rc.qr_text(restored["statement"], json.loads(restored["signature_json"])))
        by_file = rc.verify_file(conn, w.settings, data)
        shown = rc.detail(conn, restored, w.settings)
        assert rc.get_row(conn, later["id"]) is None
    assert by_code["found"] and by_code["valid"] and by_code["certificate"]["id"] == row["id"]
    assert by_qr["found"] and by_qr["valid"] and by_qr["key"]["known"] is True
    assert by_file["valid"] and by_file["file"] == {"sha256": sha, "bytes": len(data), "lang": "he"}
    assert shown["signature"]["valid"] is True and [f["sha256"] for f in shown["files"]] == [sha]
    # the certificate's numbers came back with it (stage 1's nightly rows too: a new certificate of the month is the same)
    assert json.loads(restored["model_json"]) == json.loads(row["model_json"])


def test_an_archive_without_the_evidence_tables_keeps_the_current_certificates(w):
    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(_pdf)
    data, _ = rc.pdf_bytes(w.db, w.settings, row, "he")
    path = _archive(w)
    _rewrite(path, lambda name, b: None if name.startswith(("data/recording_", "files/recording_certificates/")) else b)  # an archive of 2.64
    res = _restore(w, path)
    assert {"recording_proof_days", "recording_certificates", "recording_certificate_files"} <= set(res["kept_current"])
    with w.db.connection(mode="read") as conn:
        assert rc.verify_code(conn, w.settings, row["code"])["valid"]
        assert rc.verify_file(conn, w.settings, data)["valid"]
        assert conn.execute("SELECT COUNT(*) FROM recording_proof_days").fetchone()[0] == 30 + 29 + 14


def test_an_archive_cannot_vouch_for_a_changed_pdf(w):
    """An archive is not signed: a changed PDF with a file record made to match it (the original record's signature kept) is restored, but
    the record is never trusted - the upload reads "unknown file", the download is made again from the signed model."""
    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(_pdf)
    data, sha = rc.pdf_bytes(w.db, w.settings, row, "he")
    path = _archive(w)
    forged = b"%PDF-1.7 certificate he 100.0% fine"
    fsha = hashlib.sha256(forged).hexdigest()

    def change(name, b):
        if name == f"files/recording_certificates/{row['id']}-he.pdf":
            return forged
        if name == "data/recording_certificate_files.json":
            recs = json.loads(b)
            for r in recs:
                r.update(sha256=fsha, bytes=len(forged))
            return json.dumps(recs).encode()
        return b

    _rewrite(path, change)
    _lose_everything(w)
    _restore(w, path)
    stored = w.settings.data_dir / "recording_certificates" / f"{row['id']}-he.pdf"
    assert stored.read_bytes() == forged, "the archive's file was written (a restore does not judge content)"
    with w.db.connection(mode="read") as conn:
        assert rc.verify_file(conn, w.settings, forged)["reason"] == "file_unknown"
        assert rc.detail(conn, rc.get_row(conn, row["id"]), w.settings)["files"] == []
        assert rc.verify_code(conn, w.settings, row["code"])["valid"], "the certificate itself is signed and still verifies"
    again, sha2 = rc.pdf_bytes(w.db, w.settings, row, "he")
    assert (again, sha2) == (data, sha) and stored.read_bytes() == data, "the download is made again from the signed model"
    with w.db.connection(mode="read") as conn:
        assert rc.verify_file(conn, w.settings, data)["valid"]
        assert rc.verify_file(conn, w.settings, forged)["reason"] == "file_unknown"


def test_a_file_record_written_straight_into_the_database_is_not_trusted(w):
    november(w)
    row = _issue(w)
    forged = b"%PDF-1.7 not handed out"
    with w.db.connection() as conn:
        conn.execute("INSERT INTO recording_certificate_files(certificate_id, lang, sha256, bytes, engine, created_at) VALUES (?, 'he', ?, ?, 'x', 't')",
                     (row["id"], hashlib.sha256(forged).hexdigest(), len(forged)))
    with w.db.connection(mode="read") as conn:
        assert rc.verify_file(conn, w.settings, forged)["reason"] == "file_unknown"


def test_unsafe_certificate_rows_of_an_archive_are_skipped(w):
    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(_pdf)
    rc.pdf_bytes(w.db, w.settings, row, "he")
    path = _archive(w)

    def change(name, b):
        if name == "data/recording_certificates.json":
            recs = json.loads(b)
            recs.append({**recs[0], "id": "../../evil", "code": "EVIL", "trigger": "manual"})
            return json.dumps(recs).encode()
        if name == "data/recording_certificate_files.json":
            recs = json.loads(b)
            recs.append({**recs[0], "certificate_id": "../x"})
            recs.append({**recs[0], "lang": "fr"})
            return json.dumps(recs).encode()
        return b

    _rewrite(path, change)
    res = _restore(w, path)
    assert res["skipped_unsafe"].get("recording_certificates") == 1 and res["skipped_unsafe"].get("recording_certificate_files") == 2
    with w.db.connection(mode="read") as conn:
        assert [r[0] for r in conn.execute("SELECT id FROM recording_certificates").fetchall()] == [row["id"]]
    assert not (w.settings.data_dir.parent / "evil").exists()


def test_on_another_installation_a_restored_certificate_names_the_key_it_lacks(w):
    """keys/ never travels: restored on another installation (another evidence key), the certificate is found but not taken as this
    installation's - "signed with a key this system does not know" - and its file records are not trusted either."""
    import shutil

    november(w)
    row = _issue(w)
    cert_pdf.set_renderer(_pdf)
    data, _ = rc.pdf_bytes(w.db, w.settings, row, "he")
    path = _archive(w)
    _lose_everything(w)
    shutil.rmtree(signing.keys_dir(w.settings))
    signing.ensure_active(w.settings)  # the new installation's own key
    _restore(w, path)
    with w.db.connection(mode="read") as conn:
        v = rc.verify_code(conn, w.settings, row["code"])
        assert v["found"] and v["valid"] is False and v["reason"] == "unknown_key" and v["key"]["known"] is False
        assert rc.verify_file(conn, w.settings, data)["reason"] == "file_unknown"


# ---------------------------------------------------------------- the routes: rights, audit, rate limit

def test_routes_rights_audit_and_rate_limit(w):
    november(w)
    cert_pdf.set_renderer(lambda m: b"%PDF-1.7 api " + m["lang"].encode())
    r = w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-11"})
    assert r.status_code == 201, r.text
    d = r.json()
    assert d["month"] == "2026-11" and d["complete"] is True and d["trigger"] == "manual" and d["issued_by"]
    assert d["signature"] == {"valid": True, "known": True, "retired": False} and d["model"]["totals"]["ok_pct"] == "93.2"
    assert d["qr"].startswith("SWRC1|") and len(d["code"]) == 19
    again = w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-11"})
    assert again.status_code == 429, "a double click makes one certificate"
    rc.reset()
    assert w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-10"}).json()["code"] == "certificate_no_data"
    assert w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-13"}).status_code == 422
    assert w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-11", "x": 1}).status_code == 422
    lst = w.c.get(f"{API}/recording-proof/certificates").json()
    assert [c["id"] for c in lst["certificates"]] == [d["id"]] and lst["can_issue"] is True and lst["months"] == ["2026-11"]
    assert lst["auto"] == {"on": True, "month": "2026-11", "at": "2026-12-01T02:00:00Z"}, "November's automatic one is still to come"
    one = w.c.get(f"{API}/recording-proof/certificates/{d['id']}")
    assert one.status_code == 200 and one.json()["model"]["cameras"][0]["marks"]
    assert w.c.get(f"{API}/recording-proof/certificates/ffffffffffffffff").status_code == 404
    assert w.c.get(f"{API}/recording-proof/certificates/not-an-id").status_code == 422
    pdf = w.c.get(f"{API}/recording-proof/certificates/{d['id']}/pdf", params={"lang": "en"})
    assert pdf.status_code == 200 and pdf.content == b"%PDF-1.7 api en" and pdf.headers["content-type"] == "application/pdf"
    assert f'recording-certificate-2026-11-{d["code"][:4].lower()}-en.pdf' in pdf.headers["content-disposition"]
    assert pdf.headers["x-certificate-code"] == d["code"]
    alias = w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-11", "lang": "en"})
    assert alias.status_code == 200 and alias.content == pdf.content, "stage 1's address serves the signed certificate"
    assert w.c.get(f"{API}/recording-proof/certificate.pdf").status_code == 200, "no month: the newest"
    assert w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-10"}).json()["code"] == "certificate_not_issued"
    assert w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-1x"}).status_code == 422
    v = w.c.post(f"{API}/recording-proof/certificates/verify", json={"code": d["code"]})
    assert v.status_code == 200 and v.json()["valid"] is True and v.json()["site"] == ""
    assert w.c.post(f"{API}/recording-proof/certificates/verify", json={"qr": d["qr"]}).json()["valid"] is True
    for bad in ({}, {"code": "x", "qr": "y"}, {"code": 5}, {"code": "x" * 1001}, {"code": "x", "other": 1}):
        assert w.c.post(f"{API}/recording-proof/certificates/verify", json=bad).status_code == 422, bad
    f = w.c.post(f"{API}/recording-proof/certificates/verify-file", content=pdf.content, headers={"content-type": "application/pdf"})
    assert f.status_code == 200 and f.json()["valid"] is True and f.json()["file"]["lang"] == "en"
    assert w.c.post(f"{API}/recording-proof/certificates/verify-file", content=b"", headers={"content-type": "application/pdf"}).status_code == 422
    # a site administrator reads, downloads and verifies; issuing needs system.configure; an operator gets nothing
    bind(w.c, w.settings, "boss", "site_admin", "installation", "*")
    boss = as_user("boss")
    b = w.c.get(f"{API}/recording-proof/certificates", headers=boss)
    assert b.status_code == 200 and b.json()["can_issue"] is False
    assert w.c.get(f"{API}/recording-proof/certificates/{d['id']}/pdf", headers=boss).status_code == 200
    assert w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-11"}, headers=boss).status_code == 403
    bind(w.c, w.settings, "ops", "operator", "installation", "*")
    ops = as_user("ops")
    for call in (lambda: w.c.get(f"{API}/recording-proof/certificates", headers=ops),
                 lambda: w.c.get(f"{API}/recording-proof/certificates/{d['id']}", headers=ops),
                 lambda: w.c.get(f"{API}/recording-proof/certificates/{d['id']}/pdf", headers=ops),
                 lambda: w.c.get(f"{API}/recording-proof/certificate.pdf", headers=ops),
                 lambda: w.c.post(f"{API}/recording-proof/certificates/verify", json={"code": d["code"]}, headers=ops),
                 lambda: w.c.post(f"{API}/recording-proof/certificates/verify-file", content=pdf.content, headers={**ops, "content-type": "application/pdf"})):
        assert call().status_code == 403
    with w.db.connection(mode="read") as conn:
        count = lambda a: conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = ?", (a,)).fetchone()[0]  # noqa: E731
        assert count("recording_certificate.issue") == 1
        assert count("recording_certificate.download") == 4, "every download, also through stage 1's address"
        assert count("recording_certificate.verify") == 3
        detail = json.loads(conn.execute("SELECT details_json FROM audit_log WHERE action = 'recording_certificate.download' LIMIT 1").fetchone()[0])
        assert detail["month"] == "2026-11" and set(detail) == {"month", "lang", "sha256", "code"}


# ---------------------------------------------------------------- the real document (fpdf2), read back

def _real_doc(w, lang: str) -> tuple[bytes, dict]:
    pytest.importorskip("fpdf")
    november(w)
    with w.db.connection() as conn:
        rp.save(conn, {rp.SITE_NAME_KEY: "מגדל הדוגמה"})
    row = _issue(w)
    m = rc.doc_model(row, lang)
    return engine.render_fpdf2(m), m


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_real_pdf_reads_back_with_the_numbers_the_names_and_the_code(w, lang):
    pymupdf = pytest.importorskip("pymupdf")
    data, m = _real_doc(w, lang)
    assert data.startswith(b"%PDF-") and len(data) < cert_pdf.MAX_PAGES * 60_000
    doc = pymupdf.open(stream=data, filetype="pdf")
    text = "\n".join(p.get_text() for p in doc).replace("‎", "")
    flat = " ".join(text.split())
    words = set(flat.split(" "))
    L = engine.LABELS[lang]
    for needle in (m["code"], "93.2%", "2026", "Asia/Jerusalem"):
        assert needle in flat, needle
    for name in ("לובי", "חניון", "כניסה", "מגדל", "הדוגמה"):
        assert name in words or name in flat, name
    if lang == "he":
        assert "תעודת" in words and "חודשית" in words and "נבדקו" in words and "נובמבר" in words
    else:
        assert "Monthly recording certificate" in flat and "November 2026" in flat and "Days not checked" in flat
        assert L["n_added"].format(d="17.11.2026") in flat, "the camera added mid-month says so"
        assert L["page_of"].format(n=1, total=doc.page_count) in flat
    assert doc.metadata.get("creationDate", "").startswith("D:20261201"), "the creation date is the issue time: the same model, the same bytes"
    assert engine.render_fpdf2(m) == data, "deterministic"


def test_the_document_lines_and_plural_words(w):
    assert engine.count_words(1, "gaps", "en") == "1 gap" and engine.count_words(3, "gaps", "en") == "3 gaps"
    assert engine.count_words(1, "gaps", "he") == "חור אחד" and engine.count_words(2, "cams", "he") == "2 מצלמות"
    assert engine.duration(11700, "he") == "3 שע׳ 15 דק׳" and engine.duration(3000, "en") == "50 min" and engine.duration(86400, "en") == "24 h"
    assert engine.duration(20, "en") == "1 min", "a gap is never printed as 0 minutes"
    assert engine.rtl_value("93.2%") == "‎93.2%" and engine.rtl_value("לובי") == "לובי"
    assert engine.month_title("2026-11", "he") == "נובמבר 2026"


def test_the_render_child_is_launched_with_its_own_module_and_limits(monkeypatch):
    seen = {}

    def fake_child(job, timeout, *, module, what, error, logger):
        seen.update(job=job, timeout=timeout, module=module, what=what, error=error)
        return b"%PDF-1.7 child", "fpdf2"

    monkeypatch.setattr(cert_pdf, "run_report_child", fake_child)
    assert cert_pdf.render({"m": 1}) == b"%PDF-1.7 child" and cert_pdf.LAST_ENGINE["engine"] == "fpdf2"
    assert seen["module"] == "smplwise.services.recording_certificate_engine" and seen["error"] is cert_pdf.PdfError
    assert seen["job"]["engine"] == "fpdf2" and seen["job"]["max_pages"] == cert_pdf.MAX_PAGES and seen["timeout"] >= 90
    monkeypatch.setattr(cert_pdf, "run_report_child", lambda *a, **k: (b"%PDF-" + b"x" * 30_000_000, "fpdf2"))
    with pytest.raises(cert_pdf.PdfError) as e:
        cert_pdf.render({"m": 1})
    assert e.value.code == "pdf_too_large"


def test_the_child_job_renders_with_fpdf2(w):
    pytest.importorskip("fpdf")
    november(w)
    row = _issue(w)
    pdf, used = engine.run_job({"model": rc.doc_model(row, "en")})
    assert used == "fpdf2" and pdf.startswith(b"%PDF-")
    with pytest.raises(engine.RenderRefused):
        engine.run_job({"model": rc.doc_model(row, "en"), "max_pages": 1})
