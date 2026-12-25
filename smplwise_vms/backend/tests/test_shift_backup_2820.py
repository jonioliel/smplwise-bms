"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md, section 11): the teams in the project backup, and what a restore does with a person who is not here."""
from __future__ import annotations

import json
import zipfile
from dataclasses import replace
from pathlib import Path

import pytest
from conftest import as_user, bind
from shift_world_2820 import PARTS, World

from smplwise.services import backup, notify
from smplwise.services.shifts import alerts
from smplwise.services.shifts.backup_lists import NEVER, PROJECT
from smplwise.services.shifts.board import Board

PLAN = [t for t in PROJECT if t != "shift_members"]


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


@pytest.fixture()
def other(settings, monkeypatch, tmp_path):
    """Another computer: an installation with some of the people only."""
    def make(*people: str) -> World:
        return World(replace(settings, data_dir=tmp_path / "other"), monkeypatch, people=people)

    return make


def save(w: World) -> Path:
    with w.db.connection() as conn:
        return backup.backups_dir(w.settings) / backup.create(w.settings, conn)["name"]


def load(w: World, path: Path, mode: str = "replace") -> dict:
    with w.db.connection() as conn:
        return backup.restore(w.settings, conn, path, mode=mode)


def edited(path: Path, name: str, **data) -> Path:
    """The archive with other rows in some tables; None takes the table out."""
    out = path.with_name(name)
    with zipfile.ZipFile(path) as src, zipfile.ZipFile(out, "w") as dst:
        for n in src.namelist():
            t = n.removeprefix("data/").removesuffix(".json")
            if t not in data:
                dst.writestr(n, src.read(n))
            elif data[t] is not None:
                dst.writestr(n, json.dumps(data[t]))
    return out


def content(path: Path) -> dict[str, list[dict]]:
    with zipfile.ZipFile(path) as z:
        return {n[5:-5]: json.loads(z.read(n)) for n in z.namelist() if n.startswith("data/")}


def planned(w: World, path: str, body: dict, status: int = 200) -> None:
    """Save what the preview offers, as the screen does."""
    slots = w.ok("POST", path, json={**body, "dry_run": True})["slots"]
    choice = [{"team_id": s["team_id"], "day": s["day"], "part": s["part"], "version": s["version"], "user_id": s["suggested_user_id"]} for s in slots]
    w.ok("POST", path, status=status, json={**body, "dry_run": False, "replacements": choice})


def full(w: World) -> dict:
    """A team with everything in it: a changed slot, a number for one slot, an absence, a request to swap."""
    t = w.team(manager="lior", backup="dana")
    w.put_slot(t["id"], ["shay", "noa"], need=2)
    planned(w, "/shift/absences", {"user_id": w.ids["yael"], "from_day": "2027-01-04", "to_day": "2027-01-05", "reason": "sick"}, 201)
    s = w.slot(t["id"], "2026-12-31", "evening")["slot"]
    giver = w.who(s)[0]
    taker = next(u for u in ("shay", "noa", "yael", "omer", "tamar") if u != giver)
    w.ok("POST", "/shift/swaps", status=201, json={"team_id": t["id"], "day": "2026-12-31", "part": "evening", "from_user_id": w.ids[giver], "to_user_id": w.ids[taker], "note": "בבדיקה רפואית"})
    return t


def tables(w: World, names=PROJECT) -> dict[str, list[dict]]:
    return {t: sorted(w.rows(f"SELECT * FROM {t}"), key=str) for t in names}


def covers(w: World, kind: str = "doors") -> list[str]:
    with w.db.connection() as conn:
        return [t["name"] for t in alerts.teams_for(Board(conn), kind, None)]


