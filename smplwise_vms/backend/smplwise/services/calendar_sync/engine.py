"""CALENDARS-298 section 12 - the sync engine. Provider-neutral: it talks to a `SyncAdapter` (adapter.py) and to the calendars tables.

Owner rules (round 6, contract C8/C9), all of them settings:
* an external calendar stays editable outside Arx and Arx adapts: every inbound create / edit / delete is ACCEPTED (`sync_accept_external`);
* when an inbound change collides with an Arx entry, BOTH are kept and flagged `sync_flag = 'conflict'`: nothing is reverted or deleted;
* an Arx entry deleted outside Arx is cancelled in Arx (`sync_external_delete = cancel`, the default) or kept and flagged (`flag`);
* loop prevention: an event we pushed comes back with the etag we stored; it is ignored (the marker `arx_id` rides along);
* at most one sync per connection at a time (a lease row in `settings`); polling only (no inbound webhook, no new public surface);
* errors back off exponentially up to 60 minutes; an invalid sync token (410) re-pulls the window from scratch;
* two entry points over the SAME steps (fetch pull -> apply pull -> plan push -> execute push -> apply push):
  `sync_connection(conn, ...)` runs the whole sync inside the caller's one write transaction (the in-memory fake, the contract tests);
  `run_connection(db, ...)` (CALCONNECT-2330: the manual "sync now" and the scheduler) never holds the database lock while an adapter
  waits for the provider - a short write takes the lease, the pulls run with no transaction open, one write applies them and plans
  the pushes, the pushes run with no transaction open, one write records their results, the state and frees the lease;
* no step here opens a network connection: that is the adapter's business.

FIX-CALENDAR-2570 (second deep review of 2.57, CU2-01 / CU2-02 / CU2-12):
* a FULL listing (first pull, a lost sync token) is windowed at every real provider: an entry that was not listed is treated as deleted
  outside Arx only when it overlaps the window the provider actually listed (with a one-day margin); everything else is left alone;
* a recurring series goes out as ONE provider event and comes back as instances: an instance is linked to the series by the provider's
  series id (`ExtEvent.series_uid`), never by replacing the series' map row; a known link is never replaced by a second copy;
* the end of a run writes its state only when the connection was not changed meanwhile (pause, resume, a new authorisation: the
  revision moved); the run holds its lease with its own holder id and renews it between steps, so a long run is never taken over.

FIX-CAL3-2571 (third deep review of 2.57, CU3-01 / CU3-02 / CU3-11 / CU3-12 / CU3-13):
* a series re-linked from a listed instance counts as listed in the same full listing (it is never cancelled a few lines later);
* a series the adapter sends as its FIRST INSTANCE only (Graph has no pattern for "the first Tuesday of the month") is one plain event
  at the provider: a full listing judges it by that first instance, and a deletion of that one event outside Arx flags the series
  (`deleted_external`) instead of cancelling it - Arx never cancels a series because of the stand-in event it sent;
* a removed item that names no series and belongs to no link, on a binding that holds a series of ours, makes the next pull a full
  listing (Graph reports a series deleted in Outlook as removed occurrences only; the full listing tells whether the series is gone);
* a series link is replaced only when it is missing or holds an instance id of the same series (the 2.56 repair), never by a second copy;
* a run re-reads the connection's state after every pull, in the apply and before every push: paused / revoked / a new authorisation
  needed meanwhile stops it (`skipped: <state>`); what already went out is still recorded.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import secrets
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

from ...audit import audit
from .. import connection_store, timeutil
from ..calendar import model, occ
from ..calendar.calendars import new_id
from ..calendar.events import _insert_event, _touch
from ..calendar.recurrence import LOCAL_FMT
from . import registry
from .adapter import DIRECTIONS, Binding, ConnectionInfo, ExtDeletion, ExtEvent, NeedsReauth, OutEvent, RateLimited, SyncAdapter, SyncError

log = logging.getLogger(__name__)

BUSY_TITLE = "תפוס"
UNTITLED = "(ללא כותרת)"
LEASE_MIN = 10
RENEW_AFTER_S = 120  # a run renews its lease when this long passed since the last renewal (CU2-12)
WINDOW_MARGIN = dt.timedelta(days=1)  # CU2-01: an entry this close to the edge of a listed window is never judged "gone"
RELIST_GAP = dt.timedelta(hours=1)  # CU4-13: at most one full listing per binding asked for by unknown removed items in this time
WARN_REPEAT = dt.timedelta(days=1)  # CU4-14: the same listing warnings are audited again after this long, not at every pull
OURS_KEEP = dt.timedelta(days=2)  # CU4-13: how long an id Arx deleted at the provider is remembered (its removal echo comes at the next pull)
OURS_MAX = 500
MONO: Callable[[], float] = time.monotonic  # test seam: the elapsed time of one run
SOURCE_OF = {"ics_in": "ics", "ics_out": "ics", "google": "google", "microsoft": "microsoft"}
GONE_STATES = ("cancelled", "rejected", "withdrawn", "expired")


# ---------------------------------------------------------------- rows -> neutral values

def connection_info(row: sqlite3.Row) -> ConnectionInfo:
    return ConnectionInfo(row["id"], row["provider"], row["label"], row["scope"], row["token_ref"])


def open_ref(data_dir: Path, row: sqlite3.Row) -> str:
    return connection_store.open_calendar_sync(data_dir, row["id"], "ref", row["external_calendar_id_sealed"]) if row["external_calendar_id_sealed"] else ""


def binding_of(conn: sqlite3.Connection, data_dir: Path, row: sqlite3.Row) -> Binding:
    cal = conn.execute("SELECT name FROM cal_calendars WHERE id = ?", (row["calendar_id"],)).fetchone()
    return Binding(row["id"], row["calendar_id"], open_ref(data_dir, row), row["direction"], row["detail"], bool(row["dedicated"]), cal["name"] if cal else "",
                   timeutil.zone(timeutil.site_zone_name(conn)).key)  # CU3-05: the installation's zone (iCal floating times / all-day dates)


def map_out(ev: sqlite3.Row, cal_name: str, detail: str) -> OutEvent:
    """The ONE mapper per detail level (12.2): busy -> a bare block; titles -> title + room; details -> + notes. Guests are never included."""
    start, end = model.parse_utc(ev["starts_at"], "s"), model.parse_utc(ev["ends_at"], "e")
    if detail == "busy":
        title, notes, loc = BUSY_TITLE, "", ""
    else:
        title, notes, loc = ev["title"], (ev["notes"] if detail == "details" else ""), cal_name
    return OutEvent(ev["id"], title, start, end, bool(ev["all_day"]), ev["tz"], notes, loc, ev["rrule"], tuple(json.loads(ev["exdates_json"] or "[]")))


# ---------------------------------------------------------------- lease, schedule, state

def _lease_key(cid: str) -> str:
    return f"calendar.sync.lease.{cid}"


def _lease_value(until: dt.datetime, holder: str | None) -> str:
    """The expiry (fixed-width ISO text, so the text order is the time order) and, for a run that renews, `|<holder>`."""
    return model.iso(until) + (f"|{holder}" if holder else "")


def acquire_lease(conn: sqlite3.Connection, cid: str, now: dt.datetime, holder: str | None = None) -> bool:
    """One sync per connection at a time: the row holds the lease expiry; an expired row is taken over."""
    cur = conn.execute("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE settings.value < ?",
                       (_lease_key(cid), _lease_value(now + dt.timedelta(minutes=LEASE_MIN), holder), model.iso(now)))
    return cur.rowcount == 1


def renew_lease(conn: sqlite3.Connection, cid: str, holder: str, now: dt.datetime) -> bool:
    """CU2-12: pushes the expiry of a lease this run still holds; False = another run took it over (this run must stop)."""
    cur = conn.execute("UPDATE settings SET value = ? WHERE key = ? AND value LIKE ?",
                       (_lease_value(now + dt.timedelta(minutes=LEASE_MIN), holder), _lease_key(cid), f"%|{holder}"))
    return cur.rowcount == 1


def release_lease(conn: sqlite3.Connection, cid: str, holder: str | None = None) -> None:
    if holder:  # only a lease this run still holds (a run that was taken over leaves the new holder's lease alone)
        conn.execute("DELETE FROM settings WHERE key = ? AND value LIKE ?", (_lease_key(cid), f"%|{holder}"))
    else:
        conn.execute("DELETE FROM settings WHERE key = ?", (_lease_key(cid),))


def _jitter_min(cid: str, poll: int) -> float:
    return int(hashlib.sha1(cid.encode()).hexdigest()[:2], 16) / 255 * 0.2 * poll


def _failures(row: sqlite3.Row) -> int:
    t = row["error_text"] or ""
    return int(t.split("=", 1)[1]) if t.startswith("failures=") and t.split("=", 1)[1].isdigit() else 0


def _state_now(conn: sqlite3.Connection, cid: str) -> str | None:
    r = conn.execute("SELECT state FROM cal_connections WHERE id = ?", (cid,)).fetchone()
    return r["state"] if r is not None else None


def _ok(conn: sqlite3.Connection, row: sqlite3.Row, settings: dict[str, Any], now: dt.datetime) -> bool:
    """CU2-12: written only when the connection is still the one the run started with (`revision`): a pause, a resume or a new
    authorisation while the run waited on the provider stays as the owner left it. False = not written."""
    nxt = now + dt.timedelta(minutes=settings["sync_poll_min"] + _jitter_min(row["id"], settings["sync_poll_min"]))
    return conn.execute("UPDATE cal_connections SET state = 'ok', last_sync_at = ?, next_sync_at = ?, error_code = NULL, error_text = NULL WHERE id = ? AND revision = ?",
                        (model.iso(now), model.iso(nxt), row["id"], row["revision"])).rowcount == 1


def _failed(conn: sqlite3.Connection, row: sqlite3.Row, settings: dict[str, Any], now: dt.datetime, err: SyncError) -> dict[str, Any]:
    n = _failures(row) + 1
    if isinstance(err, NeedsReauth):
        if conn.execute("UPDATE cal_connections SET state = 'needs_reauth', next_sync_at = NULL, error_code = ?, error_text = NULL WHERE id = ? AND revision = ?",
                        (err.code, row["id"], row["revision"])).rowcount == 0:
            return {"state": _state_now(conn, row["id"]), "code": err.code}  # CU2-12: changed meanwhile (a new authorisation): kept
        return {"state": "needs_reauth", "code": err.code}
    wait = min(60.0, settings["sync_poll_min"] * (2 ** n))
    if isinstance(err, RateLimited) and err.retry_after_s:
        wait = max(wait, min(60.0, err.retry_after_s / 60))
    if conn.execute("UPDATE cal_connections SET state = 'error', next_sync_at = ?, error_code = ?, error_text = ? WHERE id = ? AND revision = ?",
                    (model.iso(now + dt.timedelta(minutes=wait)), err.code[:40], f"failures={n}", row["id"], row["revision"])).rowcount == 0:
        return {"state": _state_now(conn, row["id"]), "code": err.code}  # CU2-12: paused / resumed meanwhile: the owner's state stays
    return {"state": "error", "code": err.code, "failures": n, "retry_in_min": wait}


# ---------------------------------------------------------------- entry points

def _new_report() -> dict[str, Any]:
    return {"pulled": 0, "created": 0, "updated": 0, "cancelled": 0, "flagged": 0, "echo": 0, "pushed": 0, "deleted_out": 0, "resync": 0, "bindings": 0}


def _preamble(conn: sqlite3.Connection, settings: dict[str, Any], cid: str, now: dt.datetime, adapter: SyncAdapter | None,
              holder: str | None = None) -> tuple[sqlite3.Row | None, SyncAdapter | None, dict[str, Any] | None]:
    """(row, adapter, None) when the sync may run (the lease is taken), else (.., .., the skip answer)."""
    row = conn.execute("SELECT * FROM cal_connections WHERE id = ?", (cid,)).fetchone()
    if row is None:
        return None, None, {"skipped": "unknown_connection"}
    if row["state"] in ("paused", "revoked", "needs_reauth"):
        return row, None, {"skipped": row["state"]}
    if not settings["sync_enabled"]:
        return row, None, {"skipped": "sync_disabled"}
    ad = adapter or registry.get(row["provider"])
    if ad is None:
        conn.execute("UPDATE cal_connections SET state = 'error', error_code = 'adapter_unavailable', error_text = NULL, next_sync_at = ? WHERE id = ?",
                     (model.iso(now + dt.timedelta(minutes=60)), cid))
        return row, None, {"skipped": "adapter_unavailable"}
    if not acquire_lease(conn, cid, now, holder):
        return row, ad, {"skipped": "busy"}
    return row, ad, None


def _fail_audit(conn: sqlite3.Connection, row: sqlite3.Row, settings: dict[str, Any], now: dt.datetime, err: SyncError) -> dict[str, Any]:
    out = _failed(conn, row, settings, now, err)
    audit(conn, actor=None, action="calendar.sync.error", decision="denied", resource_type="calendar_connection", resource_id=row["id"], reason=err.code)
    return out


def sync_connection(conn: sqlite3.Connection, data_dir: Path, settings: dict[str, Any], cid: str, now: dt.datetime, *, adapter: SyncAdapter | None = None) -> dict[str, Any]:
    """Runs one sync of every binding of one connection inside the caller's ONE write transaction (the in-memory fake, the contract tests).
    Never raises for a provider failure: the result and the connection state say what happened."""
    row, ad, skip = _preamble(conn, settings, cid, now, adapter)
    if skip is not None or row is None or ad is None:
        return skip or {"skipped": "unknown_connection"}
    rep = _new_report()
    watch = _RefusalWatch()
    refused: list[tuple[Binding, dict[str, Any], Refused]] = []
    try:
        info = connection_info(row)
        h = ad.health(info)
        if h.state == "needs_reauth":
            rep.update(_failed(conn, row, settings, now, NeedsReauth(code=h.code or "needs_reauth")))
            return rep
        for brow in conn.execute("SELECT * FROM cal_sync_bindings WHERE connection_id = ? ORDER BY id", (cid,)).fetchall():
            b = binding_of(conn, data_dir, brow)
            if _pulls(b, settings):
                res, full = _fetch_pull(ad, info, b, _token(data_dir, brow), rep)
                conn.execute("SAVEPOINT cal_pull")
                try:
                    _apply_pull(conn, data_dir, settings, row, b, res, full, now, rep, ad)
                    conn.execute("RELEASE cal_pull")
                except BaseException:
                    conn.execute("ROLLBACK TO cal_pull")
                    conn.execute("RELEASE cal_pull")
                    raise
            if _pushes(b, info):
                for op in _plan_push(conn, b):
                    res = _exec(ad, info, b, op)
                    watch.see(res)  # R6RB-08: raises once one code refused REFUSALS_STOP entries and nothing was accepted
                    if isinstance(res, Refused):
                        refused.append((b, op, res))  # recorded at the end: a run that turns into a connection failure marks no entry
                    else:
                        _apply_push(conn, b, op, res, now, rep)
            rep["bindings"] += 1
        for b, op, res in refused:
            _apply_push(conn, b, op, res, now, rep)
        rep["state"] = "ok" if _ok(conn, row, settings, now) else _state_now(conn, cid)
    except SyncError as err:
        rep.update(_fail_audit(conn, row, settings, now, err))
    finally:
        release_lease(conn, cid)
    return rep


def run_connection(db: Any, data_dir: Path, cid: str, now: dt.datetime, *, adapter: SyncAdapter | None = None) -> dict[str, Any]:
    """The same sync, with NO transaction open while the adapter talks to the provider (CALCONNECT-2330). Pulls of every binding are
    fetched first and applied together; a provider failure before the apply changes nothing (the tokens stay). Pushes are planned in the
    apply transaction, sent with no transaction open and recorded afterwards (a push that fails stops the rest; what went out is kept).
    An Arx entry edited while its push was in flight carries a newer revision than the one recorded, so the next run sends it again.
    CU2-12: the run holds the lease as `holder` and renews it after each pull, in the apply and every RENEW_AFTER_S during the pushes;
    a run whose lease was taken over applies nothing more and leaves the state to the run that holds it."""
    holder = secrets.token_hex(8)
    t0 = MONO()

    def at() -> dt.datetime:
        return now + dt.timedelta(seconds=max(0.0, MONO() - t0))

    def renew() -> bool:
        with db.connection(label="calendar.sync.lease") as c:
            return renew_lease(c, cid, holder, at())

    def halted(c: sqlite3.Connection) -> str | None:
        """CU3-13: the state the owner (or another step) set while this run was on its way, when it means "stop": paused, revoked, a new
        authorisation needed, or the connection removed. None = go on."""
        st = _state_now(c, cid)
        return None if st in ("ok", "error") else (st or "unknown_connection")

    def stop(reason: str) -> dict[str, Any]:
        rep["skipped"] = reason  # the owner's state stays as he left it; nothing more of this run is applied or sent
        with db.connection(mode="read", label="calendar.sync.state") as c:
            rep["state"] = _state_now(c, cid)
        return rep

    with db.connection(label="calendar.sync.begin") as conn:
        settings = model.read_settings(conn)
        row, ad, skip = _preamble(conn, settings, cid, now, adapter, holder)
        if skip is not None or row is None or ad is None:
            return skip or {"skipped": "unknown_connection"}
        info = connection_info(row)
        bindings = [(binding_of(conn, data_dir, brow), _token(data_dir, brow))
                    for brow in conn.execute("SELECT * FROM cal_sync_bindings WHERE connection_id = ? ORDER BY id", (cid,)).fetchall()]
    rep = _new_report()
    try:
        try:
            h = ad.health(info)
            if h.state == "needs_reauth":
                with db.connection(label="calendar.sync.state") as conn:
                    rep.update(_failed(conn, row, settings, now, NeedsReauth(code=h.code or "needs_reauth")))
                return rep
            pulled: dict[str, tuple[Any, bool]] = {}
            for b, token in bindings:
                if _pulls(b, settings):
                    pulled[b.id] = _fetch_pull(ad, info, b, token, rep)
                    if not renew():
                        rep["skipped"] = "lease_lost"
                        return rep
                    with db.connection(mode="read", label="calendar.sync.state") as c:
                        why = halted(c)
                    if why is not None:
                        return stop(why)  # CU3-13: paused while the pull was on its way - nothing of it is applied
        except SyncError as err:
            with db.connection(label="calendar.sync.state") as conn:
                rep.update(_fail_audit(conn, row, settings, now, err))
            return rep
        plans: list[tuple[Binding, list[dict[str, Any]]]] = []
        with db.connection(label="calendar.sync.apply") as conn:
            if not renew_lease(conn, cid, holder, at()):
                rep["skipped"] = "lease_lost"
                return rep
            why = halted(conn)
            if why is not None:
                rep["skipped"], rep["state"] = why, _state_now(conn, cid)  # CU3-13
                return rep
            for b, _token_ in bindings:
                if conn.execute("SELECT 1 FROM cal_sync_bindings WHERE id = ?", (b.id,)).fetchone() is None:
                    continue  # unbound while the pull was on its way
                if b.id in pulled:
                    _apply_pull(conn, data_dir, settings, row, b, *pulled[b.id], now, rep, ad)
                if _pushes(b, info):
                    plans.append((b, _plan_push(conn, b)))
                rep["bindings"] += 1
        done: list[tuple[Binding, dict[str, Any], Any]] = []
        failure: SyncError | None = None
        lost = False
        halt: str | None = None
        renewed = MONO()
        watch = _RefusalWatch()
        for b, ops in plans:
            for op in ops:
                if MONO() - renewed >= RENEW_AFTER_S:
                    if not renew():
                        lost = True
                        break
                    renewed = MONO()
                with db.connection(mode="read", label="calendar.sync.state") as c:
                    halt = halted(c)  # CU3-13: a pause between two pushes stops the rest
                if halt is not None:
                    break
                try:
                    res = _exec(ad, info, b, op)
                    done.append((b, op, res))
                    watch.see(res)
                except SyncError as err:
                    failure = err
                    if watch.tripped:
                        done = [d for d in done if not isinstance(d[2], Refused)]  # R6RB-08: the calendar's refusal, not the entries'
                    break
            if failure is not None or lost or halt is not None:
                break
        with db.connection(label="calendar.sync.finish") as conn:
            for b, op, res in done:  # what went out is always recorded (a later run must not send it twice)
                if conn.execute("SELECT 1 FROM cal_sync_bindings WHERE id = ?", (b.id,)).fetchone() is not None:
                    _apply_push(conn, b, op, res, now, rep)
            if halt is not None:
                rep["skipped"], rep["state"] = halt, _state_now(conn, cid)  # the owner's state stays
            elif lost:
                rep["skipped"] = "lease_lost"  # the run that holds the lease now writes the state
            elif failure is not None:
                rep.update(_fail_audit(conn, row, settings, now, failure))
            else:
                rep["state"] = "ok" if _ok(conn, row, settings, now) else _state_now(conn, cid)
        return rep
    finally:
        with db.connection(label="calendar.sync.lease") as conn:
            release_lease(conn, cid, holder)


def _due(conn: sqlite3.Connection, now: dt.datetime) -> list[str]:
    return [r["id"] for r in conn.execute("SELECT id FROM cal_connections WHERE state IN ('ok','error') AND (next_sync_at IS NULL OR next_sync_at <= ?) "
                                          "AND EXISTS (SELECT 1 FROM cal_sync_bindings b WHERE b.connection_id = cal_connections.id) ORDER BY id", (model.iso(now),)).fetchall()]


def run_due(conn: sqlite3.Connection, data_dir: Path, settings: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    """The scheduler step inside one transaction (kept for the contract tests): every connection whose time has come and that has at least one binding."""
    out: dict[str, Any] = {}
    if not settings["enabled"] or not settings["sync_enabled"]:
        return out
    for cid in _due(conn, now):
        try:
            out[cid] = sync_connection(conn, data_dir, settings, cid, now)
        except Exception:  # noqa: BLE001 - one connection never stops the others
            log.warning("calendar sync failed for %s", cid, exc_info=True)
    return out


def run_due_db(db: Any, data_dir: Path, now: dt.datetime) -> dict[str, Any]:
    """The scheduler step of the sync tick: the due list from a read, then each connection through run_connection (no lock over the network)."""
    with db.connection(mode="read", label="calendar.sync.due") as conn:
        settings = model.read_settings(conn)
        if not settings["enabled"] or not settings["sync_enabled"]:
            return {}
        due = _due(conn, now)
    out: dict[str, Any] = {}
    for cid in due:
        try:
            out[cid] = run_connection(db, data_dir, cid, now)
        except Exception:  # noqa: BLE001 - one connection never stops the others
            log.warning("calendar sync failed for %s", cid, exc_info=True)
    return out


# ---------------------------------------------------------------- one binding

def _pulls(b: Binding, settings: dict[str, Any]) -> bool:
    return b.direction in ("import", "two_way") and bool(settings["sync_accept_external"])


def _pushes(b: Binding, info: ConnectionInfo) -> bool:
    return b.direction in ("export", "two_way") and info.scope == "read_write"


def _token(data_dir: Path, brow: sqlite3.Row) -> str | None:
    return connection_store.open_calendar_sync(data_dir, brow["id"], "token", brow["sync_token_sealed"]) if brow["sync_token_sealed"] else None


def _fetch_pull(ad: SyncAdapter, info: ConnectionInfo, b: Binding, token: str | None, rep: dict[str, Any]) -> tuple[Any, bool]:
    """The network half of a pull: (PullResult, full listing?)."""
    res = ad.pull(info, b, token)
    if res.full_resync_required:  # 410: the window is read again from scratch
        rep["resync"] += 1
        token = None
        res = ad.pull(info, b, None)
        if res.full_resync_required:
            raise SyncError("the provider keeps refusing a full pull", code="resync_failed")
    return res, token is None


def _apply_pull(conn: sqlite3.Connection, data_dir: Path, settings: dict[str, Any], crow: sqlite3.Row, b: Binding, res: Any, full: bool,
                now: dt.datetime, rep: dict[str, Any], ad: SyncAdapter | None = None) -> None:
    seen: set[str] = set()
    relist = False
    bst = _bstate(conn, b.id)
    cal = conn.execute("SELECT * FROM cal_calendars WHERE id = ?", (b.calendar_id,)).fetchone()

    def single(row: sqlite3.Row) -> bool:  # CU3-02: this Arx series is ONE plain event at the provider
        return _sent_as_one_event(ad, b, row)

    for ch in res.changes:
        rep["pulled"] += 1
        if ch.series_uid and _mapped(conn, b, ch.series_uid):
            seen.add(ch.series_uid)  # CU2-02: an instance of a series we know proves the series is there
        if isinstance(ch, ExtDeletion) or ch.status == "cancelled":
            if ch.series_uid and ch.series_uid != ch.ext_uid and _mapped(conn, b, ch.series_uid):
                continue  # CU2-02: ONE occurrence removed outside Arx; the series stays (occurrence edits outside: contract 12.4 note)
            if not full and not ch.series_uid and not _mapped(conn, b, ch.ext_uid):
                if bst["ours"].pop(ch.ext_uid, None) is None and _holds_series(conn, b):
                    relist = True  # CU3-11: an unknown removed item may be an occurrence of our series (Graph names no series): list it whole
                # CU4-13: else it is the echo of a deletion Arx itself sent - never a reason to list again
            _external_delete(conn, settings, crow, b, ch.ext_uid, now, rep, single)
            continue
        seen.add(ch.ext_uid)
        _external_upsert(conn, settings, crow, cal, b, ch, now, rep)
        if ch.series_uid and _mapped(conn, b, ch.series_uid):
            seen.add(ch.series_uid)  # CU3-01: the series was (re-)linked by this very instance - it is listed, never "gone"
    if full:  # a full listing carries no deletions: whatever we mapped and the provider no longer lists is gone - inside the listed window only
        window = getattr(res, "window", None)
        for m in conn.execute("SELECT ext_uid, event_id FROM cal_sync_map WHERE binding_id = ?", (b.id,)).fetchall():
            if m["ext_uid"] not in seen and _inside_listing(conn, settings, m["event_id"], window, now, single):
                _external_delete(conn, settings, crow, b, m["ext_uid"], now, rep, single)
    refresh_flags(conn, settings, b.calendar_id, now)
    warns = sorted({str(w)[:120] for w in (getattr(res, "warnings", ()) or ())})[:20]
    if warns:  # CU3-05: what the listing could not read exactly is said, never guessed silently
        rep["warnings"] = sorted({*rep.get("warnings", []), *warns})
        last = _at(bst.get("warned_at"))
        if warns != bst.get("warned") or last is None or now - last >= WARN_REPEAT:  # CU4-14: audited when the set changes, else once a day
            log.warning("calendar sync %s: %s", b.id, ", ".join(warns))
            audit(conn, actor=None, action="calendar.sync.warning", decision="allowed", resource_type="calendar_binding", resource_id=b.id,
                  reason=warns[0].split(":", 1)[0], details={"warnings": warns})
            bst["warned"], bst["warned_at"] = warns, model.iso(now)
    elif bst.get("warned"):
        bst["warned"], bst["warned_at"] = [], None  # read cleanly again: a returning warning is audited at once
    # CU4-13: a full listing is asked for at most once per RELIST_GAP; one wanted sooner waits (`relist_pending`) - never forgotten
    drop_token = False
    if full:
        bst["relist_pending"] = False  # this listing is whole already
    elif relist or bst.get("relist_pending"):
        last = _at(bst.get("relist_at"))
        if last is None or now - last >= RELIST_GAP:
            drop_token = True
            bst["relist_at"], bst["relist_pending"] = model.iso(now), False
            rep["relist_next"] = rep.get("relist_next", 0) + 1
        else:
            bst["relist_pending"] = True
            rep["relist_deferred"] = rep.get("relist_deferred", 0) + 1
    _bstate_put(conn, b.id, bst, now)
    sealed = connection_store.seal_calendar_sync(data_dir, b.id, "token", res.next_token) if res.next_token and not drop_token else None
    conn.execute("UPDATE cal_sync_bindings SET sync_token_sealed = ? WHERE id = ?", (sealed, b.id))


def _bstate_key(bid: str) -> str:
    return f"calendar.sync.binding.{bid}.state"


def _at(text: Any) -> dt.datetime | None:
    try:
        return model.parse_utc(text, "at") if isinstance(text, str) and text else None
    except Exception:  # noqa: BLE001 - a damaged stamp is "never"
        return None


def _bstate(conn: sqlite3.Connection, bid: str) -> dict[str, Any]:
    """FIX-CAL3-2571 (CU4-13 / CU4-14): small per-binding sync memory in `settings`: `ours` (provider ids Arx deleted itself, so their
    removal echo is not "unknown"), `relist_at` / `relist_pending` (the full-listing bound), `warned` / `warned_at` (the warning dedupe)."""
    r = conn.execute("SELECT value FROM settings WHERE key = ?", (_bstate_key(bid),)).fetchone()
    try:
        doc = json.loads(r[0]) if r is not None and r[0] else {}
    except ValueError:
        doc = {}
    if not isinstance(doc, dict):
        doc = {}
    if not isinstance(doc.get("ours"), dict):
        doc["ours"] = {}
    return doc


def _bstate_put(conn: sqlite3.Connection, bid: str, doc: dict[str, Any], now: dt.datetime) -> None:
    cut = now - OURS_KEEP
    ours = {u: t for u, t in doc.get("ours", {}).items() if (_at(t) or cut) > cut}
    doc["ours"] = dict(sorted(ours.items(), key=lambda kv: kv[1])[-OURS_MAX:])
    conn.execute("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                 (_bstate_key(bid), json.dumps(doc, separators=(",", ":"), sort_keys=True)))


def _mapped(conn: sqlite3.Connection, b: Binding, ext_uid: str) -> bool:
    return conn.execute("SELECT 1 FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ext_uid)).fetchone() is not None


def _holds_series(conn: sqlite3.Connection, b: Binding) -> bool:
    """CU3-11: the binding links at least one live Arx series (only then can an unknown removed item be one of its occurrences)."""
    gone = ",".join("?" * len(GONE_STATES))
    return conn.execute("SELECT 1 FROM cal_sync_map m JOIN cal_events e ON e.id = m.event_id WHERE m.binding_id = ? AND m.origin = 'arx' "
                        f"AND e.rrule IS NOT NULL AND e.rrule <> '' AND e.override_of IS NULL AND e.state NOT IN ({gone}) LIMIT 1",
                        (b.id, *GONE_STATES)).fetchone() is not None


def _sent_as_one_event(ad: SyncAdapter | None, b: Binding, row: sqlite3.Row) -> bool:
    """CU3-02: True when this Arx series goes out as its FIRST INSTANCE only (the adapter has no pattern for its rule - Graph and
    "the first Tuesday of the month"). An adapter without `sends_series` sends every rule as a series (Google, the reference fake).
    A check that cannot be completed counts as "one event" - the side that never cancels a series."""
    if not row["rrule"] or row["override_of"] or ad is None:
        return False
    check = getattr(ad, "sends_series", None)
    if check is None:
        return False
    try:
        return not check(map_out(row, b.calendar_name, b.detail))
    except Exception:  # noqa: BLE001 - see the docstring
        return True


def _inside_listing(conn: sqlite3.Connection, settings: dict[str, Any], event_id: str, window: tuple[dt.datetime | None, dt.datetime | None] | None,
                    now: dt.datetime, single: Callable[[sqlite3.Row], bool] | None = None) -> bool:
    """CU2-01: may a full listing that did NOT list this entry be read as "deleted outside Arx"? Only when the provider listed everything
    (no window) or the entry overlaps the listed window by more than WINDOW_MARGIN on each side. A past booking older than the window,
    or one beyond its end, is simply not in the listing: it is left alone (never cancelled, its rooms never released).
    CU3-02: a series that is one plain event at the provider (`single`) is judged by that event - its first instance - alone."""
    if window is None:
        return True
    row = conn.execute("SELECT * FROM cal_events WHERE id = ?", (event_id,)).fetchone()
    if row is None:
        return True  # the Arx side is gone already: forgetting the link changes nothing
    lo = window[0] + WINDOW_MARGIN if window[0] is not None else dt.datetime(1970, 1, 1, tzinfo=dt.timezone.utc)
    hi = window[1] - WINDOW_MARGIN if window[1] is not None else None
    if hi is not None and hi <= lo:
        return False
    if row["rrule"] and not row["override_of"] and not (single is not None and single(row)):
        # a series: listed as its instances, so it is "gone" only if one of its occurrences falls inside the window
        far = hi if hi is not None else max(lo, now) + dt.timedelta(days=settings["series_horizon_days"])
        try:
            spans = [(o.start_utc, o.end_utc) for o in occ.event_occurrences(conn, row, settings, now, window=(lo, far))]
        except Exception:  # noqa: BLE001 - an expansion that cannot be completed never cancels anything
            return False
    else:
        spans = [(model.parse_utc(row["starts_at"], "s"), model.parse_utc(row["ends_at"], "e"))]
    return any(e > lo and (hi is None or s < hi) for s, e in spans)


def _filtered(ev: ExtEvent, detail: str) -> tuple[str, str]:
    """How much of an inbound event is stored: busy -> a bare block; titles -> title; details -> title and notes."""
    if detail == "busy":
        return BUSY_TITLE, ""
    title = "".join(c for c in (ev.title or "") if ord(c) >= 32).strip()[:120] or UNTITLED
    notes = "".join(c for c in (ev.notes or "") if ord(c) >= 32 or c in "\n\t")[:2000] if detail == "details" else ""
    return title, notes


def _local(utc: dt.datetime, tz: str) -> str:
    return utc.astimezone(ZoneInfo(tz)).strftime(LOCAL_FMT)


def _external_upsert(conn: sqlite3.Connection, settings: dict[str, Any], crow: sqlite3.Row, cal: sqlite3.Row, b: Binding, ev: ExtEvent, now: dt.datetime, rep: dict[str, Any]) -> None:
    stamp = model.iso(now)
    if _not_busy(conn, settings, crow, b, ev, now, rep):
        return  # CAL-BILL-2580 (CU4-07): free / declined / working-location: never a busy block in Arx
    if ev.series_uid:  # CU2-02: one instance of a provider series
        if _mapped(conn, b, ev.series_uid):
            rep["echo"] += 1  # the series row is the link; occurrence edits made outside Arx are a later refinement (contract 12.4 note)
            return
        own = conn.execute("SELECT id, revision FROM cal_events WHERE id = ? AND calendar_id = ?", (ev.arx_id, b.calendar_id)).fetchone() if ev.arx_id else None
        if own is not None:
            # our series without its series row (binding recreated), or a row 2.56 overwrote with one instance's id: the row points at the
            # series again; a push still owed (another revision) stays owed
            link = conn.execute("SELECT ext_uid FROM cal_sync_map WHERE binding_id = ? AND event_id = ?", (b.id, own["id"])).fetchone()
            if link is not None and not link["ext_uid"].startswith(f"{ev.series_uid}_"):
                rep["echo"] += 1  # CU3-12: linked to another provider id already (a second copy of the series): the known link is kept
                return
            conn.execute("INSERT INTO cal_sync_map(event_id, binding_id, ext_uid, ext_etag, last_pushed_revision, last_pulled_at, origin) VALUES (?,?,?,?,?,?, 'arx') "
                         "ON CONFLICT(event_id, binding_id) DO UPDATE SET ext_uid = excluded.ext_uid, ext_etag = COALESCE(cal_sync_map.ext_etag, excluded.ext_etag), "
                         "last_pulled_at = excluded.last_pulled_at",
                         (own["id"], b.id, ev.series_uid, ev.etag, own["revision"], stamp))
            rep["echo"] += 1
            return
    m = conn.execute("SELECT * FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ev.ext_uid)).fetchone()
    if m is None and ev.arx_id:  # our marker without a map row (binding recreated): re-link instead of duplicating
        own = conn.execute("SELECT id, revision FROM cal_events WHERE id = ? AND calendar_id = ?", (ev.arx_id, b.calendar_id)).fetchone()
        if own is not None:
            linked = conn.execute("SELECT 1 FROM cal_sync_map WHERE binding_id = ? AND event_id = ?", (b.id, own["id"])).fetchone()
            if linked is None:
                conn.execute("INSERT INTO cal_sync_map(event_id, binding_id, ext_uid, ext_etag, last_pushed_revision, last_pulled_at, origin) VALUES (?,?,?,?,?,?, 'arx')",
                             (own["id"], b.id, ev.ext_uid, ev.etag, own["revision"], stamp))
            # else CU2-02: the entry is linked already (a second copy at the provider): the link we know is kept, never replaced
            rep["echo"] += 1
            return
    if ev.end <= ev.start:
        return
    if m is not None and m["ext_etag"] == ev.etag:
        rep["echo"] += 1  # loop prevention: this is the state we already know (our own push, or an unchanged event)
        return
    row = conn.execute("SELECT * FROM cal_events WHERE id = ?", (m["event_id"],)).fetchone() if m is not None else None
    if m is not None and row is None:  # the Arx side is gone: forget the link, treat the event as new
        conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ev.ext_uid))
        m = None
    tz = ev.tz or cal["tz"]
    title, notes = _filtered(ev, b.detail)
    if m is None:
        m, row = _relink_import(conn, crow, b, ev, stamp)  # CAL-BILL-2580 (CU4-01): the copy a former binding left behind
        if m is None and row is not None:
            rep["echo"] += 1  # cancelled in Arx while it was not synchronised: it stays cancelled, no second copy, nothing removed outside
            return
    if m is None:
        eid = new_id("evt")
        owner = crow["owner_user_id"]
        _insert_event(conn, {
            "id": eid, "calendar_id": b.calendar_id, "kind": "external", "title": title, "notes": notes, "starts_at": model.iso(ev.start), "ends_at": model.iso(ev.end),
            "all_day": int(ev.all_day), "tz": tz, "local_start": _local(ev.start, tz), "local_end": _local(ev.end, tz), "rrule": None, "series_until": model.iso(ev.end),
            "exdates_json": "[]", "holiday_skip": 0, "state": "confirmed", "contested": 0, "organizer_user_id": owner, "on_behalf_kind": "self", "on_behalf_label": "מיומן חיצוני",
            "equipment_req_json": "[]", "source": SOURCE_OF.get(crow["provider"], "arx"), "source_ref": ev.ext_uid, "automation_hold": 0,
            "created_by": owner, "created_at": stamp, "updated_by": owner, "updated_at": stamp,
        })
        conn.execute("INSERT INTO cal_sync_map(event_id, binding_id, ext_uid, ext_etag, last_pushed_revision, last_pulled_at, origin) VALUES (?,?,?,?,1,?, 'external')",
                     (eid, b.id, ev.ext_uid, ev.etag, stamp))
        rep["created"] += 1
        occ.rebuild(conn, eid, settings, now)
        _flag_collisions(conn, settings, cal, eid, now, rep)
        return
    # a mapped event changed outside Arx
    if row["state"] in GONE_STATES and m["origin"] == "external" and b.direction != "two_way":
        return  # an imported entry cancelled in Arx stays cancelled
    if row["rrule"] or row["override_of"]:
        return  # series edits from outside are a later refinement (the note in contract 12.4)
    cols: dict[str, Any] = {"starts_at": model.iso(ev.start), "ends_at": model.iso(ev.end), "all_day": int(ev.all_day), "local_start": _local(ev.start, row["tz"]),
                            "local_end": _local(ev.end, row["tz"]), "series_until": model.iso(ev.end)}
    if m["origin"] == "external":
        cols.update(title=title, notes=notes)
    elif b.detail == "details":  # an Arx entry published with its details: the provider's wording is accepted too
        cols.update(title=title, notes=notes)
    if row["state"] in GONE_STATES:
        cols["state"] = "confirmed"  # the provider shows it again: accepted
    _touch(conn, row["id"], crow["owner_user_id"], stamp, **cols)
    rev = conn.execute("SELECT revision FROM cal_events WHERE id = ?", (row["id"],)).fetchone()[0]
    conn.execute("UPDATE cal_sync_map SET ext_etag = ?, last_pushed_revision = ?, last_pulled_at = ? WHERE binding_id = ? AND ext_uid = ?", (ev.etag, rev, stamp, b.id, ev.ext_uid))
    if row["sync_flag"] == "deleted_external":
        conn.execute("UPDATE cal_events SET sync_flag = NULL WHERE id = ?", (row["id"],))
    rep["updated"] += 1
    occ.rebuild(conn, row["id"], settings, now)
    _flag_collisions(conn, settings, cal, row["id"], now, rep)


def _not_busy(conn: sqlite3.Connection, settings: dict[str, Any], crow: sqlite3.Row, b: Binding, ev: ExtEvent, now: dt.datetime, rep: dict[str, Any]) -> bool:
    """CAL-BILL-2580 (CU4-07): an outside entry that occupies no time (free, declined, a working-location entry ...) is not imported;
    one imported earlier is removed again (it was a busy block that never was). True = handled here. Arx's own entries (the marker,
    a linked series, a map row of origin `arx`) are never touched this way: Arx keeps what Arx booked."""
    if getattr(ev, "busy", True) or ev.arx_id or (ev.series_uid and _mapped(conn, b, ev.series_uid)):
        return False
    m = conn.execute("SELECT origin FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ev.ext_uid)).fetchone()
    if m is not None and m["origin"] != "external":
        return False
    rep["not_busy"] = rep.get("not_busy", 0) + 1
    if m is not None:
        _external_delete(conn, settings, crow, b, ev.ext_uid, now, rep, reason="not_busy")  # R6RB-04: the audit row says why
    return True


def _relink_import(conn: sqlite3.Connection, crow: sqlite3.Row, b: Binding, ev: ExtEvent, stamp: str) -> tuple[sqlite3.Row | None, sqlite3.Row | None]:
    """CAL-BILL-2580 (CU4-01, owner decision a): an imported entry stays in Arx when its binding goes (unbind, a removed connection),
    marked `sync_flag = 'unsynced'`. Binding the same external calendar again re-links it by the provider's id (`source_ref`) instead
    of importing it a second time. (map row, event row): both None = nothing to re-link; (None, row) = the copy left behind was
    cancelled in Arx meanwhile - it stays cancelled and nothing is imported again; (map row, row) = re-linked, the caller applies the
    provider's current version (no etag yet, so it counts as changed)."""
    source = SOURCE_OF.get(crow["provider"], "arx")
    gone = ",".join("?" * len(GONE_STATES))
    row = conn.execute(f"SELECT * FROM cal_events e WHERE e.calendar_id = ? AND e.kind = 'external' AND e.source = ? AND e.source_ref = ? AND e.override_of IS NULL "
                       "AND NOT EXISTS (SELECT 1 FROM cal_sync_map m WHERE m.binding_id = ? AND m.event_id = e.id) "
                       f"ORDER BY CASE WHEN e.state IN ({gone}) THEN 1 ELSE 0 END, e.created_at, e.id LIMIT 1",
                       (b.calendar_id, source, ev.ext_uid, b.id, *GONE_STATES)).fetchone()
    if row is None:
        return None, None
    if row["state"] in GONE_STATES:
        return None, row
    conn.execute("INSERT INTO cal_sync_map(event_id, binding_id, ext_uid, ext_etag, last_pushed_revision, last_pulled_at, origin) VALUES (?,?,?,NULL,?,?, 'external')",
                 (row["id"], b.id, ev.ext_uid, row["revision"], stamp))
    if row["sync_flag"] == "unsynced":
        conn.execute("UPDATE cal_events SET sync_flag = NULL WHERE id = ?", (row["id"],))
    m = conn.execute("SELECT * FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ev.ext_uid)).fetchone()
    return m, conn.execute("SELECT * FROM cal_events WHERE id = ?", (row["id"],)).fetchone()


def _external_delete(conn: sqlite3.Connection, settings: dict[str, Any], crow: sqlite3.Row, b: Binding, ext_uid: str, now: dt.datetime, rep: dict[str, Any],
                     single: Callable[[sqlite3.Row], bool] | None = None, *, reason: str | None = None) -> None:
    m = conn.execute("SELECT * FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ext_uid)).fetchone()
    if m is None:
        return
    row = conn.execute("SELECT * FROM cal_events WHERE id = ?", (m["event_id"],)).fetchone()
    stamp = model.iso(now)
    if row is None or row["state"] in GONE_STATES:
        conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ext_uid))
        return
    # CU3-02: the provider's event is only the stand-in first instance of an Arx series: it is never a reason to cancel the series
    if m["origin"] == "arx" and (settings["sync_external_delete"] == "flag" or (single is not None and single(row))):
        conn.execute("UPDATE cal_events SET sync_flag = 'deleted_external' WHERE id = ?", (row["id"],))
        conn.execute("UPDATE cal_sync_map SET ext_etag = NULL WHERE binding_id = ? AND ext_uid = ?", (b.id, ext_uid))
        rep["flagged"] += 1
        audit(conn, actor=None, action="calendar.sync.flag", decision="allowed", resource_type="calendar_event", resource_id=row["id"], details={"flag": "deleted_external"})
        return
    _touch(conn, row["id"], crow["owner_user_id"], stamp, state="cancelled")
    conn.execute("UPDATE cal_event_rooms SET state = 'cancelled' WHERE event_id = ? AND state IN ('pending','confirmed')", (row["id"],))
    for (oid,) in conn.execute("SELECT id FROM cal_events WHERE override_of = ? AND state IN ('pending','confirmed','displaced')", (row["id"],)).fetchall():
        _touch(conn, oid, crow["owner_user_id"], stamp, state="cancelled")
        occ.rebuild(conn, oid, settings, now)
    occ.rebuild(conn, row["id"], settings, now)
    conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, ext_uid))
    rep["cancelled"] += 1
    audit(conn, actor=None, action="calendar.sync.cancel", decision="allowed", resource_type="calendar_event", resource_id=row["id"], reason=reason,
          details={"origin": m["origin"]})


