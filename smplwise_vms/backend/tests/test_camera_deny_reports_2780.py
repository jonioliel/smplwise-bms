"""CAMERA-DENY-REPORTS-2780: the pages of the whole installation follow a deny on a camera.

A deny on one camera and a recorder choice that closes it count the same on every page whose permission is held over the installation: the
camera is not named, a list says that there is one more, and a save by somebody who was not shown the camera leaves it as it was. Whoever
has neither - and a system administrator always - reads what he always read.

The world is the one of test_page_access_sweep_2770 (cam3 is `CLOSEDCAM` on a second recorder). The people:
  apart    every permission; a deny of every permission on cam3
  custom   every permission by a custom role; a deny of the site administrator's role on cam3
  boss     a site administrator of the installation; the same deny
  watch    every permission; a deny of the viewer's role on cam3 (his camera list does not have it)
  live     every permission; a deny of live video alone on cam3 (his camera list has it)
  root     a system administrator; a deny on cam3
  shut     every permission; his recorder choice closes the second recorder
  free     every permission and nothing that narrows it"""
from __future__ import annotations

import json
from html import escape
from typing import Any

import pytest
from conftest import as_user
from test_page_access_sweep_2770 import API, CAM_NAME, CLOSED, REC_NAME, _apart, _json, _read, _row, own  # noqa: F401 - `own` is a fixture
from test_rbac_camera_scope import _binding, _settings

from smplwise.db import Database, now_iso, set_setting
from smplwise.services import site_handover as handover
from smplwise.services import site_handover_pdf as hpdf

DENIED = ("apart", "custom", "boss", "watch")
WHOLE = ("free", "joni", "root", "live")
GENERIC = {"he": "מצלמה", "en": "Camera"}


@pytest.fixture()
def w(own) -> dict[str, Any]:  # noqa: F811
    _apart(own)
    s, cam = own["settings"], own["cams"]["cam3"]
    with Database(s.db_path).connection() as conn:
        _role(conn, "liveonly", "video.live")
    for user, role, denied in (("custom", "allp", "site_admin"), ("boss", "site_admin", "site_admin"), ("watch", "allp", "viewer"), ("root", "system_admin", "system_admin"), ("live", "allp", "liveonly")):
        own["c"].get(f"{API}/me", headers=as_user(user))
        _binding(s, user, role, "installation", "*")
        _binding(s, user, denied, "camera", cam, effect="deny")
    return own


def _role(conn: Any, rid: str, *permissions: str) -> None:
    _row(conn, "custom_roles", id=rid, name_he=rid, permissions_json=json.dumps(permissions), created_at=now_iso(), updated_at=now_iso())


def _text(w: dict[str, Any], url: str, user: str) -> str:
    r = w["c"].get(API + url, headers=as_user(user))
    assert r.status_code == 200, (url, user, r.text[:300])
    return r.text


def _marks(w: dict[str, Any], text: str) -> set[str]:
    return {m for m in (CAM_NAME, w["cams"]["cam3"]) if m in text}


def _one(w: dict[str, Any], sql: str, *args: Any) -> Any:
    with _read(w) as conn:
        r = conn.execute(sql, args).fetchone()
    return None if r is None else r[0]


# ---------------------------------------------------------------- the equipment register

def test_the_register_lists_the_readers_cameras(w):
    c, cam, open_ = w["c"], w["cams"]["cam3"], w["cams"]["cam2"]
    url = f"{API}/equipment-register/camera"
    assert c.put(f"{url}/{cam}", json={"supplier_note": "INV-77"}).status_code == 200
    for u in WHOLE:
        assert cam in {d["device_id"] for d in _json(w, "/equipment-register", u)["devices"]}, u
    for u in DENIED:
        text = _text(w, "/equipment-register", u)
        ids = {d["device_id"] for d in json.loads(text)["devices"]}
        assert not _marks(w, text) and "INV-77" not in text and {open_, w["main"], CLOSED} <= ids, (u, "the camera alone is left out, its recorder is not closed to him")
    for u in ("apart", "custom", "watch"):
        r = c.put(f"{url}/{cam}", json={"supplier_note": "x"}, headers=as_user(u))
        assert r.status_code == 403 and r.json()["code"] == "forbidden" and CAM_NAME not in r.text, (u, r.text)
        assert c.put(f"{url}/{open_}", json={"supplier_note": u}, headers=as_user(u)).status_code == 200
    assert _one(w, "SELECT supplier_note FROM equipment_register WHERE device_id = ?", cam) == "INV-77"


# ---------------------------------------------------------------- the hand-over document

