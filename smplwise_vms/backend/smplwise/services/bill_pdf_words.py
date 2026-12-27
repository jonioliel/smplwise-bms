"""BILL-PDF-ENGLISH-2810 (docs/changes/BILL-PDF-ENGLISH-2810.md): the English words of a bill's PDF.

The bill is the Hebrew file. The English one is a second file, drawn from the same sealed bill by the same layout, and it says of itself that it is a
translation (`translation`). The layouts (bill_pdf_html.py, bill_pdf_engine.py) are written in Hebrew and ask `words(lang)` for each text: for Hebrew
the answer is the text itself, so nothing here can change a letter of the bill. A Hebrew text without an English one is a KeyError and no half-Hebrew
file. The words are those of the interface (frontend/src/i18n/lang/en, frontend/src/i18n/lang/en/water/i18n.ts).

What a person typed (a name, an address, a note of the office, a band of a tariff without an English name) is no word of ours: it is printed as it was
written."""
from __future__ import annotations

import re
from collections.abc import Callable, Mapping
from typing import Any

from .. import sysnote
from . import energy_formula as fx

HE, EN = "he", "en"
LANGS = (HE, EN)

_EN: dict[str, str] = {
    # the head
    "חשבון צריכת חשמל ודרישת תשלום": "Electricity bill and payment request",
    "חשבון סופי לצריכת חשמל ודרישת תשלום": "Final electricity bill and payment request",
    "חשבון צריכת מים ודרישת תשלום": "Water bill and payment request",
    "חשבון סופי לצריכת מים ודרישת תשלום": "Final water bill and payment request",
    "אינו חשבונית מס": "Not a tax invoice",
    "טיוטה": "Draft",
    "בוטל": "Cancelled",
    "העתק": "Copy",
    "ח.פ. {}": "Company no. {}",
    "מספר:": "Number:",
    "(מחליף את {})": "(replaces {})",
    "תאריך הפקה:": "Issue date:",
    # the customer and the period
    "לכבוד": "To",
    "מספר לקוח: {}": "Customer number: {}",
    "קבוצת מונים: {}": "Account: {}",
    "תקופת החשבון": "Billing period",
    "{} בשעה {}": "{} at {}",
    "ימים": "days",
    "תעריף: {}": "Tariff: {}",
    "לתשלום עד: {}": "Due: {}",
    "סה״כ לתשלום": "Total to pay",
    # a bill that corrects one that was marked as paid (BILL-CORRECTION-PAID-2810)
    "סה״כ החשבון": "Bill total",
    "החשבון הקודם סומן כשולם:": "The previous bill was marked as paid:",
    "זכות מתשלום עודף בחשבון {}": "Credit from the overpayment of bill {}",
    "לתשלום": "To pay",
    "על החשבון הקודם התקבלו:": "Received for the previous bill:",
    "נשאר לשלם": "Left to pay",
    "מספר {}": "No. {}",
    "להחזר": "Refund due:",
    "להשלמה": "Balance due:",
    "אין הפרש": "No difference",
    # how to pay
    "איך משלמים": "How to pay",
    "למי משלמים": "Pay to",
    "בנק": "Bank",
    "סניף": "Branch",
    "חשבון בנק": "Bank account",
    "קישור לתשלום": "Payment link",
    "טלפון לבירורים": "Phone for questions",
    # the meters
    "מונה": "Meter",
    "קריאה בתחילת התקופה": "Reading at period start",
    "קריאה בסוף התקופה": "Reading at period end",
    "צריכה ({})": "Usage ({})",
    "חלק": "Share",
    "לחיוב ({})": "Billed ({})",
    "לא נקלט": "Not recorded",
    "קוט״ש": "kWh",
    "מ״ק": "m³",
    "על המונה: {}": "On the meter: {}",
    "יחס שנאי {}": "Transformer ratio {}",
    "יחס שנאי {} בתחילת התקופה, {} בסופה": "Transformer ratio {} at period start, {} at its end",
    "נוסחת החישוב: {}": "Account formula: {}",
    # the lines
    "פירוט": "Item",
    "כמות": "Quantity",
    "מחיר ליחידה": "Unit price",
    "סכום (₪)": "Amount (₪)",
    "צריכת חשמל": "Electricity used",
    "צריכת מים": "Water used",
    "דמי ביוב": "Sewage charge",
    "סה״כ לפני מע״מ": "Subtotal excl. VAT",
    "מע״מ {}%": "VAT {}%",
    "הפרשי עיגול": "Rounding",
    # the past periods
    "צריכה בתקופות קודמות ({})": "Usage in earlier periods ({})",
    " (נוכחית)": " (current)",
    " (אשתקד)": " (last year)",
    "התקופה הנוכחית": "Current period",
    "תקופות קודמות": "Earlier periods",
    "אותה תקופה אשתקד": "Same period last year",
    "+ נתונים חלקיים (חסרים נתונים בחלק מהתקופה)": "+ Partial data (missing for part of the period)",
    "העמודה הלבנה: אותה תקופה אשתקד": "The white bar: the same period last year",
    "בתחילת התקופה": "at period start",
    "בסופה": "at its end",
    # the days of a time-of-use tariff
    "פירוט יומי לפי שעות (קוט״ש)": "Daily usage by hours (kWh)",
    "תאריך": "Date",
    "סה״כ": "Total",
    "הפירוט היומי הוא לעיון; כל ערך מעוגל בנפרד, והחשבון מחושב מסיכום כל פס בתקופה.":
        "The daily table is for information; each value is rounded on its own, and the charge is worked out from the total of each band in the period.",
    # the notes
    "המחיר נקבע כולל מע״מ": "The price was set including VAT.",
    "הערות:": "Notes:",
    "* המונה {} לא דיווח בעת הפקת החשבון. תאריך הדיווח האחרון: {}. החשבון כולל רק מה שנמדד.":
        "* Meter {} was not reporting when the bill was issued. Last report: {}. Only what was measured is billed.",
    " תאריך הדיווח האחרון: {}.": " Last report: {}.",
    "חשבון מתוקן: חשבון זה מחליף את חשבון מספר {}.": "Corrected bill: this bill replaces bill number {}.",
    "חשבון זה בוטל ואינו בתוקף.": "This bill was cancelled and is not valid.",
    "העתק של החשבון המקורי.": "A copy of the original bill.",
    "טיוטה ללא צריכה: המונים לא דיווחו בתקופה, ולכן אין שורות בחשבון. החישוב יתעדכן כשיגיעו קריאות.":
        "A draft without usage: the meters did not report in this period, so there are no charge lines. It is worked out again when readings arrive.",
    # the foot of the page
    "עמוד": "Page",
    "מתוך": "of",
    "הופק ב-SmplWise Arx": "Made with SmplWise Arx",
    "מזהה חשבון: {}": "Bill ID: {}",
}

