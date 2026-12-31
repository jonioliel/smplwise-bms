"""WHATSAPP-WHO-GETS-2870 (the owner, 26.12 and 30.12): who receives alerts in WhatsApp is chosen by name, also for a person on a shift. Until somebody
chooses, whoever confirmed the number receives, as before. No WhatsApp and no network."""
from __future__ import annotations

import json

import pytest
from conftest import as_user
from test_intake_urgent_rings_2811 import FIRE, night, world  # noqa: F401
from test_shift_review_2820 import fake_push, phones, two_shifts, w  # noqa: F401
from tickets_world import API

from smplwise.services import notify_whatsapp as wa
from smplwise.services.shifts import alerts

JONI, MONA = "dev-joni", "dev-mona"
URL = f"{API}/notify/whatsapp"


def put(night, **body):  # noqa: F811
    return night.c.put(URL, json={"revision": night.c.get(URL).json()["revision"], **body})


def choose(night, people) -> None:  # noqa: F811
    night.ok(put(night, people=people))


def of_a_shift(night, monkeypatch, user: str):  # noqa: F811
    """What is asked again before a message of the shift leaves: the kind of alert has no WhatsApp, and the shift told this person."""
    nid = night.waiting(night.message(FIRE))["id"]
    monkeypatch.setattr(alerts, "was_told", lambda conn, n, u: u == user)
    with night.db.connection() as conn:
        conn.execute("UPDATE notify_policies SET channels_json = '{\"inbox\": true}' WHERE source = 'ticket.intake_new'")
        digits = wa.resolve_number(conn, user).digits
        return wa.still_wanted(conn, wa.Job("d1", nid, user, digits, "", mode="escalate", severity="critical"))


def test_until_somebody_chooses_a_person_on_a_shift_receives_as_before(night, monkeypatch):  # noqa: F811
    assert of_a_shift(night, monkeypatch, JONI) is None


@pytest.mark.parametrize(("people", "why"), [([JONI], None), ([MONA], "not_chosen")])
def test_a_person_on_a_shift_receives_only_when_chosen(night, monkeypatch, people, why):  # noqa: F811
    choose(night, people)
    assert of_a_shift(night, monkeypatch, JONI) == why


@pytest.mark.parametrize(("people", "expected"), [(None, ("sent", None)), ([JONI], ("sent", None)), ([MONA], ("skipped", "not_chosen"))])
def test_a_danger_goes_in_whatsapp_to_the_chosen_people_only(night, people, expected):  # noqa: F811
    if people is not None:
        choose(night, people)
    nid = night.waiting(night.message(FIRE))["id"]
    night.send()
    log = night.log(nid)
    assert log[("whatsapp", "joni")] == expected
    assert log[("webpush", "joni")][0] == "sent", "the other channels do not change"


def test_whoever_is_taken_off_while_a_message_waits_does_not_get_it(night):  # noqa: F811
    nid = night.waiting(night.message(FIRE))["id"]
    with night.db.connection() as conn:
        digits = wa.resolve_number(conn, JONI).digits
        assert wa.still_wanted(conn, wa.Job("d1", nid, JONI, digits, "", mode="new", severity="critical")) is None
    choose(night, [MONA])
    with night.db.connection() as conn:
        assert wa.still_wanted(conn, wa.Job("d1", nid, JONI, digits, "", mode="new", severity="critical")) == "not_chosen"


def test_the_choice_does_not_stand_for_the_consent(night):  # noqa: F811
    """Chosen, and never confirmed the number."""
    with night.db.connection() as conn:
        wa.set_opt_in(conn, JONI, None)
    choose(night, [JONI])
    nid = night.waiting(night.message(FIRE))["id"]
    night.send()
    assert night.log(nid)[("whatsapp", "joni")] == ("skipped", "no_consent")


def test_an_empty_choice_is_refused(night):  # noqa: F811
    assert put(night, people=[]).status_code == 422
    assert put(night, people=["dev-nobody"]).status_code == 422 and put(night, people="all").status_code == 422
    assert night.c.get(URL).json()["people"] is None


def test_the_people_are_listed_without_a_number_and_only_for_whoever_manages_the_alerts(night):  # noqa: F811
    view = night.c.get(URL).json()
    people = {p["id"]: p for p in view["candidates"]}
    assert people[JONI]["number"] == "confirmed" and people[MONA]["number"] in ("none", "waiting")
    assert set(people[JONI]) == {"id", "name", "roles", "number", "on_shift"} and people[JONI]["on_shift"] is False
    assert view["reachable_users"] == sum(p["number"] == "confirmed" for p in view["candidates"])
    with night.db.connection(mode="read") as conn:
        assert wa.resolve_number(conn, JONI).digits[-4:] not in json.dumps(view["candidates"])
    night.c.get(f"{API}/me", headers=as_user("stranger"))
    assert night.c.get(URL, headers=as_user("stranger")).status_code == 403


