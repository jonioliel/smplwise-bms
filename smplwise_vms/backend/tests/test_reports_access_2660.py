"""REPORTS-ACCESS-2660: who reads the monthly recording certificates (the list, the details, the download), and the date of the last site
handover report on its settings card.

The certificates - negative first. Refused: nobody's user, an operator, a viewer, a site administrator of ONE site (the document is about the
whole installation), and a site administrator of the installation from whom a deny takes one camera or one floor away (the signed document
names every camera and cannot be cut). Allowed, read only: a site administrator of the installation and a custom role that holds nothing but
`reports.building`; neither issues nor reads or writes the settings. A system administrator reads and issues as before.

The handover summary says when the last report was made, which copy and in which language - never by whom - and only for a PDF that was
really handed out."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from test_recording_certificate_2650 import _clean, clock, november, w  # noqa: F401 - the certificate's own fixtures (three cameras, November 2026)

from smplwise.db import Database, new_id, now_iso, permission_revision
from smplwise.services import recording_certificate as rc
from smplwise.services import recording_certificate_pdf as cert_pdf
from smplwise.services import site_handover_pdf as hpdf

API = "/api/v1"
CERTS = f"{API}/recording-proof/certificates"


@pytest.fixture()
def cert(w):  # noqa: F811
    """November's certificate, issued by the system administrator; a fake renderer."""
    november(w)
    cert_pdf.set_renderer(lambda m: b"%PDF-1.7 access " + m["lang"].encode())
    r = w.c.post(CERTS, json={"month": "2026-11"})
    assert r.status_code == 201, r.text
    rc.reset()  # the next "issue now" is judged by the right, not by the 30 seconds
    return r.json()


def _places(w) -> dict[str, str]:  # noqa: F811
    """One site, one building, two floors; לובי is on the first floor, חניון on the second, כניסה on no map."""
    ids = {"site": new_id(), "building": new_id(), "f1": new_id(), "f2": new_id()}
    at = now_iso()
    with w.db.connection() as conn:
        conn.execute("INSERT INTO sites(id, name, created_at, updated_at) VALUES (?, 'אתר', ?, ?)", (ids["site"], at, at))
        conn.execute("INSERT INTO buildings(id, site_id, name, created_at, updated_at) VALUES (?, ?, 'בניין', ?, ?)", (ids["building"], ids["site"], at, at))
        for key, name, cam in (("f1", "קומה 1", "לובי"), ("f2", "קומה 2", "חניון")):
            asset, version = new_id(), new_id()
            conn.execute("INSERT INTO floors(id, building_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", (ids[key], ids["building"], name, at, at))
            conn.execute("INSERT INTO plan_assets(id, floor_id, original_name, mime, sha256, bytes, page_count, storage_path, created_at) "
                         "VALUES (?, ?, 'p.png', 'image/png', 'x', 1, 1, 'x', ?)", (asset, ids[key], at))
            conn.execute("INSERT INTO plan_versions(id, floor_id, asset_id, width_px, height_px, image_path, status, created_at, published_at) "
                         "VALUES (?, ?, ?, 100, 100, 'x', 'published', ?, ?)", (version, ids[key], asset, at, at))
            conn.execute("INSERT INTO map_anchors(id, floor_id, plan_version_id, resource_type, resource_id, x, y, layer_id, effective_from, updated_at) "
                         "VALUES (?, ?, ?, 'camera', ?, 0.5, 0.5, 'cameras', ?, ?)", (new_id(), ids[key], version, w.cams[cam], at, at))
    return ids


def _role(w, role_id: str, *permissions: str) -> None:  # noqa: F811
    at = now_iso()
    with w.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", (role_id, role_id, json.dumps(list(permissions)), at, at))


def _deny(w, user: str, role: str, scope_type: str, scope_id: str) -> None:  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, ?, ?, 'deny', ?, 'test', ?)", (new_id(), f"dev-{user}", role, scope_type, scope_id, permission_revision(conn), now_iso()))


