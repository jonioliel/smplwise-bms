"""UNMAPPED-2610: GET /setup/unmapped - "found but not yet mapped" (services/unmapped.py)."""
from __future__ import annotations

from . import ExactModel, Num


class UnmappedSuggestion(ExactModel):
    station_id: str
    relay: Num


class UnmappedItem(ExactModel):
    key: str
    kind: str
    ref: str
    name: str
    area_name: str | None
    detail: str | None
    suggestion: UnmappedSuggestion | None
    ignored: bool


class UnmappedCount(ExactModel):
    kind: str
    open: Num
    ignored: Num


class UnmappedLink(ExactModel):
    id: str
    href: str


class UnmappedList(ExactModel):
    """Every source's items (ignored ones flagged), the counts per kind, the sources that failed, the links to the pickers."""
    items: list[UnmappedItem]
    counts: list[UnmappedCount]
    open: Num
    ignored: Num
    failed: list[str]
    links: list[UnmappedLink]


class UnmappedIgnored(ExactModel):
    changed: Num
    kept: Num
