"""CR-SHIFT114 (r114): the Hebrew TEMPLATE of the shift / 24-hour summary. No model, no free text: every sentence is a fixed template
chosen by a count, with the Hebrew number forms (zero / one / two / many) and the right gender and verb agreement written out.

`T` holds every sentence of the summary. A key maps to the forms of ONE sentence; `say(key, n)` picks the form by `n` and fills `{n}`.
A sentence that has no `two` form uses `many` for 2 (it reads right for every such noun); a sentence with no `zero` form is never
asked for zero (the caller skips it). Nothing else in the module composes Hebrew, so the whole language of the summary is reviewable here.

SHIFT-HANDOVER-2640: the same sentences in English (`T_EN`, forms zero / one / two / many where English needs them), so the screen and the
handover read in the reader's interface language (`ui.lang`); Hebrew stays the default and its bytes are unchanged. The live incidents
section (`incidents`) joins the fixed order after the alarms."""
from __future__ import annotations

from typing import Any

LANGS = ("he", "en")

# section keys in their fixed order, with their headings
ORDER = ("tickets", "alarms", "incidents", "doors", "devices", "temperature", "elevators", "generator")
TITLES = {
    "tickets": "בקשות שירות",
    "alarms": "אזעקות והתראות בטיחות",
    "incidents": "אירועים חיים",
    "doors": "דלתות",
    "devices": "התקנים שאינם זמינים",
    "temperature": "טמפרטורות",
    "elevators": "מעליות",
    "generator": "גנרטור",
}
TITLES_EN = {
    "tickets": "Service requests",
    "alarms": "Alarms and safety alerts",
    "incidents": "Live incidents",
    "doors": "Doors",
    "devices": "Unavailable devices",
    "temperature": "Temperatures",
    "elevators": "Elevators",
    "generator": "Generator",
}

HEAD = "סיכום משמרת: מה קרה בבניין"
PERIOD = "התקופה: {start} עד {end} ({dur})"
QUIET = "בתקופה זו לא אירע דבר חריג."
NOTHING = "אין נתונים להצגה לפי ההרשאות שלך."
BULLET = "• "
FIXED_EN = {
    "head": "Shift summary: what happened in the building",
    "period": "Period: {start} to {end} ({dur})",
    "quiet": "Nothing unusual happened in this period.",
    "nothing": "There is nothing to show for your permissions.",
}

