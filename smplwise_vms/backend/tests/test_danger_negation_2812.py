"""DANGER-NEGATION-2812: "מלא" (full) is a word of its own, not "לא" (no) with a letter before it. A message that says "full of smoke" is urgent and
rings; a real negation is still a negation. Every sentence is written here. FAKES ONLY (push, SMTP, WhatsApp: those of the other tests)."""
from __future__ import annotations

import json

import pytest
from test_intake_urgent_rings_2811 import CHANNELS, night, statuses, world  # noqa: F401 - the fixtures

from smplwise.services.tickets import intake
from smplwise.services.tickets import intake_rules as rules

FULL = (
    "המשרד מלא עשן", "חדר המדרגות מלא בעשן", "המסדרון מלא בעשן", "החדר התמלא עשן", "החדר מלא אש", "הבניין מלא עשן סמיך", "המסדרון המלא עשן", "ומלא עשן בחדר", "החדר שמלא עשן",
    "הדירה מלאה עשן", "החדרים מלאים עשן", "מלאי עשן", "מאין עשן כזה", "הכל היה מסודר, אש בלובי", "אולי אש", "אולי יש עשן",
)
NEGATED = (
    "אין עשן", "אין אש", "בלי אש", "ולא אש", "שאין עשן", "ושאין אש", "ואין עשן", "בלי עשן",
    "ללא עשן", "בלא עשן", "באין עשן", "נגמר עשן", "הפסיק עשן", "סודר עשן", "כבר לא עשן",
)

ANOTHER_SENTENCE = (
    "אין חשמל, עשן בלוח", "אין אור. אש במרתף", "המעלית לא עובדת, עשן בפיר", "אין מענה, שריפה בקומה 3", "אין חשמל - עשן בלוח", "אין חשמל – עשן בלוח", "אין חשמל\nעשן בלוח",
    "אין חשמל; עשן בלוח", "אין חשמל! עשן בלוח", "אין חשמל: עשן בלוח", "אין חשמל (עשן בלוח)", "לא, אש", "לא. יש אש", "אין אש, עשן במרתף",
)
# DANGER-WORDS-2820: a word between the negation and the danger leaves a doubt, so it is urgent, on purpose.
DOUBT = ("לא רואים אש", "לא רואים עשן", "לא רואים  אש", "שלא תהיה אש")
# Known and accepted: in a list only the first is turned down, the rest are in doubt, so it is urgent.
LISTS = ("אין אש, עשן או ריח", "אין אש, עשן, הצפה")


@pytest.fixture(scope="module")
def lex():
    return rules.seed_lexicon()


@pytest.mark.parametrize("text", FULL)
def test_full_of_smoke_is_urgent(lex, text):
    said = rules.suggest(text, lex)
    assert "safety" in said["flags"] and "safety_negated" not in said["flags"] and said["urgency"]["value"] == "urgent"


@pytest.mark.parametrize("text", NEGATED)
def test_a_real_negation_is_still_a_negation(lex, text):
    said = rules.suggest(text, lex)
    assert "safety" not in said["flags"] and "safety_negated" in said["flags"]


@pytest.mark.parametrize("text", ANOTHER_SENTENCE + LISTS + DOUBT)
def test_a_negation_does_not_pass_a_comma_a_full_stop_a_dash_or_a_new_line(lex, text):
    said = rules.suggest(text, lex)
    assert "safety" in said["flags"] and said["urgency"]["value"] == "urgent"


def test_a_space_and_a_maqaf_are_no_punctuation(lex):
    for text in ("אין  אש", "אין\tאש", "אין־אש"):
        assert "safety" not in rules.suggest(text, lex)["flags"], text


def test_only_and_that_and_without_come_off_a_negation(lex):
    """Every word made of a negation with letters before it: these are read as a negation, "מלא", "הלא", "כלא", "מאין" and the rest are not."""
    letters = ["", *rules.PREFIX_LETTERS, *(a + b for a in rules.PREFIX_LETTERS for b in rules.PREFIX_LETTERS), *("וש" + b for b in rules.PREFIX_LETTERS)]
    words = {p + w for p in letters for w in ("לא", "אין", "בלי", "נגמר", "הפסיק", "סודר")}
    read = {rules.key_of(rules.normalise(w)[0]) for w in words if "safety_negated" in rules.suggest(f"{w} עשן", lex)["flags"]}
    joined = {p + w for p in ("", "ו", "ש", "וש", "ב", "וב", "שב", "ושב") for w in ("לא", "אינ")}  # a key has no final letters
    assert read == joined | {p + w for p in ("", "ו", "ש", "וש") for w in ("בלי", "נגמר", "הפסיק")} | {"סודר"}


def test_an_office_full_of_smoke_rings_in_the_quiet_hours(night):  # noqa: F811
    row = night.waiting(night.message("המשרד מלא עשן"))
    assert row["severity"] == "critical" and statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))


def test_a_message_that_says_there_is_no_smoke_is_held(night):  # noqa: F811
    row = night.waiting(night.message("אין עשן"))
    assert row["severity"] == "info" and statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))


# ---------------------------------------------------------------- a second message

@pytest.mark.parametrize(("first", "second"), [("אין חשמל", "עשן בלוח"), ("המעלית לא עובדת", "עשן בפיר"), ("אין אור", "אש במרתף"), ("הדוד לא", "בוער")])
def test_a_danger_in_a_second_message_rings_once(night, first, second):  # noqa: F811
    did = night.message(first)
    assert night.ringing() == 0
    assert night.message(second) == did
    row = night.waiting(did)
    assert row["severity"] == "critical" and night.ringing() == 1
    for more in ("תודה", "אין אש", second):
        assert night.message(more) == did
    draft = night.rows("SELECT urgency_key, flags, text FROM ticket_intake_drafts WHERE id = ?", did)[0]
    assert draft["urgency_key"] == "urgent" and "safety" in json.loads(draft["flags"]) and night.ringing() == 1


def test_a_second_message_counts_by_itself_however_the_two_are_joined(night):  # noqa: F811
    nothing = {"flags": "[]", "suggestion_json": "{}"}
    with night.db.connection() as conn:
        for joint in (" ", "\n", ", "):
            text = f"אין חשמל{joint}עשן בלוח"
            said = intake._joined_suggestion(conn, nothing, text, "עשן בלוח")
            assert said["urgency"]["value"] == "urgent" and "safety" in said["flags"] and "safety_negated" not in said["flags"]
            assert [text[a:b] for a, b, *_rule in said["urgency"]["evidence"]] == ["עשן"]
        said = intake._joined_suggestion(conn, nothing, "אין אור פצוע", "פצוע")
        assert {"safety", "emergency_services"} <= set(said["flags"])
        urgent = {"flags": '["safety", "emergency_services"]', "suggestion_json": "{}"}
        assert {"safety", "emergency_services"} <= set(intake._joined_suggestion(conn, urgent, "תודה", "תודה")["flags"])
        assert {"safety", "emergency_services"} <= set(intake._joined_suggestion(conn, urgent, "אין אור פצוע\nיש אש", "יש אש")["flags"]), "another danger keeps the mark"
        assert "safety" not in intake._joined_suggestion(conn, nothing, "יש ריח\nאין אש", "אין אש")["flags"]
