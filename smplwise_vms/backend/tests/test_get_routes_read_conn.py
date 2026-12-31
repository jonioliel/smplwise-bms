"""CR-READCONN-A-2436 (review 05:P1-02, 02:P1-3, 02:P1-4): a GET route that only reads runs on the request's READ connection
(auth.current_principal_ro + auth.get_read_conn) and never takes SQLite's single write lock (auth.get_conn: BEGIN IMMEDIATE).

Two checks:

1. Inventory - every GET route in scope whose dependency tree reaches `auth.get_conn` must be listed in an allow-list file
   (`tests/get_write_allowlist_*.txt`, one `GET <path>  # why` per line): the routes that really write while they read
   (lazy creation, a mirror refresh). An allow-list entry whose route is gone or no longer reaches `get_conn` fails too, so
   the list never keeps a stale exemption.
   Scope: the access-area routers of READCONN-A (`ACCESS_MODULES`). Once `tests/get_write_allowlist_rest.txt` exists
   (CR-READCONN-B), every GET route of the application is in scope and every allow-list file is read.
2. Behaviour - each in-scope GET route that is not allow-listed answers while another connection holds the write lock.
"""
from __future__ import annotations

import importlib
import pkgutil
import threading
from pathlib import Path

import pytest
from fastapi import APIRouter
from fastapi.routing import APIRoute

import smplwise.routers as routers_pkg
from smplwise import auth
from smplwise.main import create_app

API = "/api/v1"
HERE = Path(__file__).resolve().parent
ACCESS_MODULES = (
    "door_windows", "schedules", "door_automations", "doors", "local_identity",
    "access_directory", "access_roles", "access_bindings", "access_audit", "access_custom_roles",  # CR-SPLIT-ACCESS-2440: the parts of access (it re-exports them)
    "access_control_entry", "access_control_stills", "access_control_credentials", "access_control_calls", "access_control_people",
    "access_control_capture",  # CR-SPLIT-ACCESS-CONTROL-2440: the parts of access_control that declare a GET route (it re-exports them)
    "wiskey_relay_map", "access_groups", "ha_users", "service_identity", "quiet",
)
REST_ALLOWLIST = HERE / "get_write_allowlist_rest.txt"


def _allowlist() -> dict[str, str]:
    """{"GET /api/v1/...": reason} from every allow-list file that applies."""
    out: dict[str, str] = {}
    for f in sorted(HERE.glob("get_write_allowlist_*.txt")):
        for line in f.read_text(encoding="utf-8").splitlines():
            text = line.split("#", 1)[0].strip()
            if not text:
                continue
            method, _, path = text.partition(" ")
            assert method == "GET" and path.strip().startswith("/"), f"{f.name}: malformed line {line!r}"
            out[f"GET {path.strip()}"] = line.split("#", 1)[1].strip() if "#" in line else ""
    return out


def _reaches(dependant, target) -> bool:
    for dep in dependant.dependencies:
        if dep.call is target or _reaches(dep, target):
            return True
    return False


def _reaches_write_conn(dependant) -> bool:
    return _reaches(dependant, auth.get_conn)


def _router_modules() -> list[str]:
    """The router modules in scope: the access area, or every router module once the rest allow-list exists."""
    if not REST_ALLOWLIST.exists():
        return list(ACCESS_MODULES)
    return sorted(info.name for info in pkgutil.iter_modules(routers_pkg.__path__))


def _get_routes() -> list[tuple[str, APIRoute]]:
    """("GET /api/v1/...", route) for every GET route of the in-scope routers, read from each module's own APIRouter objects
    (as tests/test_plan_routes_unique.py does: independent of how a FastAPI version wraps included routers, and no
    application is built). Every API router is mounted under /api/v1."""
    out: list[tuple[str, APIRoute]] = []
    seen: list[APIRouter] = []
    for name in _router_modules():
        mod = importlib.import_module(f"smplwise.routers.{name}")
        for value in vars(mod).values():
            if not isinstance(value, APIRouter) or any(value is r for r in seen):
                continue
            seen.append(value)
            for r in value.routes:
                if isinstance(r, APIRoute) and "GET" in r.methods and r.endpoint.__module__ == mod.__name__:
                    out.append((f"GET {API}{r.path}", r))  # (r.path already carries the router's own prefix)
    return out