@pytest.fixture()
def paper(w, monkeypatch):
    """What the render child is given, and which cameras were asked for a picture (no device answers)."""
    from smplwise.routers import cameras as cam_router

    got: dict[str, Any] = {"asked": []}

    def no_device(_settings: Any, cam: Any, _rs: Any, _manual: bool) -> bytes:
        got["asked"].append(cam["id"])
        raise OSError("no device in the tests")

    def fake(model: dict[str, Any], pictures: dict[str, bytes]) -> bytes:
        got["model"], got["pictures"] = model, pictures
        return b"%PDF-1.4 fake"

    monkeypatch.setattr(cam_router, "_fetch_snapshot", no_device)
    with Database(w["settings"].db_path).connection() as conn:
        set_setting(conn, "handover.snapshot_budget_s", "120")  # a slow machine still asks every camera
        conn.execute("UPDATE notifications SET body = ? WHERE id = 'n-cam'", (f"{CAM_NAME} לא מקליטה",))  # an English document gives a fault its own title and keeps the stored body
    hpdf.set_renderer(fake)
    yield got
    hpdf.set_renderer(None)


def _document(w: dict[str, Any], paper: dict[str, Any], user: str, lang: str) -> tuple[dict[str, Any], str]:
    paper["asked"].clear()
    r = w["c"].get(f"{API}/reports/handover.pdf?lang={lang}", headers=as_user(user))
    assert r.status_code == 200, (user, r.text[:300])
    return paper["model"], handover.html_of(paper["model"])


COUNTS = ("recorders", "cameras", "online", "offline", "unknown", "disabled")


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_hand_over_document_says_that_it_is_partial(w, paper, lang):
    c, cam = w["c"], w["cams"]["cam3"]
    assert c.put(f"{API}/equipment-register/camera/{cam}", json={"supplier_note": "INV-77"}).status_code == 200
    say = handover.LABELS[lang]["partial"]
    whole, html = _document(w, paper, "free", lang)
    flat = json.dumps(whole, ensure_ascii=False)
    assert "partial" not in whole and escape(say) not in html, "a whole document says nothing"
    assert CAM_NAME in flat and any(CAM_NAME in json.dumps(i, ensure_ascii=False) for i in whole["issues"]) and any(r["device_id"] == cam for r in whole["register"]) and cam in paper["asked"]
    root, html = _document(w, paper, "root", lang)
    assert "partial" not in root and escape(say) not in html and [(x["id"], x["name"]) for x in root["cameras"]] == [(x["id"], x["name"]) for x in whole["cameras"]]
    for u in DENIED:
        model, html = _document(w, paper, u, lang)
        assert model["partial"] is True and html.count(escape(say)) == 1, u
        flat = json.dumps(model, ensure_ascii=False)
        assert not _marks(w, flat) and not _marks(w, html) and "INV-77" not in flat, u
        assert cam not in paper["asked"] and w["cams"]["cam2"] in paper["asked"], "no picture is fetched either"
        assert [x["id"] for x in model["cameras"]] == [x["id"] for x in whole["cameras"] if x["id"] != cam]
        assert {k: model["counts"][k] for k in COUNTS} == {k: whole["counts"][k] for k in COUNTS}, "the counts are the installation's, and the sentence says so"
        assert model["readiness"]["score"] == whole["readiness"]["score"] and model["recorders"] == whole["recorders"]
    with _read(w) as conn:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = ? AND decision = 'allowed' ORDER BY id", (handover.PDF_ACTION,)).fetchall()]
    assert [r.get("hidden_cameras") for r in rows] == [None, None, 1, 1, 1, 1], "the log says how many were left out, never which"


def test_both_engines_print_the_sentence(w, paper):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import site_handover_engine as eng

    say = " ".join(handover.LABELS["en"]["partial"].split())
    for u, times in (("free", 0), ("boss", 1)):
        model, _html = _document(w, paper, u, "en")
        pages = pymupdf.open(stream=eng.render_fpdf2(model, {}), filetype="pdf")
        assert " ".join(" ".join(p.get_text() for p in pages).split()).count(say) == times, u


def test_a_deny_of_live_video_alone_leaves_out_the_picture_alone(w, paper):
    model, html = _document(w, paper, "live", "he")
    assert "partial" not in model and escape(handover.LABELS["he"]["partial"]) not in html
    assert next(x for x in model["cameras"] if x["id"] == w["cams"]["cam3"])["snapshot"] == {"state": "not_permitted"} and w["cams"]["cam3"] not in paper["asked"]


