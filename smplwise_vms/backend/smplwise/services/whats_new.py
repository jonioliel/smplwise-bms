"""WHATS-NEW-2640: the "What's new" card of Settings › Updates, filled from the add-on's OWN changelog. No network, no infrastructure call.

The image carries `smplwise_vms/CHANGELOG.md` as `/app/CHANGELOG.md` (Dockerfile; services/release_notes.py reads the same file for the
`[platform-restart]` marker). `notes()` gives the `notes` list of `GET /system/update/state` (services/self_update.py `view`), newest first:

  * while an update is offered, the entries of the versions above the running one up to the store's latest - only those the BUNDLED
    file has. Normally there are none: the running image was built before the newer release, and the newer text is never fetched
    (CR-021 security notes: no upstream text is echoed). The page then says the details arrive with the update;
  * the running version's own entry (`installed: true`).

One entry: `{version, date, installed, platform_restart, summary: {he, en}, items: [{kind, label, he, en}], more}`. `kind` is one of
KINDS; `label` (`{he, en}` or null) names a section heading that is none of the known kinds. Either language may be null: the page shows
the reader's language and falls back to the other one, never nothing.

The changelog's format drifted over the releases (docs/changes/WHATS-NEW-2640.md lists the forms): one bullet "Hebrew - English", a
pair of labelled bullets (`**עברית:**` / `**English:**`), "English / Hebrew", and single-language lines. Kept: the summary paragraphs
(`תקציר:` / `Summary:`, else the first plain paragraph, else the heading's title) and the sections a reader of the update screen cares
about (new, improved, fixed, changed, security, other); left out: the server API details, install / rollback steps, known limits,
tests, documents and developer notes. The text is made plain: markdown marks, links, `[tags]` and internal row ids (`ABC-1234`,
`NMC-VIDEO-2632`, `CR-021`) are removed; the browser renders it as text, never HTML.

Bounded: the file is read from its start, at most release_notes.MAX_BYTES (the newest versions come first); a line is cut at MAX_LINE
characters, a text at MAX_TEXT (MAX_SUMMARY for a summary), an entry keeps MAX_ITEMS items (`more` counts the rest), at most MAX_NEWER
newer entries. The parsed file is cached by path, size and modification time. Any failure gives no notes - never an error of the state
route."""
from __future__ import annotations

import datetime as dt
import logging
import re
import threading
from dataclasses import dataclass
from itertools import accumulate
from pathlib import Path
from typing import Any

from ..test_reset import register_reset
from . import release_notes
from .self_update import RELEASE_RE, is_newer

log = logging.getLogger("smplwise.whats_new")

PATH: Path | None = None  # tests: a fixture changelog instead of the bundled one

MAX_NEWER = 5
MAX_ITEMS = 40
MAX_TEXT = 900
MAX_SUMMARY = 1600
MAX_LINE = 8000
MAX_SPLITS = 64

KINDS = ("new", "improved", "fixed", "changed", "security", "other")

# ---------------------------------------------------------------- the file -> sections

VERSION_HEAD = re.compile(r"^##[ \t]+\[?v?(\d{1,6}(?:\.\d{1,6}){1,5}(?:[-+][0-9A-Za-z.]{1,24})?)\]?(?=[\s(]|$)(.*)$")
OTHER_HEAD = re.compile(r"^#{1,2}(?:[ \t]|$)")


@dataclass(frozen=True)
class Section:
    version: str
    heading: str  # the rest of the `## <version>` line
    lines: tuple[str, ...]


def index(text: str) -> list[Section]:
    """The `## <version> ...` sections in file order (the first one of a repeated version wins). Another `#` / `##` heading ends a section."""
    out: list[Section] = []
    seen: set[str] = set()
    cur: tuple[str, str] | None = None
    body: list[str] = []

    def close() -> None:
        if cur is not None and cur[0] not in seen:
            seen.add(cur[0])
            out.append(Section(cur[0], cur[1], tuple(body)))

    for line in text.splitlines():
        m = VERSION_HEAD.match(line)
        if m:
            close()
            cur, body = (m.group(1), m.group(2)[:MAX_LINE]), []
        elif OTHER_HEAD.match(line):
            close()
            cur, body = None, []
        elif cur is not None:
            body.append(line)
    close()
    return out


_LOCK = threading.Lock()
_CACHE: dict[str, Any] = {}  # {"key": (path, mtime_ns, size), "sections": [Section]}


