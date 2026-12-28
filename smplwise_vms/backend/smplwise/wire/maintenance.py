"""Answers of routers/maintenance.py. REPORT-STICKER-2820: the public stickers only; the other routes stay on the ratchet."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

StickerKind = Literal["elevator", "gate", "light", "power", "water", "waste", "climate", "other"]


class PublicSticker(ExactModel):
    """A sticker anybody may scan: it only reports a fault. `url` is the printed address (null: no public address yet); `refused`: reports the
    limits refused today."""
    id: str
    name: str
    place: str
    kind: StickerKind
    url: str | None
    on: bool
    department_id: str
    department: str
    department_active: bool
    category_id: str | None
    entity_id: str | None
    location_id: str | None
    created_at: str
    replaced_at: str | None
    last_scan_at: str | None
    reports_month: int
    refused: int


class StickerDepartment(ExactModel):
    id: str
    name: str


class StickerList(ExactModel):
    """`missing`: what keeps a sticker from working, in the order to fix it."""
    available: bool
    missing: list[str]
    items: list[PublicSticker]
    departments: list[StickerDepartment]
    kinds: list[StickerKind]


class StickerRemoved(ExactModel):
    id: str
    removed: Literal[True]
