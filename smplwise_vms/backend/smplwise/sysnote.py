"""I18N-SYSNOTES-2630: system notes - the texts the server writes ITSELF beside a stored record and later shows to people (the NVR change
history's note, the automatic notes on a ticket, a restored plan version's note, a route case's hypothesis note, the structure's
uncertainty notes, the health texts inside a bell notification) - in the reader's interface language.

The rule is the one of smplwise/i18n.py (I18N-BACKEND-2490): a note is a `Msg` (a catalogue key, its params, and - as a `str` - its
Hebrew). What is new here is the STORED side:

* **Language-neutral storage.** Where a note is persisted, the row keeps two things: the Hebrew rendering in the column it always used
  (so every reader that treats it as text - search, exports, an older version after a rollback, a test literal - sees exactly the bytes
  it saw before) and, beside it, the note's key and params (`pack()` -> JSON: `{"k": key, "p": {...}}`; a part made of parts is
  `{"c": [...]}`). A note typed by a person, or a value that is data, has no key: nothing is stored beside it.
* **Read in the reader's language.** `restore(text, packed)` gives the stored note back as a `Msg` whose string value is the stored
  text; the edge that answers one request renders it in the requester's `ui.lang` (`i18n.localize_for` / `localize`). A Hebrew reader
  gets the stored text unchanged.
* **Fallback for rows written before.** A row with no key (written by an earlier version) is matched against the catalogue's Hebrew
  templates (`match()`: a fixed text, or a template whose slots take the values). When the stored text is exactly what a template gives,
  it is shown in the reader's language; anything else - a text a person typed, a text that was truncated or worded differently - is
  shown as stored. Nothing stored is rewritten.
* The packed form is trusted only when it renders back to the stored Hebrew (a guard against a row edited elsewhere); a key the
  catalogue no longer has falls back to the stored text.

The catalogue is `smplwise/sysnote_text.py` (namespace `note`). The ratchet `scripts/i18n_system_notes.py` (read by
tests/test_i18n_sysnotes_2630.py) fails when a new Hebrew literal is written into one of the note sinks without a catalogue key.
"""
from __future__ import annotations

import json
import re
from typing import Any, Mapping

from .i18n import CATALOGUE, DEFAULT_LANG, Cat, Lit, Msg, join, localize, register, t

NS = "note"
_PREFIX = NS + "."
# a slot whose value is a list joined by a separator (the NVR change notes' "a + b + c"): matched piece by piece on the fallback path
LIST_SLOTS: dict[str, str] = {"parts": " + "}


def note(name: str, /, **params: Any) -> Msg:
    """The system note `name` (catalogue `note.<name>`) with its params; its value is the Hebrew. `name` is positional-only: a note may
    have a `{name}` slot of its own (a channel's name, a scenario's name)."""
    return t(_PREFIX + name, **params)


def notes_join(sep: str, items: list[Any]) -> Any:
    """`sep.join(items)` where the items are notes (a `Cat` whose separator is plain text, as the f-string joined them)."""
    return join(sep, items)


# ---------------------------------------------------------------- the language-neutral form

def pack(value: Any) -> Any:
    """The language-neutral form of a text: a `Msg` -> {"k": key, "p": {...}}, a `Cat` -> {"c": [...]}, a `Lit` -> {"l": {...}};
    any other value (a name, a number, a text a person typed) is data and stays as it is (a `str` subclass as a plain `str`)."""
    if isinstance(value, Cat):
        return {"c": [pack(p) for p in value.parts]}
    if isinstance(value, Lit):
        return {"l": dict(value.texts)}
    if isinstance(value, Msg):
        return {"k": value.key, "p": {k: pack(v) for k, v in value.params.items()}}
    if isinstance(value, str):
        return str.__str__(value)
    if isinstance(value, (list, tuple)):
        return [pack(v) for v in value]
    return value


def unpack(obj: Any) -> Any:
    """The inverse of `pack`. Raises KeyError for a key the catalogue does not have (the caller falls back to the stored text)."""
    if isinstance(obj, dict):
        if "k" in obj:
            key = str(obj["k"])
            if key not in CATALOGUE:
                raise KeyError(key)
            return Msg(key, **{str(k): unpack(v) for k, v in (obj.get("p") or {}).items()})
        if "c" in obj:
            return Cat(*[unpack(p) for p in obj["c"]])
        if "l" in obj:
            return Lit({str(k): str(v) for k, v in obj["l"].items()})
    if isinstance(obj, list):
        return [unpack(v) for v in obj]
    return obj


