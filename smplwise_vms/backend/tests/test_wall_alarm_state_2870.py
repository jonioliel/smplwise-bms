"""WALL-ALARM-STATE-2870: the state of the alarm on a wall display. A setting of each display, off by default; the name and one word, only to a
display whose own user may see that alarm; "offline" whenever the state is not known to be current. Fakes only; every name is invented."""
from __future__ import annotations

import json
import shutil
from dataclasses import replace

import fake_alarm
import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import ha_client, ha_sync, wall_alarm

API = "/api/v1"
HOUSE, GARDEN = "alarm_control_panel.risco_house", "alarm_control_panel.risco_garden"
OFF = {"poll_s": 0, "alarm": None}


@pytest.fixture()
def w(settings, monkeypatch):
    """Two alarms; the one of the house stands on floor 2. `lobby` is a display whose user is a viewer of the installation as well, `hall` has the
    role of a display alone, `upper` is a viewer of floor 2 and `lower` of floor 3."""
    s = replace(settings, ha_url="http://ha.local:8123", ha_token="t")
    reg, devs, states = fake_alarm.risco()
    monkeypatch.setattr(ha_client, "get_states", lambda _s: states)
    app = create_app(s)
    ha_sync.STATE.connected = True
    ha_sync.snapshot(app.state.db, s)
    with app.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps(reg, devs, fake_alarm.AREAS, fake_alarm.FLOORS))
        ha_sync.apply_structure(conn, fake_alarm.AREAS, fake_alarm.FLOORS)
        conn.executemany("UPDATE ha_entities SET name = ? WHERE entity_id = ?", [("אזעקה בית", HOUSE), ("אזעקה חצר", GARDEN)])
    c = TestClient(app)
    ids = seed_tree(c)
    asset = c.post(f"{API}/floors/{ids['floor2']}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
    v = c.post(f"{API}/floors/{ids['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"{API}/plan-versions/{v['id']}/publish").status_code == 200
    assert c.post(f"{API}/floors/{ids['floor2']}/anchors", json={"resource_type": "ha_entity", "resource_id": HOUSE, "x": 0.2, "y": 0.2}).status_code == 201
    cam = c.post(f"{API}/cameras", json={"channel": 1, "alias": "cam"}).json()["id"]
    for who in ("lobby", "hall", "upper", "lower", "plain"):
        c.get(f"{API}/me", headers=as_user(who))
        if who != "plain":
            assert c.post(f"{API}/wall/profiles", json={"user_id": f"dev-{who}", "title": who, "cameras": [cam]}).status_code == 201
    bind(c, s, "lobby", "viewer", "installation", "*")
    bind(c, s, "plain", "viewer", "installation", "*")
    bind(c, s, "upper", "viewer", "floor", ids["floor2"])
    bind(c, s, "lower", "viewer", "floor", ids["floor3"])

    def patch(who: str, **body):
        return c.patch(f"{API}/wall/profiles/dev-{who}", json=body)

    def shown(who: str) -> dict:
        r = c.get(f"{API}/wall/alarm", headers=as_user(who))
        assert r.status_code == 200, r.text
        return r.json()

    def put(state: str | None = None, panel: str = HOUSE, **columns) -> None:
        with app.state.db.connection() as conn:
            for k, val in {**({} if state is None else {"state": state}), **columns}.items():
                conn.execute(f"UPDATE ha_entities SET {k} = ? WHERE entity_id = ?", (val, panel))

    return {"c": c, "app": app, "patch": patch, "shown": shown, "put": put}


def _rows(w, action: str) -> list[dict]:
    with w["app"].state.db.connection() as conn:
        return [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,)).fetchall()]


def test_off_is_the_default_and_nothing_of_the_alarm_is_sent(w):
    p = w["c"].get(f"{API}/wall/profiles/dev-lobby").json()
    assert (p["alarm_show"], p["alarm_panel_id"]) == ("off", None)
    assert w["shown"]("lobby") == OFF
    assert "alarm" not in json.dumps({k: v for k, v in w["c"].get(f"{API}/wall/config", headers=as_user("lobby")).json().items() if k != "alerts"})


@pytest.mark.parametrize("show", ["chip", "bar"])
def test_the_name_and_one_word(w, show):
    r = w["patch"]("lobby", alarm_show=show, alarm_panel_id=HOUSE)
    assert r.status_code == 200, r.text
    assert (r.json()["alarm_show"], r.json()["alarm_panel_id"], r.json()["version"]) == (show, HOUSE, 2)
    assert w["shown"]("lobby") == {"poll_s": wall_alarm.POLL_S, "alarm": {"show": show, "name": "אזעקה בית", "state": "disarmed"}}


