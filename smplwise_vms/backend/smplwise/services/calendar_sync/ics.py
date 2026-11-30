"""CALCONNECT-2330 (contract 12.1 phase 4b): iCal IN - Arx reads an https iCal address into a calendar; read-only, no account.

* The address is a secret (it usually carries the calendar's private token): sealed (credentials `feed_url`), never returned, logged or
  audited; `webcal://` is read as `https://`.
* The fetch is the guarded outbound fetch of the notice board's news feeds (services/notices/sources.check_feed_url, contract 15.5):
  https on port 443 only, no credentials in the URL, no local names, EVERY resolved address globally routable, each redirect (at most 3)
  checked again, the connection made to the CHECKED address (DNS rebinding cannot steer it), 15 s in total, 5 MB at most, no cookies.
* Parsing is a small in-repo RFC 5545 reader (no new dependency): VEVENT with UID, DTSTART / DTEND / DURATION (UTC, TZID or floating,
  VALUE=DATE), SUMMARY, DESCRIPTION, STATUS, SEQUENCE, LAST-MODIFIED, RRULE inside the recurrence module's subset (expanded into the window,
  30 days back and 400 ahead; a rule outside it imports the first instance), EXDATE, RECURRENCE-ID overrides. Text is text only.
* FIX-CAL3-2571 (CU3-05): a TZID may be a Windows zone name (Outlook / Exchange: "Israel Standard Time" - windows_zones.py) or quoted;
  a floating time is read in the feed's X-WR-TIMEZONE, else in the installation's zone (`Binding.tz`); an all-day date is a date in
  the installation's zone; a zone name nobody knows is read in the installation's zone AND reported (`PullResult.warnings`).
* Sync token = the SHA-256 of the body: the same body means no change; a different body is a full listing (full_resync_required), so
  the engine also notices events the feed no longer has."""
from __future__ import annotations

import datetime as dt
import hashlib
import re
import time
from typing import Any, Callable
from urllib.parse import urljoin
from zoneinfo import ZoneInfo

from ..calendar import recurrence as rec
from . import credentials, windows_zones
from .adapter import Binding, ConnectionInfo, ExtCalendar, ExtEvent, Health, OutEvent, PullResult, PushResult, SyncError
from ...test_reset import register_reset

UTC = dt.timezone.utc
MAX_BYTES = 5 * 1024 * 1024
TOTAL_S = 15.0
MAX_REDIRECTS = 3
MAX_EVENTS = 5000
PAST_DAYS, AHEAD_DAYS = 30, 400
CLOCK: Callable[[], dt.datetime] = lambda: dt.datetime.now(UTC)  # noqa: E731 - test seam


def normalise_url(url: str) -> str:
    u = (url or "").strip()
    if u.lower().startswith("webcal://"):
        u = "https://" + u[9:]
    return u


def check_url(url: str, *, resolve: bool = True) -> None:
    """The syntax / name (and, with `resolve`, address) check alone, when the owner saves an address. Raises SyncError('feed_refused').
    Without `resolve` no name is looked up (the save stays off the network); every fetch checks every address again."""
    from ..notices.sources import FetchRefused, check_feed_url  # noqa: PLC0415

    try:
        check_feed_url(normalise_url(url), None if resolve else (lambda _h: ["8.8.8.8"]))
    except FetchRefused as exc:
        raise SyncError(f"refused ({exc})", code="feed_refused") from None


def host_hint(url: str) -> str | None:
    """The feed's host name for display (`account_hint`), never the path or the token in it."""
    from urllib.parse import urlsplit  # noqa: PLC0415

    try:
        h = (urlsplit(normalise_url(url)).hostname or "").lower()
    except ValueError:
        return None
    return h[:120] or None


