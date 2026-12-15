"""VIEWING-REPORT-2640: the words and the documents of the camera viewing report (services/viewing_report.py builds the model): the CSV
cells, the WeasyPrint HTML of the PDF and the fallback engine's lines. Hebrew first, English beside it; the document's language is the
one asked for (`lang`), its times are local times of the installation's zone (named in the document), its durations H:MM:SS.

Nothing here reads the database. Every CSV cell goes through the shared formula guard (tickets/text_hygiene.csv_cell)."""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import json
from typing import Any, Iterable, Iterator

from ..count_form import fmt
from .timeutil import UTC
from .timeutil import zone as tz_zone

E = html.escape
PDF_LINES = 200  # the newest lines the PDF prints (the CSV carries all of them)
CSV_MAX_ROWS = 50_000  # the most data rows one CSV carries; more is refused (422 csv_too_large: choose a shorter period or a filter)

LABELS: dict[str, dict[str, str]] = {
    "he": {
        "title": "דוח צפייה במצלמות", "period": "תקופה", "zone": "אזור זמן", "generated": "הופק", "filters": "סינון", "all": "הכול",
        "person": "אדם", "camera": "מצלמה", "area": "מקום", "kinds": "סוגים",
        "k_sessions": "צפיות", "k_watch": "זמן צפייה", "k_users": "אנשים", "k_cameras": "מצלמות", "k_exports": "ייצואים", "k_downloads": "הורדות",
        "k_refused": "נחסמו",
        "by_user": "לפי אדם", "by_camera": "לפי מצלמה", "lines": "צפיות ופעולות", "lines_note": "{shown} האחרונות מתוך {total}. הרשימה המלאה בקובץ CSV.",
        "c_name": "שם", "c_place": "מקום", "c_sessions": "צפיות", "c_live": "לייב", "c_playback": "הקלטות", "c_watch": "סה\"כ זמן", "c_users": "אנשים",
        "c_cameras": "מצלמות", "c_exports": "ייצואים", "c_downloads": "הורדות", "c_refused": "נחסמו", "c_last": "אחרונה",
        "c_start": "התחלה", "c_end": "סיום", "c_kind": "סוג", "c_length": "משך", "c_inside": "משך בתקופה", "c_state": "מצב", "c_remote": "מרחוק",
        "c_detail": "פרטים", "c_username": "שם משתמש", "c_camera_id": "מזהה מצלמה", "c_media_from": "מיקום בהקלטה / תחילת טווח",
        "c_media_to": "סוף טווח", "c_seeks": "דילוגים", "c_action": "פעולה", "c_reason": "סיבה",
        "live": "לייב", "playback": "הקלטה", "export": "ייצוא", "refused": "נחסם",
        "closed": "", "open": "בצפייה עכשיו", "unclosed": "ללא רישום סיום", "estimated": "סיום משוער", "event": "",
        "create": "יצירת קובץ", "download": "הורדת קובץ", "delete": "מחיקת קובץ", "cancel": "ביטול ייצוא",
        "removed": "מצלמה שהוסרה", "group": "ניגון מסונכרן", "yes": "כן", "no": "", "no_start": "התחלה לא ידועה", "system": "המערכת",
        "user_removed": "(הוסר)",
        "access_lost": "נקטע: ההרשאה הוסרה", "upstream_failure": "נקטע: תקלת וידאו",
        "none": "אין צפיות ופעולות בתקופה הזו.", "clamped": "הרשומות נשמרות {days} ימים: הדוח מתחיל ב־{day}.",
        "foot": "הזמנים לפי {zone}. זמן הצפייה של אדם במצלמה נספר פעם אחת גם כשצפה בה בכמה חלונות, או בלייב ובהקלטה, באותו זמן. "
                "הפקת הדוח נרשמת ביומן האודיט.",
        "digest": "חתימת תוכן", "page": "עמוד",
    },
    "en": {
        "title": "Camera viewing report", "period": "Period", "zone": "Time zone", "generated": "Generated", "filters": "Filter", "all": "All",
        "person": "Person", "camera": "Camera", "area": "Place", "kinds": "Kinds",
        "k_sessions": "Views", "k_watch": "Watching time", "k_users": "People", "k_cameras": "Cameras", "k_exports": "Exports", "k_downloads": "Downloads",
        "k_refused": "Refused",
        "by_user": "By person", "by_camera": "By camera", "lines": "Views and actions", "lines_note": "The newest {shown} of {total}. The full list is in the CSV file.",
        "c_name": "Name", "c_place": "Place", "c_sessions": "Views", "c_live": "Live", "c_playback": "Recordings", "c_watch": "Total time", "c_users": "People",
        "c_cameras": "Cameras", "c_exports": "Exports", "c_downloads": "Downloads", "c_refused": "Refused", "c_last": "Last",
        "c_start": "Start", "c_end": "End", "c_kind": "Kind", "c_length": "Length", "c_inside": "Length in period", "c_state": "State", "c_remote": "Remote",
        "c_detail": "Details", "c_username": "Username", "c_camera_id": "Camera id", "c_media_from": "Recording position / range start",
        "c_media_to": "Range end", "c_seeks": "Seeks", "c_action": "Action", "c_reason": "Reason",
        "live": "Live", "playback": "Recording", "export": "Export", "refused": "Refused",
        "closed": "", "open": "Watching now", "unclosed": "No end recorded", "estimated": "Estimated end", "event": "",
        "create": "File created", "download": "File downloaded", "delete": "File deleted", "cancel": "Export cancelled",
        "removed": "Removed camera", "group": "Synchronised playback", "yes": "yes", "no": "", "no_start": "Start unknown", "system": "The system",
        "user_removed": "(removed)",
        "access_lost": "Cut: permission removed", "upstream_failure": "Cut: video failure",
        "none": "No views or actions in this period.", "clamped": "Records are kept for {days} days: the report starts on {day}.",
        "foot": "Times in {zone}. A person's time on a camera counts once even when they watched it in several windows, or live and recorded, "
                "at the same time. Producing this report is recorded in the audit log.",
        "digest": "Content digest", "page": "Page",
    },
}


