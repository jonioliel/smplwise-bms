"""Answers of routers/tickets_intake.py. DANGER-SETTINGS-2820: the kinds of danger only; the other routes stay on the ratchet."""
from __future__ import annotations

from . import ExactModel


class UrgentType(ExactModel):
    """`on`: a request about it is urgent. `life`: turning it off has to be confirmed."""
    id: str
    on: bool
    life: bool


class UrgentTypes(ExactModel):
    types: list[UrgentType]
