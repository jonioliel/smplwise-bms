"""Response models of routers/place_names.py (RENAME-PLACES-2860)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class PlaceOnMap(ExactModel):
    """The linked floor or room of the map. `place`: its building, or its floor. `together`: the two names are the same today and nothing else is linked
    to it, so giving both is what is offered."""
    name: str
    place: str
    together: bool


class PlaceName(ExactModel):
    """`source`: the name in the home platform. `source_was`: what it was when our name was given, once it changed there. `map`: null when the place is
    linked to none or to several, or when the person may not change the name there."""
    kind: Literal["floor", "area"]
    place_id: str
    name: str
    source: str
    source_was: str | None
    renamed: bool
    floor_name: str | None
    map: PlaceOnMap | None