def _reads(w, cert: dict, who: dict[str, str]) -> dict[str, int]:  # noqa: F811
    """The status of every route that reads, downloads or checks a certificate."""
    pdf_type = {**who, "content-type": "application/pdf"}
    return {
        "list": w.c.get(CERTS, headers=who).status_code,
        "details": w.c.get(f"{CERTS}/{cert['id']}", headers=who).status_code,
        "pdf": w.c.get(f"{CERTS}/{cert['id']}/pdf", headers=who).status_code,
        "month pdf": w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-11"}, headers=who).status_code,
        "verify": w.c.post(f"{CERTS}/verify", json={"code": cert["code"]}, headers=who).status_code,
        "verify file": w.c.post(f"{CERTS}/verify-file", content=b"%PDF-1.7 other", headers=pdf_type).status_code,
    }


def _changes(w, who: dict[str, str]) -> dict[str, int]:  # noqa: F811
    """The status of everything a reader must not do: issue, and the settings of the check and the certificate."""
    return {
        "issue": w.c.post(CERTS, json={"month": "2026-11"}, headers=who).status_code,
        "settings": w.c.get(f"{API}/recording-proof/settings", headers=who).status_code,
        "save settings": w.c.put(f"{API}/recording-proof/settings", json={"cert_auto": False}, headers=who).status_code,
        "check again": w.c.post(f"{API}/recording-proof/check", headers=who).status_code,
    }


def _denied(w, action: str) -> list[str]:  # noqa: F811
    with w.db.connection(mode="read") as conn:
        return [str(r[0]) for r in conn.execute("SELECT reason FROM audit_log WHERE action = ? AND decision = 'denied' ORDER BY id", (action,)).fetchall()]


# ================================================================ refused

@pytest.mark.parametrize("role,scope", [(None, None), ("operator", "installation"), ("viewer", "installation"), ("editor", "installation"), ("site_admin", "site"), ("site_admin", "floor")])
def test_without_the_report_right_at_the_installation_nothing_is_read_or_changed(w, cert, role, scope):  # noqa: F811
    places = _places(w)
    who = as_user("dana")
    if role:
        bind(w.c, w.settings, "dana", role, scope, {"installation": "*", "site": places["site"], "floor": places["f1"]}[scope])
    assert set(_reads(w, cert, who).values()) == {403}
    assert set(_changes(w, who).values()) == {403}
    assert len(_denied(w, "reports.building")) >= 6, "every refused read is in the audit log"
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'recording_certificate.download'").fetchone()[0] == 0


@pytest.mark.parametrize("scope", ["camera", "floor", "site"])
def test_a_reader_from_whom_a_camera_is_taken_away_gets_no_certificate(w, cert, scope):  # noqa: F811
    """The installation's right and a deny below it: the role does not cover every camera, the signed document is about every camera."""
    places = _places(w)
    bind(w.c, w.settings, "dana", "site_admin", "installation", "*")
    dana = as_user("dana")
    assert set(_reads(w, cert, dana).values()) == {200}
    _deny(w, "dana", "site_admin", scope, {"camera": w.cams["לובי"], "floor": places["f1"], "site": places["site"]}[scope])
    assert set(_reads(w, cert, dana).values()) == {403}
    body = w.c.get(CERTS, headers=dana).json()
    assert body["code"] == "forbidden" and body["details"]["reason"] == "camera_denied" and "לובי" not in json.dumps(body, ensure_ascii=False)
    assert "camera_denied" in _denied(w, "reports.building")


def test_a_deny_of_another_permission_or_of_a_place_without_cameras_takes_nothing_away(w, cert):  # noqa: F811
    places = _places(w)
    with w.db.connection() as conn:  # the second floor loses its camera: the place is empty
        conn.execute("UPDATE map_anchors SET effective_to = ? WHERE floor_id = ?", (now_iso(), places["f2"]))
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('liveonly', 'שידור חי', ?, ?, ?)", (json.dumps(["video.live"]), now_iso(), now_iso()))
    bind(w.c, w.settings, "dana", "site_admin", "installation", "*")
    _deny(w, "dana", "liveonly", "camera", w.cams["לובי"])  # live video of one camera alone, not the report
    _deny(w, "dana", "site_admin", "floor", places["f2"])
    assert set(_reads(w, cert, as_user("dana")).values()) == {200}
    _deny(w, "dana", "viewer", "camera", w.cams["לובי"])  # CAMERA-DENY-REST-2790: this role carries the camera list, so its deny takes the camera
    assert set(_reads(w, cert, as_user("dana")).values()) == {403}


