"""CR-031 GEN1: the generator alert engine, the alert history and the routing settings.

Engine: `evaluate()` runs on the 15 s tick of services/generator_runtime.py over the state mirror. For every generator and every alert
type the DETECTED roles can produce (`generator_catalog.type_available`) it judges the condition (a controller alarm output when the
controller exposes one, else a threshold on the value), holds it for the type's hold time, then raises / clears a `generator_alerts`
row and the matching notification-centre row (CR-018, source `generator.<key>`, subject kind `generator`). A type whose sensors are
missing is never emitted. Event types (mains restored, load transferred, test done / failed) are moments: raised and closed at once.
A re-raise within FOLD_S of its clearing re-opens the same row (count + 1) instead of making a new one.

Routing starts EMPTY (owner 2026-10-05): a policy row exists only after an administrator saved one, with no recipients and no channels
beyond the notification centre. GENALERT-295: an administrator chooses the recipients per alert type OR per severity (the default of a severity,
which a type without recipients of its own inherits); a type's escalation and quiet-hours choices are applied by services/notify (`escalation_after_min`,
`quiet_mode_of`); CRITICAL always escalates to the administrators and is never held by quiet hours. The recipients rule `generator` of services/notify.recipients_for resolves roles AND scope at emit time
through `recipient_users`. Nothing is sent from here: delivery stays with the CR-018 pipeline.

Not persisted across a restart: the hold timers and the previous values the event types compare against (the first pass after a
start raises no event)."""
from __future__ import annotations

import datetime as dt
import json
import logging
import re
import sqlite3
import threading
from typing import Any, Callable

from ..count_form import counted
from ..audit import audit
from ..db import new_id, now_iso
from ..rbac import INSTALLATION, authorize, require
from . import generator_catalog as cat
from . import generator_core as core
from . import notify
from . import notify_policy
from . import notify_recipients
from .background_jobs import JOBS, alone
from .notify_visibility import principal_of
from .timeutil import iso_utc, parse_utc, site_zone
from ..test_reset import register_reset
from ..error_text import tpl

log = logging.getLogger("smplwise.generator")
JOB = "generator alerts"  # its name in services/background_jobs.py

FOLD_S = 900
MUTE_MAX_H = 24 * 7
MUTE_CRITICAL_MAX_H = 4  # DATA-RULES-2540 (review D-03): a critical type is muted for at most this long, and only by a generator.manage holder
ROUTABLE_ROLES = ("operator", "site_admin", "system_admin")  # viewers and kiosks are refused (they hold no generator.view)
CHANNELS = ("push", "app", "email", "whatsapp")  # NOTIFWA: whatsapp mirrors onto the CR-018 policy like the others (it sends only while its master switch is on)
CHANNELS_RESERVED = ("ha_mobile",)
SEVERITY_CHANNELS = ("push", "app", "email")  # the per-severity defaults never carry WhatsApp: it is an external, budget-limited channel chosen per alert type (NOTIFWA)
SEVERITIES = ("critical", "alert", "info")
QUIET = ("pass", "matrix", "hold")
SOURCE_PREFIX = "generator."

_SINCE: dict[tuple[str, str], float] = {}
_PREV: dict[str, dict[str, Any]] = {}
_TOLD_LATE: set[str] = set()  # DATA-RULES-2540 (D-03): open alerts whose late notification (after their mute) was already tried in this process
_BATTERY_HISTORY_READ: set[str] = set()  # DATA-RULES-2540 (D-02): generators whose stored battery history was already read for the 24 V latch
_lock = threading.Lock()


def reset() -> None:
    """Tests: forget every hold timer and previous value."""
    with _lock:
        _SINCE.clear()
        _PREV.clear()
        _TOLD_LATE.clear()
        _BATTERY_HISTORY_READ.clear()


def _held(dev: str, key: str, active: bool, hold_s: int, now_ts: float) -> bool:
    with _lock:
        if not active:
            _SINCE.pop((dev, key), None)
            return False
        t0 = _SINCE.setdefault((dev, key), now_ts)
    return now_ts - t0 >= hold_s


# ---------------------------------------------------------------- judging

class Ctx:
    def __init__(self, dev: sqlite3.Row, values: dict[str, dict[str, Any]], th: dict[str, float], avail: str, prev: dict[str, Any], stale_s: int,
                 battery_known: int | None = None) -> None:
        self.dev, self.values, self.th, self.avail, self.prev, self.stale_s = dev, values, th, avail, prev, stale_s
        self.battery_known = battery_known  # DATA-RULES-2540 (D-02): the bank's nominal system when known without the reading (core.battery_known)

    def v(self, role: str) -> Any:
        item = self.values.get(role)
        return item["value"] if item and item["available"] else None

    def has(self, role: str) -> bool:
        return role in self.values

    def running(self) -> bool | None:
        state, rpm = self.v("engine_state"), self.v("rpm")
        if state is None and rpm is None:
            return None
        return state in ("running", "starting", "cooling") if state is not None else float(rpm) > self.th["running_rpm"]

    def snapshot(self) -> dict[str, Any]:
        return {r: i["value"] for r, i in self.values.items() if i["available"] and i["value"] is not None and cat.ROLES[r][0] in ("num", "enum", "bool")}


Judge = Callable[[Ctx], "tuple[bool | None, str]"]


def _n(x: float, digits: int = 1) -> str:
    return f"{round(float(x), digits):g}"


def _alarm_or(role: str, fn: Callable[[Ctx], "tuple[bool | None, str]"]) -> Judge:
    def judge(c: Ctx) -> tuple[bool | None, str]:
        a = c.v(role)
        if a is not None:
            return a, ""
        return fn(c)
    return judge


_FAIL_START = re.compile(r"fail.{0,6}to.{0,6}start|start.{0,6}fail|כשל התנעה", re.I)
_ESTOP = re.compile(r"emergency|e[ _-]?stop|חירום", re.I)


def _raw_state(c: Ctx) -> str | None:
    item = c.values.get("engine_state")
    return item.get("raw") if item and item["available"] else None


def _j_fail_start(c: Ctx) -> tuple[bool | None, str]:
    raw = _raw_state(c)
    return (None, "") if raw is None else (bool(_FAIL_START.search(raw)), "")


def _j_low_oil(c: Ctx) -> tuple[bool | None, str]:
    oil, run = c.v("oil_pressure"), c.running()
    if oil is None or run is None:
        return None, ""
    return bool(run and oil < c.th["oil_min_bar"]), f"לחץ השמן {_n(oil)} בר"


def _j_coolant(c: Ctx) -> tuple[bool | None, str]:
    t = c.v("coolant_temp")
    return (None, "") if t is None else (t > c.th["coolant_max_c"], f"טמפרטורת נוזל הקירור {_n(t, 0)}°C")


def _j_overspeed(c: Ctx) -> tuple[bool | None, str]:
    r = c.v("rpm")
    return (None, "") if r is None else (r > c.th["rpm_max"], f"{_n(r, 0)} סל\"ד")


def _j_emergency(c: Ctx) -> tuple[bool | None, str]:
    raw = _raw_state(c)
    return (None, "") if raw is None else (bool(_ESTOP.search(raw)), "")