# the days of the built-in calendar (services/energy_calendar.israel_special_days); a day that the office named keeps its name
HOLIDAYS: dict[str, str] = {
    "פסח": "Passover", "ערב פסח": "Passover eve", "שביעי של פסח": "Seventh day of Passover", "ערב שביעי של פסח": "Eve of the seventh day of Passover",
    "יום העצמאות": "Independence Day", "יום הזיכרון (ערב יום העצמאות)": "Memorial Day (Independence Day eve)",
    "שבועות": "Shavuot", "ערב שבועות": "Shavuot eve", "ראש השנה": "Rosh Hashanah", "ערב ראש השנה": "Rosh Hashanah eve",
    "ראש השנה (יום שני)": "Rosh Hashanah (second day)", "יום כיפור": "Yom Kippur", "ערב יום כיפור": "Yom Kippur eve",
    "סוכות": "Sukkot", "ערב סוכות": "Sukkot eve", "שמיני עצרת ושמחת תורה": "Shemini Atzeret and Simchat Torah", "הושענא רבה": "Hoshana Rabbah",
}

_NOTES = ("bill",)  # the catalogue family of a bill's notes (sysnote_text.py), as services/energy_billing.BILL_FAMILIES
_DAY = re.compile(r"(\d\d\.\d\d\.\d{4}) (.+)")  # a day in the list of the special days, as energy_billing writes it
_OPERATIONS = {"+": "plus", "-": "minus", "*": "times", "/": "divided by"}


def words(lang: str) -> Callable[[str], str]:
    """What a layout calls for each of its texts."""
    return _EN.__getitem__ if lang == EN else _same


def _same(text: str) -> str:
    return text


def translation(number: str | None) -> tuple[str, str]:
    """What the English file says of itself, under its head: what it is, and which one counts."""
    which = f"The bill itself is the Hebrew one, number {number}." if number else "The bill itself is the Hebrew one."
    return "English translation, for convenience only.", f"{which} If the two differ, the Hebrew bill counts."


TRANSLATION_MARK = "English translation"  # at the foot of every page of it


def title(text: str, water: bool) -> str:
    return _EN.get(text) or ("Water" if water else "Electricity") + " bill and payment request"


def told(text: str) -> str:
    """A text that the system wrote into the bill, in English; any other one as it was written."""
    return _EN.get(text, text)


def holiday(name: str) -> str:
    return HOLIDAYS.get(name, name)


def note(n: Mapping[str, Any]) -> str:
    """A note of the sealed bill in English: by the form that was sealed beside it, for an older bill by the catalogue. What neither explains is
    printed as it was written."""
    he = n.get("text_he")
    found = sysnote.restore(he, n.get("text_i18n"), _NOTES)
    if not isinstance(found, sysnote.Msg):
        return str(he or "")
    try:
        return str(sysnote.unpack(_holidays(sysnote.pack(found))).render(EN))
    except (KeyError, TypeError, ValueError):
        return str(found.render(EN))


def _holidays(packed: Any) -> Any:
    """The packed form of a note with the days of the built-in calendar in English (the list "14.05.2026 שבועות, 12.09.2026 ראש השנה")."""
    if isinstance(packed, dict):
        return {k: _holidays(v) for k, v in packed.items()}
    if isinstance(packed, list):
        return [_holidays(v) for v in packed]
    if isinstance(packed, str):
        return ", ".join(f"{m[1]} {holiday(m[2])}" if (m := _DAY.fullmatch(day)) else day for day in packed.split(", "))
    return packed


def formula(sealed: Mapping[str, Any], names: Mapping[str, str]) -> str:
    """The account's formula in words, from the sealed formula and the sealed names of its meters; '' when they do not say it."""
    try:
        used = fx.meter_ids(sealed["ast"])
        return fx.sentence(sealed["ast"], names, _OPERATIONS, "minus ") if all(m in names for m in used) else ""
    except (KeyError, TypeError, AttributeError, IndexError):
        return ""
