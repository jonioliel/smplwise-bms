"""SHIFT-AUTO-2670 (docs/changes/SHIFT-AUTO-2670.md): the shift summary sends itself - when a shift is handed over, or every morning at a set
hour - to chosen people, by e-mail and / or WhatsApp. Until now an operator copied the text by hand.

OFF until an administrator turns it on (`system.configure`), and only with the shift part on, somebody chosen and, for e-mail, outgoing mail
set up. Nothing that happened before it was turned on (or before its hour was changed) is ever sent.

ONE MESSAGE PER SHIFT. Every shift it deals with is one row of `shift_deliveries` with a unique key, written in the same transaction as the
people's rows, so a restart, a second pass or a clock that moved can never make a second one:
- `h:<handover id>`: a shift somebody handed over (services/shift_handover.py) - its own window.
- `d:<YYYY-MM-DD>`: the morning summary of that local day, from where the last message ended (normally yesterday's hour). The hour is a wall
  clock hour of the installation's zone: one that the spring night skips is an hour later, one the autumn night repeats is its first
  occurrence; the day's key makes it one message either way, also when the hour is moved on a day already sent.
- `e:<UTC instant>`: a shift nobody closed, GRACE_S after its usual end (the default shift length) - only when the manager asked for those.
  If the operator closes it late after all, no second message goes out (`already_sent`) and what happened in between opens the next one;
  a handover that covers half a usual shift or more beyond that end is a shift of its own and gets its message, from where the last ended.

NOBODY WORKED (`worked`): a morning after a day in which nobody who works shifts (a holder of `reports.shift`) did anything in Arx is
recorded `nobody` and not sent, unless the manager asked for every shift (`unattended`). What a phone, a browser or a schedule records under
a person's name by itself is not work (BACKGROUND).

LATE, NEVER STALE: a shift the server could not send for (it was down) goes out up to LATE_S late; after that it is `missed`, and its period
opens the next message, so nothing is lost and nothing old arrives as news.

WHO SEES WHAT: every message is built when it is sent, with the recipient's own rights at that moment (services/shift_summary.py: counts
only, no title, name or place) and in the recipient's own language; a person who lost `reports.shift` gets nothing. The handover's free text
(notes, open items) is never sent. The delivery rules (claimed, may have left, retry, hold) are the monthly report's, run over this module's
ledger (services/insights_delivery.Ledger); WhatsApp leaves only inside the installation's send hours. No address, number or text is stored."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import time
from typing import Any

from ..db import Database, get_setting, new_id, set_setting
from ..rbac import permissions_anywhere
from ..test_reset import register_reset
from . import insights_delivery as dl
from . import messaging_accounts as ma
from . import messaging_runtime as mr
from . import shift_handover as handovers
from . import shift_summary
from . import shift_text as tx
from .janitors import Every
from .timeutil import iso_from_epoch, parse_utc, site_zone

log = logging.getLogger("smplwise.shift.delivery")

USE_KEY = "shift.summary"
MODULE = "shift"
CONFIG_KEY = "shift.delivery"
TEST_KEY = "shift.delivery.last_test"
WHEN = ("handover", "morning")
CHANNELS = ("email", "whatsapp")
MAX_USERS = dl.MAX_USERS
DEFAULTS: dict[str, Any] = {"enabled": False, "when": "handover", "at": "07:00", "unattended": False, "email_users": [], "whatsapp_users": [],
                            "since": None, "enabled_by": None}
EDITABLE = ("when", "at", "unattended", "email_users", "whatsapp_users")
GRACE_S = 3600.0  # a shift nobody closed is sent this long after its usual end (the operator may still be closing it)
LATE_S = 12 * 3600.0  # a message the server could not send in time still goes out this late; after that it is `missed`
LOOK_BACK_S = 7 * 86400.0  # handovers older than this are never looked at again
CARRY_S = shift_summary.MAX_HOURS * 3600.0  # a message opens at most this far back (the summary's own longest window)
PER_PASS = 20
WHATSAPP_MAX = 1000  # characters of one message
HOLD_MAX_S = 86400.0  # a message that could not leave for a day is settled: yesterday's shift is no news
THROTTLE_S = 55.0
LEDGER = dl.Ledger("shift_delivery_sends", USE_KEY, HOLD_MAX_S)
_PASS = Every(THROTTLE_S, clock=time.time)
WAITING = ("queued", "held", "retry")

# What is recorded under a person's name with nobody at the desk: the phone's own reports and sign-in upkeep, push registrations, the
# partner channel, and the engines that act in the name of whoever once set them up.
BACKGROUND = ("presence.", "push.", "auth.app_refresh.", "auth.app_session.", "auth.device_key.", "auth.token.", "auth.remote_session.", "partner.",
              "schedule.executed", "schedule.run_invalid", "schedule.changed_outside", "scenario.fire", "scenario.denied", "scenario.degraded",
              "scenario.suppressed", "scenario.action_failed", "door.window.trigger", "door.window.engine_write", "shift.delivery.")

WORDS = {
    "he": {"title": "סיכום משמרת", "test": "[בדיקה] ", "to": "עד", "quiet": "בתקופה זו לא אירע דבר חריג.", "rest": "בשאר הנושאים לא אירע דבר חריג.", "more": "הפרטים ב־Arx."},
    "en": {"title": "Shift summary", "test": "[Test] ", "to": "to", "quiet": "Nothing unusual happened in this period.", "rest": "Nothing unusual in the other sections.",
           "more": "See Arx for the details."},
}


class Invalid(ValueError):
    def __init__(self, code: str, fields: list[str]):
        super().__init__(code)
        self.code, self.fields = code, fields


class Refused(Exception):
    """A test send that cannot go out; `code` says why."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _ts(iso: str | None) -> float:
    return parse_utc(iso).timestamp() if iso else 0.0


