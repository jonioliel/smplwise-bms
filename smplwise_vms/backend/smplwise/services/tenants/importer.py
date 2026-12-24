"""TENANTS-STRUCT-2690: importing floors, units and resident cards from a CSV or Excel file (design docs/changes/CR-TENANTS-2690.md
section 8.1 "Import", 13 "Structure"; change note docs/changes/TENANTS-STRUCT-2690.md).

Two steps, nothing stored by the first:
1. `preview(conn, building_id, data, ...)` reads the file, maps its columns, checks every row against the building as it is now and
   answers what will be created (floors, units, cards), what will be updated (an existing card found by its number in the same
   apartment) and which rows are wrong and why. The plan is kept IN MEMORY only (never in the database: no migration, never in a
   backup), bound to the person who made it, the building, and two tokens of the building at that moment (the structure and its cards),
   for `PLAN_TTL_S`. Its answer carries masked numbers only.
2. `apply(conn, plan_id, user_id, ...)` takes the plan once (a second apply answers "gone"), refuses it when the building's structure
   or cards changed since the preview (`tenants_import_stale`) and writes exactly the planned rows in one transaction (SAVEPOINT): a
   refusal half-way leaves nothing. Rows with an error are never written. An import never removes or renames anything.

The file:
* CSV: UTF-8 (with or without a BOM), UTF-16 with a BOM, or Windows-1255 (what a Hebrew Excel saves as "CSV"); comma, semicolon or tab,
  told from the header line; anything else is refused with its own code. A cell that looks like a formula (`=`, `+`, `-`, `@`) is
  stored as the literal text - nothing is ever evaluated.
* Excel: the xlsx package is read here with the standard library (no new dependency): its directory is checked before anything is
  inflated (entries, total inflated size, encryption), each part is read with a cap, and the XML is parsed by expat with a document
  type declaration or an entity declaration refused. The first sheet is read; a formula cell is the formula's text with `=` in front
  (its cached result is ignored); the old binary .xls is refused (`tenants_import_format`).
* Caps: `MAX_FILE_BYTES` (below the app-wide request cap; a far larger body is refused by that cap before any route runs), `MAX_ROWS` data rows, `MAX_COLS` columns, `MAX_CELL` characters per cell (a row error, not a file error).
  An Excel package is held to what an honest file of that many rows needs (review 2026-12-15 F-05): `XLSX_MAX_INFLATED` in all,
  `XLSX_MAX_ELEMENTS` XML elements, `XLSX_MAX_ROW_CELLS` cells in one row; only one preview reads a file at a time (`_BUSY`: a second one
  is told to wait, 429 `tenants_import_busy`). Any reading failure that is not one of the import's own refusals is
  `tenants_import_invalid`, never a server error.
* Card rights (review F-01): `cards` = `full` (card rights and the numbers), `names` (card rights without the numbers: a row with a
  number is refused as `phones_not_allowed` before anything is looked up) or `none` (no card rights: a row with a name or a number is
  refused as `cards_not_allowed`). A real and a wrong number therefore answer the same to a caller who may not see numbers.
* Every row is also held to the building's floor cap (`structure.FLOORS_MAX`, `floor_limit`), the units-per-floor cap
  (`structure.PER_FLOOR_MAX`, `floor_full`) and the vacant rule (a vacant unit holds no card, `vacant_with_card`). The entrance column
  sets a new unit's entrance; for an existing unit it is not changed and the row says so (`entrance_ignored`).
* Columns are recognised by their header in Hebrew or English (`COLUMN_NAMES`, read through `ALIASES`); floor and unit are required,
  each column at most once; other columns are ignored and shown as such. There is no column for a door code. The downloadable
  template (TENANTS-IMPORT-TEMPLATE-2740, import_template.py) is written from the same table.
* TENANTS-ANSWERS-B-2690 Q24 (owner answer b, 16.12): the import also brings the WhatsApp consent, the marketing consent and the card's
  note. A consent cell is a closed word (`CONSENT_WORDS`: yes / no / unknown; an empty cell changes nothing) and the values pass the
  same check as a hand edit (`store.create_card` / `update_card`); an imported consent is recorded with the source `import` and the
  time of the import (the manual path records no notice version, so neither does the import). The note is plain text (the card's
  own rule; an empty cell never clears a note). These are card fields: a caller without card rights is refused them like a name
  (`cards_not_allowed`) and still imports floors and units; a row with them and no name is `name_missing`. The preview says which
  fields a row sets (`sets`), never their values.
* UNIT-TYPES-2780: the type column takes the name of any unit type of the installation (services/tenants/unit_types.py, every
  language), and the unit cell may carry it before the number ("חנות 12א"). A word that is no type is a question, not a refusal: its
  rows say `kind_unknown`, `unknown_kinds` lists each word once with the type it looks like, and the same file read again with
  `kind_map` ({word: a type or `vacant`}) takes the answer. A row without a type takes the floor's or the building's default. One number
  under two types in one file makes two units; a number that several units have and a row without a type is `unit_ambiguous`."""
from __future__ import annotations

import csv
import heapq
import io
import re
import secrets
import sqlite3
import threading
import time
import unicodedata
import zipfile
import zlib
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any
from xml.parsers import expat

from ...audit import audit
from ...db import new_id, now_iso
from . import activity, card_units, store, structure, unit_types
from . import settings_doc as sd
from .activity import Actor
from .model import ENTRANCE_MAX, LABEL_MAX, NAME_MAX, NOTE_MAX, FieldInvalid, clean_text, mask_phone, normalise_phone
from .store import TenantsError
from ...test_reset import register_reset

MAX_FILE_BYTES = 960 * 1024  # below the app-wide 1 MiB request cap (body_limit.DEFAULT_MAX), so this refusal is the one a user meets
MAX_ROWS = 5000
MAX_COLS = 40
MAX_CELL = 200
XLSX_MAX_ENTRIES = 400
XLSX_MAX_INFLATED = 8 * 1024 * 1024
XLSX_MAX_PART = 8 * 1024 * 1024
XLSX_MAX_ELEMENTS = 400_000
XLSX_MAX_ROW_CELLS = 4 * MAX_COLS
XLSX_MAX_ROW_NUMBER = 1_048_576  # Excel's last row
PLAN_TTL_S = 30 * 60
MAX_PLANS = 32
MAX_PLANS_PER_USER = 3
CARD_MODES: tuple[str, ...] = ("full", "names", "none")
ANSWER_ROWS_OK = 300
ANSWER_ROWS_BAD = 1000
ANSWER_UNITS = 300
FLOOR_WORD_MAX = 30
KIND_MAP_MAX = 200  # the answers one preview takes
UNKNOWN_KINDS_MAX = 40  # the unknown type words one answer asks about; the rows of the others only say so

