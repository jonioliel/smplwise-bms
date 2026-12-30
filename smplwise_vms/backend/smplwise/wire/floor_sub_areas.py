"""Response models of routers/floor_sub_areas.py (FLOOR-SUBAREAS-2850), and the two shapes that other answers carry beside a room or in a floor."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class SubAreaRef(ExactModel):
    """The sub-area of a room, beside the room. The field is absent for a room without one, and when the room itself is not open to the person.
    `position`: its place in the order of the floor, once somebody set that order; without it, by the number in the name."""
    sub_area_id: str
    name: str
    position: int = None


class SubArea(ExactModel):
    """`area_ids`: its rooms on the floor now, in their order. `can_rename`: in the tree only, and only where this person may change it."""
    sub_area_id: str
    name: str
    area_ids: list[str]
    can_rename: bool = None


class SubAreaRoom(ExactModel):
    area_id: str
    name: str


class SubAreasFloor(ExactModel):
    floor_id: str
    name: str
    rooms: list[SubAreaRoom]
    sub_areas: list[SubArea]


class SubAreaDetached(ExactModel):
    """An assignment that is kept and does not count now: the room moved to another floor, or is gone (`area_name`: the last one we saw). Not told once
    somebody read it, and not of a floor that is gone (`lost_floors`)."""
    area_id: str
    area_name: str
    sub_area_id: str
    reason: Literal["other_floor", "gone"]


class SubAreasLostFloor(ExactModel):
    """The sub-areas of a floor that the platform does not have any more."""
    floor_id: str
    sub_areas: list[SubAreaRef]


class SubAreas(ExactModel):
    floors: list[SubAreasFloor]
    detached: list[SubAreaDetached]
    lost_floors: list[SubAreasLostFloor]


class SubAreaRoomsMoved(ExactModel):
    moved: int


class SubAreaRoomsSeen(ExactModel):
    """How many of the rooms that were asked for had left."""
    seen: int


class SubAreaOk(ExactModel):
    ok: bool
