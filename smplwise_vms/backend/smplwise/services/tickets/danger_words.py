"""DANGER-WORDS-2820: does a free text speak of danger? The one answer for whoever reads the words of a stranger. The words themselves are data
(`intake_seed_he.json`: safety, safety_exact, safety_wide, fallen, no_answer, known, elevator, lift_stuck, lift_doubt, help_alone, calm, upkeep, plain) and the rules are those of `intake_rules`, so the intake queue and the report
stickers cannot disagree. Pure: no database, so it works while the automatic classification is off; the types that were turned off are given to it. An installation's own words
are in `intake.build_lexicon`; whoever has a connection asks that as well."""
from __future__ import annotations

import unicodedata
from dataclasses import replace
from functools import lru_cache

from . import intake_rules as rules


NEAR, HAND = frozenset({"ליד", "וליד", "שליד"}), "יד"


def _keys(words: str) -> frozenset[str]:
    return frozenset(rules.phrase_tokens(words))


# STICKER-DANGER-ASK-2830: three CLOSED lists. A word that is on none of them leaves the hand a hand: a needless ring is better than a hand in the door that nobody
# hears of. No word of a person, of a body, of a blow, of a door that closes, of "inside" and no "me" / "him" may be added here, nor
# "exit" ("there is no exit") or a word that is a person as well ("עובד" is one, and plain only right after "לא").
PLACES = _keys("דלת דלתות מעלית מעליות קיר קירות כפתור כפתורים לחצן לחצנים לוח פנל מסך מראה קומה קומת לובי כניסה מדרגות מסדרון חדר מחסן מנוע שער חניה חניון בניין "
               "רצפה תקרה שטיח חלון ארון דלפק")
THINGS = PLACES | _keys("רעש רעשים לכלוך כתם כתמים אבק פח זבל אשפה גרפיטי נזילה שלט מדבקה נורות מנורה תאורה אור אורות")
PLAIN = THINGS | _keys("הנורה והנורה שהנורה יש אין לא של עם גם מאוד קצת עדיין רועש רועשת מלוכלך מלוכלכת דולק דולקת דולקות שבור שבורה שבורים שבורות "
                       "תקול תקולה תקולים")  # "נורה" alone is also "was shot"
WORKS, NOT = _keys("עובד עובדת עובדים עובדות"), _keys("לא ולא שלא")


@lru_cache(maxsize=2)
def _lexicon(elevator: bool) -> rules.Lexicon:
    doubt = tuple(replace(e, kind="safety") for e in rules.seed_entries("lift_doubt"))
    return rules.seed_lexicon((*rules.seed_entries("elevator"), *doubt) if elevator else ())


def _beside(words: str, toks: list[rules.Tok]) -> frozenset[int]:
    """Where "ליד" is "near" ("יש לכלוך ליד הדלת") and no hand ("ל" + "יד"): a place we know stands right after it, and EVERY word of the message is plain.
    A picture ("🆘") is a word we do not know."""
    def is_plain(t: rules.Tok) -> bool:
        return (t.num is not None or t.key in NEAR or t.key in PLAIN or t.key[:1] in ("ו", "ש") and t.key[1:] in PLAIN
                or any(t.key.startswith(p) and t.key[len(p):] in THINGS for p in ("ה", "ב", "וה", "וב", "שה", "שב")))

    def works(i: int) -> bool:  # "לא עובדת", and not a worker
        return i > 0 and toks[i].key in WORKS and toks[i - 1].key in NOT and toks[i].joined and not toks[i].marked

    if any(unicodedata.category(ch) in ("So", "Sk", "Cn", "Co", "Cs") and ch not in "`´" for ch in words) or not all(is_plain(t) or works(i) for i, t in enumerate(toks)):
        return frozenset()
    return frozenset(i for i, (t, after) in enumerate(zip(toks, toks[1:]))
                     if t.key in NEAR and after.joined and (after.key in PLACES or after.key[:1] == "ה" and after.key[1:] in PLACES))


def is_danger(kind: str, words: str, off: frozenset[str] = frozenset()) -> bool:
    """`kind`: what the words are about ("elevator", "gate", ...; empty when it is not known). "Stuck" is a danger in an elevator only.
    `off`: the types the installation does not call urgent (`intake.danger_off`)."""
    lex = replace(_lexicon(kind == "elevator"), off=off)
    toks, _norm = rules.tokenise(words, lex)
    found = rules.dangers(words, toks, lex)[0]
    if kind == "elevator" and found:
        near = _beside(words, toks)
        found = [m for m in found if m.entry.tokens != (HAND,) or m.first not in near]  # nothing but a "near" is ever left out
    return bool(found)
