"""STICKER-DANGER-ASK-2830: on the sticker of an elevator "ליד" is a hand ("ל" + "יד"), a sign of a trapped person, unless the whole message is plain words
about a place ("יש לכלוך ליד הדלת"). The rule: what rang in 2.82 rings, but for messages made only of the closed lists. Pure: the words only."""
from __future__ import annotations

from itertools import product

import pytest

from smplwise.services.tickets import danger_words
from smplwise.services.tickets import intake_rules as rules
from smplwise.services.tickets.danger_words import is_danger

# the innocent messages this change is for, and no others
INNOCENT = (
    "ליד הדלת", "יש לכלוך ליד הדלת", "יש רעש ליד המעלית", "הכפתור ליד הדלת לא עובד", "הנורה ליד הדלת לא עובדת", "נזילה ליד הכניסה", "רעש ליד הדלת וליד הכפתור",
    "הכפתור שליד הדלת שבור", "מלוכלך. ליד הדלת יש כתם", "רעש ליד מעלית 2", "ליד מדרגות יש כתם", "ליד מסך המעלית יש כתם", "נזילה ליד מנוע המעלית", "מלוכלך ליד בניין 2",
    "הפח ליד המעלית שבור", "אין אור ליד המעלית בקומה 3", "התאורה ליד הלובי לא דולקת", "יש זבל ליד הכפתורים", "ליד קומה 3 מלוכלך מאוד", "גרפיטי ליד המראה", "המעלית ליד הלובי לא עובדת", "הנורות ליד הדלת לא עובדות", "הכפתורים ליד הדלת לא עובדים", "ליד הדלת! לא עובד...",
    "רעש 'ליד' הדלת", 'ליד "הדלת"',
)

# found by an independent reading of the change: each of them rang in 2.82
HAND = (
    "הדלת לחצה לי ליד חזק", "הדלת פגעה לי ליד קשה", "הדלת חתכה לי ליד יש הרבה דם", "הדלת נסגרה לי ליד אני צריך רופא", "הדלת סגרה לה ליד שוב", "הדלת מעכה ליד הקטנה",
    "הדלת צבטה לי ליד זה נורא", "הדלת נסגרה לאמא ליד היא כאובה", "הדלת נסגרה ליד אבל יצאתי", "הדלת נסגרה לילדה ליד כל הזמן", "נכנסה לי זכוכית ליד יורד דם",
    "שרטה לי ליד את העור", "ילד עומד ליד הדלת בתוך המעלית", "שריטה ליד הדלת", "נתפס לי הבגד ליד הדלת",
    "קיבלתי מכה ליד מהדלת", "ילד ליד הדלת בפנים", "ילד ליד הדלת מבפנים", "יש ילדה ליד הדלת של המעלית בפנים", "אנשים ליד הדלת השנייה בפנים", "קיבלתי מכה ליד",
    "קיבלתי מכה ליד. הדלת נסגרה מהר", "קיבלתי מכה ליד, הדלת נסגרה מהר", "קיבלתי מכה ליד והדלת נסגרה", "קיבלתי מכה ליד כשהדלת נסגרה", "קיבלתי מכה ליד ימין",
    "קיבלתי מכה ליד הדלת", "קיבלתי מכה ליד בדלת", "הדלת סגרה לי ליד של הילד",
    "יד נתקעה בדלת", "היד שלי בדלת", "נתקעה לי היד ליד הכפתור", "אדם לכוד ליד קומה 3", "יד ליד הדלת", "ליד הדלת, היד בפנים", "הדלת נסגרה לי על היד",
    "אדם ליד הדלת לכוד", "אנחנו ליד קומה 3 ולא יוצאים", "מישהו צועק ליד המעלית", "מישהו נורה ליד הדלת", "נורה ליד הדלת",
    # misspelled, or with a word nobody thought of
    "קבלתי מקה ליד הדלת", "הדלט סגרה לי ליד הדלת", "נתפסה ליד הדלת", "אצבא ליד הדלת", "נשרט ליד המעלית", "דמ ליד הדלת", "blood ליד הדלת",
    # a worker is a person, "no exit" is a trapped one, and a picture is a word we do not know
    "יש עובד במעלית ליד קומה 3 ואין אור", "אין יציאה. המעלית ליד קומה 3 לא עובדת", "עובדת ליד הדלת", "עובדים ליד הדלת, לא", "יש עובדים ליד מנוע המעלית",
    "יש עובד לא עובד ליד הדלת", "אין יציאה ליד הדלת", "לא יוצאים ליד הדלת", "לא יכול לצאת ליד הדלת", "🆘 ליד הדלת", "ליד הדלת 😱", "ליד הדלת ❗", "🩸ליד הדלת",
    # a person near the door says nothing of danger, and nothing against it: it rings, as it did
    "ילד ליד הדלת", "מישהו ליד הדלת", "ליד הדלת אני", "לי ליד הדלת",
)
VERBS = ("נסגרה", "סגרה", "לחצה", "מעכה", "חתכה", "צבטה", "פגעה", "שרטה", "תפסה", "נתפסה", "נתקעה", "נסגר", "סגר", "לחץ", "מעך", "חתך", "צבט", "פגע", "נסגרו", "סגרו", "לחצו", "פגעו")
WHOM = ("", "לי", "לו", "לה", "לנו", "להם", "לילד", "לילדה", "לאמא", "לילדים")
THEN = ("", "הדלת", "ליד הדלת", "חזק", "ימין", "המעלית נתקעה", "וכואב", "בדלת", "מהדלת", "שוב", "2")


