"""PAGE-ACCESS-2770: the texts of the page and recorder choice (services/page_access.py, routers/page_access.py) - a `Msg` per text, the
Hebrew first and the English beside it."""
from __future__ import annotations

from ..i18n import register

TEXTS: dict[str, tuple[str, str]] = {
    "page_closed": ("הדף הזה לא פתוח עבורך.", "This page is not open to you."),
    "recorder_closed": ("המקליט הזה לא פתוח עבורך.", "This recorder is not open to you."),
    "limited_actor": ("מי שהגישה שלו לדפים מוגבלת לא יכול לקבוע גישה לאחרים.", "A person whose own page access is limited cannot set it for others."),
    "own": ("אי אפשר לשנות את הגישה של עצמך. מנהל אחר יכול לעשות זאת.", "You cannot change your own access. Another administrator can."),
    "admin": ("מנהל מערכת רואה הכול, ולכן אי אפשר להגביל אותו.", "A system administrator sees everything and cannot be limited."),
    "subject_unknown": ("המשתמש או התפקיד לא נמצא.", "The user or role was not found."),
    "stale": ("הגישה השתנתה בינתיים. טען מחדש.", "The access was changed in the meantime. Reload."),
    "page_unknown": ("אחד הדפים שנבחרו לא קיים.", "One of the chosen pages does not exist."),
    "view_unknown": ("אחת התצוגות שנבחרו לא קיימת.", "One of the chosen views does not exist."),
    "recorder_unknown": ("אחד המקליטים שנבחרו לא קיים.", "One of the chosen recorders does not exist."),
    "no_page": ("צריך לבחור לפחות דף אחד.", "Choose at least one page."),
    "home_closed": ("דף הבית חייב להיות אחד הדפים הפתוחים.", "The home page must be one of the open pages."),
    "not_open": ("אפשר להוסיף הרשאה רק לדף שפתוח בבחירה השמורה.", "A permission can be added only for a page that the saved choice opens."),
    "builtin_role": ("אי אפשר להוסיף הרשאה לתפקיד מובנה. צור תפקיד מותאם.", "A permission cannot be added to a built-in role. Create a custom role."),
    "system_page": ("הדפים האלה פתוחים רק למנהל מערכת.", "These pages are open only to a system administrator."),
    "whole_only": ("הדף הזה דורש הרשאה בכל ההתקנה, והמשתמש משויך רק לחלק ממנה. צריך לתת לו תפקיד בכל ההתקנה.",
                   "This page needs a permission over the whole installation, and the person is bound to a part of it. Give a role over the whole installation."),
    "no_place": ("למשתמש אין שיוך, ולכן אין היכן להוסיף הרשאה. צריך לתת לו תפקיד קודם.", "The person has no role yet, so there is nowhere to add a permission. Give a role first."),
    "place_unclear": ("למשתמש יש תפקידים במקומות שונים, ולא ברור איפה להוסיף את ההרשאה. צריך לתת לו תפקיד עם ההרשאה במקום הרצוי.",
                      "The person holds roles in different places, so it is not clear where to add the permission. Give a role that has it in the place you want."),
    "local_one_role": ("משתמש מקומי מחזיק תפקיד אחד בלבד. צריך לתת לו תפקיד שכולל את ההרשאה הזאת.",
                       "A local user holds one role only. Give a role that includes this permission."),
    "view_limits": ("התצוגה הזאת קובעת אילו מצלמות פתוחות למשתמשים מוגבלים. רק מי שקובע גישה לאחרים יכול להוסיף לה מצלמה.",
                    "This view decides which cameras are open to limited people. Only somebody who sets access for others can add a camera to it."),
    "nothing_missing": ("לא חסרה הרשאה לדפים האלה.", "No permission is missing for these pages."),
    "extra_role_name": ("תוספת לדפים: {name}", "Added for pages: {name}"),
    "extra_role_text": ("נוצר מתוך \"גישה לדפים\": ההרשאות שחסרו לדפים שנבחרו.", "Made by \"page access\": the permissions the chosen pages were missing."),
}

register("page_access", TEXTS)
