"""Response models of routers/tenants_documents.py (TENANT-DOCUMENTS-2820; docs/changes/TENANT-DOCUMENTS-2820.md): the building's documents
for its residents, as the management sees them. No model carries a phone number; names only where the receipts setting allows them."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName
from .tenants_messages import Author, Receipts, TenantMessageComposeBuilding, TenantMessageComposeFloor, TenantMessageEstimate, TenantMessageNotReachedCount

# routes without a JSON body: a page picture and the original's download
NO_JSON: frozenset[str] = frozenset({"GET /tenants/documents/{document_id}/versions/{n}/pages/{page}", "GET /tenants/documents/{document_id}/versions/{n}/file"})
UNMODELLED: frozenset[str] = frozenset()

DocumentKind = Literal["rules", "minutes", "guide"]
DocumentState = Literal["published", "hidden", "deleted"]


class TenantDocumentLimits(ExactModel):
    title: int
    what_changed: int
    max_bytes: int
    max_pages: int
    types: list[str]


class TenantDocumentDefaults(ExactModel):
    """The first position of the two switches of a new document."""
    ask_read: bool
    notify: bool


class TenantDocumentCompose(ExactModel):
    """The documents screen for one building (the first the caller may publish in, else read, when none is named). `may_publish`: there.
    `may_delete_version`: one earlier version may be deleted there (the setting `documents.delete_scope`, the management alone)."""
    buildings: list[TenantMessageComposeBuilding]
    building_id: str | None
    may_publish: bool
    may_delete_version: bool
    rules: list[str]
    kinds: list[DocumentKind]
    floors: list[TenantMessageComposeFloor]
    limits: TenantDocumentLimits
    defaults: TenantDocumentDefaults
    author: Author


class TenantDocumentFile(ExactModel):
    """An uploaded file that waits to be published, until `expires_at`."""
    id: str
    name: str
    kind: Literal["pdf", "image"]
    bytes: int
    pages: int
    expires_at: str


class TenantDocumentFileAdded(ExactModel):
    file: TenantDocumentFile


class TenantDocumentMessage(ExactModel):
    """The message that goes with a publication, and how many get it."""
    title: str
    body: str
    in_app: int
    by_whatsapp: int
    not_reached: list[TenantMessageNotReachedCount]
    whatsapp: TenantMessageEstimate


class TenantDocumentPreview(ExactModel):
    """Who will see it: `people`, of them `in_app` can open it today. `message`: null when none is sent."""
    building_id: str
    people: int
    units: int
    in_app: int
    message: TenantDocumentMessage | None
    token: str


class TenantDocumentAudience(ExactModel):
    rule: str
    floors: list[str]
    units: list[str]
    roles: list[str]


class TenantDocument(ExactModel):
    """One document. `opened`, `read` and `done` are of today's audience, and null where this reader sees no numbers (`receipts` small, none);
    `counted`: what `done` counts, and `counted_from` the version it counts from. `opened` is of the current version alone. `audience_gone`: how
    many floors and units of the audience are no longer in the building."""
    id: str
    building_id: str
    title: str
    kind: DocumentKind
    audience: TenantDocumentAudience
    audience_gone: int
    floor_names: list[str]
    unit_labels: list[str]
    state: DocumentState
    version: int
    pages: int
    published_at: str
    ask_read: bool
    author: Author
    receipts: Receipts
    people: int
    opened: int | None
    read: int | None
    counted: Literal["read", "opened"]
    counted_from: int
    done: int | None
    reminders: int
    reminded_at: str | None
    deleted_at: str | None
    purge_at: str | None
    may_change: bool
    revision: int


class TenantDocumentKinds(ExactModel):
    rules: int
    minutes: int
    guide: int


class TenantDocumentList(ExactModel):
    """`kinds`: how many there are of every kind, whatever kind was asked for."""
    documents: list[TenantDocument]
    total: int
    offset: int
    limit: int
    kinds: TenantDocumentKinds


class TenantDocumentVersion(ExactModel):
    """`state`: `ready`; `waiting` after a restore, until its pages are made again; `failed`: it cannot be shown. `deleted_at`: this earlier
    version was deleted and can be brought back until `purge_at`."""
    n: int
    published_at: str
    what_changed: str
    ask_again: bool
    pages: int
    file_name: str
    bytes: int
    state: Literal["ready", "waiting", "failed"]
    deleted_at: str | None
    purge_at: str | None


class TenantDocumentDetail(ExactModel):
    document: TenantDocument
    versions: list[TenantDocumentVersion]
    may_remind: bool
    reminders_left: int


class TenantDocumentMissingPerson(ExactModel):
    """`opened`: opened it and did not confirm; `no_app`: no phone is paired."""
    card_id: str
    name: str
    unit: str
    unit_name: UnitName | None
    state: Literal["not_opened", "opened", "no_app"]


class TenantDocumentMissing(ExactModel):
    """Who is still missing, in the building's order. Without `receipts: names` the list is empty; `total` is null unless it is names or counts."""
    people: list[TenantDocumentMissingPerson]
    total: int | None
    offset: int
    limit: int
    receipts: Receipts


class TenantDocumentRemindPreview(ExactModel):
    missing: int
    in_app: int
    by_whatsapp: int
    not_reached: list[TenantMessageNotReachedCount]
    whatsapp: TenantMessageEstimate
    reminders_left: int
    token: str
