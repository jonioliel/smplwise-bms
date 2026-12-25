"""EXPORTS-CUT-SILENT-2820 (docs/changes/EXPORTS-CUT-SILENT-2820.md): a file has everything that its filter shows. Four of them were cut and said
nothing: the file of a resident and of an apartment (2,000 rows of a part, 1,000 of one resident), the log of the actions (what the screen had
read), the water alerts (the same) and the log of the temperatures (100,000). Every name and number is invented."""
from __future__ import annotations

import csv
import io
import json

import pytest
import test_camera_deny_reports_2780 as cameras
import test_infra_temperature as temperature
import test_tenants_file_2690 as tenants
import test_water_alerts_s2 as water
from conftest import as_user, bind

API = "/api/v1"
g = tenants.g


def lines(r) -> list[list[str]]:
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/csv") and r.content.startswith("\ufeff".encode())
    rows = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    if "x-export-rows" in r.headers:
        assert int(r.headers["x-export-rows"]) == len(rows) - 1
    return rows


# ================================================================ the file of a resident and of an apartment

def busy(g, monkeypatch, rows: int) -> None:
    """A resident with this many rows in his log and as many inquiries, and a neighbour in his flat with inquiries of his own."""
    from smplwise.services.tenants import file as F

    a, b = tenants.cid(g), tenants.cid(g, "נועם לוי")
    with g.db.connection() as conn:
        conn.executemany("INSERT INTO tenant_activity(at, building_id, unit_id, card_id, actor_kind, actor_ref, action, detail_json, class) VALUES (?, ?, ?, ?, 'system', '', 'message.read', '{}', 'normal')",
                         [(f"2026-{1 + i % 12:02d}-01T08:00:00Z", g.ids["building"], g.ids["a5"], a) for i in range(rows)])

    class Part:
        id = "inquiries"

        @staticmethod
        def page(conn, v, card_id, cursor, limit):
            own, at = {a: rows, b: 30}.get(card_id, 0), int(cursor or 0)
            got = [{"id": f"{card_id}-{i}", "at": "2026-01-01T08:00:00Z", "subject": f"פנייה {card_id} {i}", "state": "open"} for i in range(at, min(own, at + limit))]
            return got, str(at + limit) if at + limit < own else None

    real = F.registry.file_parts
    monkeypatch.setattr(F.registry, "file_parts", lambda: [p for p in real() if p.id != "inquiries"] + [Part])


@pytest.mark.parametrize("scope", ["cards", "units"])
def test_the_file_of_a_person_has_all_of_it(g, monkeypatch, scope):
    busy(g, monkeypatch, 2130)
    of = tenants.cid(g) if scope == "cards" else g.ids["a5"]
    got = lines(g.c.get(f"{API}/tenants/{scope}/{of}/file/export", headers=as_user("olga")))[1:]
    said = [r[2] for r in got if r[0] == "פניות וקריאות"]
    assert len(said) == len(set(said)) == 2130 + (30 if scope == "units" else 0)
    log = [r for r in got if r[0] == "יומן פעילות"]
    kept = g.rows("SELECT COUNT(*) AS n FROM tenant_activity WHERE action = 'message.read'")[0]["n"]
    assert kept == 2130 and len(log) >= kept, "the file is not marked as cut, so it may not be"
    detail = json.loads(tenants.acts(g, "file.exported")[0]["detail_json"])
    assert detail["rows"] == len(got), "what was given is written in the log"


def test_the_order_of_the_file_is_the_order_of_the_screen(g, monkeypatch):
    busy(g, monkeypatch, 640)
    got = [r for r in lines(g.c.get(f"{API}/tenants/cards/{tenants.cid(g)}/file/export", headers=as_user("olga")))[1:] if r[0] == "יומן פעילות"]
    screen = []
    while len(screen) < len(got):
        page = tenants.part(g, "activity", user="olga", offset=len(screen), limit=50)["items"]
        if not page:
            break
        screen += page
    seen = [i["at"][:7] for i in screen if i["action"] == "message.read"]
    assert [r[1][:7] for r in got if r[2] == "הודעה נקראה"] == seen and len(seen) == 640


# ================================================================ the log of the actions

@pytest.fixture()
def log(settings):
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    return c, settings


def acted(settings, n: int, action: str = "t2820.made", actor: str = "דנה") -> None:
    from smplwise.db import Database

    with Database(settings.db_path).connection() as conn:
        conn.executemany("INSERT INTO audit_log(at, actor_username, action, decision, resource_type, resource_id, details_json) VALUES ('2026-12-01T08:00:00Z', ?, ?, 'allowed', 'thing', ?, '{}')",
                         [(actor, action, f"r{i}") for i in range(n)])