def test_the_summary_counts_the_installation_and_lists_the_readers_part(w, paper):
    free, root = _json(w, "/reports/handover", "free"), _json(w, "/reports/handover", "root")
    assert "partial" not in free and "partial" not in root and free["equipment"] == root["equipment"]
    for u in DENIED:
        got = _json(w, "/reports/handover", u)
        assert got["partial"] is True and got["counts"] == free["counts"] and got["readiness"] == free["readiness"], u
        assert got["equipment"]["devices"] == free["equipment"]["devices"] - 1 == len(_json(w, "/equipment-register", u)["devices"])
        assert got["issues"] == _document(w, paper, u, "he")[0]["counts"]["issues"] < free["issues"], "the number of the document's own list"


# ---------------------------------------------------------------- alarm rules

def _rules(w: dict[str, Any]) -> dict[str, list[str]]:
    with _read(w) as conn:
        return {r["id"]: json.loads(r["scope_json"]).get("camera_ids") for r in conn.execute("SELECT id, scope_json FROM rules").fetchall()}


def _rule(w: dict[str, Any], rid: str, cameras: list[str]) -> None:
    with Database(w["settings"].db_path).connection() as conn:
        _row(conn, "rules", id=rid, name=rid, trigger_json='{"types": ["motion"], "sources": [], "severity_min": "info"}', scope_json=json.dumps({"camera_ids": cameras, "floor_ids": [w["floor2"]]}),
             window_json='{"days": [], "from": null, "to": null}', actions_json='[{"kind": "notify", "message": ""}]', created_at=now_iso(), updated_at=now_iso())


def _patch(w: dict[str, Any], rid: str, user: str, cameras: list[str]) -> Any:
    now = _json(w, f"/rules/{rid}", user)
    body = {k: now[k] for k in ("name", "description", "enabled", "owner", "trigger", "window", "cooldown_s", "actions", "revision")}
    return w["c"].patch(f"{API}/rules/{rid}", json={**body, "scope": {**now["scope"], "camera_ids": cameras}, "shown": {k: now["scope"].get(k, []) for k in ("camera_ids", "entity_ids")}}, headers=as_user(user))


def test_a_rule_says_that_it_covers_one_more_camera(w):
    shut, open_ = w["cams"]["cam3"], w["cams"]["cam2"]
    _rule(w, "rboth", [open_, shut])
    for u in WHOLE:
        rules = {r["id"]: r for r in _json(w, "/rules", u)["rules"]}
        assert rules["rboth"]["scope"]["camera_ids"] == [open_, shut] and rules["rshut"]["scope"] == {"camera_ids": [shut]}, u
        assert not any("hidden_cameras" in r for r in rules.values()), "nothing is added to the answer of a person who sees every camera"
    for u in (*DENIED, "shut"):
        text = _text(w, "/rules", u)
        rules = {r["id"]: r for r in json.loads(text)["rules"]}
        assert not _marks(w, text), u
        assert {i: (rules[i]["scope"].get("camera_ids"), rules[i].get("hidden_cameras")) for i in ("rboth", "rshut", "r1")} == {"rboth": ([open_], 1), "rshut": ([], 1), "r1": (None, None)}, u
        one = _text(w, "/rules/rboth", u)
        assert not _marks(w, one) and json.loads(one)["hidden_cameras"] == 1, u


def test_a_save_of_a_rule_keeps_the_camera_the_person_was_not_shown(w):
    c, shut, open_, more = w["c"], w["cams"]["cam3"], w["cams"]["cam2"], w["cams"]["cam_free"]
    _rule(w, "rboth", [shut, open_])
    _rule(w, "ropen", [open_])
    for u in (*DENIED, "shut"):
        r = _patch(w, "rboth", u, [open_])
        assert r.status_code == 200 and r.json()["hidden_cameras"] == 1 and not _marks(w, r.text), (u, r.text)
        assert _rules(w)["rboth"] == [shut, open_], "nothing changed, not even the order"
        assert _patch(w, "rboth", u, [open_, more]).status_code == 200 and set(_rules(w)["rboth"]) == {shut, open_, more}
        assert _patch(w, "rboth", u, []).status_code == 200 and _rules(w)["rboth"] == [shut], "never an empty scope, which would mean the whole site"
        assert _patch(w, "rboth", u, [open_, shut]).status_code == 200 and set(_rules(w)["rboth"]) == {shut, open_}, "an editor that was open before the deny still saves"
        before = _rules(w)
        r = _patch(w, "ropen", u, [open_, shut])
        assert r.status_code == 403 and CAM_NAME not in r.text, (u, r.text)
        r = c.post(f"{API}/rules", json={"name": "חדש", "scope": {"camera_ids": [shut]}}, headers=as_user(u))
        assert r.status_code == 403 and CAM_NAME not in r.text, (u, r.text)
        assert _rules(w) == before
        assert _patch(w, "rboth", "free", [shut, open_]).status_code == 200
    r = _patch(w, "rboth", "free", [open_])
    assert r.status_code == 200 and _rules(w)["rboth"] == [open_] and "hidden_cameras" not in r.json(), "a person who sees the camera takes it out"


