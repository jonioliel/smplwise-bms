"""RECORDING-CERT-2650: the render child of the monthly recording certificate - one JSON job on stdin (the certificate's stored model plus its
code, key id and QR text, services/recording_certificate.doc_model), the PDF on stdout, no network (services/bill_pdf_engine.child_main).

The layout, fpdf2 only (services/recording_certificate_pdf.py says why), A4 portrait, Hebrew right to left first and English:
- a band on every page (the site, the title and month; the installer's logo while white label is on, then the SmplWise logo - an
  addition, never a replacement, CR-LOGOS295 section 8) and a foot (page X of Y, the verification code);
- page 1: the title, the period and zone, the installer's line (white label), the verdict (the percentage of fine camera-days, the one line
  "30 cameras · target 14 days kept · 0 gaps"), the count tiles, then per recorder and per camera tables;
- the daily detail of every camera: a strip of one square per day (fine / gap / below the target / unknown / not checked / not in service),
  its numbers, its notes (added in the month, left the check, records on events) and its gaps with start, end (local time by the
  installation's IANA zone) and length - the first `gap_cap` gaps of each camera and a count of the rest, so a long month stays within the
  page limit (review 13.12 M6: never refused for its length);
- what was checked and how (the honest rules), then the verification block: the code, the key id (for comparison only), the QR code
  (services/qr_code.py) and how to check it - on the site's own verification screen, or with the site's public key obtained from the
  installer by a separate channel. The public key is NOT printed: a key printed in the document proves nothing (review 13.12 H1).
Every word comes from LABELS (he / en); names come from the model as they are. Nothing is fetched: the logo and fonts are bundled files."""
from __future__ import annotations

import base64
import datetime as dt
import io
import os
from typing import Any

from .bill_pdf_engine import ASSET_DIR, FONT_DIR, MAX_PAGES, MAX_PDF_BYTES, RenderRefused, child_main

BRAND_FILE = "smplwise-word.png"
MONTHS = {
    "he": ("ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"),
    "en": ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"),
}