T: dict[str, dict[str, str]] = {
    # ---- service requests
    "tickets.opened": {"zero": "לא נפתחו בקשות שירות חדשות.", "one": "נפתחה בקשת שירות אחת.", "two": "נפתחו שתי בקשות שירות.", "many": "נפתחו {n} בקשות שירות."},
    "tickets.closed": {"zero": "לא נסגרו בקשות שירות.", "one": "נסגרה בקשת שירות אחת.", "two": "נסגרו שתי בקשות שירות.", "many": "נסגרו {n} בקשות שירות."},
    "tickets.open": {"zero": "אין כרגע בקשות שירות פתוחות.", "one": "כרגע פתוחה בקשת שירות אחת.", "two": "כרגע פתוחות שתי בקשות שירות.", "many": "כרגע פתוחות {n} בקשות שירות."},
    "tickets.overdue": {"one": "מהן אחת באיחור.", "two": "מהן שתיים באיחור.", "many": "מהן {n} באיחור."},
    # ---- alarms and safety sensors
    "alarms.raised": {"zero": "לא הופעלו אזעקות.", "one": "הופעלה אזעקה אחת.", "two": "הופעלו שתי אזעקות.", "many": "הופעלו {n} אזעקות."},
    "alarms.active": {"one": "אזעקה אחת עדיין פעילה.", "two": "שתי אזעקות עדיין פעילות.", "many": "{n} אזעקות עדיין פעילות."},
    "alarms.safety": {"one": "התקבלה התראת בטיחות אחת מחיישן (עשן, נזילה, גז או פחמן חד־חמצני).",
                      "two": "התקבלו שתי התראות בטיחות מחיישנים (עשן, נזילה, גז או פחמן חד־חמצני).",
                      "many": "התקבלו {n} התראות בטיחות מחיישנים (עשן, נזילה, גז או פחמן חד־חמצני)."},
    "alarms.safety_active": {"one": "אחת מהן עדיין פעילה.", "two": "שתיים מהן עדיין פעילות.", "many": "{n} מהן עדיין פעילות."},
    # ---- live incidents (SHIFT-HANDOVER-2640)
    "incidents.opened": {"zero": "לא נפתחו אירועים חיים.", "one": "נפתח אירוע חי אחד.", "two": "נפתחו שני אירועים חיים.", "many": "נפתחו {n} אירועים חיים."},
    "incidents.closed": {"one": "נסגר אירוע אחד.", "two": "נסגרו שני אירועים.", "many": "נסגרו {n} אירועים."},
    "incidents.open": {"one": "אירוע אחד עדיין פתוח.", "two": "שני אירועים עדיין פתוחים.", "many": "{n} אירועים עדיין פתוחים."},
    # ---- doors
    "doors.emergency": {"one": "הופעל מצב חירום בדלתות פעם אחת.", "two": "הופעל מצב חירום בדלתות פעמיים.", "many": "הופעל מצב חירום בדלתות {n} פעמים."},
    "doors.relock": {"one": "חזרה לנעילה שלא אושרה: פעם אחת.", "two": "חזרה לנעילה שלא אושרה: פעמיים.", "many": "חזרה לנעילה שלא אושרה: {n} פעמים."},
    "doors.window": {"one": "חלון פתיחה שלא התחיל: פעם אחת.", "two": "חלון פתיחה שלא התחיל: פעמיים.", "many": "חלון פתיחה שלא התחיל: {n} פעמים."},
    "doors.left_open": {"one": "דלת או חלון נשארו פתוחים זמן רב: פעם אחת.", "two": "דלת או חלון נשארו פתוחים זמן רב: פעמיים.",
                        "many": "דלת או חלון נשארו פתוחים זמן רב: {n} פעמים."},
    "doors.rings": {"one": "צלצול אחד בדלת.", "two": "שני צלצולים בדלת.", "many": "{n} צלצולים בדלת."},
    "doors.none": {"many": "לא היו אירועי דלתות חריגים."},
    # ---- devices that are not available
    "devices.dropped": {"zero": "לא נרשמו ניתוקי התקנים.", "one": "נרשם ניתוק התקן אחד.", "two": "נרשמו שני ניתוקי התקנים.", "many": "נרשמו {n} ניתוקי התקנים."},
    "devices.now": {"zero": "אין כרגע התקנים שאינם זמינים.", "one": "כרגע התקן אחד אינו זמין.", "two": "כרגע שני התקנים אינם זמינים.", "many": "כרגע {n} התקנים אינם זמינים."},
    # ---- temperature
    "temperature.excursions": {"zero": "לא היו חריגות טמפרטורה.", "one": "נרשמה חריגת טמפרטורה אחת.", "two": "נרשמו שתי חריגות טמפרטורה.", "many": "נרשמו {n} חריגות טמפרטורה."},
    "temperature.alarm": {"one": "מהן אחת הגיעה לרמת אזעקה.", "two": "מהן שתיים הגיעו לרמת אזעקה.", "many": "מהן {n} הגיעו לרמת אזעקה."},
    "temperature.ongoing": {"one": "חריגה אחת עדיין נמשכת.", "two": "שתי חריגות עדיין נמשכות.", "many": "{n} חריגות עדיין נמשכות."},
    # ---- elevators
    "elevators.down": {"zero": "לא נרשמו תקלות או השבתות במעליות.", "one": "מעלית אחת הייתה תקולה או מושבתת.", "two": "שתי מעליות היו תקולות או מושבתות.",
                       "many": "{n} מעליות היו תקולות או מושבתות."},
    "elevators.minutes": {"many": "סך זמן התקלה וההשבתה: {dur}."},
    "elevators.fire": {"one": "פיקוד כבאים הופעל במעלית אחת.", "two": "פיקוד כבאים הופעל בשתי מעליות.", "many": "פיקוד כבאים הופעל ב־{n} מעליות."},
    "elevators.now": {"one": "כרגע מעלית אחת תקולה או מושבתת.", "two": "כרגע שתי מעליות תקולות או מושבתות.", "many": "כרגע {n} מעליות תקולות או מושבתות."},
    # ---- generator
    "generator.alerts": {"zero": "לא היו התראות מהגנרטור.", "one": "הייתה התראה אחת מהגנרטור.", "two": "היו שתי התראות מהגנרטור.", "many": "היו {n} התראות מהגנרטור."},
    "generator.critical": {"one": "מהן אחת קריטית.", "two": "מהן שתיים קריטיות.", "many": "מהן {n} קריטיות."},
    "generator.active": {"one": "מתוכן אחת עדיין פעילה.", "two": "מתוכן שתיים עדיין פעילות.", "many": "מתוכן {n} עדיין פעילות."},
}

