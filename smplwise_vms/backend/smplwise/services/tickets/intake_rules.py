"""CR-INTAKE99 section 4 (slice 1): the rule-based extraction of a free-text request. A PURE module: no SQL, no I/O, no network, no
model - `suggest(text, lexicon)` turns a message into a SUGGESTION (department / category / place / urgency / title) with the phrase
that produced every field ("evidence", offsets into the original text), a confidence and flags. A human always decides; nothing here
creates, assigns or sends anything.

Design rules kept here (record 4.2 / 4.8):
- whole-token matching only, after normalisation applied to BOTH the text and every lexicon phrase (niqqud removed, final letters
  folded, quotes unified, digits folded to ASCII, runs of one letter collapsed, Latin lower-cased);
- Hebrew proclitics (ו ה ב ל מ ש כ) are tried as ALTERNATIVES and only when the stem is itself a lexicon word and not a stop-list word;
- the LONGEST phrase wins across all kinds ("דלת מעלית" is a lift, not a door; "לא בוער" is "not urgent", not a fire);
- a safety trigger is taken back only by a negation right before it, with nothing but a space between them ("אין אש"; flag `safety_negated`).
  "המעלית לא עובדת, אש בפיר" is a fire (DANGER-WORDS-2820); words that only look like a danger ("גלאי עשן", "דלת אש") are the seed's `calm` list, and only as one
  expression, without punctuation inside;
- numbers that are a time, a date, a price or a phone fragment are masked before any place rule runs;
- abstain over guess: a tie, or a score below 2, leaves the field empty with confidence `low`/`none`.
Offsets are into the ORIGINAL text; the stored text is never changed."""
from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass, field, replace
from functools import lru_cache
from itertools import product
from pathlib import Path
from typing import Any, Iterable

SEED_PATH = Path(__file__).with_name("intake_seed_he.json")
TITLE_MAX = 120
TITLE_MIN = 8
LAYER = {"cat": "cat", "loc": "loc", "high": "urg", "high_weak": "urg", "low": "urg", "grat": "misc", "follow": "misc"}
GAP_MAX = 1  # unrelated tokens allowed inside a multi-token phrase
# DANGER-SETTINGS-2820: the kinds of danger a manager may turn off, in the order of the page, and those of them where a life may depend on it.
URGENT_TYPES = ("U-fire", "U-gas", "U-trapped", "U-medical", "U-electric", "U-help", "U-marked", "U-flood", "U-security")  # U-marked: "dangerous", chosen on a sticker's page; it has no words
LIFE_TYPES = URGENT_TYPES[:7]
GAP_FALL = 7  # "נפל במדרגות בקומה 3 ליד המעלית ולא זז"; whether it is a person is asked separately (`_a_person_fell`)
NEG_WINDOW = 2  # of the rules before DANGER-WORDS-2820 only (`known_dangers`)
GAP_WIDE = 4  # the same for the seed's `safety_wide` ("תקועים כבר חצי שעה במעלית")
EXACT_WEIGHT = 3.0  # of the seed's `safety_exact`: "במערכת אש" (fire in the system) stands although "מערכת אש" is calm
SEED_WEIGHT = 2.0
POLITE = "C-polite"  # the calm group of a polite request for help
SINGLE = "C-fire-single"  # the calm group of one extinguisher, one hose, one cabinet
CIGARETTE = "C-cigarette"  # "זה לא עשן סיגריות" says that there is smoke, and not of a cigarette
SYSTEM = "C-fire-system"  # the calm group of what protects a whole building
DRILL = "C-drill"  # the calm group of a drill
DETECTOR = "C-detector"  # the calm group of one smoke detector
ROUTINE = "routine"  # the rule of the `calm_routine` list: the only expressions that take down what was urgent before DANGER-WORDS-2820
CUSTOM = "U-custom"  # the rule of an urgent word of the installation's own list
NAME_WEIGHT = 3.0
PREFIX_LETTERS = "והבלמשכ"
_FINALS = str.maketrans({"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"})
_ARABIC = {"ة": "ه", "ى": "ي"}
_ARABIC_PREFIXES = ("و", "ف", "ب", "ل", "ك", "ال", "لل", "وال", "فال", "بال", "كال", "ول", "وب", "ولل", "وبال")
_QUOTE1 = {"׳": "'", "’": "'", "‘": "'", "`": "'", "´": "'", "ʼ": "'"}
_QUOTE2 = {"״": '"', "”": '"', "“": '"'}
_MASKS = (
    re.compile(r"\d{1,2}:\d{2}(?::\d{2})?"),                       # a time
    re.compile(r"\d{1,2}/\d{1,2}(?:/\d{2,4})?"),                   # a date
    re.compile(r"(?:₪\s?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?(?:₪|ש\"ח|שח|ש'ח))"),  # a price
    re.compile(r"\d{2,3}-\d{6,7}"),                                # a phone number with a dash
    re.compile(r"\d{6,}"),                                         # a long number (phone / id)
)
_TOKEN = re.compile(r"(?:(?<=\s)|^)-\d+|[\w'\"]+", re.UNICODE)
_NUM = re.compile(r"^-?\d{1,4}$")
_SENTENCE = re.compile(r"[.?!\n]")


@dataclass(frozen=True)
class Entry:
    """One lexicon phrase. kind: cat | loc | safety | calm (looks like a danger and is not) | high | high_weak | low | grat | follow. target: `domain:<name>` / `cat:<id>` /
    `loc:<id>` / a rule id. weight: per-token score (seed 2, the installation's own names 3, generic words 1)."""

    tokens: tuple[str, ...]
    kind: str
    target: str
    weight: float = SEED_WEIGHT
    rule: str = ""
    gap: int = GAP_MAX

    @property
    def score(self) -> float:
        return self.weight * len(self.tokens)