def test_there_and_back_everything_is_as_it_was(w):
    t = full(w)
    w.ok("PUT", "/shift/settings", json={"revision": 0, "rest": {"hours": 9}, "alerts": {"ring_everyone": ["door.relock_unconfirmed"]}})
    before, week = tables(w), w.ok("GET", "/shift/board?from=2026-12-27&days=14")
    assert all(before.values()), {k for k, v in before.items() if not v}
    path = save(w)
    w.ok("DELETE", f"/shift/teams/{t['id']}?revision={w.ok('GET', '/shift/teams/' + t['id'])['revision']}")
    w.ok("PUT", "/shift/settings", json={"revision": 1, "rest": {"hours": 3}, "alerts": {"ring_everyone": []}})
    said = load(w, path)["shifts"]
    after = tables(w)
    assert {k: v for k, v in after.items() if k in PLAN and k != "shift_absences"} == {k: v for k, v in before.items() if k in PLAN and k != "shift_absences"}
    assert [m for m in after["shift_members"] if m["left_at"] is None] == before["shift_members"]
    assert w.ok("GET", "/shift/board?from=2026-12-27&days=14") == week
    st = w.ok("GET", "/shift/settings")
    assert st["rest"]["hours"] == 9 and st["alerts"]["ring_everyone"] == ["door.relock_unconfirmed"]
    assert said == {"teams": 1, "unlinked": [], "uncovered": [], "left_out": []}


def test_the_archive_says_nothing_of_a_sickness_an_event_or_an_alert(w):
    t = full(w)
    w.ok("POST", "/shift/events", "lior", status=201, json={"title": "דבר סודי", "team_id": t["id"]})
    path = save(w)
    data = content(path)
    assert "reason" not in data["shift_absences"][0] and "note" not in data["shift_swaps"][0] and not NEVER & set(data) and "shift_handovers" not in data
    load(w, path)
    assert [a["reason"] for a in w.rows("SELECT * FROM shift_absences")] == ["sick"]  # this installation still knows its own
    assert [x["note"] for x in w.rows("SELECT * FROM shift_swaps")] == ["בבדיקה רפואית"]
    w.run("DELETE FROM shift_absences")
    w.run("DELETE FROM shift_swaps")
    load(w, path)
    assert [(a["from_day"], a["reason"]) for a in w.rows("SELECT * FROM shift_absences")] == [("2027-01-04", "other")]
    assert [x["note"] for x in w.rows("SELECT * FROM shift_swaps")] == [None]
    assert len(w.rows("SELECT 1 FROM shift_events")) == 1  # what happened here stays here, like the handovers


def test_a_person_who_is_not_here_stays_in_the_plan_and_is_nobody_else(w, other):
    t = w.team(manager="lior", backup="dana")
    path = save(w)
    new = other("shay", "yael")
    new.run("UPDATE users SET id = 'somebody-else', display_name = 'noa' WHERE username = 'yael'")  # the same name, another person
    said = load(new, path)["shifts"]
    assert said["teams"] == 1 and said["uncovered"] == []
    assert {(x["name"], x["role"]) for x in said["unlinked"]} == {("noa", "member"), ("yael", "member"), ("omer", "member"), ("tamar", "member"), ("lior", "manager"), ("dana", "backup")}
    team = new.ok("GET", f"/shift/teams/{t['id']}")
    assert {m["name"]: m["unlinked"] for m in team["members"]} == {"shay": False, "noa": True, "yael": True, "omer": True, "tamar": True}
    assert team["manager"]["unlinked"] and team["manager"]["name"] == "lior" and team["backup"]["name"] == "dana" and team["covers"]
    assert "somebody-else" not in json.dumps([new.ok("GET", "/shift/board?from=2026-12-27&days=14"), new.ok("GET", "/shift/people")])
    row = [r for r in new.audit("shift.restore")]
    assert [r["details"] for r in row] == [{"teams": 1, "unlinked": 6, "uncovered": 0, "left_out": 0}]


