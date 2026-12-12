"""Plan Studio geometry document, schema v2 (T084, CR-003): the structure layer of one plan version - levels, walls,
openings and labels (objects, circuits and connectors arrive with phase 2) in the version's normalized 0..1 space,
with real sizes in metres. contracts/schemas/plan_geometry.v2.schema.json is the published contract; this module
validates without a schema library. Structural problems (wrong types, missing collections, limits) refuse a save;
geometric problems (bounds, unknown references, an opening that does not fit its wall) stay with the draft and block
publishing. Design: docs/architecture/PLAN_STUDIO_DESIGN_HE.md, sections 2a and 4."""
from __future__ import annotations

import copy
import json
import math
import re
from typing import Any, Mapping

from ..db import new_id
from ..sysnote import note as sysnote
from .plan_schema import canonical_json as canonical_json
from . import default_names as dn
from . import plan_catalog
from . import plan_glass, plan_studio6, wall_path

SCHEMA_VERSION = "2.0"
# Document 2.1 is one minor, additive bump shared by two features: window walls (plan_glass: a glass wall or a glazing
# block) and curved walls (owner request 2026-10-08: a wall with `bulges`, wall_path). It is written only on a document
# that uses one of them, so every other document stays byte-identical "2.0" and an older server keeps reading it (and
# refuses, never misreads, a 2.1 one). Both are accepted here; rebase() stamps the right one on every save.
SCHEMA_VERSION_21 = plan_glass.GLAZING_SCHEMA_VERSION
SCHEMA_VERSION_CURVED = SCHEMA_VERSION_21  # the curved-walls name of the same bump
# Document 2.2 (CR-029 S0, Plan Studio 6): the realistic-3D and walk fields (materials, ceiling, north, lamp light, window
# tint, saved walk positions; services/plan_studio6.py) - the same rule: written only on a document that uses one of them.
SCHEMA_VERSION_22 = plan_studio6.SCHEMA_VERSION
SCHEMA_VERSIONS = (SCHEMA_VERSION, SCHEMA_VERSION_21, SCHEMA_VERSION_22)
SUPPORTED_VERSIONS = SCHEMA_VERSIONS
TOKENS_VERSION = "map-1"
DEFAULT_LEVEL_ID = "L0"
DEFAULT_LEVEL_NAME = "מפלס ראשי"  # the Hebrew of default_names "plan.level_main" (I18N-DEFAULT-NAMES-2490)
DEFAULT_CEILING_M = 2.8
DEFAULT_WALL_THICKNESS_M = 0.2
ESTIMATED_WALL_FRACTION = 0.006  # uncalibrated: a 0.2 m wall is drawn 0.6 % of the plan width wide
WALL_KINDS = ("exterior", "interior", "partition", "railing", "low", plan_glass.GLASS_KIND)
OPENING_KINDS = ("door", "window", "passage")
SWINGS = ("left", "right", "double", "sliding", "none")
HINGES = ("start", "end")
SOURCES = ("manual", "auto", "imported")
CAL_STATUSES = ("measured", "estimated", "missing")
CAL_METHODS = ("two_point", "dxf_units", "door_width", "manual", "carried")
ANCHOR_TYPES = ("camera", "ha_entity")
CONNECTOR_KINDS = ("stairs", "ramp", "tribune", "elevator", "ladder")
# Stairs with a landing (T085, owner 2026-09-29): an optional model on a connector - the shape of the run (straight, a
# quarter turn "L", a half turn "U"), the turn side, one or two flights of steps and the landing depth. Absent = the
# plain connector drawn along its polyline as before. The polyline is the walking line: straight [start, end], L [start,
# landing centre, end], U [start, landing on flight 1's axis, landing on flight 2's axis, end].
STAIR_SHAPES = ("straight", "l", "u")
STAIR_TURNS = ("left", "right", "none")
STAIR_POINTS = {"straight": 2, "l": 3, "u": 4}
MAX_STAIR_STEPS = 60
STAIR_WIDTH_M = (0.6, 5.0)
LANDING_DEPTH_M = (0.3, 10.0)
# The height of a floor, floor to floor (T085, owner 2026-09-29): a property of the floor's document (absent = the
# default); what a stair to another floor rises through, and how the building page spaces its plates.
DEFAULT_FLOOR_HEIGHT_M = 3.0
FLOOR_HEIGHT_M = (2.2, 12.0)


def floor_height(doc: Mapping[str, Any]) -> float:
    """The document's floor-to-floor height, or the default when absent or out of range."""
    h = doc.get("floor_height_m") if isinstance(doc, Mapping) else None
    return float(h) if _num(h) and FLOOR_HEIGHT_M[0] <= h <= FLOOR_HEIGHT_M[1] else DEFAULT_FLOOR_HEIGHT_M
GROUP_KINDS = ("array", "manual")
SWITCH_RE = re.compile(r"^(switch|light)\.[a-z0-9_]+$")
# The circuit colours (tokens.css --sw-circuit-1..6; the frontend whitelist CIRCUIT_TOKENS in map/geometry.ts): the maps
# turn color_token into a CSS variable name, so nothing else is accepted.
CIRCUIT_TOKENS = frozenset(f"circuit-{i}" for i in range(1, 7))
DERIVED_PREFIX = "cx-"  # the connector derived from an object that connects levels: cx-<object id>
MAX_DERIVED_OBJECT_ID_LEN = 64 - len(DERIVED_PREFIX)  # an object id longer than this cannot fit cx-<id> within the 64-char id limit
COLLECTIONS = ("levels", "walls", "openings", "rooms", "objects", "circuits", "connectors", "labels", "groups", "uncertain_regions")
LIMITS = {"levels": 20, "walls": 2000, "openings": 4000, "rooms": 500, "objects": 5000, "circuits": 500, "connectors": 200, "labels": 1000,
          "groups": 500, "uncertain_regions": 200}
# Free-text tags on walls, objects and rooms (T085, owner request 2026-09-26: marking and later selection, e.g. "מטבח",
# "יציאת חירום"; beside a wall's fixed kind, not instead of it). Bounded like a collection: past a bound the save is refused.
MAX_TAGS = 20
MAX_TAG_LEN = 40
TAG_PROBLEMS = {"type": "התגיות חייבות להיות רשימה של טקסטים.", "length": f"תגית ריקה או ארוכה מ־{MAX_TAG_LEN} תווים.", "count": f"יותר מ־{MAX_TAGS} תגיות."}


def check_tags(raw: Any) -> tuple[list[str], str | None]:
    """The one server rule for tags, shared by validate(), normalize() and the zone PATCH (routers/zones.py) so the two
    homes of tags cannot drift apart: every tag trimmed with inner runs of whitespace collapsed to one space, duplicates
    merged case-insensitively (casefold; the first spelling stays), and the bounds judged on that cleaned list. Returns
    the cleaned list and the problem: None, "type" (not a list of strings), "length" (a tag blank or longer than
    MAX_TAG_LEN once cleaned) or "count" (more than MAX_TAGS once merged). The editor cleans the same way before it
    sends (studio-ops normalizeTag / withTag), so for its lists this changes nothing."""
    if not isinstance(raw, list) or not all(isinstance(t, str) for t in raw):
        return [], "type"
    if len(raw) > MAX_TAGS * 10:  # a generous multiple of MAX_TAGS: case-insensitive dedup can still legally shrink a
        return [], "count"        # longer raw list under the limit, but an absurdly large one is rejected before the
                                   # per-tag trim/casefold work below runs at all (re-review of T085 tags, low severity)
    out: list[str] = []
    seen: set[str] = set()
    for t in raw:
        tag = " ".join(t.split())
        if not tag or len(tag) > MAX_TAG_LEN:
            return [], "length"
        key = tag.casefold()
        if key not in seen:
            seen.add(key)
            out.append(tag)
    return out, "count" if len(out) > MAX_TAGS else None
MAX_WARNINGS = 200  # only _check_openings' overlap loop emits warnings; it stops emitting once this many have been
                    # added (an O(1) local counter) - an error or a structural issue is never bounded by this cap
MAX_DEPTH = 64  # a document this deeply nested is not something any client UI produces; refuse it rather than walk it
DIFF_COLLECTIONS = ("levels", "walls", "openings", "labels", "rooms", "objects", "circuits", "connectors", "groups")


def _num(v: Any) -> bool:
    if not isinstance(v, (int, float)) or isinstance(v, bool):
        return False
    try:
        return math.isfinite(v)
    except OverflowError:  # an int too large for a C double (e.g. a 400-digit thickness_m) is not a number either
        return False


def _unit(v: Any) -> bool:
    return _num(v) and 0 <= v <= 1


def _pt(p: Any) -> bool:
    return isinstance(p, (list, tuple)) and len(p) == 2 and _unit(p[0]) and _unit(p[1])


def _finite_point(p: Any) -> bool:
    """Like _pt but without the 0..1 bound: for structural checks where the type must be right before a geometric
    check may look at whether the value is also in range."""
    return isinstance(p, (list, tuple)) and len(p) == 2 and _num(p[0]) and _num(p[1])


def _is_derived_connector(c: Any) -> bool:
    """A connector normalize() itself produced (and will regenerate every time): source "auto" and an id of the
    cx-<object id> shape - not any connector that merely carries an object_id (a manual connector may reference an
    object too) and not any connector that merely starts with cx- (a manual id could coincidentally do that)."""
    return isinstance(c, dict) and c.get("source") == "auto" and isinstance(c.get("id"), str) and c["id"].startswith(DERIVED_PREFIX)


def _issue(issues: list[dict[str, Any]], code: str, message: str, *, item: str | None = None, path: str = "", severity: str = "error", structural: bool = False) -> None:
    issues.append({"code": code, "severity": severity, "structural": structural, "id": item, "path": path, "message": message})


# ---------------------------------------------------------------- construction