def test_allowlist_is_well_formed_and_access_modules_exist():
    assert _allowlist(), "the access allow-list is read"
    for name in ACCESS_MODULES:
        assert any(r.endpoint.__module__ == f"smplwise.routers.{name}" for _, r in _get_routes()), name


def test_get_routes_on_the_write_connection_are_allow_listed():
    allow = _allowlist()
    routes = _get_routes()
    on_write = {key for key, r in routes if _reaches_write_conn(r.dependant)}
    missing = sorted(on_write - set(allow))
    assert not missing, (
        "these GET routes take the write lock (auth.get_conn) but are not in tests/get_write_allowlist_*.txt; move them to "
        "current_principal_ro + get_read_conn, or allow-list them with the reason they write:\n  " + "\n  ".join(missing))
    by_key = dict(routes)
    stale = sorted(k for k in allow if k not in by_key or not _reaches_write_conn(by_key[k].dependant))
    assert not stale, "allow-list entries whose route is gone or no longer uses the write connection:\n  " + "\n  ".join(stale)


def _concrete(route: APIRoute) -> str:
    path = API + route.path
    for p in route.dependant.path_params:
        value = "1" if p.field_info.annotation is int or getattr(p, "type_", None) is int else "zz-test"
        path = path.replace("{" + p.name + "}", value)
    return path


# Read routes that record one audit row on success: on the read connection audit() writes it through a short side transaction
# (db.write_aside), which waits for the lock by design - the request no longer holds the lock for its whole run, but it cannot
# finish while another connection holds it. They are checked without a held lock (still: no write connection of their own).
AUDITS_ON_SUCCESS = {
    f"GET {API}/intercom/diagnostics",  # intercom.diagnostics.read
    f"GET {API}/identity/local-users/export",  # identity.local.user.exported
    # in scope since CR-READCONN-B-2440 widened this file to every router (they were on the read connection before it):
    f"GET {API}/access-grants/export.csv",  # access.grant.export
    f"GET {API}/access-control/diag/stations/{{station_id}}/permission-audit",  # the diagnostics audit row
    f"GET {API}/fleet/report/enrollment",  # fleet.enrollment.read
    f"GET {API}/health/logs/live",  # health.logs.view (LIVE-LOGS-2610: once per opening / filter change; the live polls write nothing)
    # VIEWING-REPORT-2640: every answer of the camera viewing report is itself recorded (ids and counts only)
    f"GET {API}/reports/viewing",  # reports.viewing.read
    f"GET {API}/audit/export.csv",  # audit.export (EXPORTS-CUT-SILENT-2820)
    f"GET {API}/infra/water/events.csv",  # infra.water.events.export
    f"GET {API}/infra/temperature/events.csv",  # infra.temperature.events.export
    f"GET {API}/reports/viewing.csv",  # reports.viewing.csv
    f"GET {API}/reports/viewing.pdf",  # reports.viewing.pdf
}
# Read routes that write one row aside IN THIS FIXTURE (an empty installation, HA not configured, ids that do not exist) - the
# same short side transaction, so the same treatment: no held lock, still no write connection of their own. Recorded by a sweep
# of all converted routes under a held lock (CR-W3-BE-COMBINED-2441); none of them was changed by that branch.
WRITES_ASIDE_HERE = {
    f"GET {API}/access-control/people/{{person_id}}/messages",  # the refusal's audit row (messaging: the person is not found)
    f"GET {API}/compliance/access/matrix",  # the refusal's audit row (the export is switched off)
    f"GET {API}/compliance/access/matrix.csv",  # the same
    f"GET {API}/frigate/{{recorder_id}}/cameras/{{camera_id}}/ptz",  # the refusal's audit row (rbac.require on an unknown camera)
    f"GET {API}/push/vapid-key",  # the key pair is created on the first call (db.write_aside)
    # GATE-RUN1-FIX-2571: SA2-04 (FIX-SECURITY2-2570) audits the wall's refusal (routers/wall._wall_user -> rbac.audited_refusal -> audit.audit,
    # which on the read connection writes through db.write_aside); the bootstrap administrator of this fixture holds no `wall.view`, so
    # every route behind _wall_user writes that one denied row aside - still no write request connection (checked below)
    f"GET {API}/wall/alarm",
    f"GET {API}/wall/alerts",
    f"GET {API}/wall/announcement",
    f"GET {API}/wall/frame/list",
    f"GET {API}/wall/frame/{{photo_id}}",
    f"GET {API}/wall/states",
}
# RELEASE-2640-PREGATE-FIX: two more read routes that record one audit row on success (the AUDITS_ON_SUCCESS case above). They
# render a PDF first; where the PDF engine is missing (a Windows PC) they answer 503 before the audit and a held lock never shows,
# where it is present (the Linux runner) the audit row waits for the lock like every route above. An audited PDF is never handed
# out without its row (test_audited_pdf_routes_record_their_row_aside_and_never_hand_out_an_unaudited_pdf, below).
AUDITED_PDFS = {
    f"GET {API}/reports/handover.pdf": "reports.handover.pdf",
}
# RECORDING-CERT-2650 (2.64.0 train merge): stage 1's certificate.pdf now hands out the month's newest SIGNED certificate - 404
# `certificate_not_issued` on a database without one (this test's), so it cannot render here. It still records one audit row on
# success (`recording_certificate.download` through audit()'s write_aside on a read connection), so it stays AUDITS_ON_SUCCESS; the
# download audit, also through this address, is tested in test_recording_certificate_2650.py.
AUDITS_ON_SUCCESS |= set(AUDITED_PDFS) | {f"GET {API}/recording-proof/certificate.pdf"}

