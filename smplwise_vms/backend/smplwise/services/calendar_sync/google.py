"""CALCONNECT-2330 (contract 12.1 phase 5): the Google Calendar adapter (Calendar API v3) on the provider-neutral interface.

* list_calendars: `calendarList` (reader or better); can_write = writer / owner.
* pull: `events.list` with `singleEvents=true` (recurrences arrive expanded, contract 12.4 note) and `showDeleted=true`; the first listing
  starts 30 days back (`timeMin`), later ones use the stored `nextSyncToken`; HTTP 410 = the token is gone -> full_resync_required.
  FIX-CALENDAR-2570: an instance carries its series' id (`recurringEventId`, CU2-02) and a full listing reports its window (CU2-01).
* push: insert / update with our marker `extendedProperties.private.arx_id`; an Arx series goes out as RRULE + EXDATE; an update of an
  event deleted at Google (404 / 410) inserts it again. CAL-BILL-2580: an update is a PATCH of Arx's own fields (CU4-05); an all-day
  series excludes dates as `VALUE=DATE` (CU4-08); free / declined / working-location entries are not busy (CU4-07); a series deleted
  in Google Calendar (reported as cancelled instances only) is recognised by reading its master once (CU4-03).
* delete: 404 / 410 count as done. revoke: Google's revoke endpoint with the refresh token (best effort).
Credentials come from credentials.RUNTIME; every call runs through rest.call (token refresh, error mapping). No call is made while a
database transaction of the engine is open (engine.run_connection)."""
from __future__ import annotations

import datetime as dt
from typing import Any, Callable
from urllib.parse import quote
from zoneinfo import ZoneInfo

from . import credentials, oauth, rest
from .adapter import Binding, ConnectionInfo, ExtCalendar, ExtDeletion, ExtEvent, Health, NeedsReauth, OutEvent, PullResult, PushResult, RateLimited, SyncError

API = "https://www.googleapis.com/calendar/v3"
UTC = dt.timezone.utc
PAST_DAYS = 30
MAX_PAGES = 40
SERIES_CHECKS = 10  # CU4-03: series masters read per incremental pull (one GET each)
CLOCK: Callable[[], dt.datetime] = lambda: dt.datetime.now(UTC)  # noqa: E731 - test seam


def _cal(ref: str) -> str:
    return f"{API}/calendars/{quote(ref, safe='')}"


from ..timeutil import iso_utc
_iso = iso_utc  # CR-TIMEUTIL-2436 (04:F14): the shared helper under this module's name, same text


def _parse_when(w: Any, tz: str) -> tuple[dt.datetime, bool] | None:
    if not isinstance(w, dict):
        return None
    try:
        if isinstance(w.get("dateTime"), str):
            t = dt.datetime.fromisoformat(w["dateTime"].replace("Z", "+00:00"))
            if t.tzinfo is None:
                t = t.replace(tzinfo=ZoneInfo(w.get("timeZone") or tz))
            return t.astimezone(UTC), False
        if isinstance(w.get("date"), str):
            d = dt.date.fromisoformat(w["date"])
            return dt.datetime.combine(d, dt.time(0, 0), ZoneInfo(w.get("timeZone") or tz)).astimezone(UTC), True
    except (ValueError, KeyError):
        return None
    return None


def to_ext(item: dict[str, Any], tz: str) -> ExtEvent | ExtDeletion | None:
    uid = item.get("id")
    if not isinstance(uid, str) or not uid:
        return None
    series = item.get("recurringEventId") if isinstance(item.get("recurringEventId"), str) and item.get("recurringEventId") else None
    if item.get("status") == "cancelled":
        return ExtDeletion(uid, series)
    s, e = _parse_when(item.get("start"), tz), _parse_when(item.get("end"), tz)
    if s is None or e is None:
        return None
    priv = ((item.get("extendedProperties") or {}).get("private") or {}) if isinstance(item.get("extendedProperties"), dict) else {}
    upd = None
    if isinstance(item.get("updated"), str):
        try:
            upd = dt.datetime.fromisoformat(item["updated"].replace("Z", "+00:00"))
        except ValueError:
            upd = None
    return ExtEvent(uid, str(item.get("etag") or ""), str(item.get("summary") or ""), s[0], e[0], str(item.get("description") or ""), s[1],
                    (item.get("start") or {}).get("timeZone") or None, priv.get("arx_id") if isinstance(priv.get("arx_id"), str) else None, upd,
                    series_uid=series, busy=_busy(item))


NOT_BUSY_TYPES = ("workingLocation", "outOfOffice", "focusTime", "birthday")