def words(lang: str) -> dict[str, str]:
    return LABELS["en" if lang == "en" else "he"]


def dur(seconds: Any) -> str:
    """H:MM:SS (a length the screen, the CSV and the PDF all print the same way); empty for no length."""
    if seconds is None:
        return ""
    s = max(0, int(seconds))
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}"


def local(iso_text: str | None, zone_name: str, with_seconds: bool = True) -> str:
    """A UTC instant `YYYY-MM-DDTHH:MM:SSZ` as the zone's local `DD.MM.YYYY HH:MM[:SS]`."""
    if not iso_text:
        return ""
    try:
        at = dt.datetime.fromisoformat(iso_text.replace("Z", "+00:00"))
    except ValueError:
        return iso_text
    return at.astimezone(tz_zone(zone_name)).strftime("%d.%m.%Y %H:%M:%S" if with_seconds else "%d.%m.%Y %H:%M")


ISOLATE, POP = "\u2068", "\u2069"  # FIRST STRONG ISOLATE ... POP DIRECTIONAL ISOLATE (Unicode bidi)


def _i(text: Any) -> str:
    """A name or a place inside a fallback-engine line, isolated: its own direction never pulls the numbers and words around it (an
    English line with a Hebrew camera name, a place in brackets). The engine reorders and drops the marks before drawing."""
    return f"{ISOLATE}{text}{POP}" if text else ""


def _day(text: str) -> str:
    try:
        return dt.date.fromisoformat(text).strftime("%d.%m.%Y")
    except ValueError:
        return text


def who(row: dict[str, Any], L: dict[str, str]) -> str:
    """The person of a line: their name, or "the system" for a row no person acted in (an export cancelled when a permission was taken
    away)."""
    return str(row.get("user") or ("" if row.get("user_id") else L["system"]))


def person(row: dict[str, Any], L: dict[str, str]) -> str:
    """A person of the per-person table, marked when they are no longer a user of the installation."""
    name = str(row.get("name") or ("" if row.get("user_id") else L["system"]))
    return f'{name} {L["user_removed"]}' if row.get("removed") else name


