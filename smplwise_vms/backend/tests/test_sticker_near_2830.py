"""STICKER-DANGER-ASK-2830: on the sticker of an elevator "ליד" ("near") is no hand ("ל" + "יד"), which is a sign of a trapped person there. "Near" has
something after it; at the end of a sentence it is "to the hand". Pure: the words only."""
from __future__ import annotations

import pytest

from smplwise.services.tickets.danger_words import is_danger


@pytest.mark.parametrize("words", [
    "יש רעש ליד המעלית", "הכפתור ליד הדלת לא עובד", "הנורה ליד הדלת לא עובדת", "נזילה ליד הכניסה", "ליד הדלת", "רעש ליד הדלת וליד הכפתור",
    "הכפתור שליד הדלת שבור", "מלוכלך. ליד הדלת יש כתם",
])
def test_near_is_not_a_hand(words):
    assert not is_danger("elevator", words)


@pytest.mark.parametrize("words", [
    "יד נתקעה בדלת", "היד שלי בדלת", "נתקעה לי היד ליד הכפתור", "אדם לכוד ליד קומה 3", "יד ליד הדלת", "ליד הדלת, היד בפנים", "קיבלתי מכה ליד",
    "קיבלתי מכה ליד. הדלת נסגרה מהר", "הדלת נסגרה לי על היד",
    "אדם ליד הדלת לכוד", "אנחנו ליד קומה 3 ולא יוצאים", "מישהו צועק ליד המעלית",  # a phrase around "near" is not lost with it
])
def test_a_hand_and_a_person_stay_a_danger(words):
    assert is_danger("elevator", words)


@pytest.mark.parametrize("words, danger", [("יד נתקעה בדלת", False), ("ליד הדלת", False), ("יש אש ליד הדלת", True)])
def test_other_equipment_is_read_as_before(words, danger):
    assert is_danger("door", words) is danger