def dumps(value: Any) -> str | None:
    """The JSON to store beside a note's text: its packed form for a `Msg`, None for anything else (a text with no key)."""
    if not isinstance(value, Msg):
        return None
    return json.dumps(pack(value), ensure_ascii=False, separators=(",", ":"))


def plain(value: Any) -> Any:
    """The Hebrew text to write into the text column (a plain `str`, as before); other values unchanged."""
    return str.__str__(value) if isinstance(value, str) else value


def restore(text: Any, packed: Any = None, families: tuple[str, ...] | None = None) -> Any:
    """A stored note for an answer: a `Msg` whose value is `text` when its packed form (or, for a row without one, the catalogue notes of
    `families` - the first part of their names, e.g. ("nvr",)) gives exactly that text; otherwise `text` itself. A `Msg` is rendered by the
    answer's edge in the reader's language."""
    if not isinstance(text, str) or not text:
        return text
    if packed:
        try:
            m = unpack(json.loads(packed) if isinstance(packed, str) else packed)
            if isinstance(m, Msg) and str(m) == text:
                return m
        except (KeyError, TypeError, ValueError):
            pass
    m = match(text, families)
    return m if m is not None else text


def shown(text: Any, packed: Any, lang: str, families: tuple[str, ...] | None = None) -> Any:
    """The stored note in `lang` as a plain value (the stored text for Hebrew or when nothing explains it)."""
    if lang == DEFAULT_LANG or not isinstance(text, str) or not text:
        return text
    m = restore(text, packed, families)
    return m.render(lang) if isinstance(m, Msg) else text


# ---------------------------------------------------------------- the fallback for rows written before (no key stored)

_SLOT = re.compile(r"\{(\w+)\}")
_INDEX: dict[str, Any] = {"size": -1, "fixed": {}, "templates": []}
# a whole stored text is matched only by a template with at least this many fixed characters (not counting spaces): "{note} · {text}"
# or "{name} ({state})" would explain almost any text, so they are matched only inside another note
MIN_LITERAL = 4


def family(key: str) -> str:
    """The first part of a note's name (`note.nvr.rollback` -> `nvr`): the fallback looks only in the families its caller names."""
    return key[len(_PREFIX):].split(".", 1)[0]


def _index() -> dict[str, Any]:
    """Fixed texts (no slot) by their Hebrew, and the templates as their fixed parts - before, between and after the slots (built once
    per catalogue size)."""
    if _INDEX["size"] == len(CATALOGUE):
        return _INDEX
    fixed: dict[str, list[str]] = {}
    templates: list[tuple[int, str, tuple[str, ...], list[str]]] = []
    for key, entry in CATALOGUE.items():
        if not key.startswith(_PREFIX):
            continue
        he = entry["he"]
        slots = _SLOT.findall(he)
        if not slots:
            fixed.setdefault(he, []).append(key)
            continue
        literal = len(re.sub(r"\s", "", _SLOT.sub("", he)))
        templates.append((literal, key, tuple(_SLOT.split(he)[0::2]), slots))
    templates.sort(key=lambda x: -x[0])  # the most specific template first
    _INDEX.update(size=len(CATALOGUE), fixed=fixed, templates=templates)
    return _INDEX


def _split(text: str, lits: tuple[str, ...]) -> list[str] | None:
    """The slot values of `text` under a template whose fixed parts are `lits` (before, between and after its slots) - exactly what the
    anchored pattern `^lit0(.+?)lit1(.+?)...litN$` (re.S) took: each slot non-empty, each separator at its leftmost place - or None.
    Review 2630 L5: computed directly, in linear time. The pattern backtracked quadratically on a long text that repeats a separator
    (15 s for a 48k-character person-typed note). The leftmost place is enough: when a later place of a separator leaves a valid split,
    the leftmost one does too (the next slot takes the difference), so no other place is ever tried."""
    head, tail = lits[0], lits[-1]
    end = len(text) - len(tail)
    if end <= len(head) or not text.startswith(head) or not text.endswith(tail):
        return None
    values: list[str] = []
    pos = len(head)
    for sep in lits[1:-1]:
        i = text.find(sep, pos + 1, end)  # at least one character in the slot before it
        if i < 0:
            return None
        values.append(text[pos:i])
        pos = i + len(sep)
    if pos >= end:
        return None
    values.append(text[pos:end])
    return values