def calibration_of(version: Mapping[str, Any], asset: Mapping[str, Any] | None) -> dict[str, Any]:
    """The calibration block a document takes from its plan version - the version is the only place it changes. A
    record may say it is only an estimate (a scale carried from an uncalibrated version): that status is kept, so the
    UI shows the approximate sign; any other stored status reads as measured."""
    raw = version["calibration_json"]
    if raw:
        rec = json.loads(raw)
        status = rec.get("status") if rec.get("status") in ("measured", "estimated") else "measured"
        return {"status": status, "method": rec.get("method", "two_point"), "pairs": rec.get("pairs", []), "residual_pct": rec.get("residual_pct"), "reason": rec.get("reason")}
    if version["scale_m_per_px"]:
        method = "dxf_units" if asset is not None and asset["mime"] == "image/vnd.dxf" else "manual"
        return {"status": "measured", "method": method, "pairs": [], "residual_pct": None, "reason": None}
    return {"status": "missing", "method": None, "pairs": [], "residual_pct": None, "reason": "לא בוצע כיול"}


def version_block(version: Mapping[str, Any], asset: Mapping[str, Any] | None) -> dict[str, Any]:
    """Everything a document says about its plan version: the server always writes it, a client never can."""
    crop = json.loads(version["crop_json"]) if version["crop_json"] else None
    return {
        "plan_version_id": version["id"],
        "floor_id": version["floor_id"],
        "source": {"sha256": asset["sha256"] if asset is not None else "0" * 64, "file_name": asset["original_name"] if asset is not None else "",
                   "mime": asset["mime"] if asset is not None else "", "page": int(version["page"])},
        "dimensions": {"width_px": int(version["width_px"]), "height_px": int(version["height_px"]), "scale_m_per_px": version["scale_m_per_px"],
                       "calibration": calibration_of(version, asset)},
        "transform": {"rotation": int(version["rotation"]), "crop": crop},
    }


def new_document(version: Mapping[str, Any], asset: Mapping[str, Any] | None, lang: str = "he") -> dict[str, Any]:
    """A structure for a version that has none yet. I18N-DEFAULT-NAMES-2490 (owner N53): its level's name is made in `lang`, the
    interface language of the person whose editor first reads it (the name is stored with that editor's first save); Hebrew without one."""
    doc: dict[str, Any] = {"schema_version": SCHEMA_VERSION, **version_block(version, asset)}
    for coll in COLLECTIONS:
        doc[coll] = []
    doc["levels"] = [{"id": DEFAULT_LEVEL_ID, "name": dn.name("plan.level_main", lang), "elevation_m": 0.0, "ceiling_height_m": DEFAULT_CEILING_M, "is_default": True, "external_ids": {}}]
    doc["uncertainty"] = {"overall": 0.5, "notes": []}
    doc["meta"] = {"generator": "smplwise-vms", "tokens_version": TOKENS_VERSION, "detector_version": None}
    return doc


def rebase(doc: Mapping[str, Any], version: Mapping[str, Any], asset: Mapping[str, Any] | None) -> dict[str, Any]:
    """The server owns the version-bound fields (ids, source, size, calibration): a stale or edited client copy cannot
    move the document to another version or fake a calibration."""
    out = dict(doc)
    out.update(version_block(version, asset))
    out["schema_version"] = document_version(out)
    return out


def has_curves(doc: Mapping[str, Any]) -> bool:
    walls = doc.get("walls") if isinstance(doc, Mapping) else None
    return isinstance(walls, list) and any(isinstance(w, dict) and wall_path.is_curved(w) for w in walls)


def document_version(doc: Mapping[str, Any]) -> str:
    """The schema version a document is stored with: "2.2" when it carries a Plan Studio 6 field (plan_studio6), else
    "2.1" when it uses window walls (a glass wall or a glazing block) or curved walls (a wall with bulges), else "2.0" -
    the lowest version that describes it, so older readers keep every document they can read."""
    if plan_studio6.uses_studio6(doc):
        return SCHEMA_VERSION_22
    return SCHEMA_VERSION_21 if plan_glass.uses_glazing(doc) or has_curves(doc) else SCHEMA_VERSION


doc_version = document_version  # the name the curved-walls code uses


def is_empty(doc: Mapping[str, Any]) -> bool:
    return not any(doc.get(c) for c in ("walls", "openings", "labels", "objects", "connectors"))


def counts(doc: Mapping[str, Any]) -> dict[str, int]:
    return {c: len(doc.get(c) or []) for c in ("walls", "openings", "labels", "objects", "connectors", "circuits", "levels", "groups")}


# ---------------------------------------------------------------- measurement

def wall_length_px(wall: Mapping[str, Any], width: float, height: float) -> float:
    """A wall's length along its path, arcs included (wall_path); the polyline length for a straight wall."""
    return wall_path.wall_length_px(wall, width, height)


def effective_scale(doc: Mapping[str, Any]) -> tuple[float, bool]:
    """Metres per version pixel and whether it is only an estimate (no calibration: a 0.2 m wall = 0.6 % of the width)."""
    dims = doc.get("dimensions") or {}
    scale = dims.get("scale_m_per_px")
    cal = dims.get("calibration")
    status = cal.get("status") if isinstance(cal, dict) else None
    if _num(scale) and scale > 0 and status in ("measured", "estimated"):
        return float(scale), status == "estimated"
    return DEFAULT_WALL_THICKNESS_M / (ESTIMATED_WALL_FRACTION * int(dims.get("width_px") or 1000)), True


def two_point_scale(pairs: list[tuple[Any, Any, float]], width_px: int, height_px: int) -> tuple[float, float]:
    """Metres per version pixel from (a, b, metres) pairs: a length-weighted mean; the residual is the largest relative
    disagreement of one pair with the mean, in percent (0 for a single pair)."""
    scales: list[float] = []
    weights: list[float] = []
    for a, b, metres in pairs:
        d = math.hypot((b[0] - a[0]) * width_px, (b[1] - a[1]) * height_px)
        if d < 5:
            raise ValueError("points_too_close")
        scales.append(metres / d)
        weights.append(d)
    mean = sum(s * w for s, w in zip(scales, weights)) / sum(weights)
    residual = max(abs(s - mean) / mean for s in scales) * 100 if len(scales) > 1 else 0.0
    return mean, round(residual, 2)


# ---------------------------------------------------------------- validation

def validate(doc: Any, items: Mapping[str, Mapping[str, Any]] | None = None) -> list[dict[str, Any]]:
    """`items` is the library index (plan_catalog.item_index(conn): built-in + custom); without it only the built-in
    items are known, so a custom item reads as missing - the routers always pass the index."""
    issues: list[dict[str, Any]] = []
    if not isinstance(doc, dict):
        _issue(issues, "type", "המסמך חייב להיות אובייקט JSON.", structural=True)
        return issues
    if doc.get("schema_version") not in SCHEMA_VERSIONS:
        _issue(issues, "schema_version", f"schema_version חייב להיות {' או '.join(SCHEMA_VERSIONS)}.", path="schema_version", structural=True)
    dims = doc.get("dimensions")
    if not isinstance(dims, dict) or not all(isinstance(dims.get(k), int) and not isinstance(dims.get(k), bool) and 1 <= dims.get(k) <= 100000 for k in ("width_px", "height_px")):
        _issue(issues, "dimensions", "dimensions.width_px ו־height_px חייבים להיות מספרים שלמים בין 1 ל־100000.", path="dimensions", structural=True)
    if isinstance(dims, dict):
        scale = dims.get("scale_m_per_px")
        if scale is not None and not _num(scale):
            _issue(issues, "type", "השדה scale_m_per_px בסוג לא נכון.", path="dimensions.scale_m_per_px", structural=True)
        if not isinstance(dims.get("calibration"), dict):
            _issue(issues, "type", "השדה calibration בסוג לא נכון.", path="dimensions.calibration", structural=True)
    for coll in COLLECTIONS:
        coll_items = doc.get(coll)
        if not isinstance(coll_items, list):
            _issue(issues, "type", f"{coll} חייב להיות רשימה.", path=coll, structural=True)
            continue
        if len(coll_items) > LIMITS[coll]:
            _issue(issues, "limit", f"{coll}: יותר מ־{LIMITS[coll]} פריטים.", path=coll, structural=True)
            continue  # an over-limit collection gets exactly one issue; per-item checks cannot bound their own work
        for i, item in enumerate(coll_items):
            if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not 1 <= len(item["id"]) <= 64:
                _issue(issues, "type", f"{coll}[{i}] חייב להיות אובייקט עם id טקסטואלי.", path=f"{coll}[{i}]", structural=True)
                continue
            _check_fields(coll, i, item, issues)
    _check_uncertainty_shape(doc.get("uncertainty"), issues)
    plan_studio6.check_doc_fields(doc, lambda code, message, **kw: _issue(issues, code, message, **kw))
    if not any(i["structural"] for i in issues):
        hit = _find_nonfinite(doc)
        if hit is not None:
            code, path = hit
            _issue(issues, "type", "ערך מספרי לא סופי." if code == "nan" else "עומק הקינון חורג מהמותר.", path=path, structural=True)
    if any(i["structural"] for i in issues):
        return issues
    width, height = dims["width_px"], dims["height_px"]
    try:  # security review 2.4.2 M1: the curved walls are measured (arithmetic only) before anything below samples them
        wall_path.check_walls(doc["walls"], width, height)
    except wall_path.CurveLimit as exc:
        _issue(issues, exc.code, exc.message, item=exc.wall_id, path="walls", structural=True)
        return issues
    seen: dict[str, str] = {}
    for coll in COLLECTIONS:
        for item in doc[coll]:
            if item["id"] in seen:
                _issue(issues, "duplicate_id", f"המזהה {item['id']} מופיע פעמיים ({seen[item['id']]}, {coll}).", item=item["id"], path=coll)
            else:
                seen[item["id"]] = coll
    _check_calibration(dims, issues)
    levels = _check_levels(doc["levels"], issues)
    walls = _check_walls(doc["walls"], levels, width, height, issues, effective_scale(doc)[0])
    _check_openings(doc, walls, width, height, issues)
    _check_labels(doc["labels"], levels, issues)
    _check_rooms(doc["rooms"], levels, issues)
    known = plan_catalog.builtin()["items"] if items is None else items
    group_ids = {g["id"] for g in doc["groups"]}
    objects = _check_objects(doc["objects"], levels, group_ids, known, issues)
    _check_groups(doc["groups"], objects, issues)
    _check_connectors(doc["connectors"], levels, objects, issues)
    _check_circuits(doc["circuits"], objects, known, issues)
    plan_studio6.check(doc, levels, known, lambda code, message, **kw: _issue(issues, code, message, **kw))
    fh = doc.get("floor_height_m")
    if fh is not None and not (_num(fh) and FLOOR_HEIGHT_M[0] <= fh <= FLOOR_HEIGHT_M[1]):
        _issue(issues, "floor_height", f"גובה הקומה בין {FLOOR_HEIGHT_M[0]:g} ל־{FLOOR_HEIGHT_M[1]:g} מ׳.", path="floor_height_m")
    unc = doc.get("uncertainty")
    if not isinstance(unc, dict) or not _unit(unc.get("overall")) or not isinstance(unc.get("notes"), list):
        _issue(issues, "uncertainty", "uncertainty צריך overall בין 0 ל־1 ורשימת notes.", path="uncertainty")
    return issues


