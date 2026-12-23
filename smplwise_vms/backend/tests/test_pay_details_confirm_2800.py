"""PAY-DETAILS-CONFIRM-2800 (docs/changes/PAY-DETAILS-CONFIRM-2800.md): a change of where the customers pay - the bank account, the payment
link or the free words beside them - is saved only after whoever makes it confirmed exactly that change, old beside new. The billing settings say whether it is asked, asked
and told to the main administrator, or only logged; a change of that setting is always logged. World: tests/resident_bills_world.py; every
name and number is invented."""
from __future__ import annotations

import json

import pytest
from resident_bills_world import build, close
from tenants_gate_world import API

from smplwise.services import backup, notify_policy
from smplwise.wire import energy_billing as EW

SETTINGS = "/energy/billing-settings"
PAY = {"payee": "ניהול מבנים לדוגמה", "bank": "בנק לדוגמה", "branch": "012", "account": "000123456", "link": "https://pay.example.com/bills"}
SOURCE = "billing.pay_details_changed"
HOW, POLICY = "energy.billing_settings.how_to_pay", "energy.billing_settings.pay_confirm"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


def put(w, body: dict, headers: dict | None = None):
    return w.g.c.put(API + SETTINGS, json=body, headers=headers or {})


def asked(w, body: dict) -> dict:
    """What the server asks to be confirmed; nothing of the request is saved."""
    before = w.api("GET", SETTINGS)
    r = put(w, body)
    assert (r.status_code, r.json().get("code")) == (409, "pay_details_need_confirm"), r.text
    assert w.api("GET", SETTINGS) == before
    return r.json()["details"]


def save(w, **fields) -> dict:
    body = {"how_to_pay": fields}
    return w.api("PUT", SETTINGS, {**body, "pay_confirmed": asked(w, body)["confirm"]})


