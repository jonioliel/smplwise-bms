"""TEXTS-FLAKES-2660: a counted text for one, and for two where Hebrew has a word for it - the server's twin of frontend/src/i18n/count-form.ts.

`{n} חורים` with 1 reads `חור אחד` and `{n} gaps` reads `1 gap`; `{n} ימים` with 2 reads `יומיים`. Only the words of count_words.json (written
from the frontend's list by `node scripts/count_forms_check.mjs --sync`) change, and only right after a slot whose value is 1 (or 2); every
other text and number is filled exactly as before. contracts/count_forms_cases.json holds the cases both sides must answer alike.

- `fill(template, params)`: what i18n.fill calls when a value is 1 or 2; a template filled with `str.format` goes through `fmt`;
- `counted(n, "חורים")`: the same for a text built as an f-string (`f"... {counted(n, 'חורים')}"`).
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Mapping

_FINAL = {"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"}


@dataclass(frozen=True)
class Noun:
    one: str
    g: str = "m"
    two: str | None = None


@dataclass(frozen=True)
class Agree:
    m: str
    f: str
    g: str | None = None

    def as_(self, g: str) -> str:
        return self.f if g == "f" else self.m


@dataclass
class Lexicon:
    noun: dict[str, Noun] = field(default_factory=dict)
    pair: dict[str, Noun] = field(default_factory=dict)
    agree: dict[str, Agree] = field(default_factory=dict)
    through: frozenset[str] = frozenset()
    named: frozenset[str] = frozenset()
    subject_first: frozenset[str] = frozenset()
    time: frozenset[str] = frozenset()
    time_left: frozenset[str] = frozenset()
    en_noun: dict[str, str] = field(default_factory=dict)
    en_verb: dict[str, str] = field(default_factory=dict)


def _stem(w: str) -> str:
    return w[:-1] + _FINAL.get(w[-1], w[-1])


def _en_plural(w: str) -> str:
    if re.search(r"[^aeiou]y$", w):
        return f"{w[:-1]}ies"
    return f"{w}es" if re.search(r"(?:s|x|z|ch|sh)$", w) else f"{w}s"


@lru_cache(maxsize=1)
def _lexicon() -> Lexicon:
    words: dict[str, str] = json.loads((Path(__file__).parent / "count_words.json").read_text(encoding="utf-8"))
    of = {k: v.split(" ") for k, v in words.items() if k != "note"}
    lex = Lexicon(through=frozenset(of["heThrough"]), named=frozenset(of["heNamed"] + of["enNamed"]), subject_first=frozenset(of["heSubjectFirst"]),
                  time=frozenset(of["heTime"]), time_left=frozenset(of["heTimeLeft"]))
    for w in of["heM"]:
        lex.noun[f"{_stem(w)}ים"] = Noun(w)
    for w in of["heF"] + of["heIt"]:
        lex.noun[f"{w[:-1]}ות"] = Noun(w, "f")
    for e in of["heOther"]:
        one, g, many, *two = e.split(":")
        lex.noun[many] = Noun(one, g, two[0] if two else None)
    for e in of["hePair"]:
        one, g, many = e.split(":")
        lex.pair[many.replace("_", " ")] = Noun(one.replace("_", " "), g)
    for key in ("heAdjA", "heAdjB", "heAdjH", "heAdjY"):
        for w in of[key]:
            f, s = {"heAdjA": (f"{_stem(w)}ה", _stem(w)), "heAdjB": (f"{_stem(w)}ת", _stem(w)), "heAdjH": (w, w[:-1]), "heAdjY": (f"{w}ת", w)}[key]
            lex.agree[f"{s}ים"] = Agree(w, f, "m")
            lex.agree[f"{s}ות"] = Agree(w, f, "f")
    for w in of["hePast"]:
        lex.agree[f"{_stem(w)}ו"] = Agree(w, f"{_stem(w)}ה")
    for w in of["hePastH"]:
        lex.agree[f"{w[:-1]}ו"] = Agree(w, f"{w[:-1]}תה")
    for w in of["heFuture"]:
        lex.agree[f"{_stem(w)}ו"] = Agree(w, f"ת{w[1:]}")
    for e in of["heAgree"]:
        m, f, many, *f_many = e.split(":")
        lex.agree[many] = Agree(m, f)
        if f_many:
            lex.agree[f_many[0]] = Agree(m, f, "f")
    for w in of["en"]:
        lex.en_noun[_en_plural(w)] = w
    for target, key in ((lex.en_noun, "enOther"), (lex.en_verb, "enVerbs")):
        for e in of[key]:
            one, many = e.split(":")
            target[many] = one
    return lex


# what replaces a number and the words after it: (the text before the number, the text in its place, how much of the rest it stands for)
Form = tuple[str, str, int]

_HE_WORD = re.compile(r"([ \u00a0])([\u05d0-\u05ea]+)(?![\u05d0-\u05ea\u05f3\u05f4'\"\u05be-])")
_HE_PREFIX = re.compile(r"(^|[\s(\"\u201c\u00b7])([ובלמכהש]{1,3})[\u05be-]\Z")
_FREE = re.compile(r"(?:^|[\s(\[\"\u201c\u00b7:])\Z")
# RELEASE-2660-FIX: the number after "מתוך" is a total, not a count of the words after it ("{a} מתוך {n} מצלמות מחוברות" with 1 reads
# "1 מתוך 1 מצלמות מחוברות", never "1 מתוך מצלמה אחת מחוברת"); its digit and the words after it stay as written
_TOTAL = re.compile(r"(?:^|[\s(\u00b7])ו?מתוך\s\Z")
_HE_LEAD = re.compile(r"(^|[.\u00b7;:,(\n!?\u2013-]\s?|(?:^|\s)ב\S+\s|\s)((?:לא|כבר|כרגע|עכשיו)\s)?(היו\s)?([\u05d0-\u05ea]+)((?:\s(?:עוד|לפחות|כבר))?\s)\Z")


def _he_agree(lex: Lexicon, rest: str, g: str | None, verbs: bool) -> tuple[str, int, bool, str]:
    """The words after a counted noun that agree with it, in the singular: (text, length taken, any word changed, the gender used)."""
    words: list[tuple[str, str, Agree | None, str]] = []
    at = last = 0
    while m := _HE_WORD.match(rest, at):
        w = m.group(2)
        lead = w[0] if w not in lex.agree and len(w) > 3 and w[0] in "השו" else ""
        a = lex.agree.get(w[len(lead):])
        of = _HE_WORD.match(rest, m.end()) if w in ("של", "עם") else None  # "שאלות של ספקים ממתינות": both words are passed over
        if ((bool(g) and a.g != g) if a.g else not verbs) if a else not of and w not in lex.through:  # "... של חשבונות מקומיים": not the noun's
            break
        end = of.end() if of else m.end()
        words.append((m.group(1), lead, a, rest[at:end]))
        at = end
        if a:
            last = len(words)
    words = words[:last]
    used = g or next((a.g for _, _, a, _ in words if a and a.g), None) or "m"
    return "".join(f"{sp}{lead}{a.as_(used)}" if a else raw for sp, lead, a, raw in words), sum(len(raw) for *_, raw in words), last > 0, used


def _he_lead(lex: Lexicon, before: str, noun: Noun | None, g: str) -> str:
    """The verb right before the number, when the counted noun is its subject ("נמצאו {n} התאמות" -> "נמצאה התאמה אחת")."""
    m = _HE_LEAD.search(before)
    if not m:
        return before
    start, no, were, verb, tail = m.group(1), m.group(2) or "", m.group(3) or "", m.group(4), m.group(5)
    a = lex.agree.get(verb)
    if not a or verb in lex.subject_first or (noun and noun.one in lex.time and verb not in lex.time_left):
        return before
    if start == " " and not no and not were:  # a subject stands before it
        return before
    was = f"{lex.agree['היו'].as_(g)} " if were else ""
    return f"{before[:m.start()]}{start}{no}{was}{a.as_(g)}{tail}"


_NAMED = re.compile(r"(?:^|[^\u05d0-\u05eaA-Za-z])([\u05d0-\u05ea]+|[A-Za-z]+)\s\Z")


def _is_name(lex: Lexicon, before: str) -> bool:
    """Whether the number is the name of the thing before it ("בעמדה 1", "Floor 2"), not a count of what follows."""
    m = _NAMED.search(before)
    w = m.group(1).lower() if m else ""
    return bool(w) and (w in lex.named or (w[0] in "והבלמכש" and w[1:] in lex.named))


def _he_form(lex: Lexicon, before: str, rest: str, value: int) -> Form | None:
    prefix = _HE_PREFIX.search(before)
    signed = before[-1:] in ("+", "\u2212", "\u00b1")
    if not prefix and not signed and not _FREE.search(before):
        return None
    first = _HE_WORD.match(rest)
    if not first:
        return None
    word = first.group(2)
    verbs = not prefix or not re.search("[בלכמ]", prefix.group(2))

    def put(text: str, taken: int, noun: Noun | None = None, g: str | None = None) -> Form:
        if not prefix:
            ahead = _he_lead(lex, before, noun, g or (noun.g if noun else "m")) if value == 1 and not signed else before
            return ahead, f"1 {text}" if signed and value == 1 else text, taken
        swallow = text[0] == "ה" and prefix.group(2)[-1] in "בלכ" and word not in lex.noun
        return before[:-1], text[1:] if swallow else text, taken

    noun = lex.noun.get(word)
    article = ""
    if not noun and word[0] == "ה":
        noun = lex.noun.get(word[1:])
        article = "ה" if noun else ""
    if value == 2:
        return put(article + noun.two, first.end(), noun) if noun and noun.two and not signed else None
    following = _HE_WORD.match(rest, first.end())
    if following:
        whole = lex.pair.get(f"{word} {following.group(2)}")
        head = whole or lex.pair.get(word)
        if head:
            name = whole.one if whole else f"{head.one} {following.group(2)}"
            text, taken, _, _ = _he_agree(lex, rest[following.end():], head.g, verbs)
            return put(f"{name} {'אחת' if head.g == 'f' else 'אחד'}{text}", following.end() + taken, head)
    elif word in lex.pair:
        only = lex.pair[word]
        return put(f"{only.one} {'אחת' if only.g == 'f' else 'אחד'}", first.end(), only)
    if not noun:
        text, taken, hit, g = _he_agree(lex, rest, None, verbs)
        if not hit:
            return None
        return put(text[1:], taken, None, g) if word[0] == "ה" and word not in lex.agree else (before, f"1{text}", taken)
    text, taken, _, _ = _he_agree(lex, rest[first.end():], noun.g, verbs)
    each = re.search(r"(?:^|\s)כל \Z", before)
    number = "" if article or each or signed else " אחת" if noun.g == "f" else " אחד"
    form = put(f"{article}{noun.one}{number}{text}", first.end() + taken, noun)
    return (before[:-3], form[1], form[2]) if article and each else form


_EN_WORD = re.compile(r"([ \u00a0])([A-Za-z][A-Za-z'\u2019-]*)(?![A-Za-z=])")
_EN_BREAK = frozenset("a an and are as at be been between both by can did do for from had has have in into is its no not of off on or over pass per than that the their then this to two until was were which while will with without".split(" "))
_EN_OF = re.compile(r" (?:of|in|on) the [a-z]+(?: [a-z]+)?(?= (?:are|were|have|aren't|weren't|haven't) )")
_EN_THROUGH = frozenset(("still", "also", "already", "now", "that", "which", "just"))


def _en_form(lex: Lexicon, before: str, rest: str) -> Form | None:
    if re.search(r"[\d.\u2013/-]\Z", before):  # a range, a decimal, a fraction ("{a}/{n} cameras": RELEASE-2660-FIX, as in Hebrew)
        return None
    # no noun, the verb follows the number: "{n} are off", "{n} need a look", "{n} of them are waiting"
    bare = re.match(r"((?: of (?:them|these))? )([a-z']+)(?![A-Za-z=])", rest)
    said = lex.en_verb.get(bare.group(2)) if bare else None
    if bare and said and bare.group(2) not in lex.en_noun.values():
        return before, f"1{bare.group(1)}{said}", bare.end()
    at = 0
    text = ""
    found = False
    for _ in range(4):
        m = _EN_WORD.match(rest, at)
        if not m:
            break
        w = m.group(2)
        low = w.lower()
        dash = low.rfind("-") + 1  # "camera-days": its last word is counted
        whole = lex.en_noun.get(low)
        one = whole or (lex.en_noun.get(low[dash:]) if dash else None)
        if one:
            head = 0 if whole else dash
            # the word's own case: "NVRs" -> "NVR", "People" -> "Person"
            text += m.group(1) + w[:head] + (w[head:head + len(one)] if low.startswith(one, head) else w[head] + one[1:])
            found = True
        elif low in _EN_BREAK:
            return None
        else:
            text += m.group(0)
        at = m.end()
        if found:
            break
    if not found:
        return None
    of = _EN_OF.match(rest, at)  # "cameras of the floor are": the verb is the cameras'
    passed = of.group(0) if of else ""
    ahead = at + len(passed)
    while m := _EN_WORD.match(rest, ahead):
        verb = lex.en_verb.get(m.group(2).lower())
        ahead = m.end()
        if verb:
            text += f"{passed}{m.group(1)}{verb}"
            at = ahead
            break
        if m.group(2).lower() not in _EN_THROUGH:
            break
        passed += m.group(0)
    if re.search(r"(?:^|[^A-Za-z])(?:every|last|past|next|first|previous)\s\Z", before, re.I):
        return before, text[1:], at
    every = re.search(r"(?:^|[^A-Za-z])(a|A)ll\s\Z", before)
    if every:
        return f"{before[:-4]}{'The' if every.group(1) == 'A' else 'the'}", text, at
    there = re.search(r"(?:^|[^A-Za-z])[Tt]here (are|were)(\s(?:still |now )?)\Z", before)
    if there:
        return f"{before[:there.start(1)]}{lex.en_verb[there.group(1)]}{there.group(2)}", f"1{text}", at
    return before, f"1{text}", at


_SLOT = re.compile(r"\{(\w+)\}")


def _small(value: Any) -> int:
    """1 or 2 when the value is that count, else 0 (a bool is not a count)."""
    if isinstance(value, bool):
        return 0
    if isinstance(value, int):
        return value if value in (1, 2) else 0
    if isinstance(value, float):
        return 0
    return {"1": 1, "2": 2}.get(value, 0) if isinstance(value, str) else 0


def has_small(params: Mapping[str, Any]) -> bool:
    """Whether any value is a count the forms know (the cheap test before `fill`)."""
    return any(_small(v) for v in params.values())


def fill(template: str, params: Mapping[str, Any]) -> str:
    """`template` with its `{name}` slots filled in one pass, and the words after a count of one (two) in the form that count takes; a
    slot without a value stays as written."""
    lex = _lexicon()
    out = ""
    at = 0
    for m in _SLOT.finditer(template):
        if m.start() < at:
            continue
        out += template[at:m.start()]
        at = m.end()
        if m.group(1) not in params:
            out += m.group(0)
            continue
        value = params[m.group(1)]
        n = 0 if _is_name(lex, out) or _TOTAL.search(out) else _small(value)
        rest = template[at:] if n else ""
        form = (_he_form(lex, out, rest, n) or (_en_form(lex, out, rest) if n == 1 else None)) if n else None
        if form:
            out = form[0] + form[1]
            at += form[2]
        else:
            out += str(value)
    return out + template[at:]


def counted(n: Any, words: str, before: str = "") -> str:
    """`n` with the words it counts: `counted(1, "חורים")` is `חור אחד`, `counted(3, "חורים")` is `3 חורים`. `before`: the text right before the
    number when the form depends on it (a joined prefix: `counted(1, "קומות", "ב־")` is `בקומה אחת`)."""
    return fill(f"{before}{{n}} {words}", {"n": n})


_PLAIN = re.compile(r"[^{}]*(?:\{\w+\}[^{}]*)*")


def fmt(template: str, /, **params: Any) -> str:
    """`template.format(**params)` with the counted words in the form of their count: the label tables of the reports (`LABELS[lang][...]`)
    are filled with it. A template with a format spec, an attribute or an escaped brace is filled by `str.format` alone."""
    return fill(template, params) if has_small(params) and _PLAIN.fullmatch(template) else template.format(**params)