@dataclass
class Lexicon:
    entries: list[Entry] = field(default_factory=list)
    stop: frozenset[str] = frozenset()
    negation: frozenset[str] = frozenset()
    numbers: dict[str, int] = field(default_factory=dict)
    ordinals: dict[str, int] = field(default_factory=dict)
    floor_words: frozenset[str] = frozenset()
    ground_words: frozenset[str] = frozenset()
    building_words: frozenset[str] = frozenset()
    room_words: frozenset[str] = frozenset()
    emergency_rules: frozenset[str] = frozenset()
    domain_category: dict[str, str] = field(default_factory=dict)  # seed domain -> installation category id (configurer's mapping)
    category_names: dict[str, str] = field(default_factory=dict)   # category id -> name (for the title fallback; never matched)
    vocab: frozenset[str] = frozenset()
    place_words: frozenset[str] = frozenset()
    index: dict[str, list[Entry]] = field(default_factory=dict)
    calm_equipment: frozenset[str] = frozenset()  # calm groups that hold only beside a word of upkeep
    beep_groups: frozenset[str] = frozenset()  # of these, the ones for which a beep is upkeep: a flat battery. A panel that beeps may be an alarm
    known: "Lexicon | None" = None  # the phrases and negations of danger before DANGER-WORDS-2820, with the installation's own: what they find stays a danger
    denial: frozenset[str] = frozenset()  # "not": right before an ordinary explanation it says that this is NOT the explanation
    words: dict[str, frozenset[str]] = field(default_factory=dict)  # single words by list (`words` of the seed): things that fall, people, "beside", ...
    stems: frozenset[str] = frozenset()  # "пожар*" of the seed, without the star: any ending
    off: frozenset[str] = frozenset()  # DANGER-SETTINGS-2820: of URGENT_TYPES, those the installation does not call urgent

    def finish(self) -> "Lexicon":
        vocab: set[str] = set()
        index: dict[str, list[Entry]] = {}
        for e in self.entries:
            vocab.update(e.tokens)
            index.setdefault(e.tokens[0], []).append(e)
        self.place_words = (self.floor_words | self.ground_words | self.building_words | self.room_words
                            | frozenset({MINUS, BASEMENT, ROOF, STAIRS}))
        # a proclitic is stripped off a place word and off a number word too ("בקומה", "בחדר", "השלישית")
        self.vocab = frozenset(vocab).union(*self.words.values()) | self.place_words | frozenset(self.numbers) | frozenset(self.ordinals)
        self.index = index
        self.stems = frozenset(w[:-1] for w in vocab if w.endswith("*"))
        return self


# ---------------------------------------------------------------- normalisation

def _is_niqqud(ch: str) -> bool:
    cp = ord(ch)
    return 0x0591 <= cp <= 0x05C7 and cp != 0x05BE


def normalise(text: str) -> tuple[str, list[int]]:
    """(normalised text, index map). The normalised string has one character per kept original character, so `map[i]` is the
    original index of normalised character i. Removing niqqud shortens it; everything else is 1:1."""
    out: list[str] = []
    idx: list[int] = []
    for i, ch in enumerate(text):
        if _is_niqqud(ch) or ch == "ـ" or unicodedata.combining(ch):
            continue
        if ch == "־":  # maqaf -> space
            c = " "
        else:
            if ch.isdigit():
                d = unicodedata.digit(ch, None)
                if d is not None:
                    ch = str(d)
            c = _QUOTE1.get(ch) or _QUOTE2.get(ch) or ch
            c = c.lower().translate(_FINALS)
            if c.isalpha():  # one spelling of a letter: أ إ آ -> ا, ё -> е (the text and the lexicon both pass here)
                c = unicodedata.normalize("NFD", c)[0]
                c = _ARABIC.get(c, c)
            if len(c) != 1:
                c = c[0]
        out.append(c)
        idx.append(i)
    s = "".join(out)
    for rx in _MASKS:
        s = rx.sub(lambda m: "§" * len(m.group(0)), s)
    return s, idx


def key_of(token: str) -> str:
    """The matching key of one token: quotes removed, runs of one letter collapsed (never inside a number)."""
    t = token.replace("'", "").replace('"', "")
    if any(c.isdigit() for c in t):
        return t
    return re.sub(r"(.)\1+", r"\1", t)


MINUS, BASEMENT, ROOF, STAIRS = (key_of(normalise(w)[0]) for w in ("מינוס", "מרתף", "גג", "מדרגות"))  # keys: finals folded, runs collapsed


def phrase_tokens(phrase: str) -> tuple[str, ...]:
    norm, _ = normalise(phrase)
    return tuple(key_of(m.group(0)) + ("*" if norm[m.end():m.end() + 1] == "*" else "") for m in _TOKEN.finditer(norm) if key_of(m.group(0)))


@dataclass(frozen=True)
class Tok:
    key: str
    start: int  # offsets into the ORIGINAL text
    end: int
    num: int | None
    alts: tuple[str, ...]
    sentence: int = 0
    joined: bool = False  # nothing but a space or a maqaf since the token before it: no word that was masked, no punctuation, no new line
    marked: bool = False  # a quotation mark that stands alone is between them: it is no word and hides no danger, and a negation does not reach over it