def sections() -> list[Section]:
    p = release_notes.changelog_path(PATH)
    if p is None:
        return []
    try:
        st = p.stat()
    except OSError:
        return []
    key = (str(p), st.st_mtime_ns, st.st_size)
    with _LOCK:
        if _CACHE.get("key") == key:
            return _CACHE["sections"]
    text = release_notes.read_head(p)
    found = index(text) if text else []
    with _LOCK:
        _CACHE.clear()
        _CACHE.update(key=key, sections=found)
    return found


def _reset_cache() -> None:
    with _LOCK:
        _CACHE.clear()


register_reset(__name__, ("_CACHE",), _reset_cache)

# ---------------------------------------------------------------- plain text

HEB = re.compile(r"[\u05D0-\u05EA]")
QUOTED = re.compile(r"\"[^\"\n]{0,120}\"|“[^”\n]{0,120}”|„[^”“\n]{0,120}[”“]|«[^»\n]{0,120}»|`[^`\n]{0,120}`")
SEPARATOR = re.compile(r"\s+[-–—/]\s+")
LANG_LABEL = re.compile(r"^\s*\*\*\s*(עברית|English)(?:\s*[-–—][^*:：]{0,60})?\s*(?:[:：]\s*\*\*|\*\*\s*[:：])\s*")

IMAGE = re.compile(r"!\[[^\]\n]{0,200}\]\([^)\s]{0,500}\)")
LINK = re.compile(r"\[([^\]\n]{1,200})\]\([^)\s]{0,500}\)")
TAG = re.compile(r"\[[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*\]")
HTML_TAG = re.compile(r"</?(?:br|b|i|u|em|strong|code|span|p|div|sup|sub|small|a|kbd)\b[^<>]{0,200}/?>", re.I)
EMPHASIS = re.compile(r"(?<![\w*])\*(?=\S)([^*\n]{1,200}?)(?<=\S)\*(?![\w*])")
CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")
ID_TOKEN = r"[A-Z][A-Z0-9]{0,24}(?:-[A-Z0-9]{1,24}){1,6}(?:\s+S\d{1,2})?"  # an optional slice: "CR-021 S4"
ID_BARE = re.compile(rf"(?<![\w-]){ID_TOKEN}(?![\w-])")
ID_GROUP = re.compile(rf"\s*[(\[]\s*({ID_TOKEN}(?:\s*[,;/+&]\s*{ID_TOKEN})*)\s*[)\]]")
SLICE = re.compile(r"\s+S\d{1,2}$")
# never an internal row id: standards and formats written the same way (SHA-256, ISO-8601, CVE-2026-1234, RFC-7230 ...)
STANDARDS = frozenset({"AES", "ANSI", "ATSC", "AVC", "BT", "CRC", "CVE", "CWE", "DDR", "DIN", "DVB", "ECDSA", "ECMA", "EIA", "EN", "GDPR",
                       "HEVC", "HMAC", "HTTP", "HTTPS", "IEC", "IEEE", "IP", "IPV", "ISO", "ITU", "JPEG", "LTE", "MD", "MPEG", "NIST",
                       "NTSC", "ONVIF", "OWASP", "PAL", "PBKDF", "PCI", "RFC", "RS", "RSA", "SHA", "SMPTE", "SSL", "TLS", "USB", "UTF",
                       "WCAG"})


def row_id(token: str) -> bool:
    """An internal row id of this project (`NMC-VIDEO-2632`, `FIX-UTIL3-2571`, `SERVICEIA1-295`, `ABC-1234`, `CR-021`): upper-case
    segments joined by hyphens that end in a 2-5 digit number, not a standard's name. `MP4-H265-1080`, `SHA-256`, `UTF-8`, `IP-67`,
    `H-264` are not."""
    parts = token.split("-")
    first, last = parts[0], parts[-1]
    if not (last.isdigit() and 2 <= len(last) <= 5) or not first[:1].isalpha() or first.rstrip("0123456789") in STANDARDS:
        return False
    if len(parts) == 2:
        return sum(c.isalpha() for c in first) >= 2 and len(last) >= 3
    return any(p.isalpha() and len(p) >= 2 for p in parts[:-1])


