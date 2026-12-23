"""METER-CONTROL-SERVER-2780: which meter feeds which (`energy_meter_feeds`, migration 0262).

A row says who feeds a meter: another meter, or nobody (`parent_id` NULL = fed from outside the building). A meter without a row was not
placed yet. What is stored is what a person saved; a proposal is computed on every read and is used in no calculation.

A meter that was taken out of use keeps its row: the meters under it are read as fed by the meter above it, so nothing falls out of the tree
and nothing has to be saved again. The tree is saved whole against its revision, and a circle is refused."""
from __future__ import annotations

import re
import sqlite3
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from ..audit import audit
from ..errors import ApiError
from ..rbac import Principal
from . import energy_meters as em
from .meter_places import Places, Reader, _norm


@dataclass
class Tree:
    """The tree as it is now, of the meters that are in use."""
    revision: int = 0
    parent: dict[str, str | None] = field(default_factory=dict)       # only meters that were placed
    children: dict[str, list[str]] = field(default_factory=dict)

    @property
    def configured(self) -> bool:
        return any(p is not None for p in self.parent.values())

    def above(self, meter_id: str) -> str | None:
        return self.parent.get(meter_id)


def _stored(conn: sqlite3.Connection) -> tuple[dict[str, str | None], int]:
    rows = conn.execute("SELECT meter_id, parent_id, revision FROM energy_meter_feeds").fetchall()
    return {r["meter_id"]: r["parent_id"] for r in rows}, max((int(r["revision"]) for r in rows), default=0)


def _living_parent(stored: Mapping[str, str | None], meter_id: str, living: set[str]) -> str | None:
    """The nearest meter above that is in use; None at the top, and for a circle a damaged database may hold."""
    seen, p = {meter_id}, stored.get(meter_id)
    while p is not None and p not in living:
        if p in seen:
            return None
        seen.add(p)
        p = stored.get(p)
    return p


def circle(parent: Mapping[str, str | None]) -> list[str]:
    """The meters of one circle, or []."""
    clean: set[str] = set()
    for first in parent:
        way: list[str] = []
        at: str | None = first
        while at is not None and at not in clean:
            if at in way:
                return way[way.index(at):]
            way.append(at)
            at = parent.get(at)
        clean.update(way)
    return []


def load(conn: sqlite3.Connection, living: Sequence[str]) -> Tree:
    stored, revision = _stored(conn)
    alive = set(living)
    parent = {m: _living_parent(stored, m, alive) for m in living if m in stored}
    while ring := circle(parent):  # never through a save; a restored or damaged table must not hang the page
        parent[min(ring)] = None
    tree = Tree(revision, parent)
    for m, p in parent.items():
        if p is not None:
            tree.children.setdefault(p, []).append(m)
    return tree


# ---------------------------------------------------------------- the meters whose sum is the building

SEVERAL = "several_mains"


def buildings_of(conn: sqlite3.Connection) -> dict[str, str]:
    """{meter: the building of the unit or the floor that was chosen for it}, for the meters somebody placed."""
    places = Places(conn)
    return {r[0]: at[0].building_id for r in conn.execute("SELECT id, floor_id, unit_id FROM energy_meters") if (at := places.of(r[1], r[2])) is not None}


def _beside(rows: Sequence[sqlite3.Row], said: set[str], tree: Tree, homes: Mapping[str, str]) -> list[sqlite3.Row]:
    """The ordinary meters the tree says nothing of, in a building that has no main meter and no meter that feeds others: nothing at the top holds them.
    None of them while the building of such a meter is unknown: it may be theirs."""
    held: set[str] = set()
    for r in rows:
        if r["is_main"] or tree.children.get(r["id"]):
            known = {homes[i] for i in (r["id"], *tree.children.get(r["id"], ())) if i in homes}
            if not known:
                return []
            held |= known
    return [r for r in rows if not r["is_main"] and r["id"] not in said and r["id"] in homes and homes[r["id"]] not in held]