def test_whoever_manages_puts_a_person_in_the_place_of_one_who_is_missing(w, other):
    t = w.team(manager="lior", backup="dana")
    path = save(w)
    new = other("shay", "gal")
    load(new, path)
    team = new.ok("GET", f"/shift/teams/{t['id']}")
    team = new.ok("PUT", f"/shift/teams/{t['id']}", json={"revision": team["revision"], "manager_user_id": new.ids["shay"], "backup_user_id": new.ids["shay"]})
    assert not team["manager"]["unlinked"]
    gone = w.ids["noa"]
    planned(new, f"/shift/teams/{t['id']}/members/{gone}/leave", {"revision": team["revision"], "from_day": "2026-12-29", "mode": "replace", "replace_with": new.ids["gal"]})
    names = {m["name"] for m in new.ok("GET", f"/shift/teams/{t['id']}")["members"]}
    assert "gal" in names and "noa" not in names


def test_the_person_who_arrives_later_with_the_same_account_is_back_by_themselves(w, other):
    t = w.team()
    path = save(w)
    new = other("shay")
    load(new, path)
    new.c.get("/api/v1/me", headers=as_user("noa"))
    assert {m["name"]: m["unlinked"] for m in new.ok("GET", f"/shift/teams/{t['id']}")["members"]}["noa"] is False


def test_a_team_without_an_active_member_covers_nothing(w, other):
    t = w.team(name="אבטחה", manager="lior", backup="dana")
    path = save(w)
    assert covers(w) == ["אבטחה"]
    new = other("lior", "dana")  # the manager and the backup are here, no worker is
    assert load(new, path)["shifts"]["uncovered"] == [{"id": t["id"], "name": "אבטחה"}]
    assert covers(new) == [] and new.ok("GET", f"/shift/teams/{t['id']}")["covers"] is False
    bind(new.c, new.settings, "dana", "operator", "installation", "*")
    with new.db.connection() as conn:
        nid = notify.emit(conn, notify.Signal("door.relock_unconfirmed", "door", "gate", params={"name": "שער"}))
        assert nid and conn.execute("SELECT 1 FROM shift_alerts").fetchone() is None  # exactly as without a team


def test_the_same_when_every_worker_is_disabled(w):
    w.team()
    assert covers(w) == ["אבטחה"]
    w.run("UPDATE users SET active = 0 WHERE username IN ('shay', 'noa', 'yael', 'omer', 'tamar')")
    assert covers(w) == []


def test_a_backup_from_before_the_area_leaves_the_teams_and_their_settings(w):
    t = full(w)
    w.ok("PUT", "/shift/settings", json={"revision": 0, "alerts": {"severities": "alert", "ring_everyone": ["door.relock_unconfirmed"]}})
    made = save(w)
    old = edited(made, "old.zip", **{n: None for n in PROJECT}, settings=[r for r in content(made)["settings"] if not r["key"].startswith("shift.")])
    before, st = tables(w), w.ok("GET", "/shift/settings")
    for mode in ("replace", "merge"):
        out = load(w, old, mode)
        assert tables(w) == before and w.ok("GET", "/shift/settings") == st
        assert set(PROJECT) <= set(out["kept_current"])
    assert w.ok("GET", f"/shift/teams/{t['id']}")["name"] == "אבטחה"


def test_a_merge_brings_a_team_that_is_not_here_and_does_not_touch_one_that_is(w):
    kept = w.team(name="אבטחה")
    lost = w.team(name="אחזקה", kinds=("leaks",))
    path = save(w)
    for table in ("shift_teams", "shift_members", "shift_patterns"):
        w.run(f"DELETE FROM {table} WHERE {'id' if table == 'shift_teams' else 'team_id'} = ?", lost["id"])
    w.run("DELETE FROM shift_patterns WHERE team_id = ?", kept["id"])
    w.run("INSERT INTO shift_patterns(team_id, from_day, body_json, created_at, created_by) VALUES (?, '2026-12-28', ?, 'x', 'x')", kept["id"],
          json.dumps({"parts": PARTS, "order": [w.ids["shay"]], "rotate_days": 1, "days": [0], "anchor_day": "2026-12-28"}))
    w.run("DELETE FROM shift_members WHERE team_id = ? AND user_id = ?", kept["id"], w.ids["noa"])
    load(w, path, "merge")
    assert [r["from_day"] for r in w.rows("SELECT from_day FROM shift_patterns WHERE team_id = ?", kept["id"])] == ["2026-12-28"]
    assert not w.rows("SELECT 1 FROM shift_members WHERE team_id = ? AND user_id = ?", kept["id"], w.ids["noa"])
    assert len(w.ok("GET", f"/shift/teams/{lost['id']}")["members"]) == 5