# The columns the import reads and the header names of each (Hebrew and English, compared case-folded). TENANTS-IMPORT-TEMPLATE-2740:
# the ONE table of names - `map_columns` reads it through `ALIASES`, the downloadable template (import_template.py) writes each column's
# first name in the screen's language from it, so a column or name added here reaches both. Put the clearest name of a language first.
COLUMN_NAMES: dict[str, tuple[str, ...]] = {
    "building": ("בניין", "מבנה", "שם הבניין", "building", "bldg", "tower"),
    "floor": ("קומה", "מספר קומה", "floor", "level", "storey", "story"),
    "unit": ("דירה", "מספר דירה", "יחידה", "מספר יחידה", "חנות", "משרד", "unit", "apartment", "apt", "flat", "unit number", "apartment number"),
    "kind": ("סוג", "סוג יחידה", "סוג הדירה", "kind", "type", "unit type"),
    "entrance": ("כניסה", "entrance"),
    "name": ("שם", "שם מלא", "שם הדייר", "שם איש קשר", "דייר", "name", "full name", "resident", "contact"),
    "phone": ("טלפון", "נייד", "טלפון נייד", "מספר טלפון", "פלאפון", "סלולרי", "phone", "mobile", "cell", "phone number", "mobile number"),
    "role": ("תפקיד", "סטטוס", "מעמד", "role", "status"),
    "lang": ("שפה", "language", "lang"),
    "wa_consent": ("הסכמה לוואטסאפ", "הסכמה לווטסאפ", "הסכמה להודעות", "הסכמה", "whatsapp consent", "wa consent", "consent"),
    "marketing_consent": ("הסכמה לשיווק", "הסכמה לדיוור", "הסכמה לפרסום", "marketing consent", "marketing"),
    "note": ("הערה", "הערות", "note", "notes", "remarks"),
    # TENANTS-MULTI-UNIT: the person's other units in this building, labels separated by commas
    "extra_units": ("יחידות נוספות", "דירות נוספות", "יחידה נוספת", "extra units", "additional units", "other units"),
    # TENANTS-IMPORT-AREA-COLUMN-2730: the unit's area in square metres (what a demand by area prices the unit by)
    "area": ("שטח במ״ר", "שטח", "שטח במ\"ר", "שטח (מ\"ר)", "שטח (מ״ר)", "שטח מ\"ר", "שטח מ״ר", "מ\"ר", "מ״ר", "שטח בנוי", "area (m2)", "area", "area m2",
             "area (sqm)", "area sqm", "size", "size m2", "size (m2)", "sqm", "sq m", "m2", "square meters", "square metres"),
}
FIELDS: tuple[str, ...] = tuple(COLUMN_NAMES)
ALIASES: dict[str, str] = {}
for _field, _names in COLUMN_NAMES.items():
    for _n in _names:
        ALIASES[_n] = _field

ROLE_WORDS: dict[str, str] = {}
for _role, _names in {
    "owner": ("בעלים", "בעל הדירה", "בעלת הדירה", "בעל", "בעלת", "owner"),
    "tenant": ("שוכר", "שוכרת", "שוכרים", "דייר", "דיירת", "tenant", "renter", "resident"),
    "committee": ("ועד", "חבר ועד", "חברת ועד", "חבר/ת ועד", "committee", "committee member"),
    "committee_chair": ('יו"ר', "יו״ר", "יושב ראש", "יושבת ראש", 'יו"ר ועד', "יו״ר ועד", "chair", "chairperson"),
    "committee_treasurer": ("גזבר", "גזברית", "treasurer"),
    "business": ("עסק", "חברה", "business", "company"),
    "other": ("אחר", "אחרת", "other"),
}.items():
    for _n in (*_names, _role):
        ROLE_WORDS[_n.casefold()] = _role
KIND_WORDS: dict[str, str] = {}
for _kind, _names in {
    "apartment": ("דירה", "דירת מגורים", "apartment", "apt", "flat", "residence"),
    "shop": ("חנות", "shop", "store", "retail"),
    "office": ("משרד", "office"),
    "storage": ("מחסן", "storage", "storeroom", "store room"),
    # TENANTS-UNIT-KIND-PARKING-2740: one parking space (a car park, "חניון", is not a kind word)
    "parking": ("חניה", "חנייה", "מקום חניה", "מקום חנייה", "parking", "parking space", "parking spot"),
    "vacant": ("ריקה", "ריק", "פנויה", "פנוי", "vacant", "empty"),
}.items():
    for _n in (*_names, _kind):
        KIND_WORDS[_n.casefold()] = _kind
# UNIT-TYPES-2780: more names of the two built-in types that are no kind (the names of every type are read from unit_types)
TYPE_WORDS: dict[str, str] = {"חדר מלון": "room", "חדר אירוח": "room", "hotel room": "room", "guest room": "room",
                              "קומה שלמה": "floor", "קומה מושכרת": "floor", "whole floor": "floor", "full floor": "floor"}
CONSENT_WORDS: dict[str, str] = {}
for _answer, _names in {
    "yes": ("כן", "מאשר", "מאשרת", "מסכים", "מסכימה", "yes", "y", "true", "1"),
    "no": ("לא", "מסרב", "מסרבת", "no", "n", "false", "0"),
    "unknown": ("לא ידוע", "לא נשאל", "unknown"),
}.items():
    for _n in _names:
        CONSENT_WORDS[_n.casefold()] = _answer
CARD_EXTRA: tuple[str, ...] = ("wa_consent", "marketing_consent", "note")
LANG_WORDS = {"he": "he", "עברית": "he", "hebrew": "he", "en": "en", "english": "en", "אנגלית": "en"}
GROUND_WORDS = frozenset({"קרקע", "ק", "לובי", "ground", "g", "lobby"})
_FLOOR_PREFIX = re.compile(r"^(קומה|floor|level|קו')\s*", re.IGNORECASE)
_LEVEL = re.compile(r"^-?\d{1,4}$")
_XL_INT = re.compile(r"^-?\d+\.0+$")
_LOCAL_NO_ZERO = re.compile(r"^[1-9]\d{7,8}$")
_AREA = re.compile(r"^([0-9]{1,6})(?:[.,]([0-9]))?$")  # TENANTS-IMPORT-AREA-COLUMN-2730: square metres, one decimal at most (a comma may be the point)


class ImportRefused(Exception):
    """A whole-file refusal: `code` (tenants_import_*), HTTP `status`, `details`."""

    def __init__(self, code: str, status: int = 422, details: dict[str, Any] | None = None):
        super().__init__(code)
        self.code = code
        self.status = status
        self.details = details or {}


# ---------------------------------------------------------------- reading the file

def read_table(data: bytes) -> tuple[str, list[list[str]], str | None]:
    """(kind `csv` | `xlsx`, rows of cell texts, the sheet's name for an Excel file). Any failure that is not one of the import's own
    refusals is `tenants_import_invalid` (a damaged file never becomes a server error)."""
    try:
        return _read_table(data)
    except ImportRefused:
        raise
    except Exception:  # noqa: BLE001 - review F-06: zlib.error, an int() past the digit limit, anything a hostile package finds
        raise ImportRefused("tenants_import_invalid") from None


def _read_table(data: bytes) -> tuple[str, list[list[str]], str | None]:
    if len(data) > MAX_FILE_BYTES:
        raise ImportRefused("tenants_import_too_large", 413, {"max_bytes": MAX_FILE_BYTES})
    if not data.strip():
        raise ImportRefused("tenants_import_empty")
    if data.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):  # the old binary Excel (and every other OLE file)
        raise ImportRefused("tenants_import_format", 415)
    if data.startswith(b"PK\x03\x04"):
        rows, sheet = _read_xlsx(data)
        return "xlsx", rows, sheet
    if data.startswith((b"%PDF", b"\x89PNG", b"\xff\xd8\xff", b"GIF8")):
        raise ImportRefused("tenants_import_format", 415)
    return "csv", _read_csv(_decode(data)), None


