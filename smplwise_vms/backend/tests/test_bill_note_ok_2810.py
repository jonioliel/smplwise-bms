"""BILL-NOTE-OK-2810 (docs/changes/BILL-NOTE-OK-2810.md): the fixed note at the foot of a bill is free text, so a bank account can stand in it. A
change of it takes what a change of the payment details takes: the same confirmation, setting, log row and notice. World and helpers:
tests/test_pay_details_confirm_2800.py; every name and number is invented."""
from __future__ import annotations

import json

import pytest
from test_pay_details_confirm_2800 import HOW, PAY, SETTINGS, SOURCE, archived, asked, log, notices, put, restore, w  # noqa: F401 - `w` is the fixture

from smplwise.services import notify_policy

NOTE = "להעביר לחשבון 000555444.\nשעות המשרד 8 עד 16."


def save(w, note: str, **more) -> dict:  # noqa: F811
    body = {"business": {"footer_note": note}, **more}
    return w.api("PUT", SETTINGS, {**body, "pay_confirmed": asked(w, body)["confirm"]})


# ---------------------------------------------------------------- the confirmation

def test_the_note_is_saved_only_after_it_was_confirmed_old_beside_new(w):  # noqa: F811
    assert asked(w, {"business": {"footer_note": NOTE}})["changes"] == [{"field": "footer_note", "from": "", "to": NOTE}], "the first time too, with its lines"
    assert not log(w, HOW)
    assert save(w, NOTE)["business"]["footer_note"] == NOTE
    assert asked(w, {"business": {"footer_note": ""}})["changes"] == [{"field": "footer_note", "from": NOTE, "to": ""}], "taking it out too"


def test_a_save_that_does_not_change_the_note_is_not_asked_about(w):  # noqa: F811
    save(w, NOTE)
    same = {**w.api("GET", SETTINGS)["business"], "name": "שם אחר", "phone": "03-0000000"}
    assert w.api("PUT", SETTINGS, {"business": same})["business"]["name"] == "שם אחר", "the page sends the note with every save"
    for note in (NOTE, NOTE.replace("\n", "\r\n"), f" {NOTE}\n"):
        w.api("PUT", SETTINGS, {"business": {"footer_note": note}})
    w.api("PUT", SETTINGS, {"auto": {"delay_hours": 7}})
    assert len(log(w, HOW)) == 1


def test_one_question_for_the_note_and_the_details_together(w):  # noqa: F811
    body = {"business": {"footer_note": NOTE}, "how_to_pay": {"account": PAY["account"], "phone": "03-0000000"}}
    told = asked(w, body)
    assert [c["field"] for c in told["changes"]] == ["account", "footer_note"]
    only = asked(w, {"how_to_pay": body["how_to_pay"]})["confirm"]
    assert put(w, {**body, "pay_confirmed": only}).status_code == 409, "a confirmation of the account alone says nothing of the note"
    out = w.api("PUT", SETTINGS, {**body, "pay_confirmed": told["confirm"]})
    assert (out["how_to_pay"]["account"], out["business"]["footer_note"]) == (PAY["account"], NOTE)
    assert [sorted(r["fields"]) for r in log(w, HOW)] == [["account", "footer_note", "phone"]], "one row"


def test_a_confirmation_of_another_note_is_none(w):  # noqa: F811
    seen = asked(w, {"business": {"footer_note": NOTE}})["confirm"]
    assert put(w, {"business": {"footer_note": NOTE.replace("444", "666")}, "pay_confirmed": seen}).status_code == 409
    save(w, "הערה אחרת")
    assert put(w, {"business": {"footer_note": NOTE}, "pay_confirmed": seen}).status_code == 409, "somebody changed it meanwhile"


def test_what_is_not_allowed_is_refused_before_anybody_is_asked(w):  # noqa: F811
    assert put(w, {"business": {"footer_note": NOTE, "accent_color": "red"}}).status_code == 422
    assert put(w, {"business": {"footer_note": "x" * 501}}).status_code == 422
    assert put(w, {"business": {"footer_note": NOTE}, "auto": {"delay_hours": 99}}).status_code == 422
    assert put(w, {"business": {"footer_note": NOTE}, "base_revision": 99}).json()["code"] == "revision_conflict"


def test_only_whoever_manages_the_billing_settings_changes_it(w):  # noqa: F811
    assert put(w, {"business": {"footer_note": NOTE}}, w.g.bind("noa", "tenants_manager")).status_code == 403
    assert w.api("GET", SETTINGS)["business"]["footer_note"] == ""


@pytest.mark.parametrize("stored", [7, None, ["x"], {"a": 1}])
def test_a_note_that_is_no_text_is_none_and_can_be_written_again(w, stored):  # noqa: F811
    """An archive that was changed by hand."""
    save(w, NOTE)
    w.sql("UPDATE settings SET value = json_set(value, '$.business.footer_note', json(?)) WHERE key = 'energy.billing'", json.dumps(stored))
    assert w.api("GET", SETTINGS)["business"]["footer_note"] == ""
    w.api("PUT", SETTINGS, {"business": {"name": "שם"}})
    assert save(w, NOTE)["business"]["footer_note"] == NOTE


# ---------------------------------------------------------------- the setting, the log and the notice

def test_by_the_setting_a_change_of_the_note_is_only_logged_and_never_with_its_words(w):  # noqa: F811
    w.api("PUT", SETTINGS, {"pay_confirm": "log"})
    assert w.api("PUT", SETTINGS, {"business": {"footer_note": NOTE}})["business"]["footer_note"] == NOTE
    assert [r["fields"] for r in log(w, HOW)] == [["footer_note"]] and not notices(w)
    assert "000555444" not in json.dumps([dict(r) for r in w.g.rows("SELECT details_json FROM audit_log")], ensure_ascii=False)


def test_by_the_setting_the_administrators_are_told_of_the_note_without_its_words(w):  # noqa: F811
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, NOTE)
    (row,) = notices(w)
    assert "ההערה הקבועה" in row["body"] and "joni" in row["body"] and "000555444" not in json.dumps(dict(row), ensure_ascii=False)
    assert "fixed note" in notify_policy.render(SOURCE, json.loads(row["params_json"]), "en")[1]
    assert log(w, HOW)[-1]["told"] == "created"


def test_a_restore_that_brings_another_note_is_logged_and_told(w):  # noqa: F811
    save(w, NOTE)
    path = archived(w)
    w.api("PUT", SETTINGS, {"pay_confirm": "ask_and_tell"})
    save(w, "הערה אחרת")
    restore(w, path)
    assert w.api("GET", SETTINGS)["business"]["footer_note"] == NOTE
    assert {k: log(w, HOW)[-1][k] for k in ("fields", "via", "told")} == {"fields": ["footer_note"], "via": "restore", "told": "created"}
    assert "ההערה הקבועה" in notices(w)[-1]["body"] and "שחזור של גיבוי" in notices(w)[-1]["body"]
