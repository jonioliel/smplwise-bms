"""DANGER-WORDS-2820: a text the rules of the words cannot read is a request all the same: it opens as urgent, without suggestions, rings, and is answered. FAKES ONLY."""
from __future__ import annotations

import json
import logging

from test_danger_quote_2820 import answered, arrives
from test_intake_urgent_rings_2811 import SENDER, night, world  # noqa: F401 - the fixtures

from smplwise.services.tickets import intake
from smplwise.services.tickets import intake_rules as rules

TEXT = "המזגן בחדר הישיבות מטפטף"


def broken(*_args, **_kwargs):
    raise RuntimeError(TEXT)


def test_it_opens_as_urgent_rings_and_is_answered(night, monkeypatch, caplog):  # noqa: F811
    monkeypatch.setattr(rules, "suggest", broken)
    with caplog.at_level(logging.INFO):
        draft = arrives(night, monkeypatch, TEXT)
    said = json.loads(draft["suggestion_json"])
    assert said["category"]["value"] is None and said["location"]["value"] is None and said["urgency"]["evidence"] == [] and json.loads(draft["flags"]) == ["safety"]
    assert "RuntimeError" in caplog.text and TEXT not in caplog.text and SENDER not in caplog.text
    assert answered(night, draft)


def test_a_second_message_that_cannot_be_read_joins_and_makes_it_urgent(night, monkeypatch):  # noqa: F811
    first = night.message(TEXT)
    monkeypatch.setattr(rules, "suggest", broken)
    assert night.message("עוד משהו") == first
    draft, = night.rows("SELECT * FROM ticket_intake_drafts")
    assert draft["urgency_key"] == "urgent" and night.waiting(first)["severity"] == "critical"


def test_with_the_classification_off_nothing_is_read_and_nothing_is_urgent(night, monkeypatch):  # noqa: F811
    night.intake(classifier="off")
    monkeypatch.setattr(rules, "suggest", broken)
    with night.db.connection() as conn:
        assert intake.suggestion_for(conn, TEXT)["urgency"]["value"] == "normal"