def test_an_editor_that_was_not_shown_a_camera_never_takes_it_out(w):
    """RULES-DEVICES-2830: the camera was closed when the editor opened and is open when it saves."""
    shut, open_ = w["cams"]["cam3"], w["cams"]["cam2"]
    for rid, cameras in (("rboth", [shut, open_]), ("ronly", [shut])):
        _rule(w, rid, cameras)
        sent = [c for c in cameras if c != shut]
        for shown in ({"shown": {"camera_ids": sent, "entity_ids": []}}, {}):
            r = w["c"].patch(f"{API}/rules/{rid}", json={"name": rid, "revision": 1, "scope": {"camera_ids": sent}, **shown}, headers=as_user("free"))
            assert (r.status_code, r.json().get("code")) == (409, "stale_revision") and shut not in r.text, r.text
            assert _rules(w)[rid] == cameras


def test_the_dry_run_of_a_stored_rule_covers_what_the_rule_covers(w):
    now = now_iso()
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE events SET occurred_at = ?", (now,))
    rule = {"name": "x", "trigger": {"types": []}, "scope": {"camera_ids": []}, "window": {}, "cooldown_s": 0, "actions": []}
    fired = {}
    for u, cameras in (("free", [w["cams"]["cam3"]]), ("boss", []), ("shut", [])):
        r = w["c"].post(f"{API}/rules/dry-run", json={"rule_id": "rshut", "rule": {**rule, "scope": {"camera_ids": cameras}}, "hours": 24}, headers=as_user(u))
        assert r.status_code == 200, r.text
        fired[u] = {x["event_id"] for x in r.json()["would_fire"]}
    assert fired == {"free": {"e3"}, "boss": set(), "shut": set()}, "the edited rule still means its own camera, not every camera"


# ---------------------------------------------------------------- the settings of the emergency page

def test_the_emergency_settings_keep_a_camera_the_person_was_not_shown(w):
    from smplwise.services.emergency import access as ea

    c, shut, open_, more = w["c"], w["cams"]["cam3"], w["cams"]["cam2"], w["cams"]["cam_free"]

    def put(user: str, ids: list[str]) -> Any:
        return c.put(f"{API}/emergency-readiness/config", json={"cameras": ids}, headers=as_user(user))

    def stored() -> set[str]:
        return set(json.loads(_one(w, "SELECT value FROM settings WHERE key = ?", ea.CAMERAS_KEY)))

    with Database(w["settings"].db_path).connection() as conn:
        set_setting(conn, ea.FEATURE_KEY, "true")
    assert put("free", [shut, open_]).status_code == 200
    for u in WHOLE:
        got = _json(w, "/emergency-readiness/config", u)["cameras"]
        assert set(got["selected"]) == {shut, open_} and shut in {x["id"] for x in got["choices"]} and "hidden" not in got, u
    for u in (*DENIED, "shut"):
        text = _text(w, "/emergency-readiness/config", u)
        got = json.loads(text)["cameras"]
        assert not _marks(w, text) and got["selected"] == [open_] and got["hidden"] == 1 and open_ in {x["id"] for x in got["choices"]}, u
        r = put(u, [more])
        assert r.status_code == 200 and not _marks(w, r.text) and stored() == {shut, more}, (u, r.text)
        assert put(u, []).status_code == 200 and stored() == {shut}, u
        assert put(u, [shut]).status_code == 404 and stored() == {shut}, u
        assert put("free", [shut, open_]).status_code == 200
    assert put("free", [open_]).status_code == 200 and stored() == {open_}
    assert "hidden" not in _json(w, "/emergency-readiness/config", "boss")["cameras"], "nothing is hidden when no closed camera is chosen"


# ---------------------------------------------------------------- sharing a room