# ---------------------------------------------------------------- collisions (C9: keep BOTH and flag)

def _collisions(conn: sqlite3.Connection, settings: dict[str, Any], cal: sqlite3.Row, eid: str, now: dt.datetime) -> list[dict[str, Any]]:
    row = conn.execute("SELECT * FROM cal_events WHERE id = ?", (eid,)).fetchone()
    if row is None or row["state"] != "confirmed":
        return []
    spans = [(o.start_utc, o.end_utc) for o in occ.event_occurrences(conn, row, settings, now)]
    return occ.blockers(conn, cal, spans, settings, exclude=occ.family(conn, eid), states=("confirmed",))


def _flag_collisions(conn: sqlite3.Connection, settings: dict[str, Any], cal: sqlite3.Row, eid: str, now: dt.datetime, rep: dict[str, Any]) -> None:
    found = _collisions(conn, settings, cal, eid, now)
    if not found:
        return
    ids = {eid} | {c["event_id"] for c in found}
    for i in ids:
        conn.execute("UPDATE cal_events SET sync_flag = 'conflict' WHERE id = ?", (i,))
    rep["flagged"] += len(ids)
    audit(conn, actor=None, action="calendar.sync.flag", decision="allowed", resource_type="calendar_event", resource_id=eid, details={"flag": "conflict", "with": len(ids) - 1})