LABELS: dict[str, dict[str, str]] = {
    "he": {
        "title": "תעודת הקלטה חודשית", "product": "SmplWise Arx", "page_of": "עמוד {n} מתוך {total}", "code_foot": "קוד אימות {code}",
        "period": "התקופה: {a} עד {b} · אזור זמן {z}", "interim": "תעודת ביניים: החודש עוד לא הסתיים, והיא מכסה את הימים עד {d}.",
        "issued_auto": "הונפקה אוטומטית ב־{t}", "issued_manual": "הונפקה ב־{t}", "installer": "המתקין: {name}", "no_site": "האתר",
        "pct_word": "מימי המצלמה היו תקינים", "pct_word_weaker": "מימי המצלמה נבדקו במלואם והיו תקינים", "verdict": "{cams} · יעד {t} ימי שמירה · {gaps}",
        "cams_one": "מצלמה אחת", "cams_n": "{n} מצלמות", "gaps_one": "חור אחד", "gaps_n": "{n} חורים",
        "clean": "כל המצלמות הוקלטו בלי חורים ושמרו את יעד ימי השמירה בכל ימי התקופה.",
        "not_clean": "לא כל הימים היו תקינים. הפירוט בטבלאות ובפירוט היומי.",
        "head_weaker": "החורים נבדקו רק בחלק מהימים", "head_weaker_all": "חורים בתוך היום לא נבדקו",
        "fine_weaker": "לא נמצאה תקלה, אבל לא כל הימים נבדקו במלואם.",
        "weaker": "ב־{n} ימי מצלמה לא נבדקו חורים בתוך היום (נבדקו כהקלטה לפי אירועים).",
        "weaker_some": "בחלק מימי המצלמה לא נבדקו חורים בתוך היום (נבדקו כהקלטה לפי אירועים).",
        "clean_left": "כל ימי המצלמה שנספרו היו תקינים, אבל מצלמות הוצאו מהבדיקה במהלך החודש ונספרות רק עד אז.",
        "k_cameras": "מצלמות", "k_ok": "ימים תקינים", "k_of": "{a} מתוך {b}", "k_gaps": "חורים", "k_gaps_found": "חורים שנמצאו", "k_below": "ימים מתחת ליעד",
        "k_unknown": "ימים לא ידועים", "k_not_checked": "ימים שלא נבדקו",
        "s_recorders": "לפי מקליט", "s_cameras": "לפי מצלמה", "s_details": "פירוט יומי לכל מצלמה", "s_method": "מה נבדק ואיך",
        "s_verify": "אימות התעודה", "s_excluded": "מצלמות שהוחרגו מהבדיקה (אינן נספרות): {names}",
        "s_left": "מצלמות שהוצאו מהבדיקה במהלך החודש: {names}. הן נספרות עד הלילה האחרון שנבדק.",
        "h_recorder": "מקליט", "h_cameras": "מצלמות", "h_camera_days": "ימי מצלמה", "h_ok": "תקינים", "h_pct": "% תקין", "h_gaps": "חורים",
        "h_below": "מתחת ליעד", "h_not_checked": "לא נבדקו", "h_unknown": "לא ידוע", "h_camera": "מצלמה", "h_in_service": "ימים בשירות",
        "h_checked": "נבדקו", "h_target_met": "יעד נשמר", "h_gap_time": "זמן חורים", "h_oldest": "ההקלטה הישנה ביותר",
        "no_recorder": "—", "none": "—",
        "d_numbers": "ימים בשירות {s} · נבדקו {c} · תקינים {o} · יעד נשמר {t} מתוך {s} (יעד {target} ימים)",
        "d_numbers_weaker": "ימים בשירות {s} · נבדקו {c} · תקינים {o} · נבדקו חלקית {w} · יעד נשמר {t} מתוך {s} (יעד {target} ימים)",
        "d_kept": "ימי שמירה בבדיקה האחרונה: {last} · הנמוך בתקופה: {low} · ההקלטה הישנה ביותר: {oldest}",
        "d_gaps": "{gaps} · יחד {t} · הארוך {l}", "d_no_gaps": "לא נמצא חור באף לילה שנבדק.",
        "d_no_gaps_events": "לא היה יום שלם בלי הקלטה. ב־{n} לילות לא נבדקו חורים בתוך היום.",
        "d_no_gaps_events_some": "לא היה יום שלם בלי הקלטה. חורים בתוך היום לא נבדקו בכל הלילות.",
        "n_added": "נוספה למערכת ב־{d}: הימים שלפני כן אינם נספרים.", "n_removed": "כבר לא במערכת: נספרת עד הלילה האחרון שנבדק, {d}.",
        "n_excluded_now": "מוחרגת כעת מהבדיקה.", "n_events": "נבדקה כמצלמה שמקליטה לפי אירועים: רק יום שלם בלי הקלטה.",
        "n_events_part": "ב־{n} לילות נבדקה כמצלמה שמקליטה לפי אירועים: רק יום שלם בלי הקלטה.",
        "n_events_some": "בחלק מהלילות נבדקה כמצלמה שמקליטה לפי אירועים: רק יום שלם בלי הקלטה.",
        "n_filling": "ב־{n} לילות המקליט עוד התמלא: הוא חדש, ויש עדיין מקום בדיסק.",
        "n_left_excluded": "הוחרגה מהבדיקה במהלך החודש: נספרת עד הלילה האחרון שנבדק, {d}.",
        "n_capped": "בלילה אחד נמצאו יותר מ־48 חורים: נשמרו 48.", "n_more_gaps": "ועוד {n} חורים שאינם מפורטים כאן.",
        "n_gap_cap": "כדי שהמסמך יישאר באורך סביר, בכל מצלמה מפורטים {n} החורים הראשונים בלבד. כל החורים נספרים במספרים ובטבלאות.",
        "n_gap_cap0": "כדי שהמסמך יישאר באורך סביר, החורים אינם מפורטים לכל מצלמה. כל החורים נספרים במספרים ובטבלאות.",
        "g_day": "תאריך", "g_start": "התחלה", "g_end": "סיום", "g_len": "משך", "g_whole": "כל היום, לא הוקלט דבר",
        "m_O": "תקין", "m_W": "נבדק חלקית", "m_G": "חור", "m_B": "מתחת ליעד", "m_X": "חור ומתחת ליעד", "m_U": "לא ידוע", "m_N": "לא נבדק", "m_-": "לא בשירות",
        "method": "\n".join((
            "בכל לילה, מהשעה {h}:00, המערכת שואלת את המקליט עצמו - קריאה בלבד - אילו הקלטות יש לכל מצלמה ביום הקודם.",
            "חור: הפסקה בהקלטה ארוכה מ־{m} דקות במצלמה שמקליטה ברציפות. במצלמה שמקליטה לפי אירועים, חור הוא רק יום שלם בלי שום הקלטה.",
            "ימי שמירה: עד כמה אחורה המקליט מחזיק הקלטות (לפי ההקלטה הישנה ביותר שלו), נמדד בכל לילה מול היעד. חוסר של עד 6 שעות אינו נחשב.",
            "יום תקין: הלילה נבדק, לא נמצא בו חור, והיעד נשמר. האחוז הוא ימים תקינים חלקי ימים בשירות.",
            "נבדק חלקית: נבדק רק שלא היה יום שלם בלי הקלטה, ולא חורים בתוך היום. הוא אינו נספר כיום תקין.",
            "לא ידוע: המקליט לא ענה או ענה רק בחלקו. לא נבדק: הבדיקה לא רצה באותו לילה. שני אלה לעולם אינם נספרים כתקינים.",
            # two short lines: fpdf2 (2.8.9, shaping + fallback fonts) garbles the last word of a wrapped Hebrew bullet line
            "מצלמה שנוספה באמצע החודש נספרת מיום הוספתה.",
            "מצלמה שהוסרה, הושבתה או הוחרגה במהלך החודש נספרת עד הלילה האחרון שנבדק, ושמה מופיע בעמוד הראשון.",
            "התקופה מסתיימת בלילה האחרון שהבדיקה שלו הסתיימה לכל המצלמות.",
            "מה לא נבדק: איכות התמונה, כיוון המצלמה ותוכן הקבצים. הבדיקה מסתמכת על רשימת ההקלטות שהמקליט מדווח.",
        )),
        "v_code": "קוד אימות", "v_key": "מזהה מפתח החתימה (להשוואה בלבד)",
        "v_how": "איך מאמתים: במסך האימות של המערכת באתר עצמו (הגדרות › אחסון ותוכנית הקלטה › תעודות הקלטה › אימות) מקלידים את הקוד, "
                 "מעלים את קובץ ה־PDF או מדביקים את תוכן קוד ה־QR. קוד ה־QR מכיל את נתוני התעודה ואת החתימה הדיגיטלית של המערכת. בלי "
                 "המערכת בודקים אותו רק עם המפתח הציבורי של האתר שמקבלים מהמתקין בערוץ נפרד, ולעולם לא עם מפתח שמודפס במסמך.",
        "v_proves": "החתימה מוכיחה שהמספרים בתעודה הונפקו על ידי המערכת הזו ולא שונו מאז. היא אינה מוכיחה דבר מעבר למה שהמקליט דיווח.",
        "hm": "{h} שע׳ {m} דק׳", "h": "{h} שע׳", "m": "{m} דק׳", "days": "{d} ימים",
    },
    "en": {
        "title": "Monthly recording certificate", "product": "SmplWise Arx", "page_of": "Page {n} of {total}", "code_foot": "Verification code {code}",
        "period": "Period: {a} to {b} · time zone {z}", "interim": "Interim certificate: the month has not ended; it covers the days up to {d}.",
        "issued_auto": "Issued automatically on {t}", "issued_manual": "Issued on {t}", "installer": "Installer: {name}", "no_site": "The site",
        "pct_word": "of the camera-days were fine", "pct_word_weaker": "of the camera-days were fully checked and fine", "verdict": "{cams} · target {t} days kept · {gaps}",
        "cams_one": "1 camera", "cams_n": "{n} cameras", "gaps_one": "1 gap", "gaps_n": "{n} gaps",
        "clean": "Every camera recorded without gaps and kept the days-kept target on every day of the period.",
        "not_clean": "Not every day was fine. The tables and the daily detail show where.",
        "head_weaker": "gaps checked on part of the days only", "head_weaker_all": "gaps within the day not checked",
        "fine_weaker": "Nothing wrong was found, but not every day was fully checked.",
        "weaker": "On {n} camera-days gaps within the day were not checked (checked as recording on events).",
        "weaker_some": "On some camera-days gaps within the day were not checked (checked as recording on events).",
        "clean_left": "Every camera-day counted was fine, but cameras were taken out of the check during the month and are counted only until then.",
        "k_cameras": "Cameras", "k_ok": "Fine days", "k_of": "{a} of {b}", "k_gaps": "Gaps", "k_gaps_found": "Gaps found", "k_below": "Days below the target",
        "k_unknown": "Unknown days", "k_not_checked": "Days not checked",
        "s_recorders": "By recorder", "s_cameras": "By camera", "s_details": "Daily detail per camera", "s_method": "What was checked and how",
        "s_verify": "Verifying this certificate", "s_excluded": "Cameras excluded from the check (not counted): {names}",
        "s_left": "Cameras taken out of the check during the month: {names}. They are counted until their last checked night.",
        "h_recorder": "Recorder", "h_cameras": "Cameras", "h_camera_days": "Camera-days", "h_ok": "Fine", "h_pct": "% fine", "h_gaps": "Gaps",
        "h_below": "Below target", "h_not_checked": "Not checked", "h_unknown": "Unknown", "h_camera": "Camera", "h_in_service": "Days in service",
        "h_checked": "Checked", "h_target_met": "Target kept", "h_gap_time": "Gap time", "h_oldest": "Oldest recording",
        "no_recorder": "—", "none": "—",
        "d_numbers": "Days in service {s} · checked {c} · fine {o} · target kept {t} of {s} (target {target} days)",
        "d_numbers_weaker": "Days in service {s} · checked {c} · fine {o} · partly checked {w} · target kept {t} of {s} (target {target} days)",
        "d_kept": "Days kept at the last check: {last} · lowest in the period: {low} · oldest recording: {oldest}",
        "d_gaps": "{gaps} · together {t} · the longest {l}", "d_no_gaps": "No gap was found on any night checked.",
        "d_no_gaps_events": "No whole day without recording. On {n} nights gaps within the day were not checked.",
        "d_no_gaps_events_some": "No whole day without recording. Gaps within the day were not checked on every night.",
        "n_added": "Added on {d}: the days before are not counted.", "n_removed": "No longer in the system: counted until its last checked night, {d}.",
        "n_excluded_now": "Excluded from the check now.", "n_events": "Checked as a camera that records on events: only a whole day without any recording is a gap.",
        "n_events_part": "On {n} nights checked as a camera that records on events: only a whole day without any recording is a gap.",
        "n_events_some": "On some nights checked as a camera that records on events: only a whole day without any recording is a gap.",
        "n_filling": "On {n} nights the recorder was still filling: it is new, and its disk has room.",
        "n_left_excluded": "Excluded from the check during the month: counted until its last checked night, {d}.",
        "n_capped": "More than 48 gaps on one night: 48 were kept.", "n_more_gaps": "And {n} more gaps not listed here.",
        "n_gap_cap": "To keep the document to a sensible length, only the first {n} gaps of each camera are listed. Every gap is counted in the "
                     "numbers and the tables.",
        "n_gap_cap0": "To keep the document to a sensible length, the gaps are not listed per camera. Every gap is counted in the numbers and the "
                      "tables.",
        "g_day": "Date", "g_start": "Start", "g_end": "End", "g_len": "Length", "g_whole": "Whole day, nothing recorded",
        "m_O": "Fine", "m_W": "Partly checked", "m_G": "Gap", "m_B": "Below target", "m_X": "Gap and below", "m_U": "Unknown", "m_N": "Not checked", "m_-": "Not in service",
        "method": "\n".join((
            "Every night from {h}:00 the system asks the recorder itself - read only - which recordings it holds for every camera on the day before.",
            "Gap: a break in recording longer than {m} minutes on a camera that records continuously. On a camera that records on events, only a "
            "whole day without any recording is a gap.",
            "Days kept: how far back the recorder keeps recordings (its oldest recording), measured every night against the target. Up to 6 hours "
            "short is not counted.",
            "Fine day: the night was checked, no gap was found and the target was kept. The percentage is fine days divided by days in service.",
            "Partly checked: only that no whole day was without recording, not gaps within the day. It is never counted as a fine day.",
            "Unknown: the recorder did not answer, or answered only in part. Not checked: the check did not run that night. Neither is ever counted "
            "as fine.",
            "A camera added during the month is counted from the day it was added.",
            "A camera removed, switched off or excluded during the month is counted until its last checked night, and page 1 names it.",
            "The period ends at the last night whose check was over for every camera.",
            "Not checked: picture quality, where the camera points and the content of the files. The check relies on the recorder's own list of "
            "recordings.",
        )),
        "v_code": "Verification code", "v_key": "Signing key id (for comparison only)",
        "v_how": "How to verify: on the site's own verification screen (Settings › Storage and recording plan › Recording certificates › Verify) "
                 "type the code, upload the PDF file or paste the content of the QR code. The QR code holds the certificate's numbers and the "
                 "system's digital signature. Without the system, check it only with the site's public key obtained from the installer through a "
                 "separate channel - never with a key printed in a document.",
        "v_proves": "The signature proves that the numbers in this certificate were issued by this system and were not changed since. It proves "
                    "nothing beyond what the recorder reported.",
        "hm": "{h} h {m} min", "h": "{h} h", "m": "{m} min", "days": "{d} days",
    },
}