def _drop_ids(text: str) -> str:
    def group(m: re.Match[str]) -> str:
        tokens = re.split(r"\s*[,;/+&]\s*", m.group(1))
        return "" if all(row_id(SLICE.sub("", t)) for t in tokens) else m.group(0)

    def bare(m: re.Match[str]) -> str:
        token = SLICE.sub("", m.group(0))
        return "" if row_id(token) else m.group(0)

    return ID_BARE.sub(bare, ID_GROUP.sub(group, text))


def _cap(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    space = cut.rfind(" ")
    if space > limit * 0.6:
        cut = cut[:space]
    return cut.rstrip(" ,;:-–—") + "…"


def clean(text: str | None, limit: int = MAX_TEXT) -> str:
    """Plain text for the page: no markdown marks, links (their words stay), `[tags]`, HTML tags, control or bidi-override characters or
    row ids; whitespace folded; at most `limit` characters."""
    if not text:
        return ""
    t = CONTROL.sub("", text[:MAX_LINE])
    t = IMAGE.sub("", t)
    t = LINK.sub(r"\1", t)
    t = TAG.sub("", t)
    t = HTML_TAG.sub(" ", t)
    t = t.replace("**", "").replace("__", "").replace("`", "")
    t = EMPHASIS.sub(r"\1", t)
    t = _drop_ids(t)
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"\(\s*\)|\[\s*\]", "", t)
    t = re.sub(r"([(\[])\s+", r"\1", t)
    t = re.sub(r"\s+([,.;:!?…)\]])", r"\1", t)
    t = re.sub(r"^[\s\-–—:;,/•]+|[\s\-–—:;,/]+$", "", t)
    return _cap(t, limit)


def _masked(text: str) -> str:
    """The text with quoted spans and code blanked out (positions kept): a quoted Hebrew label inside English text does not make it Hebrew."""
    return QUOTED.sub(lambda m: " " * len(m.group(0)), text)