def refresh_flags(conn: sqlite3.Connection, settings: dict[str, Any], calendar_id: str, now: dt.datetime) -> int:
    """Clears `conflict` flags that no longer have a collision behind them (an edit moved one side away). Returns the number cleared."""
    cal = conn.execute("SELECT * FROM cal_calendars WHERE id = ?", (calendar_id,)).fetchone()
    cleared = 0
    for r in conn.execute("SELECT id FROM cal_events WHERE calendar_id = ? AND sync_flag = 'conflict'", (calendar_id,)).fetchall():
        if not _collisions(conn, settings, cal, r["id"], now):
            conn.execute("UPDATE cal_events SET sync_flag = NULL WHERE id = ?", (r["id"],))
            cleared += 1
    return cleared


# ---------------------------------------------------------------- push

def _plan_push(conn: sqlite3.Connection, b: Binding) -> list[dict[str, Any]]:
    """What has to go out for one binding: `push` (an Arx entry new or changed since its last push) and `delete` (an entry gone in Arx)."""
    ops: list[dict[str, Any]] = []
    for ev in conn.execute("SELECT * FROM cal_events WHERE calendar_id = ? AND override_of IS NULL ORDER BY id", (b.calendar_id,)).fetchall():
        if _refused_as_is(ev, b):
            continue  # CU4-02: the provider refused exactly this version for good - sent again once it changes (or an administrator keeps it)
        m = conn.execute("SELECT * FROM cal_sync_map WHERE binding_id = ? AND event_id = ?", (b.id, ev["id"])).fetchone()
        origin = m["origin"] if m is not None else ("external" if ev["kind"] == "external" else "arx")
        live = ev["state"] == "confirmed" and ev["sync_flag"] != "deleted_external"
        if live and origin == "arx":
            if m is None or m["last_pushed_revision"] != ev["revision"]:
                ops.append({"op": "push", "event_id": ev["id"], "revision": ev["revision"], "out": map_out(ev, b.calendar_name, b.detail),
                            "ext_uid": m["ext_uid"] if m is not None else None, "etag": m["ext_etag"] if m is not None else None})
        elif m is not None and ev["state"] in (*GONE_STATES, "displaced") and m["ext_etag"] is not None and (origin == "arx" or b.direction == "two_way"):
            ops.append({"op": "delete", "event_id": ev["id"], "ext_uid": m["ext_uid"], "etag": m["ext_etag"]})
    return ops