_ALLOW = _allowlist()
# the behaviour check is about the request's READ connection: a GET route that takes neither request connection (a public
# route with a short labelled connection of its own, a route that reads no database) has nothing to convert and is not walked
_CONVERTED = [(key, _concrete(r)) for key, r in _get_routes() if key not in _ALLOW and _reaches(r.dependant, auth.get_read_conn)]


@pytest.mark.parametrize(("key", "url"), _CONVERTED, ids=[k for k, _ in _CONVERTED])
def test_converted_get_answers_while_the_write_lock_is_held(settings, monkeypatch, key, url):
    """Deterministic, not a stopwatch: the request must not ask for a write connection of its own (the request
    connections are labelled `<method> <path>`, auth.get_conn / get_read_conn), and it must answer - not 500 - while another
    connection holds the write lock (a GET on get_conn would queue behind it and fail after BUSY_TIMEOUT_S). A 4xx or a
    domain 503 (`ha_not_configured`) is an answer: the test is about the connection, not the fixture's data."""
    from fastapi.testclient import TestClient

    from smplwise.db import Database

    from smplwise.services import support_windows

    # SUPPORT-WINDOW-READCONN-2670 (review F7): in the product the support window's closer runs (main.py starts it) and writes the refusal
    # rows a busy lock kept out of the installer's two read routes; this app is built without its lifespan (and tests/conftest.py switches
    # the closer off), so the test says it runs - as in the product, the refusal is answered and its row kept for the closer
    monkeypatch.setattr(support_windows, "_CLOSER_RUNNING", True)
    app = create_app(settings)
    c = TestClient(app)
    assert c.get(f"{API}/me").status_code == 200  # the bootstrap administrator and the user touch exist before the lock is taken
    db = app.state.db
    opened: list[tuple[str, str | None]] = []
    original = Database.connection

    def recording(self, mode="write", label=None, durable=True):
        opened.append((mode, label))
        return original(self, mode=mode, label=label, durable=durable)

    hold = key not in AUDITS_ON_SUCCESS and key not in WRITES_ASIDE_HERE
    held, release = threading.Event(), threading.Event()

    def writer():
        with db.connection(label="test holder") as conn:  # BEGIN IMMEDIATE: holds the write lock until released
            conn.execute("INSERT INTO settings(key, value) VALUES ('readconn_hold', '1')")
            held.set()
            release.wait(120)

    t = threading.Thread(target=writer, daemon=True)
    if hold:
        t.start()
        assert held.wait(30)
    monkeypatch.setattr(Database, "connection", recording)
    try:
        r = c.get(url)
    finally:
        monkeypatch.setattr(Database, "connection", original)
        release.set()
        if hold:
            t.join(30)
    # the label carries the route template in place of the path parameters (auth.conn_label, CR-BRIDGE-PREVERIFY-2440); a route
    # without parameters is labelled with the request path, which is the same text
    own = [m for m, label in opened if label in (key, f"GET {url}")]
    assert own, f"{key}: the request opened no labelled request connection (the recorder missed it)"
    assert "write" not in own, f"{key} opened a WRITE request connection (auth.get_conn): {own}"
    assert r.status_code != 500, f"{key} -> {r.status_code}: {r.text[:300]}"