def test_the_log_is_given_whole_and_by_its_filter(log):
    c, settings = log
    acted(settings, 1300)
    acted(settings, 40, actor="=אלי")
    acted(settings, 25, action="other.made")
    rows = lines(c.get(f"{API}/audit/export.csv?prefix=t2820."))
    assert rows[0] == ["at", "actor", "action", "decision", "resource_type", "resource_id", "reason", "request_id", "permission_revision"]
    assert len(rows) == 1 + 1340 and len({(r[1], r[5]) for r in rows[1:]}) == 1340
    assert [r[5] for r in rows[1:]][:40] == [f"r{i}" for i in range(39, -1, -1)], "the newest first, as on the screen"
    assert rows[1][1] == "'=אלי", "no name runs in a spreadsheet"
    assert len(lines(c.get(f"{API}/audit/export.csv", params={"prefix": "", "actor": "דנה"}))) == 1 + 1325
    told = c.get(f"{API}/audit?prefix=audit.export").json()["rows"]
    assert [(r["decision"], r["details"]["rows"]) for r in told] == [("allowed", 1325), ("allowed", 1340)], "each file is written in the log"


@pytest.mark.parametrize("name", ["=1+1", "+1", "-2", "@SUM(A1)", "\t=1", "\uff1d1"])
def test_a_name_in_the_log_is_never_a_formula(log, name):
    c, settings = log
    acted(settings, 1, actor=name)
    assert lines(c.get(f"{API}/audit/export.csv?prefix=t2820."))[1][1] == "'" + name


def test_the_log_is_only_for_whoever_reads_it(log):
    c, settings = log
    acted(settings, 3)
    bind(c, settings, "vera", "operator", "installation", "*")
    for path in ("audit?prefix=t2820.", "audit/export.csv?prefix=t2820."):
        assert c.get(f"{API}/{path}", headers=as_user("vera")).status_code == 403, path


own, w = cameras.own, cameras.w


def test_the_file_of_the_log_names_no_closed_camera(w):
    """The same names are closed in the file and on the screen, and no row is left out of either."""
    ids = cameras._log(w)
    for user in ("free", "apart", "custom", "watch", "shut"):
        text = cameras._text(w, "/audit/export.csv?prefix=t2780.", user)
        rows = list(csv.reader(io.StringIO(text.lstrip("\ufeff"))))
        screen = cameras._json(w, "/audit?prefix=t2780.&limit=100", user)["rows"]
        assert len(rows) == 1 + len(ids) and [r[5] for r in rows[1:]] == [r["resource_id"] or "" for r in screen], user
        assert user == "free" or not cameras._marks(w, text), user


# ================================================================ the water alerts

def alert(conn, i: int, meter: str, **more) -> None:
    row = {"id": f"ev{i:05d}", "meter_id": meter, "kind": "abnormal", "severity": "warning", "opened_at": f"2026-10-{1 + i % 28:02d}T08:00:00Z", "closed_at": "2026-10-30T08:00:00Z", "value_json": "{}", **more}
    conn.execute(f"INSERT INTO water_alert_events({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", [*row.values()])


app = water.app


def test_the_water_alerts_are_given_whole_and_by_the_filter(app):
    from smplwise.db import Database

    c, settings = app
    a, b = water.create(c, "sensor.water_a"), water.create(c, "sensor.water_b")
    with Database(settings.db_path).connection() as conn:
        for i in range(1210):
            alert(conn, i, a)
        alert(conn, 5000, b, kind="night_flow", opened_at="2026-11-02T22:30:00Z", closed_at=None, value_json=json.dumps({"floor_lph": 41.3, "threshold_lph": 10}))
        alert(conn, 5001, b, opened_at="2026-11-01T08:00:00Z", closed_at=None, ack_at="2026-11-01T09:00:00Z", value_json=json.dumps({"today_ml": 1_200_000, "median_ml": 300_000}))
    of = f"{water.API}/events.csv"
    rows = lines(c.get(f"{of}?state=all"))
    assert rows[0] == ["מונה", "אזור", "סוג", "מאז", "עד", "ערך", "מצב"] and len(rows) == 1 + 1212
    assert rows[1][2:] == ["דליפה · ספיקה רציפה בלילה", "2026-11-03 00:30", "", "41.3 ליטר לשעה (סף 10)", "פתוחה"], "the day and the hour of the site"
    assert rows[2][5].startswith("1.2") and rows[2][6].startswith("אושרה")
    assert len(lines(c.get(of))) == 1 + 2, "the open ones, as the screen begins"
    assert len(lines(c.get(f"{of}?state=all&kind=abnormal&meter_id={b}"))) == 1 + 1
    english = lines(c.get(f"{of}?lang=en"))
    assert english[0] == ["Meter", "Area", "Kind", "Since", "Until", "Value", "State"] and english[1][6] == "Open"
    assert [r["details"]["rows"] for r in c.get(f"{API}/audit?prefix=infra.water.events.export").json()["rows"]] == [2, 1, 2, 1212]