def _j_unexpected(c: Ctx) -> tuple[bool | None, str]:
    s = c.v("engine_state")
    if s is None:
        return None, ""
    specific = any(c.v(a) for a in ("alarm_fail_to_start", "alarm_emergency_stop", "alarm_low_oil", "alarm_high_temp", "alarm_overspeed"))
    return bool(s == "fault" and not specific), ""


def _j_low_fuel(c: Ctx) -> tuple[bool | None, str]:
    f = c.v("fuel_pct")
    return (None, "") if f is None else (f < c.th["fuel_low_pct"], f"מפלס הדלק {_n(f, 0)}%")


def _j_fuel_empty(c: Ctx) -> tuple[bool | None, str]:
    f = c.v("fuel_pct")
    return (None, "") if f is None else (f <= c.th["fuel_empty_pct"], f"מפלס הדלק {_n(f, 0)}%")


def _j_overload(c: Ctx) -> tuple[bool | None, str]:
    pct, kw = c.v("load_pct"), c.v("gen_kw")
    if pct is not None:
        return pct > c.th["overload_pct"], f"עומס {_n(pct, 0)}%"
    rated = c.dev["rated_kw"]
    if kw is not None and rated:
        return kw > float(rated) * c.th["overload_pct"] / 100, f"הספק {_n(kw, 0)} קילוואט מתוך {_n(rated, 0)}"
    return None, ""


def _j_gen_voltage(c: Ctx) -> tuple[bool | None, str]:
    run = c.running()
    vs = [(r, c.v(r)) for r in cat.GEN_V if c.v(r) is not None]
    if run is None or not vs:
        return None, ""
    if not run:
        return False, ""
    bad = [(r, x) for r, x in vs if not c.th["v_min"] <= x <= c.th["v_max"]]
    return bool(bad), (f"מתח {_n(bad[0][1], 0)} וולט ב־L{bad[0][0][-1]}" if bad else "")


def _j_gen_freq(c: Ctx) -> tuple[bool | None, str]:
    hz, run = c.v("gen_hz"), c.running()
    if hz is None or run is None:
        return None, ""
    return bool(run and not c.th["hz_min"] <= hz <= c.th["hz_max"]), f"תדר {_n(hz)} הרץ"


def _j_battery(c: Ctx) -> tuple[bool | None, str]:
    b = c.v("battery_v")
    if b is None:
        return None, ""
    # DATA-RULES-2540 (D-02): the nominal system is the device's (explicit, or latched once seen above the split), never guessed from this
    # one sample alone - a 24 V bank that sags below 16 V stays a low 24 V bank (core.battery_system; gen-logic.ts batterySystem is the same)
    low = c.th["battery_min_24v"] if core.battery_system(c.battery_known, float(b)) == 24 else c.th["battery_min_12v"]
    return b < low, f"מתח המצבר {_n(b)} וולט"


def _j_charger(c: Ctx) -> tuple[bool | None, str]:
    ch, run = c.v("charger_v"), c.running()
    if ch is None or run is None:
        return None, ""
    return bool(run and ch < 10), f"מתח המטען {_n(ch)} וולט"


def _j_mains_lost(c: Ctx) -> tuple[bool | None, str]:
    m = c.v("mains_available")
    return (None, "") if m is None else (not m, "")


def _j_ats_fail(c: Ctx) -> tuple[bool | None, str]:
    ats, mains, run = c.v("ats_position"), c.v("mains_available"), c.running()
    if ats is None or mains is None or run is None:
        return None, ""
    return bool(not mains and run and c.v("engine_state") == "running" and ats != "generator"), "מתג ההעברה לא עבר לגנרטור"


def _j_service(c: Ctx) -> tuple[bool | None, str]:
    left = c.v("service_hours_left")
    if left is None and c.th["service_every_h"] > 0 and c.v("run_hours") is not None:
        left = c.th["service_every_h"] - (float(c.v("run_hours")) % c.th["service_every_h"])
    if left is None:
        return None, ""
    return left <= c.th["service_warn_h"], ("הטיפול התקופתי מועד" if left <= 0 else f"{counted(_n(left, 0), 'שעות עד הטיפול התקופתי', 'נותרו ')}")


def _j_offline(c: Ctx) -> tuple[bool | None, str]:
    if c.avail == "offline":
        return True, ""
    mon = c.values.get("monitoring_status")
    if mon and mon["available"] and str(mon["value"]).strip().lower() not in ("ok", "online", "connected", "healthy"):
        return True, ""
    return False, ""


def _flag(role: str) -> Judge:
    def judge(c: Ctx) -> tuple[bool | None, str]:
        v = c.v(role)
        return (None, "") if v is None else (bool(v), "")
    return judge


def _j_not_auto(c: Ctx) -> tuple[bool | None, str]:
    m = c.v("controller_mode")
    return (None, "") if m is None else (m not in ("auto", "test"), "")


def _ev_mains_restored(c: Ctx) -> bool:
    return c.prev.get("mains_available") is False and c.v("mains_available") is True


def _ev_ats(c: Ctx) -> bool:
    role = "ats_position" if c.has("ats_position") else "supply_source"
    p = c.prev.get(role)
    return p is not None and p != "generator" and c.v(role) == "generator"


def _ev_started(c: Ctx) -> bool:
    return c.prev.get("generator_running") is False and c.v("generator_running") is True


def _test_changed(c: Ctx) -> tuple[bool, bool]:
    at, res = c.v("last_test_at"), c.v("last_test_result")
    p_at, p_res = c.prev.get("last_test_at"), c.prev.get("last_test_result")
    changed = (at is not None and p_at is not None and at != p_at) or (res is not None and p_res is not None and res != p_res)
    return changed, bool(res is not None and cat.FAIL_RESULT.search(str(res)))


def _ev_test_done(c: Ctx) -> bool:
    changed, failed = _test_changed(c)
    return changed and not failed


def _ev_test_failed(c: Ctx) -> bool:
    changed, failed = _test_changed(c)
    return changed and failed


STATE_JUDGES: dict[str, Judge] = {
    "fail_to_start": _alarm_or("alarm_fail_to_start", _j_fail_start),
    "low_oil_pressure": _alarm_or("alarm_low_oil", _j_low_oil),
    "high_coolant_temp": _alarm_or("alarm_high_temp", _j_coolant),
    "overspeed": _alarm_or("alarm_overspeed", _j_overspeed),
    "emergency_stop": _alarm_or("alarm_emergency_stop", _j_emergency),
    "unexpected_stop": _j_unexpected,
    "low_fuel": _alarm_or("alarm_low_fuel", _j_low_fuel),
    "fuel_shutdown": _j_fuel_empty,
    "overload": _j_overload,
    "gen_voltage": _j_gen_voltage,
    "gen_frequency": _j_gen_freq,
    "battery_low": _j_battery,
    "charger_fail": _alarm_or("alarm_charger_fail", _j_charger),
    "mains_lost": _j_mains_lost,
    "ats_fail": _alarm_or("alarm_ats_fail", _j_ats_fail),
    "controller_warning": _flag("warning_active"),
    "controller_shutdown": _flag("shutdown_active"),
    "controller_trip": _flag("trip_active"),
    "service_due": _j_service,
    "controller_offline": _j_offline,
    "not_auto": _j_not_auto,
}
EVENT_JUDGES: dict[str, Callable[[Ctx], bool]] = {"mains_restored": _ev_mains_restored, "ats_to_gen": _ev_ats, "generator_started": _ev_started, "test_done": _ev_test_done, "test_failed": _ev_test_failed}