def tops(rows: Sequence[sqlite3.Row], tree: Tree, homes: Mapping[str, str], *, paused: bool = False) -> tuple[str | None, list[str]]:
    """The meters whose sum is what all of `rows` (id, is_main, status) take together, and what they are: `main` meters, or simply the
    `meters` nothing feeds. No meter is counted twice: a board is never added to the meter that feeds it.

    With a tree these are the meters at its top; a meter that feeds others is in it even when nobody placed the meter itself. Meters marked
    as main that the tree says nothing of may feed one another or stand side by side, and nobody knows which: more than one of a building,
    or one beside a main that is in the tree, gives (SEVERAL, []) and no sum. Mains of different buildings are added, and so are the ordinary meters
    of a building without a main. A meter with no building counts as behind the main. `paused`: a paused meter counts too (what was used in a
    month, as against the load now); a main always does."""
    here = {r["id"] for r in rows}
    said = {r["id"] for r in rows if tree.configured and (r["id"] in tree.parent or tree.children.get(r["id"]))}
    top = [r for r in rows if r["id"] in said and tree.above(r["id"]) not in here]
    loose = [r for r in rows if r["is_main"] and r["id"] not in said]
    if loose:
        mains = [r for r in top if r["is_main"]] + loose
        where = [homes.get(r["id"]) for r in mains]
        if len(mains) > 1 and (None in where or len(set(where)) < len(mains)):
            return SEVERAL, []
        top = mains if len(mains) == len(loose) else top + loose
    top = top + _beside(rows, said, tree, homes) if top else list(rows)
    source = "main" if all(r["is_main"] or tree.children.get(r["id"]) for r in top) else "meters"
    if source == "meters" and not paused:
        top = [r for r in top if r["status"] == "active" or r["is_main"]]
    return (source, [r["id"] for r in top]) if top else (None, [])


# ---------------------------------------------------------------- the proposal

_THE_MAIN = re.compile(r"(?<!\w)(?:ה?ראשי(?:ת)?|main)(?!\w)")
_BOARD_WORDS: tuple[tuple[frozenset[str], re.Pattern[str]], ...] = tuple((frozenset(kinds), re.compile(rf"(?<!\w)(?:ה?(?:{he})|{en})(?!\w)")) for kinds, he, en in (
    (("apartment", "vacant"), "דירות|דיירים|מגורים", "apartments?|flats?|residential|residents"),
    (("shop",), "חנויות|מסחר|מסחרי", "shops?|stores|retail|commercial"),
    (("office",), "משרדים", "offices?"),
    (("storage",), "מחסנים", "storage|storerooms"),
    (("parking",), "חניון|חניות|חניה|חנייה", "parking|garage"),
))
_SHARED = re.compile(r"(?<!\w)(?:ה?(?:ציבורי|ציבורית|ציבוריים|משותף|משותפת|משותפים)|public|shared|common|landlord)(?!\w)")


def _single(rows: Sequence[sqlite3.Row]) -> sqlite3.Row | None:
    return rows[0] if len(rows) == 1 else None


def suggest(rows: Sequence[sqlite3.Row], places: Mapping[str, dict[str, Any] | None], tree: Tree) -> dict[str, tuple[str, str]]:
    """{meter nobody placed: (the meter that probably feeds it, why)}. Only where one answer fits; otherwise nothing is proposed.
    `places`: the places as this person is shown them, so a proposal never tells more than the page does."""
    mains = [r for r in rows if r["is_main"]]
    top = _single(mains) or _single([r for r in mains if tree.parent.get(r["id"], "") is None and tree.children.get(r["id"])]) \
        or _single([r for r in mains if _THE_MAIN.search(_norm(r["display_name"]))])
    boards = [r for r in mains if top is None or r["id"] != top["id"]]
    floor_of = {m: p["floor_id"] for m, p in places.items() if p}
    out: dict[str, tuple[str, str]] = {}
    for r in rows:
        mid = r["id"]
        if mid in tree.parent or (top is not None and mid == top["id"]):
            continue
        if r["is_main"]:
            if top is not None:
                out[mid] = (top["id"], "main_name")
            continue
        if not boards:
            if top is not None:
                out[mid] = (top["id"], "only_main")
            continue
        place = places.get(mid) or {}
        kind = place.get("unit_kind")
        found = _single([b for b in boards if kind and any(kind in kinds and words.search(_norm(b["display_name"])) for kinds, words in _BOARD_WORDS)])
        why = "unit_kind"
        if found is None and place.get("floor_id"):
            found, why = _single([b for b in boards if floor_of.get(b["id"]) == place["floor_id"]]), "floor"
        if found is None and not place.get("unit_id"):
            found, why = _single([b for b in boards if _SHARED.search(_norm(b["display_name"]))]), "shared"
        if found is not None:
            out[mid] = (found["id"], why)
    return out