def log(w, action: str) -> list[dict]:
    return [json.loads(r["details_json"]) for r in w.g.rows("SELECT details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)]


def notices(w) -> list[dict]:
    return w.g.rows("SELECT * FROM notifications WHERE source = ? ORDER BY rowid", SOURCE)


# ---------------------------------------------------------------- the confirmation

def test_until_somebody_changes_it_a_change_is_asked_about(w):
    now = w.api("GET", SETTINGS)
    assert EW.EnergyBillingSettings.model_validate(now).pay_confirm == "ask"


def test_a_change_of_the_account_is_saved_only_after_it_was_confirmed_old_beside_new(w):
    first = asked(w, {"how_to_pay": PAY})
    assert first["changes"] == [{"field": k, "from": "", "to": PAY[k]} for k in ("payee", "bank", "branch", "account", "link")], "the first time too"
    assert not log(w, HOW)
    save(w, **PAY)
    body = {"how_to_pay": {"account": " 000999888 ", "link": ""}, "business": {"name": "שם אחר"}}
    told = asked(w, body)
    assert told["changes"] == [{"field": "account", "from": "000123456", "to": "000999888"}, {"field": "link", "from": PAY["link"], "to": ""}], "as it will be saved"
    out = w.api("PUT", SETTINGS, {**body, "pay_confirmed": told["confirm"]})
    assert (out["how_to_pay"]["account"], out["how_to_pay"]["link"], out["business"]["name"]) == ("000999888", "", "שם אחר")
    assert log(w, HOW)[-1]["fields"] == ["account", "link"]


@pytest.mark.parametrize("said", ["", "yes", "true", "0" * 32])
def test_a_confirmation_of_something_else_is_none(w, said):
    r = put(w, {"how_to_pay": PAY, "pay_confirmed": said})
    assert (r.status_code, r.json()["code"]) == (409, "pay_details_need_confirm")
    assert w.api("GET", SETTINGS)["how_to_pay"]["account"] == ""


def test_the_confirmation_is_of_the_change_that_was_shown_and_of_no_other(w):
    seen = asked(w, {"how_to_pay": {"account": "000123456"}})["confirm"]
    assert put(w, {"how_to_pay": {"account": "000666666"}, "pay_confirmed": seen}).status_code == 409, "another number"
    save(w, account="000777777")
    assert put(w, {"how_to_pay": {"account": "000123456"}, "pay_confirmed": seen}).status_code == 409, "somebody changed it meanwhile: the old one is another"
    assert w.api("GET", SETTINGS)["how_to_pay"]["account"] == "000777777"


@pytest.mark.parametrize("said", [True, 1, "x" * 65, ["x"]])
def test_a_confirmation_that_is_no_such_text_is_refused(w, said):
    assert put(w, {"how_to_pay": PAY, "pay_confirmed": said}).status_code == 422


def test_what_does_not_say_where_to_pay_is_saved_without_a_question(w):
    save(w, **PAY)
    for body in ({"how_to_pay": {"phone": "03-0000000"}}, {"how_to_pay": PAY}, {"business": {"name": "שם"}}, {"auto": {"delay_hours": 7}}):
        w.api("PUT", SETTINGS, body)


def test_the_free_words_are_asked_about_too_and_so_is_taking_them_out(w):
    """An account number can stand in them."""
    words = "אפשר גם במזומן.\nקומה 1, בימי חול."
    assert asked(w, {"how_to_pay": {"text": words, "phone": "03-0000000"}})["changes"] == [{"field": "text", "from": "", "to": words}], "with their lines; the telephone is not asked about"
    save(w, text=words)
    assert asked(w, {"how_to_pay": {"text": ""}})["changes"] == [{"field": "text", "from": words, "to": ""}]
    assert [c["field"] for c in asked(w, {"how_to_pay": {**PAY, "text": "אחר"}})["changes"]] == ["payee", "bank", "branch", "account", "link", "text"], "in the order of the paper"


def test_a_link_that_is_not_allowed_is_refused_before_anybody_is_asked(w):
    assert put(w, {"how_to_pay": {"account": "1", "link": "http://pay.example.com"}}).status_code == 422
    assert put(w, {"how_to_pay": {"account": "1"}, "base_revision": 99}).json()["code"] == "revision_conflict"


# ---------------------------------------------------------------- the setting

def test_by_the_setting_a_change_is_only_logged(w):
    w.api("PUT", SETTINGS, {"pay_confirm": "log"})
    assert w.api("PUT", SETTINGS, {"how_to_pay": PAY})["how_to_pay"]["account"] == PAY["account"]
    assert len(log(w, HOW)) == 1 and not notices(w)


def test_the_setting_that_was_there_decides_and_not_the_one_the_request_brings(w):
    body = {"pay_confirm": "log", "how_to_pay": PAY}
    told = asked(w, body)
    assert w.api("PUT", SETTINGS, {**body, "pay_confirmed": told["confirm"]})["pay_confirm"] == "log"


def test_a_change_of_the_setting_is_always_logged(w):
    for to in ("log", "log", "ask_and_tell", "ask"):
        w.api("PUT", SETTINGS, {"pay_confirm": to})
    assert [(r["from"], r["to"]) for r in log(w, POLICY)] == [("ask", "log"), ("log", "ask_and_tell"), ("ask_and_tell", "ask")]
    assert all(r["actor_user_id"] for r in w.g.rows("SELECT actor_user_id FROM audit_log WHERE action = ?", POLICY))


def test_only_whoever_manages_the_billing_settings_changes_the_setting(w):
    assert put(w, {"pay_confirm": "log"}, w.g.bind("noa", "tenants_manager")).status_code == 403
    assert put(w, {"pay_confirm": "never"}).status_code == 422
    assert w.api("GET", SETTINGS)["pay_confirm"] == "ask" and not log(w, POLICY)


@pytest.mark.parametrize("stored", ["never", None, 7, ["log"]])
def test_a_setting_nobody_here_wrote_is_the_question(w, stored):
    """An archive that was changed by hand."""
    w.api("PUT", SETTINGS, {"pay_confirm": "log"})
    w.sql("UPDATE settings SET value = json_set(value, '$.pay_confirm', json(?)) WHERE key = 'energy.billing'", json.dumps(stored))
    assert w.api("GET", SETTINGS)["pay_confirm"] == "ask"
    asked(w, {"how_to_pay": PAY})


@pytest.mark.parametrize("stored", [{"account": 7, "link": ["x"], "text": {"a": 1}, "updated_by": 5}, ["x"], None])
def test_details_that_are_no_text_are_none_and_can_be_written_again(w, stored):
    """An archive that was changed by hand."""
    save(w, account="000123456")
    w.sql("UPDATE settings SET value = json_set(value, '$.how_to_pay', json(?)) WHERE key = 'energy.billing'", json.dumps(stored))
    now = w.api("GET", SETTINGS)["how_to_pay"]
    assert not any(now.values())
    assert save(w, **PAY)["how_to_pay"]["account"] == PAY["account"]


# ---------------------------------------------------------------- the main administrator is told

def test_by_the_setting_the_main_administrator_is_told_who_changed_what_without_the_number(w):
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    assert not notices(w), "raising it tells nobody"
    save(w, **PAY)
    save(w, account="000999888")
    w.api("PUT", SETTINGS, {"how_to_pay": {"phone": "03-1111111"}})
    rows = notices(w)
    assert len(rows) == 2, "each change its own; what does not say where to pay is not told"
    for r in rows:
        assert w.g.rows("SELECT user_id FROM notification_recipients WHERE notification_id = ?", r["id"]), "whoever made it is told too"
        assert not [x for x in ("000123456", "000999888", "pay.example.com") if x in json.dumps(r, ensure_ascii=False)]
        assert "joni" in r["body"], "who changed it (the user of tests/conftest.py)"
    assert "מספר החשבון" in rows[1]["body"] and "הקישור" not in rows[1]["body"]
    assert [r.get("told") for r in log(w, HOW)] == ["created", "created", None]


def test_a_change_of_the_free_words_is_told_without_what_they_say(w):
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, text="להעביר לחשבון 000555444")
    (row,) = notices(w)
    assert "ההסבר החופשי" in row["body"] and "000555444" not in json.dumps(row, ensure_ascii=False)
    assert "free text" in notify_policy.render(SOURCE, json.loads(row["params_json"]), "en")[1]
    assert "000555444" not in json.dumps(log(w, HOW), ensure_ascii=False)


def test_whoever_turns_the_telling_off_is_told_of(w):
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    w.api("PUT", SETTINGS, {"pay_confirm": "log"})
    assert len(notices(w)) == 1
    w.api("PUT", SETTINGS, {"how_to_pay": PAY})
    assert len(notices(w)) == 1
    assert [r.get("told") for r in log(w, POLICY)] == [None, "created"]


def test_a_notice_that_fails_does_not_undo_the_change(w, monkeypatch):
    from smplwise.services import notify

    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    monkeypatch.setattr(notify, "_create", lambda *a, **k: 1 / 0)
    assert save(w, **PAY)["how_to_pay"]["account"] == PAY["account"]
    assert log(w, HOW)[-1]["told"] == "failed"


def test_the_notice_is_in_the_list_of_the_notifications_only_while_the_setting_sends_it(w):
    def listed():
        with w.g.db.connection() as conn:
            return SOURCE in {p["source"] for p in notify_policy.list_policies(conn)}

    assert not listed()
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    assert listed()


def test_an_english_reader_is_told_in_english(w):
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, account="000999888")
    row = notices(w)[0]
    title, body = notify_policy.render(SOURCE, json.loads(row["params_json"]), "en")
    assert "Payment details" in title and "account number" in body and not any("א" <= c <= "ת" for c in body.replace(json.loads(row["params_json"])["name"], ""))


