"""LOST-EDITS-REST-B-2830: settings that are lists of rows (places, message templates, news sources) and that two people may be editing at once. The form
sends the whole list as it is on the screen and as it was when it was opened; here each row is one field of `shared_edit.merge`, found by its id. So two
people who changed, added or removed different rows both keep what they did, and a row that both changed is refused and named ("sites:site_ab12").
The same rules as the page (frontend/src/components/shared-rows.ts). Pure."""
from __future__ import annotations

from collections.abc import Collection, Mapping
from typing import Any

from ..errors import field_error
from . import shared_edit

Row = dict[str, Any]


def _by_id(name: str, value: Any, key: str, fresh: list[Row] | None = None) -> dict[str, Row]:
    """The rows by id, in their order. A row without one is new and goes to `fresh`: its id is given when it is stored."""
    out: dict[str, Row] = {}
    if not isinstance(value, list) or not all(isinstance(r, dict) for r in value):
        raise field_error("הרשימה אינה תקינה.", [name])
    for r in value:
        rid = r.get(key)
        if rid in (None, "") and fresh is not None:
            fresh.append(r)
        elif not isinstance(rid, str) or not rid or rid in out:
            raise field_error("הרשימה אינה תקינה.", [name])
        else:
            out[rid] = r
    return out


def merge(stored: Mapping[str, Any], was: Mapping[str, Any], changes: Mapping[str, Any], *, rows: Collection[str], key: str = "id", ordered: Collection[str] = (),
          lists: Collection[str] = (), empty_is_all: Collection[str] = ()) -> dict[str, Any]:
    """`shared_edit.merge`, where the fields `rows` are lists of rows. `ordered`: the order of the list is a choice too, and is refused as "sources/order" when
    both changed it. Whoever did not touch the order keeps the other's."""
    if bad := sorted(n for n in lists if any(n in d and not isinstance(d[n], list) for d in (was, changes))):
        raise field_error("הרשימה אינה תקינה.", bad)
    mine = [n for n in changes if n in rows and n in was]  # one without a `was` is refused there, as any field
    now, old, new = ({k: v for k, v in d.items() if k not in mine} for d in (stored, was, changes))
    parts: dict[str, tuple[dict[str, Row], dict[str, Row], dict[str, Row], list[Row]]] = {}
    for n in mine:
        fresh: list[Row] = []
        a, b, c = _by_id(n, stored[n], key), _by_id(n, was[n], key), _by_id(n, changes[n], key, fresh)
        parts[n] = (a, b, c, fresh)
        for i in {**b, **c}:
            if b.get(i) != c.get(i):
                now[f"{n}:{i}"], old[f"{n}:{i}"], new[f"{n}:{i}"] = a.get(i), b.get(i), c.get(i)
        if n in ordered:
            seen = [" ".join(i for i in x if i in a and i in b and i in c) for x in (a, b, c)]
            if seen[1] != seen[2]:
                now[f"{n}/order"], old[f"{n}/order"], new[f"{n}/order"] = seen
    out = shared_edit.merge(now, old, new, lists=lists, empty_is_all=empty_is_all)
    for n, (a, b, c, fresh) in parts.items():
        kept = {i: out.pop(f"{n}:{i}", r) for i, r in {**c, **b, **a}.items() if i in a or f"{n}:{i}" in out}
        first = c if out.pop(f"{n}/order", None) is not None or list(a) == list(b) else a
        out[n] = [kept[i] for i in dict.fromkeys([*first, *a, *c]) if kept.get(i) is not None] + fresh
    return out


def dotted(doc: Mapping[str, Any], groups: Collection[str]) -> dict[str, Any]:
    """{"report": {"sections": []}} as {"report.sections": []}: a group is no field that a person changes, what is in it is."""
    flat = {k: v for k, v in doc.items() if k not in groups}
    return flat | {f"{g}.{k}": v for g in groups for k, v in doc[g].items()}


def undotted(merged: Mapping[str, Any], doc: Mapping[str, Any], groups: Collection[str]) -> dict[str, Any]:
    """The merged fields as they are saved: a group of which something was changed is whole, with the rest of it as it is stored now."""
    out: dict[str, Any] = {}
    for k, v in merged.items():
        g, _, name = k.partition(".")
        if name and g in groups:
            out.setdefault(g, dict(doc[g]))[name] = v
        else:
            out[k] = v
    return out
