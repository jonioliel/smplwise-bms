"""CR-INSIGHT215 part 1: the monthly building report - ONE PDF for a manager or a committee (EXPANSION_IDEAS idea 23).

`build()` makes the report MODEL of one local calendar month (the installation zone) from data the system already keeps; `html_of()` makes the
printable HTML (Hebrew RTL first, English LTR; bundled fonts only - the Noto / Heebo decision of the bill PDF) that services/building_report_pdf.py
renders in the isolated render child of the bill PDF. One model, so the PDF and the preview always say the same numbers.

Sections (selectable; the order is fixed): summary, tickets (service requests), energy, elevators, generator, temperature, doors (unexplained
openings, CR part 2), cameras (camera / recorder health conditions), waste (CR part 3). A section the caller may not read, whose module is off or
whose insight switch is off is OMITTED and listed in `omitted` with the reason - the PDF prints nothing for it (CR section 6).

No person is named anywhere: counts, departments, vendors' absence, devices, rooms, meters and doors only; a ticket is its number, department
and age - never its title (free text may carry a name). Read-only."""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
import sqlite3
from typing import Any, Callable
from zoneinfo import ZoneInfo

from ..count_form import fmt
from . import building_report_extra as extra
from . import insights_common as ic
from . import meter_totals, meter_tree
from .building_report_extra import LABELS_EXTRA
from .energy_provider import EnergyProvider
from .energy_store import day_bounds
from .meter_parts import same, total
from .natural_name import by_name

E = html.escape
TOP = 5
TICKET_SCAN = 20000
OPEN_TICKET = ("closed", "cancelled")
ELEVATOR_DOWN = ("fault", "out_of_service", "fire_service")