def _decode(data: bytes) -> str:
    try:
        if data.startswith(b"\xef\xbb\xbf"):
            return data[3:].decode("utf-8")
        if data.startswith((b"\xff\xfe", b"\xfe\xff")):
            return data.decode("utf-16")
    except UnicodeDecodeError:
        raise ImportRefused("tenants_import_encoding") from None
    if b"\x00" in data:
        raise ImportRefused("tenants_import_invalid")
    for encoding in ("utf-8", "cp1255"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ImportRefused("tenants_import_encoding")


def _read_csv(text: str) -> list[list[str]]:
    first = text.split("\n", 1)[0]
    delimiter = max((",", ";", "\t"), key=lambda d: (first.count(d), d == ","))
    out: list[list[str]] = []
    filled = 0
    try:
        for cells in csv.reader(io.StringIO(text, newline=""), delimiter=delimiter):
            row = cells[:MAX_COLS]
            out.append(row)
            if any(c.strip() for c in row):
                filled += 1
                if filled > MAX_ROWS + 1:  # the header and MAX_ROWS data rows
                    raise ImportRefused("tenants_import_too_many_rows", 413, {"max_rows": MAX_ROWS})
    except csv.Error:
        raise ImportRefused("tenants_import_invalid") from None
    return out


class _Expat:
    """A namespace-aware expat run that refuses DTDs and entities and caps the element count; `on_start(local, attrs)`,
    `on_end(local)`, `on_text(text)`."""

    def __init__(self, on_start: Any, on_end: Any = None, on_text: Any = None):
        self.p = expat.ParserCreate(namespace_separator=" ")
        self.count = 0

        def refuse(*_a: Any) -> None:
            raise ImportRefused("tenants_import_invalid")

        def start(name: str, attrs: dict[str, str]) -> None:
            self.count += 1
            if self.count > XLSX_MAX_ELEMENTS:
                raise ImportRefused("tenants_import_too_large", 413)
            on_start(name.rsplit(" ", 1)[-1], {k.rsplit(" ", 1)[-1]: v for k, v in attrs.items()})

        self.p.StartDoctypeDeclHandler = refuse
        self.p.EntityDeclHandler = refuse
        self.p.ExternalEntityRefHandler = refuse
        self.p.StartElementHandler = start
        if on_end:
            self.p.EndElementHandler = lambda name: on_end(name.rsplit(" ", 1)[-1])
        if on_text:
            self.p.CharacterDataHandler = on_text

    def run(self, data: bytes) -> None:
        try:
            self.p.Parse(data, True)
        except ImportRefused:
            raise
        except Exception:  # noqa: BLE001 - ExpatError and whatever a handler meets in a hostile part
            raise ImportRefused("tenants_import_invalid") from None


def _read_xlsx(data: bytes) -> tuple[list[list[str]], str | None]:
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
        infos = zf.infolist()
    except (zipfile.BadZipFile, zipfile.LargeZipFile, ValueError, OSError, EOFError, NotImplementedError):
        raise ImportRefused("tenants_import_invalid") from None
    if len(infos) > XLSX_MAX_ENTRIES:
        raise ImportRefused("tenants_import_invalid")
    if sum(max(0, i.file_size) for i in infos) > XLSX_MAX_INFLATED:
        raise ImportRefused("tenants_import_too_large", 413)
    if any(i.flag_bits & 0x1 or i.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) for i in infos):
        raise ImportRefused("tenants_import_invalid")
    names = {i.filename: i for i in infos}

    def part(name: str, required: bool = True) -> bytes | None:
        info = names.get(name)
        if info is None:
            if required:
                raise ImportRefused("tenants_import_invalid")
            return None
        if info.file_size > XLSX_MAX_PART:
            raise ImportRefused("tenants_import_too_large", 413)
        try:
            with zf.open(info) as fp:
                raw = fp.read(XLSX_MAX_PART + 1)
        except (zipfile.BadZipFile, zlib.error, ValueError, OSError, EOFError, NotImplementedError, RuntimeError):
            raise ImportRefused("tenants_import_invalid") from None
        if len(raw) > XLSX_MAX_PART:
            raise ImportRefused("tenants_import_too_large", 413)
        return raw

    sheets: list[tuple[str, str]] = []
    _Expat(lambda n, a: sheets.append((a.get("name", ""), a.get("id", ""))) if n == "sheet" else None).run(part("xl/workbook.xml") or b"")
    if not sheets:
        raise ImportRefused("tenants_import_empty")
    rels: dict[str, str] = {}
    _Expat(lambda n, a: rels.__setitem__(a.get("Id", ""), a.get("Target", "")) if n == "Relationship" else None).run(
        part("xl/_rels/workbook.xml.rels") or b"")
    target = rels.get(sheets[0][1], "")
    path = target.lstrip("/") if target.startswith("/") else _join("xl", target)
    if not path or path not in names:
        raise ImportRefused("tenants_import_invalid")
    shared = _shared_strings(part("xl/sharedStrings.xml", required=False))
    return _sheet_rows(part(path) or b"", shared), sheets[0][0] or None


def _join(base: str, target: str) -> str:
    parts = base.split("/")
    for p in target.replace("\\", "/").split("/"):
        if p == "..":
            if parts:
                parts.pop()
        elif p and p != ".":
            parts.append(p)
    return "/".join(parts)


def _shared_strings(raw: bytes | None) -> list[str]:
    if not raw:
        return []
    out: list[str] = []
    st: dict[str, Any] = {"si": None, "t": False, "skip": 0}

    def start(n: str, _a: dict[str, str]) -> None:
        if n == "si":
            st["si"] = []
        elif n in ("rPh", "phoneticPr"):
            st["skip"] += 1
        elif n == "t" and st["si"] is not None and not st["skip"]:
            st["t"] = True

    def end(n: str) -> None:
        if n == "si":
            out.append("".join(st["si"] or []))
            st["si"] = None
        elif n in ("rPh", "phoneticPr"):
            st["skip"] -= 1
        elif n == "t":
            st["t"] = False

    def text(s: str) -> None:
        if st["t"] and st["si"] is not None:
            st["si"].append(s)

    _Expat(start, end, text).run(raw)
    return out


def _col(ref: str) -> int:
    n = 0
    for ch in ref:
        if "A" <= ch <= "Z":
            n = n * 26 + (ord(ch) - 64)
        else:
            break
    return n - 1


def _sheet_rows(raw: bytes, shared: list[str]) -> list[list[str]]:
    rows: dict[int, dict[int, str]] = {}
    st: dict[str, Any] = {"row": 0, "col": -1, "t": "", "buf": None, "f": None, "v": None, "is": None, "in": "", "cells": 0}

    def start(n: str, a: dict[str, str]) -> None:
        if n == "row":
            r = a.get("r")
            if r is None:
                st["row"] += 1
            elif r.isascii() and r.isdigit() and len(r) <= 7 and 0 < int(r) <= XLSX_MAX_ROW_NUMBER:
                st["row"] = int(r)
            else:  # review F-06: a 5000-digit or a superscript row number is a damaged file, not a server error
                raise ImportRefused("tenants_import_invalid")
            st["col"] = -1
            st["cells"] = 0
        elif n == "c":
            st["cells"] += 1
            if st["cells"] > XLSX_MAX_ROW_CELLS:  # review F-05: a row of endless cells is refused at once
                raise ImportRefused("tenants_import_too_large", 413)
            ref = a.get("r", "")
            st["col"] = _col(ref) if ref else st["col"] + 1
            st["t"] = a.get("t", "")
            st["f"] = None
            st["v"] = None
            st["is"] = None
        elif n in ("v", "f"):
            st["in"] = n
            st["buf"] = []
        elif n == "is":
            st["is"] = []
        elif n == "t" and st["is"] is not None:
            st["in"] = "t"
            st["buf"] = []

    def end(n: str) -> None:
        if n in ("v", "f") and st["in"] == n:
            st[n] = "".join(st["buf"] or [])
            st["in"] = ""
        elif n == "t" and st["in"] == "t":
            st["is"].append("".join(st["buf"] or []))
            st["in"] = ""
        elif n == "c":
            col = st["col"]
            if 0 <= col < MAX_COLS:
                value = _cell_value(st, shared)
                if value.strip():  # review F-10: a row counts when it holds something (formatting alone is an empty row, as in a CSV)
                    if st["row"] not in rows and len(rows) >= MAX_ROWS + 1:
                        raise ImportRefused("tenants_import_too_many_rows", 413, {"max_rows": MAX_ROWS})
                    rows.setdefault(st["row"], {})[col] = value

    def text(s: str) -> None:
        if st["in"]:
            st["buf"].append(s)

    _Expat(start, end, text).run(raw)
    out: list[list[str]] = []
    for r in sorted(rows):
        cells = rows[r]
        out.append([cells.get(i, "") for i in range(max(cells) + 1)] if cells else [])
    return out


