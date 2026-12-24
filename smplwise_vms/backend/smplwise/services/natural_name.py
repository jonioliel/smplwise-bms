"""METER-NAME-ORDER-2800: names in the order a person counts, "Office 2" before "Office 10". The one place of this order for the meters of electricity and
of water; a list is sorted when it is read, and nothing of the order is stored."""
from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

# a minus is part of the number only where a word begins ("floor -1"); between two numbers it is a dash ("1-2")
_NUMBER = re.compile(r"((?<!\S)[-\u2212]\d+|\d+)")
_MARKS = dict.fromkeys((0x200E, 0x200F, *range(0x202A, 0x202F), *range(0x2066, 0x206A)))  # the marks of direction, which nobody sees


def name_key(name: str | None) -> tuple[Any, ...]:
    """The numbers of a name by their value, before the letters; the case of a letter and the spaces do not count."""
    parts = _NUMBER.split((name or "").translate(_MARKS).casefold())
    return tuple((0, int(p.replace("\u2212", "-")), "") if i % 2 else (1, 0, " ".join(p.split())) for i, p in enumerate(parts) if p.strip())


def by_name(rows: Iterable[Any], name: str = "display_name") -> list[Any]:
    """The rows (each with an `id`) by their names; two of one name by their ids."""
    return sorted(rows, key=lambda r: (name_key(r[name]), r["id"]))
