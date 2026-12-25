"""LOST-EDITS-2820: a form that somebody else may be saving too. The form sends the fields its person changed and what each was when the form was
opened; `merge` puts them over what is stored now. A form that is saved whole sends the `revision` it was opened with instead (`expect`): a stamp of the
fields a person edits, so what the system writes beside them does not count. The same rules as the page (frontend/src/components/shared-edit.ts). Pure."""
from __future__ import annotations

import hashlib
import json
from collections.abc import Collection, Mapping
from typing import Any

from ..errors import ApiError, field_error


def _same(a: Any, b: Any) -> bool:
    if isinstance(a, list) and isinstance(b, list) and all(isinstance(x, str) for x in [*a, *b]):
        return set(a) == set(b)
    return bool(a == b)


def _moved(details: dict[str, Any]) -> ApiError:
    return ApiError(409, "changed_meanwhile", "מישהו אחר שינה את זה בינתיים. הנתונים נטענו מחדש, בדקו ושמרו שוב.", details=details)


def revision(value: Mapping[str, Any]) -> str:
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def expect(sent: str | None, now: str) -> None:
    """409 when the form was opened on something else. A form that sends no revision (an older page) is saved as before."""
    if sent is not None and sent != now:
        raise _moved({"revision": now})


def merge(stored: Mapping[str, Any], was: Mapping[str, Any], changes: Mapping[str, Any], *, lists: Collection[str] = (), empty_is_all: Collection[str] = ()) -> dict[str, Any]:
    """The changed fields with the value to store. A field that was changed meanwhile to something else is refused (409 `changed_meanwhile`, the fields
    named), except a list of ids: there both people's additions and removals hold. A list whose emptiness means "all" is merged only while nobody
    emptied or began it. A list counts as the same in any order, so one whose order matters (steps, a rota) does not go through here."""
    unknown = [k for k in changes if k not in stored]
    if unknown:
        raise field_error("שדה לא מוכר בהגדרה.", unknown)
    missing = [k for k in changes if k not in was]
    if missing:
        raise field_error("חסר הערך שממנו התחילה העריכה.", missing)
    out: dict[str, Any] = {}
    clash: list[str] = []
    for key, new in changes.items():
        old, now = was[key], stored.get(key)
        if _same(now, old) or _same(now, new):
            out[key] = new
            continue
        if key in lists and all(isinstance(v, list) for v in (old, now, new)):
            merged = [x for x in now if x in new or x not in old] + [x for x in new if x not in old and x not in now]
            if key not in empty_is_all or all((old, now, new, merged)):
                out[key] = merged
                continue
        clash.append(key)
    if clash:
        raise _moved({"fields": clash})
    return out