def guarded_fetch(url: str) -> bytes:
    from ..notices import sources  # noqa: PLC0415

    deadline = time.monotonic() + TOTAL_S
    current = normalise_url(url)
    for _hop in range(MAX_REDIRECTS + 1):
        try:
            host, ip, port, path = sources.check_feed_url(current)
        except sources.FetchRefused:
            raise SyncError(code="feed_refused") from None
        left = deadline - time.monotonic()
        if left <= 0:
            raise SyncError(code="feed_unreachable")
        try:
            conn = sources.CONNECT(host, ip, port, min(TOTAL_S, left))
        except OSError:
            raise SyncError(code="feed_unreachable") from None
        try:
            try:
                conn.request("GET", path, headers={"Host": host, "User-Agent": "SmplWise-Arx-Calendar/1", "Accept": "text/calendar, */*;q=0.1",
                                                   "Accept-Encoding": "identity", "Connection": "close"})
                resp = conn.getresponse()
            except OSError:
                raise SyncError(code="feed_unreachable") from None
            if resp.status in (301, 302, 303, 307, 308):
                loc = resp.getheader("Location")
                if not loc:
                    raise SyncError(code="feed_unreachable")
                current = urljoin(current, loc)
                continue
            if resp.status == 429:
                raise SyncError(code="rate_limited")
            if resp.status != 200:
                raise SyncError(code="feed_unreachable")
            declared = resp.getheader("Content-Length")
            if declared and declared.isdigit() and int(declared) > MAX_BYTES:
                raise SyncError(code="feed_too_large")
            data = bytearray()
            while len(data) <= MAX_BYTES:
                if time.monotonic() > deadline:
                    raise SyncError(code="feed_unreachable")
                chunk = resp.read(min(65536, MAX_BYTES + 1 - len(data)))
                if not chunk:
                    break
                data += chunk
            if len(data) > MAX_BYTES:
                raise SyncError(code="feed_too_large")
            return bytes(data)
        finally:
            try:
                conn.close()
            except Exception:  # noqa: BLE001
                pass
    raise SyncError(code="feed_unreachable")


FETCH: Callable[[str], bytes] = guarded_fetch  # test seam (tests serve a fake feed; nothing reaches a network)
_LAST: dict[str, tuple[bytes, float]] = {}


# ---------------------------------------------------------------- RFC 5545 reading

_PROP = re.compile(r"^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$")
# CU3-05: parameters with quoted values (RFC 5545 3.2: a quoted value may hold ":" and ";", e.g. TZID="(UTC+02:00) Jerusalem")
_PVAL = r'(?:"[^"]*"|[^";:,]*)'
_PROP_Q = re.compile(rf"^([A-Za-z0-9-]+)((?:;[A-Za-z0-9-]+={_PVAL}(?:,{_PVAL})*)*):(.*)$")
_PARAM_Q = re.compile(rf";([A-Za-z0-9-]+)=({_PVAL}(?:,{_PVAL})*)")


def _unfold(text: str) -> list[str]:
    out: list[str] = []
    for line in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if line[:1] in (" ", "\t") and out:
            out[-1] += line[1:]
        elif line:
            out.append(line)
    return out


def _params(raw: str) -> dict[str, str]:
    out: dict[str, str] = {}
    if '"' in raw:  # CU3-05: quoted values may hold ";" - read them whole
        for k, v in _PARAM_Q.findall(raw):
            out[k.upper()] = v.strip('"')
        return out
    for p in raw.split(";"):
        if "=" in p:
            k, v = p.split("=", 1)
            out[k.upper()] = v.strip('"')
    return out


def _text(v: str) -> str:
    v = v.replace("\\n", "\n").replace("\\N", "\n").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")
    return "".join(c for c in v if ord(c) >= 32 or c in "\n\t")


def _zone(name: str | None, default: str, home: str | None = None, unknown: set[str] | None = None) -> ZoneInfo:
    """CU3-05: the zone a time was written in. A TZID (IANA, or a Windows name as Outlook writes it) first, then the feed's
    X-WR-TIMEZONE / the installation's zone (`default`). A name that cannot be resolved is recorded in `unknown` and the time is read in
    the next zone of that order (at the latest the installation's zone, `home`) - said, never a silent UTC."""
    for n in (name, default):
        if n:
            z = windows_zones.resolve(n)
            if z is not None:
                return z
            if unknown is not None:
                unknown.add(n.strip().strip('"')[:80])
    for n in (home, "UTC"):
        z = windows_zones.resolve(n)
        if z is not None:
            return z
    return ZoneInfo("UTC")