LABELS: dict[str, dict[str, str]] = {
    "he": {"title": "דוח בניין חודשי", "month": "חודש", "generated": "הופק", "digest": "תמצית התוכן", "zone": "אזור זמן", "site": "SmplWise Arx",
           "summary": "סיכום", "tickets": "בקשות שירות", "energy": "חשמל", "elevators": "מעליות", "generator": "גנרטור", "temperature": "טמפרטורות",
           "doors": "פתיחות דלת לא מוסברות", "cameras": "תקינות מצלמות והקלטה", "waste": "צריכת אנרגיה",
           "opened": "נפתחו", "closed": "נסגרו", "open_end": "פתוחות בסוף החודש", "overdue": "באיחור", "department": "מחלקה", "number": "מספר",
           "age_days": "ימים פתוחה", "oldest": "הבקשות הפתוחות הוותיקות", "median_close": "זמן סגירה חציוני (שעות)",
           "meter": "מונה", "kwh": "קוט״ש", "prev": "חודש קודם", "last_year": "אשתקד", "coverage": "כיסוי נתונים", "total": "סה״כ",
           "elevator": "מעלית", "fault_min": "תקלה", "out_min": "מושבתת", "fire_min": "פיקוד כבאים", "history_from": "היסטוריה זמינה מ-",
           "device": "התקן", "critical": "קריטי", "alert": "התראה", "info": "מידע", "alerts": "התראות",
           "unit": "יחידה", "alarms": "אזעקות", "warnings": "אזהרות", "excursion": "זמן מחוץ לטווח", "offline": "חיישן לא דיווח",
           "door": "דלת", "unexplained": "לא מוסברות", "openings": "פתיחות", "unverifiable": "לא ניתן לאמת", "not_configured": "לא הוגדרו זוגות דלת",
           "events": "אירועים", "minutes": "דקות", "camera": "מצלמה / מקליט", "recorder": "מקליט",
           "empty_room": "דלוק בחדר ריק", "after_hours": "דלוק בשעות הלילה", "anomalies": "חריגות צריכה בלילה", "night": "לילה",
           "change": "שינוי", "none": "אין", "no_data": "אין נתונים בחודש הזה", "energy_several_mains": "כמה מונים מסומנים כראשיים, ולא ידוע מי מזין את מי. לכן אין סכום לבניין.",
           "energy_several_mains_dash": "כמה מונים מסומנים כראשיים, ולא ידוע מי מזין את מי. לכן אין מספר מדוד לבניין.",
           "energy_several_mains_units": "כמה מונים מסומנים כראשיים, ולא ידוע מי מזין את מי. לכן הסכום הוא של היחידות.",
           "energy_main_units": "המונה הראשי מדד {m} קוט״ש. סכום היחידות {u} קוט״ש. ההפרש {g} קוט״ש.",
           "energy_main_beside": "המונה הראשי מדד {m} קוט״ש, ומונים שאינם מאחוריו {b} קוט״ש. סכום היחידות {u} קוט״ש. ההפרש {g} קוט״ש.",
           "energy_total_units": "סכום היחידות {u} קוט״ש. ההפרש מהסכום שלמעלה {g} קוט״ש.",
           "energy_main_silent": "למונה הראשי אין נתון לכל התקופה הזאת, ולכן אין לה מספר מדוד.",
           "energy_main_silent_units": "למונה הראשי אין נתון לכל התקופה הזאת, ולכן הסכום הוא של היחידות.",
           "energy_virtual": "מונה וירטואלי: סכום היחידות {u} קוט״ש. זה חישוב ולא מדידה.", "energy_prev_virtual": "בחודש הקודם אין מספר מדוד. מונה וירטואלי: סכום היחידות {u} קוט״ש.", "s_energy_virtual": "מונה וירטואלי, סכום היחידות: {k} קוט״ש",
           "energy_main_late": "המונה הראשי חובר באמצע התקופה הזאת, ולכן הסכום הוא של היחידות.",
           "energy_missing_one": "בסכום חסר מונה אחד בלי נתון.", "energy_missing": "בסכום חסרים {n} מונים בלי נתון.",
           "energy_units_missing_one": "בסכום היחידות חסר מונה אחד בלי נתון.", "energy_units_missing": "בסכום היחידות חסרים {n} מונים בלי נתון.", "min_u": "דק׳", "h_u": "שע׳",
           "partial_history": "חלקי: נתוני מצבים זמינים רק מ-{d}", "no_history": "אין נתוני מצבים לחודש הזה (נשמרים {n} ימים)",
           "s_tickets": "{o} בקשות נפתחו · {c} בקשות נסגרו · {e} בקשות פתוחות", "s_energy": "{k} קוט״ש · {d} מול חודש קודם",
           "s_elevators": "{m} דקות השבתה", "s_generator": "{n} התראות ({c} קריטיות)", "s_generator_runs": "{r} הפעלות · {h} שעות עבודה",
           "runs": "הפעלות", "run_hours": "שעות עבודה", "longest": "ההפעלה הארוכה (דק׳)", "meter_hours": "מונה שעות הבקר", "s_temperature": "{a} אזעקות · {o} מחוץ לטווח",
           "s_doors": "{u} פתיחות לא מוסברות מתוך {n}", "s_cameras": "{n} תקלות · {m} דקות", "s_waste": "{e} דק׳ בחדר ריק · {n} דק׳ בלילה · {a} חריגות צריכה",
           # RECORDING-PROOF-2640: the recording section
           "recording": "הוכחת הקלטה", "rec_cameras": "מצלמות", "rec_nights": "לילות שנבדקו",
           "rec_hours": "שעות מוקלטות", "rec_gaps": "חורים", "rec_gap_time": "זמן חורים", "rec_kept": "ימי שמירה (הנמוך / אחרון)", "rec_target": "יעד",
           "rec_below": "מתחת ליעד", "rec_unknown": "לילות לא ידועים", "rec_period": "הלילות {a} עד {b} ({z})",
           "rec_clean": "כל המצלמות הוקלטו בלי חורים ונשמרו לפי היעד בכל לילות החודש.",
           "rec_note": "ימי שמירה: עד כמה אחורה המקליט שומר הקלטות, נמדד בכל לילה. חור: הפסקה בהקלטה ארוכה מ־{m} דקות במצלמה שמקליטה ברציפות, "
                       "או יום שלם בלי הקלטה. לילה לא ידוע: המקליט לא ענה או ענה חלקית - הוא לא נחשב תקין.",
           "rec_events": "{n} לילות נבדקו חלקית, כהקלטה לפי אירועים: נבדק רק שלא היה יום שלם בלי הקלטה, ולא חורים בתוך היום.",
           "rec_filling": "מתחת ליעד כי המקליט עדיין מתמלא (הוא חדש, ויש מקום בדיסק): {n} מצלמות.",
           "s_recording": "{n} מצלמות · {g} חורים · {b} מתחת ליעד", "s_rec_unknown": "{n} לילות לא ידועים",
           "rec_partly": "נבדק חלקית", "s_rec_events": "{n} לילות נבדקו חלקית", "s_rec_filling": "{n} כי המקליט עדיין מתמלא",
           # REPORTS-SCOPE-2660: cameras a deny takes away from the reader are left out - said, never named
           "rec_hidden": "מצלמות שלא מוצגות כאן (אין הרשאה): {n}. כל המספרים בסעיף הם של המצלמות המוצגות בלבד.",
           "s_rec_hidden": "מצלמות שלא מוצגות: {n}",
           "rec_clean_shown": "כל המצלמות המוצגות הוקלטו בלי חורים ונשמרו לפי היעד בכל לילות החודש."},
    "en": {"title": "Monthly building report", "month": "Month", "generated": "Generated", "digest": "Content digest", "zone": "Time zone", "site": "SmplWise Arx",
           "summary": "Summary", "tickets": "Service requests", "energy": "Electricity", "elevators": "Elevators", "generator": "Generator", "temperature": "Temperatures",
           "doors": "Unexplained door openings", "cameras": "Camera and recording health", "waste": "Energy consumption",
           "opened": "Opened", "closed": "Closed", "open_end": "Open at month end", "overdue": "Overdue", "department": "Department", "number": "Number",
           "age_days": "Days open", "oldest": "Oldest open requests", "median_close": "Median time to close (hours)",
           "meter": "Meter", "kwh": "kWh", "prev": "Previous month", "last_year": "Last year", "coverage": "Data coverage", "total": "Total",
           "elevator": "Elevator", "fault_min": "Fault", "out_min": "Out of service", "fire_min": "Fire service", "history_from": "History available from ",
           "device": "Device", "critical": "Critical", "alert": "Alert", "info": "Info", "alerts": "Alerts",
           "unit": "Unit", "alarms": "Alarms", "warnings": "Warnings", "excursion": "Time out of range", "offline": "Sensor silent",
           "door": "Door", "unexplained": "Unexplained", "openings": "Openings", "unverifiable": "Cannot verify", "not_configured": "No door pairs are set",
           "events": "Events", "minutes": "Minutes", "camera": "Camera / recorder", "recorder": "Recorder",
           "empty_room": "On in an empty room", "after_hours": "On at night", "anomalies": "Night consumption anomalies", "night": "Night",
           "change": "Change", "none": "None", "no_data": "No data this month", "energy_several_mains": "Several meters are marked as main, and it is not known which feeds which. So there is no total for the building.",
           "energy_several_mains_dash": "Several meters are marked as main, and it is not known which feeds which. So there is no measured number for the building.",
           "energy_several_mains_units": "Several meters are marked as main, and it is not known which feeds which. So the total is the sum of the units.",
           "energy_main_units": "The main meter measured {m} kWh. The units add up to {u} kWh. The difference is {g} kWh.",
           "energy_main_beside": "The main meter measured {m} kWh, and meters that are not behind it {b} kWh. The units add up to {u} kWh. The difference is {g} kWh.",
           "energy_total_units": "The units add up to {u} kWh. The difference from the total above is {g} kWh.",
           "energy_main_silent": "The main meter has no reading for the whole of this period, so there is no measured number.",
           "energy_main_silent_units": "The main meter has no reading for the whole of this period, so the total is the sum of the units.",
           "energy_virtual": "Virtual meter: the units add up to {u} kWh. It is worked out, not measured.", "energy_prev_virtual": "The previous month has no measured number. Virtual meter: the units add up to {u} kWh.", "s_energy_virtual": "Virtual meter, sum of the units: {k} kWh",
           "energy_main_late": "The main meter was connected in the middle of this period, so the total is the sum of the units.",
           "energy_missing_one": "One meter without a reading is missing from the total.", "energy_missing": "{n} meters without a reading are missing from the total.",
           "energy_units_missing_one": "One meter without a reading is missing from the units.", "energy_units_missing": "{n} meters without a reading are missing from the units.", "min_u": "min", "h_u": "h",
           "partial_history": "Partial: state history only from {d}", "no_history": "No state history for this month (kept {n} days)",
           "s_tickets": "{o} opened · {c} closed · {e} open", "s_energy": "{k} kWh · {d} vs previous month",
           "s_elevators": "{m} minutes down", "s_generator": "{n} alerts ({c} critical)", "s_generator_runs": "{r} runs · {h} run hours",
           "runs": "Runs", "run_hours": "Run hours", "longest": "Longest run (min)", "meter_hours": "Controller hour meter", "s_temperature": "{a} alarms · {o} out of range",
           "s_doors": "{u} unexplained of {n} openings", "s_cameras": "{n} conditions · {m} minutes", "s_waste": "{e} min in empty rooms · {n} min at night · {a} anomalies",
           "recording": "Recording proof", "rec_cameras": "Cameras", "rec_nights": "Nights checked",
           "rec_hours": "Recorded hours", "rec_gaps": "Gaps", "rec_gap_time": "Gap time", "rec_kept": "Days kept (lowest / last)", "rec_target": "Target",
           "rec_below": "Below the target", "rec_unknown": "Unknown nights", "rec_period": "Nights {a} to {b} ({z})",
           "rec_clean": "Every camera recorded without gaps and kept the target on every night of the month.",
           "rec_note": "Days kept: how far back the recorder keeps recordings, measured every night. Gap: a break in recording longer than {m} minutes "
                       "on a camera that records continuously, or a whole day without recording. Unknown night: the recorder did not answer or answered "
                       "in part - it does not count as fine.",
           "rec_events": "{n} nights were partly checked, as recording on events: only that no whole day was without recording, not gaps within the day.",
           "rec_filling": "Below the target because the recorder is still filling (it is new, and its disk has room): {n} cameras.",
           "s_recording": "{n} cameras · {g} gaps · {b} below the target", "s_rec_unknown": "{n} unknown nights",
           "rec_partly": "Partly checked", "s_rec_events": "{n} nights partly checked", "s_rec_filling": "{n} because the recorder is still filling",
           "rec_hidden": "Cameras not shown here (no permission): {n}. Every figure in this section is of the cameras shown only.",
           "s_rec_hidden": "cameras not shown: {n}",
           "rec_clean_shown": "Every camera shown recorded without gaps and kept the target on every night of the month."},
}
for _lang, _words in LABELS_EXTRA.items():  # MONTHLY-REPORT-EMAIL-2650: the 2.64.0 sections, the cover and the reasons (services/building_report_extra.py)
    LABELS[_lang].update(_words)


class MonthError(ValueError):
    pass


def month_bounds(month: str | None, tz: ZoneInfo, now_ts: float) -> tuple[str, int, int]:
    """("YYYY-MM", lo, hi) of a local calendar month; the default is the previous month; a month that has not started is refused; the current
    month ends now."""
    now_local = dt.datetime.fromtimestamp(now_ts, dt.timezone.utc).astimezone(tz)
    if not month:
        first = (now_local.replace(day=1) - dt.timedelta(days=1)).replace(day=1)
        y, m = first.year, first.month
    else:
        try:
            y, m = int(month[:4]), int(month[5:7])
            if len(month) != 7 or month[4] != "-" or not (1 <= m <= 12) or y < 2000:
                raise ValueError
        except ValueError:
            raise MonthError("month") from None
    a = dt.datetime(y, m, 1, tzinfo=tz)
    b = dt.datetime(y + (m == 12), m % 12 + 1, 1, tzinfo=tz)
    lo, hi = int(a.timestamp()), min(int(b.timestamp()), int(now_ts))
    if hi <= lo:
        raise MonthError("month")
    return f"{y:04d}-{m:02d}", lo, hi