# ---------------------------------------------------------------- policy rows

def source_of(device_id: str, key: str) -> str:
    """The notification-centre source of one alert type on one generator: routing, channels, severity and quiet mode are per generator."""
    return f"{SOURCE_PREFIX}{key}@{device_id}"


def _policy_row(conn: sqlite3.Connection, device_id: str, key: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM generator_alert_policies WHERE device_id = ? AND alert_key = ?", (device_id, key)).fetchone()


def _muted(conn: sqlite3.Connection, device_id: str, key: str, now: str) -> bool:
    r = conn.execute("SELECT until FROM generator_mutes WHERE device_id = ? AND alert_key = ?", (device_id, key)).fetchone()
    return r is not None and r["until"] > now


# ---------------------------------------------------------------- raise / clear

def _signal(dev: sqlite3.Row, t: cat.AlertType, severity: str, detail: str, alert_id: str, resolve: bool = False, template: str | None = None,
            late: tuple[str, str] | None = None) -> notify.Signal:
    # FIX-UTIL3-2571 (CU3-14): an event told late carries its own time after the name ("<name> (happened at ...; delayed by a mute)"),
    # in Hebrew and - through the centre's per-language params - in English, so it never reads as a current event
    name = dev["name"] if late is None else f"{dev['name']} ({late[0]})"
    i18n = {"_i18n": {"en": {"name": f"{dev['name']} ({late[1]})"}}} if late is not None else {}
    return notify.Signal(
        source_of(dev["id"], t.key), "generator", dev["id"], severity=None if resolve else severity, dedupe_key=f"{SOURCE_PREFIX}{t.key}:{dev['id']}", resolve=resolve,
        params={"name": name, "detail": detail, "place": dev["name"], "type": t.title_he, "severity": notify_policy.SEVERITY_LABEL_HE[severity], **({"_template": template} if template else {}), **i18n}, origin={"alert_id": alert_id, "generator_id": dev["id"]}, link="#/infra/generator/alerts", area_id=dev["area_id"])


def _emit(conn: sqlite3.Connection, signal: notify.Signal) -> str | None:
    try:
        res = notify.emit_full(conn, signal)
        return res.id if res.action in ("created", "folded", "renotified") else None
    except Exception:  # noqa: BLE001 - the alert row stands even if the centre refused the signal
        log.warning("generator alert could not reach the notification centre", exc_info=True)
        return None


def _raise(conn: sqlite3.Connection, dev: sqlite3.Row, t: cat.AlertType, severity: str, detail: str, snapshot: dict[str, Any], now: str, now_ts: float, template: str | None = None) -> str:
    muted = _muted(conn, dev["id"], t.key, now)
    if muted and t.event:  # CU-01: an event is closed at once - the marker lets _tell_event_late find it when the mute ends
        snapshot = {**snapshot, MUTED_MARK: True}
    recent = None if t.event else conn.execute(
        "SELECT id, count FROM generator_alerts WHERE device_id = ? AND alert_key = ? AND cleared_at IS NOT NULL ORDER BY cleared_at DESC LIMIT 1", (dev["id"], t.key)).fetchone()
    if recent is not None:
        last = conn.execute("SELECT cleared_at FROM generator_alerts WHERE id = ?", (recent["id"],)).fetchone()["cleared_at"]
        if (parse_utc(now) - parse_utc(last)).total_seconds() > FOLD_S:
            recent = None
    if recent is not None:  # a flap: the same row again
        aid = recent["id"]
        conn.execute("UPDATE generator_alerts SET cleared_at = NULL, count = count + 1, last_at = ?, severity = ?, snapshot_json = ?, acked_by = NULL, acked_at = NULL, ack_note = NULL WHERE id = ?",
                     (now, severity, json.dumps(snapshot, ensure_ascii=False), aid))
        if muted:  # DATA-RULES-2540 (D-03): the earlier (resolved) notification is not this incident's - told when the mute ends (_tell_late)
            conn.execute("UPDATE generator_alerts SET notification_id = NULL WHERE id = ?", (aid,))
    else:
        aid = new_id()
        conn.execute(
            "INSERT INTO generator_alerts(id, device_id, alert_key, severity, raised_at, cleared_at, snapshot_json, count, last_at) VALUES (?,?,?,?,?,?,?,1,?)",
            (aid, dev["id"], t.key, severity, now, now if t.event else None, json.dumps(snapshot, ensure_ascii=False), now))
    with _lock:
        _TOLD_LATE.discard(aid)
    if not muted:
        nid = _emit(conn, _signal(dev, t, severity, detail, aid, template=template))
        if nid:
            conn.execute("UPDATE generator_alerts SET notification_id = ? WHERE id = ?", (nid, aid))
    return aid


MUTED_MARK = "_muted"  # CU-01: snapshot key of an event raised while muted and not yet told


def _tell_event_late(conn: sqlite3.Connection, dev: sqlite3.Row, t: cat.AlertType, now: str, template: str | None) -> None:
    """CU-01: a mute DELAYS an event alert (test failed, mains restored ...) too. Closed event rows raised while the type was muted carry
    MUTED_MARK; once the mute is over they are told once (the marks are then removed, so a refusing notification centre is not asked again) -
    unless an operator already acknowledged them (CU-02). FIX-UTIL3-2571 (CU3-14): ONE notification for the newest unacknowledged row,
    worded with the local time it happened (and how many times, when there were several), never as a current event."""
    if _muted(conn, dev["id"], t.key, now):
        return
    rows = conn.execute("SELECT * FROM generator_alerts WHERE device_id = ? AND alert_key = ? AND notification_id IS NULL "
                        "AND json_extract(snapshot_json, '$._muted') = 1 ORDER BY raised_at", (dev["id"], t.key)).fetchall()
    told = [r for r in rows if r["acked_at"] is None]
    for row in rows:
        conn.execute("UPDATE generator_alerts SET snapshot_json = json_remove(snapshot_json, '$._muted') WHERE id = ?", (row["id"],))
    if not told:
        return
    row = told[-1]
    nid = _emit(conn, _signal(dev, t, row["severity"], "", row["id"], template=template, late=_late_words(conn, row["raised_at"], len(told))))
    if nid:
        conn.execute("UPDATE generator_alerts SET notification_id = ? WHERE id = ?", (nid, row["id"]))


def _late_words(conn: sqlite3.Connection, raised_at: str, n: int) -> tuple[str, str]:
    """CU3-14: (Hebrew, English) "happened at DD.MM HH:MM (installation zone); delayed by a mute", with the count when n > 1."""
    try:
        when = parse_utc(raised_at).astimezone(site_zone(conn)).strftime("%d.%m %H:%M")
    except (ValueError, TypeError):
        when = raised_at
    if n > 1:
        return (f"{counted(n, 'פעמים')}, האחרונה ב-{when}; נמסר באיחור בגלל השתקה", f"{counted(n, 'times')}, the last at {when}; delayed by a mute")
    return (f"אירע ב-{when}; נמסר באיחור בגלל השתקה", f"happened at {when}; delayed by a mute")


def _tell_late(conn: sqlite3.Connection, dev: sqlite3.Row, t: cat.AlertType, row: sqlite3.Row, detail: str, now: str, template: str | None) -> None:
    """DATA-RULES-2540 (review D-03): a mute DELAYS an alert, it never swallows it. An open alert that has no notification (it was raised
    while its type was muted) is told once the mute is over (expired or removed) and the condition still holds. Tried once per alert and
    process, so a notification centre that refuses the signal (its policy switched off) is not asked again on every tick."""
    with _lock:
        if row["id"] in _TOLD_LATE:
            return
    if _muted(conn, dev["id"], t.key, now):
        return
    with _lock:
        _TOLD_LATE.add(row["id"])
    if row["acked_at"] is not None:  # CU-02: an operator already handled it - nobody is told about it now
        return
    nid = _emit(conn, _signal(dev, t, row["severity"], detail, row["id"], template=template))
    if nid:
        conn.execute("UPDATE generator_alerts SET notification_id = ? WHERE id = ?", (nid, row["id"]))


def _clear(conn: sqlite3.Connection, dev: sqlite3.Row, t: cat.AlertType, row: sqlite3.Row, now: str) -> None:
    with _lock:
        _TOLD_LATE.discard(row["id"])
    conn.execute("UPDATE generator_alerts SET cleared_at = ?, last_at = ? WHERE id = ?", (now, now, row["id"]))
    if row["notification_id"]:
        _emit(conn, _signal(dev, t, row["severity"], "", row["id"], resolve=True))


def _clear_any(conn: sqlite3.Connection, dev: sqlite3.Row, row: sqlite3.Row, now: str) -> None:
    """D-09: close an open alert whose type may be unknown to this version (an old key): the row is closed either way, the notification
    resolved when the type is known."""
    t = cat.TYPE_BY_KEY.get(row["alert_key"])
    if t is not None:
        _clear(conn, dev, t, row, now)
        return
    with _lock:
        _TOLD_LATE.discard(row["id"])
    conn.execute("UPDATE generator_alerts SET cleared_at = ?, last_at = ? WHERE id = ?", (now, now, row["id"]))


def evaluate(conn: sqlite3.Connection, now_ts: float, mirror_connected: bool = True) -> dict[str, int]:
    """One pass over every live generator. Returns {raised, cleared}, and `failed` when one could not be judged."""
    now = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    out = {"raised": 0, "cleared": 0}
    stale_s = core.int_setting(conn, "stale_after_s")
    devices = conn.execute("SELECT * FROM generator_devices WHERE status <> 'removed'").fetchall()
    # LOWS-BACKEND-2550 (D-09): a removed generator's open alerts are closed (they kept counting as open and their notification row was
    # never resolved); nothing else of a removed generator is judged
    for dev in conn.execute("SELECT d.* FROM generator_devices d WHERE d.status = 'removed' AND EXISTS "
                            "(SELECT 1 FROM generator_alerts a WHERE a.device_id = d.id AND a.cleared_at IS NULL)").fetchall():
        with alone(conn, JOB, dev["id"], out, log):
            for row in conn.execute("SELECT * FROM generator_alerts WHERE device_id = ? AND cleared_at IS NULL", (dev["id"],)).fetchall():
                _clear_any(conn, dev, row, now)
                out["cleared"] += 1
    if not devices:
        JOBS.only(JOB, [])
        return out
    all_values = core.read_values_bulk(conn)
    policies = {(r["device_id"], r["alert_key"]): r for r in conn.execute("SELECT * FROM generator_alert_policies").fetchall()}
    open_all: dict[str, dict[str, sqlite3.Row]] = {}
    for r in conn.execute("SELECT * FROM generator_alerts WHERE cleared_at IS NULL").fetchall():
        open_all.setdefault(r["device_id"], {})[r["alert_key"]] = r
    stored_th = core.jget(conn, "generator.thresholds", {})
    battery = core.battery_store(conn)
    battery_changed = False

    def judge(dev: sqlite3.Row) -> None:
        nonlocal battery_changed
        values = all_values.get(dev["id"], {})
        roles = set(values)
        avail = core.availability(values, mirror_connected)
        prev = _PREV.get(dev["id"], {})
        entry = battery.get(dev["id"])
        if "battery_v" in values and _battery_seen_24(conn, dev["id"], entry, values["battery_v"]):
            entry = {**(entry or {}), "seen_24": True, "seen_at": now}
            battery[dev["id"]] = entry
            battery_changed = True
            log.info("generator %s: starter battery latched as a 24 V system", dev["id"])
        ctx = Ctx(dev, values, core.thresholds_from(stored_th, dev["id"]), avail, prev, stale_s, core.battery_known(entry))
        offline = avail == "offline"
        open_rows = open_all.get(dev["id"], {})
        for t in cat.ALERT_TYPES:
            if not cat.type_available(t, roles):
                # LOWS-BACKEND-2550 (D-09): its sensor role was unmapped - an open alert of the type can no longer be judged, so it is closed
                # instead of staying open for ever
                if t.key in open_rows and not t.event:
                    _clear(conn, dev, t, open_rows[t.key], now)
                    out["cleared"] += 1
                continue
            pol = policies.get((dev["id"], t.key))
            enabled = True if pol is None else bool(pol["enabled"])
            severity = t.severity if pol is None else pol["severity"]
            row = open_rows.get(t.key)
            if t.event:
                if enabled and not offline and EVENT_JUDGES[t.key](ctx):
                    _raise(conn, dev, t, severity, "", ctx.snapshot(), now, now_ts, pol["template_he"] if pol else None)
                    out["raised"] += 1
                elif enabled:
                    _tell_event_late(conn, dev, t, now, pol["template_he"] if pol else None)
                continue
            if t.key != "controller_offline" and offline:
                continue  # nothing can be judged while the controller does not answer: open rows stay as they are
            active, detail = STATE_JUDGES[t.key](ctx)
            if active is None:
                continue
            due = _held(dev["id"], t.key, bool(active) and enabled, int(t.hold_s + (pol["after_s"] if pol else 0)), now_ts)
            if due and row is None:
                _raise(conn, dev, t, severity, detail, ctx.snapshot(), now, now_ts, pol["template_he"] if pol else None)
                out["raised"] += 1
            elif row is not None and (not active or not enabled):
                _clear(conn, dev, t, row, now)
                out["cleared"] += 1
            elif row is not None and not row["notification_id"]:
                _tell_late(conn, dev, t, row, detail, now, pol["template_he"] if pol else None)
        _PREV[dev["id"]] = {r: i["value"] for r, i in values.items() if i["available"]}

    for one in devices:  # JOBS-FAIL-SILENT-2820: a generator that fails stops the alerts of no other
        told, failed = set(_TOLD_LATE), out.get("failed", 0)
        with alone(conn, JOB, one["id"], out, log):
            judge(one)
        if out.get("failed", 0) > failed:  # a late message that was taken back was not told: it is tried again
            with _lock:
                _TOLD_LATE.intersection_update(told)
    JOBS.only(JOB, [d["id"] for d in devices])
    if battery_changed:
        core.jset(conn, core.BATTERY_KEY, battery)
    return out


def _battery_seen_24(conn: sqlite3.Connection, device_id: str, entry: dict[str, Any] | None, item: dict[str, Any]) -> bool:
    """DATA-RULES-2540 (D-02): True when this pass newly learns that the bank is a 24 V one - the current reading is above the split, or
    (read once per generator and process, for a bank already sagging when this release starts) the stored history holds such a reading."""
    if (entry or {}).get("seen_24"):
        return False
    v = item.get("value") if item.get("available") else None
    if isinstance(v, (int, float)) and not isinstance(v, bool) and float(v) > core.BATTERY_SPLIT_V:
        return True
    with _lock:
        if device_id in _BATTERY_HISTORY_READ:
            return False
        _BATTERY_HISTORY_READ.add(device_id)
    top = core.battery_history_max(conn, device_id, (entry or {}).get("history_from"))  # CU-03: nothing from before the choice / mapping change
    return top is not None and top > core.BATTERY_SPLIT_V


# ---------------------------------------------------------------- history reads

def _alert_dict(r: sqlite3.Row, device_names: dict[str, str] | None = None) -> dict[str, Any]:
    t = cat.TYPE_BY_KEY.get(r["alert_key"])
    return {
        "id": r["id"], "device_id": r["device_id"], "device_name": (device_names or {}).get(r["device_id"]), "key": r["alert_key"], "group": t.group if t else None,
        "title": t.title_he if t else r["alert_key"], "severity": r["severity"], "state": "open" if r["cleared_at"] is None else "closed",
        "raised_at": r["raised_at"], "cleared_at": r["cleared_at"], "last_at": r["last_at"], "count": r["count"], "acknowledged": r["acked_at"] is not None,
        "acked_by": r["acked_by"], "acked_at": r["acked_at"], "ack_note": r["ack_note"],
    }


def list_alerts(conn: sqlite3.Connection, *, device_id: str | None, state: str | None, severity: str | None, key: str | None, ack: bool | None,
                start: str | None, end: str | None, before: str | None, limit: int) -> dict[str, Any]:
    where, params = ["1=1"], []
    for col, val in (("a.device_id", device_id), ("a.severity", severity), ("a.alert_key", key)):
        if val:
            where.append(f"{col} = ?")
            params.append(val)
    if state == "open":
        where.append("a.cleared_at IS NULL")
    elif state == "closed":
        where.append("a.cleared_at IS NOT NULL")
    if ack is True:
        where.append("a.acked_at IS NOT NULL")
    elif ack is False:
        where.append("a.acked_at IS NULL")
    if start:
        where.append("a.raised_at >= ?")
        params.append(start)
    if end:
        where.append("a.raised_at <= ?")
        params.append(end)
    if before:
        where.append("a.raised_at < ?")
        params.append(before)
    rows = conn.execute(f"SELECT a.* FROM generator_alerts a WHERE {' AND '.join(where)} ORDER BY a.raised_at DESC, a.id DESC LIMIT ?", (*params, limit + 1)).fetchall()
    names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM generator_devices").fetchall()}
    page = rows[:limit]
    total_open = conn.execute("SELECT COUNT(*) FROM generator_alerts WHERE cleared_at IS NULL" + (" AND device_id = ?" if device_id else ""), ((device_id,) if device_id else ())).fetchone()[0]
    return {"alerts": [_alert_dict(r, names) for r in page], "next_before": page[-1]["raised_at"] if len(rows) > limit and page else None, "open_count": total_open}


def alert_detail(conn: sqlite3.Connection, alert_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM generator_alerts WHERE id = ?", (alert_id,)).fetchone()
    if r is None:
        return None
    names = {x["id"]: x["name"] for x in conn.execute("SELECT id, name FROM generator_devices").fetchall()}
    d = _alert_dict(r, names)
    try:
        d["snapshot"] = {k: v for k, v in json.loads(r["snapshot_json"] or "{}").items() if k != MUTED_MARK}
    except ValueError:
        d["snapshot"] = {}
    timeline: list[dict[str, Any]] = [{"at": r["raised_at"], "kind": "raised"}]
    if r["notification_id"]:
        for e in conn.execute("SELECT at, kind, step, count, channel FROM notification_events WHERE notification_id = ? ORDER BY id", (r["notification_id"],)).fetchall():
            if e["kind"] in ("escalated", "delivery_failed", "folded"):
                timeline.append({"at": e["at"], "kind": e["kind"], "step": e["step"], "count": e["count"], "channel": e["channel"]})
    if r["acked_at"]:
        timeline.append({"at": r["acked_at"], "kind": "acknowledged", "by": r["acked_by"], "note": r["ack_note"]})
    if r["cleared_at"]:
        timeline.append({"at": r["cleared_at"], "kind": "cleared"})
    d["timeline"] = sorted(timeline, key=lambda x: x["at"])
    m = conn.execute("SELECT until FROM generator_mutes WHERE device_id = ? AND alert_key = ?", (r["device_id"], r["alert_key"])).fetchone()
    d["muted_until"] = m["until"] if m is not None and m["until"] > now_iso() else None
    return d


def acknowledge(conn: sqlite3.Connection, principal: Any, alert_id: str, note: str | None) -> str:
    """'ok' | 'not_found'. Idempotent. Also acknowledges the notification-centre row."""
    r = conn.execute("SELECT * FROM generator_alerts WHERE id = ?", (alert_id,)).fetchone()
    if r is None:
        return "not_found"
    if r["acked_at"] is None:
        conn.execute("UPDATE generator_alerts SET acked_by = ?, acked_at = ?, ack_note = ? WHERE id = ?", (principal.user_id, now_iso(), (note or "").strip()[:300] or None, alert_id))
        notify.ack_from_alert(conn, r["notification_id"], principal)
        audit(conn, actor=principal, action="generator.alert.ack", decision="allowed", resource_type="generator_alert", resource_id=alert_id)
    return "ok"


def acknowledge_all(conn: sqlite3.Connection, principal: Any, device_id: str) -> int:
    n = 0
    for r in conn.execute("SELECT id FROM generator_alerts WHERE device_id = ? AND cleared_at IS NULL AND acked_at IS NULL", (device_id,)).fetchall():
        acknowledge(conn, principal, r["id"], None)
        n += 1
    return n


def is_critical(conn: sqlite3.Connection, device_id: str, key: str, severity: str | None) -> bool:
    """DATA-RULES-2540 (D-03): a type counts as critical for muting when the alert fired as critical, its type is critical by default, or
    the generator's saved policy makes it critical (whichever is the strictest)."""
    t = cat.TYPE_BY_KEY.get(key)
    pol = _policy_row(conn, device_id, key)
    return "critical" in (severity, t.severity if t else None, pol["severity"] if pol is not None else None)


def mute(conn: sqlite3.Connection, principal: Any, alert_id: str, hours: int) -> str | None:
    """Mute re-raises of the alert's type on its device for `hours`; returns the end instant, None when the alert is unknown.
    DATA-RULES-2540 (review D-03): a CRITICAL type needs generator.manage (the audited 403 otherwise; generator.view still mutes the other
    severities) and is muted for at most MUTE_CRITICAL_MAX_H hours (a longer request is shortened, the answer's end instant says so). A mute
    only delays: an alert raised meanwhile is told when the mute ends (`_tell_late`); `unmute` ends it early."""
    r = conn.execute("SELECT device_id, alert_key, severity FROM generator_alerts WHERE id = ?", (alert_id,)).fetchone()
    if r is None:
        return None
    critical = is_critical(conn, r["device_id"], r["alert_key"], r["severity"])
    if critical:
        require(conn, principal, "generator.manage", INSTALLATION)
    applied = min(int(hours), MUTE_CRITICAL_MAX_H) if critical else int(hours)
    until = iso_utc(dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=applied))
    conn.execute("INSERT INTO generator_mutes(device_id, alert_key, until, muted_by) VALUES (?,?,?,?) ON CONFLICT(device_id, alert_key) DO UPDATE SET until = excluded.until, muted_by = excluded.muted_by",
                 (r["device_id"], r["alert_key"], until, principal.user_id))
    audit(conn, actor=principal, action="generator.alert.mute", decision="allowed", resource_type="generator_alert", resource_id=alert_id,
          details={"hours": applied, "requested_hours": int(hours), "critical": critical, "device_id": r["device_id"], "key": r["alert_key"], "until": until})
    return until


def unmute(conn: sqlite3.Connection, principal: Any, alert_id: str) -> str:
    """DATA-RULES-2540 (review D-03): end the mute of the alert's type on its device now. 'ok' | 'not_found'; idempotent (audited only when
    a running mute was removed). Needs generator.view only - ending a mute can only make the alerts louder. An alert raised while muted is
    then told on the next pass of the engine (`_tell_late`)."""
    r = conn.execute("SELECT device_id, alert_key FROM generator_alerts WHERE id = ?", (alert_id,)).fetchone()
    if r is None:
        return "not_found"
    m = conn.execute("SELECT until FROM generator_mutes WHERE device_id = ? AND alert_key = ?", (r["device_id"], r["alert_key"])).fetchone()
    conn.execute("DELETE FROM generator_mutes WHERE device_id = ? AND alert_key = ?", (r["device_id"], r["alert_key"]))
    if m is not None and m["until"] > now_iso():
        audit(conn, actor=principal, action="generator.alert.unmute", decision="allowed", resource_type="generator_alert", resource_id=alert_id,
              details={"device_id": r["device_id"], "key": r["alert_key"], "was_until": m["until"]})
    return "ok"


def prune_alerts(conn: sqlite3.Connection, now_ts: float) -> int:
    days = core.int_setting(conn, "alert_retention_days")
    cutoff = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc) - dt.timedelta(days=days))
    conn.execute("DELETE FROM generator_mutes WHERE until < ?", (iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)),))
    return conn.execute("DELETE FROM generator_alerts WHERE cleared_at IS NOT NULL AND cleared_at < ?", (cutoff,)).rowcount