def _when(value: str, params: dict[str, str], default_tz: str, home: str | None = None, unknown: set[str] | None = None) -> tuple[dt.datetime, bool, str] | None:
    """(UTC instant, all_day, the zone name it was written in). CU3-05: an all-day DATE is a date, not an instant: it starts at midnight
    of the installation's zone (`home`), whatever zone the feed was written in; a floating time is read in `default_tz` (the feed's
    X-WR-TIMEZONE, else the installation's zone)."""
    v = value.strip()
    try:
        if params.get("VALUE") == "DATE" or re.fullmatch(r"\d{8}", v):
            d = dt.datetime.strptime(v[:8], "%Y%m%d").date()
            z = _zone(None, home or default_tz, home, unknown)
            return dt.datetime.combine(d, dt.time(0, 0), z).astimezone(UTC), True, z.key
        if v.endswith("Z"):
            return dt.datetime.strptime(v[:15], "%Y%m%dT%H%M%S").replace(tzinfo=UTC), False, "UTC"
        z = _zone(params.get("TZID"), default_tz, home, unknown)
        return dt.datetime.strptime(v[:15], "%Y%m%dT%H%M%S").replace(tzinfo=z).astimezone(UTC), False, z.key
    except ValueError:
        return None


_DUR = re.compile(r"^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$")


def _duration(v: str) -> dt.timedelta | None:
    m = _DUR.fullmatch(v.strip())
    if not m:
        return None
    w, d, h, mi, s = (int(x or 0) for x in m.groups()[1:])
    td = dt.timedelta(weeks=w, days=d, hours=h, minutes=mi, seconds=s)
    return -td if m.group(1) == "-" else td


def parse(body: bytes, default_tz: str = "UTC") -> list[dict[str, Any]]:
    """The VEVENTs as plain dicts (raw properties with their parameters). Refuses anything that is not a VCALENDAR."""
    try:
        text = body.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = body.decode("latin-1")
    lines = _unfold(text)
    if not lines or lines[0].strip().upper() != "BEGIN:VCALENDAR":
        raise SyncError(code="feed_invalid")
    cal_tz = default_tz
    events: list[dict[str, Any]] = []
    cur: dict[str, Any] | None = None
    depth = 0
    for line in lines:
        m = (_PROP_Q.match(line) if '"' in line else None) or _PROP.match(line)  # CU3-05: a quoted parameter may hold ":"
        if not m:
            continue
        name, praw, value = m.group(1).upper(), m.group(2), m.group(3)
        if name == "BEGIN":
            if value.upper() == "VEVENT" and cur is None:
                cur, depth = {"_props": {}, "EXDATE": []}, 0
            elif cur is not None:
                depth += 1  # VALARM and friends inside an event
            continue
        if name == "END":
            if cur is not None and depth:
                depth -= 1
            elif cur is not None and value.upper() == "VEVENT":
                events.append(cur)
                cur = None
                if len(events) > MAX_EVENTS:
                    raise SyncError(code="feed_too_large")
            continue
        if cur is None:
            if name == "X-WR-TIMEZONE":
                cal_tz = value.strip() or cal_tz
            continue
        if depth:
            continue
        if name == "EXDATE":
            cur["EXDATE"].append((value, _params(praw)))
        else:
            cur["_props"].setdefault(name, (value, _params(praw)))
    for e in events:
        e["_tz"] = cal_tz
        e["_home"] = default_tz  # CU3-05: the installation's zone (all-day dates; the last resort for an unknown zone name)
    return events


_UNTIL = re.compile(r"UNTIL=(\d{8})(?:T(\d{6})(Z?))?")


def _until(rrule: str, dtstart_zone: ZoneInfo, series_zone: ZoneInfo) -> tuple[str, dt.datetime | None]:
    """FIX-CAL3-2571 (CU3-24): the recurrence module takes UNTIL as a local DATE of the series. A DATE-TIME UNTIL is an instant (UTC with
    `Z`, else in the zone DTSTART was written in): the rule gets the series-local date of that instant, and the instant itself comes back
    so the caller drops an occurrence of that last day that starts after it. Before, `20261124T230000Z` was cut to 24.11 and the
    occurrence of 25.11 01:00 Israel time - inside the series - was lost."""
    m = _UNTIL.search(rrule)
    if not m or not m.group(2):
        return rrule, None
    try:
        naive = dt.datetime.strptime(m.group(1) + m.group(2), "%Y%m%d%H%M%S")
    except ValueError:
        return rrule, None
    instant = naive.replace(tzinfo=UTC if m.group(3) else dtstart_zone)
    local_day = instant.astimezone(series_zone).strftime("%Y%m%d")
    return rrule[:m.start()] + f"UNTIL={local_day}" + rrule[m.end():], instant.astimezone(UTC)


