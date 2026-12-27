"""Response models of the page and recorder choice (routers/page_access.py, `/api/v1/access/page-access...`; PAGE-ACCESS-2770)."""
from __future__ import annotations

from typing import Literal

from . import WireModel

# every route answers JSON
NO_JSON: frozenset[str] = frozenset()


class PageAccessMark(WireModel):
    """One user or role that carries a choice: the mark on its card. `limited` false: a system administrator, whom no choice limits."""
    kind: Literal["user", "role"]
    id: str
    mode: Literal["perm", "only", "except"]
    open: int
    recordings: bool
    views: int
    recorders: Literal["all", "list"]
    limited: bool


class PageAccessList(WireModel):
    subjects: list[PageAccessMark]
    revision: int


class PageAccessRole(WireModel):
    id: str
    name: str
    scope_name: str
    choice: bool


class PageAccessSubject(WireModel):
    kind: Literal["user", "role"]
    id: str
    name: str
    admin: bool
    roles: list[PageAccessRole]


class PageAccessChoice(WireModel):
    mode: Literal["perm", "only", "except"]
    open: list[str]
    closed: list[str]
    home: str
    views: list[str]


class RecorderLine(WireModel):
    live: bool
    rec: bool
    exp: bool


class RecorderChoice(WireModel):
    mode: Literal["all", "list"]
    all: RecorderLine
    each: dict[str, RecorderLine]


class RecorderSource(WireModel):
    """`other`: the cameras without a recorder (no name: the screen words it). `in_place`: what the person's place lets in."""
    id: str
    name: str | None
    model: str | None
    cameras: int
    in_place: int


class AssignableView(WireModel):
    id: str
    name: str
    cameras: int
    shared: bool


class PageAccessDocument(WireModel):
    subject: PageAccessSubject
    own: bool
    access: PageAccessChoice
    recorders: RecorderChoice
    new_pages: list[str]
    new_recorders: list[str]
    permissions_any: list[str]
    permissions_installation: list[str]
    sources: list[RecorderSource]
    views: list[AssignableView]
    revision: int
    updated_at: str | None
    updated_by: str | None
    alarm_pages: Literal["everywhere", "pages"]  # ALARM-PAGES-2830: what closing the two alarm pages takes away, for the whole installation
    alarm_elsewhere: list[str]  # the other pages that show the alarm
    can_edit: bool
    can_add_permission: bool


class PageAccessSettings(WireModel):
    alarm_pages: Literal["everywhere", "pages"]


class PageAccessAdded(WireModel):
    added: list[str]
    document: PageAccessDocument
