"""DANGER-SETTINGS-2820: the manager chooses which kinds of danger make a request urgent. Every sentence is written here (never a real message);
no WhatsApp and no network."""
from __future__ import annotations

import datetime as dt
from dataclasses import replace
from functools import lru_cache

import pytest
from conftest import bind
from tickets_world import API, MAINT, build

from smplwise.db import Database
from smplwise.services.tickets import danger_words, intake, intake_rules as rules, messaging, settings_doc
from smplwise.services.tickets.keyring import KEYS

URL = f"{API}/tickets/intake/urgent-types"
ONE_EACH = {
    "U-fire": "אש בחדר החשמל", "U-gas": "ריח גז", "U-trapped": "יש אדם לכוד במעלית", "U-medical": "אישה פצועה", "U-electric": "ניצוצות מהשקע",
    "U-flood": "יש הצפה", "U-security": "הייתה פריצה", "U-help": "הצילו",
}


@lru_cache(maxsize=1)
def shipped() -> rules.Lexicon:
    return rules.seed_lexicon()


def urgent(text: str, *off: str) -> bool:
    return "safety" in rules.suggest(text, replace(shipped(), off=frozenset(off)))["flags"]


# ---------------------------------------------------------------- the words

def test_the_types_are_the_groups_of_the_words():
    seed = rules._seed()
    assert set(rules.URGENT_TYPES) == {g for name in ("safety", "safety_exact", "safety_wide", "lift_doubt", "help_alone") for g in seed[name]} | {"U-marked"} == {*ONE_EACH, "U-marked"}
    assert set(seed["known"]["safety"]) | set(seed["fallen"]) | set(seed["no_answer"]) <= set(rules.URGENT_TYPES)
    assert set(rules.LIFE_TYPES) == set(rules.URGENT_TYPES) - {"U-flood", "U-security"}


@pytest.mark.parametrize("kind", ONE_EACH)
def test_a_type_that_is_off_is_not_urgent_and_the_others_are(kind):
    for other, text in ONE_EACH.items():
        assert urgent(text), text
        assert urgent(text, kind) is (other != kind), (kind, text)
        assert danger_words.is_danger("", text, frozenset({kind})) is (other != kind), (kind, text)


@pytest.mark.parametrize("kind", ONE_EACH)
def test_no_word_of_a_type_is_urgent_when_it_is_off(kind):
    """Every phrase of the type, the ones of 2.81.1 and "fell and does not move" among them."""
    seed = rules._seed()
    texts = [" ".join(e.tokens).replace("*", "") for name in ("safety", "safety_exact", "safety_wide", "fallen", "no_answer") for e in rules.seed_entries(name) if e.target == kind]
    texts += seed["known"]["safety"].get(kind, [])
    others = [k for k in rules.URGENT_TYPES if k != kind]
    assert [t for t in texts if urgent(t, kind, *others)] == [] and [t for t in texts if not urgent(t, *others)] == []


def test_a_text_with_two_dangers_stays_urgent_by_the_one_that_is_on():
    assert urgent("יש הצפה ויש אש", "U-flood") and urgent("יש הצפה ויש אש", "U-fire")
    assert not urgent("יש הצפה ויש אש", "U-fire", "U-flood")


def test_the_doubt_about_people_in_an_elevator_follows_its_type():
    text = "המעלית תקועה ולא ברור אם יש מישהו בפנים"
    assert urgent(text) and not urgent(text, "U-trapped")
    assert danger_words.is_danger("elevator", text) and not danger_words.is_danger("elevator", text, frozenset({"U-trapped"}))
    assert urgent("תעזרו לי") and not urgent("תעזרו לי", "U-help")


def test_a_negation_of_a_type_that_is_off_still_quiets_its_words():
    for text, kind in (("אין ריח גז", "U-gas"), ("אין עשן", "U-fire"), ("אין הצפה", "U-flood")):
        on, off = (rules.suggest(text, replace(shipped(), off=frozenset(k)))["urgency"]["value"] for k in ((), (kind,)))
        assert on == off == "normal", (text, on, off)


# ---------------------------------------------------------------- the setting

@pytest.fixture()
def w(settings):
    return build(settings)


def put(w, changes, was, user="joni", **extra):
    return w.c.patch(URL, json={"changes": changes, "was": was, **extra}, headers=w.h(user))


def rows(w, sql, *args):
    with Database(w.settings.db_path).connection() as conn:
        return [dict(r) for r in conn.execute(sql, args)]


def test_every_type_is_on_at_first_and_the_life_ones_are_named(w):
    r = w.c.get(URL, headers=w.h("joni"))
    assert r.status_code == 200, r.text
    assert r.json() == {"types": [{"id": k, "on": True, "life": k in rules.LIFE_TYPES} for k in rules.URGENT_TYPES]}


def test_only_who_manages_the_system_reads_and_changes(w):
    bind(w.c, w.settings, "nora", "tickets_configure", "installation", "*")
    for user in ("mona", "cara", "nora"):
        assert w.c.get(URL, headers=w.h(user)).status_code in (403, 404)
        assert put(w, {"U-flood": False}, {"U-flood": True}, user=user).status_code in (403, 404)
        assert put(w, {"U-fire": False}, {"U-fire": True}, user=user, confirm_life=True).status_code in (403, 404)
    count = "SELECT COUNT(*) AS n FROM audit_log WHERE action = 'system.configure' AND decision = 'denied' AND reason = 'no_permission'"
    before = rows(w, count)[0]["n"]
    assert w.c.get(URL, headers=w.h("nora")).json()["details"]["permission"] == "system.configure"
    assert rows(w, count)[0]["n"] == before + 1
    assert all(t["on"] for t in w.c.get(URL, headers=w.h("joni")).json()["types"])
    assert rows(w, "SELECT COUNT(*) AS n FROM audit_log WHERE action = 'ticket.intake.urgent_types' AND decision = 'allowed'")[0]["n"] == 0


