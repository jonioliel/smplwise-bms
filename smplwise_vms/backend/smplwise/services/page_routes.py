"""PAGE-ACCESS-2770: which pages an API route serves, and which pages use a permission. Pure - two JSON files, no database.

* `page_catalogue.json`: every page of the product (the same list as frontend/src/page-access/model.ts `pageAreas()`; a frontend unit
  test compares them), the permissions a page asks for (`needs`: any one of them; `also_needs`: all of them as well;
  `installation_only`: they count at the installation scope) and the permissions of the actions it offers (`uses`).
* `page_routes.json`: a rule for every API route - the pages it serves, or `common` with the reason. The longest path prefix wins,
  `{x}` stands for one segment, and at the same length a rule with `methods` is read before one without.

`rule_for` runs on every request of a person whose pages are limited (services/page_access.enforce). It judges the very path the
router matched: the scope's decoded path below the mount prefix. A path that is not in canonical form, or that no rule names, has no
rule (None) - the caller refuses it (fail closed). docs/changes/PAGE-ACCESS-2770-ROUTES.md: how to add a page or a route."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path

API_PREFIX = "/api/v1"
_PKG = Path(__file__).resolve().parents[1]
CATALOGUE_FILE = _PKG / "page_catalogue.json"
ROUTES_FILE = _PKG / "page_routes.json"
RECORDINGS_TAG = "recordings"


@dataclass(frozen=True)
class Rule:
    common: bool
    pages: tuple[str, ...]


@dataclass(frozen=True)
class Entry:
    """One rule as it is written in page_routes.json."""
    path: str
    methods: tuple[str, ...]  # () = every method
    rule: Rule
    reason: str = ""  # of a `common` rule


@dataclass(frozen=True)
class Page:
    href: str
    also: tuple[str, ...]
    area: str
    tags: tuple[str, ...]
    needs: tuple[str, ...]
    also_needs: tuple[str, ...]
    installation_only: bool
    uses: tuple[str, ...]


@dataclass(frozen=True)
class Catalogue:
    pages: dict[str, Page]
    owners: dict[str, frozenset[str]]  # permission -> the pages that ask for it or offer an action of it
    recordings: frozenset[str]
    unowned: dict[str, str]  # permission -> why no page owns it (never withdrawn by a page choice)
    _canonical: dict[str, str] = field(repr=False, default_factory=dict)

    def canonical(self, href: str) -> str | None:
        """The page's own address for any of its addresses; None: not a page."""
        return self._canonical.get(href)


# ---------------------------------------------------------------- loading (once per process)

@cache
def catalogue() -> Catalogue:
    doc = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    pages: dict[str, Page] = {}
    canonical: dict[str, str] = {}
    owners: dict[str, set[str]] = {}
    for p in doc["pages"]:
        page = Page(href=p["href"], also=tuple(p["also"]), area=p["area"], tags=tuple(p["tags"]), needs=tuple(p["needs"]), also_needs=tuple(p.get("also_needs", ())),
                    installation_only=bool(p["installation_only"]), uses=tuple(p["uses"]))
        for href in (page.href, *page.also):
            if href in canonical:
                raise ValueError(f"page_catalogue.json: {href} stands twice")
            canonical[href] = page.href
        pages[page.href] = page
        for permission in (*page.needs, *page.also_needs, *page.uses):
            owners.setdefault(permission, set()).add(page.href)
    return Catalogue(pages=pages, owners={k: frozenset(v) for k, v in owners.items()}, recordings=frozenset(h for h, p in pages.items() if RECORDINGS_TAG in p.tags),
                     unowned=dict(doc["unowned"]), _canonical=canonical)


class _Node:
    __slots__ = ("kids", "param", "by_method", "any")

    def __init__(self) -> None:
        self.kids: dict[str, _Node] = {}
        self.param: _Node | None = None
        self.by_method: dict[str, Entry] = {}
        self.any: Entry | None = None