# ---------------------------------------------------------------- the WhatsApp use

def whatsapp_wanted(conn: sqlite3.Connection) -> bool:
    try:
        c = load(conn)
        return bool(c["enabled"] and c["whatsapp_users"])
    except Exception:  # noqa: BLE001 - before the migrations / unreadable: not wanted
        return False


def _uses(conn: sqlite3.Connection) -> tuple[ma.UseSpec, ...]:
    return (ma.UseSpec(USE_KEY, MODULE, "סיכום משמרת", inherits="notifications.whatsapp", active=lambda: whatsapp_wanted(conn)),)


mr.register_uses(_uses)
mr.register_label_renderer(MODULE, lambda conn, text: text, lambda conn: "משמרת")


# ---------------------------------------------------------------- the stored configuration

def _hhmm(v: Any) -> bool:
    return isinstance(v, str) and len(v) == 5 and v[2] == ":" and v.isascii() and (v[:2] + v[3:]).isdigit() and int(v[:2]) < 24 and int(v[3:]) < 60


def load(conn: sqlite3.Connection) -> dict[str, Any]:
    """The saved configuration over the defaults, each value checked. A corrupt row reads as the defaults - which is OFF (fail closed)."""
    out = dict(DEFAULTS)
    try:
        doc = json.loads(get_setting(conn, CONFIG_KEY, "{}") or "{}")
    except ValueError:
        return out
    if not isinstance(doc, dict):
        return out
    since = doc.get("since")
    out["enabled"] = doc.get("enabled") is True and isinstance(since, str)
    out["since"] = since if isinstance(since, str) else None
    out["enabled_by"] = doc.get("enabled_by") if isinstance(doc.get("enabled_by"), str) else None
    out["when"] = doc.get("when") if doc.get("when") in WHEN else DEFAULTS["when"]
    out["at"] = doc.get("at") if _hhmm(doc.get("at")) else DEFAULTS["at"]
    out["unattended"] = doc.get("unattended") is True
    for k in ("email_users", "whatsapp_users"):
        v = doc.get(k)
        out[k] = [u for u in v if isinstance(u, str)][:MAX_USERS] if isinstance(v, list) else []
    return out


def may_read(conn: sqlite3.Connection, principal: Any) -> bool:
    """Who may be sent the summary: whoever may open it (`reports.shift` at any scope; the counts then follow the person's own scope)."""
    return handovers.PERMISSION in permissions_anywhere(conn, principal)


def _may_receive(conn: sqlite3.Connection, user_id: str) -> bool:
    from .notify_visibility import principal_of

    p = principal_of(conn, user_id)
    return p is not None and may_read(conn, p)