def split(text: str) -> tuple[str, str, bool]:
    """(Hebrew, English, labelled) of one changelog text. A `**עברית:**` / `**English:**` label decides alone (`labelled` true); otherwise
    the text is cut at the one separator (" - ", " – ", " — ", " / ") that leaves Hebrew on one side and English on the other with the
    fewest letters of the other script on each side; without such a cut the whole text is the language of its letters."""
    m = LANG_LABEL.match(text)
    if m:
        rest = text[m.end():]
        return (rest, "", True) if m.group(1) == "עברית" else ("", rest, True)
    masked = _masked(text)
    heb = [0, *accumulate("\u05d0" <= ch <= "\u05ea" for ch in masked)]
    lat = [0, *accumulate(ch.isascii() and ch.isalpha() for ch in masked)]
    th, tl = heb[-1], lat[-1]
    if th == 0:
        return "", text, False
    if tl == 0:
        return text, "", False
    best: tuple[int, str, str] | None = None
    for n, sep in enumerate(SEPARATOR.finditer(masked)):
        if n >= MAX_SPLITS:
            break
        s, e = sep.start(), sep.end()
        hl, ll, hr, lr = heb[s], lat[s], th - heb[e], tl - lat[e]
        # Hebrew first, then English (an English half has at least 0.6 of the Hebrew half's letters: Hebrew writes no vowels)
        if hl >= 2 and lr >= 3 and hr <= max(1, lr // 10) and hl * 3 >= ll and lr * 10 >= hl * 6:
            cost = ll + hr
            if best is None or cost < best[0]:
                best = (cost, text[:s], text[e:])
        # English first, then Hebrew
        if ll >= 3 and hr >= 2 and hl <= max(1, ll // 10) and hr * 3 >= lr and hr * 10 >= ll * 3:
            cost = hl + lr
            if best is None or cost < best[0]:
                best = (cost, text[e:], text[:s])
    if best is not None:
        return best[1], best[2], False
    return (text, "", False) if th * 4 >= tl and th >= 3 else ("", text, False)


def sentence(text: str) -> str:
    """English text starts with a capital (the changelog's "Summary: live video ..." reads "Live video ...")."""
    return text[:1].upper() + text[1:] if text[:1].isascii() and text[:1].islower() else text


def pair(text: str | None, limit: int = MAX_TEXT) -> dict[str, str | None]:
    he, en, _ = split(text or "")
    a, b = clean(he, limit), sentence(clean(en, limit))
    return {"he": a or None, "en": b or None}

# ---------------------------------------------------------------- one section -> one entry

SUB_HEAD = re.compile(r"^#{3,6}[ \t]+(.*?)[ \t#]*$")
BULLET = re.compile(r"^\s{0,3}(?:[-*+•]|\d{1,3}[.)])\s+(.*)$")
FENCE = re.compile(r"^\s{0,3}(?:```|~~~)")
SUMMARY = re.compile(r"^\s*(?:\*\*)?\s*(תקציר|בקצרה|Summary|In short|In brief)\s*(?:\*\*)?\s*[:：]\s*(?:\*\*)?\s*", re.I)
INSTALL = re.compile(r"^\s*(?:\*\*)?\s*(?:after install(?:ing)?|before install(?:ing)?|install(?:ation)?|rollback|upgrade notes?|"
                     r"אחרי ההתקנה|לפני ההתקנה|התקנה|חזרה ל\S*)[^:：\n]{0,40}[:：]", re.I)
LANG_ONLY = re.compile(r"^\(?\s*(?:English|Hebrew|עברית|אנגלית)\s*\)?$", re.I)
SKIP = re.compile(r"\bapi\b|ממשק השרת|\binstall|התקנה|\bmigration|מיגרציה|\brollback|\bknown\s+(?:limit|gap|issue)|מגבלות|פערים|"
                  r"\btests?\b|בדיקות|\bgate\b|\bdocument|מסמכים|development team|צוות הפיתוח|\bhow to\b|איך\b|הפעלה|כבוי|"
                  r"developers|למפתחים|\binternal\b|פנימי|\bdetails?\b|פירוט", re.I)
KIND_RE = (
    ("fixed", re.compile(r"\bfix|\bbugs?\b|תוקן|תיקונ|באג", re.I)),
    ("new", re.compile(r"\bnew\b|\badded\b|חדש|נוסף|נוספו", re.I)),
    ("improved", re.compile(r"improv|\bbetter\b|שופר|השתפר|שיפור", re.I)),
    ("changed", re.compile(r"chang|behaviou?r|השתנה|שונה|שינוי", re.I)),
    ("security", re.compile(r"security|אבטחה", re.I)),
)
DEV = re.compile(r"behind the scenes|under the hood|מאחורי הקלעים|maintenance|תחזוקה", re.I)
HEAD_REST = re.compile(r"^\s*(?:\([^)]{0,40}\))?\s*(?:[-–—:|]\s*)?(?:(\d{4}-\d{2}-\d{2})(?![\d-])\s*(?:[-–—:|]\s*)?)?(.*)$")


def classify(heading: str) -> tuple[str | None, dict[str, str | None] | None]:
    """(kind, label) of a `###` heading; kind None = a section the card leaves out."""
    h = heading.strip()
    if SKIP.search(h):
        return None, None
    for kind, rx in KIND_RE:
        if rx.search(h):
            return kind, None
    if DEV.search(h):
        return None, None
    if not h or LANG_ONLY.match(h):
        return "other", None
    label = pair(h, 80)
    return "other", label if (label["he"] or label["en"]) else None


class _Body:
    """The lines of one version section -> summary, items, the restart marker."""

    def __init__(self) -> None:
        self.restart = False
        self.kind: str | None = "intro"
        self.label: dict[str, str | None] | None = None
        self.buf: list[str] | None = None
        self.bullet = False
        self.fence = False
        self.summary: dict[str, str] = {}
        self.plain: dict[str, str] = {}
        self.items: list[dict[str, Any]] = []
        self.half: str | None = None  # the language of the last item when it came from a single labelled bullet

    def feed(self, lines: tuple[str, ...]) -> None:
        for raw in lines:
            line = raw[:MAX_LINE].rstrip()
            if release_notes.MARKER in line:
                self.restart = True
            if FENCE.match(line):
                self.flush()
                self.fence = not self.fence
                continue
            if self.fence:
                continue
            stripped = line.strip()
            if not stripped:
                self.flush()
                continue
            m = SUB_HEAD.match(line)
            if m:
                self.flush()
                self.kind, self.label = classify(m.group(1))
                self.half = None
                continue
            if stripped.startswith(("|", ">", "<!--")):
                self.flush()
                continue
            b = BULLET.match(line)
            if b:
                self.flush()
                self.buf, self.bullet = [b.group(1)], True
            elif self.buf is not None:
                self.buf.append(stripped)  # an indented or lazy continuation line
            else:
                self.buf, self.bullet = [stripped], False
        self.flush()

    def flush(self) -> None:
        if self.buf is None:
            return
        text, bullet = " ".join(self.buf)[:MAX_LINE], self.bullet
        self.buf = None
        if self.kind is None:
            return
        if self.kind == "intro":
            self._intro(text, bullet)
        else:
            self._item(self.kind, self.label, text)

    def _intro(self, text: str, bullet: bool) -> None:
        m = SUMMARY.match(text)
        if m:
            lang = "he" if HEB.match(m.group(1)) else "en"
            body = clean(text[m.end():], MAX_SUMMARY)
            body = sentence(body) if lang == "en" else body
            if body and lang not in self.summary:
                self.summary[lang] = body
            return
        label = LANG_LABEL.match(text)
        if INSTALL.match(text[label.end():] if label else text):
            return
        if bullet:
            self._item("other", None, text)
            return
        he, en, _ = split(text)
        for lang, part in (("he", he), ("en", en)):
            body = clean(part, MAX_SUMMARY)
            body = sentence(body) if lang == "en" else body
            if body and lang not in self.plain:
                self.plain[lang] = body

    def _item(self, kind: str, label: dict[str, str | None] | None, text: str) -> None:
        he, en, labelled = split(text)
        a, b = clean(he), sentence(clean(en))
        if not a and not b:
            return
        lang = "he" if a and not b else "en" if b and not a else None
        last = self.items[-1] if self.items else None
        if labelled and lang and self.half and self.half != lang and last is not None and last["kind"] == kind:
            last[lang] = a or b  # the other half of a labelled pair (`**עברית:**` then `**English:**`, either order)
            self.half = None
            return
        self.items.append({"kind": kind, "label": label, "he": a or None, "en": b or None})
        self.half = lang if labelled else None

    def result_summary(self) -> dict[str, str | None]:
        out = {lang: self.summary.get(lang) or self.plain.get(lang) for lang in ("he", "en")}
        return {"he": out["he"] or None, "en": out["en"] or None}


def heading_parts(rest: str) -> tuple[str | None, str]:
    """(date, title) of the text after `## <version>`: `(pilot) - 2026-12-12 - the title`, `(pilot) — the title`, `- 2026-12-12`."""
    m = HEAD_REST.match(rest)
    if not m:
        return None, rest.strip()
    day = m.group(1)
    if day:
        try:
            dt.date.fromisoformat(day)
        except ValueError:
            day = None
    return day, m.group(2).strip()


def entry(sec: Section, *, installed: bool) -> dict[str, Any] | None:
    """The card entry of one section, or None when it has nothing to show."""
    body = _Body()
    body.feed(sec.lines)
    day, title = heading_parts(sec.heading)
    summary = body.result_summary()
    if not summary["he"] and not summary["en"]:
        summary = pair(title, MAX_SUMMARY)
    items = body.items
    if not items and not summary["he"] and not summary["en"]:
        return None
    return {"version": sec.version, "date": day, "installed": installed, "platform_restart": body.restart, "summary": summary,
            "items": items[:MAX_ITEMS], "more": max(0, len(items) - MAX_ITEMS)}

# ---------------------------------------------------------------- the state's notes


def _vkey(version: str) -> tuple[int, ...]:
    m = RELEASE_RE.match(version)
    return tuple(int(p) for p in m.group(1).split(".")) if m else ()


def select(found: list[Section], installed: str, latest: str | None, update_available: bool) -> list[tuple[Section, bool]]:
    """(section, is the running version) in page order: the bundled versions above `installed` up to `latest` (only while an update is
    offered, newest first, at most MAX_NEWER), then `installed` itself."""
    out: list[tuple[Section, bool]] = []
    if update_available and latest:
        newer = [s for s in found if is_newer(s.version, installed) and not is_newer(s.version, latest)]
        newer.sort(key=lambda s: _vkey(s.version), reverse=True)
        out.extend((s, False) for s in newer[:MAX_NEWER])
    own = next((s for s in found if s.version == installed), None)
    if own is not None:
        out.append((own, True))
    return out


def notes(installed: str, latest: str | None, update_available: bool) -> list[dict[str, Any]]:
    """The `notes` of the update state. Never raises: a missing, unreadable or malformed changelog gives []."""
    try:
        out = []
        for sec, own in select(sections(), installed, latest, update_available):
            e = entry(sec, installed=own)
            if e is not None:
                out.append(e)
        return out
    except Exception:  # noqa: BLE001 - the notes are a courtesy: the state route answers without them
        log.warning("whats_new: the bundled changelog could not be read", exc_info=True)
        return []