EVENT_REFUSALS = ("provider_error", "provider_answer_unreadable")  # CU4-02: a 4xx about THIS entry (bad request, conflict ...); auth / rate / quota / 403 / 5xx stop the run
# R6RB-08: `provider_answer_unreadable` = a create the provider accepted but answered without an id. Isolated on the entry with its own
# reason (the copy may already exist outside - the operator looks before "keep"); never a connection failure, whose retry would post it
# again on every run.
# CAL-BILL-FIX6-2580 (R6RB-01): the visible marks of a refusal. `push_failed`: a live entry the provider would not publish;
# `delete_failed`: an entry gone in Arx (cancelled / rejected / ... / displaced) whose outside copy the provider would not remove - the
# outside calendar still shows it. Both are listed for a decision and never sent again as they are (no retry loop of their own).
REFUSAL_FLAGS = ("push_failed", "delete_failed")
# CAL-BILL-FIX6-2580 (R6RB-08): this many refusals with the same code in one run and nothing accepted = the calendar or the request is
# refused, not the entries - the run fails as a connection failure (the old visible state and back-off) and no entry is marked.
REFUSALS_STOP = 5


@dataclass(frozen=True)
class Refused:
    """CU4-02: the provider refused one entry for good. Recorded on the entry; the run goes on with the next one."""

    code: str


