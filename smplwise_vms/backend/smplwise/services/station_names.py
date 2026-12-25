"""STATION-SAME-NAME-2810 (owner, 2026-12-24): two stations of one name are told apart by the building they stand in.

A station is called what WisKey calls it. When another station has the same name, the building it is placed under
(`intercom_station_placement`) is added in brackets: "כניסה ראשית (בניין א)". Brackets, and not the dot of the other joined texts, because a
station's name is also typed by hand to confirm some writes. A station without a building keeps its name alone.

The copy WisKey sent is never changed; `intercom_sync.SYNC` serves the shown names, so every screen, message and record reads one name.
Where the names stay alike (`same`), Settings asks the administrator to rename a station or place it under its building."""
from __future__ import annotations

import logging
from collections import Counter
from typing import Any, Callable, Mapping

log = logging.getLogger("smplwise.station_names")

LONGEST = 64  # the readers that shorten a station's name keep this many characters
BUILDING_LONGEST = 28

Places = Callable[[], Mapping[str, str]]
"""{station id: the name of the building it is placed under}"""


def _key(name: Any) -> str:
    return " ".join(str(name or "").split()).casefold()


def _cut(text: str, most: int) -> str:
    return text if len(text) <= most else f"{text[:most - 1].rstrip()}…"


def with_building(name: str, building: str) -> str:
    """"כניסה ראשית (בניין א)", at most LONGEST characters: the name is shortened before its building is lost."""
    where = f" ({_cut(' '.join(building.split()), BUILDING_LONGEST)})"
    return f"{_cut(name.strip(), LONGEST - len(where))}{where}"


def same(stations: list[dict[str, Any]]) -> set[str]:
    """The ids of the stations whose names, as they stand in this list, are alike. A station without a name is not one of them."""
    count = Counter(_key(s.get("name")) for s in stations)
    return {s["id"] for s in stations if _key(s.get("name")) and count[_key(s.get("name"))] > 1}


def shown(stations: list[dict[str, Any]], places: Places | None) -> list[dict[str, Any]]:
    """The stations as they are shown. The very same list when no two are alike (the buildings are not read then)."""
    alike = same(stations)
    if not alike or places is None:
        return stations
    try:
        building = places()
    except Exception as exc:  # noqa: BLE001 - a name is never worth a screen that does not load
        log.warning("the buildings of the stations could not be read (%s); the names stay as WisKey sent them", type(exc).__name__)
        return stations
    return [{**s, "name": with_building(s["name"], building[s["id"]])} if s["id"] in alike and building.get(s["id"]) else s for s in stations]
