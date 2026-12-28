"""Response models of the phone app's presence settings (routers/presence.py; LOST-EDITS-REST-B-2830). The answer of `PATCH /presence/settings`;
the other presence routes answer their dicts unmodelled (scripts/wire_ratchet_baseline.json)."""
from __future__ import annotations

from typing import Literal

from . import Num, WireModel


class PresencePlaceSite(WireModel):
    """A place on the map (a geofence)."""
    id: str
    name: str
    lat: Num
    lon: Num
    radius_m: int


class PresencePlaceBeacon(WireModel):
    """A beacon of a place, on a floor and in an area when it was put there."""
    id: str
    name: str
    uuid: str
    major: int | None
    minor: int | None
    site_id: str
    floor_id: str | None
    zone_id: str | None


class PresencePlaceNetwork(WireModel):
    """A Wi-Fi network of a place: hashes only, never a name of a network."""
    id: str
    name: str
    site_id: str
    floor_id: str | None
    ssid_hash_salt: str
    ssid_hashes: list[str]


class PresenceRequiredSensors(WireModel):
    """Which sensors a person has to share to use the system, and who is asked."""
    enabled: bool
    sensors: list[str]
    hardware_required: list[str]
    apply_to_web: bool
    max_stale_hours: int
    roles: list[str]
    users: list[str]
    exempt_users: list[str]


class PresenceBreakGlass(WireModel):
    """The suspension of that policy, while it runs."""
    until: str | None
    reason: str
    by: str | None


class PresencePeopleLimits(WireModel):
    """The thresholds of the screen "who is in the building"."""
    stale_minutes: int
    beacon_max_age_minutes: int
    wifi_max_age_minutes: int
    min_proximity: Literal["immediate", "near", "far"]
    show_names: bool
    refresh_seconds: int


class PresenceSettingsDoc(WireModel):
    """Every setting of the presence (services/presence.load_settings)."""
    enabled: bool
    mode: Literal["continuous"]
    interval_s: int
    distance_filter_m: int
    notice_text: str
    notice_version: int
    sensors_allowed: list[str]
    intervals_s: dict[str, int]
    sites: list[PresencePlaceSite]
    beacons: list[PresencePlaceBeacon]
    wifi_sites: list[PresencePlaceNetwork]
    wifi_match_mode: Literal["phone", "server"]
    value_check: Literal["off", "normalize", "strict"]
    retention_days: int
    required_sensors: PresenceRequiredSensors
    break_glass: PresenceBreakGlass
    people: PresencePeopleLimits
    people_opt_out_count: int


class PresenceSensor(WireModel):
    """A sensor of the phone, as the settings page names it."""
    key: str
    name_he: str
    purpose_he: str


class PresenceSettingsAnswer(WireModel):
    """PATCH /presence/settings: what is stored now."""
    settings: PresenceSettingsDoc
    sensors: list[PresenceSensor]
    devices: int
