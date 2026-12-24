"""DANGER-WORDS-2820: does a free text speak of danger? The one answer for whoever reads the words of a stranger. The words themselves are data
(`intake_seed_he.json`: safety, safety_wide, elevator, calm) and the rules are those of `intake_rules`, so the intake queue and the report
stickers cannot disagree. Pure: no database and no setting, so it works while the automatic classification is off. An installation's own words
are in `intake.build_lexicon`; whoever has a connection asks that as well."""
from __future__ import annotations

from functools import lru_cache

from . import intake_rules as rules


@lru_cache(maxsize=2)
def _lexicon(elevator: bool) -> rules.Lexicon:
    return rules.seed_lexicon(rules.seed_entries("elevator") if elevator else ())


def is_danger(kind: str, words: str) -> bool:
    """`kind`: what the words are about ("elevator", "gate", ...; empty when it is not known). "Stuck" is a danger in an elevator only."""
    lex = _lexicon(kind == "elevator")
    toks, _norm = rules.tokenise(words, lex)
    return bool(rules.dangers(words, toks, rules.find_matches(toks, lex), lex)[0])