# SHIFT-HANDOVER-2640: the same sentences in English (every key of T; a form English does not need falls back as in Hebrew: two -> many)
T_EN: dict[str, dict[str, str]] = {
    "tickets.opened": {"zero": "No new service requests were opened.", "one": "One service request was opened.", "many": "{n} service requests were opened."},
    "tickets.closed": {"zero": "No service requests were closed.", "one": "One service request was closed.", "many": "{n} service requests were closed."},
    "tickets.open": {"zero": "No service requests are open now.", "one": "One service request is open now.", "many": "{n} service requests are open now."},
    "tickets.overdue": {"one": "One of them is overdue.", "many": "{n} of them are overdue."},
    "alarms.raised": {"zero": "No alarms went off.", "one": "One alarm went off.", "many": "{n} alarms went off."},
    "alarms.active": {"one": "One alarm is still active.", "many": "{n} alarms are still active."},
    "alarms.safety": {"one": "One safety alert came from a sensor (smoke, leak, gas or carbon monoxide).",
                      "many": "{n} safety alerts came from sensors (smoke, leak, gas or carbon monoxide)."},
    "alarms.safety_active": {"one": "One of them is still active.", "many": "{n} of them are still active."},
    "incidents.opened": {"zero": "No live incidents were opened.", "one": "One live incident was opened.", "many": "{n} live incidents were opened."},
    "incidents.closed": {"one": "One incident was closed.", "many": "{n} incidents were closed."},
    "incidents.open": {"one": "One incident is still open.", "many": "{n} incidents are still open."},
    "doors.emergency": {"one": "Door emergency mode was used once.", "two": "Door emergency mode was used twice.", "many": "Door emergency mode was used {n} times."},
    "doors.relock": {"one": "Relock not confirmed: once.", "two": "Relock not confirmed: twice.", "many": "Relock not confirmed: {n} times."},
    "doors.window": {"one": "Opening window that did not start: once.", "two": "Opening window that did not start: twice.",
                     "many": "Opening window that did not start: {n} times."},
    "doors.left_open": {"one": "A door or window was left open too long: once.", "two": "A door or window was left open too long: twice.",
                        "many": "A door or window was left open too long: {n} times."},
    "doors.rings": {"one": "One doorbell ring.", "many": "{n} doorbell rings."},
    "doors.none": {"many": "No unusual door events."},
    "devices.dropped": {"zero": "No device disconnections were recorded.", "one": "One device disconnection was recorded.", "many": "{n} device disconnections were recorded."},
    "devices.now": {"zero": "No devices are unavailable now.", "one": "One device is unavailable now.", "many": "{n} devices are unavailable now."},
    "temperature.excursions": {"zero": "No temperature excursions.", "one": "One temperature excursion was recorded.", "many": "{n} temperature excursions were recorded."},
    "temperature.alarm": {"one": "One of them reached alarm level.", "many": "{n} of them reached alarm level."},
    "temperature.ongoing": {"one": "One excursion is still going on.", "many": "{n} excursions are still going on."},
    "elevators.down": {"zero": "No elevator faults or shutdowns were recorded.", "one": "One elevator was in fault or out of service.",
                       "many": "{n} elevators were in fault or out of service."},
    "elevators.minutes": {"many": "Total fault and shutdown time: {dur}."},
    "elevators.fire": {"one": "Fire service mode was used in one elevator.", "many": "Fire service mode was used in {n} elevators."},
    "elevators.now": {"one": "One elevator is in fault or out of service now.", "many": "{n} elevators are in fault or out of service now."},
    "generator.alerts": {"zero": "No generator alerts.", "one": "There was one generator alert.", "many": "There were {n} generator alerts."},
    "generator.critical": {"one": "One of them was critical.", "many": "{n} of them were critical."},
    "generator.active": {"one": "One of them is still active.", "many": "{n} of them are still active."},
}
TABLES = {"he": T, "en": T_EN}