def _busy(item: dict[str, Any]) -> bool:
    """CAL-BILL-2580 (CU4-07), Calendar API v3 `Event`: `transparency = transparent` ("free"), the calendar owner's own attendee entry
    (`self: true`) with `responseStatus = declined`, and the non-default `eventType`s (working location, out of office, focus time,
    birthday - returned by default) occupy no time in a room / resource calendar.
    CAL-BILL-FIX6-2580 (R6RB-04, owner decision a): the free / busy rule applies to TIMED entries only. Google Calendar creates an
    all-day entry as "free" unless the person changes it, and on a room calendar an all-day entry is often a closure ("hall closed") -
    an all-day entry is imported as before, whatever its transparency."""
    timed = isinstance(item.get("start"), dict) and "dateTime" in item["start"]
    if (timed and item.get("transparency") == "transparent") or item.get("eventType") in NOT_BUSY_TYPES:
        return False
    for a in item.get("attendees") or []:
        if isinstance(a, dict) and a.get("self") is True and a.get("responseStatus") == "declined":
            return False
    return True


def to_body(ev: OutEvent) -> dict[str, Any]:
    """The full event Arx publishes (insert). An update sends `to_patch` instead (only Arx's own fields)."""
    zone = ZoneInfo(ev.tz)
    if ev.all_day:
        start = {"date": ev.start.astimezone(zone).date().isoformat()}
        end = {"date": ev.end.astimezone(zone).date().isoformat()}
        if end["date"] <= start["date"]:
            end = {"date": (ev.start.astimezone(zone).date() + dt.timedelta(days=1)).isoformat()}
    else:
        start = {"dateTime": ev.start.astimezone(zone).isoformat(), "timeZone": ev.tz}
        end = {"dateTime": ev.end.astimezone(zone).isoformat(), "timeZone": ev.tz}
    body: dict[str, Any] = {"summary": ev.title, "description": ev.notes, "location": ev.location, "start": start, "end": end,
                            "extendedProperties": {"private": {"arx_id": ev.arx_id}}}
    if ev.rrule:
        rec = [f"RRULE:{ev.rrule.removeprefix('RRULE:')}"]
        for x in ev.exdates:
            try:
                local = dt.datetime.strptime(x, "%Y-%m-%dT%H:%M")
            except ValueError:
                continue
            if ev.all_day:  # CU4-08 (RFC 5545 3.8.5.1): an all-day series excludes DATES - `VALUE=DATE`, never a time of day
                rec.append(f"EXDATE;VALUE=DATE:{local.strftime('%Y%m%d')}")
            else:
                rec.append(f"EXDATE;TZID={ev.tz}:{local.strftime('%Y%m%dT%H%M%S')}")
        body["recurrence"] = rec
    return body


def to_patch(ev: OutEvent) -> dict[str, Any]:
    """CAL-BILL-2580 (CU4-05): the body of `events.patch` - only the fields Arx owns. `events.update` (PUT) replaces the whole event, so
    guests, reminders, a meeting link, a colour or "free / busy" added in Google Calendar were wiped by the next change in Arx. The
    other kind of time is cleared explicitly (null) so an entry that became all-day (or timed) carries one kind only; a rule that was
    removed in Arx is cleared with an empty `recurrence` list (patch replaces arrays). The private marker is merged by Google."""
    body = to_body(ev)
    start, end = dict(body["start"]), dict(body["end"])
    for w in (start, end):
        if "date" in w:
            w.update(dateTime=None, timeZone=None)
        else:
            w["date"] = None
    body.update(start=start, end=end)
    body.setdefault("recurrence", [])
    return body