def validate(conn: sqlite3.Connection, body: dict[str, Any]) -> dict[str, Any]:
    """The editable part checked whole (missing keys keep their saved value); `Invalid` names every bad field. A person is accepted only while
    he may read the summary; one already on a list who lost the right may stay there (he is sent nothing, the card marks him)."""
    if set(body) - set(EDITABLE):
        raise Invalid("validation", ["config"])
    cur = load(conn)
    out = {k: cur[k] for k in EDITABLE}
    bad: list[str] = []
    for k, v in body.items():
        if k == "when":
            ok = v in WHEN
        elif k == "at":
            ok = _hhmm(v)
        elif k == "unattended":
            ok = isinstance(v, bool)
        else:
            ok = (isinstance(v, list) and len(v) <= MAX_USERS and all(isinstance(u, str) for u in v)
                  and all(u in cur[k] or _may_receive(conn, u) for u in v))
            v = list(dict.fromkeys(v)) if ok else v
        if ok:
            out[k] = v
        else:
            bad.append(k)
    if bad:
        raise Invalid("validation", bad)
    return out


def problems(conn: sqlite3.Connection, cfg: dict[str, Any]) -> list[str]:
    """Why nothing can be sent yet ([] = the setup is complete). Stable codes the card words."""
    out = []
    if not handovers.switch_on(conn):
        out.append("shift_off")
    if not cfg["email_users"] and not cfg["whatsapp_users"]:
        out.append("no_recipients")
    if cfg["email_users"] and not dl.mail_ready(conn):
        out.append("email_not_configured")
    return out


def save(conn: sqlite3.Connection, edit: dict[str, Any], enable: bool | None, user_id: str | None, now_ts: float) -> dict[str, Any]:
    """Store the checked edit and, when asked, the switch. Turning it on - and an edit that leaves it on - needs a complete setup
    (`Invalid('setup_incomplete')`). `since` is the instant from which shifts count: the moment it was turned on, or its time was changed."""
    before = load(conn)
    cfg = {**before, **edit}
    on = before["enabled"] if enable is None else enable
    if on:
        missing = problems(conn, cfg)
        if not before["enabled"] or any(edit[k] != before[k] for k in edit):
            if missing:
                raise Invalid("setup_incomplete", missing)
        if not before["enabled"] or cfg["when"] != before["when"] or (cfg["when"] == "morning" and cfg["at"] != before["at"]):
            cfg["since"] = iso_from_epoch(now_ts)
        if not before["enabled"]:
            cfg["enabled_by"] = user_id
    cfg["enabled"] = on
    set_setting(conn, CONFIG_KEY, json.dumps(cfg, ensure_ascii=False, sort_keys=True))
    return cfg


# ---------------------------------------------------------------- which shifts

def _last(conn: sqlite3.Connection, now_ts: float) -> sqlite3.Row | None:
    """The shift dealt with last. A row from the future (the machine's clock once ran ahead) is not looked at."""
    return conn.execute("SELECT * FROM shift_deliveries WHERE window_to <= ? ORDER BY window_to DESC, rowid DESC LIMIT 1", (iso_from_epoch(now_ts),)).fetchone()


def _unsent_from(last: sqlite3.Row) -> float:
    """Where the next message opens: the end of the last one's period - or its beginning, when that period was never sent."""
    return _ts(last["window_from"] if last["outcome"] in ("missed", "already_sent") else last["window_to"])