# SHIFT-HANDOVER-2640 (review L10): the "still going on" sentences of a PAST window (the previous shift, a handed-over one) - "at the end of
# the shift", never "now". Only the keys that speak of the window's end; every other sentence reads the same for a past window.
PAST: dict[str, dict[str, str]] = {
    "tickets.open": {"zero": "בסוף המשמרת לא היו בקשות שירות פתוחות.", "one": "בסוף המשמרת הייתה פתוחה בקשת שירות אחת.",
                     "two": "בסוף המשמרת היו פתוחות שתי בקשות שירות.", "many": "בסוף המשמרת היו פתוחות {n} בקשות שירות."},
    "alarms.active": {"one": "אזעקה אחת עוד הייתה פעילה בסוף המשמרת.", "two": "שתי אזעקות עוד היו פעילות בסוף המשמרת.",
                      "many": "{n} אזעקות עוד היו פעילות בסוף המשמרת."},
    "alarms.safety_active": {"one": "אחת מהן עוד הייתה פעילה בסוף המשמרת.", "two": "שתיים מהן עוד היו פעילות בסוף המשמרת.",
                             "many": "{n} מהן עוד היו פעילות בסוף המשמרת."},
    "incidents.open": {"one": "אירוע אחד עוד היה פתוח בסוף המשמרת.", "two": "שני אירועים עוד היו פתוחים בסוף המשמרת.",
                       "many": "{n} אירועים עוד היו פתוחים בסוף המשמרת."},
    "devices.now": {"zero": "בסוף המשמרת לא היו התקנים שאינם זמינים.", "one": "בסוף המשמרת התקן אחד לא היה זמין.",
                    "two": "בסוף המשמרת שני התקנים לא היו זמינים.", "many": "בסוף המשמרת {n} התקנים לא היו זמינים."},
    "temperature.ongoing": {"one": "חריגה אחת עוד נמשכה בסוף המשמרת.", "two": "שתי חריגות עוד נמשכו בסוף המשמרת.",
                            "many": "{n} חריגות עוד נמשכו בסוף המשמרת."},
    "elevators.now": {"one": "בסוף המשמרת מעלית אחת הייתה תקולה או מושבתת.", "two": "בסוף המשמרת שתי מעליות היו תקולות או מושבתות.",
                      "many": "בסוף המשמרת {n} מעליות היו תקולות או מושבתות."},
    "generator.active": {"one": "מתוכן אחת עוד הייתה פעילה בסוף המשמרת.", "two": "מתוכן שתיים עוד היו פעילות בסוף המשמרת.",
                         "many": "מתוכן {n} עוד היו פעילות בסוף המשמרת."},
}
PAST_EN: dict[str, dict[str, str]] = {
    "tickets.open": {"zero": "No service requests were open at the end of the shift.", "one": "One service request was open at the end of the shift.",
                     "many": "{n} service requests were open at the end of the shift."},
    "alarms.active": {"one": "One alarm was still active at the end of the shift.", "many": "{n} alarms were still active at the end of the shift."},
    "alarms.safety_active": {"one": "One of them was still active at the end of the shift.", "many": "{n} of them were still active at the end of the shift."},
    "incidents.open": {"one": "One incident was still open at the end of the shift.", "many": "{n} incidents were still open at the end of the shift."},
    "devices.now": {"zero": "No devices were unavailable at the end of the shift.", "one": "One device was unavailable at the end of the shift.",
                    "many": "{n} devices were unavailable at the end of the shift."},
    "temperature.ongoing": {"one": "One excursion was still going on at the end of the shift.",
                            "many": "{n} excursions were still going on at the end of the shift."},
    "elevators.now": {"one": "One elevator was in fault or out of service at the end of the shift.",
                      "many": "{n} elevators were in fault or out of service at the end of the shift."},
    "generator.active": {"one": "One of them was still active at the end of the shift.", "many": "{n} of them were still active at the end of the shift."},
}
PAST_TABLES = {"he": PAST, "en": PAST_EN}

