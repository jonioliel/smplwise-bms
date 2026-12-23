"""CAMERA-DENY-REST-2790: a deny that takes a camera out of a person's camera list takes the camera itself.

One rule for the whole product (rbac.camera_denies): a deny whose role carries the camera list's own permission closes the camera for every
permission, wherever it is asked - one camera (`authorize`), all of them (`camera_scope`) and the preview of what a person holds agree. A
deny of another permission alone takes that permission and nothing else. A system administrator keeps the rule he had.

What follows from it is proved over every read route, and then one by one: the entry of the deny itself, sharing a room, a camera's older
names, a message about several cameras, a place that has a camera's name, and other people's exports.

The world and the people are those of test_camera_deny_reports_2780, and:
  single   every permission but giving permissions away; a deny of the viewer's role on cam3
  desk     reads the user directory and holds the viewer's role; the same deny
  chief    a system administrator; the same deny"""
from __future__ import annotations

import datetime as dt
import json
from typing import Any

import pytest
from conftest import as_user
from fastapi.testclient import TestClient
from test_camera_deny_reports_2780 import DENIED, _document, _marks, _one, _role, _text, paper, w  # noqa: F401 - `paper` and `w` are fixtures
from test_page_access_2770 import FULL, SHUT, _choose
from test_page_access_sweep_2770 import API, CAM_NAME, CLOSED, _apart, _json, _p, _read, _row, _seed, _urls, own  # noqa: F401 - `own` is a fixture of `w`
from test_rbac_camera_scope import _binding, _settings, _world

from smplwise import rbac, sysnote
from smplwise.db import Database, now_iso
from smplwise.i18n import t
from smplwise.rbac import INSTALLATION, authorize, effective_permissions
from smplwise.services import notify
from smplwise.services.access import camera_scope

GIVING = frozenset({"rbac.assign", "rbac.roles.manage"})  # whoever manages the permissions of others goes on managing the entries on the camera


def _more_people(w: dict[str, Any]) -> dict[str, Any]:  # noqa: F811
    s, cam = w["settings"], w["cams"]["cam3"]
    everything = sorted({p for role in rbac.ROLES.values() for p in role} - GIVING)
    with Database(s.db_path).connection() as conn:
        _role(conn, "nogive", *everything)
        _role(conn, "desk", "identity.directory.read")
    for user, roles in (("single", ("nogive",)), ("desk", ("desk", "viewer")), ("chief", ("system_admin",))):
        w["c"].get(f"{API}/me", headers=as_user(user))
        for role in roles:
            _binding(s, user, role, "installation", "*")
        _binding(s, user, "viewer", "camera", cam, effect="deny")
    return w


@pytest.fixture()
def all_of(w):  # noqa: F811
    return _more_people(w)


@pytest.fixture(scope="module")
def big(tmp_path_factory) -> dict[str, Any]:
    big = _seed(_world(_settings(tmp_path_factory.mktemp("rest2790"))))
    _apart(big, "floor", big["floor3"])
    return _more_people(big)


# ---------------------------------------------------------------- the rule