def _add(conn: sqlite3.Connection, cfg: dict[str, Any], key: str, kind: str, lo: float, hi: float, outcome: str, now_ts: float) -> int:
    """The shift's row and, when it is sent, one row per (channel, person). The unique key decides: 0 = it was dealt with before."""
    sid, stamp = new_id(), iso_from_epoch(now_ts)
    cur = conn.execute("INSERT OR IGNORE INTO shift_deliveries(id, shift_key, kind, window_from, window_to, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                       (sid, key, kind, iso_from_epoch(lo), iso_from_epoch(hi), outcome, stamp))
    if cur.rowcount != 1 or outcome != "planned":
        return 0
    conn.executemany("INSERT INTO shift_delivery_sends(id, shift_id, channel, user_id, status, not_before, created_at) VALUES (?, ?, ?, ?, 'queued', ?, ?)",
                     [(new_id(), sid, ch, uid, stamp, stamp) for ch, uids in (("email", cfg["email_users"]), ("whatsapp", cfg["whatsapp_users"])) for uid in uids])
    return 1


def worked(conn: sqlite3.Connection, lo: float, hi: float) -> bool:
    """Somebody who works shifts (a holder of `reports.shift`) did something in Arx between `lo` and `hi`: an audit row of his own that was
    allowed and is not one of BACKGROUND's. Writing or acknowledging a handover is such a row too."""
    from .notify_visibility import principal_of

    quiet = " AND ".join("action NOT GLOB ?" for _ in BACKGROUND)
    rows = conn.execute(f"SELECT DISTINCT actor_user_id FROM audit_log WHERE at >= ? AND at < ? AND decision = 'allowed' AND actor_user_id IS NOT NULL AND {quiet}",
                        (iso_from_epoch(lo), iso_from_epoch(hi), *[p + "*" for p in BACKGROUND])).fetchall()
    for r in rows:
        p = principal_of(conn, r[0])
        if p is not None and may_read(conn, p):
            return True
    return False


def _minute(cfg: dict[str, Any]) -> int:
    return int(cfg["at"][:2]) * 60 + int(cfg["at"][3:])


def _morning(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> tuple[dt.date, float, float]:
    """The newest morning hour that has come: (its local day, its instant, the instant of the day before)."""
    from .temperature import local_instant

    tz = site_zone(conn)
    day = dt.datetime.fromtimestamp(now_ts, tz).date()
    at = local_instant(day, _minute(cfg), tz)
    if at > now_ts:
        day -= dt.timedelta(days=1)
        at = local_instant(day, _minute(cfg), tz)
    return day, at, local_instant(day - dt.timedelta(days=1), _minute(cfg), tz)


def _plan_morning(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> int:
    day, at, before = _morning(conn, cfg, now_ts)
    key = "d:" + day.isoformat()
    if at < _ts(cfg["since"]) or conn.execute("SELECT 1 FROM shift_deliveries WHERE shift_key = ?", (key,)).fetchone():
        return 0
    lo = before
    last = _last(conn, now_ts)
    if last is not None and at - CARRY_S <= _unsent_from(last) < at - handovers.MIN_SHIFT_S:
        lo = _unsent_from(last)
    outcome = "missed" if now_ts - at > LATE_S else "planned" if cfg["unattended"] or worked(conn, lo, at) else "nobody"
    return _add(conn, cfg, key, "morning", lo, at, outcome, now_ts)


def _shift_s(conn: sqlite3.Connection) -> float:
    return handovers.load(conn)["default_hours"] * 3600.0


def _plan_handovers(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> int:
    floor = iso_from_epoch(max(_ts(cfg["since"]), now_ts - LOOK_BACK_S))
    n = 0
    for h in conn.execute("SELECT id, window_from, window_to FROM shift_handovers h WHERE created_at >= ? "
                          "AND NOT EXISTS (SELECT 1 FROM shift_deliveries d WHERE d.shift_key = 'h:' || h.id) ORDER BY created_at, rowid LIMIT 20", (floor,)).fetchall():
        lo, hi, outcome = _ts(h["window_from"]), _ts(h["window_to"]), "planned"
        last = _last(conn, now_ts)
        if last is not None:
            end = _ts(last["window_to"])
            if last["kind"] == "unattended" and last["outcome"] == "planned" and lo < end <= hi:
                # the message of this shift went out at its usual end: closed late = nothing more to send; a further shift = its own part
                lo, outcome = end, "already_sent" if hi - end < _shift_s(conn) / 2 else "planned"
            elif last["outcome"] == "already_sent" and end == lo and hi - _unsent_from(last) <= CARRY_S:
                lo = _unsent_from(last)
        if outcome == "planned" and now_ts - hi > LATE_S:
            outcome = "missed"
        n += _add(conn, cfg, "h:" + h["id"], "handover", lo, hi, outcome, now_ts)
    return n


def _later(base: float, hours: int, tz: Any) -> float:
    """`hours` later on the wall clock (a shift that begins at 19:00 ends at 07:00 also on the night the clocks change)."""
    from .temperature import local_instant

    t = dt.datetime.fromtimestamp(base, tz).replace(tzinfo=None) + dt.timedelta(hours=hours)
    return local_instant(t.date(), t.hour * 60 + t.minute, tz) + t.second


def _open_shift(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> float:
    """When the shift now running began: the latest handover, or the usual end of the last shift sent without one; a shift that should have
    ended before the delivery was turned on does not count - then it is the moment it was turned on."""
    since, tz = _ts(cfg["since"]), site_zone(conn)
    hand = handovers.latest(conn)
    last = conn.execute("SELECT window_to FROM shift_deliveries WHERE kind = 'unattended' AND window_to <= ? ORDER BY window_to DESC LIMIT 1",
                        (iso_from_epoch(now_ts),)).fetchone()
    began = max([t for t in (_ts(r["window_to"]) for r in (hand, last) if r is not None) if t <= now_ts], default=0.0)
    return began if began and _later(began, handovers.load(conn)["default_hours"], tz) > since else since


def _plan_unattended(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> int:
    """The shift nobody closed, GRACE_S after its usual end. After a long silence (the server was down) only the newest one is sent; the ones
    before it are one `missed` row, so people never get a pile of old messages."""
    hours, tz = handovers.load(conn)["default_hours"], site_zone(conn)
    began = _open_shift(conn, cfg, now_ts)
    first = began
    skip = int((now_ts - GRACE_S - began) // (hours * 3600)) - 2  # a long silence: straight to the last few
    if skip > 0:
        began = _later(began, hours * skip, tz)
    end = _later(began, hours, tz)
    if now_ts < end + GRACE_S:
        return 0
    while now_ts >= _later(end, hours, tz) + GRACE_S:
        began, end = end, _later(end, hours, tz)
    if began > first:
        _add(conn, cfg, "e:" + iso_from_epoch(began), "unattended", first, began, "missed", now_ts)
        lo = max(first, end - CARRY_S)
    else:
        last = _last(conn, now_ts)
        lo = _unsent_from(last) if last is not None and _ts(last["window_to"]) == began and end - _unsent_from(last) <= CARRY_S else began
    return _add(conn, cfg, "e:" + iso_from_epoch(end), "unattended", lo, end, "missed" if now_ts - end > LATE_S else "planned", now_ts)


def plan(conn: sqlite3.Connection, now_ts: float) -> int:
    """Write the shifts that are due now; the number that will be sent. Nothing while the delivery is off or its setup is incomplete."""
    cfg = load(conn)
    if not cfg["enabled"] or problems(conn, cfg):
        return 0
    if cfg["when"] == "morning":
        return _plan_morning(conn, cfg, now_ts)
    n = _plan_handovers(conn, cfg, now_ts)
    return n + (_plan_unattended(conn, cfg, now_ts) if cfg["unattended"] else 0)


def next_send(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> str | None:
    """The next instant a message is due by the clock (None while off, and for "when a shift is handed over": nobody knows when)."""
    from .temperature import local_instant

    if not cfg["enabled"]:
        return None
    if cfg["when"] == "morning":
        day, _at, _before = _morning(conn, cfg, now_ts)
        return iso_from_epoch(local_instant(day + dt.timedelta(days=1), _minute(cfg), site_zone(conn)))
    if not cfg["unattended"]:
        return None
    return iso_from_epoch(_later(_open_shift(conn, cfg, now_ts), handovers.load(conn)["default_hours"], site_zone(conn)) + GRACE_S)


# ---------------------------------------------------------------- the message

def message_of(conn: sqlite3.Connection, principal: Any, lo: float, hi: float, lang: str, now_ts: float) -> dict[str, Any]:
    """The summary of [lo, hi) as this person may read it, now, in `lang`; `site` = the project's name (else the first building's)."""
    from .building_report import site_of

    model = shift_summary.build(conn, principal, int(lo), int(hi), lang, now_ts)
    return {**model, "site": (site_of(conn).get("name") or "").strip()}


def _period(model: dict[str, Any]) -> str:
    w = model["window"]
    return f'{w["start_label"]} {WORDS[model["lang"]]["to"]} {w["end_label"]}'


def mail_of(model: dict[str, Any], link_base: str = "", *, test: bool = False) -> Any:
    from . import notify_email as ne
    from .notify_delivery_lang import word

    lang = model["lang"]
    L, w = WORDS[lang], model["window"]
    rows = [(s["title"], " ".join(x["text"] for x in s["lines"])) for s in model["sections"]]
    intro = f'{_period(model)} ({w["duration_text"]})' + (f' · {model["site"]}' if model["site"] else "")
    quiet = [L["quiet"]] if model["quiet"] else []
    footer = word(ne.FOOTER, lang)
    link = f"{link_base}/#/live/shift" if link_base else ""
    text = "\n".join([ne._rtl(L["title"], lang), ne._rtl(intro, lang), "", *[ne._rtl(q, lang) for q in quiet], *[ne._rtl(f"{k}: {v}", lang) for k, v in rows], "",
                      *([link, ""] if link else []), ne._rtl(footer, lang)])
    subject = ne.oneline(f'{L["test"] if test else ""}Arx · {L["title"]} · {_period(model)}' + (f' · {model["site"]}' if model["site"] else ""), ne.MAX_SUBJECT)
    return ne.Rendered(subject, text, ne._page(L["title"], rows, "info", link, footer, " ".join([intro + ("." if quiet else ""), *quiet]), cta=False, lang=lang))


def whatsapp_of(model: dict[str, Any], *, test: bool = False) -> str:
    """The short form: the period and only the sections in which something happened; one line for the rest."""
    from .notify_whatsapp import clean

    L, w = WORDS[model["lang"]], model["window"]
    head = (L["test"] if test else "") + L["title"] + (f' · {clean(model["site"], 60)}' if model["site"] else "")
    lines = [head, f'{_period(model)} ({w["duration_text"]})']
    busy = [s for s in model["sections"] if s["attention"]]
    tail = [L["quiet"] if model["quiet"] else L["rest"] if len(busy) < len(model["sections"]) else "", L["more"]]
    room = WHATSAPP_MAX - sum(len(x) + 1 for x in (*lines, *tail))
    for s in busy:
        one = f'{s["title"]}: ' + " ".join(x["text"] for x in s["lines"])
        if len(one) + 1 > room:
            break
        lines.append(one)
        room -= len(one) + 1
    return "\n".join(x for x in (*lines, *tail) if x)


# ---------------------------------------------------------------- sending

def _deliver(db: Database, row: dict[str, Any], ts: float, out: dict[str, int]) -> None:
    """One claimed row: the person's rights and address as they are now, the message as he may read it now, then the hand-over."""
    from . import notify_email as ne
    from .notify_delivery_lang import user_langs
    from .notify_visibility import principal_of
    from .notify_whatsapp import resolve_number

    uid, mail = row["user_id"], row["channel"] == "email"
    cfg = target = found = model = None
    with db.connection(mode="read", label="shift.delivery.read") as conn:
        who = principal_of(conn, uid)
        why = "no_user" if who is None else None if may_read(conn, who) else "not_permitted"
        if why is None and mail:
            cfg, target = ne.load_config(conn), dl.own_address(conn, uid)
            why = "email_not_configured" if cfg is None else "no_address" if target is None else None
        elif why is None:
            found = resolve_number(conn, uid)
            why = "no_address" if found is None else "no_consent" if found.consent != "granted" else None
        if why is None:
            model = message_of(conn, who, _ts(row["window_from"]), _ts(row["window_to"]), user_langs(conn, [uid]).get(uid, "he"), ts)
            why = None if model["sections"] else "nothing_to_show"
    if why is not None:
        LEDGER.finish(db, row["id"], "skipped", why, ts)
        out["skipped"] += 1
        return
    if mail:
        LEDGER.mail(db, row, cfg, target, mail_of(model, cfg.link_base), ts, out)  # type: ignore[arg-type, union-attr]
        return
    status, reason = LEDGER.whatsapp(db, row, found.digits, whatsapp_of(model), ts)  # type: ignore[arg-type, union-attr]
    if status == "held":
        LEDGER.hold(db, row, reason, ts, out)
    elif status == "retry":
        LEDGER.retry(db, row, reason, ts, out)
    else:
        LEDGER.finish(db, row["id"], status, reason, ts, attempts=int(row["attempts"] or 0) + 1)
        out["sent" if status == "sent" else "failed"] += 1


def _dropped(row: dict[str, Any], cfg: dict[str, Any], part_on: bool) -> str | None:
    """Why a waiting row is not wanted any more: settled, never kept for a later turn-on."""
    if not part_on:
        return "shift_off"
    if not cfg["enabled"]:
        return "delivery_off"
    return None if row["user_id"] in cfg["email_users" if row["channel"] == "email" else "whatsapp_users"] else "not_chosen"


def process(db: Database, now_ts: float | None = None) -> dict[str, int]:
    """One pass: write the shifts that are due, then send the due rows (WhatsApp only inside the installation's send hours)."""
    from .tickets import hours
    from .tickets import messaging as tmsg

    ts = float(now_ts if now_ts is not None else time.time())
    now = dt.datetime.fromtimestamp(ts, dt.timezone.utc)
    out = {"planned": 0, "sent": 0, "held": 0, "skipped": 0, "failed": 0, "retry": 0, "deferred": 0}
    budget = dl._Budget(dl._clock())
    with db.connection(label="shift.delivery.plan") as conn:
        try:
            LEDGER.recover(conn, ts)
            out["planned"] = plan(conn, ts)
            rows = [dict(r) for r in conn.execute("SELECT s.*, d.window_from, d.window_to FROM shift_delivery_sends s JOIN shift_deliveries d ON d.id = s.shift_id "
                                                  "WHERE s.status IN ('queued', 'held', 'retry') AND s.not_before <= ? ORDER BY s.not_before, s.rowid LIMIT ?",
                                                  (iso_from_epoch(ts), PER_PASS)).fetchall()]
            window, tz = tmsg.send_window(conn, None), tmsg.time_zone(conn)
            cfg, part_on = load(conn), handovers.switch_on(conn)
        except sqlite3.Error:
            return out
    for i, r in enumerate(rows):
        if i and budget.over():
            out["deferred"] += len(rows) - i  # untouched: due again in the next pass
            break
        why = _dropped(r, cfg, part_on)
        if why is not None:
            LEDGER.finish(db, r["id"], "skipped", why, ts)
            out["skipped"] += 1
            continue
        if r["channel"] == "whatsapp" and not hours.in_window(now, window, tz):
            LEDGER.finish(db, r["id"], "held", "send_hours", ts, not_before=iso_from_epoch(hours.next_opening(now, window, tz).timestamp()))
            out["held"] += 1
            continue
        if not LEDGER.claim(db, r["id"], ts):
            continue  # another pass took it
        try:
            _deliver(db, r, ts, out)
        except dl.ClaimLost:
            continue
        except Exception:  # noqa: BLE001 - one bad row never stops the others; before the hand-over it is retried, after it "unknown"
            log.warning("shift summary delivery row failed", exc_info=True)
            if r.get("_send_begun"):
                LEDGER.finish(db, r["id"], "failed", "unknown_outcome", ts, attempts=int(r["attempts"] or 0) + 1)
                out["failed"] += 1
            else:
                LEDGER.retry(db, r, "internal", ts, out)
    return out


def test_wait(user_id: str, channel: str) -> int | None:
    """None = a test may be sent now (and is counted); otherwise the whole seconds to wait (the e-mail card's 3 a minute; WhatsApp also 3 an hour)."""
    from . import notify_email as ne
    from . import notify_whatsapp as nw

    ok, wait = ne.take_test_token(user_id)
    if ok and channel == "whatsapp":
        ok, wait = nw.take_test_slot(user_id)
    return None if ok else max(1, int(wait) + 1)


def _test_window(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float) -> tuple[float, float]:
    """What a test shows: the last morning's period, or the last shift handed over (while its rows are kept), else the usual length up to now."""
    if cfg["when"] == "morning":
        _day, at, before = _morning(conn, cfg, now_ts)
        return before, at
    last = handovers.window_of(conn, handovers.latest(conn), now_ts)
    if last is not None and last["summary_available"]:
        return _ts(last["from"]), _ts(last["to"])
    return now_ts - _shift_s(conn), now_ts


def send_test(db: Database, principal: Any, channel: str, now_ts: float) -> dict[str, Any]:
    """"Send me a test now": the last shift's summary to the CALLER's own e-mail or number, with his own rights and language. Refused(code):
    `shift_off`, `not_permitted`, `email_not_configured`, `no_address`, `no_consent`. Never in the ledger, never counts as the shift's
    message; kept as the last test (a masked address, never a number)."""
    from . import notify_email as ne
    from .notify_delivery_lang import user_langs
    from .notify_whatsapp import resolve_number

    uid = principal.user_id
    mail_cfg = target = found = None
    with db.connection(mode="read", label="shift.delivery.test") as conn:
        if not handovers.switch_on(conn):
            raise Refused("shift_off")
        if not may_read(conn, principal):
            raise Refused("not_permitted")
        if channel == "email":
            mail_cfg, target = ne.load_config(conn), dl.own_address(conn, uid)
            if mail_cfg is None or target is None:
                raise Refused("email_not_configured" if mail_cfg is None else "no_address")
        else:
            found = resolve_number(conn, uid)
            if found is None or found.consent != "granted":
                raise Refused("no_address" if found is None else "no_consent")
        lo, hi = _test_window(conn, load(conn), now_ts)
        model = message_of(conn, principal, lo, hi, user_langs(conn, [uid]).get(uid, "he"), now_ts)
    status, reason = "sent", None
    try:
        if channel == "email":
            ne.smtp_send(mail_cfg, target, mail_of(model, mail_cfg.link_base, test=True), deadline=time.monotonic() + ne.TEST_DEADLINE_S)  # type: ignore[union-attr, arg-type]
        else:
            got, reason = LEDGER.whatsapp_test(db, f"test-{uid[:16]}", found.digits, whatsapp_of(model, test=True), now_ts)  # type: ignore[union-attr]
            status = "sent" if got == "sent" else "failed"
    except ne.MailError as e:
        status, reason = "failed", "unknown_outcome" if e.may_have_left else e.kind
    except Exception:  # noqa: BLE001 - the test answers what happened, never a traceback
        log.warning("shift summary test send failed")
        status, reason = "failed", "internal"
    result = {"status": status, "reason": reason, "channel": channel, "to": ne.mask_address(target) if target else None, "at": iso_from_epoch(now_ts), "by": uid}
    with db.connection(label="shift.delivery.test.record") as conn:
        set_setting(conn, TEST_KEY, json.dumps(result))
    return result


# ---------------------------------------------------------------- the card

def _result(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """The last shift dealt with: its period, what was decided, and each person's message by name (never an address or a number)."""
    d = conn.execute("SELECT * FROM shift_deliveries ORDER BY created_at DESC, rowid DESC LIMIT 1").fetchone()
    if d is None:
        return None
    rows, counts = [], {"sent": 0, "waiting": 0, "failed": 0, "skipped": 0}
    for r in conn.execute("SELECT s.*, u.display_name, u.username FROM shift_delivery_sends s LEFT JOIN users u ON u.id = s.user_id WHERE s.shift_id = ? "
                          "ORDER BY COALESCE(u.display_name, u.username), s.channel", (d["id"],)).fetchall():
        waiting = r["status"] in WAITING or r["reason"] == "claimed"
        counts["waiting" if waiting else r["status"]] += 1
        rows.append({"recipient": r["display_name"] or r["username"], "channel": r["channel"], "status": r["status"], "reason": r["reason"],
                     "at": r["finished_at"] or r["not_before"]})
    return {"kind": d["kind"], "from": d["window_from"], "to": d["window_to"], "outcome": d["outcome"], "at": d["created_at"], "counts": counts, "rows": rows}


def _test_result(conn: sqlite3.Connection) -> dict[str, Any] | None:
    try:
        v = json.loads(get_setting(conn, TEST_KEY, "null") or "null")
    except ValueError:
        return None
    if not isinstance(v, dict):
        return None
    who = conn.execute("SELECT username, display_name FROM users WHERE id = ?", (v.get("by"),)).fetchone()
    return {"status": v.get("status"), "reason": v.get("reason"), "channel": v.get("channel"), "to": v.get("to"), "at": v.get("at"),
            "by": (who["display_name"] or who["username"]) if who else None}


def view(conn: sqlite3.Connection, principal: Any, now_ts: float) -> dict[str, Any]:
    from .notify_email import mask_address
    from .notify_whatsapp import resolve_number

    cfg = load(conn)
    people, others = dl.recipients(conn, [*cfg["email_users"], *cfg["whatsapp_users"]], may_read)
    own, found = dl.own_address(conn, principal.user_id), resolve_number(conn, principal.user_id)
    return {"config": {k: cfg[k] for k in ("enabled", *EDITABLE)}, "problems": problems(conn, cfg), "email_ready": dl.mail_ready(conn), "recipients": people, "ineligible": others,
            "zone": handovers.zone(conn), "next_send": next_send(conn, cfg, now_ts), "shift_hours": handovers.load(conn)["default_hours"], "last": _result(conn), "last_test": _test_result(conn),
            "me": {"email": mask_address(own) if own else None, "whatsapp": "no_address" if found is None else "ok" if found.consent == "granted" else "no_consent"}}


# ---------------------------------------------------------------- the pass

def janitor(db: Database, now_ts: float | None = None) -> dict[str, int] | None:
    """main.janitor_tick (every 30 s): at most once a minute; a read first, so an installation that does not use it takes no write lock."""
    t = float(now_ts if now_ts is not None else time.time())
    if not _PASS.due(t):
        return None
    with db.connection(mode="read", label="shift.delivery.peek") as conn:
        try:
            busy = load(conn)["enabled"] or conn.execute("SELECT 1 FROM shift_delivery_sends WHERE status IN ('queued', 'held', 'retry') "
                                                         "OR (status = 'failed' AND reason = 'claimed') LIMIT 1").fetchone() is not None
        except sqlite3.Error:
            return None
    if not busy:
        return None
    out = process(db, t)
    with db.connection(label="shift.delivery.prune") as conn:
        cutoff = iso_from_epoch(t - handovers.load(conn)["keep_days"] * 86400)
        conn.execute("DELETE FROM shift_delivery_sends WHERE shift_id IN (SELECT id FROM shift_deliveries WHERE window_to < ?)", (cutoff,))
        conn.execute("DELETE FROM shift_deliveries WHERE window_to < ?", (cutoff,))
    return out


def reset() -> None:
    _PASS.reset()


register_reset(__name__, ("_PASS",), reset)