@pytest.mark.parametrize(("state", "word"), [
    ("armed_away", "armed"), ("armed_vacation", "armed"), ("armed_home", "partial"), ("armed_night", "partial"), ("armed_custom_bypass", "partial"),
    ("disarmed", "disarmed"), ("arming", "disarmed"), ("pending", "armed"), ("disarming", "armed"), ("triggered", "alarm"),
    ("unavailable", "offline"), ("unknown", "offline"), ("", "offline"), ("a_new_word", "offline")])
def test_every_state_has_one_of_the_five_words(w, state, word):
    w["patch"]("lobby", alarm_show="chip", alarm_panel_id=HOUSE)
    w["put"](state)
    assert w["shown"]("lobby")["alarm"]["state"] == word


def test_the_entry_delay_keeps_the_mode_the_panel_tells(w):
    w["patch"]("lobby", alarm_show="chip", alarm_panel_id=HOUSE)
    w["put"]("pending", attributes_json=json.dumps({"arm_mode": "armed_home"}))
    assert w["shown"]("lobby")["alarm"]["state"] == "partial"


@pytest.mark.parametrize("columns", [{"available": 0}, {"disabled": 1}, {"removed_at": "2026-12-30T00:00:00Z"}, {"state_seen_at": None}])
def test_a_panel_that_does_not_answer_is_offline_and_never_its_last_state(w, columns):
    w["patch"]("lobby", alarm_show="bar", alarm_panel_id=HOUSE)
    w["put"]("armed_away", **columns)
    assert w["shown"]("lobby")["alarm"]["state"] == "offline"


def test_a_lost_link_or_a_snapshot_that_was_not_stored_is_offline(w, monkeypatch):
    w["patch"]("lobby", alarm_show="bar", alarm_panel_id=HOUSE)
    w["put"]("armed_away")
    assert w["shown"]("lobby")["alarm"]["state"] == "armed"
    monkeypatch.setattr(ha_sync.STATE, "snapshot_pending", True)
    assert w["shown"]("lobby")["alarm"]["state"] == "offline"
    monkeypatch.setattr(ha_sync.STATE, "snapshot_pending", False)
    ha_sync.STATE.connected = False
    assert w["shown"]("lobby")["alarm"]["state"] == "offline"


def test_only_a_display_whose_user_may_see_that_alarm_gets_it(w):
    for who in ("lobby", "hall", "upper", "lower"):
        assert w["patch"](who, alarm_show="chip", alarm_panel_id=HOUSE).status_code == 200
    assert [w["shown"](who)["alarm"] is not None for who in ("lobby", "hall", "upper", "lower")] == [True, False, True, False]
    assert w["shown"]("hall") == w["shown"]("lower") == OFF
    assert w["c"].get(f"{API}/wall/alarm", headers=as_user("plain")).status_code == 403, "a person without a display"
    for path in ("alarm/panels", "alarm/me"):  # the setting opens nothing else
        before = w["c"].get(f"{API}/{path}", headers=as_user("hall")).status_code
        assert before == 403 or path == "alarm/me"
    r = w["c"].get(f"{API}/wall/profiles/dev-hall/alarm").json()["panels"]
    assert {p["id"]: p["display_may_view"] for p in r} == {HOUSE: False, GARDEN: False}
    r = w["c"].get(f"{API}/wall/profiles/dev-upper/alarm").json()["panels"]
    assert {p["name"]: p["display_may_view"] for p in r} == {"אזעקה בית": True, "אזעקה חצר": False}


def test_the_state_line_of_a_display_follows_the_same_rule(w):
    w["patch"]("hall", config={"state_entities": [HOUSE]})
    w["patch"]("lobby", config={"state_entities": [HOUSE]})
    ask = lambda who: w["c"].get(f"{API}/wall/states", params={"ids": HOUSE}, headers=as_user(who)).json()["states"]  # noqa: E731
    assert ask("hall") == []
    assert [s["id"] for s in ask("lobby")] == [HOUSE]