def _cell_value(st: dict[str, Any], shared: list[str]) -> str:
    if st["f"] is not None:
        return "=" + st["f"]  # a formula is its text, never its (cached) result
    t, v = st["t"], st["v"]
    if t == "s":
        try:
            i = int(v or "")
        except ValueError:
            return ""
        return shared[i] if 0 <= i < len(shared) else ""  # review N-01: a negative index reads nothing
    if t == "inlineStr":
        return "".join(st["is"] or [])
    if t == "b":
        return "TRUE" if v == "1" else "FALSE"
    if v is None:
        return ""
    if t in ("str", "e"):
        return v
    return v[: v.index(".")] if _XL_INT.match(v) else v


# ---------------------------------------------------------------- columns and rows

def _norm_header(h: str) -> str:
    h = "".join(ch for ch in h if unicodedata.category(ch) not in ("Cf", "Cc"))
    return re.sub(r"\s+", " ", h.strip().strip("\"'*:").strip()).casefold()


def field_of(header: str) -> str | None:
    """The field a header cell names (None = a column the import does not read)."""
    return ALIASES.get(_norm_header(header))


def map_columns(header: list[str]) -> list[str | None]:
    """The field of each header cell (None = not imported). Refuses a header without floor and unit, or with a field twice."""
    fields: list[str | None] = []
    for h in header:
        f = field_of(h)
        if f is not None and f in fields:
            raise ImportRefused("tenants_import_header", 422, {"duplicate": f})
        fields.append(f)
    missing = [f for f in ("floor", "unit") if f not in fields]
    if missing:
        raise ImportRefused("tenants_import_header", 422, {"missing": missing})
    return fields


def parse_area(cell: str) -> int | None:
    """TENANTS-IMPORT-AREA-COLUMN-2730: an area cell in hundredths of a square metre (85.5 -> 8550), or None when it is not a positive
    number with at most one decimal within the unit cap (`store.AREA_MAX`). Ascii digits only; no sign, exponent, unit or thousands mark."""
    m = _AREA.match(cell.strip())
    if m is None:
        return None
    centi = int(m.group(1)) * 100 + int(m.group(2) or 0) * 10
    return centi if 1 <= centi <= store.AREA_MAX else None


def _word(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip()).casefold()


Named = tuple[str | None, str]  # what a cell says about a unit: its type when it names one, its label


def _extra_labels(cell: str, own: Named, read: Callable[[str], Named]) -> list[Named]:
    """The units an extra-units cell names (a case-folded label and its type when the cell says one, in order, never the row's own
    unit, never twice). "חניה 5" beside apartment 5 is another unit, "5" is its own."""
    out: list[Named] = []
    for part in re.split(r"[,;،]", cell) if cell else []:
        kind, lab = read(part)
        one = (kind, lab.casefold())
        if lab and not (one[1] == own[1].casefold() and unit_types.clashes(kind, own[0])) and one not in out:
            out.append(one)
    return out


def _words(conn: sqlite3.Connection, kind_map: dict[str, str] | None) -> dict[str, str | None]:
    """{a word of the type column: a type, `vacant`, or None for the neutral word} - the file's own answers first, then the names of
    the installation's types, then the words the import always knew."""
    types = unit_types.live_types(conn)
    chosen: dict[str, str | None] = {}
    for word, key in (kind_map or {}).items():
        if not isinstance(word, str) or not isinstance(key, str) or (key != "vacant" and key not in types):
            raise FieldInvalid("kind_map", "choice")
        chosen[_word(word)] = key
    return {**KIND_WORDS, **TYPE_WORDS, **unit_types.names(conn).word_types(), **chosen}


def _looks_like(word: str, words: dict[str, str | None]) -> str | None:
    """The type an unknown word starts with or ends with ("מחסן גדול" -> storage), for the question's first choice."""
    parts = word.split(" ")
    return next((words[p] for p in (parts[0], parts[-1]) if len(parts) > 1 and words.get(p) not in (None, "vacant")), None)


def _order_rows(deps: list[set[int]]) -> tuple[list[int], set[int]]:
    """TENANTS-IMPORT-SAME-FILE-UNITS-2730: the order the rows are read in. `deps[i]` holds the rows whose apartment row `i` names as an
    extra unit; a row is read after them and otherwise in file order (a file without such a reference keeps its order exactly).
    Returns (the order, the rows that wait for each other in a circle - read last, in file order)."""
    waiting = [set(d) for d in deps]
    users: dict[int, list[int]] = {}
    for i, d in enumerate(deps):
        for j in d:
            users.setdefault(j, []).append(i)
    heap = [i for i, d in enumerate(waiting) if not d]
    heapq.heapify(heap)
    order: list[int] = []
    while heap:
        i = heapq.heappop(heap)
        order.append(i)
        for u in users.get(i, ()):
            waiting[u].discard(i)
            if not waiting[u]:
                heapq.heappush(heap, u)
    done = set(order)
    cyclic = {i for i in range(len(deps)) if i not in done}
    return order + sorted(cyclic), cyclic


@dataclass
class _Unit:
    key: str  # an existing unit's id, or "new:<type>:<label>"
    id: str | None
    level: int
    floor_id: str | None
    label: str
    kind: str
    type: str | None = None  # UNIT-TYPES-2780; None = a vacant unit nobody gave a type
    entrance: str = ""
    revision: int = 0  # an existing unit's revision (the area update checks it)
    area: int | None = None  # the area the unit holds now, in hundredths of a square metre
    area_file: int | None = None  # the area a good row of this file gives it
    keys: set[str] = field(default_factory=set)  # phone keys of its live (and planned) cards
    names: set[str] = field(default_factory=set)  # case-folded names of its cards without a number
    cards: list[dict[str, Any]] = field(default_factory=list)  # its existing live cards


@dataclass
class Plan:
    id: str
    user_id: str
    building_id: str
    created: float
    structure_rev: str
    cards_rev: str
    floors: list[dict[str, Any]]
    units: list[dict[str, Any]]
    cards_new: list[dict[str, Any]]
    cards_update: list[dict[str, Any]]
    totals: dict[str, int]
    needs: dict[str, bool]
    # TENANTS-MULTI-UNIT: {"card": a card id or "new:<n>", "unit_id": the unit's id, None for a unit this file creates,
    # "unit_key": the plan's key of the unit} - TENANTS-IMPORT-SAME-FILE-UNITS-2730: the key finds the unit the plan creates first
    links: list[dict[str, Any]] = field(default_factory=list)
    # TENANTS-IMPORT-AREA-COLUMN-2730: [{"unit_id", "revision", "area_centi"}] - areas the file sets on units that already exist
    areas: list[dict[str, Any]] = field(default_factory=list)


