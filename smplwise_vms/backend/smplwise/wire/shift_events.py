"""Response models of routers/shift_events.py (SHIFT-ROSTER-2820). The models themselves stand in wire/shift_roster.py: the page of now (`ShiftNow`) carries the same events."""
from __future__ import annotations

NO_JSON: frozenset[str] = frozenset({"GET /shift/events/{event_id}/photo"})
UNMODELLED: frozenset[str] = frozenset()