def test_a_deny_of_the_camera_list_takes_every_permission_on_the_camera(all_of):
    w, cams = all_of, all_of["cams"]  # noqa: F811
    every = sorted({p for role in rbac.ROLES.values() for p in role})
    with _read(w) as conn:
        for perm in every:
            free, watch, live, chief = (camera_scope(conn, _p(u), perm) for u in ("free", "watch", "live", "chief"))
            assert free.everything and watch.everything is (perm in GIVING) and watch.denied == (set() if perm in GIVING else {cams["cam3"]}), perm
            for name, cid in cams.items():
                d = authorize(conn, _p("watch"), perm, ("camera", cid))
                assert d.allowed is watch.allows(cid) is (name != "cam3" or perm in GIVING), (perm, name, d.reason)
                assert authorize(conn, _p("live"), perm, ("camera", cid)).allowed is live.allows(cid) is (name != "cam3" or perm != "video.live"), (perm, name)
                assert authorize(conn, _p("chief"), perm, ("camera", cid)).allowed is chief.allows(cid) is (perm in rbac.ROLES["system_admin"] and (name != "cam3" or perm not in rbac.ROLES["viewer"])), (perm, name)
            assert authorize(conn, _p("watch"), perm, ("camera", cams["cam3"])).reason == ("binding" if perm in GIVING else "explicit_deny"), perm
            for target in (INSTALLATION, ("floor", w["floor3"])):
                assert authorize(conn, _p("watch"), perm, target).allowed, (perm, "the deny is on the camera: the place around it stays")
        for name, cid in cams.items():
            assert set(effective_permissions(conn, _p("watch"), ("camera", cid))) == (GIVING if name == "cam3" else set(effective_permissions(conn, _p("free"), ("camera", cid)))), name
        assert effective_permissions(conn, _p("single"), ("camera", cams["cam3"])) == []
        assert set(effective_permissions(conn, _p("free"), ("camera", cams["cam3"]))) - set(effective_permissions(conn, _p("live"), ("camera", cams["cam3"]))) == {"video.live"}


def test_the_rule_holds_for_a_place_a_group_and_a_person_with_a_recorder_choice(all_of):
    w, s, cams = all_of, all_of["settings"], all_of["cams"]  # noqa: F811
    perms = ("events.read", "nvr.configure", "audit.read", "system.configure")
    for u, scope, sid, shut in (("onfloor", "floor", w["floor2"], {"cam2", "cam_split"}), ("onsite", "site", w["site_b"], {"cam_far", "cam_split"}), ("onall", "installation", "*", set(cams)),
                                ("chosen", "camera", cams["cam2"], {"cam2", "cam3"})):
        w["c"].get(f"{API}/me", headers=as_user(u))
        _binding(s, u, "allp", "installation", "*")
        _binding(s, u, "viewer", scope, sid, effect="deny")
        if u == "chosen":
            _choose(s, "user", f"dev-{u}", each={w["main"]: FULL, CLOSED: SHUT, "other": {"live": True}})
        with _read(w) as conn:
            for perm in perms:
                scoped = camera_scope(conn, _p(u), perm)
                for name, cid in cams.items():
                    assert authorize(conn, _p(u), perm, ("camera", cid)).allowed is scoped.allows(cid) is (name not in shut), (u, perm, name)
                assert {cams[n] for n in shut} <= scoped.denied, (u, perm)


# ---------------------------------------------------------------- every read route

def test_no_read_answer_names_a_camera_that_a_viewers_deny_closed(big):
    w = big  # noqa: F811
    c, cam = TestClient(w["app"], raise_server_exceptions=False), w["cams"]["cam3"]
    leaks, whole = [], 0
    for _path, url in _urls(w, "GET"):
        for u in ("single", "desk"):
            r = c.get(API + url, headers=as_user(u))
            marks = (CAM_NAME,) if r.status_code >= 400 else (CAM_NAME, cam, '"e3"', '"a3"')
            hits = [m for m in marks if m in r.text]
            if hits:
                leaks.append((u, r.status_code, url, hits))
        whole += CAM_NAME in c.get(API + url, headers=as_user("free")).text
    assert not leaks, "\n".join(map(str, leaks))
    assert whole > 30, "the sweep is worth something: these answers name the camera to a person who may see it"


LISTS = ("/cameras", "/nvr/cameras", "/nvr/changes", "/reports/viewing", "/events", "/events/windows", "/rules/alerts", "/recording-proof", "/recording-proof/month", "/equipment-register", "/views",
         "/storage/recordings-by-camera", "/occupancy/mappings", "/notify/deliveries")