# ---------------------------------------------------------------- routing settings

class RoutingInvalid(ValueError):
    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(code)
        self.code, self.message, self.details = code, message, details or {}


def _policy_dict(r: sqlite3.Row | None) -> dict[str, Any] | None:
    if r is None:
        return None
    try:
        rec = json.loads(r["recipients_json"] or "{}")
    except ValueError:
        rec = {}
    try:
        ch = json.loads(r["channels_json"] or "[]")
    except ValueError:
        ch = []
    return {"enabled": bool(r["enabled"]), "severity": r["severity"], "recipients": {"roles": list(rec.get("roles") or []), "users": list(rec.get("users") or [])},
            "channels": [c for c in ch if c in CHANNELS], "quiet_mode": r["quiet_mode"], "escalate": bool(r["escalate"]), "after_s": r["after_s"], "escalate_after_s": r["escalate_after_s"], "template_he": r["template_he"], "row_version": r["row_version"]}


def list_policies(conn: sqlite3.Connection, device_id: str) -> dict[str, Any]:
    roles = core.roles_of(conn, device_id)
    stored = {r["alert_key"]: r for r in conn.execute("SELECT * FROM generator_alert_policies WHERE device_id = ?", (device_id,)).fetchall()}
    items = []
    for t in cat.ALERT_TYPES:
        ok = cat.type_available(t, roles)
        items.append({"key": t.key, "group": t.group, "title": t.title_he, "title_en": t.title_en, "default_severity": t.severity, "event": t.event, "available": ok,
                      "needs": None if ok else cat.needs_label(t), "needs_en": None if ok else cat.needs_label(t, "en"), "message": t.body, "message_sample": render_preview(None, t.key), "policy": _policy_dict(stored.get(t.key))})
    return {"groups": [{"key": k, "title": v} for k, v in cat.GROUPS], "items": items, "available": sum(1 for i in items if i["available"]), "total": len(items),
            "severity_defaults": severity_defaults(conn, device_id), "severity_channels": list(SEVERITY_CHANNELS), "critical_escalate_after_min": critical_escalate_after_min(conn),
            "channels": list(CHANNELS), "channels_reserved": list(CHANNELS_RESERVED), "quiet_modes": list(QUIET),
            "placeholders": PLACEHOLDERS, "template_max": TEMPLATE_MAX, "note": "ניתוב נשמר כאן; ההתראות תמיד מגיעות למרכז ההתראות, ושליחה בערוצים נוספים נעשית דרכו."}