def test_the_preview_of_a_shared_room_lists_the_camera_without_its_name(tmp_path):
    from test_shared_spaces import _world as shared_world

    s = _settings(tmp_path)
    r = shared_world(s)
    c, cams, url, body = r["c"], r["cams"], f"{API}/zones/{r['hall']}/share/preview", {"floor_id": r["f3"]}
    with Database(s.db_path).connection() as conn:
        conn.execute("UPDATE cameras SET alias = ? WHERE id = ?", (CAM_NAME, cams["camD"]))
    with Database(s.db_path).connection() as conn:
        _role(conn, "mapedit", "map.edit")
    for u, role, denied in (("gal", "editor", "viewer"), ("noa", "editor", "editor"), ("ela", "editor", None), ("dan", "editor", "mapedit"), ("root", "system_admin", "viewer")):
        c.get(f"{API}/me", headers=as_user(u))
        _binding(s, u, role, "installation", "*")
        if denied:
            _binding(s, u, denied, "camera", cams["camD"], effect="deny")
    whole = c.post(url, json=body).json()
    mine = r["anchors"]["camD"]
    assert next(a for a in whole["anchors"] if a["anchor_id"] == mine)["name"] == CAM_NAME
    for u in ("ela", "root", "dan"):
        assert c.post(url, json=body, headers=as_user(u)).json() == whole, (u, "the camera is in his camera list")
    for u in ("gal", "noa"):
        got = c.post(url, json=body, headers=as_user(u))
        assert got.status_code == 200 and CAM_NAME not in got.text and cams["camD"] not in got.text, (u, got.text)
        rows = {a["anchor_id"]: a for a in got.json()["anchors"]}
        assert rows[mine]["name"] == GENERIC["he"] and rows[mine]["action"] == "member" and rows[mine]["resource_id"] == "", "the line stays: a camera moves with the room"
        assert {k: v for k, v in rows.items() if k != mine} == {a["anchor_id"]: a for a in whole["anchors"] if a["anchor_id"] != mine}
        assert len(got.json()["members"]) == len(whole["members"]) and {"resource_type": "camera", "resource_id": cams["camH"]} in got.json()["members"]


# ---------------------------------------------------------------- the action log

def _log(w: dict[str, Any]) -> list[int]:
    cams, now = w["cams"], now_iso()
    rows = [
        ("camera.update", "camera", cams["cam3"], {"alias": "OLDNAME", "channel": "remote"}, None),
        ("session.end", "playback_session", "s1", {"camera_id": cams["cam3"], "camera": CAM_NAME, "seconds": 5}, None),
        ("view.update", "saved_view", "vshared", {"cameras": [cams["cam2"], cams["cam3"]], "note": f"נוספה {CAM_NAME}", "size": {"w": 2}}, None),
        ("export.done", "export_job", "x-free", {"items": [{"camera": cams["cam3"], "label": "OLDNAME"}, {"camera": cams["cam2"], "label": "cam2"}]}, None),
        ("event.ack", "event", "e9", None, ("camera", cams["cam3"])),
        ("recorder.update", "recorder", CLOSED, {"name": REC_NAME}, None),
        ("stream.sync", "stream", f"smplwise_{CLOSED}_ch21_sub", None, None),
        ("stream.open", "stream", f"smplwise_{CLOSED}_ch2_main", None, None),
        ("camera.update", "camera", cams["cam2"], {"alias": "cam2", "count": 3}, None),
        ("camera.delete", "camera", "0123456789abcdef", {"alias": "GONE"}, None),
        ("rule.update", "rule", "r1", {"changed": ["name"]}, ("installation", "*")),
    ]
    with Database(w["settings"].db_path).connection() as conn:
        for action, kind, rid, details, scope in rows:
            _row(conn, "audit_log", at=now, actor_user_id="dev-free", actor_username="free", action=f"t2780.{action}", resource_type=kind, resource_id=rid, decision="allowed", request_id="q1",
                 details_json=json.dumps(details, ensure_ascii=False) if details else None, scope_type=scope[0] if scope else None, scope_id=scope[1] if scope else None)
        return [r[0] for r in conn.execute("SELECT id FROM audit_log WHERE action LIKE 't2780.%' ORDER BY id DESC").fetchall()]


