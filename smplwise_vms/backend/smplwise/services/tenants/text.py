"""TENANTS-CORE-2690: the refusal texts of the Tenant Relations operator routes, Hebrew and English (`smplwise/i18n.py` catalogue,
namespace `tenants`). Each refusal is a `Msg`, so an English reader gets the English without an entry in the shared error-text table;
a later row registers its own texts in its own module (`register("tenants_<row>", ...)`), so no row edits this file."""
from __future__ import annotations

from ...i18n import Msg, register, t

TEXTS: dict[str, tuple[str, str]] = {
    "not_found": ("הפריט לא נמצא.", "The item was not found."),
    "invalid": ("ערך לא תקין.", "Invalid value."),
    "settings_moved": ("ההגדרות השתנו בינתיים. יש לרענן ולנסות שוב.", "The settings changed in the meantime. Refresh and try again."),
    "card_moved": ("כרטיס הדייר השתנה בינתיים. יש לרענן ולנסות שוב.", "The resident card changed in the meantime. Refresh and try again."),
    "unit_moved": ("הדירה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The apartment changed in the meantime. Refresh and try again."),
    "phone_taken": ("המספר הזה כבר רשום בדירה הזו.", "This number is already registered in this apartment."),
    "phone_limit": ("בדירה הזו כבר רשום המספר המרבי של מספרי טלפון שהוגדר.", "This apartment already has the maximum number of phone numbers set."),
    "label_taken": ("כבר יש בבניין יחידה בשם הזה.", "The building already has a unit with this name."),
    "unit_has_cards": ("יש ביחידה כרטיסי דיירים. יש להעביר אותם לפני ההסרה.", "The unit has resident cards. Move them before removing it."),
    "no_phone": ("לכרטיס הזה אין מספר טלפון.", "This card has no phone number."),
    "card_gone": ("כרטיס הדייר לא נמצא.", "The resident card was not found."),
    "unit_gone": ("הדירה לא נמצאה.", "The apartment was not found."),
    "floor_gone": ("הקומה לא נמצאה.", "The floor was not found."),
    "gate_prefix_reserved": ("הנתיב הזה שמור למערכת. יש לבחור נתיב אחר לדף הדיירים.",
                             "This path is reserved by the system. Choose another path for the residents' page."),
    "gate_prefix_tickets": ("קריאות השירות כבר משתמשות בנתיב הזה. יש לבחור נתיב אחר לדף הדיירים.",
                            "Service tickets already use this path. Choose another path for the residents' page."),
}

register("tenants", TEXTS)


def msg(name: str) -> Msg:
    return t(f"tenants.{name}")


# TENANTS-ANSWERS-A-2690 (owner Q58): the administrator's one-time join code
JOIN_TEXTS: dict[str, tuple[str, str]] = {
    "not_needed": ("קוד חיבור ידני נדרש רק למספר שסירב לקבל וואטסאפ. דייר אחר מקבל את הקוד בוואטסאפ.",
                   "A manual join code is only for a number that refused WhatsApp. Other residents get their code by WhatsApp."),
    # GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-CODE-EDGES): the number's pairing is paused or at its cap - a code made now could not work
    "paused": ("החיבור של המספר הזה מושהה עד {until}, אחרי ניסיונות חוזרים, אולי של מישהו אחר. קוד שייווצר עכשיו לא יעבוד. אפשר ליצור קוד אחרי השעה הזו.",
               "Joining with this number is paused until {until}, after repeated attempts, possibly by someone else. A code made now would not work. Make the code after that time."),
}
register("tenants_join", JOIN_TEXTS)


def join_msg(name: str, **kw: object) -> Msg:
    return t(f"tenants_join.{name}", **kw)

