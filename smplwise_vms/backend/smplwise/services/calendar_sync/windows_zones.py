"""FIX-CAL3-2571 (CU3-05): Windows time zone names -> IANA zones, for iCal feeds published by Outlook / Exchange, which write
`DTSTART;TZID=Israel Standard Time:...` (a Windows name defined only by the feed's VTIMEZONE block).

The table is the "001" (default territory) row of the Unicode CLDR mapping `common/supplemental/windowsZones.xml`. Where tzdata
renamed a zone, the newer name comes first and the older one after it (a host with an older tzdata still resolves it)."""
from __future__ import annotations

from zoneinfo import ZoneInfo

WINDOWS_TO_IANA: dict[str, tuple[str, ...]] = {
    "Dateline Standard Time": ("Etc/GMT+12",),
    "UTC-11": ("Etc/GMT+11",),
    "Aleutian Standard Time": ("America/Adak",),
    "Hawaiian Standard Time": ("Pacific/Honolulu",),
    "Marquesas Standard Time": ("Pacific/Marquesas",),
    "Alaskan Standard Time": ("America/Anchorage",),
    "UTC-09": ("Etc/GMT+9",),
    "Pacific Standard Time (Mexico)": ("America/Tijuana",),
    "UTC-08": ("Etc/GMT+8",),
    "Pacific Standard Time": ("America/Los_Angeles",),
    "US Mountain Standard Time": ("America/Phoenix",),
    "Mountain Standard Time (Mexico)": ("America/Mazatlan",),
    "Mountain Standard Time": ("America/Denver",),
    "Yukon Standard Time": ("America/Whitehorse",),
    "Central America Standard Time": ("America/Guatemala",),
    "Central Standard Time": ("America/Chicago",),
    "Easter Island Standard Time": ("Pacific/Easter",),
    "Central Standard Time (Mexico)": ("America/Mexico_City",),
    "Canada Central Standard Time": ("America/Regina",),
    "SA Pacific Standard Time": ("America/Bogota",),
    "Eastern Standard Time (Mexico)": ("America/Cancun",),
    "Eastern Standard Time": ("America/New_York",),
    "Haiti Standard Time": ("America/Port-au-Prince",),
    "Cuba Standard Time": ("America/Havana",),
    "US Eastern Standard Time": ("America/Indiana/Indianapolis", "America/Indianapolis"),
    "Turks And Caicos Standard Time": ("America/Grand_Turk",),
    "Paraguay Standard Time": ("America/Asuncion",),
    "Atlantic Standard Time": ("America/Halifax",),
    "Venezuela Standard Time": ("America/Caracas",),
    "Central Brazilian Standard Time": ("America/Cuiaba",),
    "SA Western Standard Time": ("America/La_Paz",),
    "Pacific SA Standard Time": ("America/Santiago",),
    "Newfoundland Standard Time": ("America/St_Johns",),
    "Tocantins Standard Time": ("America/Araguaina",),
    "E. South America Standard Time": ("America/Sao_Paulo",),
    "SA Eastern Standard Time": ("America/Cayenne",),
    "Argentina Standard Time": ("America/Argentina/Buenos_Aires", "America/Buenos_Aires"),
    "Greenland Standard Time": ("America/Nuuk", "America/Godthab"),
    "Montevideo Standard Time": ("America/Montevideo",),
    "Magallanes Standard Time": ("America/Punta_Arenas",),
    "Saint Pierre Standard Time": ("America/Miquelon",),
    "Bahia Standard Time": ("America/Bahia",),
    "UTC-02": ("Etc/GMT+2",),
    "Mid-Atlantic Standard Time": ("Etc/GMT+2",),
    "Azores Standard Time": ("Atlantic/Azores",),
    "Cape Verde Standard Time": ("Atlantic/Cape_Verde",),
    "UTC": ("Etc/UTC",),
    "Coordinated Universal Time": ("Etc/UTC",),
    "GMT Standard Time": ("Europe/London",),
    "Greenwich Standard Time": ("Atlantic/Reykjavik",),
    "Sao Tome Standard Time": ("Africa/Sao_Tome",),
    "Morocco Standard Time": ("Africa/Casablanca",),
    "W. Europe Standard Time": ("Europe/Berlin",),
    "Central Europe Standard Time": ("Europe/Budapest",),
    "Romance Standard Time": ("Europe/Paris",),
    "Central European Standard Time": ("Europe/Warsaw",),
    "W. Central Africa Standard Time": ("Africa/Lagos",),
    "Jordan Standard Time": ("Asia/Amman",),
    "GTB Standard Time": ("Europe/Bucharest",),
    "Middle East Standard Time": ("Asia/Beirut",),
    "Egypt Standard Time": ("Africa/Cairo",),
    "E. Europe Standard Time": ("Europe/Chisinau",),
    "Syria Standard Time": ("Asia/Damascus",),
    "West Bank Standard Time": ("Asia/Hebron",),
    "South Africa Standard Time": ("Africa/Johannesburg",),
    "FLE Standard Time": ("Europe/Kyiv", "Europe/Kiev"),
    "Israel Standard Time": ("Asia/Jerusalem",),
    "Jerusalem Standard Time": ("Asia/Jerusalem",),
    "South Sudan Standard Time": ("Africa/Juba",),
    "Kaliningrad Standard Time": ("Europe/Kaliningrad",),
    "Sudan Standard Time": ("Africa/Khartoum",),
    "Libya Standard Time": ("Africa/Tripoli",),
    "Namibia Standard Time": ("Africa/Windhoek",),
    "Arabic Standard Time": ("Asia/Baghdad",),
    "Turkey Standard Time": ("Europe/Istanbul",),
    "Arab Standard Time": ("Asia/Riyadh",),
    "Belarus Standard Time": ("Europe/Minsk",),
    "Russian Standard Time": ("Europe/Moscow",),
    "E. Africa Standard Time": ("Africa/Nairobi",),
    "Volgograd Standard Time": ("Europe/Volgograd",),
    "Iran Standard Time": ("Asia/Tehran",),
    "Arabian Standard Time": ("Asia/Dubai",),
    "Astrakhan Standard Time": ("Europe/Astrakhan",),
    "Azerbaijan Standard Time": ("Asia/Baku",),
    "Russia Time Zone 3": ("Europe/Samara",),
    "Mauritius Standard Time": ("Indian/Mauritius",),
    "Saratov Standard Time": ("Europe/Saratov",),
    "Georgian Standard Time": ("Asia/Tbilisi",),
    "Caucasus Standard Time": ("Asia/Yerevan",),
    "Afghanistan Standard Time": ("Asia/Kabul",),
    "West Asia Standard Time": ("Asia/Tashkent",),
    "Ekaterinburg Standard Time": ("Asia/Yekaterinburg",),
    "Pakistan Standard Time": ("Asia/Karachi",),
    "Qyzylorda Standard Time": ("Asia/Qyzylorda",),
    "India Standard Time": ("Asia/Kolkata", "Asia/Calcutta"),
    "Sri Lanka Standard Time": ("Asia/Colombo",),
    "Nepal Standard Time": ("Asia/Kathmandu", "Asia/Katmandu"),
    "Central Asia Standard Time": ("Asia/Almaty",),
    "Bangladesh Standard Time": ("Asia/Dhaka",),
    "Omsk Standard Time": ("Asia/Omsk",),
    "Myanmar Standard Time": ("Asia/Yangon", "Asia/Rangoon"),
    "SE Asia Standard Time": ("Asia/Bangkok",),
    "Altai Standard Time": ("Asia/Barnaul",),
    "W. Mongolia Standard Time": ("Asia/Hovd",),
    "North Asia Standard Time": ("Asia/Krasnoyarsk",),
    "N. Central Asia Standard Time": ("Asia/Novosibirsk",),
    "Tomsk Standard Time": ("Asia/Tomsk",),
    "China Standard Time": ("Asia/Shanghai",),
    "North Asia East Standard Time": ("Asia/Irkutsk",),
    "Singapore Standard Time": ("Asia/Singapore",),
    "W. Australia Standard Time": ("Australia/Perth",),
    "Taipei Standard Time": ("Asia/Taipei",),
    "Ulaanbaatar Standard Time": ("Asia/Ulaanbaatar",),
    "Aus Central W. Standard Time": ("Australia/Eucla",),
    "Transbaikal Standard Time": ("Asia/Chita",),
    "Tokyo Standard Time": ("Asia/Tokyo",),
    "North Korea Standard Time": ("Asia/Pyongyang",),
    "Korea Standard Time": ("Asia/Seoul",),
    "Yakutsk Standard Time": ("Asia/Yakutsk",),
    "Cen. Australia Standard Time": ("Australia/Adelaide",),
    "AUS Central Standard Time": ("Australia/Darwin",),
    "E. Australia Standard Time": ("Australia/Brisbane",),
    "AUS Eastern Standard Time": ("Australia/Sydney",),
    "West Pacific Standard Time": ("Pacific/Port_Moresby",),
    "Tasmania Standard Time": ("Australia/Hobart",),
    "Vladivostok Standard Time": ("Asia/Vladivostok",),
    "Lord Howe Standard Time": ("Australia/Lord_Howe",),
    "Bougainville Standard Time": ("Pacific/Bougainville",),
    "Russia Time Zone 10": ("Asia/Srednekolymsk",),
    "Magadan Standard Time": ("Asia/Magadan",),
    "Norfolk Standard Time": ("Pacific/Norfolk",),
    "Sakhalin Standard Time": ("Asia/Sakhalin",),
    "Central Pacific Standard Time": ("Pacific/Guadalcanal",),
    "Russia Time Zone 11": ("Asia/Kamchatka",),
    "Kamchatka Standard Time": ("Asia/Kamchatka",),
    "New Zealand Standard Time": ("Pacific/Auckland",),
    "UTC+12": ("Etc/GMT-12",),
    "Fiji Standard Time": ("Pacific/Fiji",),
    "Chatham Islands Standard Time": ("Pacific/Chatham",),
    "UTC+13": ("Etc/GMT-13",),
    "Tonga Standard Time": ("Pacific/Tongatapu",),
    "Samoa Standard Time": ("Pacific/Apia",),
    "Line Islands Standard Time": ("Pacific/Kiritimati",),
}
_FOLDED = {k.casefold(): v for k, v in WINDOWS_TO_IANA.items()}


def _zoneinfo(name: str) -> ZoneInfo | None:
    try:
        return ZoneInfo(name)
    except (KeyError, ValueError, OSError):  # OSError: a tzdata directory name such as "Asia" (timeutil.zone)
        return None


def resolve(name: str | None) -> ZoneInfo | None:
    """The zone a feed's TZID names: an IANA name, a Windows name, or an IANA name behind a path prefix (`/mozilla.org/.../Asia/Jerusalem`,
    `/Asia/Jerusalem`). None = not known (the caller says so instead of guessing)."""
    n = (name or "").strip().strip('"').strip()
    if not n:
        return None
    if not n.startswith("/"):
        z = _zoneinfo(n)
        if z is not None:
            return z
    for cand in _FOLDED.get(n.casefold(), ()):
        z = _zoneinfo(cand)
        if z is not None:
            return z
    parts = [p for p in n.split("/") if p]
    for k in (3, 2):  # "Area/City" or "Area/Region/City" at the end of a path
        if len(parts) >= k:
            z = _zoneinfo("/".join(parts[-k:]))
            if z is not None:
                return z
    return None


__all__ = ["WINDOWS_TO_IANA", "resolve"]