def test_the_action_log_keeps_every_row_and_names_no_closed_camera(w):
    ids, url = _log(w), "/audit?prefix=t2780.&limit=100"
    whole = _json(w, url, "free")["rows"]
    assert [r["id"] for r in whole] == ids and [r["id"] for r in _json(w, url, "joni")["rows"]] == ids
    assert whole == _json(w, url, "root")["rows"] == _json(w, url, "full")["rows"] == _json(w, url, "norec")["rows"], "a choice of pages alone closes no camera"
    assert whole[-1]["details"] == {"alias": "OLDNAME", "channel": "remote"} and whole[-1]["resource_id"] == w["cams"]["cam3"]
    for u in ("apart", "custom", "watch", "shut"):
        text = _text(w, url, u)
        rows = json.loads(text)["rows"]
        assert [r["id"] for r in rows] == ids and not _marks(w, text) and "OLDNAME" not in text, u
        assert (REC_NAME in text) is (u != "shut") and (f'"{CLOSED}"' in text) is (u != "shut") and (f"smplwise_{CLOSED}_ch21_sub" in text) is (u != "shut"), (u, "the recorder follows the recorder choice alone")
        got = {r["action"].removeprefix("t2780.") + ("" if i != len(rows) - 1 else ".closed"): r for i, r in enumerate(rows)}
        mine = got["camera.update.closed"]
        assert mine["resource_type"] == "camera" and mine["resource_id"] is None and mine["details"] == {"channel": "remote"}, u
        assert {k: mine[k] for k in ("at", "actor_user_id", "actor_username", "decision", "request_id")} == {k: whole[-1][k] for k in ("at", "actor_user_id", "actor_username", "decision", "request_id")}
        assert got["session.end"]["details"] == {} and got["session.end"]["resource_id"] == "s1", u
        assert got["view.update"]["details"]["cameras"] == [w["cams"]["cam2"]] and got["view.update"]["details"]["size"] == {"w": 2} and "note" not in got["view.update"]["details"], u
        assert got["export.done"]["details"] == {"items": [{"camera": w["cams"]["cam2"], "label": "cam2"}]}, u
        assert got["stream.open"]["resource_id"] is None, (u, "the camera's own stream is the camera")
        assert got["event.ack"]["scope_type"] == "camera" and got["event.ack"]["scope_id"] is None, u
        for same in ("camera.update", "rule.update"):
            assert got[same] == next(r for r in whole if r["id"] == got[same]["id"]), (u, same)
        assert (got["camera.delete"]["resource_id"] is None) is (u == "shut"), "a camera that is gone belongs to no recorder that is open to him"
        for target in (w["cams"]["cam3"], *((CLOSED,) if u == "shut" else ())):
            assert _json(w, f"{url}&resource_id={target}", u)["rows"] == [], (u, "asking for the closed one finds nothing")
        assert _json(w, f"{url}&resource_id={w['cams']['cam2']}", u)["rows"], u
    assert _json(w, f"{url}&resource_id={w['cams']['cam3']}", "free")["rows"]


# ---------------------------------------------------------------- the settings that name cameras

@pytest.mark.parametrize("user", ["apart", "custom", "watch"])
def test_settings_that_name_cameras_keep_what_the_person_was_not_shown(w, user):
    from smplwise.services import camera_image_health as cih
    from smplwise.services import recorder_health as rh
    from smplwise.services import recording_proof as rp

    c, h, shut, open_ = w["c"], as_user(user), w["cams"]["cam3"], w["cams"]["cam2"]
    mode = sorted(rh.CAMERA_MODES)[0]
    cases = (("/camera-image-health/settings", cih.EXCLUDED_KEY, [shut], [open_], lambda conn: cih.load(conn)), ("/recording-proof/settings", rp.EXCLUDED_KEY, [shut], [open_], lambda conn: rp.load(conn)),
             ("/recording-proof/settings", rp.TARGETS_KEY, {shut: 9}, {open_: 12}, lambda conn: rp.load(conn)),
             ("/recorder-health/settings", rh.CAMERA_KEY, {shut: mode}, {open_: mode}, lambda conn: rh.thresholds(conn)))
    for url, key, before, mine, load in cases:
        assert c.put(API + url, json={key: before}).status_code == 200, (url, key)
        assert _marks(w, _text(w, url, "free")) and _marks(w, _text(w, url, "root")), url
        text = _text(w, url, user)
        assert not _marks(w, text) and open_ in text, (url, key)
        r = c.put(API + url, json={key: mine}, headers=h)
        assert r.status_code == 200 and not _marks(w, r.text), (url, key, r.text)
        with _read(w) as conn:
            kept = load(conn)[key]
        assert set(kept) == {shut, open_} and (not isinstance(before, dict) or kept[shut] == before[shut]), (url, key)
    assert not _marks(w, _text(w, "/camera-image-health", user))
    r = c.post(f"{API}/camera-image-health/{shut}/reference", json={"action": "clear"}, headers=h)
    assert r.status_code == 403 and CAM_NAME not in r.text