# ---------------------------------------------------------------- the API

def view(conn: sqlite3.Connection, principal: Principal, *, editable: bool) -> dict[str, Any]:
    rows = em.list_rows(conn)
    reader = Reader(conn, principal)
    places = {r["id"]: reader.out(r["place_floor_id"], r["place_unit_id"]) for r in rows}
    tree = load(conn, [r["id"] for r in rows])
    offered = suggest(rows, places, tree)
    return {"revision": tree.revision, "configured": tree.configured, "editable": editable, "reason": None if rows else "no_meters", "items": [
        {"meter_id": r["id"], "name": r["display_name"], "status": r["status"], "main": bool(r["is_main"]), "place": places[r["id"]], "parent_id": tree.above(r["id"]),
         "placed": r["id"] in tree.parent, "suggested_parent_id": offered.get(r["id"], (None, None))[0], "suggestion": offered.get(r["id"], (None, None))[1]} for r in rows]}


def _refuse(code: str, message: str, message_en: str, ids: Sequence[str]) -> ApiError:
    return ApiError(422, code, message, details={"meter_ids": list(ids), "message_en": message_en})


def save(conn: sqlite3.Connection, principal: Principal, revision: int, wanted: Sequence[tuple[str, str | None]], request_id: str | None) -> int:
    """Store who feeds the named meters; the others stay as they are. The number of the meters that moved."""
    stored, current = _stored(conn)
    if revision != current:
        raise ApiError(409, "revision_conflict", "התרשים נשמר בינתיים על ידי מישהו אחר. רעננו ונסו שוב.",
                       details={"current_revision": current, "message_en": "Someone else saved the diagram in the meantime. Refresh and try again."})
    ids = [m for m, _ in wanted]
    if len(set(ids)) != len(ids):
        raise ApiError(422, "validation", "אותו מונה מופיע פעמיים בבקשה.", details={"fields": ["items"], "message_en": "The same meter is in the request twice."})
    living = {r["id"] for r in em.list_rows(conn)}
    if gone := sorted({i for pair in wanted for i in pair if i is not None and i not in living}):
        raise _refuse("tree_meter_missing", "אחד המונים כבר לא קיים. רעננו ונסו שוב.", "One of the meters is no longer there. Refresh and try again.", gone)
    if own := [m for m, p in wanted if m == p]:
        raise _refuse("tree_self", "מונה לא יכול להזין את עצמו.", "A meter cannot feed itself.", own)
    if ring := circle({**stored, **dict(wanted)}):
        raise _refuse("tree_cycle", "המונים מזינים זה את זה במעגל. בחרו למי מהם מזין מונה אחר.", "These meters feed each other in a circle. Choose another feeding meter for one of them.",
                      [m for m in ring if m in living])
    moved = [(m, p) for m, p in wanted if m not in stored or stored[m] != p]
    if moved:
        conn.executemany("INSERT INTO energy_meter_feeds(meter_id, parent_id, revision) VALUES (?, ?, ?) ON CONFLICT(meter_id) DO UPDATE SET parent_id = excluded.parent_id, "
                         "revision = excluded.revision", [(m, p, current + 1) for m, p in moved])
        audit(conn, actor=principal, action="energy.meter_tree.update", decision="allowed", resource_type="energy_meter_tree", resource_id="tree", request_id=request_id,
              details={"changed": len(moved), "meters": [m for m, _ in moved][:50]})
    return len(moved)