class _RefusalWatch:
    """R6RB-08: counts the refusals of one run. `see(res)` raises SyncError(code) once REFUSALS_STOP refusals of one code came back
    and nothing was accepted in this run."""

    def __init__(self) -> None:
        self.accepted = 0
        self.refused: dict[str, int] = {}
        self.tripped = False

    def see(self, res: Any) -> None:
        if not isinstance(res, Refused):
            self.accepted += 1
            return
        n = self.refused[res.code] = self.refused.get(res.code, 0) + 1
        if res.code == "provider_error" and not self.accepted and n >= REFUSALS_STOP:  # never for an accepted-without-id create
            self.tripped = True
            raise SyncError(f"{n} entries refused with {res.code}", code=res.code)


def _exec(ad: SyncAdapter, info: ConnectionInfo, b: Binding, op: dict[str, Any]) -> Any:
    try:
        if op["op"] == "push":
            return ad.push(info, b, op["out"], op["ext_uid"], op["etag"])
        ad.delete(info, b, op["ext_uid"], op["etag"])
        return None
    except (NeedsReauth, RateLimited):
        raise
    except SyncError as err:
        if err.code in EVENT_REFUSALS:
            return Refused(err.code)  # CU4-02: isolated - never blocks the entries planned after it
        raise


def _refusal(ev: sqlite3.Row) -> dict[str, Any] | None:
    try:
        raw = ev["sync_error"]
    except (IndexError, KeyError):  # a database before migration 0229
        return None
    try:
        d = json.loads(raw) if raw else None
    except ValueError:
        return None
    return d if isinstance(d, dict) else None