def _path(parts: list[Any]) -> str:
    out = ""
    for p in parts:
        out += f"[{p}]" if isinstance(p, int) else (f".{p}" if out else str(p))
    return out


def _children(v: Any):
    if isinstance(v, dict):
        return iter(v.items())
    if isinstance(v, (list, tuple)):
        return iter(enumerate(v))
    return None


def _find_nonfinite(doc: Any) -> tuple[str, str] | None:
    """The first non-finite float in document order ("nan", path) or a container nested deeper than MAX_DEPTH
    ("depth", path); None when the document is clean. Iterative: the stack holds one iterator per open container, so
    memory grows with the nesting depth, never with the width; the path string is joined only on a match."""
    root = _children(doc)
    if root is None:
        return None
    stack = [root]
    path: list[Any] = []
    while stack:
        try:
            key, value = next(stack[-1])
        except StopIteration:
            stack.pop()
            if path:
                path.pop()
            continue
        if isinstance(value, float) and not math.isfinite(value):
            return "nan", _path([*path, key])
        child = _children(value)
        if child is not None:
            if len(stack) >= MAX_DEPTH:
                return "depth", _path([*path, key])
            stack.append(child)
            path.append(key)
    return None


def _check_fields(coll: str, i: int, item: dict[str, Any], issues: list[dict[str, Any]]) -> None:
    """Structural field-type checks for one item that already passed the id check: a wrong type refuses the save
    the same way a missing collection does, instead of reaching a geometric check that assumes the type is right
    (e.g. a level_id used as a set member, a wall_id used as a dict key). A missing optional field is fine; a
    required field that is absent reads as None, which is also the wrong type. Value ranges stay geometric."""
    iid = item["id"]

    def bad(field: str) -> None:
        _issue(issues, "type", f"השדה {field} בסוג לא נכון.", item=iid, path=f"{coll}[{i}].{field}", structural=True)

    def req(field: str, ok: bool) -> None:
        if not ok:
            bad(field)

    def opt(field: str, predicate: Any) -> None:
        v = item.get(field)
        if v is not None and not predicate(v):
            bad(field)

    def tags() -> None:
        """Optional free-text tags, judged by check_tags on the cleaned list (normalize() stores that list): not a list
        of strings is a type issue; a tag blank or too long, or too many once merged, is a limit issue - structural, as
        an over-limit collection is."""
        v = item.get("tags")
        if v is None:
            return
        _, problem = check_tags(v)
        if problem == "type":
            bad("tags")
        elif problem is not None:
            _issue(issues, "limit", TAG_PROBLEMS[problem], item=iid, path=f"{coll}[{i}].tags", structural=True)

    if coll == "levels":
        req("name", isinstance(item.get("name"), str))
        req("elevation_m", _num(item.get("elevation_m")))
        req("ceiling_height_m", _num(item.get("ceiling_height_m")))
        req("is_default", isinstance(item.get("is_default"), bool))
        opt("external_ids", lambda v: isinstance(v, dict))
    elif coll == "walls":
        req("level_id", isinstance(item.get("level_id"), str))
        pl = item.get("polyline")
        req("polyline", isinstance(pl, list) and all(_finite_point(p) for p in pl))
        # curved walls (2.1): one bulge per segment - a list of the wrong length cannot be read against its polyline
        opt("bulges", lambda v: isinstance(v, list) and all(_num(b) for b in v) and isinstance(pl, list) and len(v) == max(0, len(pl) - 1))
        req("thickness_m", _num(item.get("thickness_m")))
        opt("height_m", _num)
        opt("base_z_m", _num)
        req("kind", isinstance(item.get("kind"), str))
        req("source", isinstance(item.get("source"), str))
        req("confidence", _num(item.get("confidence")))
        opt("locked", lambda v: isinstance(v, bool))
        opt("external_ids", lambda v: isinstance(v, dict))
        tags()
        plan_glass.check_fields(item.get("glazing"), bad)
    elif coll == "openings":
        req("wall_id", isinstance(item.get("wall_id"), str))
        req("t", _num(item.get("t")))
        req("width_m", _num(item.get("width_m")))
        req("height_m", _num(item.get("height_m")))
        req("sill_m", _num(item.get("sill_m")))
        req("confidence", _num(item.get("confidence")))
        req("kind", isinstance(item.get("kind"), str))
        req("swing", isinstance(item.get("swing"), str))
        req("hinge", isinstance(item.get("hinge"), str))
        req("source", isinstance(item.get("source"), str))
        opt("anchor_ref", lambda v: isinstance(v, dict))
        opt("external_ids", lambda v: isinstance(v, dict))
    elif coll == "labels":
        req("text", isinstance(item.get("text"), str))
        opt("shared_space_id", lambda v: isinstance(v, str) and 1 <= len(v) <= 64)  # CR-009 re-review N3: explicit shared-space content
        req("position", _finite_point(item.get("position")))
        req("level_id", isinstance(item.get("level_id"), str))
        req("size", _num(item.get("size")))
    elif coll == "rooms":
        opt("level_id", lambda v: isinstance(v, str))
        opt("ceiling_height_m", _num)
        tags()
    elif coll == "objects":
        req("item_id", isinstance(item.get("item_id"), str))
        opt("shared_space_id", lambda v: isinstance(v, str) and 1 <= len(v) <= 64)  # CR-009 re-review N3: explicit shared-space content
        req("level_id", isinstance(item.get("level_id"), str))
        req("position", _finite_point(item.get("position")))
        req("rotation_deg", _num(item.get("rotation_deg")))
        size = item.get("size")
        req("size", isinstance(size, dict) and all(_num(size.get(k)) for k in ("w_m", "d_m", "h_m")))
        req("z_m", _num(item.get("z_m")))
        req("params", isinstance(item.get("params"), dict))
        opt("label", lambda v: isinstance(v, str))
        opt("anchor_ref", lambda v: isinstance(v, dict))
        opt("group_id", lambda v: isinstance(v, str))
        req("confidence", _num(item.get("confidence")))
        req("source", isinstance(item.get("source"), str))
        opt("locked", lambda v: isinstance(v, bool))
        opt("external_ids", lambda v: isinstance(v, dict))
        tags()
    elif coll == "groups":
        req("kind", isinstance(item.get("kind"), str))
        req("member_ids", isinstance(item.get("member_ids"), list) and all(isinstance(m, str) for m in item["member_ids"]))
        opt("params", lambda v: isinstance(v, dict))
        opt("label", lambda v: isinstance(v, str))
    elif coll == "connectors":
        req("kind", isinstance(item.get("kind"), str))
        opt("shared_space_id", lambda v: isinstance(v, str) and 1 <= len(v) <= 64)  # CR-009 re-review N3: explicit shared-space content
        req("level_from", isinstance(item.get("level_from"), str))
        opt("level_to", lambda v: isinstance(v, str))
        req("floor_ids", isinstance(item.get("floor_ids"), list) and all(isinstance(f, str) for f in item["floor_ids"]))
        pl = item.get("polyline")
        req("polyline", isinstance(pl, list) and all(_finite_point(p) for p in pl))
        req("width_m", _num(item.get("width_m")))
        opt("label", lambda v: isinstance(v, str))
        opt("object_id", lambda v: isinstance(v, str))
        req("source", isinstance(item.get("source"), str))
        opt("external_ids", lambda v: isinstance(v, dict))
        opt("shape", lambda v: isinstance(v, str))
        opt("turn", lambda v: isinstance(v, str))
        opt("flights", lambda v: isinstance(v, list) and all(isinstance(f, dict) for f in v))
        opt("landing_depth_m", _num)
        opt("far", lambda v: isinstance(v, dict))
        opt("needs_placement", lambda v: isinstance(v, bool))
        opt("origin_floor_id", lambda v: isinstance(v, str))
        opt("check_placement", lambda v: isinstance(v, bool))
    elif coll == "circuits":
        req("name", isinstance(item.get("name"), str))
        req("switch_entity_id", isinstance(item.get("switch_entity_id"), str))
        req("member_ids", isinstance(item.get("member_ids"), list) and all(isinstance(m, str) for m in item["member_ids"]))
        req("color_token", isinstance(item.get("color_token"), str))
        opt("power_w", _num)
    # uncertain_regions: no field rules yet (phase 3, detection)
    plan_studio6.check_item_fields(coll, item, bad)  # document 2.2 (CR-029 S0): materials, ceiling, tint, light