@cache
def entries() -> tuple[Entry, ...]:
    """The rules in the order of the file."""
    known = catalogue().pages
    out = []
    for r in json.loads(ROUTES_FILE.read_text(encoding="utf-8"))["rules"]:
        pages, reason = tuple(r.get("pages", ())), str(r.get("common", ""))
        if bool(pages) == bool(reason):
            raise ValueError(f"page_routes.json {r['path']}: exactly one of `pages` / `common`")
        unknown = [h for h in pages if h not in known]
        if unknown:
            raise ValueError(f"page_routes.json {r['path']}: not a page of page_catalogue.json: {unknown}")
        out.append(Entry(path=r["path"], methods=tuple(m.upper() for m in r.get("methods", ())), rule=Rule(common=bool(reason), pages=pages), reason=reason))
    return tuple(out)


@cache
def _tree() -> _Node:
    root = _Node()
    for e in entries():
        node = root
        for seg in e.path.strip("/").split("/"):
            if seg.startswith("{"):
                if node.param is None:
                    node.param = _Node()
                node = node.param
            else:
                node = node.kids.setdefault(seg, _Node())
        for m in e.methods:
            if m in node.by_method:
                raise ValueError(f"page_routes.json: two rules for {m} {e.path}")
            node.by_method[m] = e
        if not e.methods:
            if node.any is not None:
                raise ValueError(f"page_routes.json: two rules for {e.path}")
            node.any = e
    return root


# ---------------------------------------------------------------- the lookup

def api_route_of(path: str, root_path: str = "") -> str | None:
    """The route below /api/v1, or None when the path is not a canonical API route. The same normalisation as the presence and home
    gates (services/presence.api_route_of), written here so that this module needs no database; a test compares the two."""
    p = path or ""
    rp = (root_path or "").rstrip("/")
    if rp and (p == rp or p.startswith(rp + "/")):
        p = p[len(rp):]
    if not p.startswith(API_PREFIX + "/"):
        return None
    rest = p[len(API_PREFIX):]
    if "\\" in rest or "//" in rest or "\x00" in rest:
        return None
    if "." in rest and any(s in (".", "..") for s in rest.split("/")):
        return None
    return rest


def is_api(path: str, root_path: str = "") -> bool:
    """Whether the path lies under the API, in canonical form or not. A path that does and has no rule is refused to a limited person;
    a path that does not (the page itself, an asset, /healthz) is not judged by the pages."""
    p = path or ""
    rp = (root_path or "").rstrip("/")
    if rp and (p == rp or p.startswith(rp + "/")):
        p = p[len(rp):]
    return p == API_PREFIX or p.startswith(API_PREFIX + "/")


def _deepest(node: _Node, segs: list[str], i: int, method: str) -> tuple[int, Entry] | None:
    best = None
    if i < len(segs):
        kid = node.kids.get(segs[i])
        if kid is not None:
            best = _deepest(kid, segs, i + 1, method)
        if node.param is not None and segs[i]:
            other = _deepest(node.param, segs, i + 1, method)
            if other is not None and (best is None or other[0] > best[0]):  # at the same length the written segment wins over `{x}`
                best = other
    if best is not None:
        return best
    own = node.by_method.get(method) or node.any
    return None if own is None else (i, own)


def entry_for(path: str, root_path: str = "", method: str = "GET") -> Entry | None:
    """The rule that decides the path, as it is written (its path and reason, for the audit and the tests)."""
    rest = api_route_of(path, root_path)
    if rest is None:
        return None
    segs = rest[1:].split("/")
    if len(segs) > 1 and not segs[-1]:
        segs.pop()  # the router answers `/x/` as `/x`
    m = (method or "GET").upper()
    found = _deepest(_tree(), segs, 0, "GET" if m == "HEAD" else m)
    return None if found is None else found[1]


def rule_for(path: str, root_path: str = "", method: str = "GET") -> Rule | None:
    """The rule of the route, or None: not an API route, or not mapped (`is_api` tells the two apart)."""
    e = entry_for(path, root_path, method)
    return None if e is None else e.rule