def test_a_setting_that_is_saved_beside_it_keeps_the_choice(night):  # noqa: F811
    choose(night, [JONI])
    night.ok(put(night, per_user_hour=7))
    assert night.c.get(URL).json()["people"] == [JONI]
    choose(night, None)
    assert night.c.get(URL).json()["people"] is None


def test_a_list_whose_people_are_gone_does_not_become_everybody(night):  # noqa: F811
    choose(night, [MONA])
    with night.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = ?", (MONA,))
        assert not wa.chosen(wa.load_config(conn), JONI)
    view = night.c.get(URL).json()
    assert view["people"] == [] and MONA not in {p["id"] for p in view["candidates"]}
    night.ok(put(night, people=[JONI], people_was=[]))
    assert night.c.get(URL).json()["people"] == [JONI]
    with night.db.connection() as conn:
        conn.execute("UPDATE users SET active = 1 WHERE id = ?", (MONA,))
    assert set(night.c.get(URL).json()["people"]) == {JONI, MONA}, "nobody took MONA off"


@pytest.mark.parametrize("stored", ['{"enabled": true, "people": "dev-joni"}', '{"enabled": true, "people": [1]}', '{"enabled": true, "people": {}}'])
def test_a_choice_that_cannot_be_read_is_nobody(night, stored):  # noqa: F811
    with night.db.connection() as conn:
        conn.execute("UPDATE settings SET value = ? WHERE key = 'notify.whatsapp'", (stored,))
        cfg = wa.load_config(conn)
    assert not wa.chosen(cfg, JONI) and "people" in cfg["normalized"]


def test_two_managers_who_save_together_lose_nothing(night):  # noqa: F811
    third = "dev-third"
    night.c.get(f"{API}/me", headers=as_user("third"))
    choose(night, [JONI, MONA])
    old = night.c.get(URL).json()["revision"]
    night.ok(night.c.put(URL, json={"people": [JONI, MONA, third], "people_was": [JONI, MONA], "revision": old}))
    night.ok(night.c.put(URL, json={"people": [JONI], "people_was": [JONI, MONA], "revision": old}))  # opened before the other one saved
    assert sorted(night.c.get(URL).json()["people"]) == sorted([JONI, third])
    # one went back to everybody, the other one still edits the list
    night.ok(put(night, people=None, people_was=[JONI, third]))
    r = night.c.put(URL, json={"people": [JONI], "people_was": [JONI, third], "revision": old})
    assert r.status_code == 409 and r.json()["code"] == "changed_meanwhile" and night.c.get(URL).json()["people"] is None


def test_two_removals_that_leave_nobody_are_refused(night):  # noqa: F811
    choose(night, [JONI, MONA])
    night.ok(put(night, people=[JONI], people_was=[JONI, MONA]))
    assert put(night, people=[MONA], people_was=[JONI, MONA]).status_code == 409
    assert night.c.get(URL).json()["people"] == [JONI]


def test_the_change_is_written_down_with_counts_only(night):  # noqa: F811
    choose(night, [MONA])
    row = night.rows("SELECT details_json FROM audit_log WHERE action = 'notify.whatsapp.update' ORDER BY rowid DESC LIMIT 1")[0]
    assert json.loads(row["details_json"]) == {"changed": ["people"], "people": "chosen", "added": 1, "removed": 1}


def test_a_person_sees_that_they_were_not_chosen(night):  # noqa: F811
    assert night.c.get(f"{API}/me/notify-whatsapp").json()["chosen"] is True
    choose(night, [MONA])
    assert night.c.get(f"{API}/me/notify-whatsapp").json()["chosen"] is False


# ---------------------------------------------------------------- a shift whose worker is reached by WhatsApp only

def test_a_shift_that_was_not_chosen_counts_as_not_reached_and_the_backup_hears_at_once(w, phones):  # noqa: F811
    phones.connect("shay", "noa")
    w.subscribe("tamar")
    first, _second = two_shifts(w, backup="tamar")
    w.ok("PUT", "/notify/whatsapp", json={"people": [w.ids["tamar"]]})
    nid = w.emit()
    phones.tick()
    assert phones.got(nid, first) == []
    assert w.rows("SELECT told FROM shift_alert_people WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])[0]["told"] == 1
    person = next(p for p in w.ok("GET", "/shift/people")["people"] if p["user_id"] == w.ids[first])
    assert (person["whatsapp"], person["reach"]) == ("not_chosen", "none")


def test_a_shift_that_was_chosen_hears_as_before(w, phones):  # noqa: F811
    phones.connect("shay", "noa")
    w.subscribe("tamar")
    first, _second = two_shifts(w, backup="tamar")
    w.ok("PUT", "/notify/whatsapp", json={"people": [w.ids["shay"], w.ids["noa"]]})
    nid = w.emit()
    phones.tick()
    assert phones.got(nid, first) == ["sent"]
    assert w.rows("SELECT 1 FROM shift_alert_people WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"]) == []
    people = {p["id"]: p["on_shift"] for p in w.ok("GET", "/notify/whatsapp")["candidates"]}
    assert people[w.ids["shay"]] and people[w.ids["noa"]] and not people[w.ids["tamar"]]