def start_text(row: dict[str, Any], L: dict[str, str], zone_name: str, with_seconds: bool = True) -> str:
    """A line's start in local time, or "start unknown" for a playback stop whose start row was never read."""
    return local(row["start"], zone_name, with_seconds) if row.get("start") else L["no_start"]


def camera_label(row: dict[str, Any], L: dict[str, str]) -> str:
    name = row.get("camera_name") if "camera_name" in row else row.get("name")
    if name:
        return str(name)
    cid = str(row.get("camera") or "")
    return f'{L["removed"]} ({cid[-6:]})' if row.get("removed") else cid


def detail(row: dict[str, Any], L: dict[str, str], zone_name: str) -> str:
    """One short line of what else the row says: the export's action and range, the refusal's permission, the playback position."""
    k = row["kind"]
    parts: list[str] = []
    if k == "export":
        parts.append(L.get(row.get("action", ""), row.get("action", "")))
        if row.get("media_from") and row.get("media_to"):
            parts.append(f'{local(row["media_from"], zone_name, False)} - {local(row["media_to"], zone_name, False)}')
    elif k == "refused":  # what was asked, in words; the permission and the reason code are the CSV's own columns
        asked = {"video.live": "live", "video.playback": "playback", "video.export": "export"}.get(str(row.get("action", "")))
        if asked:
            parts.append(L[asked])
    elif k == "playback":
        if row.get("group"):
            parts.append(L["group"])
        if row.get("media_from"):
            parts.append(local(row["media_from"], zone_name, False))
    elif row.get("reason"):
        parts.append(L.get(row["reason"], row["reason"]))
    return " · ".join(p for p in parts if p)


# ---------------------------------------------------------------- CSV

CSV_VIEWS = ("lines", "users", "cameras")


def csv_rows(view: str, model: dict[str, Any], lines: Iterable[dict[str, Any]], lang: str) -> Iterator[list[Any]]:
    """The header, then one row per line / person / camera; every cell through the formula guard. Times are local to the report's zone,
    named in the header; lengths are seconds (a number a spreadsheet adds up) next to their H:MM:SS text."""
    from .tickets.text_hygiene import csv_cell

    L = words(lang)
    zone_name = model["period"]["zone"]
    tz_note = f" ({zone_name})"
    if view == "users":
        yield [csv_cell(c) for c in (L["c_name"], L["c_username"], L["c_sessions"], L["c_live"] + " (s)", L["c_playback"] + " (s)", L["c_watch"],
                                     L["c_cameras"], L["c_exports"], L["c_downloads"], L["c_refused"], L["c_last"] + tz_note)]
        for u in model["by_user"]:
            yield [csv_cell(v) for v in (person(u, L), u["username"], u["sessions"], u["live_seconds"], u["playback_seconds"], dur(u["watch_seconds"]),
                                         u["cameras"], u["exports"], u["downloads"], u["refused"], local(u["last_at"], zone_name))]
        return
    if view == "cameras":
        yield [csv_cell(c) for c in (L["c_name"], L["c_camera_id"], L["c_place"], L["c_sessions"], L["c_live"] + " (s)", L["c_playback"] + " (s)",
                                     L["c_watch"], L["c_users"], L["c_exports"], L["c_downloads"], L["c_refused"], L["c_last"] + tz_note)]
        for c in model["by_camera"]:
            yield [csv_cell(v) for v in (camera_label(c, L), c["camera"], c["place"], c["sessions"], c["live_seconds"], c["playback_seconds"],
                                         dur(c["watch_seconds"]), c["users"], c["exports"], c["downloads"], c["refused"], local(c["last_at"], zone_name))]
        return
    yield [csv_cell(c) for c in (L["c_kind"], L["c_start"] + tz_note, L["c_end"] + tz_note, L["c_length"] + " (s)", L["c_length"], L["c_inside"] + " (s)",
                                 L["c_state"], L["person"], L["c_username"], L["camera"], L["c_camera_id"], L["c_place"], L["c_remote"], L["c_action"],
                                 L["c_media_from"] + tz_note, L["c_media_to"] + tz_note, L["c_seeks"], L["c_reason"])]
    for r in lines:
        yield [csv_cell(v) for v in (
            L[r["kind"]], start_text(r, L, zone_name), local(r["end"], zone_name), r["seconds"], dur(r["seconds"]), r["inside_seconds"],
            L.get(r["state"], r["state"]), who(r, L), r.get("username", ""), camera_label(r, L), r["camera"], r["place"], L["yes"] if r["remote"] else "",
            L.get(r.get("action", ""), r.get("action", "")), local(r.get("media_from"), zone_name), local(r.get("media_to"), zone_name),
            r.get("seeks", ""), L.get(r.get("reason", ""), r.get("reason", "")))]