@pytest.mark.parametrize("words", INNOCENT)
def test_a_plain_message_about_a_place_is_no_hand(words):
    assert not is_danger("elevator", words)


@pytest.mark.parametrize("words", HAND)
def test_a_hand_a_person_and_a_doubt_ring(words):
    assert is_danger("elevator", words)
    assert is_danger("elevator", words.replace(",", "").replace(".", ""))


@pytest.mark.parametrize("mark", [". ", ", ", "\n", ' " ', " ... "])
def test_a_worker_after_a_mark_is_a_person(mark):
    assert is_danger("elevator", f"לא{mark}עובד ליד הדלת") and not is_danger("elevator", "לא עובד ליד הדלת")


def test_a_door_that_did_something_to_a_hand_rings_whatever_follows():
    silent = [text for verb, whom, then in product(VERBS, WHOM, THEN) if not is_danger("elevator", text := " ".join(w for w in ("הדלת", verb, whom, "ליד", then) if w))]
    assert silent == []


def in_282(words: str) -> bool:
    """The answer of 2.82, by the same rules without the "near"."""
    lex = danger_words._lexicon(True)
    return bool(rules.dangers(words, rules.tokenise(words, lex)[0], lex)[0])


@pytest.mark.parametrize("words", INNOCENT)
def test_the_innocent_messages_are_the_ones_that_rang(words):
    assert in_282(words)


@pytest.mark.parametrize("word", ["לחצה", "חזק", "בפנים", "בתוך", "לי", "ילד", "דם", "כואב", "נסגרה", "שוב", "רופא", "בלהבלה", "help"])
def test_one_word_that_is_not_plain_and_it_rings_as_before(word):
    for words in INNOCENT:
        assert is_danger("elevator", f"{words} {word}") and is_danger("elevator", f"{word} {words}"), (words, word)


@pytest.mark.parametrize("words", ["ליד", "וליד", "ליד\nהדלת", "רעש ליד, הדלת", ""])
def test_odd_texts_are_read(words):
    assert is_danger("elevator", words) == in_282(words)


@pytest.mark.parametrize("words, danger", [("יד נתקעה בדלת", False), ("ליד הדלת", False), ("יש אש ליד הדלת", True)])
def test_other_equipment_is_read_as_before(words, danger):
    assert is_danger("door", words) is danger