PLACEHOLDERS = {"name": "שם הגנרטור", "detail": "פירוט הערך (למשל מפלס דלק 18%)", "type": "סוג ההתראה", "severity": "חומרה"}
TEMPLATE_MAX = 500
SAMPLE = {"name": "גנרטור ראשי", "detail": "מפלס הדלק 18%", "type": "מפלס דלק נמוך", "severity": "התראה"}


def validate_template(value: Any) -> str | None:
    """None / empty = the built-in template. Otherwise plain text with only {name} {detail} {type} {severity}; anything else is refused."""
    import string

    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if not isinstance(value, str) or len(value) > TEMPLATE_MAX:
        raise RoutingInvalid("template_invalid", tpl("התבנית חייבת להיות טקסט עד {template_max} תווים.", template_max=TEMPLATE_MAX), {"field": "template_he"})
    try:
        parts = list(string.Formatter().parse(value))
    except ValueError:
        raise RoutingInvalid("template_invalid", "סוגריים מסולסלים לא מאוזנים בתבנית.", {"field": "template_he"}) from None
    bad = sorted({f or "" for _lit, f, spec, conv in parts if f is not None and (f not in PLACEHOLDERS or spec or conv)})
    if bad:
        raise RoutingInvalid("template_invalid", "משתנה לא מוכר בתבנית: " + ", ".join("{" + b + "}" for b in bad), {"field": "template_he", "unknown": bad, "allowed": list(PLACEHOLDERS)})
    return value.strip()