# the look (the building report's and the hand-over report's colours): navy text, grey labels, a light band, the brand blue under it
NAVY, GREY, RULE, BAND, BLUE = (29, 36, 51), (91, 106, 133), (213, 219, 230), (243, 246, 251), (22, 119, 255)
GREEN, AMBER = (31, 122, 69), (154, 91, 0)
# the result's tone: green only when every day was fully checked and fine, navy (no alarm) when only partly checked days stand in between
TONES = {"clean": GREEN, "partial": NAVY, "problem": AMBER}
MARK_FILL = {"O": (63, 166, 106), "W": (116, 163, 219), "G": (232, 146, 36), "B": (181, 120, 46), "X": (196, 84, 32), "U": (189, 196, 209), "N": (255, 255, 255),
             "-": (244, 246, 250)}
MARK_EDGE = {"N": (150, 160, 178), "-": (232, 235, 241)}
MARGIN, TOP, BOTTOM, BAND_H, LOGO_H = 14.0, 30.0, 20.0, 22.0, 7.0
INSTALLER_LOGO_H, INSTALLER_LOGO_W = 11.0, 34.0  # the installer's logo in the band: at most this high and this wide (mm)
# the gap list of one camera: the most rows printed, tried in this order until the document fits the page limit (review 13.12 M6)
GAP_CAPS = (40, 20, 10, 5, 2, 0)
CAP_PAGES = 50                  # the length the first try aims at (render time grows with the pages), below the hard page limit
PAGE_MM = 297.0 - TOP - BOTTOM
_MIRROR = str.maketrans("()[]{}<>«»", ")(][}{><»«")


def _hebrew(text: str) -> bool:
    return any("֐" <= ch <= "׿" for ch in text)


def visual_ltr(text: str) -> str:
    """A line of the English copy in drawing order. The English copy prints Hebrew names; fpdf2's shaping engine merges a number that ends a
    Hebrew run with the English after it, so the line is reordered here with fpdf2's own Unicode bidi levels (rule L2) and drawn without the
    shaping engine; a bracket inside a right-to-left run is mirrored (rule L4). The rule of the hand-over report (SITE-HANDOVER-2640)."""
    if not _hebrew(text):
        return text
    from fpdf.bidi import BidiParagraph
    from fpdf.enums import TextDirection

    chars = BidiParagraph(text=text, base_direction=TextDirection.LTR).get_reordered_characters()
    return "".join(c.character.translate(_MIRROR) if c.embedding_level % 2 else c.character for c in chars if c.character not in "\u200e\u200f")