@pytest.mark.parametrize("key", sorted(AUDITED_PDFS))
def test_audited_pdf_routes_record_their_row_aside_and_never_hand_out_an_unaudited_pdf(settings, monkeypatch, key):
    """RELEASE-2640-PREGATE-FIX: with a PDF engine on every machine (the renderers' test hook), the route reaches its audit row: it
    reads on the request's READ connection and writes the row through the short side transaction (db.write_aside), never through a
    write request connection. While another connection holds the write lock the row cannot be written, and the PDF is not handed
    out (a retryable database_busy) - the reason these routes are AUDITS_ON_SUCCESS and the audit is not written fire-and-forget."""
    from fastapi.testclient import TestClient

    from smplwise import db as db_mod
    from smplwise.db import Database
    from smplwise.services import building_report_pdf, site_handover_pdf

    building_report_pdf.set_renderer(lambda model: b"%PDF-1.7 test")
    site_handover_pdf.set_renderer(lambda model, pictures: b"%PDF-1.7 test")
    try:
        app = create_app(settings)
        c = TestClient(app)
        assert c.get(f"{API}/me").status_code == 200
        db = app.state.db
        url = key.split(" ", 1)[1]
        action = AUDITED_PDFS[key]

        def rows() -> int:
            with db.connection(mode="read") as conn:
                return conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = ?", (action,)).fetchone()[0]

        opened: list[tuple[str, str | None]] = []
        asides: list[str | None] = []
        original, original_aside = Database.connection, Database.write_aside

        def recording(self, mode="write", label=None, durable=True):
            opened.append((mode, label))
            return original(self, mode=mode, label=label, durable=durable)

        def aside(self, label=None, wait_s=None, priority=False):
            asides.append(label)
            return original_aside(self, label=label, wait_s=wait_s, priority=priority)

        monkeypatch.setattr(Database, "connection", recording)
        monkeypatch.setattr(Database, "write_aside", aside)
        r = c.get(url)
        monkeypatch.setattr(Database, "connection", original)
        monkeypatch.setattr(Database, "write_aside", original_aside)
        assert r.status_code == 200 and r.content.startswith(b"%PDF") and r.headers["content-type"] == "application/pdf", r.text[:300]
        own = [m for m, label in opened if label == key]
        assert own and "write" not in own, f"{key}: request connections {own}"
        assert asides, f"{key}: the audit row was not written through db.write_aside"
        assert rows() == 1

        # the held lock: the row cannot be written within the (shortened) wait, so the PDF stays inside
        monkeypatch.setattr(db_mod, "BUSY_TIMEOUT_S", 1.0)
        held, release = threading.Event(), threading.Event()

        def writer():
            with db.connection(label="test holder") as conn:
                conn.execute("INSERT INTO settings(key, value) VALUES ('readconn_hold', '1')")
                held.set()
                release.wait(60)

        t = threading.Thread(target=writer, daemon=True)
        t.start()
        assert held.wait(30)
        try:
            r = c.get(url)
        finally:
            release.set()
            t.join(30)
        assert r.status_code == 500 and r.json()["code"] == "database_busy" and r.json()["retryable"] is True, r.text[:300]
        assert not r.content.startswith(b"%PDF")
        assert rows() == 1, "no second row: the refused download was not recorded as delivered"
    finally:
        building_report_pdf.set_renderer(None)
        site_handover_pdf.set_renderer(None)