_PLANS: dict[str, Plan] = {}
_PLANS_LOCK = threading.Lock()
_BUSY = threading.Lock()  # review F-05: one preview reads a file at a time in this process


def _clock() -> float:
    return time.monotonic()


def _reset() -> None:
    with _PLANS_LOCK:
        _PLANS.clear()


register_reset(__name__, ("_PLANS",), _reset)


def _sweep() -> None:
    """Drop expired plans (their numbers leave memory on time). Called with `_PLANS_LOCK` held."""
    now = _clock()
    for pid in [p.id for p in _PLANS.values() if now - p.created > PLAN_TTL_S]:
        _PLANS.pop(pid, None)


def _keep(plan: Plan) -> None:
    with _PLANS_LOCK:
        _sweep()
        mine = sorted((p for p in _PLANS.values() if p.user_id == plan.user_id), key=lambda p: p.created)
        for old in mine[: max(0, len(mine) - MAX_PLANS_PER_USER + 1)]:  # review F-11: one person cannot push out everyone else's plans
            _PLANS.pop(old.id, None)
        while len(_PLANS) >= MAX_PLANS:
            _PLANS.pop(min(_PLANS.values(), key=lambda p: p.created).id, None)
        _PLANS[plan.id] = plan


def peek(plan_id: str, user_id: str) -> Plan | None:
    """The live plan of this person, or None (unknown, another person's, expired)."""
    with _PLANS_LOCK:
        _sweep()
        plan = _PLANS.get(plan_id)
        if plan is None or plan.user_id != user_id or _clock() - plan.created > PLAN_TTL_S:
            return None
        return plan


def take(plan_id: str, user_id: str) -> Plan | None:
    with _PLANS_LOCK:
        _sweep()
        plan = _PLANS.get(plan_id)
        if plan is None or plan.user_id != user_id:
            return None
        _PLANS.pop(plan_id, None)
        return None if _clock() - plan.created > PLAN_TTL_S else plan


def preview(conn: sqlite3.Connection, building_id: str, building_name: str, data: bytes, *, user_id: str, floor_word: str = "קומה",
            site_kind: str = "residential", cards: str = "full", kind_map: dict[str, str] | None = None) -> dict[str, Any]:
    """Read and check the file against the building; keep the plan; answer the preview (masked numbers only). `cards` is the caller's
    card right (`CARD_MODES`); only one preview runs at a time (429 `tenants_import_busy` for the next). `kind_map`: the caller's
    answers about type words nobody knows ({word: a type or `vacant`})."""
    words = _words(conn, kind_map)
    if cards not in CARD_MODES:
        raise ValueError(cards)
    if not _BUSY.acquire(blocking=False):
        raise ImportRefused("tenants_import_busy", 429)
    try:
        return _preview(conn, building_id, building_name, data, user_id=user_id, floor_word=floor_word, site_kind=site_kind, cards=cards, words=words,
                        chosen={_word(k): v for k, v in (kind_map or {}).items()})
    finally:
        _BUSY.release()


