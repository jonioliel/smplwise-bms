"""NOTICE-LENGTH-2830: a notice is stored and sent with at most 180 characters of body, and a longer one is cut without a word (notify_policy.render).
Every body whose text is fixed - nothing in it, or numbers only - is shorter than that, in both languages, with large numbers. A body with a name, a
place or a reason in it is not judged here: its length is the length of what is put in it."""
from __future__ import annotations

import re

from smplwise.services.notify_policy import SOURCES, render
from smplwise.services.notify_policy_en import TEMPLATES_EN

NUMBERS = {"number", "count", "devices", "minutes", "failed", "critical", "rules"}
BIG = "99999"


def test_a_fixed_body_is_never_cut():
    cut, judged = set(), 0
    for source in SOURCES:
        for lang, body in (("he", source.body), ("en", TEMPLATES_EN.get(source.key, ("", "", ""))[1])):
            holes = set(re.findall(r"\{(\w+)\}", body))
            if not body or not holes <= NUMBERS:
                continue
            judged += 1
            if render(source.key, dict.fromkeys(holes, BIG), lang)[1] != " ".join(body.format(**dict.fromkeys(holes, BIG)).split()):
                cut.add((source.key, lang))
    assert judged > 30, "the bodies were read"
    assert not cut


def test_what_to_do_comes_before_the_details():
    """Were it cut after all, the person still reads what happened and whom to turn to."""
    for lang, act, details in (("he", "פנה למנהל המערכת", "הוסרו"), ("en", "contact them", "Removed")):
        body = render("security.second_factor_reset", {}, lang)[1]
        assert 0 < body.index(act) < body.index(details)
