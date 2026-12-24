"""METER-NAME-ORDER-2800: names in the order a person counts, "Office 2" before "Office 10". The one place of this order for the meters of electricity and
of water; a list is sorted when it is read, and nothing of the order is stored."""
from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

# a minus is part of the number only where a word begins ("floor -1"); between two numbers it is a dash ("1-2")
_NUMBER = re.compile(r"((?<!\S)[-\u2212]\d+|\d+)")
_MARKS = dict.fromkeys((0x200E, 0x200F, *range(0x202A, 0x202F), *range(0x2066, 0x206A)))  # the marks of direction, which nobody sees
_DIGITS = re.compile(r"(\d+)")
# a floor under the ground is also written "(-1)" and, with the minus on the word, "קומה-1"; after any other word a minus is a dash ("דירה-5")
_BELOW = re.compile(r"[(\[]\s*[-\u2010-\u2013\u2212](\d+)\s*[)\]]|(?<!\w)([בהלמ]?(?:קומה|קומת|מפלס))\s*[-\u2010-\u2013\u2212](?=\d)")
_RARE = re.compile("[-\u2010-\u2013\u2212\u200e\u200f\u202a-\u202e\u2066-\u2069]")  # a minus or a mark: without one, the digits are all there is to look for


def name_key(name: str | None) -> tuple[Any, ...]:
    """The numbers of a name by their value, before the letters; the case of a letter and the spaces do not count."""
    text = (name or "").casefold()
    if _RARE.search(text):
        text = _BELOW.sub(lambda m: f" -{m[1]} " if m[1] else f"{m[2]} -", text.translate(_MARKS))
        parts = _NUMBER.split(text)
    else:
        parts = _DIGITS.split(text)
    key: list[tuple[int, int, str]] = []
    number = False  # the text and the numbers take turns
    for part in parts:
        if number:
            key.append((0, int(part.replace("\u2212", "-")), ""))
        elif words := " ".join(part.split()):
            key.append((1, 0, words))
        number = not number
    return tuple(key)


def by_name(rows: Iterable[Any], name: str = "display_name") -> list[Any]:
    """The rows (each with an `id`) by their names; two of one name by their ids."""
    return sorted(rows, key=lambda r: (name_key(r[name]), r["id"]))