def _ext_events(raw: list[dict[str, Any]], now: dt.datetime, unknown: set[str] | None = None, zero: set[str] | None = None) -> list[ExtEvent]:
    """`zero` collects the UIDs of timed events that last no time at all (CU3-24): Arx calendars hold occupied time, so such an entry
    (a reminder, a deadline) is not imported - and the caller reports it instead of dropping it silently."""
    win_s, win_e = now - dt.timedelta(days=PAST_DAYS), now + dt.timedelta(days=AHEAD_DAYS)

    def when(value: str, params: dict[str, str], e: dict[str, Any]) -> tuple[dt.datetime, bool, str] | None:
        return _when(value, params, e["_tz"], e.get("_home"), unknown)

    overrides: dict[tuple[str, str], dict[str, Any]] = {}
    masters: list[dict[str, Any]] = []
    for e in raw:
        p = e["_props"]
        if "UID" not in p or "DTSTART" not in p:
            continue
        if "RECURRENCE-ID" in p:
            rid = when(p["RECURRENCE-ID"][0], p["RECURRENCE-ID"][1], e)
            if rid:
                overrides[(p["UID"][0].strip(), rid[0].strftime("%Y%m%dT%H%M%SZ"))] = e
            continue
        masters.append(e)
    out: list[ExtEvent] = []

    def one(e: dict[str, Any], uid: str, s: dt.datetime, en: dt.datetime, all_day: bool, tz: str) -> None:
        p = e["_props"]
        if p.get("STATUS", ("",))[0].strip().upper() == "CANCELLED":
            return
        if en <= s or en <= win_s or s >= win_e:
            return
        title, notes = _text(p.get("SUMMARY", ("",))[0]), _text(p.get("DESCRIPTION", ("",))[0])
        stamp = "|".join([p.get("SEQUENCE", ("0",))[0], p.get("LAST-MODIFIED", ("",))[0], title, notes, s.isoformat(), en.isoformat()])
        out.append(ExtEvent(uid, hashlib.sha256(stamp.encode("utf-8")).hexdigest()[:32], title, s, en, notes, all_day, tz,
                            # CAL-BILL-2580 (CU4-07): RFC 5545 3.8.2.7 "free"; R6RB-04 (decision a): timed entries only - holiday feeds write
                            # TRANSP:TRANSPARENT on all-day entries, which are imported as before
                            busy=all_day or p.get("TRANSP", ("",))[0].strip().upper() != "TRANSPARENT"))

    for e in masters:
        p = e["_props"]
        uid = p["UID"][0].strip()[:200]
        st = when(p["DTSTART"][0], p["DTSTART"][1], e)
        if st is None:
            continue
        start, all_day, tz = st
        if "DTEND" in p:
            en = when(p["DTEND"][0], p["DTEND"][1], e)
            end = en[0] if en else None
        elif "DURATION" in p:
            d = _duration(p["DURATION"][0])
            end = start + d if d else None
        else:
            end = start + (dt.timedelta(days=1) if all_day else dt.timedelta(0))
        if end is None:
            continue
        if all_day and end <= start:
            end = start + dt.timedelta(days=1)  # CU3-24: DTEND equal to the DATE start = that one day
        if end == start:
            # CU3-24: a timed event with no DTEND / DURATION, or DTEND = DTSTART, takes no time (RFC 5545 3.6.1): not an occupied slot.
            # It is not imported - and it is reported (`zero_length`), never dropped silently.
            if zero is not None and p.get("STATUS", ("",))[0].strip().upper() != "CANCELLED":
                zero.add(uid)
            continue
        zone = ZoneInfo(tz)
        rule = None
        until_at: dt.datetime | None = None
        if "RRULE" in p:
            text, until_at = _until(p["RRULE"][0], zone, zone)  # DTSTART was read in `zone` (its TZID, the feed zone or the installation zone)
            try:
                rule = rec.parse_rule(text)
            except rec.RuleError:
                rule = None  # outside the supported subset: the first instance only (contract 12.4)
        if rule is None:
            one(e, uid, start, end, all_day, tz)
            continue
        ex = set()
        for v, prm in e["EXDATE"]:
            for part in v.split(","):
                w = when(part, prm, e)
                if w:
                    ex.add(w[0].astimezone(zone).strftime(rec.LOCAL_FMT))
        try:
            occs = rec.expand(rule, start.astimezone(zone).replace(tzinfo=None), end.astimezone(zone).replace(tzinfo=None), zone, window_start=win_s,
                              window_end=win_e, exdates=ex)
        except rec.RuleError:
            occs = []
        if until_at is not None:
            occs = [o for o in occs if o.start_utc <= until_at]  # CU3-24: the last day ends at the UNTIL instant
        for o in occs:
            key = o.start_utc.strftime("%Y%m%dT%H%M%SZ")
            ov = overrides.get((uid, key))
            iid = f"{uid}#{key}"[:300]
            if ov is not None:
                op = ov["_props"]
                s2 = when(op["DTSTART"][0], op["DTSTART"][1], ov)
                e2 = when(op["DTEND"][0], op["DTEND"][1], ov) if "DTEND" in op else None
                if s2:
                    one(ov, iid, s2[0], e2[0] if e2 else s2[0] + (o.end_utc - o.start_utc), s2[1], tz)
                continue
            one(e, iid, o.start_utc, o.end_utc, all_day, tz)
    return out