def _strip_options(key: str, lex: Lexicon) -> tuple[str, ...]:
    """Proclitic stripping as alternatives (record 4.2 step 8): the stem must be a lexicon word of at least 2 letters and the
    token must not be a stop-list word."""
    if key in lex.stop:
        return (key,)
    if not "א" <= key[:1] <= "ת":
        return _other_scripts(key, lex)
    if len(key) == 2 and key[0] in PREFIX_LETTERS and key[1:] == ROOF[:1]:  # "הגג" collapses to "הג": the one 1-letter stem
        return (key, ROOF)
    if len(key) < 3:
        return (key,)
    alts = [key]
    for n in (1, 2, 3):
        if len(key) - n < 2:
            break
        pre, stem = key[:n], key[n:]
        if not all(c in PREFIX_LETTERS for c in pre):
            continue
        if n == 2 and not (pre[0] in "ושמבלכ" and (pre[1] in "בלמכה" or pre[0] == "ו")):
            continue
        if n == 3 and not (pre[0] == "ו" and pre[1] == "ש" and pre[2] in "בלמכה"):
            continue
        if stem in lex.vocab and stem not in lex.stop:
            alts.append(stem)
    return tuple(dict.fromkeys(alts))


def _other_scripts(key: str, lex: Lexicon) -> tuple[str, ...]:
    """Arabic, Russian, English: the word itself, an Arabic word without the letters attached to it, and the stems it begins with."""
    forms = [key]
    if "\u0600" <= key[:1] <= "\u06ff":
        forms += [key[len(p):] for p in _ARABIC_PREFIXES if key.startswith(p) and len(key) - len(p) >= 2]
    alts = [key, *(f for f in forms[1:] if f in lex.vocab)]
    alts += [f[:n] + "*" for f in forms for n in range(3, len(f) + 1) if f[:n] in lex.stems]
    return tuple(dict.fromkeys(alts))


def _is_mark(ch: str) -> bool:
    return ch in "'\"" or ch in _QUOTE1 or ch in _QUOTE2


def _only_space(between: str) -> bool:
    return all((ch.isspace() and ch != "\n") or ch == "־" or _is_mark(ch) or unicodedata.category(ch) == "Cf" or unicodedata.combining(ch) for ch in between)


def tokenise(text: str, lex: Lexicon) -> tuple[list[Tok], str]:
    norm, idx = normalise(text)
    toks: list[Tok] = []
    end = sentence = 0
    for m in _TOKEN.finditer(norm):
        raw = m.group(0)
        if "§" in raw:
            continue
        key = key_of(raw)
        if not key:  # a mark that stands alone, also one that is left of a hidden "05:30"
            continue
        num = int(key) if _NUM.match(key) else None
        s, e = idx[m.start()], idx[m.end() - 1] + 1
        sentence += _SENTENCE.search(text[end:s]) is not None
        toks.append(Tok(key, s, e, num, (key,) if num is not None else _strip_options(key, lex), sentence, bool(toks) and _only_space(text[end:s]),
                        any(map(_is_mark, text[end:s]))))
        end = e
    return toks, norm


# ---------------------------------------------------------------- phrase matching

@dataclass(frozen=True)
class Match:
    entry: Entry
    first: int
    last: int  # token positions, inclusive
    at: tuple[int, ...]  # the tokens of the phrase itself, without what sits between them


def _find(entry: Entry, toks: list[Tok], first: int) -> tuple[int, ...]:
    """The token positions of `entry` starting at `first`, or (). `entry.gap` unrelated tokens may sit inside a multi-token phrase.
    A phrase without a gap is one expression: a comma, a full stop or a new line inside it and it is not that expression ("הדלת, אש" is no fire door)."""
    at = [first]
    left = entry.gap
    for t in entry.tokens[1:]:
        for skip in range(left + 1):
            pos = at[-1] + 1 + skip
            if pos < len(toks) and t in toks[pos].alts:
                break
        else:
            return ()
        if entry.gap == 0 and not toks[pos].joined:
            return ()
        left -= skip
        at.append(pos)
    return tuple(at)


def _every_match(toks: list[Tok], lex: Lexicon) -> list[Match]:
    found: list[Match] = []
    for i, tk in enumerate(toks):
        for alt in tk.alts:
            for e in lex.index.get(alt, ()):
                at = _find(e, toks, i)
                if at:
                    found.append(Match(e, i, at[-1], at))
    found.sort(key=lambda m: (-(m.last - m.first + 1), -m.entry.score, m.first, m.entry.target))
    return found


def _longest(found: Iterable[Match], layers: dict[str, str] = LAYER) -> list[Match]:
    # the longest phrase wins WITHIN a layer (category / location / urgency / courtesy / danger); a word may serve two layers at once
    # ("ריח גז" is both a safety trigger and a safety-category word), but never two phrases of one layer
    claimed: dict[str, set[int]] = {}
    chosen: list[Match] = []
    for m in found:
        taken = claimed.setdefault(layers.get(m.entry.kind, m.entry.kind), set())
        span = range(m.first, m.last + 1)
        if any(p in taken for p in span):
            continue
        taken.update(span)
        chosen.append(m)
    chosen.sort(key=lambda m: m.first)
    return chosen


def find_matches(toks: list[Tok], lex: Lexicon) -> list[Match]:
    """Everything but the danger (`dangers`)."""
    return _longest(m for m in _every_match(toks, lex) if m.entry.kind in LAYER)


# ---------------------------------------------------------------- place rules

_FUNCTION = frozenset({"של", "ה", "זה", "הזה", "ליד", "עם", "לא", "יש", "אין"})
_BUILDING_WORDS = frozenset({"צפוני", "דרומי", "מערבי", "מזרחי", "ראשי", "חדש", "ישן", "מרכזי"})