@pytest.mark.parametrize("user", ["apart", "custom", "watch"])
def test_lists_that_name_cameras_leave_out_the_closed_one(w, user):
    c, h, shut = w["c"], as_user(user), w["cams"]["cam3"]
    whole, mine = _json(w, "/storage/recordings-by-camera", "free"), _text(w, "/storage/recordings-by-camera", user)
    assert len(json.loads(mine)["cameras"]) == len(whole["cameras"]) - 1 and not _marks(w, mine)
    assert {j["id"] for j in _json(w, "/exports", "free")["jobs"]} == {"x-free", "x-shut"} and _json(w, "/exports", user)["jobs"] == [], "other people's copies of that camera"
    for method, url in (("GET", "/exports/x-free"), ("POST", "/exports/x-free/cancel"), ("DELETE", "/exports/x-free")):
        assert c.request(method, API + url, headers=h).status_code == 403, url
    assert _one(w, "SELECT state FROM export_jobs WHERE id = 'x-free'") == "done"
    assert {d["notification_id"] for d in _json(w, "/notify/deliveries", user)["deliveries"]} == {"n-rec", "n-main"}
    assert [m["id"] for m in _json(w, "/occupancy/mappings", "free")["items"]] == [m["id"] for m in _json(w, "/occupancy/mappings", "live")["items"]] == ["zshut"]
    assert _json(w, "/occupancy/mappings", user)["items"] == [] and c.delete(f"{API}/occupancy/mappings/zshut", headers=h).status_code == 403
    r = c.post(f"{API}/occupancy/mappings", json={"recorder_id": CLOSED, "camera_key": CAM_NAME, "frigate_zone": "z", "area_id": "a"}, headers=h)
    assert r.status_code == 403 and [m["id"] for m in _json(w, "/occupancy/mappings", "free")["items"]] == ["zshut"], r.text
    for method, url, body in (("GET", f"/cameras/{shut}/source", None), ("GET", f"/cameras/{shut}/room", None), ("PUT", f"/cameras/{shut}/room", {"area_id": None}), ("PATCH", f"/cameras/{shut}", {"alias": "x"})):
        r = c.request(method, API + url, headers=h, **({"json": body} if body is not None else {}))
        assert r.status_code == 403 and r.json()["code"] == "forbidden" and CAM_NAME not in r.text, (url, r.text)
    assert _one(w, "SELECT alias FROM cameras WHERE id = ?", shut) == CAM_NAME
    assert c.get(f"{API}/cameras/{shut}/room", headers=as_user("root")).status_code == 200, "a system administrator administers every camera"


# ---------------------------------------------------------------- what a deny leaves

@pytest.fixture()
def one_right(w):
    """Every permission, and a deny on cam3 of ONE permission: the camera stays in his camera list."""
    c, s, cam = w["c"], w["settings"], w["cams"]["cam3"]
    from smplwise.services.emergency import access as ea

    with Database(s.db_path).connection() as conn:
        set_setting(conn, ea.FEATURE_KEY, "true")
        for user, permission in (("noedit", "system.configure"), ("noreport", "reports.handover"), ("nomanage", "emergency.manage")):
            _role(conn, f"only-{user}", permission)
    for user in ("noedit", "noreport", "nomanage"):
        c.get(f"{API}/me", headers=as_user(user))
        _binding(s, user, "allp", "installation", "*")
        _binding(s, user, f"only-{user}", "camera", cam, effect="deny")
    assert c.put(f"{API}/emergency-readiness/config", json={"cameras": [cam]}).status_code == 200
    return w


def test_a_deny_of_one_permission_leaves_the_pages_of_the_others(one_right):
    w = one_right
    c, cam = w["c"], w["cams"]["cam3"]
    _log(w)
    log = "/audit?prefix=t2780.&limit=100"
    pages = {"/equipment-register", "/rules", "/emergency-readiness/config", "/camera-image-health", "/camera-image-health/settings", "/recording-proof/settings", "/recorder-health/settings",
             "/storage/recordings-by-camera", "/notify/deliveries", log}
    away = {"noedit": {"/camera-image-health/settings", "/recording-proof/settings", "/recorder-health/settings", "/storage/recordings-by-camera"}, "noreport": set(), "nomanage": set(), "live": set()}
    for u, lost in away.items():
        for url in sorted(pages):
            assert _marks(w, _text(w, url, "free")), url
            assert (not _marks(w, _text(w, url, u))) is (url in lost), (u, url)
    for u in ("noreport", "nomanage", "live"):
        assert _json(w, log, u) == _json(w, log, "free") and _json(w, "/equipment-register", u) == _json(w, "/equipment-register", "free"), u
        for tail in ("source", "room"):
            assert c.get(f"{API}/cameras/{cam}/{tail}", headers=as_user(u)).status_code == c.get(f"{API}/cameras/{cam}/{tail}", headers=as_user("free")).status_code, (u, tail)
        r = c.put(f"{API}/emergency-readiness/config", json={"cameras": [cam, w["cams"]["cam2"]]}, headers=as_user(u))
        assert r.status_code == 200 and "hidden" not in r.json()["cameras"], (u, r.text)