def filename(model: dict[str, Any], ext: str, view: str = "lines") -> str:
    p = model["period"]
    tail = "" if view == "lines" else f"-{view}"
    return f"viewing-report-{p['from']}-{p['to']}{tail}.{ext}"


def digest(model: dict[str, Any]) -> str:
    body = {k: v for k, v in model.items() if k not in ("digest", "lang")}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")).hexdigest()


# ---------------------------------------------------------------- PDF: the HTML (WeasyPrint) and the fallback lines (fpdf2)

def _filter_text(model: dict[str, Any], L: dict[str, str]) -> str:
    """The filter line; each name isolated (FSI ... PDI), so a name never pulls the separators and labels around it."""
    names = model.get("filter_names") or {}
    parts = []
    for key, label in (("user", "person"), ("camera", "camera"), ("area", "area")):
        if names.get(key):
            parts.append(f'{L[label]}: {_i(names[key])}')
    kinds = model["filters"]["kinds"]
    if len(kinds) < 4:
        parts.append(f'{L["kinds"]}: ' + ", ".join(L[k] for k in kinds))
    return " · ".join(parts) or L["all"]


def kpis(model: dict[str, Any], lang: str) -> list[tuple[str, str]]:
    L = words(lang)
    t = model["totals"]
    return [(L["k_sessions"], f'{t["sessions"]:,}'), (L["k_watch"], dur(t["watch_seconds"])), (L["k_users"], f'{t["users"]:,}'),
            (L["k_cameras"], f'{t["cameras"]:,}'), (L["k_exports"], f'{t["exports"]:,}'), (L["k_downloads"], f'{t["downloads"]:,}'),
            (L["k_refused"], f'{t["refused"]:,}')]


def _css(lang: str) -> str:
    from .bill_pdf_html import ASSET_SCHEME

    fonts = "".join(f'@font-face {{ font-family: {fam}; src: url("{ASSET_SCHEME}{f}-{w}.ttf"); font-weight: {w}; }}\n'
                    for fam, f in (("HeeboHe", "Heebo-he"), ("HeeboLa", "Heebo-la"), ("NotoCy", "NotoSans-cy"), ("NotoAr", "NotoSansArabic-ar")) for w in (400, 700))
    side = "left" if lang == "he" else "right"
    return fonts + f"""
@page {{ size: A4; margin: 14mm 12mm 18mm;
  @bottom-center {{ content: counter(page) " / " counter(pages); font: 8pt HeeboLa; color: #5b6a85; white-space: nowrap; padding: 0 4mm; direction: ltr; }}
  @bottom-{side} {{ content: element(foot); }} }}
body {{ font-family: HeeboHe, HeeboLa, NotoCy, NotoAr; font-size: 9pt; color: #1d2433; }}
.hd {{ border-bottom: 1.5pt solid #1d2433; padding-bottom: 4pt; margin-bottom: 8pt; display: flex; justify-content: space-between; align-items: flex-end; }}
.hd h1 {{ margin: 0; font-size: 17pt; }} .brand img {{ display: block; height: 8mm; width: auto; }}
.sub {{ color: #5b6a85; font-size: 8.5pt; margin: 1pt 0; }}
h2 {{ font-size: 11.5pt; margin: 12pt 0 4pt; border-bottom: 0.6pt solid #d5dbe6; padding-bottom: 2pt; break-after: avoid; }}
.kpis {{ display: flex; gap: 4pt; margin: 6pt 0 4pt; }}
.kpis div {{ flex: 1; border: 0.6pt solid #d5dbe6; border-radius: 4pt; padding: 4pt 5pt; }}
.kpis span {{ display: block; color: #5b6a85; font-size: 7.5pt; }} .kpis b {{ font-size: 12pt; direction: ltr; unicode-bidi: isolate; }}
table {{ width: 100%; border-collapse: collapse; font-size: 8pt; }} thead {{ display: table-header-group; }} tr {{ break-inside: avoid; }}
th, td {{ border-bottom: 0.5pt solid #e3e8f0; padding: 2.5pt 3pt; text-align: start; vertical-align: top; }}
th {{ color: #5b6a85; font-weight: 700; background: #f4f6fa; }}
.n {{ direction: ltr; unicode-bidi: isolate; white-space: nowrap; }}
.note {{ color: #5b6a85; font-size: 8pt; margin: 3pt 0; }}
.foot {{ position: running(foot); font-size: 6.5pt; color: #8a94a8; text-align: {side}; }}
"""