def _num_at(toks: list[Tok], i: int, lex: Lexicon) -> int | None:
    if i >= len(toks):
        return None
    t = toks[i]
    if t.num is not None:
        return t.num
    for alt in t.alts:  # "השלישית" -> "שלישית"
        if alt in lex.numbers:
            return lex.numbers[alt]
        if alt in lex.ordinals:
            return lex.ordinals[alt]
    return None


def _part(text: str, toks: list[Tok], first: int, last: int) -> str:
    return " ".join(text[toks[first].start:toks[last].end].split())


def place_parts(text: str, toks: list[Tok], lex: Lexicon) -> list[dict[str, Any]]:
    """The place rules of record 4.5 as text parts: [{rule, text, start, end}] in reading order."""
    used: set[int] = set()
    parts: list[dict[str, Any]] = []

    def add(rule: str, label: str, first: int, last: int) -> None:
        used.update(range(first, last + 1))
        parts.append({"rule": rule, "text": label, "start": toks[first].start, "end": toks[last].end})

    for i, t in enumerate(toks):
        if i in used:
            continue
        k = next((a for a in t.alts if a in lex.place_words), t.key)  # "בקומה" -> "קומה"
        if k in lex.floor_words:
            n = _num_at(toks, i + 1, lex)
            if n is not None and -9 <= n <= 120 and (i + 1) not in used:
                add("P-floor-num", f"קומה {n}", i, i + 1)
                continue
            if i + 1 < len(toks) and toks[i + 1].key in lex.ground_words:
                add("P-floor-ground", "קומת קרקע", i, i + 1)
                continue
        if k == MINUS:
            n = _num_at(toks, i + 1, lex)
            if n is not None and 0 < n <= 9:
                add("P-floor-neg", f"קומה -{n}", i, i + 1)
                continue
        if t.num is not None and t.num < 0 and t.num >= -9:
            add("P-floor-neg", f"קומה {t.num}", i, i)
            continue
        if k in lex.ground_words:
            add("P-floor-ground", "קומת קרקע" if k == "קרקע" else _part(text, toks, i, i), i, i)
            continue
        if k == BASEMENT:
            add("P-floor-neg", "מרתף", i, i)
            continue
        if k == ROOF:
            add("P-roof", "גג", i, i)
            continue
        if k in lex.building_words and i + 1 < len(toks) and (i + 1) not in used:
            nxt = toks[i + 1]
            letter = len(nxt.key) == 1 and nxt.key.isalpha()
            if (nxt.num is not None and nxt.num > 0) or letter or (nxt.key in _BUILDING_WORDS and nxt.key not in _FUNCTION):
                add("P-building", _part(text, toks, i, i + 1), i, i + 1)
                continue
        if k in lex.room_words and i + 1 < len(toks) and (i + 1) not in used:
            nxt = toks[i + 1]
            if nxt.num is not None and nxt.num > 0:
                add("P-room", _part(text, toks, i, i + 1), i, i + 1)
                continue
        if k == STAIRS:
            first = i - 1 if i and toks[i - 1].key == "חדר" and (i - 1) not in used else i
            add("P-stairs", "חדר מדרגות", first, i)
            continue
    parts.sort(key=lambda p: p["start"])
    return parts


# ---------------------------------------------------------------- the suggestion

def _confidence(top: float, second: float) -> str:
    if top >= 3 and top >= 2 * second:
        return "high"
    if top >= 2 and top > second:
        return "medium"
    return "low"


def _ev(text: str, toks: list[Tok], m: Match) -> list[Any]:
    return [toks[m.first].start, toks[m.last].end, m.entry.rule or m.entry.target]


def _title(text: str) -> str:
    for chunk in _SENTENCE.split(text):
        chunk = " ".join(chunk.split())
        if chunk:
            if len(chunk) <= TITLE_MAX:
                return chunk
            cut = chunk[:TITLE_MAX]
            if " " in cut:
                cut = cut.rsplit(" ", 1)[0]
            return cut.rstrip(" ,;:-")
    return ""


_BEFORE_NOT = re.compile("^(?:וש|ו|ש)?(?:ב(?=(?:לא|אינ)$))?")


def _says(tok: Tok, words: frozenset[str]) -> bool:
    """"לא", "ולא", "שאין", "בלא". No other letter comes off a negation: "מלא" is full, not "no" (DANGER-NEGATION-2812)."""
    return bool(set(tok.alts) & words) and (tok.key in words or not "א" <= tok.key[:1] <= "ת" or _BEFORE_NOT.sub("", tok.key) in words)


def _negated(m: Match, toks: list[Tok], lex: Lexicon) -> bool:
    """A negation takes a danger back only right before it: no other word, no punctuation, no new line (the next message) and no "ו" (and) between them. In doubt it is a danger."""
    if not m.first:
        return False
    before, word = toks[m.first - 1], toks[m.first]
    if not all(toks[i].joined and not toks[i].marked and not toks[i].key in lex.words["turn"] for i in range(m.first + 1, m.last + 1)):
        return False  # "אין ריח, דליפת גז", "לא ריח אבל גז": the phrase itself runs over a comma or a "but"
    return _says(before, lex.negation) and word.joined and not word.marked and not (word.key[0] == "ו" and word.key != m.entry.tokens[0])