def _check_uncertainty_shape(unc: Any, issues: list[dict[str, Any]]) -> None:
    """Structural shape of the uncertainty block: a stored draft with a string block or notes that are not a list of
    strings made copy_from / transform_crop raise. The 0..1 range of overall stays a geometric check."""
    if not isinstance(unc, dict):
        _issue(issues, "type", "השדה uncertainty בסוג לא נכון.", path="uncertainty", structural=True)
        return
    if not _num(unc.get("overall")):
        _issue(issues, "type", "השדה uncertainty.overall בסוג לא נכון.", path="uncertainty.overall", structural=True)
    notes = unc.get("notes")
    if not isinstance(notes, list) or not all(isinstance(n, str) for n in notes):
        _issue(issues, "type", "השדה uncertainty.notes בסוג לא נכון.", path="uncertainty.notes", structural=True)


def _check_calibration(dims: dict[str, Any], issues: list[dict[str, Any]]) -> None:
    cal = dims.get("calibration")
    if not isinstance(cal, dict) or cal.get("status") not in CAL_STATUSES:
        _issue(issues, "calibration", "סטטוס הכיול חייב להיות measured / estimated / missing.", path="dimensions.calibration")
        return
    if cal["status"] == "missing":
        if not cal.get("reason"):
            _issue(issues, "calibration", "כיול חסר דורש סיבה.", path="dimensions.calibration.reason")
    elif not (_num(dims.get("scale_m_per_px")) and dims["scale_m_per_px"] > 0):
        _issue(issues, "calibration", "כיול קיים דורש scale_m_per_px חיובי.", path="dimensions.scale_m_per_px")
    if cal.get("method") is not None and cal.get("method") not in CAL_METHODS:
        _issue(issues, "enum", "שיטת כיול לא מוכרת.", path="dimensions.calibration.method")


def _check_levels(levels: list[dict[str, Any]], issues: list[dict[str, Any]]) -> set[str]:
    ids: set[str] = set()
    elevations: set[float] = set()
    if not levels:
        _issue(issues, "levels", "לקומה צריך להיות לפחות מפלס אחד.", path="levels")
    for lv in levels:
        ids.add(lv["id"])
        el, ceil = lv.get("elevation_m"), lv.get("ceiling_height_m")
        if not _num(el) or not -50 <= el <= 500:
            _issue(issues, "elevation", "גובה רצפת המפלס בין מינוס 50 ל־500 מ׳.", item=lv["id"], path="levels")
        elif el in elevations:
            _issue(issues, "duplicate_elevation", f"שני מפלסים באותו גובה ({el} מ׳).", item=lv["id"], path="levels")
        else:
            elevations.add(el)
        if not _num(ceil) or not 0 < ceil <= 50:
            _issue(issues, "ceiling", "גובה התקרה בין 0 ל־50 מ׳.", item=lv["id"], path="levels")
        if not isinstance(lv.get("name"), str) or not lv["name"].strip():
            _issue(issues, "name", "למפלס צריך שם.", item=lv["id"], path="levels")
    if levels and sum(1 for lv in levels if lv.get("is_default") is True) != 1:
        _issue(issues, "levels", "בדיוק מפלס אחד מסומן כמפלס ברירת המחדל.", path="levels")
    return ids


def _check_walls(walls: list[dict[str, Any]], levels: set[str], width: int, height: int, issues: list[dict[str, Any]], scale: float = 1.0) -> dict[str, dict[str, Any]]:
    ok: dict[str, dict[str, Any]] = {}
    for w in walls:
        wid = w["id"]
        pl = w.get("polyline")
        if not isinstance(pl, list) or len(pl) < 2 or not all(_pt(p) for p in pl):
            _issue(issues, "bounds", "קיר צריך לפחות שתי נקודות בתוך התוכנית.", item=wid, path="walls")
            continue
        if wall_length_px(w, width, height) < 1:
            _issue(issues, "too_short", "הקיר קצר מדי (אורך אפס).", item=wid, path="walls")
        bulges = w.get("bulges")
        if bulges is not None:
            if any(abs(b) > wall_path.MAX_BULGE for b in bulges):
                _issue(issues, "bulge", f"קשת קיר גדולה מדי (bulge עד {wall_path.MAX_BULGE:g}).", item=wid, path="walls")
            elif not all(-1e-6 <= c <= 1 + 1e-6 for p in wall_path.sampled_wall(w, width, height) for c in p):
                _issue(issues, "bounds", "קשת הקיר יוצאת מגבולות התוכנית.", item=wid, path="walls")
        if w.get("level_id") not in levels:
            _issue(issues, "unknown_level", "הקיר שייך למפלס שלא קיים.", item=wid, path="walls")
        if not (_num(w.get("thickness_m")) and 0 < w["thickness_m"] <= 3):
            _issue(issues, "thickness", "עובי קיר בין 0 ל־3 מ׳.", item=wid, path="walls")
        h = w.get("height_m")
        if h is not None and not (_num(h) and 0 < h <= 50):
            _issue(issues, "height", "גובה קיר בין 0 ל־50 מ׳ (ריק = עד התקרה).", item=wid, path="walls")
        z = w.get("base_z_m", 0)
        if not (_num(z) and -10 <= z <= 50):
            _issue(issues, "base_z", "גובה תחתית הקיר בין מינוס 10 ל־50 מ׳.", item=wid, path="walls")
        if w.get("kind") not in WALL_KINDS or w.get("source") not in SOURCES:
            _issue(issues, "enum", "סוג קיר או מקור (source) לא מוכרים.", item=wid, path="walls")
        if not _unit(w.get("confidence")):
            _issue(issues, "confidence", "confidence בין 0 ל־1.", item=wid, path="walls")
        if w.get("kind") == plan_glass.GLASS_KIND or w.get("glazing") is not None:
            length_m = wall_length_px(w, width, height) * scale  # the path length: a curved window wall by its arcs

            def glass_issue(code: str, message: str, severity: str = "error", wid: str = wid) -> None:
                _issue(issues, code, message, item=wid, path="walls", severity=severity)

            plan_glass.check_wall(w, length_m, glass_issue)
        ok[wid] = w
    return ok


def _check_openings(doc: dict[str, Any], walls: dict[str, dict[str, Any]], width: int, height: int, issues: list[dict[str, Any]]) -> None:
    scale, _ = effective_scale(doc)
    spans: dict[str, list[tuple[float, float, str]]] = {}
    for o in doc["openings"]:
        oid = o["id"]
        wall = walls.get(o.get("wall_id"))
        if wall is None:
            _issue(issues, "unknown_wall", "הפתח מחובר לקיר שלא קיים.", item=oid, path="openings")
            continue
        if o.get("kind") not in OPENING_KINDS or o.get("swing") not in SWINGS or o.get("hinge") not in HINGES:
            _issue(issues, "enum", "סוג פתח, כיוון פתיחה או ציר לא מוכרים.", item=oid, path="openings")
        if o.get("source") not in SOURCES or not _unit(o.get("confidence")):
            _issue(issues, "enum", "מקור או confidence לא תקינים.", item=oid, path="openings")
        for key in ("height_m", "sill_m"):
            v = o.get(key)
            if not (_num(v) and 0 <= v <= 10) or (key == "height_m" and v == 0):
                _issue(issues, "size", f"{key} מחוץ לטווח.", item=oid, path="openings")
        ref = o.get("anchor_ref")
        if ref is not None and not (isinstance(ref, dict) and ref.get("resource_type") in ANCHOR_TYPES and isinstance(ref.get("resource_id"), str) and ref["resource_id"]):
            _issue(issues, "anchor_ref", "anchor_ref צריך resource_type ו־resource_id.", item=oid, path="openings")
        t, width_m = o.get("t"), o.get("width_m")
        if not _unit(t):
            _issue(issues, "bounds", "מיקום הפתח על הקיר (t) בין 0 ל־1.", item=oid, path="openings")
            continue
        if not (_num(width_m) and 0 < width_m <= 10):
            _issue(issues, "width", "רוחב פתח בין 0 ל־10 מ׳.", item=oid, path="openings")
            continue
        length_m = wall_length_px(wall, width, height) * scale
        centre = t * length_m
        if centre - width_m / 2 < -0.01 or centre + width_m / 2 > length_m + 0.01:
            _issue(issues, "opening_outside_wall", "הפתח חורג מאורך הקיר.", item=oid, path="openings")
        spans.setdefault(wall["id"], []).append((centre - width_m / 2, centre + width_m / 2, oid))
    warnings_emitted = 0
    for items in spans.values():
        items.sort()
        for (_a0, a1, first), (b0, _b1, second) in zip(items, items[1:]):
            if b0 < a1 - 0.01:
                if warnings_emitted < MAX_WARNINGS:  # an O(1) local counter - never rescans the shared issues list
                    _issue(issues, "overlap", f"הפתחים {first} ו־{second} חופפים על אותו קיר.", item=second, path="openings", severity="warning")
                    warnings_emitted += 1


def _check_labels(labels: list[dict[str, Any]], levels: set[str], issues: list[dict[str, Any]]) -> None:
    for lb in labels:
        if not _pt(lb.get("position")):
            _issue(issues, "bounds", "מיקום התווית מחוץ לתוכנית.", item=lb["id"], path="labels")
        if not isinstance(lb.get("text"), str) or not 1 <= len(lb["text"].strip()) <= 80:
            _issue(issues, "text", "טקסט התווית 1 עד 80 תווים.", item=lb["id"], path="labels")
        if lb.get("level_id") not in levels:
            _issue(issues, "unknown_level", "התווית שייכת למפלס שלא קיים.", item=lb["id"], path="labels")
        if not (_num(lb.get("size")) and 6 <= lb["size"] <= 200):
            _issue(issues, "size", "גודל תווית בין 6 ל־200.", item=lb["id"], path="labels")