def refusal_code(ev: sqlite3.Row) -> str | None:
    """CU4-02: the provider's short answer to the refused push of this entry (the flagged list shows it), else None."""
    d = _refusal(ev)
    return str(d.get("code") or "")[:40] or None if d is not None else None


def _refusal_of(conn: sqlite3.Connection, event_id: str) -> dict[str, Any] | None:
    ev = conn.execute("SELECT * FROM cal_events WHERE id = ?", (event_id,)).fetchone()
    return _refusal(ev) if ev is not None else None


def _refused_as_is(ev: sqlite3.Row, b: Binding) -> bool:
    """R6RB-06: skipped only while the entry is VISIBLY flagged (push_failed / delete_failed, or a conflict that came on top): a refusal
    record whose flag was cleared or rewritten by something else is tried once more instead of being skipped with no mark anywhere."""
    d = _refusal(ev)
    return d is not None and ev["sync_flag"] is not None and d.get("binding_id") == b.id and d.get("revision") == ev["revision"]


def _mark_refused(conn: sqlite3.Connection, b: Binding, op: dict[str, Any], res: Refused, now: dt.datetime, rep: dict[str, Any]) -> None:
    ev = conn.execute("SELECT * FROM cal_events WHERE id = ?", (op["event_id"],)).fetchone()
    if ev is None:
        return
    rep["refused"] = rep.get("refused", 0) + 1
    detail = {"code": res.code, "binding_id": b.id, "revision": op.get("revision", ev["revision"]), "op": op["op"], "at": model.iso(now)}
    if op["op"] == "delete":
        flag = "delete_failed"  # R6RB-01: the entry is gone in Arx, its outside copy is not - shown in the list, kept for the operator
    else:
        flag = "conflict" if ev["sync_flag"] == "conflict" else "push_failed"  # R6RB-06: a conflict is never downgraded (both stay visible)
    first = _refusal(ev) is None or ev["sync_flag"] != flag
    conn.execute("UPDATE cal_events SET sync_flag = ?, sync_error = ? WHERE id = ?", (flag, json.dumps(detail, separators=(",", ":")), ev["id"]))
    if first:
        audit(conn, actor=None, action="calendar.sync.flag", decision="denied", resource_type="calendar_event", resource_id=ev["id"], reason=res.code,
              details={"flag": flag, "op": op["op"], "binding_id": b.id})