def test_the_register_is_read_with_either_permission_and_written_with_its_own(one_right, paper):
    w = one_right
    c, cam, open_ = w["c"], w["cams"]["cam3"], w["cams"]["cam2"]
    for x in (cam, open_):
        assert c.put(f"{API}/equipment-register/camera/{x}", json={"supplier_note": "INV-77", "serial": f"SN-{x[:6]}"}).status_code == 200
    rows = {d["device_id"]: d for d in _json(w, "/equipment-register", "noedit")["devices"]}
    assert rows[cam]["supplier_note"] == "INV-77" and rows[cam]["serial"] is None and rows[open_]["serial"] == f"SN-{open_[:6]}", "a serial is shown to whoever may edit that camera's row"
    assert c.put(f"{API}/equipment-register/camera/{cam}", json={"supplier_note": "x"}, headers=as_user("noedit")).status_code == 403
    assert c.put(f"{API}/equipment-register/camera/{cam}", json={"supplier_note": "INV-78"}, headers=as_user("noreport")).status_code == 200
    whole = _document(w, paper, "free", "he")[0]
    assert _document(w, paper, "noedit", "he")[0]["cameras"] == whole["cameras"] and "partial" not in _json(w, "/reports/handover", "noedit")
    model, _html = _document(w, paper, "noreport", "he")
    assert model["partial"] is True and cam not in {x["id"] for x in model["cameras"]}
    got = _json(w, "/reports/handover", "noreport")
    assert got["partial"] is True and got["equipment"] == _json(w, "/reports/handover", "free")["equipment"], "the register is whole, the document is not"


def test_an_open_camera_keeps_a_name_that_a_closed_one_shares(w, paper):
    """The name of an open camera is its own: neither a longer name nor the very same one takes a row or an issue about it away."""
    from smplwise.services.closed_names import ClosedNames

    cams, now, longer = w["cams"], now_iso(), f"{CAM_NAME} 2"
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE cameras SET alias = ? WHERE id = ?", (longer, cams["cam2"]))
        _row(conn, "notifications", id="n-open", source="rules", category="system", severity="alert", subject_kind="camera", subject_id=cams["cam2"], title=longer, dedupe_key="n-open", first_at=now,
             last_at=now, origin_json=json.dumps({"camera_id": cams["cam2"]}), created_at=now)
        for cid, details in ((cams["cam2"], {"alias": longer, "note": f"{longer} הוזזה"}), (cams["cam_free"], {"alias": CAM_NAME}), (cams["cam3"], {"alias": CAM_NAME}), (None, {"note": f"{longer}, {CAM_NAME}", "n": 1})):
            _row(conn, "audit_log", at=now, action="t2781.x", resource_type="camera" if cid else "note", resource_id=cid, decision="allowed", details_json=json.dumps(details, ensure_ascii=False))
    url = "/audit?prefix=t2781.&limit=10"
    for u in ("apart", "watch"):
        mixed, closed, _same, mine = _json(w, url, u)["rows"]
        assert mine["resource_id"] == cams["cam2"] and mine["details"] == {"alias": longer, "note": f"{longer} הוזזה"}, u
        assert closed["resource_id"] is None and closed["details"] == {} and mixed["details"] == {"n": 1}, u
        issues = json.dumps(_document(w, paper, u, "he")[0]["issues"], ensure_ascii=False)
        assert longer in issues and CAM_NAME not in issues.replace(longer, ""), u
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE cameras SET alias = ? WHERE id = ?", (CAM_NAME, cams["cam_free"]))
        same = ClosedNames(conn, {cams["cam3"]})
        assert not same.said_in(CAM_NAME) and not same.said_in(longer) and same.said_in(cams["cam3"]) and same.is_source(cams["cam3"])
    _mixed, closed, twin, _mine = _json(w, url, "apart")["rows"]
    assert twin["resource_id"] == cams["cam_free"] and twin["details"] == {"alias": CAM_NAME}, "two cameras of one name: the open one keeps its row"
    assert closed["resource_id"] is None and closed["details"] == {}, "the closed one is known by its id"


def test_a_group_and_a_floor_carry_the_deny_and_an_ended_one_does_not(w):
    """A deny reaches a person through his group and through the camera's floor, building or site; when it ends, so does its effect."""
    c, s, cam = w["c"], w["settings"], w["cams"]["cam3"]
    for u in ("floor", "group", "ended"):
        c.get(f"{API}/me", headers=as_user(u))
        _binding(s, u, "allp", "installation", "*")
    _binding(s, "floor", "allp", "floor", w["floor3"], effect="deny")
    ended = _binding(s, "ended", "allp", "camera", cam, effect="deny")
    in_group = _binding(s, "group", "allp", "camera", cam, effect="deny")
    with Database(s.db_path).connection() as conn:
        conn.execute("UPDATE bindings SET expires_at = '2020-01-01T00:00:00Z' WHERE id = ?", (ended,))
        _row(conn, "groups", id="g1", name="צוות", created_at=now_iso())
        _row(conn, "group_members", group_id="g1", user_id="dev-group")
        conn.execute("UPDATE bindings SET subject_kind = 'group', subject_id = 'g1' WHERE id = ?", (in_group,))
    for u, hidden in (("floor", True), ("group", True), ("ended", False)):
        for url in ("/equipment-register", "/rules"):
            assert bool(_marks(w, _text(w, url, u))) is not hidden, (u, url)
