"""REPORTS-SCOPE-2660, the monthly e-mail: the report a person receives is built with his own permissions (MONTHLY-REPORT-EMAIL-2650), so a
camera a deny takes away from him is left out of its recording section and its summary line says how many cameras are not shown. The signed
recording certificate - one document about every camera, refused to him on the screen (REPORTS-ACCESS-2660) - does not go along with HIS
mail either, and his mail does not tell him to download it in Arx (he cannot). Everybody else's mail of the same month is unchanged.

The fixtures are the delivery's own (tests/test_monthly_report_email_2650.py: September 2026, sent on 1.10 at 09:00) with two cameras and
their nightly rows; the certificate's module is the stand-in of tests/test_monthly_report_review_2650.py."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user
from insight215_fixtures import API
import test_monthly_report_email_2650 as base
from test_monthly_report_email_2650 import FAKE_PDF, NOTIFY, SEND, _camera, enable, ledger, post, set_email
from test_monthly_report_review_2650 import CERT, _cert_module, _cert_on, _good

from smplwise.db import new_id, now_iso, permission_revision
from smplwise.services import building_report as br
from smplwise.services import building_report_pdf as bpdf
from smplwise.services import insights_delivery as dl
from smplwise.services import notify_email as ne
from smplwise.services import recording_proof as rp

w, box = base.w, base.box  # the fixtures of the feature's tests, reused
CERT_WORDS = "תעודת ההקלטה"


def _nights(w) -> None:
    """לובי (c1) and חניון (c2), both checked on every night of September; חניון had a gap on the 7th."""
    with w["db"].connection() as conn:
        _camera(conn, "c1", 1, "לובי")
        _camera(conn, "c2", 2, "חניון")
        for d in range(1, 31):
            for cid in ("c1", "c2"):
                gap = cid == "c2" and d == 7
                rp.store_result(conn, rp.DayResult(
                    camera_id=cid, day=dt.date(2026, 9, d).isoformat(), recorder_id="r1", expect="continuous", gap_state="gap" if gap else "ok",
                    retention_state="ok", coverage="complete", day_s=86400, recorded_s=86400 - (3600 if gap else 0), gap_s=3600 if gap else 0,
                    longest_gap_s=3600 if gap else 0, gaps=[["2026-09-07T07:00:00Z", "2026-09-07T08:00:00Z"]] if gap else [], days_kept=20.0,
                    days_source="oldest_recording", oldest_at="2026-08-01T00:00:00Z", target_days=14, gap_min=30, checked_at="2026-09-30T02:00:00Z"))


def _reader(w, user: str, deny: bool) -> None:
    """`user` holds the report card and the report at the installation (a custom role); with `deny`, the camera חניון is taken away."""
    w["c"].get(f"{API}/me", headers=as_user(user))
    r = w["c"].post(f"{API}/access/roles", json={"name": f"Reports {user}", "permissions": ["insights.manage", "reports.building"], "sensitive": []})
    assert r.status_code in (200, 201), r.text
    role = r.json()["id"]
    b = w["c"].post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": f"dev-{user}", "role_id": role, "scope_type": "installation", "scope_id": "*"})
    assert b.status_code == 201, b.text
    if deny:
        with w["db"].connection() as conn:
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                         "VALUES (?, 'user', ?, ?, 'camera', 'c2', 'deny', ?, 'test', ?)", (new_id(), f"dev-{user}", role, permission_revision(conn), now_iso()))
    set_email(w["db"], f"dev-{user}", f"{user}@example.com")


@pytest.fixture()
def models(monkeypatch):
    """The model of every PDF rendered, in order (the PDF itself stays the fake)."""
    seen: list[dict] = []
    bpdf.set_renderer(lambda model: seen.append(model) or FAKE_PDF)
    yield seen
    bpdf.set_renderer(None)


def _rec(model: dict) -> dict:
    return model["data"]["recording"]


def test_the_test_send_of_a_reader_with_a_denied_camera_leaves_it_out_and_carries_no_certificate(w, box, models, monkeypatch):
    _nights(w)
    enable(w)
    _cert_module(monkeypatch, _good)
    assert _cert_on(w).status_code == 200
    _reader(w, "dana", deny=True)
    got = post(w, "test", {"to": "me"}, "dana")
    assert got.status_code == 200 and got.json()["status"] == "sent", got.text
    mail = box[-1]
    assert [a.data for a in mail.r.attachments] == [FAKE_PDF], "the signed certificate names every camera: not for him"
    assert CERT_WORDS not in mail.r.text, "no 'attached' and no 'download it in Arx': he cannot"
    assert "חניון" not in mail.r.text and br.LABELS["he"]["s_rec_hidden"].format(n=1) in mail.r.text
    rec = _rec(models[-1])
    assert [c["name"] for c in rec["cameras"]] == ["לובי"] and rec["totals"]["hidden"] == 1 and rec["totals"]["gaps"] == 0
    ne.reset_state()


def test_the_test_send_of_a_plain_reader_is_unchanged(w, box, models, monkeypatch):
    _nights(w)
    enable(w)
    _cert_module(monkeypatch, _good)
    assert _cert_on(w).status_code == 200
    _reader(w, "rina", deny=False)
    assert post(w, "test", {"to": "me"}, "rina").json()["status"] == "sent"
    mail = box[-1]
    assert [a.data for a in mail.r.attachments] == [FAKE_PDF, CERT] and "גם תעודת ההקלטה החתומה של החודש מצורפת." in mail.r.text
    assert br.LABELS["he"]["s_rec_hidden"].format(n=1) not in mail.r.text
    rec = _rec(models[-1])
    assert [c["name"] for c in rec["cameras"]] == ["חניון", "לובי"] and rec["totals"]["hidden"] == 0 and rec["totals"]["gaps"] == 1
    ne.reset_state()


def test_the_scheduled_month_gives_each_recipient_his_own_view(w, box, models, monkeypatch):
    """The notification addresses get the administrator's report with the certificate; dana, chosen by name, her own - without both."""
    _nights(w)
    _reader(w, "dana", deny=True)
    enable(w, email_users=["dev-dana"])
    _cert_module(monkeypatch, _good)
    assert _cert_on(w).status_code == 200
    for _ in range(3):  # one pass makes one heavy step (re-review M2): her own model is rendered by the next pass
        dl.process(w["db"], SEND, settings=w["settings"])
    by_to = {m.to: m for m in box}
    assert set(by_to) == {*NOTIFY, "dana@example.com"}, [m.to for m in box]
    for to in NOTIFY:
        assert [a.data for a in by_to[to].r.attachments] == [FAKE_PDF, CERT]
    mine = by_to["dana@example.com"]
    assert [a.data for a in mine.r.attachments] == [FAKE_PDF] and CERT_WORDS not in mine.r.text and "חניון" not in mine.r.text
    assert {r["status"] for r in ledger(w)} == {"sent"}
    hidden = sorted(_rec(m)["totals"]["hidden"] for m in models)
    assert hidden[0] == 0 and hidden[-1] == 1, "one model for the addresses, one for dana"
