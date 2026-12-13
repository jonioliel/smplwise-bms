"""SHIFT-HANDOVER-2640: the shift handover (routes, permissions, rules, audit) and the summary additions it needs (live incidents section,
the reader's language).

Negative first: switch off = uniform 404 on every route before any permission check; no `reports.shift` = audited 403; the free text
needs `reports.shift` at the installation (a holder bound to floors gets the periods only); the settings need `system.configure`; the
author never acknowledges their own handover; a handover written meanwhile refuses the stale form; one handover a minute per author;
every previous item is handed on or closed; bad input = 422. Then the flow: write, pending per reader, acknowledge once, history newest
first, draft carried from the latest handover, the server's start choices, prune, and the audit rows (once per user and window / handover).
Fakes only: no Home Assistant, device or network."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import shift_handover as svc
from smplwise.services import shift_summary
from smplwise.services import shift_text as tx

API = "/api/v1"
UTC = dt.timezone.utc
NOW = dt.datetime(2026, 10, 12, 12, 0, tzinfo=UTC).timestamp()  # 15:00 in Asia/Jerusalem
SWITCH = "reports.shift.enabled"


def iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(ts, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


@pytest.fixture()
def w(settings, monkeypatch):
    from smplwise.routers import shift_handover as router
    from smplwise.routers import shift_summary as summary_router

    clock = {"now": NOW}
    monkeypatch.setattr(router, "now_ts", lambda: clock["now"])
    monkeypatch.setattr(summary_router, "now_ts", lambda: clock["now"])
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    for user, role in (("olga", "operator"), ("ben", "operator"), ("vic", "viewer")):
        bind(c, settings, user, role, "installation", "*")
    return {"c": c, "db": Database(settings.db_path), "settings": settings, "clock": clock}


def turn_on(w, on: bool = True, key: str = SWITCH) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, "true" if on else "false"))


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def current(w, user: str | None = None) -> dict:
    r = w["c"].get(f"{API}/shift-handovers/current", headers=h(user))
    assert r.status_code == 200, r.text
    return r.json()


def write(w, user: str = "olga", *, start: str = "8h", notes: str = "", items: list[str] | None = None, closed: list[str] | None = None,
          previous: str | None | bool = True, expect: int = 201) -> dict:
    """End a shift as `user`; `previous=True` takes the draft's previous_id (the form's own value)."""
    prev = current(w, user)["draft"]["previous_id"] if previous is True else previous
    body = {"start": start, "notes": notes, "items": items or [], "closed": closed or [], "previous_id": prev}
    r = w["c"].post(f"{API}/shift-handovers", json=body, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def audit_rows(w, action: str) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        rows = conn.execute("SELECT actor_user_id, decision, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,)).fetchall()
    return [{"actor": r[0], "decision": r[1], "resource": r[2], "details": json.loads(r[3] or "{}")} for r in rows]


ROUTES = [("get", "/shift-handovers/current", None), ("get", "/shift-handovers", None), ("get", "/shift-handovers/x", None),
          ("post", "/shift-handovers", {"start": "8h"}), ("post", "/shift-handovers/x/read", None)]


# ---------------------------------------------------------------- negative first

@pytest.mark.parametrize("user", [None, "olga", "vic", "nobody"])
def test_switch_off_is_a_uniform_404_on_every_route(w, user):
    for method, path, body in ROUTES:
        r = getattr(w["c"], method)(f"{API}{path}", headers=h(user), **({"json": body} if body is not None else {}))
        assert r.status_code == 404, (method, path, r.text)
    assert w["c"].get(f"{API}/shift-handovers/pending", headers=h(user)).json() == {"enabled": False, "pending": False, "latest_id": None}


def test_no_reports_shift_is_an_audited_403_on_every_route(w):
    turn_on(w)
    for method, path, body in (*ROUTES, ("get", "/shift-handovers/pending", None)):
        r = getattr(w["c"], method)(f"{API}{path}", headers=h("vic"), **({"json": body} if body is not None else {}))
        assert r.status_code == 403, (method, path, r.text)
    denied = [r for r in audit_rows(w, "reports.shift") if r["decision"] == "denied"]
    assert len(denied) == 6
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM shift_handovers").fetchone()[0] == 0


def test_a_holder_bound_to_floors_gets_the_periods_never_the_free_text(w):
    """Review M1: the notes and items speak of the whole site - reading or writing them needs `reports.shift` at the installation."""
    turn_on(w)
    ids = seed_tree(w["c"])
    bind(w["c"], w["settings"], "flo", "operator", "floor", ids["floor2"])
    cur = current(w, "flo")
    assert cur["access"] == "scoped" and cur["latest"] is None and cur["previous"] is None and cur["pending"] is False
    hand = write(w, "olga", notes="קוד האזעקה בכספת בקומה 1", items=["ביקור בקומה 1 ב־22:00"])["handover"]
    w["clock"]["now"] += 600
    cur = current(w, "flo")
    assert cur["access"] == "scoped" and cur["latest"] is None and cur["pending"] is False
    assert cur["previous"] == {**hand["window"], "summary_available": True}  # the previous shift's period for the own tiles: times only
    assert cur["draft"] == {"from": hand["created_at"], "source": "last_handover", "default_hours": 12, "items": [], "previous_id": None}
    assert "כספת" not in json.dumps(cur, ensure_ascii=False) and "ביקור" not in json.dumps(cur, ensure_ascii=False)
    assert w["c"].get(f"{API}/shift-handovers/pending", headers=h("flo")).json() == {"enabled": True, "pending": False, "latest_id": None}
    before = len([r for r in audit_rows(w, "reports.shift") if r["decision"] == "denied"])
    for method, path, body in (("get", "/shift-handovers", None), ("get", f"/shift-handovers/{hand['id']}", None),
                               ("post", "/shift-handovers", {"start": "since_last", "previous_id": hand["id"]}),
                               ("post", f"/shift-handovers/{hand['id']}/read", None)):
        r = getattr(w["c"], method)(f"{API}{path}", headers=h("flo"), **({"json": body} if body is not None else {}))
        assert r.status_code == 403, (method, path, r.text)
    assert len([r for r in audit_rows(w, "reports.shift") if r["decision"] == "denied"]) == before + 4
    assert w["c"].get(f"{API}/reports/shift?range=24h", headers=h("flo")).status_code == 200  # the own tiles stay
    assert current(w, "ben")["access"] == "site" and current(w, "ben")["latest"]["reads"] == []  # nothing was acknowledged for others


def test_settings_need_system_configure_on_the_installation_and_are_audited(w):
    c = w["c"]
    for method, body in (("get", None), ("put", {"default_hours": 8})):
        r = getattr(c, method)(f"{API}/shift-handovers/settings", headers=h("olga"), **({"json": body} if body else {}))
        assert r.status_code == 403
    got = c.get(f"{API}/shift-handovers/settings").json()
    assert got == {"values": {"enabled": False, "default_hours": 12, "keep_days": 365},
                   "ranges": {"hours": [8, 12, 24], "keep_days": {"default": 365, "min": 30, "max": 1095}}}
    r = c.put(f"{API}/shift-handovers/settings", json={"enabled": True, "default_hours": 8, "keep_days": 90})
    assert r.status_code == 200 and r.json()["values"] == {"enabled": True, "default_hours": 8, "keep_days": 90}
    assert c.get(f"{API}/reports/shift/status").json()["enabled"] is True  # the one switch of CR-SHIFT114
    rows = audit_rows(w, "shift.handover.settings")
    assert len(rows) == 1 and rows[0]["details"] == {"changed": ["default_hours", "enabled", "keep_days"], "enabled": True}
    for bad in ({"default_hours": 10}, {"keep_days": 10}, {"keep_days": 5000}, {"default_hours": True}, {"colour": "red"}, {"enabled": "yes"}):
        assert c.put(f"{API}/shift-handovers/settings", json=bad).status_code == 422, bad
    assert c.put(f"{API}/shift-handovers/settings", json={"enabled": False}).json()["values"]["enabled"] is False
    assert c.get(f"{API}/shift-handovers/current").status_code == 404


def test_a_stored_setting_out_of_range_reads_as_its_default(w):
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?)", (svc.SETTING_KEY, json.dumps({"default_hours": 9, "keep_days": "x"})))
        assert svc.load(conn) == {"enabled": False, "default_hours": 12, "keep_days": 365}
        conn.execute("UPDATE settings SET value = 'not json' WHERE key = ?", (svc.SETTING_KEY,))
        assert svc.load(conn)["default_hours"] == 12


# ---------------------------------------------------------------- the flow

def test_write_pending_acknowledge_once_and_never_the_author(w):
    turn_on(w)
    c = w["c"]
    assert current(w, "olga")["latest"] is None and current(w, "olga")["pending"] is False
    got = write(w, "olga", notes="  המשמרת עברה בשקט.\r\nהדלת בחניון נשארת פתוחה.  ", items=["לבדוק את המצלמה בכניסה"])
    hand = got["handover"]
    assert got["zone"] == "Asia/Jerusalem"
    assert hand["created_at"] == iso(NOW) and hand["window"] == {"from": iso(NOW - 8 * 3600), "to": iso(NOW), "minutes": 480}
    assert current(w, "olga")["previous"] == {**hand["window"], "summary_available": True} and current(w, "olga")["access"] == "site"
    assert hand["notes"] == "המשמרת עברה בשקט.\nהדלת בחניון נשארת פתוחה."
    assert hand["items"] == ["לבדוק את המצלמה בכניסה"] and hand["closed"] == [] and hand["previous_id"] is None
    assert hand["author"]["me"] is True and hand["state"] == "waiting" and hand["can_read"] is False and hand["summary_available"] is True

    pend = lambda u: c.get(f"{API}/shift-handovers/pending", headers=h(u)).json()  # noqa: E731
    assert pend("olga") == {"enabled": True, "pending": False, "latest_id": hand["id"]}
    assert pend("ben") == {"enabled": True, "pending": True, "latest_id": hand["id"]}
    seen = current(w, "ben")
    assert seen["pending"] is True and seen["latest"]["can_read"] is True and seen["latest"]["author"]["me"] is False

    assert c.post(f"{API}/shift-handovers/{hand['id']}/read", headers=h("olga")).status_code == 409  # never the author
    w["clock"]["now"] += 300
    r = c.post(f"{API}/shift-handovers/{hand['id']}/read", headers=h("ben"))
    assert r.status_code == 200
    read = r.json()["handover"]
    assert read["state"] == "read" and read["read_by_me"] is True and read["can_read"] is False
    assert [(m["at"], m["me"]) for m in read["reads"]] == [(iso(NOW + 300), True)]
    assert c.post(f"{API}/shift-handovers/{hand['id']}/read", headers=h("ben")).status_code == 200  # a second press: no-op
    # review M1: pending is per reader - ben's acknowledgement does not clear joni's dot
    assert pend("ben")["pending"] is False and pend("joni")["pending"] is True
    joni = current(w)
    assert joni["pending"] is True and joni["latest"]["can_read"] is True and joni["latest"]["state"] == "waiting"
    assert [(m["name"], m["me"]) for m in joni["latest"]["reads"]] == [("ben", False)]  # the card lists who read it and when
    w["clock"]["now"] += 60
    assert c.post(f"{API}/shift-handovers/{hand['id']}/read").status_code == 200
    assert pend("joni")["pending"] is False
    both = current(w, "olga")["latest"]
    assert both["state"] == "read" and [(m["name"], m["at"]) for m in both["reads"]] == [("ben", iso(NOW + 300)), ("joni", iso(NOW + 360))]
    assert len(audit_rows(w, "shift.handover.read")) == 2
    assert c.get(f"{API}/shift-handovers/nope", headers=h("ben")).status_code == 404
    assert c.post(f"{API}/shift-handovers/nope/read", headers=h("ben")).status_code == 404


def test_the_audit_row_of_a_handover_keeps_counts_never_text(w):
    turn_on(w)
    hand = write(w, "olga", notes="סוד: הקוד של השער", items=["פריט אחד", "פריט שני"])["handover"]
    rows = audit_rows(w, "shift.handover.create")
    assert len(rows) == 1 and rows[0]["resource"] == hand["id"]
    d = rows[0]["details"]
    assert d["minutes"] == 480 and d["notes_chars"] == len("סוד: הקוד של השער") and d["items"] == 2 and d["closed"] == 0
    assert set(d["sections"]) >= {"alarms", "doors", "devices"} and all(isinstance(v, int) for v in d["sections"].values())
    assert "סוד" not in json.dumps(rows[0], ensure_ascii=False) and "פריט" not in json.dumps(rows[0], ensure_ascii=False)


def test_the_draft_starts_at_the_latest_handover_and_carries_its_open_items(w):
    turn_on(w)
    d = current(w)["draft"]
    assert d == {"from": iso(NOW - 12 * 3600), "source": "default", "default_hours": 12, "items": [], "previous_id": None}
    first = write(w, "olga", items=["א", "ב", "ג"])["handover"]
    w["clock"]["now"] += 30  # review L4: the new shift began at the handover even in its first minute (it is simply still empty)
    d = current(w, "ben")["draft"]
    assert d == {"from": first["created_at"], "source": "last_handover", "default_hours": 12, "items": ["א", "ב", "ג"], "previous_id": first["id"]}
    w["clock"]["now"] += 8 * 3600
    assert current(w, "ben")["draft"]["from"] == first["created_at"]
    second = write(w, "ben", start="since_last", items=["ג", "ד"], closed=["א", "ב"])["handover"]
    assert second["items"] == ["ג", "ד"] and second["closed"] == ["א", "ב"] and second["previous_id"] == first["id"]
    assert second["window"]["from"] == first["created_at"]  # the server computed the start (review L7)
    w["clock"]["now"] += 73 * 3600  # review L7: older than the summary's longest window - the 72-hour window, and the answer says so
    d = current(w)["draft"]
    assert d["source"] == "clamped" and d["from"] == iso(w["clock"]["now"] - 72 * 3600) and d["items"] == ["ג", "ד"]
    third = write(w, "olga", start="since_last", items=["ג", "ד"])["handover"]
    assert third["window"] == {"from": iso(w["clock"]["now"] - 72 * 3600), "to": iso(w["clock"]["now"]), "minutes": 72 * 60}


@pytest.mark.parametrize(("start", "minutes"), [("8h", 480), ("12h", 720), ("24h", 1440)])
def test_the_start_is_a_choice_and_the_server_computes_the_instant(w, start, minutes):
    turn_on(w)
    hand = write(w, "olga", start=start)["handover"]
    assert hand["window"] == {"from": iso(NOW - minutes * 60), "to": iso(NOW), "minutes": minutes}


def test_a_shift_shorter_than_a_minute_is_refused_with_its_own_text(w):
    turn_on(w)
    first = write(w, "olga")["handover"]
    w["clock"]["now"] += 30
    r = w["c"].post(f"{API}/shift-handovers", json={"start": "since_last", "previous_id": first["id"]}, headers=h("ben"))
    assert r.status_code == 409 and r.json()["code"] == "shift_handover_too_short", r.text
    assert r.json()["user_message"] == "המשמרת התחילה לפני פחות מדקה. אפשר למסור אותה בעוד רגע."
    w["clock"]["now"] += 30
    assert w["c"].post(f"{API}/shift-handovers", json={"start": "since_last", "previous_id": first["id"]}, headers=h("ben")).status_code == 201


def test_one_author_writes_at_most_one_handover_a_minute(w):
    """Review L12: a second handover by the same author inside MIN_GAP_S is a 409 with a clear text; another author is not held back."""
    turn_on(w)
    first = write(w, "olga")["handover"]
    w["clock"]["now"] += 59
    r = w["c"].post(f"{API}/shift-handovers", json={"start": "8h", "previous_id": first["id"]}, headers=h("olga"))
    assert r.status_code == 409 and r.json()["code"] == "shift_handover_too_soon", r.text
    assert r.json()["user_message"] == "כתבת מסירה לפני פחות מדקה. אפשר לכתוב מסירה נוספת בעוד רגע."
    second = write(w, "ben", start="8h")["handover"]  # another author, the same minute
    w["clock"]["now"] += 1
    assert write(w, "olga", start="8h", previous=second["id"])["handover"]["previous_id"] == second["id"]
    assert len(audit_rows(w, "shift.handover.create")) == 3


def test_the_summary_for_the_audit_row_is_computed_before_the_write_gate(w, monkeypatch):
    """Review L12: the author's summary is built on the read connection, never while the handover's write transaction is open."""
    turn_on(w)
    seen: list[bool] = []
    real = shift_summary.build

    def spy(conn, *a, **k):
        seen.append(conn.execute("PRAGMA query_only").fetchone()[0] == 1)  # the request's read connection, not the write transaction
        return real(conn, *a, **k)

    monkeypatch.setattr(shift_summary, "build", spy)
    write(w, "olga")
    assert seen == [True]


def test_a_handover_written_meanwhile_refuses_the_stale_form(w):
    turn_on(w)
    first = write(w, "olga")["handover"]
    w["clock"]["now"] += 600
    body = {"start": "since_last", "previous_id": None}
    r = w["c"].post(f"{API}/shift-handovers", json=body, headers=h("ben"))
    assert r.status_code == 409 and r.json()["code"] == "shift_handover_moved"
    r = w["c"].post(f"{API}/shift-handovers", json={**body, "previous_id": "someone-else"}, headers=h("ben"))
    assert r.status_code == 409
    assert w["c"].post(f"{API}/shift-handovers", json={**body, "previous_id": first["id"]}, headers=h("ben")).status_code == 201


def test_only_the_previous_handovers_items_can_be_closed_and_a_closed_item_is_not_handed_on(w):
    turn_on(w)
    write(w, "olga", items=["להחליף נורה"])
    w["clock"]["now"] += 3600
    prev = current(w, "ben")["draft"]["previous_id"]
    r = w["c"].post(f"{API}/shift-handovers", json={"start": "since_last", "items": ["להחליף נורה"], "closed": ["משהו אחר"], "previous_id": prev},
                    headers=h("ben"))
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["closed"]
    hand = write(w, "ben", start="since_last", items=["להחליף נורה", "חדש"], closed=["להחליף נורה"])["handover"]
    assert hand["items"] == ["חדש"] and hand["closed"] == ["להחליף נורה"]


def test_every_previous_item_is_handed_on_or_closed(w):
    """Review L5: a carried item cannot vanish - it is in `items` (handed on) or in `closed`, else 422 on `items`."""
    turn_on(w)
    first = write(w, "olga", items=["לבדוק את שער 3", "להתקשר לטכנאי"])["handover"]
    w["clock"]["now"] += 3600
    for items, closed in (([], []), (["לבדוק את שער 3"], []), ([], ["להתקשר לטכנאי"]), (["חדש"], ["לבדוק את שער 3"])):
        r = w["c"].post(f"{API}/shift-handovers", json={"start": "since_last", "items": items, "closed": closed, "previous_id": first["id"]},
                        headers=h("ben"))
        assert r.status_code == 422 and r.json()["details"]["fields"] == ["items"], (items, closed, r.text)
    hand = write(w, "ben", start="since_last", items=["לבדוק את שער 3"], closed=["להתקשר לטכנאי"])["handover"]
    assert hand["items"] == ["לבדוק את שער 3"] and hand["closed"] == ["להתקשר לטכנאי"]


@pytest.mark.parametrize("patch", [
    {"notes": "א" * 2001}, {"items": [f"פריט {i}" for i in range(11)]}, {"items": ["א" * 201]}, {"closed": ["א" * 201]},
    {"colour": "red"}, {"start": ""}, {"start": "6h"}, {"start": None}, {"start": "2026-10-12T04:00:00Z"}, {"from": iso(NOW - 3600)},
    {"items": "not a list"},
])
def test_bad_input_is_422(w, patch):
    turn_on(w)
    body = {"start": "8h", "previous_id": None, **patch}
    assert w["c"].post(f"{API}/shift-handovers", json=body).status_code == 422


def test_text_hygiene(w):
    turn_on(w)
    hand = write(w, "olga", notes="שורה\tראשונה\x00\x07\r\nשנייה", items=["  כפול ", "כפול", "", "שורה\nשבורה", "   "])["handover"]
    assert hand["notes"] == "שורה ראשונה\nשנייה"
    assert hand["items"] == ["כפול", "שורה שבורה"]


@pytest.mark.parametrize(("raw", "clean"), [
    ("ok\u202egnp.exe", "okgnp.exe"),  # RLO: the "reversed extension" trick
    ("a\u202ab\u202bc\u202cd\u202de", "abcde"),  # LRE RLE PDF LRO
    ("\u2066x\u2067y\u2068z\u2069", "xyz"),  # LRI RLI FSI PDI
    ("א\u200eב\u200fג\u061cד", "אבגד"),  # LRM RLM ALM
    ("1\u20282\u20293", "1\n2\n3"),  # line and paragraph separator
    ("1\u00852\x0b3\x0c4\x1c5\x1d6\x1e7", "1\n2\n3\n4\n5\n6\n7"),  # NEL, VT, FF, the information separators
    ("a\x80b\x9fc\x1fd\x7fe", "abcde"),  # C1 controls, the unit separator, DEL
    ("x\u200by\u2060z\ufeffw\u2061v\u180eu\u206at\ufff9s", "xyzwvuts"),  # invisible format characters
    ("ש\u200cל\u200dום", "ש\u200cל\u200dום"),  # ZWNJ and ZWJ stay
])
def test_bidi_controls_separators_and_invisibles(w, raw, clean):
    """Review L8: what is not text is dropped, a separator reads as a line break, the joiners some scripts need stay."""
    assert svc.clean_notes(raw) == clean
    assert svc.clean_items([raw]) == [clean.replace("\n", " ")]


def test_history_is_newest_first_and_paged(w):
    turn_on(w)
    made = []
    for i in range(5):
        made.append(write(w, ("olga", "ben")[i % 2], start="since_last", notes=f"משמרת {i}")["handover"]["id"])
        w["clock"]["now"] += 3600
    r = w["c"].get(f"{API}/shift-handovers?page=1&size=2", headers=h("ben"))
    assert r.status_code == 200
    body = r.json()
    assert (body["total"], body["pages"], body["page"], body["size"]) == (5, 3, 1, 2)
    assert [x["id"] for x in body["handovers"]] == made[::-1][:2]
    last = w["c"].get(f"{API}/shift-handovers?page=3&size=2", headers=h("ben")).json()
    assert [x["id"] for x in last["handovers"]] == [made[0]]
    assert w["c"].get(f"{API}/shift-handovers?size=21").status_code == 422
    assert w["c"].get(f"{API}/shift-handovers?page=0").status_code == 422
    one = w["c"].get(f"{API}/shift-handovers/{made[2]}", headers=h("vic"))
    assert one.status_code == 403
    one = w["c"].get(f"{API}/shift-handovers/{made[2]}", headers=h("ben")).json()["handover"]
    assert one["notes"] == "משמרת 2" and one["previous_id"] == made[1]


def test_pending_ends_after_72_hours_and_the_summary_after_the_retention(w):
    turn_on(w)
    hand = write(w, "olga")["handover"]
    w["clock"]["now"] += 72 * 3600 + 60
    late = current(w, "ben")
    assert late["pending"] is False and late["latest"]["id"] == hand["id"] and late["latest"]["summary_available"] is True
    w["clock"]["now"] = NOW + 31 * 86400  # the notifications' default retention is 30 days: the window's rows are gone
    assert current(w, "ben")["latest"]["summary_available"] is False


def test_handovers_older_than_keep_days_are_pruned_with_their_reads(w):
    turn_on(w)
    assert w["c"].put(f"{API}/shift-handovers/settings", json={"keep_days": 30}).status_code == 200
    old = write(w, "olga")["handover"]
    assert w["c"].post(f"{API}/shift-handovers/{old['id']}/read", headers=h("ben")).status_code == 200
    w["clock"]["now"] = NOW + 31 * 86400
    fresh = write(w, "ben", previous=old["id"])["handover"]
    with w["db"].connection(mode="read") as conn:
        assert [r[0] for r in conn.execute("SELECT id FROM shift_handovers")] == [fresh["id"]]
        assert conn.execute("SELECT COUNT(*) FROM shift_handover_reads").fetchone()[0] == 0
    assert fresh["previous_id"] == old["id"]  # the record keeps the id it followed, even once that one is gone


def test_me_tells_the_shell_whether_the_part_is_on(w):
    assert w["c"].get(f"{API}/me").json()["modules"]["shift"] is False
    turn_on(w)
    assert w["c"].get(f"{API}/me", headers=h("vic")).json()["modules"]["shift"] is True  # the switch alone; permissions decide the rest


def test_the_part_ships_off_in_the_registry_the_migrations_and_a_fresh_installation(w):
    """Owner 13.12: the shift summary and handover are OFF by default - the setting exists, an administrator turns it on."""
    from smplwise.db import MIGRATIONS_DIR
    from smplwise.routers import shift_summary as summary_router
    from smplwise.services import settings_store

    assert settings_store.DEFAULTS[SWITCH] == svc.SWITCH_DEFAULT == summary_router.SWITCH_DEFAULT == "false"
    assert svc.SWITCH == summary_router.SWITCH == SWITCH
    for path in MIGRATIONS_DIR.glob("*.sql"):  # no migration seeds the switch: no row = the registry's default
        code = "\n".join(line for line in path.read_text(encoding="utf-8").splitlines() if not line.lstrip().startswith("--"))
        assert SWITCH not in code, path.name
    c = w["c"]
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM settings WHERE key = ?", (SWITCH,)).fetchone()[0] == 0
        assert settings_store.read_settings(conn)[SWITCH] == "false" and svc.switch_on(conn) is False
    assert c.get(f"{API}/settings").json()["settings"][SWITCH] == "false"
    assert c.get(f"{API}/me").json()["modules"]["shift"] is False
    assert c.get(f"{API}/shift-handovers/settings").json()["values"]["enabled"] is False
    assert c.get(f"{API}/reports/shift/status").json()["enabled"] is False
    assert c.get(f"{API}/reports/shift").status_code == 404
    c.patch(f"{API}/settings", json={SWITCH: "true"})  # PATCH /settings does not know the key: it never turns the part on
    assert c.get(f"{API}/me").json()["modules"]["shift"] is False
    assert c.put(f"{API}/shift-handovers/settings", json={"enabled": True}).status_code == 200  # the administrator turns it on
    assert c.get(f"{API}/me").json()["modules"]["shift"] is True and c.get(f"{API}/settings").json()["settings"][SWITCH] == "true"


def test_the_migration_is_additive_and_idempotent(w):
    from smplwise.db import MIGRATIONS_DIR

    sql = next(MIGRATIONS_DIR.glob("*_shift_handovers.sql")).read_text(encoding="utf-8")
    with w["db"].connection() as conn:
        conn.executescript(sql)  # every statement is IF NOT EXISTS: a renumbered file runs again harmlessly
        cols = {r[1] for r in conn.execute("PRAGMA table_info(shift_handovers)")}
        assert cols == {"id", "created_at", "window_from", "window_to", "author_user_id", "author_name", "notes", "items_json", "closed_json", "previous_id"}
        assert {r[1] for r in conn.execute("PRAGMA table_info(shift_handover_reads)")} == {"handover_id", "user_id", "user_name", "read_at"}
    code = "\n".join(line for line in sql.splitlines() if not line.lstrip().startswith("--"))
    statements = [x.strip() for x in code.split(";") if x.strip()]
    assert len(statements) == 3 and all(x.startswith("CREATE") and "IF NOT EXISTS" in x for x in statements), statements


# ---------------------------------------------------------------- the summary: live incidents, the reader's language

def incident(conn, iid: str, floor: str | None, opened: float, closed: float | None = None) -> None:
    conn.execute(
        """INSERT INTO incidents (id, status, source, title, floor_id, opened_at, opened_by, last_trigger_at, closed_at)
           VALUES (?, ?, 'manual', 'אירוע', ?, ?, 'joni', ?, ?)""",
        (iid, "closed" if closed else "open", floor, iso(opened), iso(opened), iso(closed) if closed else None))


def summary(w, user: str | None = None, rng: str = "24h") -> dict:
    r = w["c"].get(f"{API}/reports/shift?range={rng}", headers=h(user))
    assert r.status_code == 200, r.text
    return r.json()


def test_incidents_section_counts_by_floor_and_needs_the_module_and_events_read(w):
    turn_on(w)
    ids = seed_tree(w["c"])
    f2, f3 = ids["floor2"], ids["floor3"]
    with w["db"].connection() as conn:
        incident(conn, "i1", f2, NOW - 3600)  # opened in the window, still open
        incident(conn, "i2", f2, NOW - 30 * 3600, NOW - 2 * 3600)  # opened before, closed in the window
        incident(conn, "i3", f3, NOW - 5 * 3600, NOW - 4 * 3600)  # floor 3: opened and closed in the window
        incident(conn, "i4", None, NOW - 50 * 3600, NOW - 40 * 3600)  # entirely before the window
        incident(conn, "i5", f2, NOW + 60)  # after the window
    assert "incidents" not in [s["key"] for s in summary(w)["sections"]]  # the live event mode is off
    turn_on(w, key="incident.enabled")
    body = summary(w)
    sec = next(s for s in body["sections"] if s["key"] == "incidents")
    assert [s["key"] for s in body["sections"]].index("incidents") == [s["key"] for s in body["sections"]].index("alarms") + 1
    assert sec["counts"] == {"opened": 2, "closed": 2, "open": 1} and sec["title"] == "אירועים חיים"
    assert [x["text"] for x in sec["lines"]] == ["נפתחו שני אירועים חיים.", "נסגרו שני אירועים.", "אירוע אחד עדיין פתוח."]
    bind(w["c"], w["settings"], "flo", "operator", "floor", f2)
    sec = next(s for s in summary(w, "flo")["sections"] if s["key"] == "incidents")
    assert sec["counts"] == {"opened": 1, "closed": 1, "open": 1}  # floor 3's incident is not this reader's
    r = w["c"].post(f"{API}/access/roles", json={"name": "shift-only", "description": "t", "permissions": ["reports.shift"], "sensitive": []})
    assert r.status_code == 201, r.text
    role = r.json()["id"]
    bind(w["c"], w["settings"], "sol", role, "installation", "*")
    assert "incidents" not in [s["key"] for s in summary(w, "sol")["sections"]]


def test_the_summary_reads_in_the_readers_language(w):
    turn_on(w)
    he = summary(w, "olga")
    assert he["lang"] == "he" and he["text"].startswith(tx.HEAD) and he["window"]["start_label"] == "11.10 15:00"
    assert w["c"].put(f"{API}/me/prefs", json={"ui.lang": "en"}, headers=h("olga")).status_code == 200
    en = summary(w, "olga")
    assert en["lang"] == "en" and en["text"].startswith("Shift summary: what happened in the building")
    assert en["window"]["start_label"] == "11/10 15:00" and en["window"]["duration_text"] == "24 hours"
    assert [s["title"] for s in en["sections"]][:2] == ["Alarms and safety alerts", "Doors"]
    assert next(s for s in en["sections"] if s["key"] == "alarms")["lines"][0]["text"] == "No alarms went off."
    assert [s["counts"] for s in en["sections"]] == [s["counts"] for s in he["sections"]]  # the same counts either way


def test_every_sentence_has_its_english_and_reads_without_slots():
    assert set(tx.T) == set(tx.T_EN) and set(tx.TITLES) == set(tx.TITLES_EN) == set(tx.ORDER)
    for key, forms in tx.T_EN.items():
        for n in (0, 1, 2, 3, 11):
            if n == 0 and "zero" not in forms or n == 1 and "one" not in forms and "many" not in forms:
                continue
            text = tx.say(key, n, "en", dur="1 hour")
            assert text.strip() and "{" not in text, (key, n)
    assert [tx.duration(m, "en") for m in (0, 1, 59, 60, 61, 150, 1440)] == [
        "1 minute", "1 minute", "59 minutes", "1 hour", "1 hour 1 minute", "2 hours 30 minutes", "24 hours"]
    assert tx.say("incidents.opened", 0) == "לא נפתחו אירועים חיים." and tx.say("incidents.open", 5) == "5 אירועים עדיין פתוחים."
    assert tx.lang_of("fr") == "he" and shift_summary.SECTION_PERMISSIONS["incidents"] == ("events.read",)


# ---------------------------------------------------------------- the audit rows of reading (review M2)

def test_a_summary_read_is_audited_once_per_user_and_window(w, monkeypatch):
    """A screen left open polls; one row per user and window (the preset, or the custom start and end), not one a minute."""
    from smplwise.routers import shift_summary as summary_router

    turn_on(w)
    for _ in range(3):
        summary(w, "olga")
        current(w, "olga")
    assert len(audit_rows(w, "reports.shift.read")) == 1
    summary(w, "ben")
    summary(w, "olga", "8h")
    since = f"custom&from={iso(NOW - 3600)}"
    summary(w, "olga", since)
    w["clock"]["now"] += 600
    summary(w, "olga", since)  # the same shift, still ending now
    past = f"custom&from={iso(NOW - 10 * 3600)}&to={iso(NOW - 2 * 3600)}"
    summary(w, "olga", past)
    summary(w, "olga", past)
    rows = audit_rows(w, "reports.shift.read")
    assert [r["resource"] for r in rows] == ["24h", "24h", "8h", f"custom|{iso(NOW - 3600)}|now", f"custom|{iso(NOW - 10 * 3600)}|{iso(NOW - 2 * 3600)}"]
    assert all(set(r["details"]) == {"minutes", "sections"} for r in rows)
    monkeypatch.setattr(summary_router, "READ_AUDIT_TTL_S", -60)  # past the dedupe period: the next read is a new row
    summary(w, "olga")
    assert len(audit_rows(w, "reports.shift.read")) == 6


def test_reading_a_handovers_free_text_is_audited_once_per_user_and_handover(w):
    turn_on(w)
    first = write(w, "olga", notes="סוד", items=["פריט"])["handover"]
    w["clock"]["now"] += 3600
    for _ in range(3):
        current(w, "ben")
    assert w["c"].get(f"{API}/shift-handovers/{first['id']}", headers=h("ben")).status_code == 200
    assert w["c"].get(f"{API}/shift-handovers", headers=h("ben")).status_code == 200
    assert [r["resource"] for r in audit_rows(w, "shift.handover.view")] == [first["id"]]
    second = write(w, "ben", start="since_last", items=["פריט"])["handover"]
    assert w["c"].get(f"{API}/shift-handovers").status_code == 200  # joni: one page, two handovers
    current(w)
    rows = audit_rows(w, "shift.handover.view")
    assert [r["resource"] for r in rows] == [first["id"], second["id"], first["id"]]
    assert all(r["details"] == {} and r["decision"] == "allowed" for r in rows)
    assert "סוד" not in json.dumps(rows, ensure_ascii=False) and "פריט" not in json.dumps(rows, ensure_ascii=False)


# ---------------------------------------------------------------- a past window speaks of the end of the shift (review L10)

def lines_of(body: dict, section: str) -> dict[str, str]:
    return {x["id"]: x["text"] for x in next(s for s in body["sections"] if s["key"] == section)["lines"]}


def test_a_past_window_speaks_of_the_end_of_the_shift_not_now(w):
    turn_on(w)
    now = summary(w, "olga")
    assert now["window"]["ends_now"] is True and lines_of(now, "devices")["devices.now"] == "אין כרגע התקנים שאינם זמינים."
    past = summary(w, "olga", f"custom&from={iso(NOW - 10 * 3600)}&to={iso(NOW - 2 * 3600)}")
    assert past["window"]["ends_now"] is False
    assert lines_of(past, "devices")["devices.now"] == "בסוף המשמרת לא היו התקנים שאינם זמינים."
    assert "כרגע" not in past["text"] and "בסוף המשמרת לא היו התקנים שאינם זמינים." in past["text"]
    assert lines_of(past, "devices")["devices.dropped"] == lines_of(now, "devices")["devices.dropped"]  # the other sentences are the same
    assert summary(w, "olga", f"custom&from={iso(NOW - 3600)}&to={iso(NOW - 30)}")["window"]["ends_now"] is True  # within a minute of now
    assert w["c"].put(f"{API}/me/prefs", json={"ui.lang": "en"}, headers=h("olga")).status_code == 200
    en = summary(w, "olga", f"custom&from={iso(NOW - 10 * 3600)}&to={iso(NOW - 2 * 3600)}")
    assert lines_of(en, "devices")["devices.now"] == "No devices were unavailable at the end of the shift."


def test_every_past_sentence_has_its_english_and_never_says_now():
    assert set(tx.PAST) == set(tx.PAST_EN) and set(tx.PAST) <= set(tx.T)
    for key in tx.PAST:
        assert set(tx.PAST[key]) <= set(tx.T[key]) | {"two"} and set(tx.T[key]) - {"two"} <= set(tx.PAST[key]), key  # the same counts
        for n in (0, 1, 2, 5):
            if n == 0 and "zero" not in tx.T[key]:
                continue
            he, en = tx.say(key, n, past=True), tx.say(key, n, "en", past=True)
            assert "כרגע" not in he and "עדיין" not in he and "בסוף המשמרת" in he, (key, n, he)
            assert " now" not in en and "at the end of the shift" in en and "{" not in he + en, (key, n, en)
    assert tx.say("tickets.opened", 3, past=True) == tx.say("tickets.opened", 3)  # a sentence about the window itself is unchanged
