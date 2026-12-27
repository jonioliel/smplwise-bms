"""STICKER-DANGER-ASK-2830: a report from a sticker whose words cannot be read is kept, and rings as a danger. And a mark that stands alone hides no danger there.
FAKES ONLY."""
from __future__ import annotations

import logging

import pytest
from test_intake_urgent_rings_2811 import CHANNELS, night, statuses, world  # noqa: F401 - the fixtures
from test_sticker_rings_2820 import wall  # noqa: F401 - the fixture

from smplwise.services.tickets import danger_words, intake_rules

WORDS = "הדלת חורקת קצת"


def broken(*_args, **_kwargs):
    raise RuntimeError(WORDS)


@pytest.mark.parametrize("broken_in", [(danger_words, "is_danger"), (intake_rules, "suggest"), (intake_rules, "tokenise")])
def test_a_report_that_cannot_be_read_is_kept_and_rings(wall, monkeypatch, caplog, broken_in):  # noqa: F811
    monkeypatch.setattr(*broken_in, broken)
    with caplog.at_level(logging.INFO):
        did = wall.report("noise", WORDS)
    draft, = wall.n.rows("SELECT * FROM ticket_intake_drafts")
    assert draft["id"] == did and WORDS in draft["text"] and draft["urgency_key"] == "urgent"
    row = wall.n.waiting(did)
    assert row["severity"] == "critical" and statuses(wall.n.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))
    assert "RuntimeError" in caplog.text and WORDS not in caplog.text


def test_a_second_report_that_cannot_be_read_joins_and_rings(wall, monkeypatch):  # noqa: F811
    did = wall.report("noise")
    before = wall.n.ringing()
    monkeypatch.setattr(danger_words, "is_danger", broken)
    assert wall.report("noise", WORDS) == did and wall.n.ringing() == before + 1
    assert wall.joined(did)[0]["severity"] == "critical"


def test_a_report_without_words_is_not_read(wall, monkeypatch):  # noqa: F811
    monkeypatch.setattr(danger_words, "is_danger", broken)
    assert wall.n.waiting(wall.report("noise"))["severity"] == "info"


@pytest.mark.parametrize("words", ['יש אש " במעלית', "אדם לכוד '", 'מאז "05:30" יש אדם לכוד'])
def test_a_mark_that_stands_alone_hides_no_danger(wall, words):  # noqa: F811
    assert wall.n.waiting(wall.report("noise", words))["severity"] == "critical"