def _table(head: list[str], rows: list[list[str]], empty: str) -> str:
    if not rows:
        return f'<p class="note">{E(empty)}</p>'
    th = "".join(f"<th>{E(h)}</th>" for h in head)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f"<table><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table>"


def _n(v: Any) -> str:
    return f'<span class="n">{E(str(v))}</span>'


def _name(v: Any) -> str:
    """A name or a place in a table cell: isolated (<bdi> and FSI ... PDI), so a Latin name in the Hebrew document - or a Hebrew one in
    the English document - keeps its own order ("Gate (2)" keeps its bracket) while the cell keeps the page's alignment."""
    return f"<bdi>{E(_i(v))}</bdi>" if v else ""


def html_of(model: dict[str, Any]) -> str:
    from .bill_pdf_html import BRAND_URL

    lang = model["lang"]
    L = words(lang)
    p = model["period"]
    z = p["zone"]
    head = (f'<div class="hd"><div><h1>{E(L["title"])}</h1>'
            f'<p class="sub">{E(L["period"])}: <span class="n">{E(_day(p["from"]))} - {E(_day(p["to"]))}</span> · {E(L["zone"])}: <span class="n">{E(z)}</span></p>'
            f'<p class="sub">{E(L["filters"])}: {E(_filter_text(model, L))}</p></div>'
            f'<div class="brand"><img src="{BRAND_URL}" alt="SmplWise"></div></div>')
    parts = [head]
    if p["clamped"]:
        parts.append(f'<p class="note" data-clamped>{E(fmt(L["clamped"], days=p["retention_days"], day=_day(p["earliest"])))}</p>')
    parts.append('<div class="kpis">' + "".join(f'<div><span>{E(k)}</span><b>{E(v)}</b></div>' for k, v in kpis(model, lang)) + "</div>")
    parts.append(f'<section data-section="users"><h2>{E(L["by_user"])}</h2>' + _table(
        [L["c_name"], L["c_sessions"], L["c_live"], L["c_playback"], L["c_watch"], L["c_cameras"], L["c_exports"], L["c_downloads"], L["c_refused"], L["c_last"]],
        [[_name(person(u, L)), _n(u["sessions"]), _n(dur(u["live_seconds"])), _n(dur(u["playback_seconds"])), _n(dur(u["watch_seconds"])), _n(u["cameras"]),
          _n(u["exports"]), _n(u["downloads"]), _n(u["refused"]), _n(local(u["last_at"], z, False))] for u in model["by_user"]], L["none"]) + "</section>")
    parts.append(f'<section data-section="cameras"><h2>{E(L["by_camera"])}</h2>' + _table(
        [L["c_name"], L["c_place"], L["c_sessions"], L["c_live"], L["c_playback"], L["c_watch"], L["c_users"], L["c_exports"], L["c_downloads"], L["c_refused"]],
        [[_name(camera_label(c, L)), _name(c["place"]), _n(c["sessions"]), _n(dur(c["live_seconds"])), _n(dur(c["playback_seconds"])), _n(dur(c["watch_seconds"])),
          _n(c["users"]), _n(c["exports"]), _n(c["downloads"]), _n(c["refused"])] for c in model["by_camera"]], L["none"]) + "</section>")
    lines = model["lines"][:PDF_LINES]
    note = (f'<p class="note">{E(fmt(L["lines_note"], shown=len(lines), total=model["lines_total"]))}</p>' if model["lines_total"] > len(lines) else "")
    parts.append(f'<section data-section="lines"><h2>{E(L["lines"])}</h2>{note}' + _table(
        [L["c_start"], L["c_end"], L["c_kind"], L["person"], L["camera"], L["c_length"], L["c_state"], L["c_detail"]],
        [[_n(local(r["start"], z)) if r.get("start") else E(L["no_start"]), _n(local(r["end"], z)), E(L[r["kind"]]), _name(who(r, L)),
          _name(camera_label(r, L)), _n(dur(r["seconds"])), E(L.get(r["state"], "")), E(detail(r, L, z))] for r in lines], L["none"]) + "</section>")
    gen = dt.datetime.fromisoformat(p["generated_at"].replace("Z", "+00:00"))
    foot = (f'<div class="foot">{E(L["foot"].format(zone=z))} · {E(L["generated"])} {gen.astimezone(tz_zone(z)):%d.%m.%Y %H:%M} · '
            f'{E(L["digest"])} <span class="n">sha256 {E(model["digest"][:16])}</span></div>')
    direction = "rtl" if lang == "he" else "ltr"
    return (f'<!doctype html><html lang="{lang}" dir="{direction}"><head><meta charset="utf-8"><title>{E(L["title"])}</title><style>{_css(lang)}</style></head>'
            f'<body>{foot}{"".join(parts)}</body></html>')