def test_the_note_that_the_alarm_was_armed_follows_the_same_rule(w):
    for who in ("hall", "lobby"):
        w["patch"](who, config={"alerts": {"min_severity": "info"}})
    with w["app"].state.db.connection() as conn:
        for nid, source, category, severity in (("n1", "alarm.state", "doors", "info"), ("n2", "alarm.triggered", "safety", "critical")):
            cols = {"id": nid, "dedupe_key": nid, "source": source, "category": category, "severity": severity, "subject_kind": "alarm_panel", "subject_id": HOUSE,
                    "title": source, "body": "", "state": "open", "count": 1, "first_at": now_iso(), "last_at": now_iso(), "created_at": now_iso()}
            conn.execute(f"INSERT INTO notifications({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", tuple(cols.values()))
    got = lambda who: [a["id"] for a in w["c"].get(f"{API}/wall/alerts", headers=as_user(who)).json()["alerts"]]  # noqa: E731
    assert got("hall") == ["n2"], "an active alarm is an alert of its own and is told as before"
    assert sorted(got("lobby")) == ["n1", "n2"]


def test_the_choice_of_the_alarm(w):
    r = w["patch"]("lobby", alarm_show="chip")
    assert (r.status_code, r.json()["details"]["fields"]) == (422, ["alarm_panel_id"]), "two alarms: one must be named"
    for wrong in ("alarm_control_panel.none", "light.lobby", "switch.front_door_bypassed"):
        assert w["patch"]("lobby", alarm_show="chip", alarm_panel_id=wrong).status_code == 422, wrong
    assert w["patch"]("lobby", alarm_show="big").status_code == 422
    assert w["c"].get(f"{API}/wall/profiles/dev-lobby").json()["version"] == 1, "a refused change writes nothing"
    w["put"](panel=GARDEN, removed_at="2026-12-30T00:00:00Z")
    assert w["patch"]("lobby", alarm_show="chip").json()["alarm_panel_id"] == HOUSE, "one alarm: nobody has to name it"


def test_only_an_administrator_sets_it(w):
    for who in ("lobby", "plain"):
        assert w["c"].patch(f"{API}/wall/profiles/dev-lobby", json={"alarm_show": "chip", "alarm_panel_id": HOUSE}, headers=as_user(who)).status_code == 403
        assert w["c"].get(f"{API}/wall/profiles/dev-lobby/alarm", headers=as_user(who)).status_code == 403
    assert w["c"].get(f"{API}/wall/profiles/dev-nobody/alarm").status_code == 404


def test_on_and_off_are_in_the_audit_log_and_the_choice_is_kept(w):
    w["patch"]("lobby", alarm_show="chip", alarm_panel_id=HOUSE)
    w["patch"]("lobby", alarm_show="bar")
    w["patch"]("lobby", alarm_show="bar", alarm_panel_id=GARDEN)
    w["patch"]("lobby", title="קבלה")
    r = w["patch"]("lobby", alarm_show="off")
    assert (r.json()["alarm_show"], r.json()["alarm_panel_id"]) == ("off", GARDEN)
    assert w["shown"]("lobby") == OFF
    assert [(d["show"], d["alarm"]) for d in _rows(w, "wall.alarm_state.on")] == [("chip", "אזעקה בית"), ("bar", "אזעקה חצר")]
    assert [(d["title"], d["show"]) for d in _rows(w, "wall.alarm_state.off")] == [("קבלה", "off")]
    assert [d["changed"] for d in _rows(w, "wall.profile.update")] == [["alarm_panel_id", "alarm_show"], ["alarm_show"], ["alarm_panel_id"], ["title"], ["alarm_show"]]


def test_a_database_of_before_gets_the_columns_and_every_display_is_off(settings, tmp_path, monkeypatch):
    """Also a database that recorded 0286 for a file of another branch: the guard adds the columns."""
    real = dbmod.MIGRATIONS_DIR
    for other in (False, True):
        older = tmp_path / f"older{other}"
        older.mkdir()
        for f in real.glob("*.sql"):
            if int(f.name[:4]) < 286:
                shutil.copy(f, older / f.name)
        if other:
            (older / "0286_other.sql").write_text("CREATE TABLE other_branch (a TEXT);\n", encoding="utf-8")
        monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
        database = dbmod.Database(tmp_path / f"{other}.db")
        database.migrate()
        with database.connection() as conn:
            conn.execute("INSERT INTO wall_profiles(user_id, title, config_json, created_at, created_by, updated_at, updated_by) VALUES('u', 't', '{}', 'x', 'x', 'x', 'x')")
        monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
        database.migrate()
        database.ensure_migration_objects()
        with database.connection(mode="read") as conn:
            assert tuple(conn.execute("SELECT alarm_show, alarm_panel_id FROM wall_profiles").fetchone()) == ("off", None)