def _check_rooms(rooms: list[dict[str, Any]], levels: set[str], issues: list[dict[str, Any]]) -> None:
    for r in rooms:
        if r.get("level_id") is not None and r["level_id"] not in levels:
            _issue(issues, "unknown_level", "החדר שייך למפלס שלא קיים.", item=r["id"], path="rooms")
        c = r.get("ceiling_height_m")
        if c is not None and not (_num(c) and 0 < c <= 50):
            _issue(issues, "ceiling", "גובה תקרת החדר בין 0 ל־50 מ׳.", item=r["id"], path="rooms")


def _check_objects(objects: list[dict[str, Any]], levels: set[str], groups: set[str], items: Mapping[str, Mapping[str, Any]], issues: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Objects: the item must exist (a custom item deleted meanwhile blocks publishing, not the save), the position
    inside the plan, sizes 0.05..100 m, the level and the group known, an anchor_ref well formed."""
    ok: dict[str, dict[str, Any]] = {}
    for o in objects:
        oid = o["id"]
        if o["item_id"] not in items:
            _issue(issues, "unknown_item", f"הפריט {o['item_id']} לא קיים בספרייה.", item=oid, path="objects")
        if not _pt(o["position"]):
            _issue(issues, "bounds", "מיקום העצם מחוץ לתוכנית.", item=oid, path="objects")
        size = o["size"]
        if not all(plan_catalog.MIN_SIZE_M <= size[k] <= plan_catalog.MAX_SIZE_M for k in ("w_m", "d_m", "h_m")):
            _issue(issues, "size", f"מידות העצם בין {plan_catalog.MIN_SIZE_M} ל־{plan_catalog.MAX_SIZE_M:g} מ׳.", item=oid, path="objects")
        if not plan_catalog.MIN_Z_M <= o["z_m"] <= plan_catalog.MAX_Z_M:
            _issue(issues, "z", "גובה העצם בין מינוס 50 ל־500 מ׳.", item=oid, path="objects")
        if o["level_id"] not in levels:
            _issue(issues, "unknown_level", "העצם שייך למפלס שלא קיים.", item=oid, path="objects")
        if o.get("group_id") is not None and o["group_id"] not in groups:
            _issue(issues, "unknown_group", "העצם שייך לקבוצה שלא קיימת.", item=oid, path="objects")
        ref = o.get("anchor_ref")
        if ref is not None and not (ref.get("resource_type") in ANCHOR_TYPES and isinstance(ref.get("resource_id"), str) and ref["resource_id"]):
            _issue(issues, "anchor_ref", "anchor_ref צריך resource_type ו־resource_id.", item=oid, path="objects")
        if o["source"] not in SOURCES:
            _issue(issues, "enum", "מקור (source) לא מוכר.", item=oid, path="objects")
        if not _unit(o["confidence"]):
            _issue(issues, "confidence", "confidence בין 0 ל־1.", item=oid, path="objects")
        params = o.get("params") if isinstance(o.get("params"), dict) else {}
        target = params.get("connects_levels")
        if isinstance(target, str) and target and target != o["level_id"]:
            if target not in levels:
                _issue(issues, "unknown_level", "connects_levels מצביע למפלס שלא קיים.", item=oid, path="objects")
            if len(oid) > MAX_DERIVED_OBJECT_ID_LEN:
                _issue(issues, "id_too_long_for_connector",
                       f"מזהה העצם ({len(oid)} תווים) ארוך מדי לגזירת מחבר; המקסימום הוא {MAX_DERIVED_OBJECT_ID_LEN} תווים.", item=oid, path="objects")
        ok[oid] = o
    return ok


def _check_groups(groups: list[dict[str, Any]], objects: dict[str, dict[str, Any]], issues: list[dict[str, Any]]) -> None:
    seen: dict[str, str] = {}
    for g in groups:
        gid = g["id"]
        if g["kind"] not in GROUP_KINDS:
            _issue(issues, "enum", "סוג קבוצה לא מוכר.", item=gid, path="groups")
        for mid in g["member_ids"]:
            if mid not in objects:
                _issue(issues, "unknown_member", f"הקבוצה מפנה לעצם {mid} שלא קיים.", item=gid, path="groups")
            elif mid in seen:
                _issue(issues, "duplicate_member", f"העצם {mid} שייך לשתי קבוצות ({seen[mid]}, {gid}).", item=gid, path="groups")
            else:
                seen[mid] = gid


def _check_connectors(connectors: list[dict[str, Any]], levels: set[str], objects: dict[str, dict[str, Any]], issues: list[dict[str, Any]]) -> None:
    """A connector joins two different levels of this floor, or this floor with another (floor_ids set; level_to then
    names the level on the OTHER floor, which only the store can check - geometry_store.link_issues warns about it).
    A derived connector's level_to is not re-checked here: it is the object's connects_levels, and an unknown target
    is reported on the object the user actually edited (_check_objects' own unknown_level), not on cx-<id>."""
    for c in connectors:
        cid = c["id"]
        derived = _is_derived_connector(c)
        cross = bool(c["floor_ids"])
        if c["kind"] not in CONNECTOR_KINDS or c["source"] not in SOURCES:
            _issue(issues, "enum", "סוג מחבר או מקור לא מוכרים.", item=cid, path="connectors")
        level_to = c.get("level_to")
        if c["level_from"] not in levels or (not cross and level_to is not None and level_to not in levels and not derived):
            _issue(issues, "unknown_level", "המחבר מפנה למפלס שלא קיים.", item=cid, path="connectors")
        elif not cross and (level_to == c["level_from"] or level_to is None):
            _issue(issues, "connector_levels", "מחבר חייב לחבר שני מפלסים שונים, או קומה אחרת.", item=cid, path="connectors")
        _check_stair_model(c, issues)
        if len(c["polyline"]) < 2 or not all(_pt(p) for p in c["polyline"]):
            _issue(issues, "bounds", "למחבר צריך לפחות שתי נקודות בתוך התוכנית.", item=cid, path="connectors")
        if not plan_catalog.MIN_SIZE_M <= c["width_m"] <= plan_catalog.MAX_SIZE_M:
            _issue(issues, "size", "רוחב המחבר בין 0.05 ל־100 מ׳.", item=cid, path="connectors")
        if c.get("object_id") is not None and c["object_id"] not in objects:
            _issue(issues, "unknown_object", "המחבר נגזר מעצם שלא קיים.", item=cid, path="connectors")


def _check_stair_model(c: dict[str, Any], issues: list[dict[str, Any]]) -> None:
    """The optional stairs model (T085): a known shape and turn, one or two flights of 1..MAX_STAIR_STEPS steps each (an
    L or a U has two), the polyline point count its shape draws, a stair width of 0.6..5 m and a landing depth of
    0.3..10 m. A connector without any of these fields is the plain connector and is not judged here."""
    if not any(k in c and c[k] is not None for k in ("shape", "turn", "flights", "landing_depth_m")):
        return
    cid = c["id"]
    shape = c.get("shape") or "straight"
    flights = c.get("flights") or []
    if shape not in STAIR_SHAPES or (c.get("turn") is not None and c["turn"] not in STAIR_TURNS):
        _issue(issues, "enum", "צורת מדרגות או כיוון פנייה לא מוכרים.", item=cid, path="connectors")
        return
    if not 1 <= len(flights) <= 2 or (shape != "straight" and len(flights) != 2):
        _issue(issues, "stair_flights", "למדרגות מהלך אחד או שניים; ל־L ול־U שני מהלכים.", item=cid, path="connectors")
    elif not all(isinstance(f.get("steps"), int) and not isinstance(f.get("steps"), bool) and 1 <= f["steps"] <= MAX_STAIR_STEPS for f in flights):
        _issue(issues, "stair_steps", f"מספר המדרגות במהלך בין 1 ל־{MAX_STAIR_STEPS}.", item=cid, path="connectors")
    if c.get("shape") is not None and len(c["polyline"]) != STAIR_POINTS[shape]:
        _issue(issues, "stair_path", "מסלול המדרגות לא מתאים לצורה (ישר: 2 נקודות, L: 3, U: 4).", item=cid, path="connectors")
    if not STAIR_WIDTH_M[0] <= c["width_m"] <= STAIR_WIDTH_M[1]:
        _issue(issues, "size", f"רוחב מדרגות בין {STAIR_WIDTH_M[0]:g} ל־{STAIR_WIDTH_M[1]:g} מ׳.", item=cid, path="connectors")
    depth = c.get("landing_depth_m")
    if depth is not None and not LANDING_DEPTH_M[0] <= depth <= LANDING_DEPTH_M[1]:
        _issue(issues, "size", f"עומק הפודסט בין {LANDING_DEPTH_M[0]:g} ל־{LANDING_DEPTH_M[1]:g} מ׳.", item=cid, path="connectors")
    elif depth is not None and shape in ("l", "u") and depth < c["width_m"]:
        _issue(issues, "stair_landing", "הפודסט צר מרוחב המדרגות; בפנייה הוא צריך להיות לפחות ברוחבן.", item=cid, path="connectors", severity="warning")


def _check_circuits(circuits: list[dict[str, Any]], objects: dict[str, dict[str, Any]], items: Mapping[str, Mapping[str, Any]], issues: list[dict[str, Any]]) -> None:
    for k in circuits:
        kid = k["id"]
        if not 1 <= len(k["name"].strip()) <= 80:
            _issue(issues, "name", "למעגל צריך שם (עד 80 תווים).", item=kid, path="circuits")
        if not SWITCH_RE.match(k["switch_entity_id"]):
            _issue(issues, "switch_entity", "ישות המפסק חייבת להיות switch.* או light.*.", item=kid, path="circuits")
        if k["color_token"] not in CIRCUIT_TOKENS:
            _issue(issues, "enum", "צבע מעגל לא מוכר (circuit-1 עד circuit-6).", item=kid, path="circuits")
        for mid in k["member_ids"]:
            o = objects.get(mid)
            if o is None:
                _issue(issues, "unknown_member", f"המעגל מפנה לעצם {mid} שלא קיים.", item=kid, path="circuits")
            elif (items.get(o["item_id"]) or {}).get("role", "light") != "light":
                _issue(issues, "not_a_light", f"העצם {mid} אינו גוף תאורה.", item=kid, path="circuits", severity="warning")
        p = k.get("power_w")
        if p is not None and p < 0:
            _issue(issues, "power", "הספק המעגל אינו יכול להיות שלילי.", item=kid, path="circuits")


# ---------------------------------------------------------------- comparison and transforms

def _by_id(doc: Mapping[str, Any] | None, coll: str) -> dict[str, Any]:
    """The collection's items keyed by id, tolerating a missing, None or otherwise non-list collection (an empty
    dict, not a crash) - a document mid-edit on the client can have any field in that shape."""
    raw = (doc or {}).get(coll)
    if not isinstance(raw, list):
        return {}
    return {i["id"]: i for i in raw if isinstance(i, dict) and isinstance(i.get("id"), str)}


def diff(old: Mapping[str, Any] | None, new: Mapping[str, Any]) -> dict[str, Any]:
    """What publishing `new` changes against `old`: ids added, removed and changed per collection, and whether the
    calibration moved. `old` is None for a first publish."""
    out: dict[str, dict[str, list[str]]] = {}
    total = 0
    for coll in DIFF_COLLECTIONS:
        a = _by_id(old, coll)
        b = _by_id(new, coll)
        added = sorted(set(b) - set(a))
        removed = sorted(set(a) - set(b))
        changed = sorted(k for k in set(a) & set(b) if canonical_json(a[k]) != canonical_json(b[k]))
        if added or removed or changed:
            out[coll] = {"added": added, "removed": removed, "changed": changed}
            total += len(added) + len(removed) + len(changed)
    old_dims = (old or {}).get("dimensions") or {}
    new_dims = new.get("dimensions") or {}
    cal = old is not None and (canonical_json(old_dims.get("calibration") or {}) != canonical_json(new_dims.get("calibration") or {})
                               or canonical_json(old_dims.get("scale_m_per_px")) != canonical_json(new_dims.get("scale_m_per_px")))
    # document 2.2: the plan's north and the saved walk positions live at the top level, outside every collection
    view = old is not None and any(canonical_json(old.get(k)) != canonical_json(new.get(k)) for k in plan_studio6.DOC_FIELDS)
    return {"collections": out, "total": total, "calibration_changed": bool(cal), "view_changed": bool(view), "same": total == 0 and not cal and not view}


def _clip_unit(a: list[float], b: list[float]) -> tuple[float, float] | None:
    """Liang-Barsky: the parameters u0 < u1 of the part of the segment a -> b inside the unit square, or None when
    nothing of it (or a single point) is inside."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    u0, u1 = 0.0, 1.0
    for p, q in ((-dx, a[0]), (dx, 1.0 - a[0]), (-dy, a[1]), (dy, 1.0 - a[1])):
        if p == 0:
            if q < 0:
                return None  # parallel to this edge and beyond it
        elif p < 0:
            u0 = max(u0, q / p)
        else:
            u1 = min(u1, q / p)
    return (u0, u1) if u0 < u1 else None


class _Recrop:
    """One re-crop: the point maths from the old crop to the new one, and what the walk over the document found (dropped items, a
    clamped point, a flattened arc, the walls that went and the cut spans of the walls that stayed)."""

    def __init__(self, old_crop: Mapping[str, Any] | None, new_crop: Mapping[str, Any] | None) -> None:
        self.oc = old_crop or {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}
        self.nc = new_crop or {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}
        self.dropped = 0
        self.clamped = False
        self.flattened = False
        self.gone_walls: set[str] = set()
        self.cuts: dict[str, tuple[float, float]] = {}

    def move(self, p: Any) -> list[float]:  # not clamped: the cut or inside() decides first
        oc, nc = self.oc, self.nc
        sx, sy = oc["x"] + p[0] * oc["w"], oc["y"] + p[1] * oc["h"]
        return [round((sx - nc["x"]) / nc["w"], 6), round((sy - nc["y"]) / nc["h"], 6)]

    @staticmethod
    def inside(p: list[float]) -> bool:
        return 0.0 <= p[0] <= 1.0 and 0.0 <= p[1] <= 1.0

    @staticmethod
    def clamp(p: list[float]) -> list[float]:
        return [min(1.0, max(0.0, p[0])), min(1.0, max(0.0, p[1]))]

    @staticmethod
    def point_at(a: list[float], b: list[float], u: float) -> list[float]:  # a cut end lies on the edge: float noise must not pass it
        return _Recrop.clamp([round(a[0] + u * (b[0] - a[0]), 6), round(a[1] + u * (b[1] - a[1]), 6)])


def _recrop_segment(w: dict[str, Any], line: list[Any], wid: Any, rc: _Recrop) -> bool:
    """A two-point wall cut at the new crop's edges (Liang-Barsky); False when nothing of it is inside (dropped)."""
    a, b = rc.move(line[0]), rc.move(line[1])
    span = _clip_unit(a, b)
    if span is None:
        rc.dropped += 1
        if isinstance(wid, str):
            rc.gone_walls.add(wid)
        return False
    w["polyline"] = [rc.point_at(a, b, span[0]), rc.point_at(a, b, span[1])]
    if span != (0.0, 1.0) and isinstance(wid, str):
        rc.cuts[wid] = span
    return True


def _recrop_polyline(w: dict[str, Any], line: list[Any], wid: Any, rc: _Recrop) -> bool:
    """A polyline by the per-point rule: dropped (False) when every point is outside, else the points outside are clamped."""
    moved = [rc.move(p) if _finite_point(p) else p for p in line]
    if line and all(_finite_point(p) for p in line) and not any(rc.inside(p) for p in moved):
        rc.dropped += 1
        if isinstance(wid, str):
            rc.gone_walls.add(wid)
        return False
    kept = []
    for m, p in zip(moved, line):
        if _finite_point(p):
            c = rc.clamp(m)
            rc.clamped = rc.clamped or c != m
            kept.append(c)
        else:
            kept.append(p)
    w["polyline"] = kept
    return True


def _recrop_wall(w: Any, rc: _Recrop, can_sample: bool, ow: Any, oh: Any) -> bool:
    """One wall through the re-crop (in place); False when it is dropped (nothing of it inside)."""
    line = w.get("polyline") if isinstance(w, dict) else None
    wid = w.get("id") if isinstance(w, dict) else None
    if can_sample and isinstance(line, list) and len(line) >= 2 and all(_finite_point(p) for p in line) and wall_path.is_curved(w):
        # a curved wall: a crop is a similarity in pixels, so the bulges hold while the whole arc stays inside;
        # an arc the new crop cuts is flattened to its sampled path and takes the per-point rule below
        sampled = wall_path.sampled_wall(w, ow, oh)
        if all(rc.inside(rc.move(p)) for p in sampled):
            w["polyline"] = [rc.move(p) for p in line]
            return True
        rc.flattened = True
        w.pop("bulges", None)
        line = w["polyline"] = [[round(p[0], 6), round(p[1], 6)] for p in sampled]
    if isinstance(line, list) and len(line) == 2 and all(_finite_point(p) for p in line):
        return _recrop_segment(w, line, wid, rc)
    if isinstance(line, list):
        return _recrop_polyline(w, line, wid, rc)
    return True


def _recrop_openings(openings: list[Any], rc: _Recrop) -> list[Any]:
    """The openings that stay: an opening of a dropped wall goes; on a cut wall t follows the cut, and one that falls off it goes."""
    kept = []
    for o in openings:
        wid = o.get("wall_id") if isinstance(o, dict) else None
        if isinstance(wid, str) and wid in rc.gone_walls:
            rc.dropped += 1
            continue
        if isinstance(wid, str) and wid in rc.cuts and _num(o.get("t")):
            u0, u1 = rc.cuts[wid]
            t = round((o["t"] - u0) / (u1 - u0), 6) + 0.0  # + 0.0: never a -0.0
            if not 0.0 <= t <= 1.0:
                rc.dropped += 1
                continue
            o["t"] = t
        kept.append(o)
    return kept


def _recrop_labels(labels: list[Any], rc: _Recrop) -> list[Any]:
    """The labels that stay (moved); a label outside the new crop goes, a malformed one stays as it is."""
    kept = []
    for lb in labels:
        if isinstance(lb, dict) and _finite_point(lb.get("position")):
            p = rc.move(lb["position"])
            if not rc.inside(p):
                rc.dropped += 1
                continue
            lb["position"] = rc.clamp(p)  # inside already: only turns a rounded -0.0 into 0.0
        kept.append(lb)
    return kept


def transform_crop(doc: Mapping[str, Any], old_crop: Mapping[str, Any] | None, new_crop: Mapping[str, Any] | None) -> dict[str, Any]:
    """A re-crop of the same page: every point goes through the old crop to the page and back through the new one
    (the anchors' realign uses the same maths).
    - A two-point wall is cut at the new crop's edges (Liang-Barsky) and its openings move with the cut,
      t' = (t - u0) / (u1 - u0): a crop map is affine, so ratios along a segment hold. A wall with nothing inside is
      dropped with its openings; an opening that falls off its cut wall (t' outside 0..1) is dropped. A wall cut very
      short stays: whether it and its openings still fit is prune_unfit's call, in the target's pixels and metres.
    - A polyline of three or more points keeps the per-point rule: dropped when every point is outside, else the
      points outside are clamped to the edge and its openings keep t (a recorded follow-up).
    - A curved wall (bulges) keeps its arcs when its whole sampled path stays inside the new crop (a crop is a
      similarity in pixels); otherwise it is flattened to that sampled path, loses its bulges and takes the rule above.
    - A label outside is dropped.
    A note says so when a point was clamped, another how many items were dropped (R-T7-2, reviews of 80249d1 and
    c6c35fc). A malformed polyline or position (wrong type, missing) is left exactly as it is rather than crashing the
    remap - it already failed validation and stays with the draft."""
    rc = _Recrop(old_crop, new_crop)
    out = copy.deepcopy(dict(doc))
    dims = out.get("dimensions") if isinstance(out.get("dimensions"), dict) else {}
    ow, oh = dims.get("width_px"), dims.get("height_px")
    can_sample = _num(ow) and ow > 0 and _num(oh) and oh > 0
    if isinstance(out.get("walls"), list):
        out["walls"] = [w for w in out["walls"] if _recrop_wall(w, rc, can_sample, ow, oh)]
    if (rc.gone_walls or rc.cuts) and isinstance(out.get("openings"), list):
        out["openings"] = _recrop_openings(out["openings"], rc)
    if isinstance(out.get("labels"), list):
        out["labels"] = _recrop_labels(out["labels"], rc)
    unc = out.setdefault("uncertainty", {"overall": 0.5, "notes": []})
    notes = list(unc.get("notes", []))
    if rc.clamped:
        notes.append(sysnote("geometry.moved_crop"))
    if rc.flattened:
        notes.append(sysnote("geometry.arc_to_polyline"))
    if rc.dropped:
        notes.append(_dropped_note(rc.dropped))
    unc["notes"] = notes
    return out


def _dropped_note(n: int) -> str:
    """The note a re-crop leaves when it drops items (walls, openings, labels); singular for one. I18N-SYSNOTES-2630: catalogue notes
    (smplwise/sysnote_text.py); the geometry document stores their Hebrew (see docs/changes/I18N-SYSNOTES-2630.md)."""
    return sysnote("geometry.dropped_one") if n == 1 else sysnote("geometry.dropped", count=n)


def prune_unfit(doc: Mapping[str, Any]) -> tuple[dict[str, Any], int]:
    """What a rebased document (its dimensions are the target's) cannot keep, judged in the target's pixels and metres
    by validate()'s own rules and tolerance: a wall under a pixel long (too_short) goes with its openings, and an
    opening whose span leaves its wall by more than 0.01 m (opening_outside_wall) goes, on two-point and longer walls
    alike. carry and copy_from run it after the rebase, so a re-crop drops what the publish would refuse (review of
    c6c35fc). Returns the pruned copy (the input is untouched) and how many items went, with the dropped note when any
    did. What validate() would not judge that way passes through: a non-dict entry, a polyline that is not at least two
    points inside the plan, an unknown wall, a malformed t or width, unusable dimensions."""
    out = copy.deepcopy(dict(doc))
    dims = out.get("dimensions")
    width = dims.get("width_px") if isinstance(dims, dict) else None
    height = dims.get("height_px") if isinstance(dims, dict) else None
    if not (_num(width) and width > 0 and _num(height) and height > 0):
        return out, 0
    scale, _ = effective_scale(out)
    dropped = 0
    gone: set[str] = set()
    length_m: dict[str, float] = {}
    if isinstance(out.get("walls"), list):
        walls = []
        for w in out["walls"]:
            line = w.get("polyline") if isinstance(w, dict) else None
            if isinstance(w, dict) and isinstance(w.get("id"), str) and isinstance(line, list) and len(line) >= 2 and all(_pt(p) for p in line):
                px = wall_length_px(w, width, height)
                if px < 1:
                    dropped += 1
                    gone.add(w["id"])
                    continue
                length_m[w["id"]] = px * scale
            walls.append(w)
        out["walls"] = walls
    if isinstance(out.get("openings"), list):
        openings = []
        for o in out["openings"]:
            wid = o.get("wall_id") if isinstance(o, dict) else None
            if isinstance(wid, str) and wid in gone:
                dropped += 1
                continue
            if isinstance(wid, str) and wid in length_m and _unit(o.get("t")) and _num(o.get("width_m")) and 0 < o["width_m"] <= 10:
                length, centre, half = length_m[wid], o["t"] * length_m[wid], o["width_m"] / 2
                if centre - half < -0.01 or centre + half > length + 0.01:
                    dropped += 1
                    continue
            openings.append(o)
        out["openings"] = openings
    if dropped:
        unc = out.setdefault("uncertainty", {"overall": 0.5, "notes": []})
        unc["notes"] = [*unc.get("notes", []), _dropped_note(dropped)]
    return out, dropped


# ---------------------------------------------------------------- normalization (phase 2)

def object_axis(obj: Mapping[str, Any], width: float, height: float, scale: float) -> list[list[float]]:
    """The depth axis of an object's footprint in normalized plan space: from its back edge to its front edge through
    the centre, along its rotation (0 = up, clockwise). A tribune's derived connector runs along it."""
    cx, cy = float(obj["position"][0]) * width, float(obj["position"][1]) * height
    theta = math.radians(float(obj.get("rotation_deg") or 0))
    dx, dy = math.sin(theta), -math.cos(theta)
    hd = float(obj["size"]["d_m"]) / scale / 2
    pts = [(cx - dx * hd, cy - dy * hd), (cx + dx * hd, cy + dy * hd)]
    return [[round(min(1.0, max(0.0, x / width)), 6) + 0.0, round(min(1.0, max(0.0, y / height)), 6) + 0.0] for x, y in pts]


def _derived_kind(item: Mapping[str, Any] | None, item_id: Any) -> str:
    if item is not None and item.get("shape") == "stepped":
        return "tribune"
    first = str(item_id or "").split(".", 1)[0]
    return first if first in CONNECTOR_KINDS else "stairs"


def normalize(doc: Mapping[str, Any], items: Mapping[str, Mapping[str, Any]]) -> dict[str, Any]:
    """What the server recomputes on every draft save and publish, from the document alone: each circuit's power
    (the members' params.power_w, else their item's default) and one derived connector per object that connects
    levels (a tribune, stairs, a ramp...: params.connects_levels names the other level). Derived connectors carry the
    object id and are regenerated every time, so the result is idempotent; manual connectors (by source, not merely
    by carrying an object_id or a cx- id) are kept. An object id too long to fit cx-<id> in 64 characters derives
    nothing (_check_objects flags it, id_too_long_for_connector); dimensions must be usable pixels (integers in
    1..100000, exactly what validate() requires) or nothing is derived. Malformed nested values (a list where a
    string id is expected, a non-numeric power_w) are skipped rather than raised: this runs on drafts that may not
    yet validate. Tags on walls, objects and rooms are stored as check_tags cleans them (trimmed, merged
    case-insensitively); a list check_tags refuses is left as it is for validate() to report."""
    out = copy.deepcopy(dict(doc))
    plan_studio6.normalize(out)  # document 2.2: material aliases -> ids, an empty walk_positions list dropped, headings folded
    for coll in ("walls", "objects", "rooms"):
        for it in out.get(coll) if isinstance(out.get(coll), list) else []:
            if isinstance(it, dict) and it.get("tags") is not None:
                cleaned, problem = check_tags(it["tags"])
                if problem is None:
                    it["tags"] = cleaned
    # curved walls: a wall whose bulges are all zero is straight - stored without the field, so straightening every
    # arc of a document brings it back to 2.0 byte for byte; a malformed list is left for validate() to report
    for it in out.get("walls") if isinstance(out.get("walls"), list) else []:
        if isinstance(it, dict) and isinstance(it.get("bulges"), list) and all(_num(b) and b == 0 for b in it["bulges"]):
            del it["bulges"]
    objects = out.get("objects")
    if not isinstance(objects, list):
        return out
    by_id = {o["id"]: o for o in objects if isinstance(o, dict) and isinstance(o.get("id"), str)}

    def _item_for(o: Mapping[str, Any]) -> Mapping[str, Any] | None:
        iid = o.get("item_id")
        return items.get(iid) if isinstance(iid, str) else None

    circuits = out.get("circuits")
    if isinstance(circuits, list):
        for c in circuits:
            if not isinstance(c, dict) or not isinstance(c.get("member_ids"), list):
                continue
            total = 0.0
            for mid in c["member_ids"]:
                if not isinstance(mid, str):
                    continue
                o = by_id.get(mid)
                if o is None:
                    continue
                params = o.get("params") if isinstance(o.get("params"), dict) else {}
                w = params.get("power_w")
                if not _num(w):
                    item = _item_for(o)
                    w = (item.get("params") or {}).get("power_w") if item else None
                if _num(w):
                    total += float(w)
            c["power_w"] = round(total, 3)
    dims = out.get("dimensions") if isinstance(out.get("dimensions"), dict) else {}
    width, height = dims.get("width_px"), dims.get("height_px")
    derived: dict[str, dict[str, Any]] = {}
    usable_dims = (isinstance(width, int) and not isinstance(width, bool) and 1 <= width <= 100000
                   and isinstance(height, int) and not isinstance(height, bool) and 1 <= height <= 100000)
    if usable_dims:
        scale, _ = effective_scale(out)
        for o in objects:
            if not isinstance(o, dict) or not isinstance(o.get("id"), str):
                continue
            params = o.get("params") if isinstance(o.get("params"), dict) else {}
            target = params.get("connects_levels")
            size = o.get("size")
            if not (isinstance(target, str) and target and target != o.get("level_id") and _finite_point(o.get("position")) and isinstance(size, dict)
                    and _num(size.get("d_m")) and _num(size.get("w_m")) and _num(o.get("rotation_deg", 0)) and len(o["id"]) <= MAX_DERIVED_OBJECT_ID_LEN):
                continue
            cid = DERIVED_PREFIX + o["id"]
            derived[cid] = {"id": cid, "kind": _derived_kind(_item_for(o), o.get("item_id")), "level_from": o.get("level_id"), "level_to": target, "floor_ids": [],
                            "polyline": object_axis(o, width, height, scale), "width_m": float(size["w_m"]), "label": None, "object_id": o["id"], "source": "auto", "external_ids": {}}
    connectors = out.get("connectors")
    if isinstance(connectors, list):
        kept = [c for c in connectors if not _is_derived_connector(c)]
        out["connectors"] = kept + [derived[k] for k in sorted(derived)]
    return out


def apply_anchor_positions(doc: Mapping[str, Any], anchors: Mapping[str, Mapping[str, Any]]) -> dict[str, Any]:
    """The body follows its anchor: an object whose anchor_ref names an anchor in `anchors` ("<type>:<id>" -> {x, y,
    rotation}) takes the anchor's position and rotation. The store runs it on every save and publish; the maps run
    it with the live positions they hold. An object whose anchor is missing keeps what it has (deleting an anchor
    un-binds its body through the anchor route). A malformed anchor value (not a mapping, x/y not both finite
    numbers) is ignored the same way; a malformed rotation (not a number, or NaN) leaves rotation_deg as it was -
    missing rotation still defaults to 0, same as before."""
    out = copy.deepcopy(dict(doc))
    objects = out.get("objects")
    if not isinstance(objects, list):
        return out
    for o in objects:
        ref = o.get("anchor_ref") if isinstance(o, dict) else None
        if not isinstance(ref, dict):
            continue
        a = anchors.get(f"{ref.get('resource_type')}:{ref.get('resource_id')}")
        if not isinstance(a, Mapping) or not (_num(a.get("x")) and _num(a.get("y"))):
            continue
        o["position"] = [round(float(a["x"]), 6), round(float(a["y"]), 6)]
        rot = a.get("rotation")
        if rot is None:
            o["rotation_deg"] = 0
        elif _num(rot):
            o["rotation_deg"] = round(float(rot), 3)
    return out


# ---------------------------------------------------------------- candidates (phase 3, T086)

CANDIDATE_PREFIXES = ("auto-", "imp-")
CANDIDATE_SOURCES = ("auto", "imported")
EDITABLE_FIELDS = {
    "walls": ("polyline", "bulges", "thickness_m", "kind", "height_m", "base_z_m", "level_id", "locked", "tags", "glazing"),
    "openings": ("t", "kind", "width_m", "height_m", "sill_m", "swing", "hinge", "wall_id", "anchor_ref"),
    # the object schema of _check_objects (the brief's pose / name / catalog_id / flip do not exist in it)
    "objects": ("position", "rotation_deg", "size", "z_m", "label", "item_id", "level_id", "params", "anchor_ref", "locked", "tags"),
}
CANDIDATE_COLLECTIONS = ("walls", "openings", "objects")


class CandidateError(ValueError):
    """An accept the merge cannot do: the route answers 422 with the code and the ids."""

    def __init__(self, code: str, user_message: str, ids: list[str] | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.user_message = user_message
        self.ids = ids or []


def _candidate_pool(candidates: Mapping[str, Any]) -> dict[str, tuple[str, dict[str, Any]]]:
    """Every candidate by id with its collection (a copy): each must carry a candidate id ("auto-" / "imp-") and source, once."""
    pool: dict[str, tuple[str, dict[str, Any]]] = {}
    for coll in CANDIDATE_COLLECTIONS:
        for item in candidates.get(coll) or []:
            if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not item["id"]:
                raise CandidateError("candidate_shape", "מועמד ללא מזהה.")
            if not item["id"].startswith(CANDIDATE_PREFIXES) or item.get("source") not in CANDIDATE_SOURCES:
                raise CandidateError("candidate_source", "מועמד חייב להיות אוטומטי או מיובא, עם מזהה מועמד.", [item["id"]])
            if item["id"] in pool:
                raise CandidateError("duplicate_candidate", "אותו מועמד נשלח פעמיים.", [item["id"]])
            pool[item["id"]] = (coll, copy.deepcopy(item))
    return pool


def _apply_edits(chosen: dict[str, tuple[str, dict[str, Any]]], edits: Mapping[str, Any] | None) -> None:
    """The edits of the accepted candidates, editable fields only (never id, source or confidence)."""
    for cid, patch in (edits or {}).items():
        if cid in chosen and isinstance(patch, dict):
            coll, item = chosen[cid]
            for key in EDITABLE_FIELDS[coll]:
                if key in patch:
                    item[key] = patch[key]
            # a curved candidate whose corners an edit replaced (another count) without new bulges is taken straight
            if coll == "walls" and "polyline" in patch and "bulges" not in patch and isinstance(item.get("bulges"), list) \
                    and isinstance(item.get("polyline"), list) and len(item["bulges"]) != max(0, len(item["polyline"]) - 1):
                del item["bulges"]


def _replace_auto(out: dict[str, Any], chosen: dict[str, tuple[str, dict[str, Any]]]) -> tuple[int, int]:
    """replace_auto: the draft's items of the accepted candidates' sources go (in place); returns (removed, removed_manual_openings)."""
    removed = 0
    removed_manual_openings = 0
    # the draft's items of the accepted candidates' sources go; a locked item (user-protected) stays, and so do the
    # openings of a locked wall (openings carry no lock of their own)
    sources = {item.get("source") for _c, item in chosen.values()}

    def _replaced(item: Any) -> bool:
        return isinstance(item, dict) and item.get("source") in sources and item.get("locked") is not True

    gone = {w.get("id") for w in out["walls"] if _replaced(w) and isinstance(w.get("id"), str)}
    kept_walls = {w.get("id") for w in out["walls"] if isinstance(w, dict) and not _replaced(w) and isinstance(w.get("id"), str)}
    for coll in ("walls", "objects"):
        before = len(out[coll])
        out[coll] = [i for i in out[coll] if not _replaced(i)]
        removed += before - len(out[coll])
    openings = []
    for o in out["openings"]:
        host = o.get("wall_id") if isinstance(o, dict) else None
        if _replaced(o) and not (isinstance(host, str) and host in kept_walls):
            removed += 1
        elif isinstance(host, str) and host in gone:  # an opening of another source goes with its removed wall, as the editor's remove does
            removed_manual_openings += 1
        else:
            openings.append(o)
    out["openings"] = openings
    return removed, removed_manual_openings


def _append_chosen(out: dict[str, Any], chosen: dict[str, tuple[str, dict[str, Any]]], new_id_fn: Any) -> tuple[dict[str, int], int]:
    """The accepted candidates appended to the draft (in place): an accepted opening needs its wall accepted or still in the draft; an
    accepted id that already exists in the draft is re-issued and the openings pointing to it follow. Returns the counts and how many
    ids were re-issued."""
    existing = {item["id"] for coll in COLLECTIONS for item in out.get(coll) or [] if isinstance(item, dict) and isinstance(item.get("id"), str)}
    accepted_walls = {i for i, (coll, _item) in chosen.items() if coll == "walls"}
    orphans = [i for i, (coll, item) in chosen.items() if coll == "openings" and item.get("wall_id") not in accepted_walls and item.get("wall_id") not in existing]
    if orphans:
        raise CandidateError("orphan_opening", "פתח שאושר בלי הקיר שלו.", orphans)
    remap = {cid: new_id_fn() for cid in chosen if cid in existing}
    counts = {"walls": 0, "openings": 0, "objects": 0}
    for cid, (coll, item) in chosen.items():
        item["id"] = remap.get(cid, cid)
        if coll == "openings" and item.get("wall_id") in remap:
            item["wall_id"] = remap[item["wall_id"]]
        out[coll].append(item)
        counts[coll] += 1
    return counts, len(remap)


def merge_candidates(doc: Mapping[str, Any], candidates: Mapping[str, Any], accepted: list[str], edits: Mapping[str, Any] | None, replace_auto: bool,
                     new_id_fn: Any = new_id) -> tuple[dict[str, Any], dict[str, Any]]:
    """The accepted candidates merged into a copy of the draft (design 9.5): every candidate must carry a candidate id
    ("auto-" / "imp-") and source; edits touch the editable fields only (never id, source or confidence); an accepted
    opening's wall_id must be a string; with replace_auto the draft's unlocked items of the candidates' sources go first
    (a removed wall takes its other openings with it, counted apart as removed_manual_openings; a locked wall keeps its
    openings); an accepted opening needs its wall accepted or still in the draft; an accepted id that already exists in
    the draft is re-issued and the openings pointing to it follow. Returns the merged document and the counts."""
    pool = _candidate_pool(candidates)
    unknown = [i for i in accepted if i not in pool]
    if unknown:
        raise CandidateError("unknown_candidate", "מועמד שאושר לא נמצא בין המועמדים שנשלחו.", unknown)
    chosen = {i: pool[i] for i in dict.fromkeys(accepted)}
    _apply_edits(chosen, edits)
    bad_hosts = [i for i, (coll, item) in chosen.items() if coll == "openings" and not isinstance(item.get("wall_id"), str)]
    if bad_hosts:  # a list or a dict here would be unhashable below (review of ac60773)
        raise CandidateError("candidate_shape", "לפתח חייב להיות מזהה קיר מסוג טקסט.", bad_hosts)
    out = copy.deepcopy(dict(doc))
    for coll in CANDIDATE_COLLECTIONS:
        if not isinstance(out.get(coll), list):
            out[coll] = []
    removed, removed_manual_openings = _replace_auto(out, chosen) if replace_auto else (0, 0)
    counts, reided = _append_chosen(out, chosen, new_id_fn)
    return out, {"accepted": counts, "removed_auto": removed, "removed_manual_openings": removed_manual_openings, "reided": reided}
