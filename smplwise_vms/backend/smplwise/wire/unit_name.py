"""The name of a unit in an answer: read by the tenants' and the customers' models (CUSTOMERS-2790)."""
from __future__ import annotations

from . import ExactModel


class UnitName(ExactModel):
    """UNIT-TYPES-2780: a unit as every screen, message and page calls it ("חדר 304", "Room 304") - its type's word and its label; a
    language the administrator did not translate holds the Hebrew name. The screen picks by its language (frontend/src/i18n/unit-name.ts)
    and never writes a word of its own before a label."""
    he: str
    en: str
    ar: str
    ru: str
