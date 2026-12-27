"""TENANTS-BOARD-2690: the site kind and its vocabulary (CR-TENANTS-2690 sections 6 and 11; owner question 15; owner 15.12: on a
commercial site the module is "פרסום", and the commercial words cover resident / residents too, not only the unit word).

* `site_kind(conn, building_id=None)` - THE reader of the setting `site.kind` (`residential` / `commercial` / `mixed`, a system
  administrator's setting with a per-building override, services/tenants/settings_doc.py). With a building: its override when it has one,
  else the installation value; without: the installation value. `/me` (the rail's words) and the summary (each building's words) read it
  here, and so does every later server text that speaks of residents (the WhatsApp templates, the residents' page).
* `word(word, kind, lang="he", **vars)` - the server side of the vocabulary: the SAME table as the operator interface's catalogue
  (frontend/src/i18n/tenants.ts and its English pack frontend/src/i18n/lang/en/i18n/tenants.ts); tests/test_tenants_board_2690.py
  fails when the two differ. Columns: `r` residential, `c` commercial, `m` mixed - only where a mixed site says it differently (both
  audiences: "דיירים ועסקים"); everywhere else a mixed site reads the residential word. An unknown kind reads as residential; an unknown
  word raises KeyError (a typo must not reach a message).
"""
from __future__ import annotations

import re
import sqlite3
from collections.abc import Mapping
from typing import Any

from . import settings_doc as sd
from .model import SITE_KINDS

KINDS: tuple[str, ...] = SITE_KINDS

HE: dict[str, str] = {
    # the category: residential (and mixed) / commercial
    "area.r": "קשרי דיירים",
    "area.c": "פרסום",
    # the tabs, in the change request's order (section 12)
    "messages.r": "הודעות לדיירים",
    "messages.c": "הודעות לעסקים",
    "messages.m": "הודעות לדיירים ולעסקים",
    "documents.r": "מסמכים",  # DOCUMENTS-OFFICE-2820
    "documents.c": "מסמכים",
    "residents.r": "דיירים",
    "residents.c": "עסקים",
    "residents.m": "דיירים ועסקים",
    "structure.r": "מבנה הבניין",  # TENANTS-STRUCT-2690: the structure tab (the same in both kinds)
    "structure.c": "מבנה הבניין",
    "structureEdit.r": "עריכת המבנה",
    "structureEdit.c": "עריכת המבנה",
    "structureTypes.r": "סוגים",
    "structureTypes.c": "סוגים",
    "structureImport.r": "ייבוא מקובץ",
    "structureImport.c": "ייבוא מקובץ",
    "inquiries.r": "פניות",
    "inquiries.c": "פניות",
    "payments.r": "תשלומים",
    "payments.c": "תשלומים",
    "board.r": "לוח הודעות",
    "board.c": "לוח הודעות",
    "privacy.r": "פרטיות",  # TENANTS-PRIVACY-2690: the privacy tab (requests, erasure, retention)
    "privacy.c": "פרטיות",
    "committeeTab.r": "ועד והרשאות",  # TENANTS-COMMITTEE-SCREEN-2740: the committee tab (memberships, phones, committee settings)
    "committeeTab.c": "נציגות והרשאות",
    # the words a screen swaps by the site kind
    "resident.r": "דייר",
    "resident.c": "עסק",
    "unit.r": "דירה",
    "unit.c": "יחידה",
    "unit.m": "יחידה",
    "units.r": "דירות",
    "units.c": "יחידות",
    "units.m": "יחידות",
    "committee.r": "ועד הבית",
    "committee.c": "נציגות",
    # resident / residents in the phrases the screens and messages repeat
    "residentsCount.r": "{n} דיירים",
    "residentsCount.c": "{n} עסקים",
    "residentsCount.m": "דיירים ועסקים: {n}",
    "bothCount.r": "{residents} ו־{n} עסקים",  # COUNT-BY-TYPE-2810: `residents` is a whole residentsCount
    "bothCount.c": "{residents} ו־{n} עסקים",
    "noResidents.r": "אין דיירים",
    "noResidents.c": "אין עסקים",
    "noResidents.m": "אין דיירים או עסקים",
    "currentResidents.r": "דיירים כעת",
    "currentResidents.c": "עסקים כעת",
    "currentResidents.m": "דיירים ועסקים כעת",
    "formerResident.r": "דייר לשעבר",
    "formerResident.c": "עסק לשעבר",
    "formerResidents.r": "דיירים לשעבר",
    "formerResidents.c": "עסקים לשעבר",
    "formerResidents.m": "דיירים ועסקים לשעבר",
    "residentCard.r": "כרטיס דייר",
    "residentCard.c": "כרטיס עסק",
    "newResidentCard.r": "כרטיס דייר חדש",
    "newResidentCard.c": "כרטיס עסק חדש",
    "residentsApp.r": "אפליקציית הדיירים",
    "residentsApp.c": "אפליקציית העסקים",
    "residentsApp.m": "אפליקציית הדיירים והעסקים",
    "committeeMember.r": "חבר ועד",
    "committeeMember.c": "חבר נציגות",
}