def test_a_list_keeps_the_rows_of_the_open_cameras(all_of):
    w = all_of  # noqa: F811
    for url in LISTS:
        assert _marks(w, _text(w, url, "free")), url
        for u in (*DENIED, "single"):
            if u == "boss" and w["c"].get(API + url, headers=as_user(u)).status_code == 403:
                continue
            assert not _marks(w, _text(w, url, u)), (u, url)
    free, mine = ({r["id"] for r in _json(w, "/events", u)["events"]} for u in ("free", "single"))
    assert free - mine == {"e3"}, "one camera's event, and nothing else, is left out"
    free, mine = ({r["id"] for r in _json(w, "/nvr/changes", u)["changes"]} for u in ("free", "single"))
    assert free - mine == {"ch1"}
    free, mine = ({r["id"] for r in _json(w, "/rules/alerts", u)["alerts"]} for u in ("free", "single"))
    assert free - mine == {"a3"}


def test_one_record_of_the_camera_is_refused_and_its_neighbour_is_not(all_of):
    w = all_of  # noqa: F811
    c, cams = w["c"], w["cams"]
    for url in ("/nvr/cameras/{cam3}", "/nvr/changes/ch1", "/events/e3", "/cameras/{cam3}/source", "/cameras/{cam3}/room"):
        r = c.get(API + url.format(**cams), headers=as_user("single"))
        assert r.status_code == 403 and CAM_NAME not in r.text, (url, r.status_code, r.text[:200])
    for url in ("/nvr/changes/ch-cam2", "/events/e2", "/cameras/{cam2}/room"):
        assert c.get(API + url.format(**cams), headers=as_user("single")).status_code == 200, url
    case = _json(w, f"/cases/{w['case']}", "single")
    text = json.dumps(case, ensure_ascii=False)
    assert not _marks(w, text) and '"e3"' not in text and '"e2"' in text, "a file of evidence keeps what is open to its reader"


def test_the_viewing_report_is_the_readers_part_of_it(all_of):
    w, cams = all_of, all_of["cams"]  # noqa: F811
    start = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=30)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with Database(w["settings"].db_path).connection() as conn:
        for name in ("cam2", "cam3"):
            _row(conn, "audit_log", at=start, actor_user_id="dev-free", actor_username="free", action="video.playback.start", resource_type="camera", resource_id=cams[name], decision="allowed",
                 details_json=json.dumps({"session": f"s-{name}"}))
    assert _marks(w, _text(w, "/reports/viewing", "free")) and _marks(w, _text(w, "/reports/viewing.csv", "free"))
    for u in ("single", "watch", "apart"):
        for url in ("/reports/viewing", "/reports/viewing.csv"):
            text = _text(w, url, u)
            assert not _marks(w, text) and "cam2" in text, (u, url)


# ---------------------------------------------------------------- the entry of the deny itself

def test_the_entry_names_the_camera_to_whoever_gives_permissions_alone(all_of):
    w, c = all_of, all_of["c"]  # noqa: F811
    cam = w["cams"]["cam3"]
    for u in ("single", "desk", "watch", "apart"):
        text = _text(w, "/me", u)
        entry = next(b for b in json.loads(text)["bindings"] if b["effect"] == "deny")
        assert not _marks(w, text) and entry["scope_type"] == "camera" and entry["scope_id"] == "" and entry["scope_name"] == str(t("scope.camera_closed")), (u, "he reads that a camera is closed to him, not which")
    for u in ("live", "chief", "root"):
        entry = next(b for b in _json(w, "/me", u)["bindings"] if b["effect"] == "deny")
        assert entry["scope_id"] == cam and CAM_NAME in entry["scope_name"], (u, "the camera is in his camera list")
    _binding(w["settings"], "deputy", "site_admin", "installation", "*")
    before = _text(w, "/access/bindings", "deputy")
    _binding(w["settings"], "deputy", "viewer", "camera", cam, effect="deny")
    after = [b for b in _json(w, "/access/bindings", "deputy")["bindings"] if b["subject_id"] != "dev-deputy"]
    assert CAM_NAME in before and after == [b for b in json.loads(before)["bindings"] if b["subject_id"] != "dev-deputy"], "a site administrator goes on with the entries he manages"
    whole = _json(w, "/identity/users", "free")["users"]
    for u in ("watch", "apart"):
        assert CAM_NAME in _text(w, "/access/bindings", u) and _json(w, "/access/bindings", u) == _json(w, "/access/bindings", "free"), (u, "he gives permissions, so he reads every entry")
        got = {p["id"]: p["bindings"] for p in _json(w, "/identity/users", u)["users"]}
        assert got == {p["id"]: p["bindings"] for p in whole}, u
    text = _text(w, "/identity/users", "desk")
    assert not _marks(w, text)
    mine, all_ = {p["id"]: p["bindings"] for p in json.loads(text)["users"]}, {p["id"]: p["bindings"] for p in whole}
    assert {k: [b["id"] for b in v] for k, v in mine.items()} == {k: [b["id"] for b in v] for k, v in all_.items()}, "no entry is left out"
    assert [b for v in mine.values() for b in v if b["scope_type"] != "camera"] == [b for v in all_.values() for b in v if b["scope_type"] != "camera"]
    assert c.get(f"{API}/access/bindings", headers=as_user("desk")).status_code == 403


