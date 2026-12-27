"""ALARM-PAGES-2830: closing the alarm pages takes the alarm off a person's screens, not the alerts of his work: he is still told, may confirm that he
got it, and the alert has no link to a page that is closed to him. Fakes only: nothing leaves the process."""
from __future__ import annotations

from conftest import as_user
from insight215_fixtures import entity
from notify_world import fake_push  # noqa: F401 - the fixture
from test_alarm import _act as _alarm
from test_page_access_2770 import _choose
from test_scope_lists_2820 import PANEL, alarm, events  # noqa: F401 - fixtures
from test_shift_alerts_2820 import API, w  # noqa: F401 - fixture

from smplwise.rbac import INSTALLATION, authorize
from smplwise.services import page_routes, shift_summary
from smplwise.services.access_grants import principal_of
from smplwise.services.notify_visibility import Reach

BOTH = ["#/security/alarm", "#/system/security/alarm"]
SITE = "alarm_control_panel.site"


def _alert(w) -> str:  # noqa: F811
    with w.db.connection() as conn:
        if not conn.execute("SELECT 1 FROM ha_entities WHERE entity_id = ?", (SITE,)).fetchone():
            entity(conn, SITE, "לוח ראשי", state="triggered")
    nid = w.emit("alarm.triggered", "alarm_panel", SITE)
    w.flush()
    return nid


def test_a_worker_on_shift_is_told_and_confirms_and_does_not_operate(w):  # noqa: F811
    _choose(w.settings, "user", w.ids["shay"], mode="except", closed=BOTH)
    _choose(w.settings, "user", w.ids["noa"], mode="only", open=["#/shift/now", "#/shift/board"])
    w.subscribe("shay", "noa")
    w.crew("shay", "noa", kinds=("break_in",))
    nid = _alert(w)
    assert w.told(nid) == {"shay", "noa"}
    for user in ("shay", "noa"):
        shown = w.alert(nid, user)
        assert shown["title"] == "אזעקה הופעלה" and shown["link"] == "" and shown["can_take"], user
        for action in ("arm_away", "disarm"):
            assert _alarm(w.c, SITE, action, as_user(user), confirmed=True).status_code in (403, 404), (user, action)
    assert w.take(nid, "noa")["outcome"] == "taken"
    n = w.rows("SELECT state, acked_by FROM notifications WHERE id = ?", nid)[0]
    assert (n["state"], n["acked_by"]) == ("acknowledged", w.ids["noa"])


def test_without_a_shift_the_inbox_shows_it_without_the_link_and_takes_the_confirmation(w):  # noqa: F811
    _choose(w.settings, "user", w.ids["shay"], mode="except", closed=BOTH)
    nid = _alert(w)

    def row(user: str) -> dict:
        return next(n for n in w.ok("GET", "/notifications", user)["notifications"] if n["id"] == nid)

    assert (row("shay")["link"], row("shay")["can_ack"]) == ("", True)
    assert row("dana")["link"] == "#/security/alarm", "the page is open to this one"
    w.ok("POST", f"/notifications/{nid}/ack", "shay")
    assert w.rows("SELECT acked_by FROM notifications WHERE id = ?", nid)[0]["acked_by"] == w.ids["shay"]


def test_the_summary_of_the_shift_is_a_screen(w):  # noqa: F811
    """What the alarm did is not in it for a person to whom the alarm pages are closed."""
    _choose(w.settings, "user", w.ids["shay"], mode="except", closed=BOTH)
    _alert(w)
    with w.db.connection(mode="read") as conn:
        for user, there in (("shay", False), ("dana", True)):
            assert shift_summary.screen_reach(conn, principal_of(w.ids[user])).can_see(
                {"subject_kind": "alarm_panel", "subject_id": SITE, "category": "safety", "origin": {}}) is there, user


def test_an_alert_of_a_rule_about_the_panel_follows_the_role_and_not_the_pages(events):  # noqa: F811
    """As it was before: a person who has no page left that uses the alarm is not told; one who has a page of it left is told."""
    from conftest import bind

    c, s = events["c"], events["c"].app.state.settings
    bind(c, s, "shut", "operator", "installation", "*")
    with events["app"].state.db.connection() as conn:
        entity(conn, "binary_sensor.smoke", "עשן במטבח", device_class="smoke", state="on")
    note = {"subject_kind": "entity", "subject_id": PANEL, "category": "security", "link": "#/investigate/events/e-panel",
            "origin": {"events_scope": True, "alert_id": "a", "event_id": "e-panel", "entity_id": PANEL}}
    own = {"subject_kind": "alarm_panel", "subject_id": PANEL, "category": "security", "origin": {}, "link": "#/security/alarm"}

    def told() -> tuple[bool, bool]:
        with events["app"].state.db.connection(mode="read") as conn:
            reach = Reach(conn, principal_of("dev-shut"))
            return reach.can_see(note), reach.can_see(own)

    _choose(s, "user", "dev-shut", mode="except", closed=BOTH)
    assert told() == (True, True)
    with events["app"].state.db.connection(mode="read") as conn:
        who = principal_of("dev-shut")
        assert not authorize(conn, who, "alarm.view", INSTALLATION).allowed, "the alerts alone"
        assert [Reach(conn, who).shown(n)["link"] for n in (note, own)] == ["", ""]
        smoke = {"subject_kind": "entity", "subject_id": "binary_sensor.smoke", "category": "safety", "origin": {}}
        assert Reach(conn, who)._may_ack(smoke) and Reach(conn, who)._may_ack(own), "a safety alert is confirmed by whoever is told about the alarm"
    _choose(s, "user", "dev-shut", mode="except", closed=sorted(page_routes.catalogue().owners["alarm.view"]))
    assert told() == (False, False)