def plain_lines(model: dict[str, Any]) -> list[tuple[str, float]]:
    """The fallback engine's content: (text, size) lines with the same figures (no tables)."""
    lang = model["lang"]
    L = words(lang)
    p = model["period"]
    z = p["zone"]
    out: list[tuple[str, float]] = [(L["title"], 16), (f'{L["period"]}: {_day(p["from"])} - {_day(p["to"])} · {L["zone"]}: {z}', 9.5),
                                    (f'{L["filters"]}: {_filter_text(model, L)}', 9)]
    if p["clamped"]:
        out.append((fmt(L["clamped"], days=p["retention_days"], day=_day(p["earliest"])), 8.5))
    out.append((" · ".join(f"{k}: {v}" for k, v in kpis(model, lang)), 9.5))
    out.append((L["by_user"], 12))
    out += [(f'{_i(person(u, L))}: {L["c_sessions"]} {u["sessions"]} · {L["c_live"]} {dur(u["live_seconds"])} · {L["c_playback"]} {dur(u["playback_seconds"])} · '
             f'{L["c_cameras"]} {u["cameras"]} · {L["c_exports"]} {u["exports"]} · {L["c_downloads"]} {u["downloads"]} · {L["c_refused"]} {u["refused"]}', 8.5)
            for u in model["by_user"]] or [(L["none"], 8.5)]
    out.append((L["by_camera"], 12))
    out += [(f'{_i(camera_label(c, L) + (" (" + c["place"] + ")" if c["place"] else ""))}: {L["c_sessions"]} {c["sessions"]} · {L["c_live"]} {dur(c["live_seconds"])} · '
             f'{L["c_playback"]} {dur(c["playback_seconds"])} · {L["c_users"]} {c["users"]} · {L["c_exports"]} {c["exports"]} · {L["c_downloads"]} {c["downloads"]}', 8.5)
            for c in model["by_camera"]] or [(L["none"], 8.5)]
    lines = model["lines"][:PDF_LINES]
    out.append((L["lines"], 12))
    if model["lines_total"] > len(lines):
        out.append((fmt(L["lines_note"], shown=len(lines), total=model["lines_total"]), 8))
    for r in lines:
        extra = " · ".join(x for x in (L.get(r["state"], ""), detail(r, L, z)) if x)
        when = start_text(r, L, z) if r["kind"] in ("export", "refused") else f'{start_text(r, L, z)} - {local(r["end"], z) or "…"}'
        fields = (when, L[r["kind"]], _i(who(r, L)), _i(camera_label(r, L)), dur(r["seconds"]), extra)
        out.append((" · ".join(x for x in fields if x), 8))
    if not lines:
        out.append((L["none"], 8.5))
    out.append((L["foot"].format(zone=z), 7))
    return out


def utc_now_iso() -> str:
    return dt.datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