# ---------------------------------------------------------------- sharing a room

def test_a_refused_share_does_not_say_which_camera(tmp_path):
    from test_shared_spaces import _world as shared_world

    s = _settings(tmp_path)
    r = shared_world(s)
    c, cams, url, body = r["c"], r["cams"], f"{API}/zones/{r['hall']}/share", {"floor_id": r["f3"]}
    with Database(s.db_path).connection() as conn:
        conn.execute("UPDATE cameras SET alias = ? WHERE id = ?", (CAM_NAME, cams["camD"]))
        _role(conn, "placeonly", "placement.edit")
    for u, denied in (("gal", "viewer"), ("noa", "editor"), ("dan", "placeonly")):
        c.get(f"{API}/me", headers=as_user(u))
        _binding(s, u, "editor", "installation", "*")
        _binding(s, u, denied, "camera", cams["camD"], effect="deny")
        got = c.post(url, json=body, headers=as_user(u))
        assert got.status_code == 403 and got.json()["code"] == "forbidden" and CAM_NAME not in got.text, (u, got.text)
        assert (cams["camD"] in got.text) is (u == "dan"), (u, "a camera in his camera list is named by its id, as before")
        if u != "dan":
            assert got.json()["details"] == {"permission": "placement.edit", "target_type": "camera", "reason": "camera_denied"}, u
            one = c.post(f"{API}/zones/{r['hall']}/share/members", json={"resource_type": "camera", "resource_id": cams["camD"]}, headers=as_user(u))
            assert one.status_code in (403, 404) and CAM_NAME not in one.text, one.text
    with Database(s.db_path).connection(mode="read") as conn:
        rows = conn.execute("SELECT resource_id, decision FROM audit_log WHERE resource_type = 'camera' AND decision = 'denied' AND actor_user_id = 'dev-gal'").fetchall()
        assert rows and {x["resource_id"] for x in rows} == {cams["camD"]}, "the action log keeps which one"
        assert conn.execute("SELECT COUNT(*) FROM shared_spaces").fetchone()[0] == 0


# ---------------------------------------------------------------- the names a camera had