def test_a_change_is_kept_recorded_and_taken_back(w):
    r = put(w, {"U-flood": False}, {"U-flood": True})
    assert r.status_code == 200 and [t["id"] for t in r.json()["types"] if not t["on"]] == ["U-flood"]
    seen = rows(w, "SELECT details_json FROM audit_log WHERE action = 'ticket.intake.urgent_types' ORDER BY rowid DESC LIMIT 1")[0]["details_json"]
    assert "U-flood" in seen
    back = put(w, {"U-flood": True}, {"U-flood": False})
    assert back.status_code == 200 and all(t["on"] for t in back.json()["types"])


@pytest.mark.parametrize("kind", rules.LIFE_TYPES)
def test_a_life_type_is_not_turned_off_without_a_confirmation(w, kind):
    r = put(w, {kind: False, "U-flood": False}, {kind: True, "U-flood": True})
    assert r.status_code == 409 and r.json()["code"] == "confirm_life_types" and r.json()["details"]["types"] == [kind]
    assert all(t["on"] for t in w.c.get(URL, headers=w.h("joni")).json()["types"]), "nothing was saved"
    assert put(w, {kind: False}, {kind: True}, confirm_life=True).status_code == 200
    assert put(w, {kind: True}, {kind: False}).status_code == 200, "turning it on asks nothing"


def test_two_people_who_change_different_types_both_hold(w):
    assert put(w, {"U-flood": False}, {"U-flood": True}).status_code == 200
    r = put(w, {"U-security": False}, {"U-security": True})  # opened before the first save
    assert [t["id"] for t in r.json()["types"] if not t["on"]] == ["U-flood", "U-security"]


def test_the_other_forms_of_the_settings_stay_good(w):
    before = w.c.get(f"{API}/tickets/settings", headers=w.h("joni")).json()
    assert put(w, {"U-flood": False}, {"U-flood": True}).status_code == 200
    r = w.c.put(f"{API}/tickets/settings", json={"revision": before["revision"], "intake": {"coalesce_min": 12}}, headers=w.h("joni"))
    assert r.status_code == 200, r.text
    assert [t["id"] for t in w.c.get(URL, headers=w.h("joni")).json()["types"] if not t["on"]] == ["U-flood"], "and they do not undo it"


@pytest.mark.parametrize("body", [{"changes": {"U-none": False}, "was": {"U-none": True}}, {"changes": {"U-custom": False}, "was": {"U-custom": True}},
                                  {"changes": {"U-flood": False}, "was": {}}, {"changes": {"U-flood": "no"}, "was": {"U-flood": True}}])
def test_an_unknown_type_or_a_missing_value_is_refused(w, body):
    assert w.c.patch(URL, json=body, headers=w.h("joni")).status_code == 422


def test_what_is_stored_and_not_known_here_is_dropped_and_the_rest_stays():
    assert settings_doc.SCHEMA[("intake", "danger_off")][1](["U-later", "U-security", "U-flood"]) == ["U-flood", "U-security"]


# ---------------------------------------------------------------- a message

def test_a_message_of_a_type_that_is_off_waits_as_any_other(w):
    doc = w.c.get(f"{API}/tickets/settings", headers=w.h("joni")).json()
    on = w.c.put(f"{API}/tickets/settings", headers=w.h("joni"),
                 json={"revision": doc["revision"], "intake": {"enabled": True, "whatsapp": True, "default_department": MAINT}})
    assert on.status_code == 200, on.text
    for phone in ("0501112233", "0501112244"):
        assert w.c.post(f"{API}/tickets/intake/known", json={"display_name": "דנה", "phone": phone, "org": ""}, headers=w.h("joni")).status_code == 201
    assert put(w, {"U-flood": False}, {"U-flood": True}).status_code == 200
    _kid, key = KEYS.current(create=False)
    with Database(w.settings.db_path).connection() as conn:
        for digits, text in (("972501112233", "יש הצפה בחניון"), ("972501112244", "אש בחדר החשמל")):
            _why, did = intake.accept(conn, key=key, digits=digits, content=text, account_key=None, now=dt.datetime(2026, 12, 25, 9, 0, tzinfo=dt.timezone.utc), rt=messaging.RUNTIME)
            assert did, text
        assert intake.danger_off(conn) == frozenset({"U-flood"})
    got = {d["first_line"]: d for d in w.c.get(f"{API}/tickets/intake/drafts", headers=w.h("joni")).json()["drafts"]}
    assert "safety" not in got["יש הצפה בחניון"]["flags"] and got["יש הצפה בחניון"]["urgency"] != "urgent"
    assert "safety" in got["אש בחדר החשמל"]["flags"] and got["אש בחדר החשמל"]["urgency"] == "urgent"


def test_a_word_the_installation_added_itself_stays_urgent(w):
    assert w.c.post(f"{API}/tickets/intake/lexicon", json={"kind": "urgency", "phrase": "הצפה", "target_id": "urgent"}, headers=w.h("joni")).status_code == 201
    assert put(w, {"U-flood": False}, {"U-flood": True}).status_code == 200
    with Database(w.settings.db_path).connection() as conn:
        assert "safety" in rules.suggest("יש הצפה", intake.build_lexicon(conn))["flags"]
