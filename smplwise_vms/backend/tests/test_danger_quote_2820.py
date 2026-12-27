"""DANGER-WORDS-2820: a quotation mark that stands alone is no word, and a text that has one is read as the same text without it, but that a
negation does not reach over it. FAKES ONLY."""
from __future__ import annotations

import datetime as dt
import random
from functools import lru_cache

import pytest
from fake_ha_whatsapp import FakeHaWhatsapp
from test_intake_urgent_rings_2811 import CHANNELS, SENDER, night, statuses, world  # noqa: F401 - the fixtures

from smplwise.services.tickets import intake_rules as rules
from smplwise.services.tickets import messaging, settings_doc
from smplwise.services.tickets.danger_words import is_danger

MARKS = ('"', "'", '""', "''", "״", "׳", "”", "“", "’", "‘", "`", "´", "ʼ", "' \"")
DANGERS = (
    "יש אש במטבח", "אדם לכוד במעלית", "אדם נפל ולא זז", "הילד לא מגיב", "יש ריח גז בלובי", "המעלית לא עובדת, אש בפיר", "הילד נפל והשער לא זז", "מעלית תקועה ולא עונים",
    "there is a fire in the kitchen", "smell of gas in the lobby", "пожар на кухне", "запах газа", "حريق في المطبخ", "رائحة غاز",
)
CALM = ("נזילה בחדר", "המזגן לא עובד", "the light is broken", "не работает свет", "الضوء لا يعمل")
OTHER = ("😀", "\u200f", "\u202b", "\u05b8", "-", "–", "־", "_", "*", "§", "«", "„", "…", "²", "\u0640", "\u0301", "\u200d", "\ufeff", "(", "''-''")


@lru_cache(maxsize=1)
def lexicon() -> rules.Lexicon:
    return rules.seed_lexicon()


def around(text: str, mark: str) -> list[str]:
    """The mark before, after and between any two words."""
    words = text.split()
    return [" ".join([*words[:i], mark, *words[i:]]) for i in range(len(words) + 1)]


def read(text: str) -> tuple:
    """What the rules say of a text, but for the offsets."""
    got = rules.suggest(text, lexicon())
    return got["urgency"]["value"], got["flags"], got["category"]["value"], got["place"]["text"], is_danger("elevator", text), is_danger("", text)


@pytest.mark.parametrize("text", DANGERS)
def test_a_danger_stays_one_wherever_a_lone_mark_stands(text):
    plain = read(text)
    assert plain[0] == "urgent"
    for mark in MARKS:
        for said in around(text, mark):
            assert read(said) == plain, said


@pytest.mark.parametrize("text", CALM)
def test_an_ordinary_request_stays_one(text):
    plain = read(text)
    assert plain[0] == "normal"
    for mark in MARKS:
        for said in around(text, mark):
            assert read(said) == plain, said


@pytest.mark.parametrize("text", ["אין {} אש", "לא {} דליפת גז", "לא דליפת {} גז", "no {} fire"])
def test_a_negation_does_not_reach_over_a_mark(text):
    assert read(" ".join(text.format("").split()))[0] == "normal"
    for mark in MARKS:
        assert read(text.format(mark))[0] == "urgent"


@pytest.mark.parametrize("text", ["זה לא {} תרגיל אש", "אין לי {} אוויר במעלית תעזרו", "תעזרו {} לי בבקשה", "הילד {} נפל והשער לא זז"])
def test_a_mark_hides_no_danger_that_is_said_over_several_words(text):
    assert read(" ".join(text.format("").split()))[0] == "urgent"
    for mark in MARKS:
        assert read(text.format(mark))[0] == "urgent"