def test_an_older_name_of_the_camera_is_its_name(all_of, paper):  # noqa: F811
    w, c, cams = all_of, all_of["c"], all_of["cams"]  # noqa: F811
    assert c.patch(f"{API}/cameras/{cams['cam3']}", json={"alias": "OLDCLOSED"}).status_code == 200
    assert c.patch(f"{API}/cameras/{cams['cam3']}", json={"alias": CAM_NAME}).status_code == 200
    assert c.patch(f"{API}/cameras/{cams['cam2']}", json={"alias": "OLDOPEN"}).status_code == 200
    assert c.patch(f"{API}/cameras/{cams['cam2']}", json={"alias": "cam2"}).status_code == 200
    now = now_iso()
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE export_jobs SET camera_name = 'EXPORTEDAS' WHERE id = 'x-free'")
        for details in ({"note": "OLDCLOSED הוחלפה", "n": 1}, {"label": "EXPORTEDAS", "n": 2}, {"note": "OLDOPEN הוחלפה", "n": 3}):
            _row(conn, "audit_log", at=now, action="t2790.x", resource_type="note", decision="allowed", details_json=json.dumps(details, ensure_ascii=False))
        _row(conn, "notifications", id="n-old", source="rules", category="system", severity="alert", subject_kind="system", subject_id="x1", title="OLDCLOSED לא מקליטה", dedupe_key="n-old", first_at=now, last_at=now,
             origin_json="{}", created_at=now)
    url = "/audit?prefix=t2790.&limit=10"
    assert [r["details"] for r in _json(w, url, "free")["rows"]] == [{"note": "OLDOPEN הוחלפה", "n": 3}, {"label": "EXPORTEDAS", "n": 2}, {"note": "OLDCLOSED הוחלפה", "n": 1}]
    for u in ("watch", "single", "apart"):
        assert [r["details"] for r in _json(w, url, u)["rows"]] == [{"note": "OLDOPEN הוחלפה", "n": 3}, {}, {"n": 1}], u
    assert "OLDCLOSED" in json.dumps(_document(w, paper, "free", "he")[0]["issues"], ensure_ascii=False)
    assert "OLDCLOSED" not in json.dumps(_document(w, paper, "watch", "he")[0], ensure_ascii=False)


# ---------------------------------------------------------------- a message about several cameras

MORE = {"he": "ועוד מצלמה שאינה פתוחה לך", "en": "and one more camera that is not open to you"}


def _proof(w: dict[str, Any], key: str, detail: Any, cameras: list[str]) -> str:  # noqa: F811
    with Database(w["settings"].db_path).connection() as conn:
        got = notify.emit_full(conn, notify.Signal("recording.proof", "system", w["main"], dedupe_key=key, params={"name": "ראשי", "detail": detail}, place="ראשי",
                                                   origin={"recorder_id": w["main"], "day": "2026-12-22", "cameras": sorted(cameras)}))
    return got.id


@pytest.fixture()
def told(all_of):
    """Three messages of one recorder about several cameras, each with cam3 among them: the days kept (it is the lowest of all), the same with
    an open camera as the lowest, and a gap."""
    w, cams, now = all_of, all_of["cams"], now_iso()  # noqa: F811
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("DELETE FROM recording_proof_days")
        for name, days in (("cam3", 2), ("cam2", 5), ("cam_free", 9)):
            _row(conn, "recording_proof_days", camera_id=cams[name], day="2026-12-22", recorder_id=w["main"], expect="continuous", gap_state="ok", retention_state="below", days_kept=days, target_days=30,
                 gap_min=10, checked_at=now)
    three = [cams[k] for k in ("cam3", "cam2", "cam_free")]
    w["lowest"] = _proof(w, "p:low", sysnote.note("recproof.rec_below", n=3, camera=CAM_NAME, days="2", target=30), three)
    w["other"] = _proof(w, "p:other", sysnote.note("recproof.rec_below", n=3, camera="cam2", days="5", target=30), three)
    w["gap"] = _proof(w, "p:gap", sysnote.note("recproof.rec_gap", n=2, day="22.12", longest="1:10"), [cams["cam3"], cams["cam2"]])
    w["alone"] = _proof(w, "p:alone", sysnote.note("recproof.rec_below_one", camera=CAM_NAME, days="2", target=30), [cams["cam3"]])
    return w


def _inbox(w: dict[str, Any], user: str) -> dict[str, dict[str, Any]]:  # noqa: F811
    return {n["id"]: n for n in _json(w, "/notifications?limit=100", user)["notifications"]}