# the units of a duration, with their own number forms
_HOURS = {"one": "שעה אחת", "two": "שעתיים", "many": "{n} שעות"}
_MINUTES = {"one": "דקה אחת", "two": "שתי דקות", "many": "{n} דקות"}
_HOURS_EN = {"one": "1 hour", "many": "{n} hours"}
_MINUTES_EN = {"one": "1 minute", "many": "{n} minutes"}


def lang_of(lang: str | None) -> str:
    """`he` or `en`; anything else reads Hebrew (the product's language)."""
    return lang if lang in LANGS else "he"


def title(key: str, lang: str = "he") -> str:
    return (TITLES_EN if lang_of(lang) == "en" else TITLES)[key]


def form(n: int, forms: dict[str, str]) -> str:
    """The sentence form for the count `n`: zero, one, two, else many (two falls back to many; zero to many)."""
    if n == 0 and "zero" in forms:
        key = "zero"
    elif n == 1 and "one" in forms:
        key = "one"
    elif n == 2 and "two" in forms:
        key = "two"
    else:
        key = "many"
    return forms[key]


def say(key: str, n: int, lang: str = "he", past: bool = False, **extra: Any) -> str:
    """One sentence of the summary: the template of `key` in the form of the count `n`, `{n}` and the extras filled in. `past`: the window
    ended before now - a "still going on" sentence speaks of the end of the shift (PAST)."""
    lang = lang_of(lang)
    table = PAST_TABLES[lang] if past and key in PAST_TABLES[lang] else TABLES[lang]
    return form(n, table[key]).format(n=n, **extra)


def duration(total_minutes: int, lang: str = "he") -> str:
    """A span in Hebrew: whole hours and minutes ("שעתיים ו־30 דקות"); under one minute reads as one minute. English: "2 hours 30 minutes"."""
    total = max(1, int(total_minutes))
    h, m = divmod(total, 60)
    en = lang_of(lang) == "en"
    parts: list[str] = []
    if h:
        parts.append(form(h, _HOURS_EN if en else _HOURS).format(n=h))
    if m:
        parts.append(form(m, _MINUTES_EN if en else _MINUTES).format(n=m))
    if len(parts) == 2 and en:
        return f"{parts[0]} {parts[1]}"
    if len(parts) == 2:  # "ו־30 דקות" before a digit, "ודקה אחת" / "ושתי דקות" before a word
        return parts[0] + (" ו־" if parts[1][0].isdigit() else " ו") + parts[1]
    return parts[0]


def local_label(local: Any, lang: str = "he") -> str:
    """A local instant as `DD.MM HH:MM` (the installation's zone; the year is left out, a summary is about now). English: `DD/MM HH:MM`
    (the separator of the screens' English date format, api/day-format.ts)."""
    return local.strftime("%d/%m %H:%M" if lang_of(lang) == "en" else "%d.%m %H:%M")


def render(window: dict[str, Any], sections: list[dict[str, Any]], quiet: bool, lang: str = "he") -> str:
    """The plain text of the whole summary: heading, period, then each section (its title and one bullet per sentence)."""
    en = lang_of(lang) == "en"
    head, period = (FIXED_EN["head"], FIXED_EN["period"]) if en else (HEAD, PERIOD)
    lines = [head, period.format(start=window["start_label"], end=window["end_label"], dur=window["duration_text"]), ""]
    if not sections:
        lines.append(FIXED_EN["nothing"] if en else NOTHING)
        return "\n".join(lines)
    if quiet:
        lines += [FIXED_EN["quiet"] if en else QUIET, ""]
    for s in sections:
        lines.append(s["title"])
        lines += [BULLET + x["text"] for x in s["lines"]]
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"