@pytest.mark.parametrize("text, urgency", [
    ('יש אש בקומה 3 מאז "05:30"', "urgent"), ('הטלפון שלי "050-1234567" יש אש', "urgent"), ('מונה "123456" לא עובד, ריח גז', "urgent"), ('הוא צעק: "!!!" יש אש', "urgent"),
    ('fire at "05:30"', "urgent"), ('שילמתי "150 ש"ח" ויש נזילה', None), ('צינור 3/4" התפוצץ', None), ('מסך 55 " נפל', None), ('דלת 80 " תקועה', None),
])
def test_marks_that_are_left_alone_by_a_hidden_time_phone_or_price(text, urgency):
    """The rules hide a time, a date, a phone, a price and a long number before they read, and the marks around them stay."""
    assert read(text)[0] == (urgency or read(text.replace('"', ""))[0])


@pytest.mark.parametrize("text, words", [('" יש אש " במטבח', "אש"), ('מאז "05:30" יש ״ ריח גז', "ריח גז"), ("ְיש ' עשן' בחדר", "עשן")])
def test_the_evidence_points_into_the_text_as_it_was_written(text, words):
    spots = rules.suggest(text, lexicon())["urgency"]["evidence"]
    assert any(words in text[a:b] for a, b, *_rule in spots) and all(0 <= a < b <= len(text) and text[a:b].strip(" \"'״") for a, b, *_rule in spots)


@pytest.mark.parametrize("mark", OTHER)
def test_other_odd_characters_are_read(mark):
    for text in DANGERS + CALM:
        for said in around(text, mark):
            rules.suggest(said, lexicon())
            is_danger("elevator", said)


def test_any_mix_of_words_and_marks_is_read():
    pick, lex = random.Random(2820), lexicon()
    words = [w for text in DANGERS + CALM for w in text.split()] + ["לא", "אין", "נפל", "ולא", "זז", "ו", "ל", "ב"]
    for _ in range(400):
        rules.suggest(pick.choice((" ", "  ", "\n")).join(pick.choice((pick.choice(words), pick.choice(MARKS + OTHER))) for _i in range(pick.randint(1, 9))), lex)


def test_only_marks():
    for text in (*MARKS, "\" ' ״", ""):
        assert rules.suggest(text, lexicon())["urgency"]["value"] == "normal" and not is_danger("elevator", text)


def test_a_phrase_of_the_installation_with_a_lone_mark_is_found():
    own = rules.Entry(rules.phrase_tokens('צינור " מים'), "safety", "U-custom", rules.SEED_WEIGHT, "U-custom")
    lex = rules.seed_lexicon([own])
    assert own.tokens == rules.phrase_tokens("צינור מים")
    for text in ("צינור מים", 'צינור " מים'):
        assert rules.suggest(text, lex)["urgency"]["value"] == "urgent"


def arrives(night, monkeypatch, text: str) -> dict:  # noqa: F811
    """From the event of the integration: the one request that waits, after it rang."""
    with night.db.connection() as conn:
        settings_doc.apply_patch(conn, {"whatsapp": {"enabled": True}}, own_form=True)
    rt = messaging.RUNTIME
    monkeypatch.setattr(rt, "db", night.db)
    before = rt.counters["intake_failed"]
    now = dt.datetime.now(dt.timezone.utc)
    assert rt.queue.submit(FakeHaWhatsapp.received(SENDER, text, at=now))
    assert rt.drain_inbound(now) == 1 and rt.counters["intake_failed"] == before
    draft, = night.rows("SELECT * FROM ticket_intake_drafts")
    assert draft["text"] == text and draft["urgency_key"] == "urgent"
    night.send()
    row = night.waiting(draft["id"])
    assert row["severity"] == "critical" and statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))
    return draft


def answered(night, draft: dict) -> bool:  # noqa: F811
    """The approval, and the reply with the number of the request."""
    assert night.approve(draft["id"])
    return night.rows("SELECT COUNT(*) AS n FROM ticket_outbox WHERE purpose LIKE 'intake%'")[0]["n"] == 1


@pytest.mark.parametrize("text", ['יש אש " במטבח', "יש אש '", "״ יש אש במטבח", 'יש אש בקומה 3 מאז "05:30"'])
def test_a_whatsapp_message_waits_rings_and_is_answered(night, monkeypatch, text):  # noqa: F811
    assert answered(night, arrives(night, monkeypatch, text))