def _preview(conn: sqlite3.Connection, building_id: str, building_name: str, data: bytes, *, user_id: str, floor_word: str,
             site_kind: str, cards: str, words: dict[str, str | None], chosen: dict[str, str]) -> dict[str, Any]:
    file_kind, table, sheet = read_table(data)
    while table and not any(c.strip() for c in table[0]):
        table.pop(0)
    if not table:
        raise ImportRefused("tenants_import_empty")
    header = table[0]
    fields = map_columns(header)
    body = [r for r in table[1:] if any(c.strip() for c in r)]
    if not body:
        raise ImportRefused("tenants_import_empty")
    if len(body) > MAX_ROWS:
        raise ImportRefused("tenants_import_too_many_rows", 413, {"max_rows": MAX_ROWS})
    lines = [i + 1 for i, r in enumerate(table) if i > 0 and any(c.strip() for c in r)]
    floor_word = clean_text(floor_word or "קומה", "floor_word", max_len=FLOOR_WORD_MAX, required=True)

    tree = structure.live_floors(conn, building_id)
    by_level: dict[int, list[dict[str, Any]]] = {}
    by_name: dict[str, dict[str, Any]] = {}
    for f in tree:
        by_level.setdefault(f["level"], []).append(f)
        by_name.setdefault(_word(f["name"]), f)
    level_of_floor = {f["id"]: f["level"] for f in tree}
    namer = unit_types.names(conn)
    default_building, default_floors = unit_types.defaults(conn, building_id)
    by_label: dict[str, list[_Unit]] = {}  # by case-folded label: one number may stand under several types (UNIT-TYPES-2780)
    by_id: dict[str, _Unit] = {}
    per_level: dict[int, int] = {}  # live and planned units per floor level (the units-per-floor cap)
    for u in structure._units(conn, building_id):
        unit = _Unit(u["id"], u["id"], level_of_floor.get(u["floor_id"], -10**6), u["floor_id"], u["label"], u["kind"], entrance=u["entrance"],
                     type=unit_types.type_key_of(namer.types, u), revision=u["revision"], area=u.get("area_centi"))
        by_label.setdefault(u["label"].casefold(), []).append(unit)
        by_id[u["id"]] = unit
        if u["floor_id"] in level_of_floor:
            per_level[level_of_floor[u["floor_id"]]] = per_level.get(level_of_floor[u["floor_id"]], 0) + 1
    for c in conn.execute("SELECT c.id, c.unit_id, c.name, c.role, c.lang, c.phone_key, c.revision, c.wa_consent, c.marketing_consent, c.note FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                          "JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND c.removed_at IS NULL AND u.deleted_at IS NULL", (building_id,)):
        unit = by_id.get(c["unit_id"])
        if unit is not None:
            unit.cards.append(dict(c))
            if c["phone_key"]:
                unit.keys.add(c["phone_key"])
            else:
                unit.names.add(c["name"].casefold())
    limit = int(sd.effective(conn, "pairing.phones_per_unit", building_id))
    default_role = "business" if site_kind == "commercial" else "tenant"
    new_floors: dict[int, dict[str, Any]] = {}
    new_units: list[_Unit] = []
    cards_new: list[dict[str, Any]] = []
    cards_update: list[dict[str, Any]] = []
    results: list[dict[str, Any]] = []
    touched_cards: set[str] = set()
    links: list[dict[str, Any]] = []
    linked: dict[str, set[str]] = {}  # TENANTS-MULTI-UNIT: {card id: its extra unit ids}; a linked card's number counts in that unit
    for r in conn.execute("SELECT l.card_id, l.unit_id, c.phone_key FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id "
                          "JOIN tenant_units u ON u.id = l.unit_id JOIN floors f ON f.id = u.floor_id "
                          "WHERE f.building_id = ? AND c.removed_at IS NULL AND u.deleted_at IS NULL", (building_id,)):
        linked.setdefault(r["card_id"], set()).add(r["unit_id"])
        target = by_id.get(r["unit_id"])
        if target is not None and r["phone_key"]:
            target.keys.add(r["phone_key"])
    bname = _word(building_name)

    # TENANTS-IMPORT-SAME-FILE-UNITS-2730: an extra unit may be an apartment another row of this file creates. A row is read after the
    # rows that name that apartment in their unit cell; rows that wait for each other in a circle are refused (per row)
    unit_col = fields.index("unit") if "unit" in fields else -1
    extra_col = fields.index("extra_units") if "extra_units" in fields else -1
    kind_col = fields.index("kind") if "kind" in fields else -1
    cell_of = lambda cells, col: cells[col] if 0 <= col < len(cells) else ""  # noqa: E731

    def read(cell: str) -> Named:
        """The type and the label of a unit cell; a label the building already has is taken as it is written."""
        raw = _clean(cell)
        return (None, raw) if raw.casefold() in by_label else unit_types.split_label(namer, raw)

    # UNIT-TYPES-2780: what each row says its unit is (the type column before the unit cell), and the types the file gives each number
    said: list[Named] = []
    said_vacant: list[bool] = []
    file_types: dict[str, set[str]] = {}
    unknown: dict[str, dict[str, Any]] = {}  # a type word nobody knows, or one the caller answered: the rows that say it
    for cells in body:
        kind_cell = _clean(cell_of(cells, kind_col))
        w = _word(kind_cell)
        named, label = read(cell_of(cells, unit_col))
        of_cell = words.get(w) if w else None
        if w and (w in chosen or w not in words) and len(kind_cell) <= MAX_CELL:
            unknown.setdefault(w, {"word": kind_cell, "rows": 0, "type": chosen.get(w), "suggestion": _looks_like(w, words)})["rows"] += 1
        said_vacant.append(of_cell == "vacant")
        if of_cell and of_cell != "vacant" and of_cell != named:
            named, label = of_cell, _clean(cell_of(cells, unit_col)) if named else label
        said.append((named, label))
        if named and label:
            file_types.setdefault(label.casefold(), set()).add(named)

    def find(kind: str | None, label: str, level: int | None = None) -> tuple[_Unit | None, bool]:
        """(the unit a cell means, whether several could be meant). A type finds its own unit; another type's unit answers for it only
        when the file never gives the number two types and the unit stands on the row's own floor (the row then changes nothing in it)."""
        there = by_label.get(label.casefold(), [])
        of_file = file_types.get(label.casefold(), set())
        if kind is not None:
            same = next((u for u in there if u.type == kind), None) or next((u for u in there if u.type is None), None)
            if same is not None or level is None or len(there) != 1 or len(of_file) > 1 or there[0].level != level:
                return same, False
            return there[0], False
        if len(there) == 1 and len(of_file | {u.type for u in there if u.type}) <= 1:
            return there[0], False
        here = [u for u in there if u.level == level] if level is not None else []
        if len(of_file) <= 1 and (len(there) <= 1 or len(here) == 1):
            return (here or there or [None])[0], False
        return None, bool(there) or len(of_file) > 1

    defined: dict[str, list[int]] = {}  # label of a unit that is not in the building yet -> the rows of the file naming it
    for n, (kind, lab) in enumerate(said):
        if lab and find(kind, lab)[0] is None:
            defined.setdefault(lab.casefold(), []).append(n)
    deps: list[set[int]] = []
    for n, cells in enumerate(body):
        need: set[int] = set()
        for kind, lab in _extra_labels(cell_of(cells, extra_col).strip(), said[n], read):
            need.update(m for m in defined.get(lab, ()) if m != n and unit_types.clashes(kind, said[m][0]))
        deps.append(need)
    order, cyclic = _order_rows(deps)
    cyclic_labels = {lab for lab, rs in defined.items() if any(m in cyclic for m in rs)}
    creator: dict[str, int] = {}  # key of a unit this file creates -> the line of the row that creates it

    for n in order:
        line, cells = lines[n], body[n]
        get = {f: (cells[i] if i < len(cells) else "") for i, f in enumerate(fields) if f is not None}
        res: dict[str, Any] = {"row": line, "floor": get.get("floor", "").strip()[:MAX_CELL], "unit": get.get("unit", "").strip()[:MAX_CELL],
                               "name": "", "phone_masked": None, "role": None, "action": "error", "creates": [], "errors": [], "warnings": [], "sets": [],
                               "depends_on": [], "unit_name": None}
        results.append(res)

        def bad(code: str) -> None:
            res["errors"] = [code]

        if any(len(v) > MAX_CELL for v in get.values()):
            bad("cell_too_long")
            continue
        if get.get("building", "").strip() and _word(get["building"]) != bname:
            bad("building_other")
            continue
        level, floor = _parse_floor(get.get("floor", ""), by_name)
        if level is None:
            bad("floor_invalid")
            continue
        if not structure.LEVEL_MIN <= level <= structure.LEVEL_MAX:
            bad("floor_range")
            continue
        if floor is None:
            matches = by_level.get(level, [])
            if len(matches) > 1:
                bad("floor_ambiguous")
                continue
            floor = matches[0] if matches else None
        named, label = said[n]
        area_raw = get.get("area", "").strip()
        area = parse_area(area_raw) if area_raw else None
        if area_raw and area is None:  # TENANTS-IMPORT-AREA-COLUMN-2730: reported for this row; the rest of the file goes on
            res["unit"] = label
            bad("area_invalid")
            continue
        if not label:
            bad("unit_missing")
            continue
        if len(label) > LABEL_MAX:
            bad("unit_too_long")
            continue
        res["unit"] = label
        kind_cell = _word(get.get("kind", ""))
        if kind_cell and kind_cell not in words:  # UNIT-TYPES-2780: a question (`unknown_kinds`), not a refusal of the file
            bad("kind_unknown")
            continue
        vacant = said_vacant[n]
        if named is None and not by_label.get(label.casefold()) and len(file_types.get(label.casefold(), ())) == 1:
            named = next(iter(file_types[label.casefold()]))  # another row of the file says what this number is
        entrance = _clean(get.get("entrance", ""))
        if len(entrance) > ENTRANCE_MAX:
            bad("entrance_too_long")
            continue
        name = _clean(get.get("name", ""))
        res["name"] = name
        if len(name) > NAME_MAX:
            bad("name_too_long")
            continue
        phone_raw = get.get("phone", "").strip()
        extra_raw = {k: get.get(k, "").strip() for k in CARD_EXTRA if get.get(k, "").strip()}
        extra_units_raw = get.get("extra_units", "").strip()
        if cards == "none" and (extra_raw or extra_units_raw):  # Q24: a consent or a note is a card field - refused like a name to a caller without card rights
            bad("cards_not_allowed")
            continue
        if (phone_raw or extra_raw or extra_units_raw) and not name:
            bad("name_missing")
            continue
        # review F-01: the card part follows the caller's card right - refused before any number is read or looked up
        if cards == "none" and (name or phone_raw):
            bad("cards_not_allowed")
            continue
        extra: dict[str, str] = {k: CONSENT_WORDS.get(_word(extra_raw[k]), "") for k in ("wa_consent", "marketing_consent") if k in extra_raw}
        if any(not v for v in extra.values()):
            bad("consent_invalid")
            continue
        if "note" in extra_raw:
            try:
                extra["note"] = clean_text(extra_raw["note"], "note", max_len=NOTE_MAX, multiline=True)
            except FieldInvalid:
                bad("note_invalid")
                continue
        if cards == "names" and phone_raw:
            bad("phones_not_allowed")
            continue
        digits = ""
        if phone_raw:
            try:
                digits = normalise_phone("0" + phone_raw if _LOCAL_NO_ZERO.match(phone_raw) else phone_raw)
                store.demo_phone_guard(conn, digits)  # TENANTS-DEMO-2730: a demo reads the fictional test block only
            except FieldInvalid:
                bad("phone_invalid")
                continue
        res["phone_masked"] = mask_phone(digits)
        role_cell = _word(get.get("role", ""))
        role = ROLE_WORDS.get(role_cell) if role_cell else None
        if role_cell and role is None:
            bad("role_invalid")
            continue
        lang_cell = _word(get.get("lang", ""))
        lang = LANG_WORDS.get(lang_cell) if lang_cell else None
        if lang_cell and lang is None:
            bad("lang_invalid")
            continue
        unit, several = find(named, label, level)
        if several:
            bad("unit_ambiguous")
            continue
        if unit is not None and (unit.level != level or (floor is not None and unit.floor_id is not None and unit.floor_id != floor["id"])):
            bad("unit_other_floor")
            continue
        if area is not None and unit is not None and unit.area_file is not None and unit.area_file != area:
            bad("area_conflict")  # another good row of this file gave the same apartment another area
            continue
        if name and ((unit is None and vacant) or (unit is not None and unit.kind == "vacant")):
            bad("vacant_with_card")  # review F-08: a vacant unit holds no card
            continue
        # TENANTS-MULTI-UNIT: the extra units - existing units of this building, not vacant, never the row's own unit
        extra_targets: list[_Unit] = []
        extra_problem = ""
        for extra_kind, lab in _extra_labels(extra_units_raw, (unit.type if unit is not None else named, label), read):
            target, several = find(extra_kind, lab)
            if several:
                extra_problem = "unit_ambiguous"
            elif target is None:  # TENANTS-IMPORT-SAME-FILE-UNITS-2730: a unit a refused row would have created, or one in a circle
                extra_problem = "extra_unit_cycle" if lab in cyclic_labels else "extra_unit_unknown"
            elif target.kind == "vacant":
                extra_problem = extra_problem or "extra_unit_vacant"
            elif target not in extra_targets:
                extra_targets.append(target)
        if not extra_problem and len(extra_targets) > card_units.EXTRA_UNITS_MAX:
            extra_problem = "extra_units_full"
        if extra_problem:
            bad(extra_problem)
            continue
        if floor is None and level not in new_floors and len(tree) + len(new_floors) >= structure.FLOORS_MAX:
            bad("floor_limit")  # review F-03: the building's floor cap
            continue
        if unit is None and per_level.get(level, 0) >= structure.PER_FLOOR_MAX:
            bad("floor_full")  # review F-07: the units-per-floor cap
            continue
        creates: list[str] = []
        warnings: list[str] = []
        if unit is not None and unit.id is not None and ((named and named != unit.type) or (vacant and unit.kind != "vacant")):
            warnings.append("kind_ignored")
        if unit is not None and unit.id is not None and entrance and entrance != unit.entrance:
            warnings.append("entrance_ignored")
        # the card of this row, if any
        card_op: dict[str, Any] | None = None
        key = store.phone_key(conn, digits) if digits else ""
        if name:
            match = None
            if unit is not None and unit.id is not None:
                match = next((c for c in unit.cards if (key and c["phone_key"] == key) or (not key and not c["phone_key"] and c["name"].casefold() == name.casefold())), None)
            if match is not None:
                if match["id"] in touched_cards:
                    bad("duplicate_row")
                    continue
                patch = {"name": name} if name != match["name"] else {}
                if role and role != match["role"]:
                    patch["role"] = role
                if lang and lang != match["lang"]:
                    patch["lang"] = lang
                for k, value in extra.items():  # Q24: an empty cell changed nothing above; a value equal to the card's is no change
                    if value != match[k]:
                        patch[k] = value
                card_op = {"update": match, "patch": patch}
            else:
                if unit is not None and ((key and key in unit.keys) or (not key and name.casefold() in unit.names)):
                    bad("duplicate_row")
                    continue
                held = len(unit.keys) if unit is not None else 0
                if key and held + 1 > limit:
                    bad("phone_limit")
                    continue
                card_op = {"new": {"name": name, "role": role or default_role, "phone": digits, "lang": lang or "he", **extra}}
                if not digits:
                    warnings.append("no_phone")
        # TENANTS-MULTI-UNIT: the links this row adds (an existing link stays; the import never removes one) and the extra units'
        # number rules - once per apartment, at most `limit` numbers
        card_id = card_op["update"]["id"] if card_op and "update" in card_op else None
        new_links = [t for t in extra_targets if t.key not in linked.get(card_id or "", set())]
        if key and any(key in t.keys for t in new_links):
            bad("extra_unit_phone_taken")
            continue
        if key and any(len(t.keys) + 1 > limit for t in new_links):
            bad("phone_limit")
            continue
        if card_id and len(linked.get(card_id, set()) | {t.key for t in new_links}) > card_units.EXTRA_UNITS_MAX:
            bad("extra_units_full")
            continue
        # the row is good: commit its effects to the plan
        area_set = False
        if floor is None and level not in new_floors:
            new_floors[level] = {"level": level, "name": f"{floor_word} {level}"}
            creates.append("floor")
        if unit is None:
            usual = default_floors.get(floor["id"] if floor else "") or default_building
            of_type = named or (usual if vacant else usual or ("unit" if site_kind == "commercial" else "apartment"))
            unit = _Unit(f"new:{of_type or ''}:{label.casefold()}", None, level, floor["id"] if floor else None, label,
                         unit_types.columns(namer.types, of_type, vacant)[0], entrance=entrance, type=of_type)
            by_label.setdefault(label.casefold(), []).append(unit)
            creator[unit.key] = line
            new_units.append(unit)
            per_level[level] = per_level.get(level, 0) + 1
            creates.append("unit")
        if area is not None and unit.area_file is None:  # TENANTS-IMPORT-AREA-COLUMN-2730: the first good row with an area sets it
            unit.area_file = area
            area_set = unit.id is None or unit.area != area
        if card_op and "new" in card_op:
            cards_new.append({"unit": unit.key, **card_op["new"]})
            card_id = f"new:{len(cards_new) - 1}"
            if key:
                unit.keys.add(key)
            else:
                unit.names.add(name.casefold())
            creates.append("card")
        elif card_op and "update" in card_op:
            touched_cards.add(card_op["update"]["id"])
            if card_op["patch"]:
                cards_update.append({"card_id": card_op["update"]["id"], "revision": card_op["update"]["revision"], "patch": card_op["patch"]})
        for t in new_links:
            links.append({"card": card_id, "unit_id": t.id, "unit_key": t.key})
            if key:
                t.keys.add(key)
            if card_id and not card_id.startswith("new:"):
                linked.setdefault(card_id, set()).add(t.key)
            if t.id is None:  # TENANTS-IMPORT-SAME-FILE-UNITS-2730: an apartment this file creates - the preview names the row that does
                res["depends_on"].append({"unit": t.label, "unit_name": namer.compose(t.type, t.label), "row": creator[t.key]})
        res["role"] = (card_op["new"]["role"] if card_op and "new" in card_op else (role or (card_op["update"]["role"] if card_op else None)))
        res["creates"] = creates
        res["warnings"] = warnings
        res["unit_name"] = namer.compose(unit.type, unit.label)
        if card_op and "new" in card_op:
            res["sets"] = [k for k in CARD_EXTRA if k in extra]
        elif card_op and "update" in card_op:
            res["sets"] = [k for k in CARD_EXTRA if k in card_op["patch"]]
        if new_links:
            res["sets"] = [*res["sets"], "extra_units"]
        if area is not None:
            res["sets"] = [*res["sets"], "area"]
        if creates:
            res["action"] = "create"
        elif card_op and "update" in card_op and (card_op["patch"] or new_links or area_set):
            res["action"] = "update"
        elif area_set:
            res["action"] = "update"
        else:
            res["action"] = "unchanged"

    totals = {"rows": len(results), "floors_new": len(new_floors), "units_new": len(new_units), "cards_new": len(cards_new),
              "cards_updated": len(cards_update), "unchanged": sum(1 for r in results if r["action"] == "unchanged"),
              "errors": sum(1 for r in results if r["errors"]), "warnings": sum(1 for r in results if r["warnings"]),
              "consents": sum(1 for r in results if {"wa_consent", "marketing_consent"} & set(r["sets"])),
              "notes": sum(1 for r in results if "note" in r["sets"])}
    if links:  # TENANTS-MULTI-UNIT: only when the file adds an extra unit (an older reader's totals stay as they were)
        totals["links"] = len(links)
        if any(link["unit_id"] is None for link in links):  # TENANTS-IMPORT-SAME-FILE-UNITS-2730
            totals["same_file_links"] = sum(1 for link in links if link["unit_id"] is None)
    area_updates = [{"unit_id": u.id, "revision": u.revision, "area_centi": u.area_file} for u in by_id.values()
                    if u.id is not None and u.area_file is not None and u.area_file != u.area]
    if area_updates or any(u.area_file is not None for u in new_units):  # TENANTS-IMPORT-AREA-COLUMN-2730: only when the file sets an area
        totals["areas"] = len(area_updates) + sum(1 for u in new_units if u.area_file is not None)
    needs = {"structure": bool(new_floors or new_units or area_updates), "manage": bool(cards_new or cards_update or links)}
    plan = Plan(secrets.token_hex(8), user_id, building_id, _clock(), structure.revision_token(conn, building_id),
                structure.cards_token(conn, building_id), sorted(new_floors.values(), key=lambda f: f["level"]),
                [{"key": u.key, "level": u.level, "floor_id": u.floor_id, "label": u.label, "kind": u.kind, "type_key": unit_types.columns(namer.types, u.type, u.kind == "vacant")[1],
                  "unit_name": namer.compose(u.type, u.label), "type": u.type, "entrance": u.entrance, "area_centi": u.area_file} for u in new_units],
                cards_new, cards_update, totals, needs, links, area_updates)
    if totals["rows"] > totals["errors"]:
        _keep(plan)
    bad_rows = [r for r in results if r["errors"]][:ANSWER_ROWS_BAD]
    good_rows = [r for r in results if not r["errors"]][:ANSWER_ROWS_OK]
    return {"plan_id": plan.id, "expires_in": PLAN_TTL_S, "building_id": building_id,
            "file": {"kind": file_kind, "rows": len(results), "sheet": sheet},
            "columns": [{"index": i, "header": _clean(h)[:MAX_CELL], "field": f} for i, f, h in zip(range(len(fields)), fields, header)],
            "totals": totals, "needs": needs, "floors_new": plan.floors,
            "units_new": [{k: u[k] for k in ("level", "label", "kind", "type", "unit_name")} for u in plan.units[:ANSWER_UNITS]],
            "unknown_kinds": sorted(unknown.values(), key=lambda u: -u["rows"])[:UNKNOWN_KINDS_MAX],
            "rows": sorted(bad_rows + good_rows, key=lambda r: r["row"]), "rows_shown": len(bad_rows) + len(good_rows)}


def _clean(value: str) -> str:
    try:
        return clean_text(value or "", "cell", max_len=10 * MAX_CELL)
    except FieldInvalid:
        return ""


def _parse_floor(cell: str, by_name: dict[str, dict[str, Any]]) -> tuple[int | None, dict[str, Any] | None]:
    """(level, the tree floor when the cell named one) - a number (`5`, `-1`, `קומה 5`, `5.0`), a ground word (0) or a floor's name."""
    raw = _clean(cell)
    if not raw:
        return None, None
    named = by_name.get(_word(raw))
    if named is not None:
        return named["level"], named
    s = _FLOOR_PREFIX.sub("", raw.replace("−", "-").replace("–", "-")).strip()
    if s.casefold() in GROUND_WORDS:
        return 0, None
    if _XL_INT.match(s):
        s = s[: s.index(".")]
    if _LEVEL.match(s):
        return int(s), None
    return None, None


# ---------------------------------------------------------------- apply

def apply(conn: sqlite3.Connection, plan: Plan, *, actor: Actor) -> dict[str, int]:
    """Write exactly the plan (taken by the caller with `take`) in one transaction; refuse it when the building moved since."""
    bid = plan.building_id
    with structure.atomic(conn):
        if structure.revision_token(conn, bid) != plan.structure_rev or structure.cards_token(conn, bid) != plan.cards_rev:
            raise TenantsError("tenants_import_stale", 409)
        floor_of_level = {f["level"]: f["id"] for f in structure.live_floors(conn, bid)}
        for f in plan.floors:
            floor_of_level[f["level"]] = structure.insert_floor(conn, bid, f["name"], f["level"], actor)
        by_floor = structure.units_by_floor(conn, bid)
        order = {fid: max((u["sort_order"] for u in us), default=0) for fid, us in by_floor.items()}
        unit_ids: dict[str, str] = {}
        now = now_iso()
        for u in plan.units:
            fid = u["floor_id"] or floor_of_level[u["level"]]
            order[fid] = order.get(fid, 0) + structure.SORT_STEP
            uid = new_id()
            conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, type_key, entrance, sort_order, area_centi, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                         (uid, fid, u["label"], u["kind"], u.get("type_key"), u.get("entrance", ""), order[fid], u.get("area_centi"), now, now))
            activity.record(conn, action="unit.created", actor=actor, unit_id=uid, building_id=bid, detail={"kind": u["kind"], "via": "import"})
            unit_ids[u["key"]] = uid
        for a in plan.areas:  # TENANTS-IMPORT-AREA-COLUMN-2730: the same write as a hand edit (one `unit.updated` line each)
            store.update_unit(conn, a["unit_id"], a["revision"], {"area_centi": a["area_centi"]}, actor=actor)
        new_cards: list[str] = []
        for c in plan.cards_new:
            fields = {k: c[k] for k in ("name", "role", "lang", *CARD_EXTRA) if k in c}
            if c["phone"]:
                fields["phone"] = c["phone"]
            # Q24: the same checks as a hand edit; a consent is recorded with the source "import" and this time
            new_cards.append(store.create_card(conn, unit_id=unit_ids.get(c["unit"], c["unit"]), fields=fields, actor=actor, consent_via="import")["id"])
        for c in plan.cards_update:
            store.update_card(conn, c["card_id"], c["revision"], c["patch"], actor=actor, consent_via="import")
        for link in plan.links:  # TENANTS-MULTI-UNIT: the same rules as a hand add (a refusal rolls the whole import back)
            card_id = new_cards[int(link["card"][4:])] if link["card"].startswith("new:") else link["card"]
            card_units.add_current(conn, card_id, link["unit_id"] or unit_ids[link["unit_key"]], actor=actor, via="import")
        audit(conn, actor=actor.principal, action="tenants.import", decision="allowed", resource_type="tenant_building", resource_id=bid,
              request_id=actor.request_id, details=dict(plan.totals))
    return dict(plan.totals)