def render_preview(template: str | None, key: str) -> str:
    from . import notify_policy

    return notify_policy.render(SOURCE_PREFIX + key, {**SAMPLE, "type": cat.TYPE_BY_KEY[key].title_he, **({"_template": template} if template else {})})[1]


def _validate_recipients(conn: sqlite3.Connection, value: Any) -> dict[str, list[str]]:
    rec = value or {}
    roles, users = rec.get("roles") or [], rec.get("users") or []
    if not isinstance(roles, list) or not isinstance(users, list) or len(roles) > 10 or len(users) > 100:
        raise RoutingInvalid("validation", "נמענים לא תקינים.", {"field": "recipients"})
    bad = [r for r in roles if r not in ROUTABLE_ROLES]
    if bad:
        raise RoutingInvalid("validation", "תפקיד לא יכול לקבל התראות גנרטור.", {"field": "recipients.roles", "roles": bad})
    known = {r[0] for r in conn.execute("SELECT id FROM users WHERE active = 1").fetchall()}
    missing = [u for u in users if not isinstance(u, str) or u not in known]
    if missing:
        raise RoutingInvalid("validation", "משתמש לא מוכר.", {"field": "recipients.users"})
    return {"roles": sorted(set(roles)), "users": sorted(set(users))}


def _validate_channels(ch: Any, allowed: tuple[str, ...]) -> list[str]:
    if not isinstance(ch, list):
        raise RoutingInvalid("validation", "ערוצים לא תקינים.", {"field": "channels"})
    for c in ch:
        if c in CHANNELS_RESERVED:
            raise RoutingInvalid("channel_reserved", "הערוץ הזה עדיין לא זמין.", {"channel": c})
        if c in CHANNELS and c not in allowed:
            raise RoutingInvalid("channel_unsupported", "הערוץ הזה מוגדר לכל סוג התראה בנפרד.", {"channel": c})
        if c not in CHANNELS and c != "inbox":
            raise RoutingInvalid("validation", "ערוץ לא מוכר.", {"field": "channels"})
    return [c for c in allowed if c in ch]