EN: dict[str, str] = {
    "area.r": "Tenant Relations",
    "area.c": "Publishing",
    "messages.r": "Messages to residents",
    "messages.c": "Messages to businesses",
    "messages.m": "Messages to residents and businesses",
    "documents.r": "Documents",
    "documents.c": "Documents",
    "residents.r": "Residents",
    "residents.c": "Businesses",
    "residents.m": "Residents and businesses",
    "structure.r": "Building structure",
    "structure.c": "Building structure",
    "structureEdit.r": "Edit",
    "structureEdit.c": "Edit",
    "structureTypes.r": "Types",
    "structureTypes.c": "Types",
    "structureImport.r": "Import a file",
    "structureImport.c": "Import a file",
    "inquiries.r": "Inquiries",
    "inquiries.c": "Inquiries",
    "payments.r": "Payments",
    "payments.c": "Payments",
    "board.r": "Notice board",
    "board.c": "Notice board",
    "privacy.r": "Privacy",
    "privacy.c": "Privacy",
    "committeeTab.r": "Committee and permissions",
    "committeeTab.c": "Representatives and permissions",
    "resident.r": "Resident",
    "resident.c": "Business",
    "unit.r": "Apartment",
    "unit.c": "Unit",
    "unit.m": "Unit",
    "units.r": "Apartments",
    "units.c": "Units",
    "units.m": "Units",
    "committee.r": "House committee",
    "committee.c": "Representatives",
    "residentsCount.r": "{n} residents",
    "residentsCount.c": "{n} businesses",
    "residentsCount.m": "Residents and businesses: {n}",
    "bothCount.r": "{residents} and {n} businesses",
    "bothCount.c": "{residents} and {n} businesses",
    "noResidents.r": "No residents",
    "noResidents.c": "No businesses",
    "noResidents.m": "No residents or businesses",
    "currentResidents.r": "Current residents",
    "currentResidents.c": "Current businesses",
    "currentResidents.m": "Current residents and businesses",
    "formerResident.r": "Former resident",
    "formerResident.c": "Former business",
    "formerResidents.r": "Former residents",
    "formerResidents.c": "Former businesses",
    "formerResidents.m": "Former residents and businesses",
    "residentCard.r": "Resident card",
    "residentCard.c": "Business record",
    "newResidentCard.r": "New resident card",
    "newResidentCard.c": "New business record",
    "residentsApp.r": "Residents app",
    "residentsApp.c": "Business app",
    "residentsApp.m": "Residents and business app",
    "committeeMember.r": "Committee member",
    "committeeMember.c": "Representative",
}

_TABLES = {"he": HE, "en": EN}
_PLACEHOLDER = re.compile(r"\{(\w+)\}")


def site_kind(conn: sqlite3.Connection, building_id: str | None = None, *, doc: dict[str, Any] | None = None) -> str:
    """The site kind that applies: the building's override, else the installation value (`doc`: a settings document already read)."""
    value = sd.effective(conn, "site.kind", building_id, doc=doc)
    return value if value in KINDS else "residential"


def is_business(types: Mapping[str, Any], kind: str, type_key: str | None, site: str) -> bool:
    """COUNT-BY-TYPE-2810: whether who holds a unit is counted as a business: a shop or an office, whatever it is called. A home is not.
    A unit that does not tell (the neutral "unit", a storeroom, a parking space, a vacant one without a type) follows the site.
    frontend/src/tenants/people-count.ts holds the same rule."""
    if kind == "vacant" and type_key in types:
        kind = types[type_key].base
    if kind in ("shop", "office"):
        return True
    return site == "commercial" and (kind != "apartment" or type_key == "unit")


def count_words(conn: sqlite3.Connection) -> str:
    """`by_type` ("2 residents and 1 business") or `one_word` (the site's word for everybody)."""
    return "one_word" if sd.effective(conn, "count.words", None) == "one_word" else "by_type"


def word(word: str, kind: str, lang: str = "he", **values: Any) -> str:
    """A word in the site kind's column and the language (anything but English reads Hebrew); `{name}` placeholders from `values`."""
    if f"{word}.r" not in HE:
        raise KeyError(word)
    table = _TABLES.get(lang, HE)
    col = "c" if kind == "commercial" else "m" if kind == "mixed" and f"{word}.m" in HE else "r"
    text = table.get(f"{word}.{col}") or HE[f"{word}.{col}"]
    return _PLACEHOLDER.sub(lambda m: str(values[m.group(1)]) if m.group(1) in values else m.group(0), text)