# ---------------------------------------------------------------- a backup that is restored

def archived(w):
    with w.g.db.connection() as conn:
        return backup.backups_dir(w.g.settings) / backup.create(w.g.settings, conn)["name"]


def restore(w, path, mode: str = "replace") -> None:
    me = w.g.rows("SELECT actor_user_id FROM audit_log WHERE action = 'energy.billing_settings.update' ORDER BY rowid DESC")[0]["actor_user_id"]
    with w.g.db.connection() as conn:
        backup.restore(w.g.settings, conn, path, mode=mode, actor_user_id=me)


def test_a_restore_that_brings_other_details_is_logged_and_told(w):
    """It has its own confirmation; by the setting that was there before it, as every other change."""
    save(w, **PAY)
    path = archived(w)
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, account="000999888", text="אפשר גם במזומן.")
    restore(w, path)
    now = w.api("GET", SETTINGS)
    assert (now["how_to_pay"]["account"], now["how_to_pay"]["text"], now["pay_confirm"]) == ("000123456", "", "ask")
    how = log(w, HOW)[-1]
    assert (sorted(how["fields"]), how["via"], how["told"]) == (["account", "text"], "restore", "created")
    assert {k: log(w, POLICY)[-1][k] for k in ("from", "to", "via")} == {"from": "ask_and_tell", "to": "ask", "via": "restore"}
    assert w.g.rows("SELECT actor_user_id FROM audit_log WHERE action = ? ORDER BY rowid DESC", HOW)[0]["actor_user_id"]
    row = notices(w)[-1]
    assert "שחזור של גיבוי" in row["body"] and "מספר החשבון" in row["body"] and "joni" in row["body"]
    assert "000123456" not in json.dumps(row, ensure_ascii=False)


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_restore_that_changes_nothing_of_it_says_nothing(w, mode):
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, **PAY)
    path = archived(w)
    if mode == "merge":
        save(w, account="000999888")  # what is there stays
    before = (len(log(w, HOW)), len(log(w, POLICY)))
    restore(w, path, mode)
    assert (len(log(w, HOW)), len(log(w, POLICY))) == before
    assert not [r for r in notices(w) if "גיבוי" in r["body"]]
    assert w.api("GET", SETTINGS)["how_to_pay"]["account"] == ("000999888" if mode == "merge" else PAY["account"])