def validate_policy(conn: sqlite3.Connection, body: dict[str, Any], current: dict[str, Any] | None) -> dict[str, Any]:
    out = dict(current or {"enabled": True, "severity": None, "recipients": {"roles": [], "users": []}, "channels": [], "quiet_mode": "matrix", "escalate": False, "after_s": 0, "escalate_after_s": 0, "template_he": None})
    if "enabled" in body:
        if not isinstance(body["enabled"], bool):
            raise RoutingInvalid("validation", "הערך חייב להיות כן/לא.", {"field": "enabled"})
        out["enabled"] = body["enabled"]
    if "severity" in body:
        if body["severity"] not in cat.SEVERITIES:
            raise RoutingInvalid("validation", "חומרה לא מוכרת.", {"field": "severity"})
        out["severity"] = body["severity"]
    if "recipients" in body:
        out["recipients"] = _validate_recipients(conn, body["recipients"])
    if "channels" in body:
        out["channels"] = _validate_channels(body["channels"], CHANNELS)
    if "quiet_mode" in body:
        if body["quiet_mode"] not in QUIET:
            raise RoutingInvalid("validation", "מצב שעות שקט לא מוכר.", {"field": "quiet_mode"})
        out["quiet_mode"] = body["quiet_mode"]
    if "escalate" in body:
        if not isinstance(body["escalate"], bool):
            raise RoutingInvalid("validation", "הערך חייב להיות כן/לא.", {"field": "escalate"})
        out["escalate"] = body["escalate"]
    if "template_he" in body:
        out["template_he"] = validate_template(body["template_he"])
    for field in ("after_s", "escalate_after_s"):
        if field in body:
            v = body[field]
            if isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= 86400:
                raise RoutingInvalid("validation", "ערך מספרי מחוץ לטווח.", {"field": field})
            out[field] = v
    return out


def _sync_source(conn: sqlite3.Connection, device_id: str, key: str) -> None:
    """Mirror the EFFECTIVE choice of one alert type (its own policy over the default of its severity) onto the CR-018 source policy of THIS generator
    (`generator.<key>@<device id>`), in the same transaction. Nothing chosen at all = the row is removed (the type's defaults, created again on first use)."""
    from . import notify_policy

    t = cat.TYPE_BY_KEY[key]
    src = source_of(device_id, key)
    pol = _policy_dict(_policy_row(conn, device_id, key))
    severity = (pol["severity"] if pol else None) or t.severity
    dflt = severity_defaults(conn, device_id).get(severity)
    if pol is None and (dflt is None or not dflt["channels"]):
        conn.execute("DELETE FROM notify_policies WHERE source = ?", (src,))
        return
    channels = pol["channels"] if pol and pol["channels"] else (dflt["channels"] if dflt else [])
    enabled = pol["enabled"] if pol else True
    ch = {"inbox": True, "webpush": "push" in channels, "email": "email" in channels, "app": "app" in channels, "ha_mobile": False, "whatsapp": "whatsapp" in channels}
    base = notify_policy.default_row(notify_policy.BY_KEY[src])
    conn.execute(
        """INSERT INTO notify_policies(source, enabled, severity, category, after_s, dedupe_window_s, resolve_notice, recipients_json, channels_json, revision, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,1,?)
           ON CONFLICT(source) DO UPDATE SET enabled = excluded.enabled, severity = excluded.severity, after_s = excluded.after_s, recipients_json = excluded.recipients_json,
             channels_json = excluded.channels_json, revision = revision + 1, updated_at = excluded.updated_at""",
        (src, int(enabled), severity, base["category"], 0, base["dedupe_window_s"], int(base["resolve_notice"]), json.dumps({"rule": "generator"}), json.dumps(ch), now_iso()))


def save_policy(conn: sqlite3.Connection, principal: Any, device_id: str, key: str, body: dict[str, Any]) -> dict[str, Any]:
    t = cat.TYPE_BY_KEY[key]
    if not cat.type_available(t, core.roles_of(conn, device_id)):
        raise RoutingInvalid("type_unavailable", "סוג ההתראה דורש חיישן שלא זוהה.", {"key": key})
    row = _policy_row(conn, device_id, key)
    if "row_version" in body and row is not None and body["row_version"] != row["row_version"]:
        raise RoutingInvalid("revision_conflict", "ההגדרה השתנתה בינתיים.", {"row_version": row["row_version"]})
    new = validate_policy(conn, body, _policy_dict(row))
    new["severity"] = new["severity"] or t.severity
    conn.execute(
        """INSERT INTO generator_alert_policies(device_id, alert_key, enabled, severity, recipients_json, channels_json, quiet_mode, escalate, after_s, escalate_after_s, template_he, row_version, updated_by, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,?)
           ON CONFLICT(device_id, alert_key) DO UPDATE SET enabled = excluded.enabled, severity = excluded.severity, recipients_json = excluded.recipients_json, channels_json = excluded.channels_json,
             quiet_mode = excluded.quiet_mode, escalate = excluded.escalate, after_s = excluded.after_s, escalate_after_s = excluded.escalate_after_s, template_he = excluded.template_he,
             row_version = row_version + 1, updated_by = excluded.updated_by, updated_at = excluded.updated_at""",
        (device_id, key, int(new["enabled"]), new["severity"], json.dumps(new["recipients"]), json.dumps(new["channels"]), new["quiet_mode"], int(new["escalate"]), new["after_s"], new["escalate_after_s"], new.get("template_he"), principal.user_id, now_iso()))
    _sync_source(conn, device_id, key)
    audit(conn, actor=principal, action="generator.policy.update", decision="allowed", resource_type="generator_policy", resource_id=f"{device_id}:{key}")
    return _policy_dict(_policy_row(conn, device_id, key)) or {}


def reset_policies(conn: sqlite3.Connection, principal: Any, device_id: str) -> int:
    keys = [r["alert_key"] for r in conn.execute("SELECT alert_key FROM generator_alert_policies WHERE device_id = ?", (device_id,)).fetchall()]
    had_defaults = conn.execute("SELECT 1 FROM generator_severity_routing WHERE device_id = ?", (device_id,)).fetchone() is not None
    conn.execute("DELETE FROM generator_alert_policies WHERE device_id = ?", (device_id,))
    conn.execute("DELETE FROM generator_severity_routing WHERE device_id = ?", (device_id,))
    for k in (list(cat.TYPE_BY_KEY) if had_defaults else keys):
        _sync_source(conn, device_id, k)
    audit(conn, actor=principal, action="generator.policy.reset", decision="allowed", resource_type="generator_device", resource_id=device_id)
    return len(keys)


