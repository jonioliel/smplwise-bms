"""REPORTS-SCOPE-2660: a reader from whom a deny takes a camera away (on the camera itself, or on its floor, building or site) no longer reads
that camera's name, gaps and nights in the lists and summaries about every camera: the recording proof (GET /recording-proof, POST
/recording-proof/check), its month (GET /recording-proof/month) and the recording section of the monthly building report (the preview, the
PDF and its fallback, the summary line that the e-mail and WhatsApp carry). The camera is left out, the reader is told how many cameras are
not shown (never which), and every total is counted over the cameras shown only. The certificate - one signed document about every camera -
stays refused (REPORTS-ACCESS-2660). The scheduled e-mail: tests/test_reports_scope_delivery_2660.py.

Per path: a denied camera, a denied floor, a deny through a group, an expired deny (takes nothing away) and the plain installation-wide reader
(exactly what he read before: the system administrator's answer). Fixtures: RECORDING-CERT-2650's November (לובי on the first floor, חניון
with the month's gaps on the second, כניסה on no map) and REPORTS-ACCESS-2660's places and bindings."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest
from conftest import as_user, bind
from insight215_fixtures import switch
from test_recording_certificate_2650 import DEC1, _clean, clock, november, w  # noqa: F401 - the certificate's own fixtures (three cameras, November 2026)
from test_reports_access_2660 import _deny, _places

from smplwise.db import new_id, now_iso, permission_revision
from smplwise.services import building_report as br
from smplwise.services import building_report_pdf as bpdf
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl

API = "/api/v1"
MONTH = {"month": "2026-11"}
REPORT = {"month": "2026-11", "sections": "summary,recording"}
CASES = ["camera", "floor", "group", "expired", "none"]
HIDES = {"camera": True, "floor": True, "group": True, "expired": False, "none": False}


@pytest.fixture()
def site(w, monkeypatch):  # noqa: F811
    """November stored, the places drawn, the report switched on and its clock on 1.12; dana reads the reports of the installation."""
    from smplwise.routers import insights as ir

    november(w)
    w.places = _places(w)
    switch(w.db, ic.SW_REPORT)
    monkeypatch.setattr(ir, "now_ts", lambda: DEC1.timestamp())
    bind(w.c, w.settings, "dana", "site_admin", "installation", "*")
    return w


def _group_deny(w, user: str, role: str, scope_type: str, scope_id: str) -> None:  # noqa: F811
    gid = new_id()
    with w.db.connection() as conn:
        conn.execute("INSERT INTO groups(id, name, created_at) VALUES (?, ?, ?)", (gid, "שומרי חניון", now_iso()))
        conn.execute("INSERT INTO group_members(group_id, user_id) VALUES (?, ?)", (gid, f"dev-{user}"))
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'group', ?, ?, ?, ?, 'deny', ?, 'test', ?)", (new_id(), gid, role, scope_type, scope_id, permission_revision(conn), now_iso()))


def _expired_deny(w, user: str, role: str, scope_type: str, scope_id: str) -> None:  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at, expires_at) "
                     "VALUES (?, 'user', ?, ?, ?, ?, 'deny', ?, 'test', ?, '2020-01-01T00:00:00Z')",
                     (new_id(), f"dev-{user}", role, scope_type, scope_id, permission_revision(conn), now_iso()))


def take_away(w, case: str, user: str = "dana", role: str = "site_admin") -> None:  # noqa: F811
    """The case's deny on חניון (the camera with the month's gaps), or none."""
    cam, floor = w.cams["חניון"], w.places["f2"]
    if case == "camera":
        _deny(w, user, role, "camera", cam)
    elif case == "floor":
        _deny(w, user, role, "floor", floor)
    elif case == "group":
        _group_deny(w, user, role, "floor", floor)
    elif case == "expired":
        _expired_deny(w, user, role, "floor", floor)


def _get(w, path: str, who: dict[str, str] | None = None, **params) -> dict:  # noqa: F811
    r = w.c.get(f"{API}/{path}", params=params or None, headers=who or {})
    assert r.status_code == 200, r.text
    return r.json()


def _words(body: object) -> str:
    return json.dumps(body, ensure_ascii=False)


def _same_but(a: dict, b: dict, *keys: str) -> None:
    assert {k: v for k, v in a.items() if k not in keys} == {k: v for k, v in b.items() if k not in keys}


# ================================================================ GET /recording-proof (the storage screen's card)

@pytest.mark.parametrize("case", CASES)
def test_the_newest_night_leaves_out_a_camera_taken_away_and_says_how_many(site, case):
    w = site  # noqa: F811 - the world of the `site` fixture
    full = _get(w, "recording-proof")  # the system administrator, no deny
    assert full["hidden"] == 0 and {c["name"] for c in full["cameras"]} == {"לובי", "חניון", "כניסה"}
    take_away(w, case)
    got = _get(w, "recording-proof", as_user("dana"))
    if not HIDES[case]:
        _same_but(got, full, "can_manage")
        return
    assert {c["name"] for c in got["cameras"]} == {"לובי", "כניסה"} and got["hidden"] == 1
    assert "חניון" not in _words(got) and w.cams["חניון"] not in _words(got), "never named, never its id"
    shown = sum(got["counts"][k] for k in ("ok", "warn", "unknown", "excluded", "off", "filling", "weaker"))
    assert shown == 2 and got["progress"]["total"] == 2, "every count is of the cameras shown"
    assert got["counts"]["gap"] == sum(c["gap_state"] == "gap" for c in got["cameras"])


def test_an_administrator_with_a_deny_reads_the_same_on_the_card_and_after_check_again(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    take_away(w, "floor", user="joni", role="system_admin")
    got = _get(w, "recording-proof")
    assert {c["name"] for c in got["cameras"]} == {"לובי", "כניסה"} and got["hidden"] == 1 and got["can_manage"] is True
    r = w.c.post(f"{API}/recording-proof/check")
    assert r.status_code == 200, r.text
    assert {c["name"] for c in r.json()["cameras"]} == {"לובי", "כניסה"} and r.json()["hidden"] == 1


def test_a_deny_of_another_permission_takes_nothing_away_from_the_proof(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    with w.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('liveonly', 'שידור חי', ?, ?, ?)", (json.dumps(["video.live"]), now_iso(), now_iso()))
    _deny(w, "dana", "liveonly", "floor", w.places["f2"])  # live video of the floor alone, not the reports
    got = _get(w, "recording-proof", as_user("dana"))
    assert got["hidden"] == 0 and len(got["cameras"]) == 3


def test_a_deny_of_the_viewer_role_takes_the_camera_from_the_proof_too(site):
    """CAMERA-DENY-REST-2790: the viewer role carries the camera list, so its deny closes the camera on every page."""
    w = site  # noqa: F811 - the world of the `site` fixture
    _deny(w, "dana", "viewer", "floor", w.places["f2"])
    got = _get(w, "recording-proof", as_user("dana"))
    assert got["hidden"] == 1 and {c["name"] for c in got["cameras"]} == {"לובי", "כניסה"} and "חניון" not in _words(got)


# ================================================================ GET /recording-proof/month

@pytest.mark.parametrize("case", CASES)
def test_the_month_counts_its_totals_over_the_cameras_shown(site, case):
    w = site  # noqa: F811 - the world of the `site` fixture
    full = _get(w, "recording-proof/month", **MONTH)
    assert full["totals"]["hidden"] == 0 and full["totals"]["gaps"] == 3 and full["totals"]["cameras"] == 3
    take_away(w, case)
    got = _get(w, "recording-proof/month", as_user("dana"), **MONTH)
    if not HIDES[case]:
        assert got == full, "the plain installation-wide reader reads exactly what he read before"
        return
    assert [c["name"] for c in got["cameras"]] == ["כניסה", "לובי"] and "חניון" not in _words(got)
    t = got["totals"]
    assert (t["cameras"], t["hidden"], t["gaps"], t["gap_s"], t["below"]) == (2, 1, 0, 0, 0), "the gaps of the camera not shown are not counted"
    assert t["unknown_days"] == sum(c["days_unknown"] + t["days"] - c["days_checked"] for c in got["cameras"])


def test_every_camera_taken_away_leaves_an_empty_month_that_says_so(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    _deny(w, "dana", "site_admin", "site", w.places["site"])  # both floors
    _deny(w, "dana", "site_admin", "camera", w.cams["כניסה"])  # and the camera on no map
    got = _get(w, "recording-proof/month", as_user("dana"), **MONTH)
    assert got["cameras"] == [] and got["totals"]["hidden"] == 3 and got["totals"]["cameras"] == 0 and got["totals"]["clean"] is False
    view = _get(w, "recording-proof", as_user("dana"))
    assert view["cameras"] == [] and view["hidden"] == 3 and view["progress"]["total"] == 0


# ================================================================ the building report: preview, PDF, fallback, summary line

def _preview(w, who: dict[str, str] | None = None, lang: str = "he") -> dict:  # noqa: F811
    return _get(w, "reports/building/preview", who, **REPORT, lang=lang)


def _outputs(m: dict) -> dict[str, str]:
    """Everything the report prints from one model: the PDF's HTML, the fallback's lines, the mail, the WhatsApp text."""
    mail = dl.email_message(m)
    return {"pdf": br.html_of(m), "plain": "\n".join(t for t, _ in br.plain_lines(m)), "mail": mail.text, "mail html": mail.html,
            "whatsapp": dl.whatsapp_text(m), "summary": _words(m["data"]["summary"])}


@pytest.mark.parametrize("case", CASES)
@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_report_leaves_the_camera_out_of_its_recording_section_everywhere(site, case, lang):
    w = site  # noqa: F811 - the world of the `site` fixture
    full = _preview(w, lang=lang)
    assert full["data"]["recording"]["totals"]["hidden"] == 0
    take_away(w, case)
    got = _preview(w, as_user("dana"), lang=lang)
    rec = got["data"]["recording"]
    L = br.LABELS[lang]
    if not HIDES[case]:
        _same_but(got, full, "generated", "digest")
        assert rec == full["data"]["recording"]
        for name, text in _outputs(got).items():
            assert L["s_rec_hidden"].format(n=1) not in text, name
        return
    assert [c["name"] for c in rec["cameras"]] == ["כניסה", "לובי"] and rec["totals"]["hidden"] == 1 and rec["totals"]["gaps"] == 0
    line = br.recording_text(rec, lang)
    assert L["s_rec_hidden"].format(n=1) in line
    for name, text in _outputs(got).items():
        assert "חניון" not in text, f"{name}: the camera taken away is never named"
        assert L["s_rec_hidden"].format(n=1) in text or L["rec_hidden"].format(n=1) in text, f"{name}: says how many are not shown"
    for name in ("pdf", "plain"):
        assert L["rec_hidden"].format(n=1) in _outputs(got)[name].replace("&#x27;", "'"), name


def test_a_month_clean_on_the_cameras_shown_says_so_of_the_cameras_shown(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    take_away(w, "floor")
    with w.db.connection() as conn:  # כניסה checked on every night: the cameras shown are clean
        conn.execute("UPDATE cameras SET created_at = '2026-01-01T00:00:00Z' WHERE id = ?", (w.cams["כניסה"],))
    from test_recording_certificate_2650 import month_days, put

    for d in month_days()[:16]:
        put(w, "כניסה", d)
    got = _preview(w, as_user("dana"))
    t = got["data"]["recording"]["totals"]
    assert t["clean"] is True and t["hidden"] == 1
    L = br.LABELS["he"]
    for name in ("pdf", "plain"):
        text = _outputs(got)[name]
        assert L["rec_clean_shown"] in text and L["rec_clean"] not in text, f"{name}: never 'every camera' while one is not shown"


def test_every_camera_taken_away_leaves_the_section_out_for_lack_of_permission(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    _deny(w, "dana", "site_admin", "site", w.places["site"])
    _deny(w, "dana", "site_admin", "camera", w.cams["כניסה"])
    got = _preview(w, as_user("dana"))
    assert "recording" not in got["sections"] and {"section": "recording", "reason": "not_permitted"} in got["omitted"]
    assert "recording" not in got["data"] and "לובי" not in _words(got)
    assert br.listed_omitted(got) == [{"section": "recording", "reason": "not_permitted"}], "named with its reason, never 'nothing to report'"
    assert "הוכחת הקלטה" not in br.nothing_line(got)


def test_the_pdf_handed_out_is_made_from_the_same_model_and_its_audit_row_counts_what_was_left_out(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    seen: dict = {}

    def fake(model):
        seen["model"] = model
        return b"%PDF-1.4 fake"

    take_away(w, "camera")
    bpdf.set_renderer(fake)
    try:
        r = w.c.get(f"{API}/reports/building.pdf", params=REPORT, headers=as_user("dana"))
        assert r.status_code == 200, r.text
    finally:
        bpdf.set_renderer(None)
    rec = seen["model"]["data"]["recording"]
    assert [c["name"] for c in rec["cameras"]] == ["כניסה", "לובי"] and rec["totals"]["hidden"] == 1
    with w.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'reports.building.pdf' ORDER BY id DESC LIMIT 1").fetchone()
    details = json.loads(row["details_json"])
    assert details["hidden_cameras"] == 1 and "חניון" not in row["details_json"] and w.cams["חניון"] not in row["details_json"]


def test_the_plain_reader_s_pdf_audit_row_is_as_before(site):
    w = site  # noqa: F811 - the world of the `site` fixture
    bpdf.set_renderer(lambda model: b"%PDF-1.4 fake")
    try:
        assert w.c.get(f"{API}/reports/building.pdf", params=REPORT, headers=as_user("dana")).status_code == 200
    finally:
        bpdf.set_renderer(None)
    with w.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'reports.building.pdf' ORDER BY id DESC LIMIT 1").fetchone()
    assert "hidden_cameras" not in json.loads(row["details_json"])


def test_the_certificate_stays_refused_and_nothing_else_is(site):
    """The lists are trimmed; the signed document cannot be, and keeps its refusal (REPORTS-ACCESS-2660). No list route refuses."""
    w = site  # noqa: F811 - the world of the `site` fixture
    take_away(w, "floor")
    dana = as_user("dana")
    for path in ("recording-proof", "recording-proof/month", "reports/building/preview"):
        assert w.c.get(f"{API}/{path}", params=REPORT if path.startswith("reports") else None, headers=dana).status_code == 200, path
    body = w.c.get(f"{API}/recording-proof/certificates", headers=dana).json()
    assert body["code"] == "forbidden" and body["details"]["reason"] == "camera_denied"


FRONT = Path(__file__).resolve().parents[3] / "frontend" / "src" / "i18n"
PACKS = {"insights": {"he": FRONT / "insights.ts", "en": FRONT / "lang" / "en" / "i18n" / "insights.ts"},
         "recording-proof": {"he": FRONT / "recording-proof.ts", "en": FRONT / "lang" / "en" / "i18n" / "recording-proof.ts"}}


def screen_word(pack: str, lang: str, key: str) -> str:
    m = re.search(rf"^\s+{key}: '((?:[^'\\]|\\.)*)'", PACKS[pack][lang].read_text(encoding="utf-8"), re.M)
    assert m, f"{key} is missing in the {lang} {pack} pack"
    return m.group(1).replace("\\'", "'")


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_screen_s_words_are_the_document_s_words(lang):
    """The preview says what the PDF says (as tests/test_recording_proof_review_2641.py checks for the other remarks), and the storage card
    says it in the same words, for its counts."""
    L = br.LABELS[lang]
    for screen, doc in (("recHidden", "rec_hidden"), ("recHiddenN", "s_rec_hidden"), ("recCleanShown", "rec_clean_shown")):
        assert screen_word("insights", lang, screen) == L[doc], screen
    card = screen_word("recording-proof", lang, "noteHidden")
    assert card.split("{n}")[0] == L["rec_hidden"].split("{n}")[0], "the same opening words on the card and in the report"


def test_the_day_boundaries_are_untouched(site):
    """The month the reader reads is the administrator's month: the same first and last night, the same zone."""
    w = site  # noqa: F811 - the world of the `site` fixture
    take_away(w, "camera")
    full, got = _get(w, "recording-proof/month", **MONTH), _get(w, "recording-proof/month", as_user("dana"), **MONTH)
    assert (got["first_day"], got["last_day"], got["timezone"], got["totals"]["days"]) == (full["first_day"], full["last_day"], full["timezone"], full["totals"]["days"])
    assert dt.date.fromisoformat(got["last_day"]) == dt.date(2026, 11, 30)