def test_a_message_about_several_cameras_shows_the_open_ones(told):
    w = told  # noqa: F811
    whole = _inbox(w, "free")
    assert "3 מצלמות" in whole[w["lowest"]]["body"] and CAM_NAME in whole[w["lowest"]]["body"]
    assert set(whole) >= {w[k] for k in ("lowest", "other", "gap", "alone")} and MORE["he"] not in json.dumps(whole, ensure_ascii=False)
    for u in ("watch", "single", "apart"):
        got = _inbox(w, u)
        text = json.dumps(got, ensure_ascii=False)
        assert not _marks(w, text) and w["alone"] not in got, (u, "a message about the closed camera alone is not his")
        for k in ("lowest", "other", "gap"):
            assert got[w[k]]["body"].count(MORE["he"]) == 1 and got[w[k]]["body"].endswith("."), (u, k, got[w[k]]["body"])
        for k in ("lowest", "other"):
            assert "cam2" in got[w[k]]["body"] and "5" in got[w[k]]["body"] and "3 מצלמות" not in got[w[k]]["body"], (u, "the lowest of the cameras that are open to him")
        assert "22.12" in got[w["gap"]]["body"] and "1:10" in got[w["gap"]]["body"] and "2 מצלמות" not in got[w["gap"]]["body"]
        assert _json(w, "/notifications/summary", u)["unread"] == sum(n["me"]["read_at"] is None for n in got.values()), u
        assert w["c"].get(f"{API}/notifications/{w['alone']}", headers=as_user(u)).status_code == 404
        assert _json(w, f"/notifications/{w['lowest']}", u)["body"] == got[w["lowest"]]["body"], u
    stored = _one(w, "SELECT body FROM notifications WHERE id = ?", w["lowest"])
    assert CAM_NAME in stored, "nothing stored is rewritten"


def test_two_closed_cameras_are_counted_and_english_is_spoken(told):
    w, s = told, told["settings"]  # noqa: F811
    c = w["c"]
    _binding(s, "single", "viewer", "camera", w["cams"]["cam_free"], effect="deny")
    assert "ועוד 2 מצלמות שאינן פתוחות לך" in _inbox(w, "single")[w["lowest"]]["body"]
    assert c.put(f"{API}/me/prefs", json={"ui.lang": "en"}, headers=as_user("watch")).status_code == 200
    body = _inbox(w, "watch")[w["lowest"]]["body"]
    assert MORE["en"] in body and "cam2" in body and CAM_NAME not in body, body


def test_a_push_says_what_the_inbox_says(told):
    from smplwise.services import notify_channels as nc
    from smplwise.services import notify_settings as ns

    w, now = told, notify.now_utc()  # noqa: F811
    sent = {}
    with Database(w["settings"].db_path).connection() as conn:
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE id = ?", (w["lowest"],)).fetchone())
        settings = {**ns.load(conn), "lockscreen": "full"}
        d = nc.Dispatch(n["id"], "new", n, {}, settings, "Asia/Jerusalem", now, False, ["dev-free", "dev-watch"])
        d._conn = conn
        for u in ("free", "watch"):
            own_ = d.own(f"dev-{u}")
            sent[u] = nc.payload_v2(d.note("he", own_), "full", tokens=None, door=None, tz_name="Asia/Jerusalem", mode="new", now=now)["body"]
            assert MORE["en"] not in sent[u] and (MORE["en"] in d.note("en", own_)["body"]) is (u == "watch")
    assert CAM_NAME in sent["free"] and MORE["he"] not in sent["free"]
    assert CAM_NAME not in sent["watch"] and MORE["he"] in sent["watch"] and "cam2" in sent["watch"]


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_hand_over_keeps_an_issue_about_several_cameras(told, paper, lang):  # noqa: F811
    w = told  # noqa: F811
    whole, mine = (json.dumps(_document(w, paper, u, lang)[0]["issues"], ensure_ascii=False) for u in ("free", "watch"))
    assert CAM_NAME in whole and MORE[lang] not in whole
    assert mine.count(MORE[lang]) == 3 and "cam2" in mine and CAM_NAME not in mine, mine
    titles = {u: [i["title"] for i in _document(w, paper, u, lang)[0]["issues"]].count("הוכחת הקלטה" if lang == "he" else "Recording proof") for u in ("free", "watch")}
    assert titles == {"free": 4, "watch": 3}