# ---------------------------------------------------------------- the default routing of a severity (GENALERT-295)

def severity_defaults(conn: sqlite3.Connection, device_id: str) -> dict[str, dict[str, Any] | None]:
    """{severity: {recipients, channels, row_version} | None} - what an alert type inherits when it has no recipients / channels of its own."""
    out: dict[str, dict[str, Any] | None] = {s: None for s in SEVERITIES}
    for r in conn.execute("SELECT * FROM generator_severity_routing WHERE device_id = ?", (device_id,)).fetchall():
        try:
            rec = json.loads(r["recipients_json"] or "{}")
        except ValueError:
            rec = {}
        try:
            ch = json.loads(r["channels_json"] or "[]")
        except ValueError:
            ch = []
        out[r["severity"]] = {"recipients": {"roles": list(rec.get("roles") or []), "users": list(rec.get("users") or [])}, "channels": [c for c in SEVERITY_CHANNELS if c in ch], "row_version": r["row_version"]}
    return out


def save_severity_routing(conn: sqlite3.Connection, principal: Any, device_id: str, severity: str, body: dict[str, Any]) -> dict[str, Any]:
    if severity not in SEVERITIES:
        raise RoutingInvalid("validation", "חומרה לא מוכרת.", {"field": "severity"})
    cur = severity_defaults(conn, device_id)[severity]
    version = cur["row_version"] if cur else 0  # 0: nothing was set
    if "row_version" in body and (body["row_version"] or 0) != version:
        raise RoutingInvalid("revision_conflict", "ההגדרה השתנתה בינתיים.", {"row_version": version})
    rec = _validate_recipients(conn, body["recipients"]) if "recipients" in body else (cur["recipients"] if cur else {"roles": [], "users": []})
    ch = _validate_channels(body["channels"], SEVERITY_CHANNELS) if "channels" in body else (cur["channels"] if cur else [])
    conn.execute(
        """INSERT INTO generator_severity_routing(device_id, severity, recipients_json, channels_json, row_version, updated_by, updated_at) VALUES (?,?,?,?,1,?,?)
           ON CONFLICT(device_id, severity) DO UPDATE SET recipients_json = excluded.recipients_json, channels_json = excluded.channels_json, row_version = row_version + 1,
             updated_by = excluded.updated_by, updated_at = excluded.updated_at""",
        (device_id, severity, json.dumps(rec), json.dumps(ch), principal.user_id, now_iso()))
    for k in cat.TYPE_BY_KEY:
        _sync_source(conn, device_id, k)
    audit(conn, actor=principal, action="generator.severity_routing.update", decision="allowed", resource_type="generator_severity_routing", resource_id=f"{device_id}:{severity}")
    return severity_defaults(conn, device_id)[severity] or {}


def effective_routing(conn: sqlite3.Connection, device_id: str, key: str, severity: str | None = None) -> dict[str, Any] | None:
    """The routing an alert of this type reaches today: its own recipients / channels, else the default of the severity it fires with. None = the type is switched off."""
    pol = _policy_dict(_policy_row(conn, device_id, key))
    if pol is not None and not pol["enabled"]:
        return None
    sev = severity or (pol["severity"] if pol else None) or cat.TYPE_BY_KEY[key].severity
    dflt = severity_defaults(conn, device_id).get(sev)
    own = pol["recipients"] if pol and (pol["recipients"]["roles"] or pol["recipients"]["users"]) else None
    return {"severity": sev, "recipients": own or (dflt["recipients"] if dflt else {"roles": [], "users": []}),
            "channels": (pol["channels"] if pol and pol["channels"] else (dflt["channels"] if dflt else [])), "inherited": own is None}


# ---------------------------------------------------------------- what the notification pipeline asks (escalation, quiet hours, recipients)

def _split_source(source: str) -> tuple[str, str]:
    """`generator.<key>@<device id>` -> (key, device id); ("", "") for any other source."""
    if not source.startswith(SOURCE_PREFIX):
        return "", ""
    key, _, dev = source[len(SOURCE_PREFIX):].partition("@")
    return key, dev


def critical_escalate_after_min(conn: sqlite3.Connection) -> int:
    """Minutes before an unacknowledged CRITICAL generator alert goes to the system administrators: the generator setting, else the installation's escalation delay."""
    from . import notify_settings as nsettings

    try:
        v = int(core.jget(conn, "generator.critical_escalate_after_min", 0))
    except (TypeError, ValueError):
        v = 0
    return min(max(v, 1), 1440) if v else int(nsettings.load(conn)["escalation"]["after_min"])


def escalation_after_min(conn: sqlite3.Connection, source: str, severity: str) -> int | None:
    """When (minutes after the alert opens) an unacknowledged row of this generator source goes to the administrators; None = it never does.
    CRITICAL always escalates (GENALERT-295, lead recommendation after the NMC lab check): after the type's own delay when its escalation is on and has
    one, else after the generator's critical delay. Every other severity escalates only when the type's own escalation is on."""
    key, dev = _split_source(source)
    pol = _policy_dict(_policy_row(conn, dev, key)) if key and dev else None
    own = max(1, round(pol["escalate_after_s"] / 60)) if pol and pol["escalate"] and pol["escalate_after_s"] else None
    if severity == "critical" or (pol is not None and pol["escalate"]):
        return own or critical_escalate_after_min(conn)
    return None


def quiet_mode_of(conn: sqlite3.Connection, n: dict[str, Any]) -> str:
    """The quiet-hours choice of the notification's alert type: pass | matrix | hold. CRITICAL is never held by the caller, whatever this says."""
    key, dev = _split_source(str(n.get("source") or ""))
    row = _policy_row(conn, dev, key) if key and dev else None
    return row["quiet_mode"] if row is not None and row["quiet_mode"] in QUIET else "matrix"


def recipient_users(conn: sqlite3.Connection, n: dict[str, Any]) -> list[str]:
    """The `generator` recipient rule of services/notify.recipients_for: the routing of the notification's device and alert type - the type's own
    recipients, else the default of the severity the alert fired with. Roles are resolved by the shared expansion (services/notify_recipients.expand,
    as for the elevator, temperature and water alerts): live bindings only (not revoked, `allow`, not expired), held directly or through a group,
    active users only (OWNER-R32-BACKEND-2438, owner decision O1 (a), review 04:F02). The caller intersects the result with visibility
    (generator.view at installation scope), so role AND scope both apply. Nothing chosen = no recipients (routing starts empty)."""
    key, _dev = _split_source(str(n.get("source") or ""))
    if not key or key not in cat.TYPE_BY_KEY:
        return []
    eff = effective_routing(conn, str(n.get("subject_id") or ""), key, n.get("severity") if n.get("severity") in SEVERITIES else None)
    if eff is None:
        return []
    rec = {"users": eff["recipients"]["users"], "roles": eff["recipients"]["roles"]}  # a generator choice names no groups
    ok = []
    for uid in notify_recipients.expand(conn, rec, ROUTABLE_ROLES):
        p = principal_of(conn, uid)
        if p is not None and authorize(conn, p, "generator.view", INSTALLATION).allowed:
            ok.append(uid)
    return ok


register_reset(__name__, ("_SINCE", "_PREV", "_TOLD_LATE", "_BATTERY_HISTORY_READ"), reset)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