def visual_words(template: str) -> str:
    """A right-to-left line of Hebrew words and placeholders ("עמוד {n} מתוך {total}") in drawing order, for text drawn without the
    shaping engine: the words in reverse order, each Hebrew word's letters reversed (Hebrew letters need no joining)."""
    return " ".join(w[::-1] if _hebrew(w) else w for w in reversed(template.split(" ")))


def rtl_value(text: str) -> str:
    """A value of the Hebrew copy without Hebrew letters ("01.12.2026 07:00", "97.7%", a code) is led by a left-to-right mark, so the
    right-to-left paragraph keeps it in reading order. The mark is invisible."""
    if not text or _hebrew(text) or not any(ch.isalnum() for ch in text):
        return text
    return "‎" + text


# ---------------------------------------------------------------- words and numbers

def day_text(iso_day: str) -> str:
    d = dt.date.fromisoformat(iso_day)
    return f"{d:%d.%m.%Y}"


def month_title(month: str, lang: str) -> str:
    y, m = int(month[:4]), int(month[5:7])
    return f"{MONTHS[lang][m - 1]} {y}"


def issued_text(model: dict[str, Any]) -> str:
    from zoneinfo import ZoneInfo

    t = dt.datetime.fromisoformat(model["issued_at"].replace("Z", "+00:00"))
    try:
        t = t.astimezone(ZoneInfo(model["zone"]))
    except Exception:  # noqa: BLE001 - an unknown zone prints UTC (the model carries the zone name beside it)
        pass
    return f"{t:%d.%m.%Y %H:%M}"