def _fixed(text: str, fams: frozenset[str] | None) -> Msg | None:
    for key in _index()["fixed"].get(text, ()):
        if fams is None or family(key) in fams:
            return Msg(key)
    return None


def _value(slot: str, raw: str, depth: int, fams: frozenset[str]) -> Any:
    """A captured slot value: a fixed note word of the same family when it is one, a list of them for a list slot, a nested template of
    the same family, else data (a name, a number - shown as it is)."""
    word = _fixed(raw, fams)
    if word is not None:
        return word
    sep = LIST_SLOTS.get(slot)
    if sep and sep in raw:
        return notes_join(sep, [_fixed(p, fams) or _match(p, depth + 1, fams) or p for p in raw.split(sep)])
    if depth < 2:
        inner = _match(raw, depth + 1, fams)
        if inner is not None:
            return inner
    return raw


def _match(text: str, depth: int, fams: frozenset[str] | None) -> Msg | None:
    word = _fixed(text, fams)
    if word is not None:
        return word
    for literal, key, lits, slots in _index()["templates"]:
        if (fams is not None and family(key) not in fams) or (depth == 0 and literal < MIN_LITERAL):
            continue
        values = _split(text, lits)
        if values is None:
            continue
        params = {s: _value(s, v, depth, frozenset({family(key)})) for s, v in zip(slots, values)}
        try:
            msg = Msg(key, **params)
        except (KeyError, IndexError):
            continue
        if str(msg) == text:
            return msg
    return None


def match(text: str, families: tuple[str, ...] | None = None) -> Msg | None:
    """The catalogue note (of `families`, every family when None) whose Hebrew is exactly `text`, with its params recovered; or None."""
    if not isinstance(text, str) or not text:
        return None
    return _match(text, 0, frozenset(families) if families is not None else None)


# ---------------------------------------------------------------- notification params (the health texts in the bell)

I18N_PARAM = "_i18n"  # = services/notify_policy.I18N_PARAM: {lang: {param: text}} and, from this row, {"keys": {param: packed}}


def signal_params(**params: Any) -> dict[str, Any]:
    """A notification's params where some values are notes: the values as Hebrew strings (what the row stores and every Hebrew reader
    and channel gets, byte for byte as before) and, under `_i18n.keys`, each note's key and params."""
    out: dict[str, Any] = {}
    keys: dict[str, Any] = {}
    for k, v in params.items():
        if isinstance(v, Msg):
            keys[k] = pack(v)
            out[k] = str.__str__(v)
        else:
            out[k] = v
    if keys:
        out[I18N_PARAM] = {"keys": keys}
    return out


# the notes a notification's params may hold (I18N-FOLLOWUP-2632: + the bell's own words and the work-mobile notices; services/notify_policy.NOTE_PARAMS)
NOTIFY_FAMILIES = ("health", "recorder", "sensor", "offbox", "bell", "mobile")


def param_values(params: Mapping[str, Any], lang: str, fallback: Mapping[str, tuple[str, ...]] | None = None) -> dict[str, str]:
    """The note params of a stored notification in `lang`: the keyed ones (`_i18n.keys`, guarded by the stored Hebrew) and, for a row
    written before, the params named in `fallback` ({param: families}) whose value the catalogue explains. Empty for Hebrew."""
    if lang == DEFAULT_LANG:
        return {}
    out: dict[str, str] = {}
    over = params.get(I18N_PARAM)
    keys = over.get("keys") if isinstance(over, dict) else None
    if isinstance(keys, dict):
        for k, packed in keys.items():
            stored = params.get(k)
            if isinstance(stored, str) and isinstance(packed, dict):
                m = restore(stored, packed, ())
                if isinstance(m, Msg):
                    out[k] = m.render(lang)
    for k, fams in (fallback or {}).items():
        if k in out:
            continue
        v = params.get(k)
        if isinstance(v, str) and v:
            m = match(v, fams)
            if m is not None:
                out[k] = m.render(lang)
    return out


def localized(value: Any, lang: str) -> Any:
    """`i18n.localize` under this module's name (an edge that renders notes)."""
    return localize(value, lang)


from . import sysnote_text as _texts  # noqa: E402 - the catalogue, registered under NS at the import of this module

register(NS, _texts.NOTES)
