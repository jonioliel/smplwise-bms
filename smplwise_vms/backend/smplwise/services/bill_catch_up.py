"""METER-CATCH-UP-HOLD-2820: a completion in a bill. The number of a meter did not move for a day or more and then came with the use of all that time.

The owner, 2026-12-25: such an automatic bill is issued by itself, with a note in it, and both can be chosen otherwise. Two settings, one pair for each medium:
`hold`, a person looks at the bill first, and `tell`, the note is on the bill of the customer. Without `tell` the note is sealed as `staff_only`: the office has
it on the page of the bill, and nothing that a customer receives is made of it (bill_pdf_model, resident_bills). What was chosen when a bill was issued stays in it.

BILL-SUBTRACTED-SILENT-2820: a meter that the formula takes off did not report, so the bill may be too high. Such a bill waits for a person whatever `hold` is, and
whether the customer reads why is a choice of its own (`tells_silent`), which comes as "the staff only". Hidden, nothing that he receives says that the meter did not report,
or when it last did (`silent_hidden`)."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Callable, Mapping, Sequence
from typing import TYPE_CHECKING, Any, NamedTuple

from . import water_settings as ws
from .energy_billing_provider import Stood
from .energy_consumption import QUARTER_S, quarter

if TYPE_CHECKING:
    from .bill_ledger import BillKind


class Choice(NamedTuple):
    hold: bool
    tell: bool


# by the time of the jump: the days it completes, and whether the note names them. It does when the amount fits and all of them are of this account; else it stays a jump
CaughtUp = Mapping[dt.datetime, tuple[Stood, bool]]


def choice(kind: BillKind, conn: sqlite3.Connection) -> Choice:
    if kind.name == "water":
        return Choice(ws.value(conn, ws.HOLD_CATCH_UP), ws.value(conn, ws.TELL_CATCH_UP))
    from .energy_billing import read_settings

    said = read_settings(conn)["catch_up"]
    return Choice(said["hold"], said["tell"])


def tells_silent(kind: BillKind, conn: sqlite3.Connection) -> bool:
    if kind.name == "water":
        return ws.value(conn, ws.TELL_SILENT)
    from .energy_billing import read_settings

    return read_settings(conn)["silent"]["tell"]


def silent_hidden(notes: Any) -> set[str]:
    """The meters of a sealed bill whose customer is not told that they did not report."""
    return {str(n.get("meter_id")) for n in notes if isinstance(n, dict) and n.get("staff_only") and n.get("code") == "meter_not_reporting"} if isinstance(notes, list) else set()


def found(provider: Any, meter_id: str, jumps: Sequence[tuple[dt.datetime, int]], since: dt.datetime, until: dt.datetime, first: Callable[[], bool | None], tell: bool) -> CaughtUp:
    """Which of the jumps that a bill counted are completions. `since`, `until`: what the bill has of the meter; `first`: as of bill_readings.read.
    Without `tell` also those whose amount does not fit: the customer is not told of days in which nothing came, whatever came after them."""
    steps, counted = getattr(provider, "steps", None), {at for at, _much in jumps}
    if steps is None or not counted:
        return {}
    return {s.at: (s.stood, s.stood.fits and (s.stood.start >= since or first() is None))
            for s in steps(meter_id, quarter(since), quarter(until) + dt.timedelta(seconds=QUARTER_S))
            if s.kind == "jump" and s.at in counted and s.stood is not None and (s.stood.fits or not tell)}


def for_customer(notes: Any) -> list[Any]:
    """The notes of a sealed bill that whoever receives the bill may have."""
    return [n for n in notes if not (isinstance(n, dict) and n.get("staff_only"))] if isinstance(notes, list) else []