def _apply_push(conn: sqlite3.Connection, b: Binding, op: dict[str, Any], res: Any, now: dt.datetime, rep: dict[str, Any]) -> None:
    if isinstance(res, Refused):
        _mark_refused(conn, b, op, res, now, rep)
        return
    if _refusal_of(conn, op["event_id"]) is not None:  # CU4-02: accepted now - the earlier refusal is gone
        conn.execute("UPDATE cal_events SET sync_error = NULL, sync_flag = CASE WHEN sync_flag IN ('push_failed','delete_failed') THEN NULL ELSE sync_flag END WHERE id = ?",
                     (op["event_id"],))
    if op["op"] == "push":
        if conn.execute("SELECT 1 FROM cal_events WHERE id = ?", (op["event_id"],)).fetchone() is None:
            return
        conn.execute("INSERT INTO cal_sync_map(event_id, binding_id, ext_uid, ext_etag, last_pushed_revision, last_pulled_at, origin) VALUES (?,?,?,?,?,?, 'arx') "
                     "ON CONFLICT(event_id, binding_id) DO UPDATE SET ext_uid = excluded.ext_uid, ext_etag = excluded.ext_etag, last_pushed_revision = excluded.last_pushed_revision",
                     (op["event_id"], b.id, res.ext_uid, res.etag, op["revision"], model.iso(now)))
        rep["pushed"] += 1
    else:
        conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ? AND ext_uid = ?", (b.id, op["ext_uid"]))
        rep["deleted_out"] += 1
        bst = _bstate(conn, b.id)  # CU4-13: the provider will report this id removed - that echo is ours, not an unknown deletion
        bst["ours"][op["ext_uid"]] = model.iso(now)
        _bstate_put(conn, b.id, bst, now)