class GoogleAdapter:
    provider = "google"

    def health(self, connection: ConnectionInfo) -> Health:
        try:
            oauth.access_token("google", connection.id)
        except NeedsReauth as exc:
            return Health("needs_reauth", exc.code)
        return Health("ok")

    def list_calendars(self, connection: ConnectionInfo) -> list[ExtCalendar]:
        out: list[ExtCalendar] = []
        params: dict[str, str] = {"minAccessRole": "reader", "maxResults": "250"}
        for _ in range(MAX_PAGES):
            b = rest.body_of(rest.call("google", connection.id, "GET", f"{API}/users/me/calendarList", params=params))
            for c in b.get("items") or []:
                if isinstance(c, dict) and isinstance(c.get("id"), str):
                    out.append(ExtCalendar(c["id"], str(c.get("summaryOverride") or c.get("summary") or c["id"])[:120], c.get("accessRole") in ("writer", "owner"),
                                           bool(c.get("primary"))))
            if not isinstance(b.get("nextPageToken"), str):
                break
            params = {**params, "pageToken": b["nextPageToken"]}
        return out

    def pull(self, connection: ConnectionInfo, binding: Binding, since_token: str | None) -> PullResult:
        base: dict[str, str] = {"singleEvents": "true", "showDeleted": "true", "maxResults": "250"}
        window: tuple[dt.datetime | None, dt.datetime | None] | None = None
        if since_token:
            base["syncToken"] = since_token
        else:
            lo = CLOCK() - dt.timedelta(days=PAST_DAYS)
            base["timeMin"] = _iso(lo)
            window = (lo, None)  # CU2-01: a full listing holds only events that end after timeMin
        params = dict(base)
        changes: list[ExtEvent | ExtDeletion] = []
        for _ in range(MAX_PAGES):
            resp = rest.call("google", connection.id, "GET", f"{_cal(binding.external_ref)}/events", params=params, passthrough=(410,))
            if resp.status_code == 410:
                return PullResult(full_resync_required=True)
            b = rest.body_of(resp)
            tz = str(b.get("timeZone") or "UTC")
            for item in b.get("items") or []:
                if isinstance(item, dict):
                    ch = to_ext(item, tz)
                    if ch is not None:
                        changes.append(ch)
            if isinstance(b.get("nextPageToken"), str):
                params = {**base, "pageToken": b["nextPageToken"]}
                continue
            if since_token:
                changes += self._series_gone(connection, binding, changes)
            return PullResult(changes, b.get("nextSyncToken") if isinstance(b.get("nextSyncToken"), str) else None, window=window)
        raise SyncError(code="too_many_pages")

    def _series_gone(self, connection: ConnectionInfo, binding: Binding, changes: list[ExtEvent | ExtDeletion]) -> list[ExtDeletion]:
        """CAL-BILL-2580 (CU4-03): with `singleEvents=true` and `showDeleted=true` Google returns a deleted SERIES as its cancelled
        instances only, never the series itself (events.list, `showDeleted`). For each series that lost an instance in this incremental
        pull its master is read once (`events.get`): cancelled, 404 or 410 = the whole series is gone and a deletion of the series id is
        added (the engine then removes a series it knows, as for Graph's removed master); a live master = only those occurrences were
        removed (the series stays). At most SERIES_CHECKS masters per pull."""
        out: list[ExtDeletion] = []
        masters = list(dict.fromkeys(c.series_uid for c in changes if isinstance(c, ExtDeletion) and c.series_uid and c.series_uid != c.ext_uid))
        whole = {c.ext_uid for c in changes if isinstance(c, ExtDeletion) and not c.series_uid}
        for sid in [m for m in masters if m not in whole][:SERIES_CHECKS]:
            try:
                resp = rest.call("google", connection.id, "GET", f"{_cal(binding.external_ref)}/events/{quote(sid, safe='')}", passthrough=(404, 410))
            except (NeedsReauth, RateLimited):
                raise
            except SyncError:
                continue  # a check that cannot be answered removes nothing (the next full listing still tells)
            if resp.status_code in (404, 410) or rest.body_of(resp).get("status") == "cancelled":
                out.append(ExtDeletion(sid, sid))  # the series itself (its own id as the series id: never read as "one occurrence")
        return out

    def push(self, connection: ConnectionInfo, binding: Binding, event: OutEvent, ext_uid: str | None, etag: str | None) -> PushResult:
        body = to_body(event)
        if ext_uid:
            # CU4-05: PATCH (events.patch) - PUT (events.update) would clear every field Google holds that Arx does not send
            resp = rest.call("google", connection.id, "PATCH", f"{_cal(binding.external_ref)}/events/{quote(ext_uid, safe='')}", json=to_patch(event),
                             passthrough=(404, 410))
            if resp.status_code not in (404, 410):
                b = rest.body_of(resp)
                if b.get("status") != "cancelled":
                    return PushResult(str(b.get("id") or ext_uid), str(b.get("etag") or ""))
                # R6RB-05: Google keeps a deleted event as `status: cancelled` and can answer the patch with 200 - the patch sends no
                # status, so the entry stayed deleted while Arx counted it as published. Inserted again, as for 404 / 410
        b = rest.body_of(rest.call("google", connection.id, "POST", f"{_cal(binding.external_ref)}/events", json=body))
        if not isinstance(b.get("id"), str):
            raise SyncError(code="provider_answer_unreadable")  # R6RB-08: accepted without an id - its own reason (the copy may exist outside)
        return PushResult(b["id"], str(b.get("etag") or ""))

    def delete(self, connection: ConnectionInfo, binding: Binding, ext_uid: str, etag: str | None) -> None:
        rest.call("google", connection.id, "DELETE", f"{_cal(binding.external_ref)}/events/{quote(ext_uid, safe='')}", passthrough=(404, 410))

    def revoke(self, connection: ConnectionInfo) -> None:
        token = credentials.RUNTIME.read(connection.id).get("refresh_token")
        if token:
            oauth.google_revoke(token)


__all__ = ["GoogleAdapter", "to_ext", "to_body", "to_patch"]