def _clip(a: float, b: float | None, lo: float, hi: float) -> float:
    return max(0.0, min(b if b is not None else hi, hi) - max(a, lo))


# ---------------------------------------------------------------- the sections

def tickets(conn: sqlite3.Connection, principal: Any, lo: int, hi: int, now_ts: float) -> dict[str, Any]:
    """Counted over the tickets the caller may see (services/tickets/access.visible - the module's one rule)."""
    from .tickets import access as ta

    a, b = ic.iso(lo), ic.iso(hi)
    ids = [r[0] for r in conn.execute(
        f"""SELECT id FROM tickets WHERE (created_at >= ? AND created_at < ?) OR (closed_at >= ? AND closed_at < ?)
            OR (created_at < ? AND status NOT IN ({','.join('?' * len(OPEN_TICKET))})) OR (created_at < ? AND closed_at >= ?) LIMIT ?""",
        (a, b, a, b, b, *OPEN_TICKET, b, b, TICKET_SCAN)).fetchall()]
    seen = ta.visible_by_ids(ta.Viewer(conn, principal), ids)
    rows = [s.row for s in seen.values()]
    depts = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM ticket_departments").fetchall()}
    opened = [r for r in rows if a <= r["created_at"] < b]
    closed = [r for r in rows if r["closed_at"] and a <= r["closed_at"] < b]
    open_end = [r for r in rows if r["created_at"] < b and (not r["closed_at"] or r["closed_at"] >= b) and (r["status"] not in OPEN_TICKET or r["closed_at"])]
    overdue = [r for r in open_end if r["resolve_due_at"] and r["resolve_due_at"] < b]
    hours = sorted((ic.ts_of(r["closed_at"]) - ic.ts_of(r["created_at"])) / 3600 for r in closed if r["status"] == "closed")
    by: dict[str, dict[str, int]] = {}
    for r in opened:
        by.setdefault(r["department_id"], {"opened": 0, "closed": 0})["opened"] += 1
    for r in closed:
        by.setdefault(r["department_id"], {"opened": 0, "closed": 0})["closed"] += 1
    oldest = sorted(open_end, key=lambda r: r["created_at"])[:TOP]
    return {"opened": len(opened), "closed": len(closed), "open_end": len(open_end), "overdue": len(overdue),
            "median_close_h": round(hours[len(hours) // 2], 1) if hours else None,
            "by_department": sorted(({"name": depts.get(k, "—"), **v} for k, v in by.items()), key=lambda x: (-x["opened"], x["name"])),
            "oldest_open": [{"number": r["number"], "department": depts.get(r["department_id"], "—"), "age_days": int((hi - ic.ts_of(r["created_at"])) // 86400)} for r in oldest],
            "truncated": len(ids) >= TICKET_SCAN}


def energy(conn: sqlite3.Connection, store: Any, tz: ZoneInfo, lo: int, hi: int) -> dict[str, Any]:
    if store is None:
        return {"available": False, "meters": []}
    d0 = dt.datetime.fromtimestamp(lo, dt.timezone.utc).astimezone(tz).date()
    d1 = dt.datetime.fromtimestamp(hi - 1, dt.timezone.utc).astimezone(tz).date() + dt.timedelta(days=1)
    p0 = (d0 - dt.timedelta(days=1)).replace(day=1)
    ly0, ly1 = d0.replace(year=d0.year - 1), d1.replace(year=d1.year - 1) if not (d1.month == 2 and d1.day == 29) else d1.replace(year=d1.year - 1, day=28)
    p1 = d0
    month_end = (d0.replace(day=28) + dt.timedelta(days=4)).replace(day=1)
    if d1 < month_end:  # FIX-UTIL3-2571 (review CU3-24): a month still running is compared with the same number of days, never a full month
        days = (d1 - d0).days
        p1 = min(d0, p0 + dt.timedelta(days=days))
        ly1 = ly0 + dt.timedelta(days=days)
    out = []
    p = EnergyProvider(conn, store, tz_name=tz.key)  # METER-TOTALS-2790: with the calibration, as on every screen
    by_day: dict[str, dict[dt.date, int]] = {}
    used: dict[str, dict[str, int | None]] = {"kwh": {}, "prev_kwh": {}}  # Wh: the sums are of what was measured, not of the rounded column
    # FIX-UTIL3-2571 (review CU3-24): a meter retired during or after the month still counted in it - its energy stays in the month's total
    # METER-TOTALS-2790: so did one that was retired in the month before, in the sum of that month
    rows = by_name(conn.execute("SELECT id, display_name, status, is_main, created_at, retired_at FROM energy_meters WHERE status <> 'retired' OR retired_at >= ?",
                                (ic.iso(min(lo, day_bounds(p0, tz)[0])),)).fetchall())
    for m in rows:
        def kwh(a: dt.date, b: dt.date, key: str | None = None) -> tuple[float | None, float]:
            days = p.daily_rows(m["id"], a, b)
            wh = sum(r[0] for r in days.values() if r[1] > 0)
            cov = sum(min(1.0, r[1] / max(1, r[2])) for r in days.values()) / max(1, (b - a).days)
            if key is not None:
                used[key][m["id"]] = wh if any(r[1] > 0 for r in days.values()) else None
            if key == "kwh":
                by_day[m["id"]] = {day: r[0] for day, r in days.items() if r[1] > 0}
            return (round(wh / 1000, 1) if days else None), round(cov * 100)
        cur, cov = kwh(d0, d1, "kwh")
        prev, _ = kwh(p0, p1, "prev_kwh")
        if m["status"] == "retired" and m["retired_at"] < ic.iso(lo) and used["prev_kwh"][m["id"]] is None:
            continue
        ly, _ = kwh(ly0, ly1)
        out.append({"name": m["display_name"], "kwh": cur, "prev_kwh": prev, "last_year_kwh": ly, "coverage": cov})
    # METER-TOTALS-2790: the sums are the ones of every screen (services/meter_totals)
    homes = meter_tree.buildings_of(conn)
    times = {key: (day_bounds(a, tz)[0], day_bounds(b, tz)[0]) for key, a, b in (("kwh", d0, d1), ("prev_kwh", p0, p1))}
    parts = {key: meter_totals.of_time(conn, rows, homes, wh, times[key][0], end if (end := times[key][1]) < p.now() else None) for key, wh in used.items()}
    ceased = {key: meter_totals.stopped(p, rows, end) for key, (_start, end) in times.items()}
    now, before = (total(parts[key], wh, ceased[key], scale=1000) for key, wh in used.items())
    tot, ptot = (None if t["total"] is None else round(t["total"], 1) for t in (now, before))
    alike = tot is not None and ptot is not None and now["of"] == before["of"]  # one month from the main meter, the other without it
    # METER-SUM-SETTINGS-2800: as on every screen, the units are a virtual meter and never the number of a main meter that has none
    silent = {key: t["of"] == "units" and any(used[key][i] is None or i in ceased[key] for i in parts[key].mains) for key, t in (("kwh", now), ("prev_kwh", before))}
    dash = meter_totals.unplaced_dash(conn)
    virtual, was = (t["of"] == "units" and (dash if parts[key].reason else silent[key] and not t["late"]) for key, t in (("kwh", now), ("prev_kwh", before)))
    chosen, daily, d = same(parts["kwh"], used["kwh"], ceased["kwh"]), [], d0  # MONTHLY-REPORT-EMAIL-2650: the total per local day (the PDF's column chart)
    while d < d1:
        k = total(chosen, {i: days.get(d) for i, days in by_day.items()}, away=meter_totals.away(rows, *day_bounds(d, tz)), scale=1000, digits=1)["total"]
        daily.append({"date": d.isoformat(), "kwh": k})
        d += dt.timedelta(days=1)
    reason = parts["kwh"].reason
    return {"available": True, "meters": out, "total_kwh": None if virtual else tot, "prev_total_kwh": None if was else ptot,
            "change_pct": round((tot - ptot) / ptot * 100, 1) if tot is not None and ptot and alike and not virtual and not was else None, "daily": daily,
            **({"virtual_kwh": tot} if virtual else {}), **({"prev_virtual_kwh": ptot} if was else {}),
            "totals": {**now, "silent_main": silent["kwh"]}, "prev_totals": before, **({"total_reason": reason} if reason else {})}


def energy_notes(d: dict[str, Any], lang: str) -> str:
    """What stands under the total of the electricity: what the main meter measured against the units, and what is missing from the sum."""
    L, t = LABELS[lang], d.get("totals") or {}
    said, virtual = [], d.get("virtual_kwh") is not None
    if d.get("total_reason") == meter_tree.SEVERAL:
        said.append(L["energy_several_mains_dash" if virtual else "energy_several_mains" if d.get("total_kwh") is None else "energy_several_mains_units"])
    if t.get("gap") is not None:
        whole, units = round(t["total"], 1), round(t["units"], 1)  # what is printed adds up as it is printed
        main = None if t["main"] is None else round(t["main"], 1)
        beside = None if main is None else round(whole - main, 1)
        key = "energy_total_units" if beside is None else "energy_main_beside" if beside else "energy_main_units"
        said.append(L[key].format(m=_num(main), b=_num(beside), u=_num(units), g=_num(round(whole - units, 1))))
    if virtual and not d.get("total_reason"):
        said.append(L["energy_main_silent"])
    elif not virtual and t.get("of") == "units" and (t.get("silent_main") or t.get("late")):  # the sum stays the number, and is said as in 2.79
        said.append(L["energy_main_silent_units" if t.get("silent_main") else "energy_main_late"])
    if virtual:
        said.append(L["energy_virtual"].format(u=_num(d["virtual_kwh"])))
    if d.get("prev_virtual_kwh") is not None:
        said.append(L["energy_prev_virtual"].format(u=_num(d["prev_virtual_kwh"])))
    for key, n in (("energy_missing", t.get("missing")), ("energy_units_missing", t.get("units_missing") if t.get("of") == "main" else 0)):
        if n:
            said.append(L[f"{key}_one"] if n == 1 else L[key].format(n=n))
    return "".join(f'<p class="sub">{E(x)}</p>' for x in said)


def elevators(conn: sqlite3.Connection, lo: int, hi: int) -> dict[str, Any]:
    a, b = ic.iso(lo), ic.iso(hi)
    items = []
    for e in conn.execute("SELECT id, name FROM infra_elevators WHERE enabled = 1 ORDER BY sort_order, name").fetchall():
        prev = conn.execute("SELECT at, state FROM infra_elevator_states WHERE elevator_id = ? AND at <= ? ORDER BY at DESC LIMIT 1", (e["id"], a)).fetchone()
        rows = conn.execute("SELECT at, state FROM infra_elevator_states WHERE elevator_id = ? AND at > ? AND at < ? ORDER BY at", (e["id"], a, b)).fetchall()
        segs: list[tuple[float, str]] = ([(float(lo), prev["state"])] if prev is not None else []) + [(ic.ts_of(r["at"]), r["state"]) for r in rows]
        mins = dict.fromkeys(ELEVATOR_DOWN, 0.0)
        for i, (t, st) in enumerate(segs):
            end = segs[i + 1][0] if i + 1 < len(segs) else float(hi)
            if st in mins:
                mins[st] += (end - t) / 60
        items.append({"name": e["name"], "fault_min": int(mins["fault"]), "out_min": int(mins["out_of_service"]), "fire_min": int(mins["fire_service"]),
                      "history_from": ic.iso(segs[0][0]) if segs and segs[0][0] > lo else (None if segs else None), "has_data": bool(segs)})
    return {"items": items, "down_min": sum(i["fault_min"] + i["out_min"] + i["fire_min"] for i in items)}


def generator(conn: sqlite3.Connection, lo: int, hi: int, parts: tuple[bool, bool] = (True, True)) -> dict[str, Any]:
    """The generator section: the alerts of the month (`parts[0]`) and the run counts and hours (`parts[1]`, slice 3, owner answer 262)."""
    from . import insights_generator

    alerts, runs = parts
    runs_out = insights_generator.report(conn, lo, hi, ic.load(conn)["generator"]["min_run_s"]) if runs else None
    if not alerts:
        return {"alerts": False, "devices": [], "total": 0, "critical": 0, "runs": runs_out}
    a, b = ic.iso(lo), ic.iso(hi)
    out = []
    for d in conn.execute("SELECT id, name FROM generator_devices ORDER BY name").fetchall():
        rows = conn.execute("SELECT alert_key, severity, count FROM generator_alerts WHERE device_id = ? AND raised_at >= ? AND raised_at < ?", (d["id"], a, b)).fetchall()
        sev = {s: sum(1 for r in rows if r["severity"] == s) for s in ("critical", "alert", "info")}
        keys: dict[str, int] = {}
        for r in rows:
            keys[r["alert_key"]] = keys.get(r["alert_key"], 0) + 1
        out.append({"name": d["name"], **sev, "total": len(rows), "top": [{"key": k, "count": n} for k, n in sorted(keys.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP]]})
    return {"alerts": True, "devices": out, "total": sum(x["total"] for x in out), "critical": sum(x["critical"] for x in out), "runs": runs_out}


def temperature(conn: sqlite3.Connection, lo: int, hi: int) -> dict[str, Any]:
    a, b = ic.iso(lo), ic.iso(hi)
    out = []
    for u in conn.execute("SELECT id, name FROM infra_temp_units WHERE enabled = 1 ORDER BY sort_order, name").fetchall():
        rows = conn.execute("SELECT kind, severity, started_at, ended_at FROM infra_temp_events WHERE unit_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at >= ?) "
                            "AND kind IN ('high','low','offline')", (u["id"], b, a)).fetchall()
        band = [r for r in rows if r["kind"] in ("high", "low")]
        out.append({"name": u["name"], "alarms": sum(1 for r in band if r["severity"] == "alarm"), "warnings": sum(1 for r in band if r["severity"] == "warning"),
                    "out_min": int(sum(_clip(ic.ts_of(r["started_at"]), ic.ts_of(r["ended_at"]) if r["ended_at"] else None, lo, hi) for r in band) // 60),
                    "offline": sum(1 for r in rows if r["kind"] == "offline")})
    out.sort(key=lambda x: (-x["alarms"], -x["out_min"], x["name"]))
    return {"units": out, "alarms": sum(x["alarms"] for x in out), "out_min": sum(x["out_min"] for x in out)}


def cameras(conn: sqlite3.Connection, lo: int, hi: int, hidden: frozenset[str] = frozenset(), hidden_recorders: frozenset[str] = frozenset()) -> dict[str, Any]:
    """The month's camera and recorder faults: how many, how long, and of which device. REPORT-UPTIME-2650: an outage is read as the
    availability section reads it (extra.disconnections) - the first recorder's told by `nvr.offline` too, and once however many alerts told
    it; every other alert of a camera or a recorder (a disk, a clock, a picture) is a fault of its own.
    REPORT-MORE-2670 (REPORTS-SCOPE-2660 question 2): the faults of the cameras in `hidden` (a deny takes them away from the reader) are left
    out - no row, no name, not in a count - and `hidden` says how many cameras are not shown; a reader with no camera left does not get the
    section (`not_permitted`). A recorder is not a camera: its faults stay, unless the recorder itself is in `hidden_recorders`."""
    a, b = ic.iso(lo), ic.iso(hi)
    names = {r["id"]: (r["alias"] or r["name_source"] or f"#{r['channel']}") for r in conn.execute("SELECT id, alias, name_source, channel FROM cameras").fetchall()}
    enabled = {r["id"] for r in conn.execute("SELECT id FROM cameras WHERE enabled = 1").fetchall()}
    if hidden & enabled and not enabled - hidden:
        return {"unmeasured": "not_permitted"}  # extra.omit_reason reads the builder's own reason
    left_out = set(hidden & enabled)  # the cameras not shown: every enabled one taken away, and below any other with a fault in the month
    own, silent, _, _ = extra.disconnections(conn, lo, hi)  # a recorder's faults are all its rows (review R1-1 spares its cameras only)
    left_out |= hidden & set(own)
    faults = [(names.get(cid), y - x) for cid, found in own.items() if cid not in hidden for x, y in ic.merge(found)]
    faults += [(None, y - x) for rid, found in silent.items() if rid not in hidden_recorders for x, y in ic.merge(found)]
    for r in conn.execute(f"""SELECT subject_kind, subject_id, first_at, resolved_at FROM notifications
                              WHERE (source LIKE 'camera.%' OR source LIKE 'recorder.%') AND source NOT IN ({','.join('?' * len(extra.DISCONNECTED))})
                              AND first_at < ? AND (resolved_at IS NULL OR resolved_at >= ?)""", (*extra.DISCONNECTED, b, a)).fetchall():
        if r["subject_kind"] == "camera" and (r["subject_id"] or "") in hidden:
            left_out.add(r["subject_id"])
            continue
        if r["subject_kind"] != "camera" and (r["subject_id"] or "") in hidden_recorders:
            continue
        faults.append((names.get(r["subject_id"] or "") if r["subject_kind"] == "camera" else None,
                       _clip(ic.ts_of(r["first_at"]), ic.ts_of(r["resolved_at"]) if r["resolved_at"] else None, lo, hi)))
    by: dict[str | None, dict[str, Any]] = {}
    for name, seconds in faults:
        x = by.setdefault(name, {"name": name, "count": 0, "minutes": 0.0})  # None = the recorders
        x["count"] += 1
        x["minutes"] += seconds / 60
    top = sorted(by.values(), key=lambda x: (-x["minutes"], -x["count"]))[:TOP]
    watched = len(enabled - hidden)  # MONTHLY-REPORT-EMAIL-2650: "no fault" is news only with cameras (REPORT-MORE-2670: the cameras shown)
    return {"events": len(faults), "minutes": int(sum(seconds for _, seconds in faults) / 60), "top": [{"name": x["name"], "count": x["count"], "minutes": int(x["minutes"])} for x in top],
            "watched": int(watched), "hidden": len(left_out)}


def recording(conn: sqlite3.Connection, month: str, now_ts: float, hidden: frozenset[str] = frozenset()) -> dict[str, Any]:
    """RECORDING-PROOF-2640: the month's nightly recording proof (services/recording_proof.month_summary). REPORTS-SCOPE-2660: without the
    cameras in `hidden` (a deny takes them away from the reader), every total over the cameras shown, `totals.hidden` how many are not
    shown; when that leaves no camera at all the section is left out for lack of permission - never "nothing to report"."""
    from . import recording_proof

    d = recording_proof.month_summary(conn, month, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), hidden=hidden)
    if d["totals"]["hidden"] and not d["cameras"]:
        return {"unmeasured": "not_permitted"}  # extra.omit_reason reads the builder's own reason
    return d


# ---------------------------------------------------------------- the model

def build(conn: sqlite3.Connection, principal: Any, sections: list[str], month: str | None, lang: str, now_ts: float, *,
          allowed: Callable[[str], str | None], store: Any = None, generator_parts: tuple[bool, bool] = (True, True),
          water_store: Any = None, hidden_cameras: frozenset[str] = frozenset(), hidden_event_cameras: frozenset[str] = frozenset(),
          hidden_recorders: frozenset[str] = frozenset(), hidden_incidents: frozenset[str] = frozenset()) -> dict[str, Any]:
    """The report model. `allowed(section)` returns None when the caller may have the section, else the reason it is omitted
    (`not_permitted`, `module_off`, `switch_off`) - decided by the route (permissions) so this module only reads data.
    MONTHLY-REPORT-EMAIL-2650: a section with nothing measured in the month is omitted too (`no_data`, building_report_extra.has_data; the
    recording proof without one checked night: `no_night`), never printed as an empty table; `site` carries the cover's building name and the installer's name (white label on).
    REPORTS-SCOPE-2660: `hidden_cameras` (insights_access.build_args) = the cameras a deny takes away from the reader; the recording section
    leaves them out (`recording`). REPORT-MORE-2670: `hidden_event_cameras` - the same for the cameras and availability sections, by a deny of
    their own permission (`events.read`) or of the report's - leaves them out of those two (`cameras`, building_report_extra.uptime).
    PAGE-ACCESS-2770-SWEEP: `hidden_recorders` / `hidden_incidents` - the same for the recorders and the live incidents his choice closes."""
    lang = lang if lang in LABELS else "he"
    tz = ic.site_zone(conn)
    mo, lo, hi = month_bounds(month, tz, now_ts)
    wanted = [s for s in ic.SECTIONS if s in sections]
    data: dict[str, Any] = {}
    omitted: list[dict[str, str]] = []
    builders: dict[str, Callable[[], dict[str, Any]]] = {
        "tickets": lambda: tickets(conn, principal, lo, hi, now_ts),
        "costs": lambda: extra.costs(conn, principal, lo, hi),
        "energy": lambda: energy(conn, store, tz, lo, hi),
        "water": lambda: extra.water(conn, water_store, tz, lo, hi),
        "elevators": lambda: elevators(conn, lo, hi),
        "generator": lambda: generator(conn, lo, hi, generator_parts),
        "temperature": lambda: temperature(conn, lo, hi),
        "doors": lambda: _doors(conn, lo, hi),
        "incidents": lambda: extra.incidents(conn, lo, hi, hidden_incidents),
        "cameras": lambda: cameras(conn, lo, hi, hidden_event_cameras, hidden_recorders),  # REPORT-MORE-2670: insights_access.build_args
        "recording": lambda: recording(conn, mo, now_ts, hidden_cameras),  # REPORTS-SCOPE-2660: insights_access.build_args
        "uptime": lambda: extra.uptime(conn, lo, hi, now_ts, hidden_event_cameras, hidden_recorders),
        "waste": lambda: _waste(conn, store, lo, hi),
    }
    for s in wanted:
        if s == "summary":
            continue
        why = allowed(s)
        if why:
            omitted.append({"section": s, "reason": why})
            continue
        d = builders[s]()
        why = extra.omit_reason(s, d)  # `no_data`, or the builder's own reason (review 3: availability not measured)
        if why:
            omitted.append({"section": s, "reason": why})
            continue
        data[s] = d
    shown = [s for s in wanted if s in data or (s == "summary" and data)]
    if "summary" in shown:
        data["summary"] = summary(data, lang)
    elif "summary" in wanted:  # MONTHLY-REPORT-EMAIL-2650: nothing to sum up - said so, the summary never just disappears
        omitted.insert(0, {"section": "summary", "reason": "no_data"})
    model: dict[str, Any] = {"v": 1, "lang": lang, "month": mo, "zone": str(tz), "from": lo, "to": hi, "generated": int(now_ts),
                             "sections": shown, "omitted": omitted, "data": data, "site": site_of(conn)}
    model["digest"] = digest(model)
    return model


def site_of(conn: sqlite3.Connection) -> dict[str, Any]:
    """The cover's names: the project name (Settings › General › appearance), else the first live building, else none; and the installer's
    name while the white label is on (an addition to the SmplWise mark, never a replacement). Names only - no address."""
    from . import brand_assets, white_label

    name = ""
    try:
        name = brand_assets.project_name(conn)
        if not name:
            row = conn.execute("SELECT b.name FROM buildings b JOIN sites s ON s.id = b.site_id WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL "
                               "ORDER BY b.sort_order, b.created_at LIMIT 1").fetchone()
            name = row["name"] if row and row["name"] else ""
    except sqlite3.Error:
        name = ""
    installer = None
    try:
        line = white_label.email_line(conn)
        installer = line[0][:60] if line and line[0] else None
    except Exception:  # noqa: BLE001 - the cover never fails because of the installer profile
        installer = None
    return {"name": name[:80], "installer": installer}


def history_cover(conn: sqlite3.Connection, lo: int, hi: int) -> dict[str, Any]:
    """FIX-UTIL3-2571 (review CU3-06): how much of [lo, hi) the local state history covers. The doors section and the waste section's device
    minutes read only that history, which is kept RETENTION_DAYS (30) days: a month further back, or the first days of a 31-day month
    delivered on day 5, would otherwise read as "nothing happened". `history_from` = the first kept instant when it lies after `lo`
    (partial), None when the whole month is covered; `has_history` False = nothing of the month is kept."""
    from . import ha_history

    try:
        first = ha_history.coverage(conn)["from"]
    except sqlite3.Error:
        first = None
    t = ic.ts_of(first) if first else None
    if t is None or t >= hi:
        return {"history_from": None, "has_history": False}
    return {"history_from": ic.iso(t) if t > lo else None, "has_history": True}


def _doors(conn: sqlite3.Connection, lo: int, hi: int) -> dict[str, Any]:
    from . import insights_doors

    r = insights_doors.report(conn, None, lo, hi)
    return {"configured": r["configured"], "total": r["total"], "ranking": r["ranking"][:TOP],
            "doors": [{"name": d["name"], "openings": d["openings"], "unexplained": d["unexplained"], "unverifiable": d["unverifiable"]} for d in r["doors"]],
            **history_cover(conn, lo, hi)}


def _waste(conn: sqlite3.Connection, store: Any, lo: int, hi: int) -> dict[str, Any]:
    from . import insights_waste

    r = insights_waste.report(conn, store, None, lo, hi)
    return {"minutes": r["devices"]["minutes"], "top": r["devices"]["items"][:TOP], "anomalies": len(r["energy"]["items"]) + r["energy"].get("items_more", 0),
            "anomaly_top": r["energy"]["items"][:TOP], "judged": int(r["devices"].get("judged") or 0), "meters_judged": int(r["energy"].get("meters") or 0),
            **history_cover(conn, lo, hi)}


def history_note(d: dict[str, Any], lang: str) -> str:
    """CU3-06: the coverage words of a history-based section ('' when the whole month is covered or the section predates the mark)."""
    from .ha_history import RETENTION_DAYS

    L = LABELS[lang]
    if d.get("has_history") is False:
        return fmt(L["no_history"], n=RETENTION_DAYS)
    if d.get("history_from"):
        return L["partial_history"].format(d=_day(d["history_from"]))
    return ""


def _day(iso_text: str) -> str:
    return f"{iso_text[8:10]}.{iso_text[5:7]}.{iso_text[:4]}"


def summary(data: dict[str, Any], lang: str) -> list[dict[str, str]]:
    """One line per included section, in the section order."""
    L = LABELS[lang]
    out = []
    for s in ic.SECTIONS:
        d = data.get(s)
        if d is None or s == "summary":
            continue
        if s == "tickets":
            t = fmt(L["s_tickets"], o=d["opened"], c=d["closed"], e=d["open_end"])
        elif s == "energy":
            ch = d.get("change_pct")
            t = (L["s_energy_virtual"].format(k=_num(d["virtual_kwh"])) if d.get("virtual_kwh") is not None else L["energy_several_mains"] if d.get("total_reason") and d.get("total_kwh") is None else L["s_energy"].format(k=_num(d.get("total_kwh")), d="—" if ch is None else f"{ch:+.1f}%")) if d.get("available") \
                else L["no_data"]
        elif s == "elevators":
            t = fmt(L["s_elevators"], m=d["down_min"])
        elif s == "generator":
            t = fmt(L["s_generator"], n=d["total"], c=d["critical"]) if d.get("alerts", True) else ""
            if d.get("runs") is not None:
                t = (t + " · " if t else "") + fmt(L["s_generator_runs"], r=d["runs"]["runs"], h=_num(d["runs"]["hours"]))
        elif s == "temperature":
            t = fmt(L["s_temperature"], a=d["alarms"], o=dur_text(d["out_min"], lang))
        elif s == "doors":
            t = fmt(L["s_doors"], u=d["total"]["unexplained"], n=d["total"]["openings"]) if d["configured"] else L["not_configured"]
            if d["configured"] and history_note(d, lang):  # CU3-06: a month the history does not cover is never "0 of 0"
                t = history_note(d, lang) if d.get("has_history") is False else f"{t} · {history_note(d, lang)}"
        elif s == "cameras":
            t = fmt(L["s_cameras"], n=d["events"], m=d["minutes"])
            if d.get("hidden"):  # REPORT-MORE-2670: right beside the counts it qualifies (REPORTS-SCOPE-2660's recording line)
                t += f' · {fmt(L["s_rec_hidden"], n=d["hidden"])}'
        elif s == "recording":
            t = recording_text(d, lang)
        elif s in extra.EXTRA_SECTIONS:  # MONTHLY-REPORT-EMAIL-2650
            t = extra.summary_text(s, d, lang, dur_text)
        elif s == "waste":
            t = fmt(L["s_waste"], e=d["minutes"]["empty_room"], n=d["minutes"]["after_hours"], a=d["anomalies"])
            if history_note(d, lang):
                t = f"{t} · {history_note(d, lang)}"
        else:
            continue  # a section this version does not word (never a wrong line)
        out.append({"section": s, "title": L[s], "text": t})
    return out


def digest(model: dict[str, Any]) -> str:
    body = {k: v for k, v in model.items() if k != "digest"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")).hexdigest()


def _num(v: Any) -> str:
    if v is None:
        return "—"
    return f"{v:,.1f}" if isinstance(v, float) else f"{v:,}"


def dur_text(minutes: float, lang: str) -> str:
    m = int(round(minutes))
    L = LABELS[lang]
    return f"{m} {L['min_u']}" if m < 60 else f"{m // 60} {L['h_u']} {m % 60} {L['min_u']}" if m % 60 else f"{m // 60} {L['h_u']}"


def filename(model: dict[str, Any]) -> str:
    return f"building-report-{model['month']}.pdf"


# ---------------------------------------------------------------- the section bodies (the page layout: building_report_layout.py)

def _table(head: list[str], rows: list[list[str]], L: dict[str, str]) -> str:
    if not rows:
        return f'<p class="sub">{E(L["no_data"])}</p>'
    th = "".join(f"<th>{E(h)}</th>" for h in head)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f"<table><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table>"


def _kpis(items: list[tuple[str, Any]], L: dict[str, str]) -> str:
    return '<div class="kpis">' + "".join(f'<div><span>{E(L[k])}</span><b>{E(_num(v) if not isinstance(v, str) else v)}</b></div>' for k, v in items) + "</div>"


def _n(v: Any) -> str:
    return f'<span class="n">{E(_num(v))}</span>'


def section_html(s: str, d: dict[str, Any], lang: str) -> str:
    L = LABELS[lang]
    if s == "tickets":
        body = _kpis([("opened", d["opened"]), ("closed", d["closed"]), ("open_end", d["open_end"]), ("overdue", d["overdue"]),
                      ("median_close", d["median_close_h"])], L)
        body += _table([L["department"], L["opened"], L["closed"]], [[E(x["name"]), _n(x["opened"]), _n(x["closed"])] for x in d["by_department"]], L)
        if d["oldest_open"]:
            body += f'<h3 class="sub">{E(L["oldest"])}</h3>' + _table([L["number"], L["department"], L["age_days"]],
                                                                      [[_n(x["number"]), E(x["department"]), _n(x["age_days"])] for x in d["oldest_open"]], L)
        return body
    if s == "energy":
        if not d.get("available"):
            return f'<p class="sub">{E(L["no_data"])}</p>'
        body = _kpis([("total", d["total_kwh"]), ("prev", d["prev_total_kwh"]), ("change", "—" if d["change_pct"] is None else f'{d["change_pct"]:+.1f}%')], L)
        return body + energy_notes(d, lang) + _table([L["meter"], L["kwh"], L["prev"], L["last_year"], L["coverage"]],
                             [[E(m["name"]), _n(m["kwh"]), _n(m["prev_kwh"]), _n(m["last_year_kwh"]), f'<span class="n">{m["coverage"]}%</span>'] for m in d["meters"]], L)
    if s == "elevators":
        return _table([L["elevator"], L["fault_min"], L["out_min"], L["fire_min"], L["coverage"]],
                      [[E(x["name"]), E(dur_text(x["fault_min"], lang)), E(dur_text(x["out_min"], lang)), E(dur_text(x["fire_min"], lang)),
                        (E(L["history_from"]) + f'<span class="n">{E(x["history_from"][:10])}</span>') if x["history_from"] else ("" if x["has_data"] else E(L["no_data"]))]
                       for x in d["items"]], L)
    if s == "generator":
        body = ""
        runs = d.get("runs")
        if runs is not None:
            body += _kpis([("runs", runs["runs"]), ("run_hours", runs["hours"])], L)
            body += _table([L["device"], L["runs"], L["run_hours"], L["longest"], L["meter_hours"]],
                           [[E(x["name"]), _n(x["runs"]), _n(x["hours"]), _n(x["longest_min"]), _n(x["meter_hours"]) if x["meter_hours"] is not None else "—"] for x in runs["devices"]], L)
        if d.get("alerts", True):
            body += _table([L["device"], L["critical"], L["alert"], L["info"]], [[E(x["name"]), _n(x["critical"]), _n(x["alert"]), _n(x["info"])] for x in d["devices"]], L)
        return body
    if s == "temperature":
        return _table([L["unit"], L["alarms"], L["warnings"], L["excursion"], L["offline"]],
                      [[E(x["name"]), _n(x["alarms"]), _n(x["warnings"]), E(dur_text(x["out_min"], lang)), _n(x["offline"])] for x in d["units"]], L)
    if s == "doors":
        if not d["configured"]:
            return f'<p class="sub">{E(L["not_configured"])}</p>'
        note = history_note(d, lang)  # CU3-06: the covered span, stated
        if d.get("has_history") is False:
            return f'<p class="sub" data-history="none">{E(note)}</p>'
        body = (f'<p class="sub" data-history="partial">{E(note)}</p>' if note else "")
        body += _kpis([("openings", d["total"]["openings"]), ("unexplained", d["total"]["unexplained"]), ("unverifiable", d["total"]["unverifiable"])], L)
        return body + _table([L["door"], L["openings"], L["unexplained"], L["unverifiable"]],
                             [[E(x["name"]), _n(x["openings"]), _n(x["unexplained"]), _n(x["unverifiable"])] for x in d["doors"]], L)
    if s == "cameras":
        body = _kpis([("events", d["events"]), ("minutes", d["minutes"])], L)
        if d.get("hidden"):  # REPORT-MORE-2670
            body += f'<p class="sub" data-hidden>{E(L["rec_hidden"].format(n=d["hidden"]))}</p>'
        return body + _table([L["camera"], L["events"], L["minutes"]], [[E(x["name"] or L["recorder"]), _n(x["count"]), _n(x["minutes"])] for x in d["top"]], L)
    if s == "recording":
        return recording_html(d, lang)
    if s == "waste":
        note = history_note(d, lang)  # CU3-06: the device minutes come from the state history only
        body = (f'<p class="sub" data-history="{"none" if d.get("has_history") is False else "partial"}">{E(note)}</p>' if note else "")
        body += _kpis([("empty_room", d["minutes"]["empty_room"]), ("after_hours", d["minutes"]["after_hours"]), ("anomalies", d["anomalies"])], L)
        body += _table([L["device"], L["minutes"], ""], [[E(x["name"] + (f' · {x["area"]}' if x.get("area") else "")), _n(x["minutes"]), E(L[x["kind"]])] for x in d["top"]], L)
        if d["anomaly_top"]:
            body += f'<h3 class="sub">{E(L["anomalies"])}</h3>' + _table([L["meter"], L["night"], L["kwh"], ""],
                                                                         [[E(x["name"]), f'<span class="n">{E(x["night"])}</span>', _n(x["kwh"]),
                                                                           f'<span class="n">×{x["ratio"] if x["ratio"] is not None else "—"}</span>'] for x in d["anomaly_top"]], L)
        return body
    return ""


def _hours_of(seconds: Any) -> str:
    return _num(round(float(seconds or 0) / 3600, 1))


def _kept_text(c: dict[str, Any]) -> str:
    lo, last = c["days_kept_min"], c["days_kept_last"]
    if lo is None and last is None:
        return "—"
    return f'{_num(lo)} / {_num(last)}'


def recording_text(d: dict[str, Any], lang: str) -> str:
    """The recording section in one line: the summary of the PDF, the plain text, the preview, the mail and WhatsApp. PROOF-FIX-2641: "0 gaps" of
    a month that was checked in part never stands without the partly checked and the unknown nights, nor "below" without the cameras whose
    recorder is still filling."""
    L, t = LABELS[lang], d["totals"]
    out = fmt(L["s_recording"], n=t["cameras"], g=t["gaps"], b=t["below"])
    if t.get("filling"):
        out += f' ({fmt(L["s_rec_filling"], n=t["filling"])})'
    if t.get("hidden"):  # REPORTS-SCOPE-2660: right beside the counts it qualifies (a WhatsApp line is cut at its end)
        out += f' · {fmt(L["s_rec_hidden"], n=t["hidden"])}'
    return " · ".join([out, *[fmt(L[k], n=t[v]) for k, v in (("s_rec_events", "events_days"), ("s_rec_unknown", "unknown_days")) if t.get(v)]])


def recording_notes(d: dict[str, Any], lang: str) -> list[str]:
    """PROOF-FIX-2641: what the numbers do not say by themselves - nights without a check for gaps within the day, a recorder still filling."""
    L, t = LABELS[lang], d["totals"]
    return [fmt(L[k], n=t[v]) for k, v in (("rec_events", "events_days"), ("rec_filling", "filling")) if t.get(v)]


def recording_gaps(c: dict[str, Any], lang: str) -> str:
    """PROOF-FIX-2641: a camera's gaps in the table: "0" only when every checked night was checked for gaps within the day."""
    return LABELS[lang]["rec_partly"] if not c["gaps"] and c.get("events_days") else _num(c["gaps"])


def recording_html(d: dict[str, Any], lang: str) -> str:
    """RECORDING-PROOF-2640: the recording section of the building report."""
    L = LABELS[lang]
    t = d["totals"]
    if not d["cameras"] or not t["days"]:
        return f'<p class="sub">{E(L["no_data"])}</p>'
    body = f'<p class="sub">{E(L["rec_period"].format(a=_day(d["first_day"]), b=_day(d["last_day"]), z=d["timezone"]))}</p>'
    body += _kpis([("rec_cameras", t["cameras"]), ("rec_gaps", t["gaps"]), ("rec_below", t["below"]), ("rec_unknown", t["unknown_days"])], L)
    if t.get("hidden"):  # REPORTS-SCOPE-2660
        body += f'<p class="sub" data-rec-hidden>{E(L["rec_hidden"].format(n=t["hidden"]))}</p>'
    if t["clean"]:
        body += f'<p class="ok" data-clean="1"><b>{E(L["rec_clean_shown" if t.get("hidden") else "rec_clean"])}</b></p>'
    body += "".join(f'<p class="sub" data-rec-note>{E(n)}</p>' for n in recording_notes(d, lang))
    rows = [[E(c["name"]), f'<span class="n">{c["days_checked"]}/{t["days"]}</span>', f'<span class="n">{_hours_of(c["recorded_s"])}</span>',
             f'<span class="n">{E(recording_gaps(c, lang))}</span>', E(dur_text(c["gap_s"] / 60, lang)) if c["gaps"] else "—", f'<span class="n">{E(_kept_text(c))}</span>', _n(c["target_days"])]
            for c in d["cameras"]]
    body += _table([L["camera"], L["rec_nights"], L["rec_hours"], L["rec_gaps"], L["rec_gap_time"], L["rec_kept"], L["rec_target"]], rows, L)
    return body + f'<p class="sub">{E(fmt(L["rec_note"], m=d.get("gap_min", 30)))}</p>'


def html_of(model: dict[str, Any]) -> str:
    """The report's HTML for WeasyPrint: MONTHLY-REPORT-EMAIL-2650 moved the layout (cover, contents, running band, page X of Y, charts) to
    services/building_report_layout.py; `section_html` above still prints the sections that module does not lay out itself."""
    from . import building_report_layout

    return building_report_layout.html_of(model)


def listed_omitted(model: dict[str, Any]) -> list[dict[str, str]]:
    """Owner decision 13.12 (MONTHLY-REPORT-EMAIL-2650): a section with nothing to report is left out COMPLETELY - no "no data" box, no row
    with a reason. The cover's "not included" list keeps only the sections left out for another reason (permission, module or switch off,
    not measurable); the empty ones are named once, in `nothing_line` at the end. The model itself still records `no_data` (the screen's
    section picker reads it)."""
    return [o for o in model.get("omitted") or [] if o.get("reason") != "no_data"]


def unmeasured_parts(model: dict[str, Any]) -> tuple[str, str] | None:
    """PROOF-FIX-2641 (D7): (the section's name, the sentence) when the recording proof is on and checked no night of the month. That was not
    measured, so it is never "nothing to report": the PDF, the plain text and the screen list it with this sentence (`listed_omitted`,
    reason `no_night`), and the mail and WhatsApp - which list no other left-out section - say it in a line of its own."""
    L = LABELS[model["lang"]]
    return next(((L[o["section"]], L["why_no_night"]) for o in model.get("omitted") or [] if o.get("reason") == "no_night"), None)


def nothing_parts(model: dict[str, Any]) -> tuple[str, str] | None:
    """(title, the empty sections' names) for the one short line at the end of the report, None when every section had something. The
    summary is not a module, so it is never named."""
    L = LABELS[model["lang"]]
    names = [L.get(o["section"], o["section"]) for o in model.get("omitted") or []
             if o.get("reason") == "no_data" and o.get("section") != "summary"]
    return (L["nothing_title"], ", ".join(names)) if names else None


def nothing_line(model: dict[str, Any]) -> str:
    """The one short line at the end of the report (PDF, mail, WhatsApp): "אין מה לדווח החודש: מים, אירועים"; '' when there is none."""
    parts = nothing_parts(model)
    return f"{parts[0]}: {parts[1]}" if parts else ""


def plain_lines(model: dict[str, Any]) -> list[tuple[str, float]]:
    """The fallback engine's content: (text, size) lines with the same numbers (no tables). MONTHLY-REPORT-EMAIL-2650: the cover's words
    first (building, title, month, the local date range and zone) and the omitted sections with their reasons, like the WeasyPrint cover."""
    lang = model["lang"]
    L = LABELS[lang]
    title = L.get(model.get("title_key") or "title", L["title"])
    tz = ic.zone(model.get("zone") or "")
    name = ((model.get("site") or {}).get("name") or "").strip()
    span = (f'{dt.datetime.fromtimestamp(model["from"], dt.timezone.utc).astimezone(tz):%d.%m.%Y} – '
            f'{dt.datetime.fromtimestamp(max(model["from"], model["to"] - 1), dt.timezone.utc).astimezone(tz):%d.%m.%Y}')
    out: list[tuple[str, float]] = [(name, 18), (f'{title} · {extra.month_name(model["month"], lang)}', 12)] if name else \
        [(title, 16), (extra.month_name(model["month"], lang), 12)]
    out += [(f'{L["month"]}: {model["month"]} · {L["cover_period"]}: {span} · {model.get("zone", "")}', 9)]
    listed = listed_omitted(model)  # owner 13.12: an empty section is not listed here; it is named once at the end
    if listed:
        out.append((L["omitted_title"], 11))
        out += [(f'{L.get(o["section"], o["section"])}: {L.get("why_" + o["reason"], o["reason"])}', 8.5) for o in listed]
    for s in model["sections"]:
        d = model["data"].get(s)
        if d is None:
            continue
        out.append((L.get(s, s), 12))
        if s in extra.EXTRA_SECTIONS:
            out += extra.plain(s, d, lang, dur_text)
        elif s == "summary":
            out += [(f'{x["title"]}: {x["text"]}', 9.5) for x in d]
        elif s == "tickets":
            out.append((f'{L["opened"]} {d["opened"]} · {L["closed"]} {d["closed"]} · {L["open_end"]} {d["open_end"]} · {L["overdue"]} {d["overdue"]}', 9))
            out += [(f'{x["name"]}: {x["opened"]} / {x["closed"]}', 8.5) for x in d["by_department"]]
        elif s == "energy" and d.get("available"):
            out += [(f'{m["name"]}: {_num(m["kwh"])} {L["kwh"]} · {L["prev"]} {_num(m["prev_kwh"])} · {L["last_year"]} {_num(m["last_year_kwh"])}', 8.5) for m in d["meters"]]
        elif s == "elevators":
            out += [(f'{x["name"]}: {L["fault_min"]} {dur_text(x["fault_min"], lang)} · {L["out_min"]} {dur_text(x["out_min"], lang)}', 8.5) for x in d["items"]]
        elif s == "generator":
            if d.get("runs") is not None:
                out += [(f'{x["name"]}: {L["runs"]} {x["runs"]} · {L["run_hours"]} {_num(x["hours"])}', 8.5) for x in d["runs"]["devices"]]
            out += [(f'{x["name"]}: {L["critical"]} {x["critical"]} · {L["alert"]} {x["alert"]} · {L["info"]} {x["info"]}', 8.5) for x in d["devices"]]
        elif s == "temperature":
            out += [(f'{x["name"]}: {L["alarms"]} {x["alarms"]} · {L["excursion"]} {dur_text(x["out_min"], lang)}', 8.5) for x in d["units"]]
        elif s == "doors" and d["configured"]:
            out += [(f'{x["name"]}: {L["openings"]} {x["openings"]} · {L["unexplained"]} {x["unexplained"]}', 8.5) for x in d["doors"]]
        elif s == "cameras":
            if d.get("hidden"):  # REPORT-MORE-2670
                out.append((L["rec_hidden"].format(n=d["hidden"]), 8.5))
            out += [(f'{x["name"] or L["recorder"]}: {x["count"]} · {x["minutes"]} {L["min_u"]}', 8.5) for x in d["top"]]
        elif s == "waste":
            out += [(f'{x["name"]}: {x["minutes"]} {L["min_u"]} · {L[x["kind"]]}', 8.5) for x in d["top"]]
        elif s == "recording":
            t = d["totals"]
            out.append((recording_text(d, lang), 9))
            if t.get("hidden"):  # REPORTS-SCOPE-2660
                out.append((L["rec_hidden"].format(n=t["hidden"]), 8.5))
            if t["clean"]:
                out.append((L["rec_clean_shown" if t.get("hidden") else "rec_clean"], 9))
            out += [(n, 8.5) for n in recording_notes(d, lang)]
            out += [(f'{c["name"]}: {L["rec_nights"]} {c["days_checked"]}/{t["days"]} · {L["rec_hours"]} {_hours_of(c["recorded_s"])} · '
                     f'{L["rec_gaps"]} {recording_gaps(c, lang)} · {L["rec_kept"]} {_kept_text(c)} · {L["rec_target"]} {c["target_days"]}', 8.5) for c in d["cameras"]]
    quiet = nothing_line(model)
    if quiet:  # owner 13.12: the empty sections, named once at the very end
        out.append((quiet, 9))
    return out