def events_of(body: bytes, now: dt.datetime | None = None, home_tz: str = "UTC", unknown: set[str] | None = None,
              zero: set[str] | None = None) -> list[ExtEvent]:
    """CU3-05: `home_tz` = the installation's zone (floating times without X-WR-TIMEZONE, all-day dates); zone names that could not be
    resolved are added to `unknown`. CU3-24: UIDs of events that take no time are added to `zero` (not imported)."""
    return _ext_events(parse(body, home_tz or "UTC"), now or CLOCK(), unknown, zero)


class IcsInAdapter:
    provider = "ics_in"

    def _url(self, cid: str) -> str:
        url = credentials.RUNTIME.read(cid).get("feed_url")
        if not url:
            raise SyncError(code="feed_missing")
        return url

    def health(self, connection: ConnectionInfo) -> Health:
        return Health("ok")

    def list_calendars(self, connection: ConnectionInfo) -> list[ExtCalendar]:
        self._url(connection.id)
        return [ExtCalendar("feed", connection.label, False, True)]

    def pull(self, connection: ConnectionInfo, binding: Binding, since_token: str | None) -> PullResult:
        held = _LAST.pop(connection.id, None)
        if since_token is None and held is not None and time.monotonic() - held[1] < 60:
            body = held[0]  # the body the token check just fetched: no second download
        else:
            body = FETCH(self._url(connection.id))
        digest = hashlib.sha256(body).hexdigest()
        if since_token == digest:
            return PullResult([], digest)
        if since_token is not None:
            _LAST[connection.id] = (body, time.monotonic())
            return PullResult(full_resync_required=True)  # changed: read it whole, so vanished events are noticed
        now = CLOCK()
        # FIX-CALENDAR-2570 (CU2-01): the feed is read inside [now - 30 d, now + 400 d]; only an entry overlapping that span can be "gone"
        unknown: set[str] = set()
        zero: set[str] = set()
        evs = list(events_of(body, now, binding.tz or "UTC", unknown, zero))
        warns = [f"tz_unknown:{n}" for n in sorted(unknown)] + (["zero_length"] if zero else [])  # CU3-05 / CU3-24: said, never a silent guess
        return PullResult(evs, digest, window=(now - dt.timedelta(days=PAST_DAYS), now + dt.timedelta(days=AHEAD_DAYS)), warnings=tuple(warns))

    def push(self, connection: ConnectionInfo, binding: Binding, event: OutEvent, ext_uid: str | None, etag: str | None) -> PushResult:
        raise SyncError(code="read_only")

    def delete(self, connection: ConnectionInfo, binding: Binding, ext_uid: str, etag: str | None) -> None:
        raise SyncError(code="read_only")

    def revoke(self, connection: ConnectionInfo) -> None:
        return None


__all__ = ["IcsInAdapter", "FETCH", "parse", "events_of", "check_url", "normalise_url"]


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _LAST.clear()


register_reset(__name__, ("_LAST",), _reset_for_tests)  # CR-SINGLETON-RESETS-2460: module-level tables (tests/test_singletons_registered.py)
