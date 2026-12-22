"""MONTHLY-REPORT-EMAIL-2650: the sections the monthly building report gained in 2.64.0 and the rule that keeps an empty section out of it.

New sections (each from data Arx already keeps; nothing is asked of a device or of Home Assistant):

* `water`     - litres per meter of the local calendar month from the water store (`water.db`, services/water_meters.py), the previous
                month and the same month last year over the same number of days, the data coverage, the month's water alerts by kind
                (`water_alert_events`) and the total per local day (the PDF's column chart). Needs `water.view`; `module_off` while the
                water module (`water.enabled`) is off.
* `incidents` - the live incidents (`incidents`, CR-LIVEEVENT100): opened, closed, open at the end of the month, by source and by
                floor, the median time to acknowledge and to close. Never a title or a note (a person may have typed a name there).
                Needs `events.read`; `module_off` while `incident.enabled` is off.
* `costs`     - the vendors' cost claims of the service requests (services/tickets/costs_report.py): approved and waiting for
                approval, per currency (never summed across currencies) and per department, with the labour / parts / travel / other
                split. Every claim passes the module's own rule (its ticket visible to the caller AND tickets.costs.view on its place).
                Vendor names are left out (a vendor may be a private person).
* `uptime`    - the availability of every enabled camera and recorder: the share of the month (from the moment the device was added)
                not covered by its disconnection notifications (`camera.offline`; `recorder.unreachable` and, for the first recorder,
                `nvr.offline`), and for a camera not covered by its recorder's either (REPORT-UPTIME-2650: the cameras of a recorder that
                is down get no alert of their own). Measured from those notifications only: a break shorter than the alert's waiting time
                (`wait_min`) is not counted, and time in which Arx itself was not running is not counted as down - `up_note` says so
                under the table. A recorder's quiet notice or short silence of a version before 2.64.1 is not counted for its cameras
                (`_spared`, from the moment `mark_upgrade` stored); `old_note` says so in the month such a row was left out.
                REPORT-MORE-2670: a camera a deny takes away from the reader is left out and counted (`hidden`), as the recording
                section does (REPORTS-SCOPE-2660).

THE EMPTY-SECTION RULE (`has_data`): a section with nothing measured in the month - no meter, unit, elevator, camera or device, no
service request, incident or claim - is left out of the report with the reason `no_data` (the cover lists it), never printed as an
empty table. A section that measured something and found it fine (every camera at 100 %, no alarm) IS shown: "all fine" is news.

Read-only, except `mark_upgrade`, which stores one setting once at start-up. Labels are merged into building_report.LABELS at import; nothing
here imports building_report at module level."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
import time
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from ..count_form import fmt
from ..recorder_scope import PRIMARY
from . import insights_common as ic

TOP = 8
WATER_KINDS = ("night_flow", "abnormal", "burst", "offline", "health")
INCIDENT_SOURCES = ("alarm", "event", "notification", "manual")
COST_KINDS = ("labor_minor", "parts_minor", "travel_minor", "other_minor")
# a number as the report prints it: an optional sign, an optional currency sign, digits with separators, an optional percent sign
_NUM = re.compile(r"(?<!\w)([+\-\u2212]?[\u20aa$\u20ac]?\d[\d,.]*%?)")
_LEADS = frozenset("+-\u2212\u20aa$\u20ac")


def rtl_numbers(text: str) -> str:
    """Review 4: in a right-to-left line a leading "+" / "-" (and a currency sign) is neutral and lands on the far side of the number
    ("3.6%+", "6.8%-"). A left-to-right mark before every signed number, amount and percentage makes the whole token one left-to-right run
    (the mark is strong L: the digits become L, the sign between two L's is L): "+3.6%", "-6.8%", "₪1,200". fpdf2 does not honour the
    isolates (LRI / PDI), so the mark is used, as on the English page. Re-review L3: shared here (pure text) - the fallback engine, the
    e-mail and the WhatsApp text import it from this module."""
    def mark(m: re.Match[str]) -> str:
        t = m.group(1)
        return "\u200e" + t if t[0] in _LEADS or t.endswith("%") else t
    return _NUM.sub(mark, text)


CURRENCY_SIGN = {"ILS": "₪", "USD": "$", "EUR": "€", "GBP": "£", "CHF": "CHF", "CAD": "CA$", "AUD": "A$"}

LABELS_EXTRA: dict[str, dict[str, str]] = {
    "he": {
        # the new sections
        "costs": "עלויות שירות", "water": "מים", "incidents": "אירועים", "uptime": "זמינות מצלמות ומקליטים",
        # water
        "m3": "מ״ק", "water_meter": "מונה מים", "water_alerts": "התראות מים", "daily_m3": "צריכה יומית (מ״ק)",
        "wk_night_flow": "זרימה בלילה", "wk_abnormal": "צריכה חריגה", "wk_burst": "זרימה חריגה פתאומית", "wk_offline": "מונה לא מדווח",
        "wk_health": "תקינות המונה", "kind": "סוג", "count": "מספר",
        "s_water": "{v} מ״ק · {d} מול חודש קודם · {a} התראות",
        # incidents
        "inc_opened": "נפתחו", "inc_closed": "נסגרו", "inc_open_end": "פתוחים בסוף החודש", "inc_ack": "זמן אישור חציוני",
        "inc_close": "זמן סגירה חציוני", "inc_by_source": "לפי מקור", "inc_by_floor": "לפי קומה", "floor": "קומה", "whole_site": "כל האתר",
        "src_alarm": "מערכת האזעקה", "src_event": "אירוע ממצלמה או חיישן", "src_notification": "התראת מערכת", "src_manual": "נפתח ידנית",
        "source": "מקור", "s_incidents": "{o} נפתחו · {c} נסגרו · אישור חציוני {a}",
        # costs
        "cost_approved": "אושר לתשלום", "cost_pending": "ממתין לאישור", "cost_claims": "דרישות תשלום", "cost_tickets": "בקשות שירות",
        "currency": "מטבע", "k_labor": "עבודה", "k_parts": "חלקים", "k_travel": "נסיעות", "k_other": "אחר", "cost_split": "פירוט לפי סוג",
        "cost_by_department": "לפי מחלקה", "s_costs": "{a} אושרו · {p} ממתינים לאישור",
        # uptime
        "availability": "זמינות", "up_cameras": "מצלמות", "up_recorders": "מקליטים", "up_full": "בזמינות מלאה", "up_avg": "זמינות ממוצעת",
        "up_outages": "הפסקות", "up_down": "זמן השבתה", "up_lowest": "הזמינות הנמוכה ביותר", "recorder_name": "מקליט",
        "up_all_full": "כל המצלמות והמקליטים היו זמינים לאורך כל החודש.",
        "up_all_full_from": "כל המצלמות והמקליטים היו זמינים מאז תחילת המדידה, {d}.",
        "up_all_full_cameras": "כל המצלמות היו זמינות לאורך כל החודש.",
        "up_all_full_cameras_from": "כל המצלמות היו זמינות מאז תחילת המדידה, {d}.",
        # REPORT-MORE-2670: cameras taken away by a deny are not shown (the sentence `rec_hidden` says how many); the recorders' waiting time
        "up_all_full_shown": "כל המצלמות המוצגות היו זמינות לאורך כל החודש.",
        "up_all_full_shown_from": "כל המצלמות המוצגות היו זמינות מאז תחילת המדידה, {d}.",
        "up_range": "{a} עד {b}",
        "no_camera_faults_shown": "לא היו תקלות במצלמות המוצגות או במקליטים בחודש הזה.",
        "up_old_note": "לפני עדכון המערכת ב־{d}, התראות מידע על מקליטים והפסקות מקליט של פחות מ־5 דק׳ נספרו למקליט בלבד, לא למצלמות שלו.",
        "up_note": "נמדד לפי התראות הניתוק של המערכת, מרגע ההתראה. הפסקה קצרה מזמן ההמתנה של ההתראה (כרגע {c} דק׳ למצלמה ו־{r} דק׳ "
                   "למקליט) לא נספרת, והפסקה שהתחילה והסתיימה בזמן שהמערכת לא פעלה לא נראית. כשמקליט לא זמין גם המצלמות שלו נספרות כלא "
                   "זמינות, אלא אם הווידאו שלו נבדק ופועל; במספר ההפסקות זו הפסקה אחת.",
        "up_note_cameras": "נמדד לפי התראות הניתוק של המערכת, מרגע ההתראה. הפסקה קצרה מזמן ההמתנה של ההתראה (כרגע {c} דק׳ למצלמה) לא נספרת, "
                           "והפסקה שהתחילה והסתיימה בזמן שהמערכת לא פעלה לא נראית. התראות הניתוק של המקליטים כבויות, ולכן ייתכן שהפסקות של "
                           "מקליטים חסרות כאן, גם אצל המצלמות שלהם.",
        "up_down_all": "זמן השבתה, כל המצלמות יחד",
        "s_uptime": "{p} זמינות מצלמות · {n} הפסקות",
        "up_from": "נמדד מ־{d}",
        "why_source_off": "התראות הניתוק של המצלמות כבויות, ולכן הזמינות לא נמדדה",
        "why_short_history": "היסטוריית ההתראות שמורה לפחות ממחצית החודש, ולכן הזמינות לא נמדדה",
        "cost_split_scaled": "פירוט לפי סוג (יחסי לסכום שאושר)",
        # the cover, the contents and the reasons a section was left out
        "cover_period": "תקופת הדוח", "cover_prepared": "הופק", "contents": "בדוח הזה", "omitted_title": "לא נכללו בדוח", "nothing_title": "אין מה לדווח החודש",
        "why_not_permitted": "אין הרשאה לפרק הזה", "why_module_off": "המודול כבוי באתר", "why_switch_off": "הפרק כבוי בהגדרות",
        "why_no_night": "לא נבדק אף לילה בחודש הזה",
        "why_no_data": "לא היו נתונים בחודש הזה", "page_of": "עמוד {n} מתוך {total}", "highlights": "עיקרי החודש",
        "daily_kwh": "צריכה יומית (קוט״ש)", "avg_line": "הקו המקווקו: הממוצע היומי", "no_camera_faults": "לא היו תקלות מצלמה או מקליט בחודש הזה.",
        "temp_all_fine": "כל היחידות נשארו בטווח לאורך החודש.",
        "m1": "ינואר", "m2": "פברואר", "m3_": "מרץ", "m4": "אפריל", "m5": "מאי", "m6": "יוני", "m7": "יולי", "m8": "אוגוסט",
        "m9": "ספטמבר", "m10": "אוקטובר", "m11": "נובמבר", "m12": "דצמבר",
    },
    "en": {
        "costs": "Service costs", "water": "Water", "incidents": "Incidents", "uptime": "Camera and recorder availability",
        "m3": "m³", "water_meter": "Water meter", "water_alerts": "Water alerts", "daily_m3": "Daily consumption (m³)",
        "wk_night_flow": "Night flow", "wk_abnormal": "Abnormal consumption", "wk_burst": "Sudden high flow", "wk_offline": "Meter not reporting",
        "wk_health": "Meter health", "kind": "Kind", "count": "Count",
        "s_water": "{v} m³ · {d} vs previous month · {a} alerts",
        "inc_opened": "Opened", "inc_closed": "Closed", "inc_open_end": "Open at month end", "inc_ack": "Median time to acknowledge",
        "inc_close": "Median time to close", "inc_by_source": "By source", "inc_by_floor": "By floor", "floor": "Floor", "whole_site": "Whole site",
        "src_alarm": "Alarm system", "src_event": "Camera or sensor event", "src_notification": "System notification", "src_manual": "Opened by hand",
        "source": "Source", "s_incidents": "{o} opened · {c} closed · median acknowledge {a}",
        "cost_approved": "Approved for payment", "cost_pending": "Waiting for approval", "cost_claims": "Payment claims", "cost_tickets": "Service requests",
        "currency": "Currency", "k_labor": "Labour", "k_parts": "Parts", "k_travel": "Travel", "k_other": "Other", "cost_split": "Split by kind",
        "cost_by_department": "By department", "s_costs": "{a} approved · {p} waiting for approval",
        "availability": "Availability", "up_cameras": "Cameras", "up_recorders": "Recorders", "up_full": "Fully available", "up_avg": "Average availability",
        "up_outages": "Outages", "up_down": "Down time", "up_lowest": "Lowest availability", "recorder_name": "Recorder",
        "up_all_full": "Every camera and recorder was available for the whole month.",
        "up_all_full_from": "Every camera and recorder was available since the measurement began, {d}.",
        "up_all_full_cameras": "Every camera was available for the whole month.",
        "up_all_full_cameras_from": "Every camera was available since the measurement began, {d}.",
        "up_all_full_shown": "Every camera shown was available for the whole month.",
        "up_all_full_shown_from": "Every camera shown was available since the measurement began, {d}.",
        "up_range": "{a} to {b}",
        "no_camera_faults_shown": "There were no faults of the cameras shown or of the recorders this month.",
        "up_old_note": "Before the system update on {d}, information notices about recorders and recorder breaks shorter than 5 minutes were "
                       "counted for the recorder only, not for its cameras.",
        "up_note": "Measured from the system's disconnection alerts, from the moment of the alert. A break shorter than the alert's "
                   "waiting time (now {c} min for a camera and {r} min for a recorder) is not counted, and a break that began and ended "
                   "while Arx was not running is not seen. While a recorder is unavailable its cameras count as unavailable too, unless "
                   "its video was checked and works; in the number of outages this is one outage.",
        "up_note_cameras": "Measured from the system's disconnection alerts, from the moment of the alert. A break shorter than the alert's "
                           "waiting time (now {c} min for a camera) is not counted, and a break that began and ended while Arx was not running is "
                           "not seen. The recorder disconnection alerts are off, so outages of recorders may be missing here, for their cameras "
                           "too.",
        "up_down_all": "Down time, all cameras together",
        "s_uptime": "{p} camera availability · {n} outages",
        "up_from": "Measured from {d}",
        "why_source_off": "The camera disconnection alerts are off, so availability was not measured",
        "why_short_history": "The alert history covers less than half of the month, so availability was not measured",
        "cost_split_scaled": "Split by kind (in proportion to the approved amount)",
        "cover_period": "Report period", "cover_prepared": "Generated", "contents": "In this report", "omitted_title": "Not included in this report", "nothing_title": "Nothing to report this month",
        "why_not_permitted": "No permission for this section", "why_module_off": "The module is off at this site", "why_switch_off": "The section is off in the settings",
        "why_no_night": "No night was checked this month",
        "why_no_data": "There was no data this month", "page_of": "Page {n} of {total}", "highlights": "The month at a glance",
        "daily_kwh": "Daily consumption (kWh)", "avg_line": "Dashed line: the daily average", "no_camera_faults": "There were no camera or recorder faults this month.",
        "temp_all_fine": "Every unit stayed within its range for the whole month.",
        "m1": "January", "m2": "February", "m3_": "March", "m4": "April", "m5": "May", "m6": "June", "m7": "July", "m8": "August",
        "m9": "September", "m10": "October", "m11": "November", "m12": "December",
    },
}

EXTRA_SECTIONS = ("costs", "water", "incidents", "uptime")


def month_name(month: str, lang: str) -> str:
    """'2026-11' -> 'נובמבר 2026' / 'November 2026' (the cover and the band)."""
    try:
        y, m = int(month[:4]), int(month[5:7])
    except ValueError:
        return month
    key = "m3_" if m == 3 else f"m{m}"  # "m3" is the cubic-metre unit
    words = LABELS_EXTRA.get(lang, LABELS_EXTRA["he"])
    return f"{words.get(key, month)} {y}" if 1 <= m <= 12 else month


def _median(values: list[float]) -> float | None:
    if not values:
        return None
    v = sorted(values)
    n = len(v)
    return v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2


def _clip(a: float, b: float | None, lo: float, hi: float) -> tuple[float, float] | None:
    s, e = max(a, lo), min(b if b is not None else hi, hi)
    return (s, e) if e > s else None


# ---------------------------------------------------------------- water

def _month_days(tz: ZoneInfo, lo: int, hi: int) -> tuple[dt.date, dt.date]:
    d0 = dt.datetime.fromtimestamp(lo, dt.timezone.utc).astimezone(tz).date()
    d1 = dt.datetime.fromtimestamp(hi - 1, dt.timezone.utc).astimezone(tz).date() + dt.timedelta(days=1)
    return d0, d1


def comparison_spans(d0: dt.date, d1: dt.date) -> tuple[tuple[dt.date, dt.date], tuple[dt.date, dt.date]]:
    """(previous month, same month last year) over the same number of days as [d0, d1) when the month is still running, else whole
    months (the electricity section's rule, review CU3-24). A 29 February start of last year is the 28th."""
    p0 = (d0 - dt.timedelta(days=1)).replace(day=1)
    ly0 = d0.replace(year=d0.year - 1)
    ly1 = d1.replace(year=d1.year - 1) if not (d1.month == 2 and d1.day == 29) else d1.replace(year=d1.year - 1, day=28)
    p1 = d0
    month_end = (d0.replace(day=28) + dt.timedelta(days=4)).replace(day=1)
    if d1 < month_end:
        days = (d1 - d0).days
        p1 = min(d0, p0 + dt.timedelta(days=days))
        ly1 = ly0 + dt.timedelta(days=days)
    return (p0, p1), (ly0, ly1)


def water(conn: sqlite3.Connection, store: Any, tz: ZoneInfo, lo: int, hi: int) -> dict[str, Any]:
    """Litres per meter (shown in m³), the comparisons, coverage, alerts by kind and the per-day total."""
    alerts = _water_alerts(conn, lo, hi)
    if store is None:
        return {"available": False, "meters": [], "daily": [], **alerts}
    d0, d1 = _month_days(tz, lo, hi)
    (p0, p1), (ly0, ly1) = comparison_spans(d0, d1)
    days = max(1, (d1 - d0).days)
    meters = []
    per_day: dict[dt.date, float] = {}
    rows = conn.execute("SELECT id, display_name FROM water_meters WHERE medium = 'water' AND (status <> 'retired' OR retired_at >= ?) "
                        "ORDER BY display_name", (ic.iso(lo),)).fetchall()
    for m in rows:
        cur = store.daily(m["id"], d0, d1)
        litres = sum(r[0] for r in cur.values() if r[1] > 0) / 1000 if cur else None
        cov = round(sum(min(1.0, r[1] / max(1, r[2])) for r in cur.values()) / days * 100) if cur else 0
        for day, r in cur.items():
            if r[1] > 0:
                per_day[day] = per_day.get(day, 0.0) + r[0] / 1000

        def total(a: dt.date, b: dt.date, mid: str = m["id"]) -> float | None:
            got = store.daily(mid, a, b)
            return round(sum(r[0] for r in got.values() if r[1] > 0) / 1_000_000, 2) if got else None

        meters.append({"name": m["display_name"], "m3": round(litres / 1000, 2) if litres is not None else None,
                       "prev_m3": total(p0, p1), "last_year_m3": total(ly0, ly1), "coverage": cov})
    tot = round(sum(x["m3"] or 0 for x in meters), 2)
    ptot = round(sum(x["prev_m3"] or 0 for x in meters), 2)
    daily = []
    d = d0
    while d < d1:
        v = per_day.get(d)
        daily.append({"date": d.isoformat(), "m3": round(v / 1000, 3) if v is not None else None})
        d += dt.timedelta(days=1)
    return {"available": True, "meters": meters, "total_m3": tot, "prev_total_m3": ptot,
            "change_pct": round((tot - ptot) / ptot * 100, 1) if ptot else None, "daily": daily, **alerts}


def _water_alerts(conn: sqlite3.Connection, lo: int, hi: int) -> dict[str, Any]:
    try:
        rows = conn.execute("SELECT kind, severity FROM water_alert_events WHERE opened_at >= ? AND opened_at < ?", (ic.iso(lo), ic.iso(hi))).fetchall()
    except sqlite3.Error:  # a database before the water alerts: none
        rows = []
    by = {k: 0 for k in WATER_KINDS}
    for r in rows:
        if r["kind"] in by:
            by[r["kind"]] += 1
    return {"alerts": len(rows), "alarms": sum(1 for r in rows if r["severity"] == "alarm"),
            "alert_kinds": [{"kind": k, "count": n} for k, n in by.items() if n]}


# ---------------------------------------------------------------- incidents

def incidents(conn: sqlite3.Connection, lo: int, hi: int, hidden: frozenset[str] = frozenset()) -> dict[str, Any]:
    a, b = ic.iso(lo), ic.iso(hi)
    rows = conn.execute("SELECT id, source, floor_id, opened_at, acked_at, closed_at, status FROM incidents "
                        "WHERE (opened_at >= ? AND opened_at < ?) OR (closed_at >= ? AND closed_at < ?) "
                        "OR (opened_at < ? AND (closed_at IS NULL OR closed_at >= ?))", (a, b, a, b, b, b)).fetchall()
    rows = [r for r in rows if r["id"] not in hidden]  # PAGE-ACCESS-2770-SWEEP: started at a camera or a recorder closed to the reader
    opened = [r for r in rows if a <= r["opened_at"] < b]
    closed = [r for r in rows if r["closed_at"] and a <= r["closed_at"] < b]
    open_end = [r for r in rows if r["opened_at"] < b and (not r["closed_at"] or r["closed_at"] >= b)]
    ack = [(ic.ts_of(r["acked_at"]) - ic.ts_of(r["opened_at"])) / 60 for r in opened if r["acked_at"]]
    close = [(ic.ts_of(r["closed_at"]) - ic.ts_of(r["opened_at"])) / 60 for r in closed]
    by_source = {s: 0 for s in INCIDENT_SOURCES}
    for r in opened:
        if r["source"] in by_source:
            by_source[r["source"]] += 1
    floors = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM floors").fetchall()}
    by_floor: dict[str | None, int] = {}
    for r in opened:
        key = r["floor_id"] if r["floor_id"] in floors else None
        by_floor[key] = by_floor.get(key, 0) + 1
    floor_rows = sorted(({"name": floors[k] if k else None, "count": n} for k, n in by_floor.items()), key=lambda x: (-x["count"], x["name"] or ""))[:TOP]
    med_ack, med_close = _median(ack), _median(close)
    return {"opened": len(opened), "closed": len(closed), "open_end": len(open_end),
            "median_ack_min": round(med_ack, 1) if med_ack is not None else None, "median_close_min": round(med_close, 1) if med_close is not None else None,
            "by_source": [{"source": s, "count": n} for s, n in by_source.items() if n], "by_floor": floor_rows}


# ---------------------------------------------------------------- service costs

def costs(conn: sqlite3.Connection, principal: Any, lo: int, hi: int) -> dict[str, Any]:
    """The month's claims the caller may see (the costs report's own visibility rule), approved (period = approval) and waiting for
    approval (period = submission), per currency and per department."""
    from .tickets import access as ta
    from .tickets import costs_report as cr

    if principal is None:  # no caller to judge the visibility by: nothing is shown
        return {"totals": [], "departments": [], "claims": 0}
    viewer = ta.Viewer(conn, principal)
    rows = cr.visible_rows(conn, viewer, cr.Filters(group_by="department", date_from=ic.iso(lo), date_to=ic.iso(hi)))
    totals: dict[str, dict[str, Any]] = {}
    depts: dict[tuple[str, str], dict[str, Any]] = {}
    for r in rows:
        cur = r["currency"]
        settled = r["status"] in ("approved", "paid") and r["approved_total_minor"] is not None
        amount = int(r["approved_total_minor"] if settled else r["total_minor"])
        bucket = "approved_minor" if r["status"] in ("approved", "paid") else "pending_minor"
        t = totals.setdefault(cur, {"currency": cur, "approved_minor": 0, "pending_minor": 0, "claims": 0, "_tickets": set(),
                                    **{k: 0 for k in COST_KINDS}})
        name = str(r["snapshot"].get("department") or "")
        g = depts.setdefault((name, cur), {"name": name, "currency": cur, "approved_minor": 0, "pending_minor": 0, "claims": 0})
        for x in (t, g):
            x[bucket] += amount
            x["claims"] += 1
        t["_tickets"].add(r["ticket_id"] or r["claim_id"])
        if bucket == "approved_minor":
            parts, scaled = split_within(r, amount)
            for k in COST_KINDS:
                t[k] += parts[k]
            t["split_scaled"] = bool(t.get("split_scaled")) or scaled
    out_totals = []
    for cur in sorted(totals):
        t = dict(totals[cur])
        t["tickets"] = len(t.pop("_tickets"))
        t["split_scaled"] = bool(t.get("split_scaled"))
        out_totals.append(t)
    out_depts = sorted(depts.values(), key=lambda x: (x["currency"], -(x["approved_minor"] + x["pending_minor"]), x["name"]))[:TOP * 2]
    return {"totals": out_totals, "departments": out_depts, "claims": len(rows)}


def split_within(r: Any, approved: int) -> tuple[dict[str, int], bool]:
    """Review 8: a claim's labour / parts / travel / other as claimed, or - when they add up to more than the amount approved (a partial
    approval) - in proportion to that amount, the rounding remainder on the largest parts, so the parts never add up to more than the whole.
    (parts, scaled)."""
    raw = {k: max(0, int(r[k] or 0)) for k in COST_KINDS}
    whole = sum(raw.values())
    approved = max(0, int(approved))
    if whole <= approved:
        return raw, False
    out = {k: v * approved // whole for k, v in raw.items()}
    rest = approved - sum(out.values())
    for k in sorted(COST_KINDS, key=lambda k: (-(raw[k] * approved % whole), COST_KINDS.index(k)))[:rest]:
        out[k] += 1
    return out, True


def money(minor: int | None, currency: str) -> str:
    """12345 ILS -> '₪123.45' (whole amounts without the agorot: '₪1,200'). The number is left-to-right inside a Hebrew line."""
    if minor is None:
        return "—"
    sign = CURRENCY_SIGN.get(currency, currency)
    whole, part = divmod(abs(int(minor)), 100)
    text = f"{whole:,}" + (f".{part:02d}" if part else "")
    return ("-" if minor < 0 else "") + sign + text


# ---------------------------------------------------------------- availability

def _policy(conn: sqlite3.Connection, source: str) -> tuple[bool, float]:
    """Whether the notification source is on and how long its condition must last before it alerts, in seconds: its policy row, else the
    source's defaults (nothing is written here, as `notify_policy.get_policy` does on a connection that may write)."""
    from . import notify_policy as npol

    try:
        r = conn.execute("SELECT enabled, after_s FROM notify_policies WHERE source = ?", (source,)).fetchone()
    except sqlite3.Error:
        r = None
    if r is None:
        spec = npol.BY_KEY.get(source)
        if spec is None:
            return True, 0.0
        r = npol.default_row(spec)
    return bool(r["enabled"]), float(r["after_s"] or 0)


def _wait_min(conn: sqlite3.Connection, recorders: set[str] | None = None) -> dict[str, float | None]:
    """REPORT-UPTIME-2650: the minutes a break lasts before it is told, as set now: a camera's alert waits its policy's delay, a recorder's the
    longer of `offline_after_min` (recorder_health.THRESHOLDS) and its policy's. `recorder` is None while the recorders' alerts are off.
    REPORT-MORE-2670 (review R1-5): the first recorder is also told by its own alert, `nvr.offline`, after that alert's delay - whichever of
    the two comes first (recorder_health.tick holds `recorder.unreachable` back while an `nvr.offline` is open). So among the `recorders`
    listed, the first one waits the shorter of the two: `recorder` is the longest wait of a listed recorder, `recorder_low` the shortest
    when it is shorter (the note then says "2 to 5 min")."""
    from .recorder_health import thresholds

    def minutes(s: float) -> float:
        v = round(s / 60, 1)
        return int(v) if v == int(v) else v

    on, hold = _policy(conn, "recorder.unreachable")
    out: dict[str, float | None] = {"camera": minutes(_policy(conn, "camera.offline")[1]), "recorder": None}
    if not on:
        return out
    base = max(hold, thresholds(conn)["offline_after_min"] * 60)
    waits = [base]
    if recorders is not None:
        first_on, first_hold = _policy(conn, "nvr.offline")
        waits = [min(base, first_hold) if rid == PRIMARY and first_on else base for rid in recorders] or [base]
    out["recorder"] = minutes(max(waits))
    if minutes(min(waits)) != out["recorder"]:
        out["recorder_low"] = minutes(min(waits))
    return out


def _video_plays(note: sqlite3.Row) -> bool:
    """The quiet notice of 2.64.1 about a recorder that does not answer queries while a check of Arx got a picture from it: nobody lost its
    cameras. A row above `info` was a recorder without video for a part of its time (a severity never goes down), and a quiet notice without
    that sentence is of an older version, where no check stood behind it: both count."""
    from . import notify_policy as npol

    if note["severity"] != "info":
        return False
    try:
        detail = json.loads(note["params_json"] or "{}")[npol.I18N_PARAM]["keys"]["detail"]
        return bool(detail["k"] == "note.recorder.err.api_ok")
    except (ValueError, KeyError, TypeError):
        return False


def _retention_days(conn: sqlite3.Connection) -> int:
    """How long resolved notifications are kept (notify_settings.retention_days; services/notify.retention_sweep deletes them after)."""
    try:
        r = conn.execute("SELECT retention_days FROM notify_settings WHERE id = 1").fetchone()
    except sqlite3.Error:
        r = None
    try:
        return max(1, int(r["retention_days"])) if r is not None else 30
    except (TypeError, ValueError):
        return 30


DISCONNECTED = ("camera.offline", "recorder.unreachable", "nvr.offline")  # the alerts that say a camera / a recorder is not available
Spans = dict[str, list[tuple[float, float]]]

# REPORT-UPTIME-2650, review R1-1 (the lead's decision, 15.12): the recorder rows of the versions before 2.64.1 that take nothing from the cameras
UPGRADE_KEY = "report.uptime.upgrade"  # {"at", "version", "how"}: when the site first ran the recorder alerts of 2.64.1 (`mark_upgrade`)
NEW_ALERTS = (2, 64, 1)  # RECORDER-DOWN-2641: the version from which a quiet notice of a recorder stands on a check of its video
OLD_SHORT_S = 300  # a silence of an older version shorter than this is not counted for the cameras (`up_old_note` says 5 minutes)
_VERSION = re.compile(r"(\d+)\.(\d+)\.(\d+)")
_COPY_NOTE = re.compile(r"before upgrade (\S+) -> (\S+)")  # the note of backup.pre_upgrade's safety copy


def _ver(text: Any) -> tuple[int, int, int] | None:
    m = _VERSION.match(str(text or ""))
    return (int(m[1]), int(m[2]), int(m[3])) if m else None


def upgrade_at(conn: sqlite3.Connection) -> float | None:
    """The moment the site first ran the recorder alerts of 2.64.1 (`mark_upgrade`), or None while it is not known - a database the start-up
    did not mark (a developer backend, a test): then no row is spared."""
    from ..db import get_setting

    try:
        return ic.ts_of(str(json.loads(get_setting(conn, UPGRADE_KEY) or "null")["at"]))
    except (ValueError, KeyError, TypeError, sqlite3.Error):
        return None


def _crossing_copy(folder: Path | None) -> tuple[float, str] | None:
    """The latest safety copy written at the first start of a version of 2.64.1 or newer that came from an older one (or from an unknown
    one): backup.pre_upgrade writes it before the migrations, with the note "before upgrade <old> -> <new>", and keeps five of them."""
    from . import backup

    best: float | None = None
    for p in sorted(folder.glob("auto-pre-upgrade-*.zip")) if folder is not None else []:
        try:
            m = backup.read_manifest(p)
            g = _COPY_NOTE.fullmatch(str(m.get("note") or ""))
            if g is None:
                continue
            old, new = _ver(g[1]), _ver(g[2])
            if new is None or new < NEW_ALERTS or (old is not None and old >= NEW_ALERTS):
                continue
            t = ic.ts_of(str(m["created_at"]))
        except Exception:  # noqa: BLE001 - an unreadable copy is passed over
            continue
        best = t if best is None else max(best, t)
    return (best, "backup") if best is not None else None


def _proof_first(conn: sqlite3.Connection) -> tuple[float, str] | None:
    """When the recording proof first checked under a version of 2.64.1 or newer (recording_proof.FIRST_KEY; only while it is on)."""
    from ..db import get_setting
    from .recording_proof import FIRST_KEY

    try:
        m = json.loads(get_setting(conn, FIRST_KEY) or "{}")
        v = _ver(m.get("version"))
        return (ic.ts_of(str(m["at"])), "proof") if v is not None and v >= NEW_ALERTS else None
    except (ValueError, KeyError, TypeError, AttributeError):
        return None


def mark_upgrade(conn: sqlite3.Connection, copies: Path | None, now_ts: float | None = None) -> dict[str, str] | None:
    """Stores once (`UPGRADE_KEY`, never overwritten) when the site first ran the recorder alerts of 2.64.1. Called at start-up before the new
    version is recorded (startup_steps.mark_uptime_rules runs before `record_version`), so `app.version` still names the version that ran
    before this start. The database keeps no other record of an upgrade: the settings have no time, update_runs knows the in-app updates only,
    2.64.1 added no migration. So:
    - the version before this start was older than 2.64.1, or none is stored: this start is the moment ("start");
    - it was 2.64.1 or newer (the site ran 2.64.1 before the version that brings this marker): the latest safety copy of an upgrade into
      2.64.1 or newer (`_crossing_copy`: "backup"), else the recording proof's first check under 2.64.1 (`_proof_first`: "proof"), else this
      start ("start"). Later than the real moment, the error is on the kind side: a short silence told by 2.64.1 in between is taken for an
      old one and left out for the cameras (its quiet notices say "the video plays" and are left out anyway).
    Returns what was stored, or None when a marker was there already. One that cannot be read (hand-edited) is written again, once (review F3).
    Never exported or restored (backup.SETTINGS_KEEP, review F1)."""
    from .. import __version__
    from ..db import get_setting, set_setting

    if upgrade_at(conn) is not None:
        return None
    now = time.time() if now_ts is None else float(now_ts)
    at, how = now, "start"
    prev = _ver(get_setting(conn, "app.version"))
    if prev is not None and prev >= NEW_ALERTS:
        found = _crossing_copy(copies) or _proof_first(conn)
        if found is not None and found[0] <= now:
            at, how = found
    value = {"at": ic.iso(int(at)), "version": __version__, "how": how}
    set_setting(conn, UPGRADE_KEY, json.dumps(value))
    return value


def _quiet_was_lowered(conn: sqlite3.Connection) -> bool:
    """Review F2a: whether an `info` row of `recorder.unreachable` can be the quiet notice the versions before 2.64.1 lowered it to - False while
    the alert's own severity is set to `info`: then every row of it is quiet, the real outages too. Its policy row, else the catalogue's default."""
    from . import notify_policy as npol

    try:
        r = conn.execute("SELECT severity FROM notify_policies WHERE source = 'recorder.unreachable'").fetchone()
    except sqlite3.Error:
        r = None
    return (r["severity"] if r is not None else npol.BY_KEY["recorder.unreachable"].severity) != "info"


def _spared(note: sqlite3.Row, since: float | None, quiet_lowered: bool = True) -> bool:
    """A recorder's row that began before the site ran the alerts of 2.64.1 (`since`) and is a quiet notice of `recorder.unreachable` (`info`:
    those versions took the video to play and nobody checked it) or a silence shorter than OLD_SHORT_S (they announced silences of two to four
    minutes of recorders that worked): not counted for its cameras, while the recorder's row keeps it. A row is judged by its start. Moment
    unknown: none. Review F2a: those versions lowered `recorder.unreachable` only - a quiet row of `nvr.offline`, or any row while the
    alert's own severity is `info` (`quiet_lowered` False), is a real outage, left out only when short."""
    if since is None:
        return False
    start = ic.ts_of(note["first_at"])
    if start >= since:
        return False
    if quiet_lowered and note["source"] == "recorder.unreachable" and note["severity"] == "info":
        return True
    return bool(note["resolved_at"]) and ic.ts_of(note["resolved_at"]) - start < OLD_SHORT_S


def disconnections(conn: sqlite3.Connection, lo: float, hi: float) -> tuple[Spans, Spans, Spans, Spans]:
    """The disconnection alerts of the span, clipped to it, by device: the cameras' own outages, the recorders' outages, those of the
    recorders' that took their cameras along (`_video_plays` did not), and the recorders' rows of before 2.64.1 that do not (`_spared`). The one
    reading of these alerts for the availability section (`uptime`) and the faults section (building_report.cameras). The first recorder may
    have been told by `nvr.offline`, by `recorder.unreachable`, or by both, one of them closed as `superseded` at the upgrade to 2.64.1: all are
    its outages here, so `ic.merge` of a device's list is its outages, each once."""
    a, b = ic.iso(int(lo)), ic.iso(int(hi))
    since = upgrade_at(conn)
    quiet_lowered = since is not None and _quiet_was_lowered(conn)
    own: Spans = {}
    silent: Spans = {}
    blind: Spans = {}
    spared: Spans = {}
    for n in conn.execute(f"SELECT source, subject_id, severity, params_json, first_at, resolved_at FROM notifications WHERE source IN ({','.join('?' * len(DISCONNECTED))}) "
                          "AND first_at < ? AND (resolved_at IS NULL OR resolved_at >= ?)", (*DISCONNECTED, b, a)).fetchall():
        span = _clip(ic.ts_of(n["first_at"]), ic.ts_of(n["resolved_at"]) if n["resolved_at"] else None, lo, hi)
        if not span:
            continue
        if n["source"] == "camera.offline":
            own.setdefault(n["subject_id"] or "", []).append(span)
            continue
        rid = PRIMARY if n["source"] == "nvr.offline" else n["subject_id"] or ""
        silent.setdefault(rid, []).append(span)
        if _video_plays(n):
            continue
        (spared if _spared(n, since, quiet_lowered) else blind).setdefault(rid, []).append(span)
    return own, silent, blind, spared


def uptime(conn: sqlite3.Connection, lo: int, hi: int, now_ts: float | None = None, hidden: frozenset[str] = frozenset(),
           hidden_recorders: frozenset[str] = frozenset()) -> dict[str, Any]:
    """Every enabled camera's and every active recorder's share of the month not covered by its offline / unreachable notifications.
    REPORT-UPTIME-2650: a recorder that is down has one alert and its cameras none, so a camera's lost time is its own outages and its
    recorder's, merged (a minute is lost once) - except while the recorder's video was checked and plays. The outage stays ONE in `outages`,
    the count of the faults; a row's own `outages` is how often that device was not available. The first recorder may have been told by
    `nvr.offline` (before 2.64.1), or by both, one of them closed as `superseded` at the upgrade: they are one recorder's spans, merged.
    Review 3: an outage is known only while its notification is kept - resolved ones are deleted `retention_days` after they ended - so the
    month is measured from max(its start, now - retention): `measured_from` when that is after the start ("נמדד מ־"), and the section is
    left out (`unmeasured`: `short_history`) when that leaves less than half of the month, or (`source_off`) while the camera source is off.
    A recorder is listed while its own source is on, and (REPORT-MORE-2670, review R1-4) with the source off when an outage of it was still
    counted - the first recorder's `nvr.offline`, a row of the days the source was on - so the page says whose outage it was.
    Nothing is ever shown at 100 % for a span nobody measured.
    REPORT-MORE-2670 (REPORTS-SCOPE-2660 question 2): the cameras in `hidden` (a deny takes them away from the reader,
    insights_access.build_args) are left out - no row, no name - and every total is over the cameras shown; `hidden` says how many are not
    shown, and a reader with no camera left does not get the section (`not_permitted`). A recorder is not a camera: its row stays, unless
    the recorder itself is in `hidden_recorders` (PAGE-ACCESS-2770-SWEEP).
    Review F5: `measured_from_day` / `upgrade_day` are the site's local days of those moments (the notes print them)."""
    if not _policy(conn, "camera.offline")[0]:
        return {"unmeasured": "source_off"}
    start = float(lo) if now_ts is None else max(float(lo), float(now_ts) - _retention_days(conn) * 86400.0)
    if hi - start < (hi - lo) / 2:
        return {"unmeasured": "short_history"}
    lo_m = int(start)
    b = ic.iso(hi)
    every = conn.execute("SELECT id, recorder_id, alias, name_source, channel, created_at FROM cameras WHERE enabled = 1 AND created_at < ?", (b,)).fetchall()
    cams = [c for c in every if c["id"] not in hidden]
    if len(cams) < len(every) and not cams:
        return {"unmeasured": "not_permitted"}  # omit_reason reads the builder's own reason
    recs = conn.execute("SELECT id, name, created_at FROM recorders WHERE enabled = 1 AND removed_at IS NULL AND created_at < ?", (b,)).fetchall()
    recs = [r for r in recs if r["id"] not in hidden_recorders]
    wait = _wait_min(conn, {r["id"] for r in recs})
    own, silent, blind, spared = disconnections(conn, lo_m, hi)
    since = upgrade_at(conn)
    tz = ic.site_zone(conn)

    def spans(found: list[tuple[float, float]], created: str) -> tuple[float, list[tuple[float, float]]]:
        begin = max(float(lo_m), ic.ts_of(created)) if created else float(lo_m)
        return begin, ic.merge([(max(x, begin), y) for x, y in found])

    def row(name: str, created: str, found: list[tuple[float, float]]) -> dict[str, Any]:
        begin, out = spans(found, created)
        lost = ic.total(out)
        return {"name": name, "pct": round(max(0.0, 100.0 * (1 - lost / max(1.0, hi - begin))), 2), "outages": len(out), "down_min": int(lost // 60)}

    def lost_of(c: sqlite3.Row, more: list[tuple[float, float]]) -> float:
        return ic.total(spans(own.get(c["id"], []) + blind.get(c["recorder_id"], []) + more, c["created_at"])[1])

    def day(ts: float | None) -> str | None:
        return None if ts is None else dt.datetime.fromtimestamp(ts, dt.timezone.utc).astimezone(tz).date().isoformat()

    cam_rows = [row((c["alias"] or c["name_source"] or f"#{c['channel']}")[:80], c["created_at"], own.get(c["id"], []) + blind.get(c["recorder_id"], [])) for c in cams]
    rec_rows = [row((r["name"] or "")[:80], r["created_at"], silent.get(r["id"], [])) for r in recs
                if wait["recorder"] is not None or spans(silent.get(r["id"], []), r["created_at"])[1]]
    faults = sum(len(spans(own.get(c["id"], []), c["created_at"])[1]) for c in cams)
    faults += sum(len(ic.merge(silent.get(rid, []))) for rid in ({r["id"] for r in recs} | {c["recorder_id"] for c in cams}) - hidden_recorders)
    lowest = sorted((c for c in cam_rows if c["pct"] < 100), key=lambda c: (c["pct"], -c["outages"], c["name"]))[:TOP]
    avg = round(sum(c["pct"] for c in cam_rows) / len(cam_rows), 2) if cam_rows else None
    # review R1-1: rows of before the upgrade to 2.64.1 left out for the cameras (`old_note` says so). Review F6: only a row that changed a
    # camera's number - one inside an outage of its recorder that is counted anyway, or of before the camera was added, changed nothing
    changed = sum(1 for c_rid, found in spared.items() for s in found
                  if any(lost_of(c, [s]) > lost_of(c, []) for c in cams if c["recorder_id"] == c_rid))
    return {"cameras": len(cam_rows), "full": sum(1 for c in cam_rows if c["pct"] >= 100), "avg_pct": avg,
            "outages": faults,
            "down_min": sum(c["down_min"] for c in cam_rows), "lowest": lowest,
            "recorders": sorted(rec_rows, key=lambda r: (r["pct"], r["name"])), "measured_from": ic.iso(lo_m) if lo_m > lo else None,
            "measured_from_day": day(lo_m) if lo_m > lo else None,
            "wait_min": wait,
            "spared": changed, "upgrade_at": ic.iso(int(since)) if since is not None else None, "upgrade_day": day(since),
            "hidden": len(every) - len(cams)}


def omit_reason(section: str, d: dict[str, Any]) -> str | None:
    """Why a built section is left out (None = it is shown): the builder's own `unmeasured` reason (review 3: the availability section's
    `source_off` / `short_history`), else `no_data` when nothing was measured in the month. PROOF-FIX-2641: the recording proof is on (off is
    `no_data` already in insights_access.section_gate), has cameras and checked no night of the month: `no_night`, which is said
    everywhere in one sentence and never reads "nothing to report"."""
    why = d.get("unmeasured")
    if isinstance(why, str) and why:
        return why
    if has_data(section, d):
        return None
    return "no_night" if section == "recording" and d.get("cameras") else "no_data"


def local_day(d: dict[str, Any], key: str, day_key: str) -> str:
    """Review F5: the day of the moment `key` as the notes print it ("12.09.2026"): the site's local day the model carries (`day_key`), else -
    a model stored by an older version - the day of its UTC text, as it was printed then."""
    from .building_report import _day

    day = d.get(day_key)
    return _day(day) if day else _day(d[key])


def measured_note(d: dict[str, Any], lang: str) -> str:
    """Review 3: "נמדד מ־<date>" when the availability was measured over part of the month only ('' for the whole month)."""
    return LABELS_EXTRA[lang]["up_from"].format(d=local_day(d, "measured_from", "measured_from_day")) if d.get("measured_from") else ""


def wait_text(wait: dict[str, Any], lang: str) -> str:
    """REPORT-MORE-2670 (review R1-5): a recorder's waiting time in the note - one number, or "2 to 5" when the first recorder's own alert
    tells it sooner than the others' (`recorder_low`)."""
    low = wait.get("recorder_low")
    return LABELS_EXTRA[lang]["up_range"].format(a=low, b=wait["recorder"]) if low is not None else str(wait["recorder"])


def up_note(d: dict[str, Any], lang: str) -> str:
    """REPORT-UPTIME-2650: how the availability is measured, with the waiting times that are set (`wait_min`). The preview says it in the same
    words (frontend/src/i18n/insights.ts `upNote`, `upNoteCameras`, `upRange`)."""
    wait = d.get("wait_min") or {"camera": 2, "recorder": 5}  # (the defaults: a model written by an older version)
    if wait["recorder"] is None:
        return LABELS_EXTRA[lang]["up_note_cameras"].format(c=wait["camera"])
    return LABELS_EXTRA[lang]["up_note"].format(c=wait["camera"], r=wait_text(wait, lang))


def all_up(d: dict[str, Any]) -> bool:
    """Whether the month had no outage, so the line of `all_up_text` stands (PDF, fallback; the preview asks the same). Review F4: decided by
    the count of outages, an open one included, not by the rounded percentage - two minutes of a month round to 100 %, and the line would
    stand beside "Outages 1"."""
    return not d.get("outages") and not d["lowest"] and not any(r["pct"] < 100 for r in d["recorders"])


def all_up_text(d: dict[str, Any], lang: str) -> str:
    """The line of a month without an outage. PROOF-FIX-2641 (D13): "the whole month" only when the whole month was measured.
    REPORT-UPTIME-2650 (review R1-2): with the recorders' alerts off (`wait_min.recorder` None) it speaks of the cameras only, the switch
    `up_note` makes - nothing measured the recorders. REPORT-MORE-2670: with cameras not shown (`hidden`) it speaks of the cameras shown
    only (REPORTS-SCOPE-2660's `rec_clean_shown`). The preview says it in the same words (`upAllFull*`)."""
    L = LABELS_EXTRA[lang]
    if d.get("hidden"):
        key = "up_all_full_shown"
    else:
        key = "up_all_full_cameras" if (d.get("wait_min") or {}).get("recorder", 0) is None else "up_all_full"
    return L[key + "_from"].format(d=local_day(d, "measured_from", "measured_from_day")) if d.get("measured_from") else L[key]


def old_note(d: dict[str, Any], lang: str) -> str:
    """Review R1-1: the one line that says rows of before the upgrade to 2.64.1 were left out for the cameras ('' when none changed a camera's
    number this month: review F6). The preview says it in the same words (`upOldNote`)."""
    return LABELS_EXTRA[lang]["up_old_note"].format(d=local_day(d, "upgrade_at", "upgrade_day")) if d.get("spared") and d.get("upgrade_at") else ""


def hidden_note(d: dict[str, Any], lang: str) -> str:
    """REPORT-MORE-2670: the sentence of REPORTS-SCOPE-2660 under a cameras or availability section from which a deny took cameras away -
    how many, never which ('' for a reader without such a deny). The preview: `recHidden`."""
    from .building_report import LABELS

    return LABELS[lang]["rec_hidden"].format(n=d["hidden"]) if d.get("hidden") else ""


def pct_text(v: float | None) -> str:
    """99.5 -> '99.5%', 100.0 -> '100%', None -> '—'."""
    if v is None:
        return "—"
    return "100%" if v >= 100 else f"{v:.2f}".rstrip("0").rstrip(".") + "%"


# ---------------------------------------------------------------- the empty-section rule

def has_data(section: str, d: dict[str, Any]) -> bool:
    """False = nothing was measured in the month: the section is left out (`no_data`) instead of printing an empty table."""
    if section == "tickets":
        return d["opened"] + d["closed"] + d["open_end"] > 0
    if section == "costs":
        return bool(d["totals"])
    if section == "energy":
        return bool(d.get("available")) and any(m["kwh"] is not None for m in d["meters"])
    if section == "water":
        return (bool(d.get("available")) and any(m["m3"] is not None for m in d["meters"])) or d.get("alerts", 0) > 0
    if section == "elevators":
        return any(i["has_data"] for i in d["items"])
    if section == "generator":
        runs = d.get("runs")
        return bool(d["devices"]) or bool(runs and runs.get("devices"))
    if section == "temperature":
        return bool(d["units"])
    if section == "doors":  # door pairs set: shown, also when the state history does not cover the month (CU3-06 says so in words)
        return bool(d["configured"])
    if section == "incidents":
        return d["opened"] + d["closed"] + d["open_end"] > 0
    if section == "cameras":
        return d["events"] > 0 or bool(d.get("watched"))
    if section == "uptime":
        return d["cameras"] > 0 or bool(d["recorders"])
    if section == "waste":  # something is watched (a device of the checked kinds or a meter): shown, "nothing wasted" is news
        return d["minutes"]["empty_room"] + d["minutes"]["after_hours"] + d["anomalies"] > 0 or bool(d.get("judged")) or bool(d.get("meters_judged"))
    if section == "recording":  # RECORDING-PROOF-2640 (2.64.0 train merge, this row's note 7): no camera or no checked night -> left out
        # a checked NIGHT (PROOF-FIX-2641, REPORTS-FLAKES-2641): `totals.days` counts the month's days, checked or not
        return any(c["days_checked"] for c in d.get("cameras") or [])
    return True  # a section this module does not know (another branch's) keeps its own empty handling


# ---------------------------------------------------------------- the summary line and the fallback engine's lines

def summary_text(section: str, d: dict[str, Any], lang: str, dur: Any) -> str:
    """One summary line of a new section (building_report.summary). `dur` = building_report.dur_text."""
    L = LABELS_EXTRA[lang]
    if section == "water":
        ch = d.get("change_pct")
        return fmt(L["s_water"], v=_num(d.get("total_m3")), d="—" if ch is None else f"{ch:+.1f}%", a=d.get("alerts", 0))
    if section == "incidents":
        return fmt(L["s_incidents"], o=d["opened"], c=d["closed"], a="—" if d["median_ack_min"] is None else dur(d["median_ack_min"], lang))
    if section == "costs":
        app = " + ".join(money(t["approved_minor"], t["currency"]) for t in d["totals"]) or "—"
        pend = " + ".join(money(t["pending_minor"], t["currency"]) for t in d["totals"]) or "—"
        return L["s_costs"].format(a=app, p=pend)
    if section == "uptime":
        t = fmt(L["s_uptime"], p=pct_text(d["avg_pct"]), n=d["outages"])
        if d.get("hidden"):  # REPORT-MORE-2670: right beside the counts it qualifies, as the recording line says it (REPORTS-SCOPE-2660)
            from .building_report import LABELS

            t += f' · {fmt(LABELS[lang]["s_rec_hidden"], n=d["hidden"])}'
        return f"{t} · {measured_note(d, lang)}" if d.get("measured_from") else t
    return ""


def plain(section: str, d: dict[str, Any], lang: str, dur: Any) -> list[tuple[str, float]]:
    """The fallback engine's lines of a new section: the same numbers, no tables."""
    from .building_report import LABELS

    L = LABELS[lang]
    if section == "water":
        out = [(summary_text(section, d, lang, dur), 9.0)]
        out += [(f'{m["name"]}: {_num(m["m3"])} {L["m3"]} · {L["prev"]} {_num(m["prev_m3"])} · {L["last_year"]} {_num(m["last_year_m3"])}', 8.5) for m in d["meters"]]
        out += [(f'{L.get("wk_" + k["kind"], L["k_other"])}: {k["count"]}', 8.5) for k in d.get("alert_kinds", [])]
        return out
    if section == "incidents":
        out = [(f'{L["inc_opened"]} {d["opened"]} · {L["inc_closed"]} {d["closed"]} · {L["inc_open_end"]} {d["open_end"]}', 9.0)]
        if d["median_ack_min"] is not None:
            out.append((f'{L["inc_ack"]}: {dur(d["median_ack_min"], lang)}', 8.5))
        if d["median_close_min"] is not None:
            out.append((f'{L["inc_close"]}: {dur(d["median_close_min"], lang)}', 8.5))
        out += [(f'{L.get("src_" + s["source"], L["k_other"])}: {s["count"]}', 8.5) for s in d["by_source"]]
        return out
    if section == "costs":
        out = [(f'{L["cost_approved"]} {money(t["approved_minor"], t["currency"])} · {L["cost_pending"]} {money(t["pending_minor"], t["currency"])} · '
                f'{L["cost_claims"]} {t["claims"]}', 9.0) for t in d["totals"]]
        out += [(f'{x["name"] or "—"}: {money(x["approved_minor"], x["currency"])} / {money(x["pending_minor"], x["currency"])}', 8.5) for x in d["departments"]]
        return out
    if section == "uptime":
        out = [(summary_text(section, d, lang, dur), 9.0)]
        if hidden_note(d, lang):  # REPORT-MORE-2670
            out.append((hidden_note(d, lang), 8.5))
        if all_up(d):  # REPORT-UPTIME-2650: the PDF's line of a month without an outage
            out.append((all_up_text(d, lang), 8.5))
        out += [(f'{c["name"]}: {pct_text(c["pct"])} · {L["up_outages"]} {c["outages"]} · {L["up_down"]} {dur(c["down_min"], lang)}', 8.5) for c in d["lowest"]]
        out += [(f'{L["recorder_name"]} {r["name"]}: {pct_text(r["pct"])}' + (f' · {L["up_outages"]} {r["outages"]} · {L["up_down"]} {dur(r["down_min"], lang)}' if r["outages"] else ""), 8.5)
                for r in d["recorders"]]
        out.append((up_note(d, lang), 7.5))
        if old_note(d, lang):
            out.append((old_note(d, lang), 7.5))
        return out
    return []


def _num(v: Any) -> str:
    if v is None:
        return "—"
    if isinstance(v, float):
        return f"{v:,.2f}".rstrip("0").rstrip(".") if v != int(v) else f"{int(v):,}"
    return f"{v:,}"