def _denied(m: Match, toks: list[Tok], lex: Lexicon) -> bool:
    """"זה לא בדיקה", "זה לא הסוללה", "not the battery": the ordinary explanation is turned down, so it explains nothing."""
    at = m.first - 1
    if at > 0 and toks[at].joined and toks[at].key == "the":
        at -= 1
    return at >= 0 and toks[at + 1].joined and _says(toks[at], lex.denial)


def _calms(calm: Match, m: Match) -> bool:
    """A calm expression (never one word alone) quiets only the words it is made of: "גלאי עשן" its own עשן, not a longer phrase and not
    another danger beside it."""
    stronger = m.entry.weight > calm.entry.weight and len(m.at) == len(calm.at)
    return len(calm.at) > 1 and calm.first <= m.first and m.last <= calm.last and not stronger


def _a_person_fell(m: Match, toks: list[Tok], lex: Lexicon) -> bool:
    """"נפל ולא זז" is a person, unless the words right beside it say that a thing fell ("נפל החשמל", "המסך נפל") or that a thing does not answer ("והשער לא זז"). A thing
    anywhere else in the message changes nothing: "הדלת נעולה, היא נפלה ולא מגיבה". In doubt it is a person."""
    def named(name: str, i: int) -> str | None:
        return next((a for a in toks[i].alts if a in lex.words[name]), None)

    def of_whom(i: int) -> bool:  # "הטלפון של אמא": the word belongs to the one before it
        return i > 0 and toks[i].joined and named("of", i - 1) is not None

    def subject(i: int) -> bool:  # a thing, and not "from", "in", "beside" or "on" it
        stem = named("things", i)
        before = i - 2 if i > 1 and toks[i - 1].key in ("the", "a", "an") else i - 1
        attached = set(toks[i].key[:len(toks[i].key) - len(stem or "")]) & set("מבל") if "א" <= toks[i].key[:1] <= "ת" else ()
        return stem is not None and not attached and not (before >= 0 and named("beside", before))

    def beside(i: int, step: int) -> str:
        """What stands next to word i in the same run of words, over words that only describe it: "thing", "person" or nothing we know."""
        for _ in range(4):
            if not (0 <= i + step < len(toks)) or not toks[max(i, i + step)].joined:
                return ""
            i += step
            if (named("people", i) or named("pronouns", i)) and not of_whom(i):
                return "person"
            if subject(i):
                return "thing"
            if not (of_whom(i) or named("describes", i) or named("of", i) or toks[i].num is not None):
                return ""
        return ""

    last = m.last
    if m.entry.kind == "no_answer":  # "הילד לא מגיב", and not "לא מגיב להודעות"
        return not (last + 1 < len(toks) and toks[last + 1].joined and toks[last + 1].key[0] in "לב" and named("messages", last + 1))
    fell, no = m.at[0], m.at[1]
    if beside(fell, -1) == "person":
        return True
    for i in range(fell + 1, no):
        if named("upon", i):  # "נפל על המנקה", "נפל עם הטכנאי": on whom, unless it is a thing or a place
            on = i + 2 if toks[i + 1].key in ("the", "a", "an", "my") else i + 1
            if on < no and not named("things", on) and not named("grounds", on) and not lex.place_words.intersection(toks[on].alts):
                return True
        if named("on_someone", i):  # "נפל עליו"
            return True
        if named("people", i) and not of_whom(i) and not (i == no - 1 and named("answers", last)):
            return True
    return "thing" not in (beside(fell, -1), beside(fell, 1), beside(no, -1))


def _positions(found: list[Match]) -> dict[str, set[int]]:
    """List of the seed -> the token positions its phrases stand on."""
    at: dict[str, set[int]] = {}
    for m in found:
        if m.entry.kind in ("calm", "upkeep", "plain", "high", "help_alone"):
            at.setdefault(m.entry.target if m.entry.kind in ("upkeep", "plain") else m.entry.kind, set()).update(m.at)
    return at


def _unknown(toks: list[Tok], lex: Lexicon, known: set[int]) -> set[int]:
    words = lex.place_words | frozenset(lex.numbers) | frozenset(lex.ordinals)
    return {i for i, t in enumerate(toks) if not (i in known or t.num is not None or len(t.key) == 1 or words.intersection(t.alts))}


