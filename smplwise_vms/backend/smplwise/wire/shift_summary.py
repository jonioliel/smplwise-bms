"""Response models of routers/shift_summary.py (CR-SHIFT114 slice 1; modelled by SHIFT-HANDOVER-2640, whose screen reads them through the
generated types, frontend/src/api/generated/wire-shift-handover.ts)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class ShiftSummaryLine(ExactModel):
    """One sentence of a section: its template key, the count that chose its form, the text in the reader's language."""
    id: str
    n: int
    text: str


class ShiftSummarySection(ExactModel):
    """One section the reader is offered (module on and one of its rights held), counted over the rows the reader may see."""
    key: str
    title: str
    lines: list[ShiftSummaryLine]
    attention: int
    truncated: bool
    counts: dict[str, int]


class ShiftSummaryWindow(ExactModel):
    """The half-open window [from, to) in UTC, its length, the installation's zone and the local labels. `ends_now`: the window ends at
    the request (its "still open" figures are "now"); false for a past window (they are "at the end of that window" - review L10)."""
    from_: str = Field(alias="from")
    to: str
    minutes: int
    ends_now: bool
    zone: str
    start_label: str
    end_label: str
    duration_text: str


class ShiftSummary(ExactModel):
    """CR-SHIFT114: what happened in the building in the window - counts only, by the reader's own rights, in the reader's language."""
    v: int
    lang: Literal["he", "en"]
    window: ShiftSummaryWindow
    quiet: bool
    sections: list[ShiftSummarySection]
    text: str
    truncated: bool


class ShiftSummaryStatus(ExactModel):
    """CR-SHIFT114: whether the part is on and the caller may open it (navigation only)."""
    enabled: bool
    available: bool
    can_switch: bool


class ShiftSummarySwitch(ExactModel):
    """CR-SHIFT114: the part switched on or off (system.configure)."""
    enabled: bool