BAD = {"json": {"body_json": "{"}, "shape": {"body_json": "[]"}, "no_parts": {"body_json": json.dumps({"parts": [], "order": [], "rotate_days": 1, "days": [0], "anchor_day": "2026-12-01"})},
       "zero": {"body_json": json.dumps({"parts": PARTS, "order": [], "rotate_days": 0, "days": [0], "anchor_day": "2026-12-01"})},
       "clock": {"body_json": json.dumps({"parts": [{**PARTS[0], "start": "99:00"}], "order": [], "rotate_days": 1, "days": [0], "anchor_day": "2026-12-01"})},
       "need": {"body_json": json.dumps({"parts": [{**PARTS[0], "need": 10 ** 9}], "order": [], "rotate_days": 1, "days": [0], "anchor_day": "2026-12-01"})},
       "day": {"from_day": "tomorrow"}, "nobody": {"team_id": "ghost"}}


@pytest.mark.parametrize("how", list(BAD))
def test_a_damaged_row_is_left_out_and_the_rest_is_loaded(w, how):
    t = w.team()
    path = save(w)
    rows = content(path)["shift_patterns"]
    out = load(w, edited(path, "bad.zip", shift_patterns=[*rows, {**rows[0], "from_day": "2026-12-30", **BAD[how]}]))
    assert out["skipped_unsafe"]["shift_patterns"] == 1
    assert w.rows("SELECT from_day FROM shift_patterns") == [{"from_day": "2026-12-29"}]
    assert w.ok("GET", f"/shift/teams/{t['id']}")["covers"]


def test_a_merge_does_not_bring_a_second_team_of_the_same_name(w, other):
    w.team(name="אבטחה")
    path = save(w)
    new = other("shay", "noa", "yael", "omer", "tamar", "lior")
    mine = new.team(name="אבטחה")
    assert load(new, path, "merge")["shifts"]["left_out"] == ["אבטחה"]
    assert [r["id"] for r in new.rows("SELECT id FROM shift_teams")] == [mine["id"]] == list({r["team_id"] for r in new.rows("SELECT team_id FROM shift_patterns")})


def test_the_manager_who_is_here_is_told_that_people_are_missing(w, other):
    w.team(manager="lior", backup="dana")
    path = save(w)
    new = other("lior", "shay")
    load(new, path)
    told = new.rows("SELECT n.body, r.user_id FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id WHERE n.source = 'shift.people_missing'")
    assert [r["user_id"] for r in told] == [new.ids["lior"]] and "5" in told[0]["body"] and "noa" not in told[0]["body"]


def test_a_damaged_team_does_not_stop_the_restore(w):
    w.team()
    path = save(w)
    row = content(path)["shift_teams"][0]
    out = load(w, edited(path, "bad.zip", shift_teams=[row, {**row, "id": "b", "scope_type": "planet"}, {**row, "id": "c", "kinds_json": "x"}, {**row, "id": None}, "text"]))
    assert out["skipped_unsafe"]["shift_teams"] == 4 and [r["id"] for r in w.rows("SELECT id FROM shift_teams")] == [row["id"]]


def test_the_screen_of_the_restore_gets_the_names(w):
    """Through the route, with its closed answer."""
    w.team()
    path = save(w)
    r = w.c.post(f"/api/v1/backups/{path.name}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert r.json()["shifts"] == {"teams": 1, "unlinked": [], "uncovered": [], "left_out": []}
