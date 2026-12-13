"""Response models of routers/shift_handover.py (SHIFT-HANDOVER-2640)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class ShiftHandoverWindow(ExactModel):
    """The shift the handover covers, [from, to) in UTC, and its length in whole minutes."""
    from_: str = Field(alias="from")
    to: str
    minutes: int


class ShiftHandoverAuthor(ExactModel):
    name: str
    me: bool


class ShiftHandoverReadMark(ExactModel):
    """One reader who acknowledged the handover, and when (UTC)."""
    name: str
    at: str
    me: bool


class ShiftHandover(ExactModel):
    """SHIFT-HANDOVER-2640: one handover for this reader - the window, the author, the notes, the open items handed on and the ones closed,
    who read it; `can_read` = this reader may acknowledge it now; `summary_available` = the window's rows are still kept (the summary of
    the window is the reader's own: GET /reports/shift)."""
    id: str
    created_at: str
    window: ShiftHandoverWindow
    author: ShiftHandoverAuthor
    notes: str
    items: list[str]
    closed: list[str]
    previous_id: str | None
    reads: list[ShiftHandoverReadMark]
    state: Literal["waiting", "read"]
    read_by_me: bool
    can_read: bool
    summary_available: bool


class ShiftHandoverDraft(ExactModel):
    """Where the current shift and the end-of-shift form start: the shift's start (`source`: the latest handover; `clamped` when that is
    older than 72 hours - the start is then 72 hours back; `default` - `default_hours` back before the first handover), the open items
    carried from the latest handover and its id (sent back as `previous_id`; both empty for a reader who is not site-wide)."""
    from_: str = Field(alias="from")
    source: Literal["last_handover", "clamped", "default"]
    default_hours: int
    items: list[str]
    previous_id: str | None


class ShiftHandoverPrevious(ExactModel):
    """The window the latest handover covered (the "previous shift" period of the screen): times only, never the handover's text, and
    whether its summary can still be read (the window's rows are kept for the notifications' retention)."""
    from_: str = Field(alias="from")
    to: str
    minutes: int
    summary_available: bool


class ShiftHandoverCurrent(ExactModel):
    """SHIFT-HANDOVER-2640: the periods (the window the latest handover covered, the current shift's start in `draft`), the latest handover
    (site-wide readers only; null before the first), whether it waits for this reader, and the draft of the next one. `access`: `site`
    (`reports.shift` at the installation: the handovers' free text) or `scoped` (bound to floors: the periods and the own summary only)."""
    access: Literal["site", "scoped"]
    previous: ShiftHandoverPrevious | None
    zone: str
    latest: ShiftHandover | None
    pending: bool
    draft: ShiftHandoverDraft


class ShiftHandoverPage(ExactModel):
    """SHIFT-HANDOVER-2640: one page of the history, newest first."""
    zone: str
    handovers: list[ShiftHandover]
    total: int
    page: int
    pages: int
    size: int


class ShiftHandoverDetail(ExactModel):
    """SHIFT-HANDOVER-2640: one handover (also the answer of writing and of acknowledging one)."""
    zone: str
    handover: ShiftHandover


class ShiftHandoverPending(ExactModel):
    """SHIFT-HANDOVER-2640: navigation only - is the part on, and does the latest handover wait for this reader."""
    enabled: bool
    pending: bool
    latest_id: str | None


class ShiftHandoverSettingsValues(ExactModel):
    enabled: bool
    default_hours: int
    keep_days: int


class ShiftHandoverRange(ExactModel):
    default: int
    min: int
    max: int


class ShiftHandoverRanges(ExactModel):
    hours: list[int]
    keep_days: ShiftHandoverRange


class ShiftHandoverSettings(ExactModel):
    """SHIFT-HANDOVER-2640: the switch of the shift summary and handover, the default shift length and how long the history is kept."""
    values: ShiftHandoverSettingsValues
    ranges: ShiftHandoverRanges
