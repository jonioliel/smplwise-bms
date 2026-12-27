"""DANGER-WORDS-2820: does a free text speak of danger? The one answer for whoever reads the words of a stranger. The words themselves are data
(`intake_seed_he.json`: safety, safety_exact, safety_wide, fallen, no_answer, known, elevator, lift_stuck, lift_doubt, help_alone, calm, upkeep, plain) and the rules are those of `intake_rules`, so the intake queue and the report
stickers cannot disagree. Pure: no database, so it works while the automatic classification is off; the types that were turned off are given to it. An installation's own words
are in `intake.build_lexicon`; whoever has a connection asks that as well."""
from __future__ import annotations

from dataclasses import replace
from functools import lru_cache

from . import intake_rules as rules


NEAR, HAND = frozenset({"ליד", "וליד", "שליד"}), "יד"


@lru_cache(maxsize=2)
def _lexicon(elevator: bool) -> rules.Lexicon:
    doubt = tuple(replace(e, kind="safety") for e in rules.seed_entries("lift_doubt"))
    return rules.seed_lexicon((*rules.seed_entries("elevator"), *doubt) if elevator else ())


def _beside(toks: list[rules.Tok]) -> frozenset[int]:
    """STICKER-DANGER-ASK-2830: where "ליד" is near ("ליד הדלת") and no hand ("ל" + "יד"). "Near" has something after it in its sentence; without it, "a
    blow to the hand" is meant."""
    return frozenset(i for i, (t, after) in enumerate(zip(toks, toks[1:])) if t.key in NEAR and after.sentence == t.sentence)


def is_danger(kind: str, words: str, off: frozenset[str] = frozenset()) -> bool:
    """`kind`: what the words are about ("elevator", "gate", ...; empty when it is not known). "Stuck" is a danger in an elevator only.
    `off`: the types the installation does not call urgent (`intake.danger_off`)."""
    lex = replace(_lexicon(kind == "elevator"), off=off)
    toks, _norm = rules.tokenise(words, lex)
    if kind != "elevator":
        return bool(rules.dangers(words, toks, lex)[0])
    near = _beside(toks)
    toks = [replace(t, alts=tuple(a for a in t.alts if a != HAND)) if i in near else t for i, t in enumerate(toks)]
    # `dangers` reads the text once more for the older phrases: a hand it finds in a "near" is no hand there either
    return any(m.entry.tokens != (HAND,) or m.first not in near for m in rules.dangers(words, toks, lex)[0])