def _calm_expressions(text: str, found: list[Match], toks: list[Tok], lex: Lexicon) -> list[Match]:
    """The calm expressions that hold. A list of what may go wrong is never complete, so it is the other way round: one holds only when EVERY other word
    of the message is on the closed list of plain words (a place, a number, a day, a courtesy, upkeep). One word we do not know, and it is a danger.
    Fire equipment is calm only in a sentence with a word of upkeep as well: "גלאי עשן" by itself is in doubt. One detector, extinguisher or door may be
    faulty; a whole system ("מערכת", "רכזת", "גילוי אש") that is faulty or beeps leaves the building without protection: only its scheduled upkeep is calm."""
    at = _positions([m for m in found if m.entry.kind != "upkeep" or not _denied(m, toks, lex)])

    def of(*names: str) -> set[int]:
        return set().union(*(at.get(n, ()) for n in names))

    other = _unknown(toks, lex, of("calm", "scheduled", "fault", "beep", "plain"))
    single = [set(m.at) for m in found if m.entry.target == SINGLE]  # "כיבוי אש" inside "מטף כיבוי אש" is no system
    system = bool(at.get("system")) or any(m.entry.target == SYSTEM and not any(set(m.at) <= s for s in single) for m in found)

    def said(name: str) -> int:
        return sum(bool(lex.words[name].intersection(t.alts)) for t in toks)

    asked = "?" in text or "؟" in text or said("or_not")
    day = any(lex.words["days"].intersection(t.alts) and lex.words["day"].intersection(b.alts) and b.key not in lex.words["today"] for b, t in zip(toks, toks[1:]))
    dated = said("when") or day or any(rx.search(text) for rx in _MASKS[:2])
    # two detectors, or a detector in two places, or one that still beeps with a new battery: that is no flat battery
    places = any(t.key == "и" or t.key[0] == "ו" and lex.words["places"].intersection(t.alts) for t in toks)
    beeps = bool(of("beep")) and (len({m.at for m in found if m.entry.target == DETECTOR and m.entry.kind == "calm"}) > 1
                                  or sum(bool(lex.floor_words.intersection(t.alts)) for t in toks) > 1 or places or (said("battery") and said("replaced")))

    def holds(m: Match) -> bool:
        group = m.entry.target
        if group == DRILL and asked and not dated:  # "זה תרגיל אש?" is asked by who hears the alarm now
            return False
        if group in lex.beep_groups and beeps:
            return False
        if not group.startswith("C-"):  # the installation's own, and "לא בוער"
            return True
        if group == POLITE:  # "help" is a cry for help, until the message names what it is about and it is an ordinary thing
            return bool(at.get("topic")) and other <= of("topic", "polite")
        if group not in lex.calm_equipment:
            return not other
        if system and of("fault", "beep"):
            return False
        upkeep = of("scheduled", "fault", "beep") if group in lex.beep_groups else of("scheduled", "fault")
        return other <= of("equipment", "system") and toks[m.first].sentence in {toks[i].sentence for i in upkeep}

    return [m for m in found if m.entry.kind == "calm" and holds(m) and not (m.entry.target == CIGARETTE and _denied(m, toks, lex))]


def known_dangers(text: str, lex: Lexicon) -> list[Match]:
    """What the rules before DANGER-WORDS-2820 find, by their own phrases and their own negation. The new rules only add to it."""
    if lex.known is None:
        return []
    toks, _norm = tokenise(text, lex.known)

    def negated(m: Match) -> bool:
        for i in range(m.first - 1, max(0, m.first - NEG_WINDOW) - 1, -1):
            if not toks[i + 1].joined or toks[i + 1].marked:
                return False
            if _says(toks[i], lex.known.negation):
                return True
        return False

    found = [m for m in _every_match(toks, lex.known) if m.entry.target not in lex.off]
    return [m for m in _longest(found, {**LAYER, "safety": "urg"}) if m.entry.kind == "safety" and not negated(m)]


def _core(m: Match) -> Match:
    """"יש עשן" is an old phrase of its own; the danger in it is the smoke."""
    return replace(m, first=m.at[1], at=m.at[1:]) if len(m.at) > 1 and m.entry.tokens[0] == "יש" else m


def dangers(text: str, toks: list[Tok], lex: Lexicon) -> tuple[list[Match], list[Match]]:
    """(the phrases of danger that stand, without the types that are off; those a negation took back, of every type). A word the installation marked urgent itself is quieted by no calm expression.
    What was a danger before DANGER-WORDS-2820 stays one, whatever the new rules say, but for the words of the `calm_routine` list."""
    found = _every_match(toks, lex)
    # "מלא" is full, not "no": it is no part of an expression of the danger lists ("החדר מלא" is not a plain "לא")
    found = [m for m in found if m.entry.kind in LAYER or all(t not in lex.negation or _says(toks[i], lex.negation) for t, i in zip(m.entry.tokens, m.at))]
    found = [replace(m, entry=replace(m.entry, kind="safety")) if m.entry.kind in ("fallen", "no_answer") else m
             for m in found if m.entry.kind not in ("fallen", "no_answer") or _a_person_fell(m, toks, lex)]
    calm = _calm_expressions(text, found, toks, lex)
    # "nobody answers", "I do not know if anyone is there", "help": a danger only beside an elevator that is stuck
    kinds = {"safety", "lift_doubt"} if any(m.entry.kind == "lift_stuck" for m in found) else {"safety"}
    at = _positions(found)
    if "help_alone" in at and not _unknown(toks, lex, set().union(*(at.get(n, ()) for n in ("help_alone", "high", "plain", "calm")))):
        kinds.add("help_alone")  # "תעזרו לי" and nothing that says with what
    said = [m for m in found if m.entry.kind in kinds and (m.entry.target == CUSTOM or not any(_calms(c, m) for c in calm))]
    other_smoke = [c for c in found if c.entry.target == CIGARETTE and _denied(c, toks, lex)]
    back = [m for m in said if _negated(m, toks, lex) and not any(_calms(c, m) for c in other_smoke)]
    # "לא תקועה, יש אש במעלית": what was taken back takes its own words with it, never a danger that stands between them
    stand = [m for m in said if m.entry.target not in lex.off and not any(set(m.at) <= set(b.at) for b in back if b.entry.target not in lex.off)]
    routine = [c for c in calm if c.entry.rule == ROUTINE]
    known = [m for m in known_dangers(text, lex) if m.entry.target == CUSTOM or not any(_calms(c, _core(m)) for c in routine)]
    chosen = _longest(stand)
    seen = {i for m in chosen for i in range(m.first, m.last + 1)}
    return sorted([*chosen, *(m for m in known if not seen.intersection(range(m.first, m.last + 1)))], key=lambda m: m.first), back