# ================================================================ allowed, read only

def test_a_site_administrator_of_the_installation_reads_and_changes_nothing(w, cert):  # noqa: F811
    bind(w.c, w.settings, "boss", "site_admin", "installation", "*")
    boss = as_user("boss")
    assert set(_reads(w, cert, boss).values()) == {200}
    assert set(_changes(w, boss).values()) == {403}
    body = w.c.get(CERTS, headers=boss).json()
    assert body["can_issue"] is False and [c["id"] for c in body["certificates"]] == [cert["id"]]
    detail = w.c.get(f"{CERTS}/{cert['id']}", headers=boss).json()
    assert {c["name"] for c in detail["model"]["cameras"]} == {"לובי", "חניון", "כניסה"}


def test_a_role_with_the_report_right_alone_reads_and_changes_nothing(w, cert):  # noqa: F811
    _role(w, "reports_only", "reports.building")
    bind(w.c, w.settings, "rina", "reports_only", "installation", "*")
    rina = as_user("rina")
    assert set(_reads(w, cert, rina).values()) == {200}
    assert set(_changes(w, rina).values()) == {403}
    assert w.c.get(CERTS, headers=rina).json()["can_issue"] is False
    me = w.c.get(f"{API}/me", headers=rina).json()
    assert me["permissions_installation"] == ["reports.building"], "what the interface decides the page by"


def test_a_system_administrator_still_reads_and_issues(w, cert):  # noqa: F811
    assert set(_reads(w, cert, {}).values()) == {200}
    body = w.c.get(CERTS).json()
    assert body["can_issue"] is True
    assert w.c.post(CERTS, json={"month": "2026-11"}).status_code == 201


# ================================================================ the last handover report (the settings card)

def _last(w, who: dict[str, str] | None = None):  # noqa: F811
    r = w.c.get(f"{API}/reports/handover", headers=who or {})
    assert r.status_code == 200, r.text
    return r.json()["last_report"]


def test_the_summary_names_the_last_report_that_was_handed_out(w, settings):  # noqa: F811
    try:
        hpdf.set_renderer(lambda model, pictures: b"%PDF-1.4 fake")
        assert _last(w) is None, "no report yet"
        assert w.c.get(f"{API}/reports/handover.pdf?copy=installer&lang=he").status_code == 200
        assert {k: v for k, v in _last(w).items() if k != "at"} == {"copy": "installer", "lang": "he"}
        assert w.c.get(f"{API}/reports/handover.pdf?copy=customer&lang=en").status_code == 200
        last = _last(w)
        assert {k: v for k, v in last.items() if k != "at"} == {"copy": "customer", "lang": "en"} and last["at"].endswith("Z")

        def broken(model, pictures):
            raise hpdf.PdfError("pdf_failed")

        hpdf.set_renderer(broken)
        assert w.c.get(f"{API}/reports/handover.pdf?copy=installer&lang=he").status_code == 503
        assert w.c.get(f"{API}/reports/handover.pdf", headers=as_user("nobody")).status_code == 403
        assert _last(w) == last, "a report that was not made, or was refused, is not the last report"
    finally:
        hpdf.set_renderer(None)


def test_the_last_report_never_says_who_made_it_and_a_reader_sees_it_too(w, settings):  # noqa: F811
    try:
        hpdf.set_renderer(lambda model, pictures: b"%PDF-1.4 fake")
        assert w.c.get(f"{API}/reports/handover.pdf?copy=customer&lang=he").status_code == 200
        bind(w.c, w.settings, "boss", "site_admin", "installation", "*")
        assert set(_last(w, as_user("boss"))) == {"at", "copy", "lang"}
        with Database(w.settings.db_path).connection() as conn:  # the audit rows age out (audit.retention_days): no record, no date
            conn.execute("DELETE FROM audit_log WHERE action = 'reports.handover.pdf'")
        assert _last(w) is None
    finally:
        hpdf.set_renderer(None)