# ---------------------------------------------------------------- a human decision on a flagged entry

def resolve_flag(conn: sqlite3.Connection, settings: dict[str, Any], row: sqlite3.Row, resolution: str, actor: str, now: dt.datetime) -> None:
    """`keep`: the flag is cleared and both entries stay (an Arx entry deleted outside is re-published on the next sync; a refused one is
    tried once more on the next sync). `cancel`: the entry is cancelled in Arx (and removed at the provider on the next sync).
    R6RB-01, `delete_failed` (the entry is already gone in Arx): `keep` = send the delete once more on the next sync; `cancel` = stop
    trying - Arx forgets the outside copy (its map row goes), which the operator removes in the outside calendar by hand."""
    stamp = model.iso(now)
    if row["sync_flag"] == "delete_failed":
        conn.execute("UPDATE cal_events SET sync_flag = NULL, sync_error = NULL WHERE id = ?", (row["id"],))
        if resolution == "cancel":
            conn.execute("DELETE FROM cal_sync_map WHERE event_id = ?", (row["id"],))
        return
    if resolution == "cancel":
        _touch(conn, row["id"], actor, stamp, state="cancelled", sync_flag=None)
        conn.execute("UPDATE cal_event_rooms SET state = 'cancelled' WHERE event_id = ? AND state IN ('pending','confirmed')", (row["id"],))
        for (oid,) in conn.execute("SELECT id FROM cal_events WHERE override_of = ? AND state IN ('pending','confirmed','displaced')", (row["id"],)).fetchall():
            _touch(conn, oid, actor, stamp, state="cancelled")  # as an entry that was deleted outside: a series goes with its dates
        occ.rebuild(conn, row["id"], settings, now)
    else:
        # CU4-02: "keep" = try to publish it once more on the next sync. R6RB-06: the refusal record goes with ANY flag kept (a conflict
        # that came on top of a refusal, too) - a record without its flag would otherwise skip the entry for good
        conn.execute("UPDATE cal_events SET sync_flag = NULL, sync_error = NULL WHERE id = ?", (row["id"],))
        if row["sync_flag"] == "deleted_external":
            conn.execute("DELETE FROM cal_sync_map WHERE event_id = ? AND origin = 'arx'", (row["id"],))
    refresh_flags(conn, settings, row["calendar_id"], now)


def validate_binding(provider: str, direction: str, detail: str, dedicated: bool, scope: str) -> None:
    """Binding rules of 12.1: the provider's capabilities, two_way only on a dedicated calendar, writing only over a read_write connection."""
    if direction not in ("export", "import", "two_way"):
        raise model.Invalid("direction: export, import or two_way", "direction")
    if direction not in DIRECTIONS.get(provider, ()):
        raise model.Invalid(f"direction {direction} is not available for {provider}", "direction", "direction_unsupported")
    if detail not in ("busy", "titles", "details"):
        raise model.Invalid("detail: busy, titles or details", "detail")
    if direction == "two_way" and not dedicated:
        raise model.Invalid("two_way needs a dedicated calendar (never a personal one)", "dedicated", "two_way_requires_dedicated")
    if direction in ("export", "two_way") and scope != "read_write":
        raise model.Invalid("exporting needs a read_write connection", "direction", "connection_read_only")


__all__ = ["sync_connection", "run_connection", "run_due", "run_due_db", "resolve_flag", "refresh_flags", "validate_binding", "map_out", "binding_of", "connection_info", "open_ref",
           "acquire_lease", "renew_lease", "release_lease"]