def suggest(text: str, lex: Lexicon) -> dict[str, Any]:
    """The extraction (record 4.1). Returns a JSON-serialisable dict:
    {category: {value, confidence, evidence, candidates}, location: {value, ...}, place: {text, confidence, evidence, parts},
     urgency: {value, confidence, evidence}, title, title_short, flags, unmapped_domains}.
    `category.value` is an installation category id, or None; `location.value` an organisation location id, or None;
    `urgency.value` one of urgent | high | normal | low (a priority KEY of the department)."""
    toks, _norm = tokenise(text, lex)
    matches = find_matches(toks, lex)
    flags: list[str] = []

    # ---- category
    scores: dict[str, float] = {}
    evid: dict[str, list[Any]] = {}
    seen: set[tuple[str, tuple[str, ...]]] = set()
    unmapped: dict[str, float] = {}
    for m in matches:
        e = m.entry
        if e.kind != "cat":
            continue
        target = e.target
        if target.startswith("domain:"):
            cat = lex.domain_category.get(target[7:])
            if cat is None:
                unmapped[target[7:]] = unmapped.get(target[7:], 0.0) + e.score
                continue
            target = f"cat:{cat}"
        marker = (target, e.tokens)
        if marker in seen:
            continue
        seen.add(marker)
        scores[target] = scores.get(target, 0.0) + e.score
        evid.setdefault(target, []).append(_ev(text, toks, m))
    ranked = sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))
    cat_value: str | None = None
    cat_conf = "none"
    cat_evidence: list[Any] = []
    if ranked:
        top_t, top = ranked[0]
        second = ranked[1][1] if len(ranked) > 1 else 0.0
        cat_conf = _confidence(top, second)
        if cat_conf in ("high", "medium"):
            cat_value = top_t[4:]
            cat_evidence = evid[top_t]
        if len(ranked) > 1 and top >= 3 and second >= 3 and top < 2 * second:
            flags.append("possible_multi_issue")
    category = {"value": cat_value, "confidence": cat_conf, "evidence": cat_evidence,
                "candidates": [t[4:] for t, _ in ranked[:3]]}

    # ---- organisation location (the installation's own names)
    loc_scores: dict[str, tuple[float, list[Any]]] = {}
    for m in matches:
        if m.entry.kind == "loc":
            sc, ev = loc_scores.get(m.entry.target, (0.0, []))
            loc_scores[m.entry.target] = (sc + m.entry.score, ev + [_ev(text, toks, m)])
    loc_value = None
    loc_ev: list[Any] = []
    loc_conf = "none"
    if loc_scores:
        order = sorted(loc_scores.items(), key=lambda kv: (-kv[1][0], kv[0]))
        if len(order) == 1 or order[0][1][0] > order[1][1][0]:
            loc_value = order[0][0][4:]
            loc_ev = order[0][1][1]
            loc_conf = "high"
        else:
            loc_conf = "low"
    location = {"value": loc_value, "confidence": loc_conf, "evidence": loc_ev}

    # ---- place text (floor / building / room patterns)
    parts = place_parts(text, toks, lex)
    place = {
        "text": ", ".join(p["text"] for p in parts)[:200],
        "confidence": "medium" if parts else "none",
        "evidence": [[p["start"], p["end"], p["rule"]] for p in parts],
        "parts": parts,
    }

    # ---- urgency
    urgency = "normal"
    u_conf = "none"
    u_ev: list[Any] = []
    hits, taken_back = dangers(text, toks, lex)
    if any(m.entry.target not in lex.off for m in taken_back):
        flags.append("safety_negated")
    for m in hits:
        u_ev.append(_ev(text, toks, m))
        if m.entry.target in lex.emergency_rules:
            flags.append("emergency_services")
    safety_hit = bool(hits)
    if safety_hit:
        urgency, u_conf = "urgent", "high"
        flags.append("safety")
    else:
        quiet = {i for m in taken_back for i in range(m.first, m.last + 1)}  # "אין ריח גז": the word גז in it is not "high" either
        highs = [m for m in matches if m.entry.kind in ("high", "high_weak") and m.first not in quiet]
        lows = [m for m in matches if m.entry.kind == "low"]
        thanks = any(m.entry.kind == "grat" for m in matches)  # "תודה רבה!!!" is courtesy, not urgency
        bangs = re.search(r"!{3,}", text) is not None and not thanks
        if highs or bangs:
            urgency, u_conf = "high", "medium"
            u_ev = [_ev(text, toks, m) for m in highs]
        elif lows:
            urgency, u_conf = "low", "medium"
            u_ev = [_ev(text, toks, m) for m in lows]

    # ---- flags
    content = [t for t in toks if len(t.key) > 1 or t.num is not None]
    if len(content) < 2:
        flags.append("too_short")
    if cat_value is None and not safety_hit:
        if any(m.entry.kind == "grat" for m in matches):
            flags.append("possible_not_a_request")
        if any(m.entry.kind == "follow" for m in matches) or "?" in text:
            flags.append("possible_question")

    title = _title(text)
    return {
        "category": category, "location": location, "place": place,
        "urgency": {"value": urgency, "confidence": u_conf, "evidence": u_ev},
        "title": title, "title_short": len(title) < TITLE_MIN,
        "flags": list(dict.fromkeys(flags)),
        "unmapped_domains": sorted(unmapped),
    }


# ---------------------------------------------------------------- the shipped lexicon

def _entry(phrase: Any, kind: str, target: str, rule: str = "", *, weight: float | None = None, gap: int = GAP_MAX) -> Entry | None:
    w = SEED_WEIGHT if weight is None else weight
    if isinstance(phrase, (list, tuple)):
        phrase, w = phrase[0], float(phrase[1])
    toks = phrase_tokens(str(phrase))
    return Entry(toks, kind, target, w, rule or target, gap) if toks else None