def test_the_water_alerts_are_only_for_whoever_sees_the_meters(app):
    c, settings = app
    bind(c, settings, "nobody", "viewer", "installation", "*")
    assert c.get(f"{water.API}/events.csv", headers=as_user("nobody")).status_code == c.get(f"{water.API}/events", headers=as_user("nobody")).status_code == 403


# ================================================================ the temperatures

cold = temperature.app


def test_nothing_is_left_out_of_the_temperatures(cold):
    c, db, _settings, _clock = cold
    unit, at = temperature.create(c), temperature.iso(temperature.T0 - 600)
    many = 100_040  # the file used to end at 100,000
    with db.connection() as conn:
        conn.executemany("INSERT INTO infra_temp_events(id, unit_id, kind, severity, started_at, ended_at, value) VALUES (?, ?, 'high', 'alarm', ?, ?, 9.5)",
                         [(f"e{i:06d}", unit, at, at) for i in range(many)])
    told = c.get(f"{temperature.API}/events").json()["total"]
    rows = lines(c.get(f"{temperature.API}/events.csv"))
    assert told == many and len(rows) == 1 + many
    assert [r["details"]["rows"] for r in c.get(f"{API}/audit?prefix=infra.temperature.events.export").json()["rows"]] == [many], "the file is written in the log"


@pytest.mark.parametrize("name", ["=1+1", "\t=1", "\uff1d1"])
def test_a_name_in_the_temperatures_is_never_a_formula(cold, name):
    c, db, _settings, _clock = cold
    unit, at = temperature.create(c), temperature.iso(temperature.T0 - 600)
    with db.connection() as conn:
        me = conn.execute("SELECT id FROM users ORDER BY rowid LIMIT 1").fetchone()[0]
        conn.execute("UPDATE users SET display_name = ? WHERE id = ?", (name, me))
        conn.execute("INSERT INTO infra_temp_events(id, unit_id, kind, severity, started_at, ended_at, value, ack_by, ack_at) VALUES ('e1', ?, 'high', 'alarm', ?, ?, 9.5, ?, ?)", (unit, at, at, me, at))
    assert [r[10] for r in lines(c.get(f"{temperature.API}/events.csv"))[1:]] == ["'" + name]


# ================================================================ how many files one person is given

def refused(r) -> None:
    assert r.status_code == 429 and r.json()["error"]["code"] == "rate_limited", r.text


def test_ten_files_of_the_log_a_minute(log):
    c, settings = log
    acted(settings, 2)
    bind(c, settings, "adam", "administrator", "installation", "*")
    of = f"{API}/audit/export.csv?prefix=t2820.&resource_id=r1"
    for _ in range(10):
        assert len(lines(c.get(of))) == 1 + 1
    refused(c.get(of))
    assert c.get(of, headers=as_user("adam")).status_code == 200, "the others are not held up"
    told = c.get(f"{API}/audit?prefix=audit.export&limit=100").json()["rows"]
    assert len(told) == 11 and {r["details"]["one_resource"] for r in told} == {True}


def test_ten_files_of_the_water_alerts_a_minute(app):
    c, _settings = app
    assert [c.get(f"{water.API}/events.csv").status_code for _ in range(11)] == [200] * 10 + [429]


def test_ten_files_of_the_temperatures_a_minute(cold):
    c, _db, _settings, _clock = cold
    assert [c.get(f"{temperature.API}/events.csv").status_code for _ in range(11)] == [200] * 10 + [429]


def test_one_file_at_a_time_for_a_person():
    from smplwise.errors import ApiError
    from smplwise.rbac import Principal
    from smplwise.services import csv_file

    dana, eli = (Principal(user_id=u, username=u, display_name=u, source="ingress") for u in ("dana", "eli"))
    with csv_file.turn(dana), csv_file.turn(eli):
        with pytest.raises(ApiError) as e, csv_file.turn(dana):
            pass
        assert e.value.status == 429
    with pytest.raises(ZeroDivisionError), csv_file.turn(dana):
        csv_file.written([1 / 0] for _ in range(1))
    with csv_file.turn(dana):
        pass