# ---------------------------------------------------------------- a place that has a camera's name

def test_a_place_keeps_a_name_that_a_closed_camera_shares(all_of, paper):  # noqa: F811
    w, now = all_of, now_iso()  # noqa: F811
    with Database(w["settings"].db_path).connection() as conn:
        _row(conn, "spatial_zones", id="z90", floor_id=w["floor2"], name=CAM_NAME, polygon_json="[]", created_at=now, updated_at=now)
        for kind, rid, details in (("zone", "z90", {"name": CAM_NAME, "count": 2}), ("zone", "z90", {"zone": {"id": "z90", "name": CAM_NAME}}), ("view", "v1", {"cameras": [CAM_NAME, "cam2"], "n": 1}),
                                   ("view", "v1", {"items": [{"type": "camera", "name": CAM_NAME}, {"type": "area", "name": CAM_NAME}]}), ("note", None, {"camera_name": CAM_NAME, "n": 2}),
                                   ("note", None, {"text": f"נוספה המצלמה {CAM_NAME}", "n": 3})):
            _row(conn, "audit_log", at=now, action="t2791.x", resource_type=kind, resource_id=rid, decision="allowed", details_json=json.dumps(details, ensure_ascii=False))
        _row(conn, "notifications", id="n-place", source="device.offline", category="device_faults", severity="alert", subject_kind="system", subject_id="gate-7", title=f"גלאי 7 · {CAM_NAME}", body=f"גלאי 7 ב{CAM_NAME} לא מגיב",
             place=CAM_NAME, params_json=json.dumps({"name": "גלאי 7", "place": CAM_NAME}, ensure_ascii=False), dedupe_key="n-place", first_at=now, last_at=now, origin_json="{}", created_at=now)
    url = "/audit?prefix=t2791.&limit=10"
    for u in ("watch", "single", "apart"):
        text, view, items, names, zone, area = (r["details"] for r in _json(w, url, u)["rows"])
        assert area == {"name": CAM_NAME, "count": 2} and zone == {"zone": {"id": "z90", "name": CAM_NAME}}, (u, "an area's own name")
        assert names == {"cameras": ["cam2"], "n": 1} and items == {"items": [{"type": "area", "name": CAM_NAME}]}, (u, "the camera's name beside it stays closed")
        assert view == {} and text == {"n": 3}, u
    issues = json.dumps(_document(w, paper, "watch", "he")[0]["issues"], ensure_ascii=False)
    assert "גלאי 7" in issues, "a fault in that area is told"


# ---------------------------------------------------------------- other people's exports

def test_a_deny_of_exports_alone_leaves_the_list_of_exports(all_of):
    w, c, s, cam = all_of, all_of["c"], all_of["settings"], all_of["cams"]["cam3"]  # noqa: F811
    with Database(s.db_path).connection() as conn:
        _role(conn, "noexport", "video.export")
    c.get(f"{API}/me", headers=as_user("keeper"))
    _binding(s, "keeper", "allp", "installation", "*")
    _binding(s, "keeper", "noexport", "camera", cam, effect="deny")
    assert _json(w, "/exports", "keeper")["jobs"] == _json(w, "/exports", "free")["jobs"] and _json(w, "/exports/x-free", "keeper")["id"] == "x-free"
    for tail in ("download", "manifest"):
        assert c.get(f"{API}/exports/x-free/{tail}", headers=as_user("keeper")).status_code == 403, "the file itself needs the right to export"
    assert _json(w, "/exports", "single")["jobs"] == [] and c.get(f"{API}/exports/x-free", headers=as_user("single")).status_code == 403
    assert {j["id"] for j in _json(w, "/exports", "shut")["jobs"]} == {"x-shut"}, "a recorder choice that closes the recordings closes other people's copies, as before"
