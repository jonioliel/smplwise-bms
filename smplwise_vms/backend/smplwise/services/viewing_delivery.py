"""SHIFT-AUTO-2670 (docs/changes/SHIFT-AUTO-2670.md): the monthly camera viewing report by e-mail - what is in the mail. WHEN it goes out, to whom,
the ledger, the retries and the card are the monthly building report's (services/insights_delivery.py, document "viewing"): one mechanism.

The report (VIEWING-REPORT-2640) says who watched which camera, so its readers are the people who may open it in the product: holders of
`audit.read` at the installation (system administrators). That is checked when the list is saved and AGAIN for every mail, right before it
is built (`may_read`, called by insights_delivery for each row); the report is built with that person's own reach, so a camera he is denied
is not in it, as on the screen. It is a mail of its own - never attached to the building report, whose readers are other people - and goes
only to a person's own address, never to a shared notification address. The mail's text holds totals only (no name, no camera); the PDF is
the one the screen downloads. Every mail that was sent is recorded (`reports.viewing.mail`: ids and counts)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..rbac import INSTALLATION, authorize
from . import viewing_report as vr
from . import viewing_report_doc as doc


class TooLarge(Exception):
    """The month has more audit rows than one report reads (viewing_report.MAX_READ_ROWS)."""


def may_read(conn: sqlite3.Connection, principal: Any) -> bool:
    """Exactly the rule of GET /reports/viewing."""
    return authorize(conn, principal, vr.PERMISSION, INSTALLATION).allowed


def _days(month: str) -> tuple[str, str]:
    import calendar

    y, m = int(month[:4]), int(month[5:7])
    return f"{month}-01", f"{month}-{calendar.monthrange(y, m)[1]:02d}"


def build_model(conn: sqlite3.Connection, principal: Any, month: str, lang: str, now_ts: float) -> dict[str, Any] | None:
    """The whole month's report as `principal` reads it on the screen, ready for the PDF; None when he may not read it. `TooLarge`."""
    from ..routers.viewing_report import _running  # the sessions running right now: the same registries the screen asks
    from .settings_store import setting_value

    if not may_read(conn, principal):
        return None
    p = vr.period(*_days(month), str(setting_value(conn, "time.zone")), now_ts, int(setting_value(conn, "audit.retention_days")))
    if vr.read_rows(conn, p, vr.KINDS) > vr.MAX_READ_ROWS:
        raise TooLarge
    n = vr.names(conn)
    f = vr.Filters(user_id=None, camera=None, area=None, kinds=vr.KINDS, hidden=False)
    model = vr.build(conn, principal, p, f, _running(), list_limit=doc.PDF_LINES, reach=vr.Reach(conn, principal, n), n=n)
    model["filter_names"] = {"user": None, "camera": None, "area": None}
    model["lang"] = lang
    model["digest"] = doc.digest(model)
    return model


def pdf_of(model: dict[str, Any]) -> tuple[bytes | None, str | None]:
    """(the PDF, None) or (None, the reason it cannot go along): the same codes as the building report's file."""
    from . import notify_email as ne
    from . import viewing_report_pdf

    try:
        content = viewing_report_pdf.render(model)
    except viewing_report_pdf.PdfError as e:
        return None, e.code
    return (None, "pdf_too_large") if len(content) > ne.MAX_ATTACHMENT_BYTES else (content, None)


def message(model: dict[str, Any], month: str, site: str, link_base: str, pdf: bytes | None, *, test: bool = False) -> Any:
    from . import notify_email as ne
    from .building_report_extra import month_name
    from .notify_delivery_lang import word

    lang = model["lang"]
    he = lang == "he"
    L = doc.words(lang)
    rows = doc.kpis(model, lang)
    p = model["period"]
    intro = f'{L["period"]}: {month}' + (f" · {site}" if site else "")
    if pdf is not None:
        note = "הדוח המלא מצורף כקובץ PDF. הוא מיועד לך בלבד." if he else "The full report is attached as a PDF. It is for you only."
    else:
        note = "הפעם הדוח המלא (PDF) לא צורף; אפשר להוריד אותו ב-Arx." if he else "The full report (PDF) is not attached this time; it can be downloaded in Arx."
    if p["clamped"]:
        note += " " + L["clamped"].format(days=p["retention_days"], day=p["earliest"])
    link = f"{link_base}/#/system/audit/viewing" if link_base else ""
    footer = word(ne.FOOTER, lang)
    text = "\n".join([ne._rtl(L["title"], lang), ne._rtl(intro, lang), "", *[ne._rtl(f"{k}: {v}", lang) for k, v in rows], "", ne._rtl(note, lang), "", ne._rtl(footer, lang)])
    mark = ("[בדיקה] " if he else "[Test] ") if test else ""
    subject = ne.oneline(f'{mark}Arx · {L["title"]} {month}' + (f" · {site}" if site else ""), ne.MAX_SUBJECT)
    files = (ne.Attachment(doc.filename(model, "pdf"), pdf),) if pdf is not None else ()
    return ne.Rendered(subject, text, ne._page(f'{L["title"]} · {month_name(month, lang)}', rows, "info", link, footer, f"{intro} · {note}", cta=False, lang=lang), files)


def record(conn: sqlite3.Connection, user_id: str, model: dict[str, Any], *, attached: bool) -> None:
    """The trail of a mail that went out: to whom (the user's id) and which report (the period, counts and the digest the PDF prints)."""
    from ..audit import audit

    p = model["period"]
    audit(conn, actor=None, action="reports.viewing.mail", decision="allowed", resource_type="viewing_report", resource_id=p["from"],
          details={"to_user": user_id, "from": p["from"], "to": p["to"], "lines": model["totals"]["lines"], "lang": model["lang"], "attached": attached, "digest": model["digest"][:16]})