def _spread(phrase: str) -> list[str]:
    """"תקוע|תקועה במעלית|בליפט" -> its four phrases."""
    return [" ".join(words) for words in product(*(part.split("|") for part in phrase.split()))]


@lru_cache(maxsize=16)
def seed_entries(name: str) -> tuple[Entry, ...]:
    """The phrases of one danger list of the seed file: safety | safety_exact | safety_wide | fallen | no_answer | elevator | calm | calm_routine | upkeep | plain | lift_stuck | lift_doubt | help_alone (by rule)."""
    kind, gap, weight = {"calm": ("calm", 0, SEED_WEIGHT), "calm_routine": ("calm", 0, SEED_WEIGHT),
                         "fallen": ("fallen", GAP_FALL, SEED_WEIGHT), "no_answer": ("no_answer", GAP_MAX, SEED_WEIGHT), "upkeep": ("upkeep", 0, SEED_WEIGHT),
                         "lift_stuck": ("lift_stuck", GAP_WIDE, SEED_WEIGHT), "lift_doubt": ("lift_doubt", GAP_WIDE, SEED_WEIGHT),
                         "help_alone": ("help_alone", 0, SEED_WEIGHT),
                         "plain": ("plain", 0, SEED_WEIGHT),
                         "safety_exact": ("safety", 0, EXACT_WEIGHT),
                         "safety_wide": ("safety", GAP_WIDE, SEED_WEIGHT)}.get(name, ("safety", GAP_MAX, SEED_WEIGHT))
    made = (_entry(p, kind, rule, ROUTINE if name == "calm_routine" else rule, weight=weight, gap=gap) for rule, phrases in _seed()[name].items() for row in phrases for p in _spread(row))
    return tuple(e for e in made if e is not None)


@lru_cache(maxsize=1)
def _seed() -> dict[str, Any]:
    return json.loads(SEED_PATH.read_text(encoding="utf-8"))


def seed_domains() -> list[str]:
    return sorted(_seed()["domains"])


@lru_cache(maxsize=2)
def _shipped_entries(known: bool = False) -> tuple[Entry, ...]:
    """Every phrase of the seed file, read once: the lexicon is built again for each message. `known`: with the danger phrases before DANGER-WORDS-2820 only."""
    seed = _seed()
    entries: list[Entry] = []

    def add(e: Entry | None) -> None:
        if e is not None:
            entries.append(e)

    for domain, phrases in seed["domains"].items():
        for p in phrases:
            add(_entry(p, "cat", f"domain:{domain}", f"D-{domain}"))
    if known:
        for rule, phrases in seed["known"]["safety"].items():
            for p in phrases:
                add(_entry(p, "safety", rule, rule))
    for name in () if known else ("safety", "safety_exact", "safety_wide", "fallen", "no_answer", "calm", "calm_routine", "upkeep", "plain", "lift_stuck", "lift_doubt", "help_alone"):
        entries.extend(seed_entries(name))
    for p in seed["high"]:
        add(_entry(p, "high", "U-high", "U-high"))
    for p in seed["high_weak"]:
        add(_entry(p, "high_weak", "U-gas-weak", "U-gas-weak"))
    for p in seed["low"]:
        add(_entry(p, "low", "U-low", "U-low"))
    for p in seed["gratitude"]:
        add(_entry(p, "grat", "gratitude", "gratitude"))
    for p in seed["followup"]:
        add(_entry(p, "follow", "followup", "followup"))
    return tuple(entries)


def seed_lexicon(extra: Iterable[Entry] = (), *, domain_category: dict[str, str] | None = None,
                 category_names: dict[str, str] | None = None, extra_stop: Iterable[str] = ()) -> Lexicon:
    """The shipped Hebrew lexicon plus the installation's own entries (intake_lexicon.build)."""
    seed = _seed()
    own = list(extra)
    entries = [*_shipped_entries(), *own]
    # "לא בוער" is not a fire, and a phrase the installation itself put lower than urgent quiets the words of danger it is made of
    entries.extend(replace(e, kind="calm", gap=0) for e in entries[:] if e.kind == "low")
    entries.extend(replace(e, kind="calm", gap=0) for e in own if e.kind == "high")

    def keys(words: Iterable[str]) -> frozenset[str]:
        return frozenset(key_of(normalise(w)[0]) for w in words)

    def of(words: Iterable[str]) -> frozenset[str]:
        return keys(w for row in words for w in row.split("|"))

    words = {name: of(rows) for name, rows in seed["words"].items()}
    lex = Lexicon(
        entries=entries,
        words=words,
        stop=keys([*seed["stop"], *extra_stop]),
        negation=keys(w for w in seed["negation"] if " " not in w),
        numbers={key_of(normalise(k)[0]): v for k, v in seed["numbers"].items()},
        ordinals={key_of(normalise(k)[0]): v for k, v in seed["ordinals"].items()},
        floor_words=keys(seed["floor_words"]), ground_words=keys(seed["ground_words"]),
        building_words=keys(seed["building_words"]), room_words=keys(seed["room_words"]),
        emergency_rules=frozenset(seed["emergency_rules"]),
        calm_equipment=frozenset(seed["calm_equipment"]),
        beep_groups=frozenset(seed["beep_groups"]),
        denial=keys(seed["denial"]),
        domain_category=dict(domain_category or {}), category_names=dict(category_names or {}),
    )
    lex.known = replace(lex, entries=[*_shipped_entries(known=True), *own], negation=keys(w for w in seed["known"]["negation"] if " " not in w), words={}).finish()
    return lex.finish()