def duration(seconds: int | float | None, lang: str) -> str:
    L = LABELS[lang]
    s = int(seconds or 0)
    h, m = divmod(max(0, s) // 60, 60)
    if h and m:
        return L["hm"].format(h=h, m=m)
    if h:
        return L["h"].format(h=h)
    return L["m"].format(m=max(m, 1) if s else 0)


def count_words(n: int, key: str, lang: str) -> str:
    """"1 gap" / "3 gaps", "חור אחד" / "3 חורים" (`key` is "cams" or "gaps")."""
    L = LABELS[lang]
    return L[f"{key}_one"] if n == 1 else L[f"{key}_n"].format(n=n)


def verdict_text(model: dict[str, Any], lang: str) -> str:
    """The headline: the cameras, the target and the gaps. "0 gaps" only when gaps were looked for on every checked day (PROOF-FIX-2641)."""
    L, t, weak = LABELS[lang], model["totals"], events_days(model)
    gaps = count_words(t["gaps"], "gaps", lang)
    if not t["gaps"] and weak != 0:
        gaps = L["head_weaker_all"] if weak and weak == t.get("checked_days") else L["head_weaker"]
    return L["verdict"].format(cams=count_words(t["cameras"], "cams", lang), t=target_text(t), gaps=gaps)


def pct_word(model: dict[str, Any], lang: str) -> str:
    """What the large percentage counts: with partly checked days it says "fully checked and fine", so a site that records on events does not
    read as a site on which nothing was fine (PROOF-FIX-2641)."""
    return LABELS[lang]["pct_word_weaker" if model["totals"].get("weaker_days") else "pct_word"]


def name_mark(name: str, lang: str) -> str:
    """A Hebrew name inside an English line is closed by a left-to-right mark, so the number or the contact after it is not pulled into the
    name's right-to-left run (Unicode rule W2 / N1); visual_ltr drops the mark after the reordering."""
    return name + "\u200e" if lang == "en" and _hebrew(name) else name


def days_num(v: Any) -> str:
    if v is None:
        return "—"
    r = round(float(v), 1)
    return f"{r:.1f}".removesuffix(".0")


def target_text(t: dict[str, Any]) -> str:
    return str(t["target_min"]) if t["target_min"] == t["target_max"] else f"{t['target_min']}–{t['target_max']}"


def events_nights(c: dict[str, Any]) -> int | None:
    """PROOF-FIX-2641: how many of the camera's nights had only the weaker events check and may hide a gap within the day. A certificate
    issued before 2.64.1 did not count them: None = some, 0 for a camera that was judged as continuous throughout."""
    n = c.get("days_events")
    if isinstance(n, int):
        return n
    return None if c.get("expect") in ("events", "mixed") else 0


def gaps_cell(gaps: int, cams: list[dict[str, Any]], lang: str) -> str:
    """The gaps of these cameras in a table: a number only when one was found, or when every night was checked for gaps within the day."""
    return str(gaps) if gaps or all(events_nights(c) == 0 for c in cams) else LABELS[lang]["m_W"]


def no_gaps_text(c: dict[str, Any], lang: str) -> str:
    """The line of a camera without a gap: "no gap was found" only when every checked night was checked for gaps within the day."""
    L = LABELS[lang]
    n = events_nights(c)
    if n is None:
        return L["d_no_gaps_events_some"]
    return L["d_no_gaps_events"].format(n=n) if n else L["d_no_gaps"]


def camera_notes(c: dict[str, Any], model: dict[str, Any], lang: str) -> list[str]:
    L = LABELS[lang]
    out = []
    if c["in_service_from"] > model["first_day"]:
        out.append(L["n_added"].format(d=day_text(c["in_service_from"])))
    if c["status"] == "removed":
        out.append(L["n_removed"].format(d=day_text(c["in_service_to"])))
    if c["status"] == "excluded" and c.get("left"):
        out.append(L["n_left_excluded"].format(d=day_text(c["in_service_to"])))
    elif c.get("excluded_now"):
        out.append(L["n_excluded_now"])
    n = events_nights(c)
    if c["expect"] == "events" and n != 0:
        out.append(L["n_events"])
    elif n != 0:
        out.append(L["n_events_some"] if n is None else L["n_events_part"].format(n=n))
    if c.get("days_filling"):
        out.append(L["n_filling"].format(n=c["days_filling"]))
    if c.get("gaps_capped"):
        out.append(L["n_capped"])
    return out


def events_days(model: dict[str, Any]) -> int | None:
    """PROOF-FIX-2641: the camera-days of a certificate that had only the weaker events check. None = some did, but the model (issued before
    2.64.1) did not count them."""
    total = (model.get("totals") or {}).get("events_days")
    if isinstance(total, int):
        return total
    each = [events_nights(c) for c in model.get("cameras") or []]
    return None if None in each else sum(n or 0 for n in each)


def result_of(model: dict[str, Any]) -> str:
    """PROOF-FIX-2641: the certificate's result in one word, for the document's tone and the screen's. `clean`: every day of every camera was
    fully checked and fine, and no camera left the check. `partial`: nothing wrong was found, but some of these days were checked only for a
    whole day without recording - neither green nor an alarm. `problem`: anything else. A certificate of 2.64.0 counted such days as fine
    without saying so (`events_days` None): it is `partial`, its signed numbers stay."""
    t = model["totals"]
    good = t["ok_days"] + int(t.get("weaker_days") or 0)
    if not t["cameras"] or t["camera_days"] <= 0 or good != t["camera_days"] or t.get("cameras_left"):
        return "problem"
    return "clean" if events_days(model) == 0 else "partial"


def verdict_lines(model: dict[str, Any], lang: str) -> list[str]:
    """The sentences under the verdict: "every camera, every day" only for a clean certificate - never while a camera left the check during
    the month (review 13.12 M1: then the qualified sentence), and never "without gaps" or "fine" while some of its nights had only the
    weaker events check: how many is the next sentence (PROOF-FIX-2641). One line each: fpdf2 garbles the last word of a wrapped Hebrew line."""
    L, t, weak = LABELS[lang], model["totals"], events_days(model)
    result = result_of(model)
    if result != "problem":
        said = L["clean"] if result == "clean" else L["fine_weaker"]
    elif t.get("cameras_left") and t["camera_days"] and t["ok_days"] + int(t.get("weaker_days") or 0) == t["camera_days"]:
        said = L["clean_left"] if weak == 0 else L["fine_weaker"]  # the cameras that left are named under the tiles
    else:
        said = L["not_clean"]
    if weak == 0:
        return [said]
    return [said, L["weaker_some"] if weak is None else L["weaker"].format(n=weak)]


def gap_cap(model: dict[str, Any], max_pages: int) -> int:
    """The first try of the gap rows per camera: the most (GAP_CAPS) whose estimated length fits CAP_PAGES (or the page limit, if lower);
    render_fpdf2 steps down further when the page limit is still hit. Millimetres per element, measured on the layout below."""
    cams = model.get("cameras") or []
    budget = min(max_pages, CAP_PAGES) * PAGE_MM * 0.8
    fixed = 150.0 + 7.0 * (len(cams) + len(model.get("recorders") or [])) + 170.0
    for cap in GAP_CAPS:
        need = fixed
        for c in cams:
            rows = min(len(c.get("gaps") or []), cap)
            need += 36.0 + (9.0 + 6.6 * rows if rows else 0.0) + (4.0 if int(c.get("gaps_count") or 0) > rows else 0.0)
        if need <= budget:
            return cap
    return 0


def doc_lines(model: dict[str, Any]) -> list[str]:
    """The document's words as plain lines (no layout): what a text extraction of the PDF must find (tests)."""
    lang = model.get("lang") or "he"
    L = LABELS[lang]
    t = model["totals"]
    lines = [L["title"], month_title(model["month"], lang), model.get("site") or L["no_site"],
             verdict_text(model, lang), f'{t["ok_pct"]}%', *verdict_lines(model, lang), model["code"]]
    if model.get("left"):
        lines.append(L["s_left"].format(names=", ".join(model["left"])))
    for c in model["cameras"]:
        lines.append(c["name"])
    return lines


# ---------------------------------------------------------------- the drawing

def render_fpdf2(model: dict[str, Any], max_pages: int = MAX_PAGES) -> bytes:
    """One pass: "page X of Y" in every foot takes Y from fpdf2's page-count alias, filled in when the file is written (it reserves the
    width of three digits; the foot never moves the text). A render over the page limit is tried again with fewer gap rows per camera
    (GAP_CAPS, from `gap_cap`), down to none: the length of the month never refuses the certificate (review 13.12 M6) - the caller sizes
    the limit so that the rows without gap lists fit. (Two passes - one to count the pages - doubled the Hebrew shaping time: a 120-camera
    month took about 150 s on a loaded PC, past the render child's 90 s.)"""
    first = gap_cap(model, max_pages)
    caps = [c for c in GAP_CAPS if c <= first]
    for i, cap in enumerate(caps):
        try:
            pdf = _draw(model, max_pages, cap)
        except RenderRefused as e:
            if e.code == "pdf_page_limit" and i < len(caps) - 1:
                continue
            raise
        data = _output(pdf)
        if len(data) > MAX_PDF_BYTES:
            raise RenderRefused("pdf_too_large")
        return data
    raise RenderRefused("pdf_page_limit")


NB = "{nb}"  # fpdf2's page-count alias (alias_nb_pages), replaced by the number of pages when the file is written


def _output(pdf: Any) -> bytes:
    out = pdf.output()
    return bytes(out) if not isinstance(out, bytes) else out


def _installer_logo(model: dict[str, Any]) -> tuple[bytes, float, float] | None:
    """(PNG bytes, width, height in mm) of the installer's logo the job carries (services/recording_certificate.installer_logo), or None."""
    text = model.get("installer_logo")
    if not text:
        return None
    try:
        from PIL import Image

        raw = base64.b64decode(text, validate=True)
        with Image.open(io.BytesIO(raw)) as im:
            ratio = im.width / im.height
    except Exception:  # noqa: BLE001 - a logo is decoration: the document is printed without it
        return None
    w = min(INSTALLER_LOGO_W, INSTALLER_LOGO_H * ratio)
    return raw, w, w / ratio


def _draw(model: dict[str, Any], max_pages: int, cap: int = GAP_CAPS[0]) -> Any:  # noqa: C901 - one page layout, top to bottom
    from fpdf import FPDF
    from fpdf.fonts import FontFace

    from . import qr_code

    lang = model.get("lang") or "he"
    L = LABELS[lang]
    rtl = lang == "he"
    side = "R" if rtl else "L"
    shown = rtl_value if rtl else visual_ltr
    font = "HeeboHe" if rtl else "HeeboLa"
    t = model["totals"]
    logo = ASSET_DIR / "brand" / BRAND_FILE
    site = model.get("site") or L["no_site"]
    band_sub = f'{L["title"]} · {month_title(model["month"], lang)}'
    foot_code = L["code_foot"].format(code=model["code"])
    inst_logo = _installer_logo(model)

    class Doc(FPDF):
        def header(self) -> None:  # the band of every page: the logo (left in Hebrew, right in English), the site, the title and month
            self.set_fill_color(*BAND)
            self.rect(0, 0, self.w, BAND_H, style="F")
            self.set_draw_color(*BLUE)
            self.set_line_width(0.6)
            self.line(0, BAND_H, self.w, BAND_H)
            logo_w = LOGO_H * 1024 / 162  # the bundled logo's own proportions
            inst_w = inst_logo[1] + 5 if inst_logo else 0.0
            text_w = self.w - 2 * MARGIN - logo_w - inst_w - 8
            if logo.is_file():
                self.image(str(logo), x=MARGIN if rtl else self.w - MARGIN - logo_w, y=(BAND_H - LOGO_H) / 2, w=logo_w, h=LOGO_H)
            if inst_logo:  # the installer first in reading order, the SmplWise logo after it (CR-LOGOS295 section 8)
                raw, iw, ih = inst_logo
                ix = MARGIN + logo_w + 5 if rtl else self.w - MARGIN - logo_w - 5 - iw
                self.image(io.BytesIO(raw), x=ix, y=(BAND_H - ih) / 2, w=iw, h=ih)
            text_x = self.w - MARGIN - text_w if rtl else MARGIN
            self.set_text_color(*NAVY)
            self.set_font(font, "B", 11.5)
            self.set_xy(text_x, 5.2)
            self.cell(text_w, 6, shown(site), align=side)
            self.set_text_color(*GREY)
            self.set_font(font, "", 8)
            self.set_xy(text_x, 11.8)
            self.cell(text_w, 5, shown(band_sub), align=side)
            self.set_xy(MARGIN, TOP)

        def footer(self) -> None:  # the page number in the middle, the code on the reading side, the product on the other
            self.set_draw_color(*RULE)
            self.set_line_width(0.2)
            self.line(MARGIN, self.h - 14, self.w - MARGIN, self.h - 14)
            self.set_text_color(*GREY)
            self.set_font(font, "", 8)
            self.set_xy(MARGIN, self.h - 12.5)
            if rtl:  # the page-count alias is filled in only in unshaped text and in a font with digits (the Latin cut; the Hebrew one has
                # none): this one line is drawn unshaped, in visual order, in the Latin cut with the Hebrew cut as its fallback
                shaping, self.text_shaping = self.text_shaping, None
                self.set_fallback_fonts(["HeeboHe"])
                self.set_font("HeeboLa", "", 8)
                self.cell(self.w - 2 * MARGIN, 5, visual_words(L["page_of"]).format(n=self.page_no(), total=NB), align="C")
                self.set_font(font, "", 8)
                self.set_fallback_fonts(["HeeboLa"])
                self.text_shaping = shaping
            else:
                self.cell(self.w - 2 * MARGIN, 5, L["page_of"].format(n=self.page_no(), total=NB), align="C")
            self.set_xy(MARGIN, self.h - 12.5)
            self.cell(self.w - 2 * MARGIN, 5, shown(foot_code), align=side)
            self.set_xy(MARGIN, self.h - 12.5)
            self.cell(self.w - 2 * MARGIN, 5, L["product"], align="L" if rtl else "R")
            self.set_text_color(*NAVY)

    pdf = Doc(format="A4")
    pdf.alias_nb_pages(NB, align="R" if rtl else "L")  # the count hugs the word before it in reading order
    pdf.set_creator("SmplWise Arx")
    pdf.set_title(f'{L["title"]} {model["month"]}')
    pdf.set_subject(f'{model["month"]} {model["code"]}')
    try:  # the same model renders the same bytes: the file a customer holds can be checked against a later copy
        pdf.set_creation_date(dt.datetime.fromisoformat(model["issued_at"].replace("Z", "+00:00")))
    except (ValueError, KeyError):
        pass
    for style, weight in (("", 400), ("B", 700)):
        pdf.add_font("HeeboHe", style=style, fname=str(FONT_DIR / f"Heebo-he-{weight}.ttf"))
        pdf.add_font("HeeboLa", style=style, fname=str(FONT_DIR / f"Heebo-la-{weight}.ttf"))
    pdf.set_fallback_fonts(["HeeboLa"] if rtl else ["HeeboHe"])
    pdf.set_margins(MARGIN, TOP, MARGIN)
    pdf.set_auto_page_break(True, margin=BOTTOM)
    if rtl:
        pdf.set_text_shaping(use_shaping_engine=True, direction="rtl", script="hebr", language="heb")
    width = pdf.w - 2 * MARGIN
    pdf.add_page()

    def check_pages() -> None:
        if pdf.page_no() > max_pages:
            raise RenderRefused("pdf_page_limit")

    def room() -> float:
        return pdf.page_break_trigger - pdf.get_y()

    def keep(height: float) -> None:
        if room() < height:
            pdf.add_page()
            check_pages()

    def text(s: str, size: float = 9.0, color: tuple[int, int, int] = NAVY, bold: bool = False, gap: float = 0.0, h: float | None = None,
             w: float | None = None, x: float | None = None, align: str | None = None) -> None:
        pdf.set_text_color(*color)
        pdf.set_font(font, "B" if bold else "", size)
        pdf.set_x(MARGIN if x is None else x)
        pdf.multi_cell(w or width, h or size * 0.5, shown(s), align=align or side, new_x="LMARGIN", new_y="NEXT")
        if gap:
            pdf.ln(gap)
        check_pages()

    def heading(title: str, need: float = 24.0) -> None:
        keep(need + 11)
        pdf.ln(3)
        text(title, 12.5, NAVY, bold=True, h=6.5)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.line(MARGIN, pdf.get_y() + 0.8, pdf.w - MARGIN, pdf.get_y() + 0.8)
        pdf.ln(3)

    def table(head: list[str], rows: list[list[tuple[str, tuple[int, int, int] | None]]], weights: list[float]) -> None:
        """The full text width, columns in reading order, a light heading row repeated after a page break, thin rules between rows."""
        order = (lambda xs: list(reversed(xs))) if rtl else (lambda xs: list(xs))
        pdf.set_fill_color(0)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.2)
        pdf.set_font(font, "", 8)
        pdf.set_text_color(*NAVY)
        keep(18)
        with pdf.table(width=width, col_widths=tuple(order(weights)), text_align="RIGHT" if rtl else "LEFT", line_height=4.2, align="CENTER",
                       borders_layout="HORIZONTAL_LINES", padding=(1.3, 1.5), repeat_headings=1,
                       headings_style=FontFace(emphasis="B", color=GREY, fill_color=BAND)) as tb:
            r = tb.row()
            for h in order(head):
                r.cell(shown(h))
            for row in rows:
                r = tb.row()
                for value, color in order(row):
                    r.cell(shown(value), style=FontFace(color=color) if color else None)
        pdf.set_text_color(*NAVY)
        pdf.ln(1.5)
        check_pages()

    def xr(x: float, w: float) -> float:
        """The left edge of a box that starts `x` millimetres from the reading side."""
        return pdf.w - MARGIN - x - w if rtl else MARGIN + x

    # ---------------------------------------------------------------- the title block
    text(L["title"], 20, NAVY, bold=True, h=9.5)
    text(month_title(model["month"], lang), 13, BLUE, bold=True, h=6.5, gap=0.5)
    text(L["period"].format(a=day_text(model["first_day"]), b=day_text(model["last_day"]), z=model["zone"]), 9, GREY)
    issued = (L["issued_auto"] if model.get("trigger") == "auto" else L["issued_manual"]).format(t=issued_text(model))
    text(issued, 9, GREY)
    inst = model.get("installer")
    if inst and inst.get("name"):
        text(L["installer"].format(name=name_mark(inst["name"], lang)) + (f' · {inst["contact"]}' if inst.get("contact") else ""), 9, GREY)
    if not model.get("complete"):
        text(L["interim"].format(d=day_text(model["last_day"])), 9, AMBER, bold=True)
    pdf.ln(4)

    # ---------------------------------------------------------------- the verdict
    box_h = 30.0
    keep(box_h + 4)
    y0 = pdf.get_y()
    tone = TONES[result_of(model)]
    pdf.set_draw_color(*tone)
    pdf.set_line_width(0.8)
    pdf.set_fill_color(*BAND)
    pdf.rect(MARGIN, y0, width, box_h, style="DF")
    pct_w = 46.0
    pdf.set_text_color(*tone)
    pdf.set_font("HeeboLa", "B", 26)
    pdf.set_xy(xr(4, pct_w), y0 + 4)
    pdf.cell(pct_w, 12, f'{t["ok_pct"]}%', align="C")
    pdf.set_font(font, "", 8)
    pdf.set_text_color(*GREY)
    pdf.set_xy(xr(4, pct_w), y0 + 17)
    pdf.multi_cell(pct_w, 3.8, shown(pct_word(model, lang)), align="C")
    body_x, body_w = 4 + pct_w + 4, width - pct_w - 14
    pdf.set_text_color(*NAVY)
    pdf.set_font(font, "B", 12)
    pdf.set_xy(xr(body_x, body_w), y0 + 5)
    pdf.multi_cell(body_w, 6, shown(verdict_text(model, lang)), align=side)
    pdf.set_font(font, "", 9)
    pdf.set_text_color(*(GREEN if tone == GREEN else NAVY))
    pdf.ln(1.5)
    for i, line in enumerate(verdict_lines(model, lang)):
        if i:
            pdf.set_text_color(*NAVY)
        pdf.set_xy(xr(body_x, body_w), pdf.get_y())
        pdf.multi_cell(body_w, 4.6, shown(line), align=side, new_x="LMARGIN", new_y="NEXT")
    pdf.set_y(y0 + box_h + 4)

    # ---------------------------------------------------------------- the count tiles
    tiles = [("k_cameras", str(t["cameras"]), None), ("k_ok", L["k_of"].format(a=t["ok_days"], b=t["camera_days"]), None),
             ("k_gaps" if events_days(model) == 0 else "k_gaps_found", str(t["gaps"]), AMBER if t["gaps"] else None), ("k_below", str(t["below_days"]), AMBER if t["below_days"] else None),
             ("k_unknown", str(t["unknown_days"]), None), ("k_not_checked", str(t["not_checked_days"]), None)]
    tile_gap = 3.0
    tile_w = (width - tile_gap * (len(tiles) - 1)) / len(tiles)
    tile_h = 17.0
    keep(tile_h + 3)
    y0 = pdf.get_y()
    for i, (key, value, color) in enumerate(tiles):
        x = xr(i * (tile_w + tile_gap), tile_w)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.rect(x, y0, tile_w, tile_h, style="D")
        pdf.set_text_color(*(color or NAVY))
        pdf.set_font(font, "B", 12)
        pdf.set_xy(x, y0 + 2.5)
        pdf.cell(tile_w, 6, shown(value), align="C")
        pdf.set_text_color(*GREY)
        pdf.set_font(font, "", 7)
        pdf.set_xy(x + 1, y0 + 9.5)
        pdf.multi_cell(tile_w - 2, 3.2, shown(L[key]), align="C")
    pdf.set_y(y0 + tile_h + 2)
    if model.get("left"):  # review 13.12 M1: named on page 1, never only in the per-camera detail
        text(L["s_left"].format(names=", ".join(name_mark(n, lang) for n in model["left"])), 8.5, AMBER, bold=True, gap=1)
    if model.get("excluded"):
        text(L["s_excluded"].format(names=", ".join(name_mark(n, lang) for n in model["excluded"])), 8, GREY, gap=1)

    # ---------------------------------------------------------------- per recorder
    if len(model["recorders"]) > 1 or any(r["name"] for r in model["recorders"]):
        heading(L["s_recorders"])
        rows = [[(r["name"] or L["no_recorder"], None), (str(r["cameras"]), None), (str(r["camera_days"]), None), (str(r["ok_days"]), None),
                 (f'{r["ok_pct"]}%', None if r["ok_days"] + r.get("weaker_days", 0) == r["camera_days"] else AMBER), (gaps_cell(r["gaps"], [c for c in model["cameras"] if c["recorder_id"] == r["id"]], lang), AMBER if r["gaps"] else None),
                 (str(r["below_days"]), AMBER if r["below_days"] else None), (str(r["unknown_days"]), None), (str(r["not_checked_days"]), None)]
                for r in model["recorders"]]
        table([L["h_recorder"], L["h_cameras"], L["h_camera_days"], L["h_ok"], L["h_pct"], L["h_gaps"], L["h_below"], L["h_unknown"],
               L["h_not_checked"]], rows, [3.0, 1.3, 1.8, 1.1, 1.2, 1.0, 1.6, 1.3, 1.6])

    # ---------------------------------------------------------------- per camera
    heading(L["s_cameras"])
    rows = []
    for c in model["cameras"]:
        oldest = day_text(c["oldest_local"]) if c.get("oldest_local") else L["none"]
        rows.append([(c["name"], None), (c["recorder"] or L["no_recorder"], None), (str(c["days_in_service"]), None), (str(c["days_checked"]), None),
                     (str(c["days_ok"]), None), (f'{c["days_target_met"]}', AMBER if c["days_below"] else None),
                     (gaps_cell(c["gaps_count"], [c], lang) + (f' · {duration(c["gap_s"], lang)}' if c["gaps_count"] else ""), AMBER if c["gaps_count"] else None),
                     (oldest, None), (f'{c["ok_pct"]}%', None if c["days_ok"] + c.get("days_weaker", 0) == c["days_in_service"] else AMBER)])
    table([L["h_camera"], L["h_recorder"], L["h_in_service"], L["h_checked"], L["h_ok"], L["h_target_met"], L["h_gaps"], L["h_oldest"], L["h_pct"]],
          rows, [2.8, 2.1, 1.4, 1.5, 1.1, 1.3, 2.1, 1.9, 1.2])

    # ---------------------------------------------------------------- the daily detail of every camera
    heading(L["s_details"], need=40)
    period = int(model["days"])
    first = dt.date.fromisoformat(model["first_day"])
    cell_gap = 0.7
    cell_w = min(5.4, (width - cell_gap * (period - 1)) / max(period, 1))
    cell_h = 4.6

    def legend() -> None:
        keep(8)
        y = pdf.get_y()
        x = 0.0
        pdf.set_font(font, "", 7)
        for mark in "OWGBXUN-":
            label = L[f"m_{mark}"]
            label_w = pdf.get_string_width(shown(label)) + 2
            bx = xr(x, 3.4)
            pdf.set_fill_color(*MARK_FILL[mark])
            pdf.set_draw_color(*MARK_EDGE.get(mark, MARK_FILL[mark]))
            pdf.set_line_width(0.25)
            pdf.rect(bx, y + 0.6, 3.4, 3.0, style="DF")
            pdf.set_text_color(*GREY)
            pdf.set_xy(xr(x + 4.4, label_w), y)
            pdf.cell(label_w, 4.2, shown(label), align=side)
            x += 4.4 + label_w + 3.5
        pdf.set_y(y + 6)

    def strip(marks: str) -> None:
        y = pdf.get_y()
        pdf.set_font("HeeboLa", "", 5.5)
        pdf.set_text_color(*GREY)
        for i, mark in enumerate(marks):
            x = xr(i * (cell_w + cell_gap), cell_w)
            day = first + dt.timedelta(days=i)
            if i == 0 or day.day % 5 == 0 or i == len(marks) - 1:
                pdf.set_xy(x - 1, y)
                pdf.cell(cell_w + 2, 2.6, str(day.day), align="C")
            pdf.set_fill_color(*MARK_FILL.get(mark, MARK_FILL["U"]))
            pdf.set_draw_color(*MARK_EDGE.get(mark, MARK_FILL.get(mark, MARK_FILL["U"])))
            pdf.set_line_width(0.25)
            pdf.rect(x, y + 2.8, cell_w, cell_h, style="DF")
        pdf.set_y(y + 2.8 + cell_h + 1.6)

    legend()
    if cap < GAP_CAPS[0] and any(len(c["gaps"]) > cap for c in model["cameras"]):
        text(L["n_gap_cap"].format(n=cap) if cap else L["n_gap_cap0"], 8, GREY, gap=1.5)
    for c in model["cameras"]:
        notes = camera_notes(c, model, lang)
        gaps = c["gaps"][:cap]
        more = int(c.get("gaps_more") or 0) + len(c["gaps"]) - len(gaps)
        need = 24 + 4.2 * len(notes) + (12 + 4.4 * min(len(gaps), 6) if gaps else 0)
        keep(min(need, 90))
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.2)
        pdf.line(MARGIN, pdf.get_y(), pdf.w - MARGIN, pdf.get_y())
        pdf.ln(1.5)
        title = name_mark(c["name"], lang) + (f' · {c["recorder"]}' if c["recorder"] else "")
        text(title, 10, NAVY, bold=True, h=5)
        strip(c["marks"])
        text(L["d_numbers_weaker" if c.get("days_weaker") else "d_numbers"].format(
            s=c["days_in_service"], c=c["days_checked"], o=c["days_ok"], w=c.get("days_weaker"), t=c["days_target_met"], target=c["target_days"]), 8, NAVY)
        oldest = day_text(c["oldest_local"]) if c.get("oldest_local") else L["none"]
        text(L["d_kept"].format(last=days_num(c["days_kept_last"]), low=days_num(c["days_kept_min"]), oldest=oldest), 8, NAVY)
        if c["gaps_count"]:
            text(L["d_gaps"].format(gaps=count_words(c["gaps_count"], "gaps", lang), t=duration(c["gap_s"], lang), l=duration(c["longest_gap_s"], lang)),
                 8, AMBER)
        else:
            text(no_gaps_text(c, lang), 8, GREEN if c["days_checked"] and events_nights(c) == 0 else GREY)
        for n in notes:
            text(n, 7.5, GREY)
        if gaps:
            pdf.ln(0.8)
            grows = []
            for g in gaps:
                if g["whole_day"]:
                    grows.append([(day_text(g["day"]), None), (L["g_whole"], AMBER), ("", None), (duration(g["s"], lang), None)])
                else:
                    grows.append([(day_text(g["day"]), None), (g["start_local"], None), (g["end_local"], None), (duration(g["s"], lang), AMBER)])
            table([L["g_day"], L["g_start"], L["g_end"], L["g_len"]], grows, [1.4, 2.2, 2.2, 1.6])
        if more:
            text(L["n_more_gaps"].format(n=more), 7.5, GREY)
        pdf.ln(2)

    # ---------------------------------------------------------------- how it was checked
    rules = model.get("rules") or {}
    heading(L["s_method"], need=50)
    for line in L["method"].format(h=f'{int(rules.get("check_hour", 4)):02d}', m=rules.get("gap_min", 30)).split("\n"):
        text(f"• {line}", 8.5, NAVY, gap=1.2)

    # ---------------------------------------------------------------- the verification block
    heading(L["s_verify"], need=62)
    qr = qr_code.matrix(model["qr"])
    n = len(qr)
    qr_size = 52.0
    module = qr_size / (n + 8)
    y0 = pdf.get_y()
    qx = xr(width - qr_size, qr_size)  # the QR on the far side of the reading direction
    pdf.set_fill_color(255, 255, 255)
    pdf.rect(qx, y0, qr_size, qr_size, style="F")
    pdf.set_fill_color(0, 0, 0)
    for row_i, row in enumerate(qr):
        col = 0
        while col < n:
            if not row[col]:
                col += 1
                continue
            start = col
            while col < n and row[col]:
                col += 1
            pdf.rect(qx + (4 + start) * module, y0 + (4 + row_i) * module, (col - start) * module, module, style="F")
    info_w = width - qr_size - 6
    ix = xr(0, info_w)
    pdf.set_xy(ix, y0)
    text(L["v_code"], 8, GREY, w=info_w, x=ix)
    pdf.set_text_color(*NAVY)
    pdf.set_font("HeeboLa", "B", 15)
    pdf.set_x(ix)
    pdf.cell(info_w, 8, model["code"], align=side, new_x="LMARGIN", new_y="NEXT")
    text(L["v_key"], 8, GREY, w=info_w, x=ix)
    pdf.set_font("HeeboLa", "", 8.5)
    pdf.set_x(ix)
    pdf.cell(info_w, 4.5, model["kid"], align=side, new_x="LMARGIN", new_y="NEXT")
    pdf.ln(1.5)
    text(L["v_how"], 8, NAVY, w=info_w, x=ix, gap=1.2)
    text(L["v_proves"], 8, GREY, w=info_w, x=ix)
    pdf.set_y(max(pdf.get_y(), y0 + qr_size) + 2)
    check_pages()
    return pdf


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    return render_fpdf2(job["model"], int(job.get("max_pages") or MAX_PAGES)), "fpdf2"


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
