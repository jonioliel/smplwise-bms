"""COOKIE-HOST-PREFIX-PUBLIC-2740 (docs/security/COOKIE_PREFIX_DESIGN.md, option C): the two cookies of the public pages move from
`__Secure-` to `__Host-` (Secure, Path=/, no Domain), so a sibling hostname of the same site can neither plant nor shadow them.

- The residents' gate: `__Host-arx_res` (was `__Secure-arx_res` at `/<gate prefix>/api/session`).
- The vendor portal: `__Host-arx_vp` (was `__Secure-arx_vp` at `/<tickets prefix>/api/portal`).
- The operator's cookies (`__Secure-arx_session`, `__Secure-arx_pending`) do not change.

The move signs nobody out: the new name is read first, then the legacy one (by NAME, never by the order in the header; two pairs of
one name are never believed). An answer to a request that carried the legacy name sets the new cookie (the same session, its remaining
lifetime) and expires the legacy one with Max-Age=0 at exactly its old path. Sign-out / logout expires both, each at its own path.

Risk R1 of the design: every cookie name the server sets must be in the list the remote channel's cross-site rule reads
(`remote_channel.SESSION_COOKIES`), or a request carrying only that cookie skips the rule. The scan below reads every place in the
server's source that sets a cookie and fails for a name missing from the list.

Every hostname here is invented (`example.test`); every number is in the invented 050-000-xxxx block."""
from __future__ import annotations

import ast
import asyncio
import dataclasses
import re
import time
from pathlib import Path

import pytest

from test_tickets_s5b_channel import env  # noqa: F401 - the slice 5b environment (fake ha-whatsapp, mapped account, WhatsApp on)
from test_tickets_vendor_portal import assigned, code_of, portal_on, public, start, uniform_404
from tenants_gate_world import PHONE_A, PHONE_B, PREFIX, build_gate, crid
from tickets_s4_world import PHONE_A as VENDOR_PHONE, Clock

GATE = "__Host-arx_res"
GATE_LEGACY = "__Secure-arx_res"
PORTAL = "__Host-arx_vp"
PORTAL_LEGACY = "__Secure-arx_vp"
# every cookie name the server sets after this row: the operator's four (unchanged) and the public pages' four (new + legacy)
EXPECTED_NAMES = ("__Secure-arx_session", "arx_session", "__Secure-arx_pending", "arx_pending", GATE, GATE_LEGACY, PORTAL, PORTAL_LEGACY)
SRC = Path(__file__).resolve().parents[1] / "smplwise"
ROOT = Path(__file__).resolve().parents[3]
SESSION = f"/{PREFIX}/api/session"


def set_cookies(r) -> dict[str, dict[str, str]]:
    """The answer's Set-Cookie lines by cookie name: {"value": ..., <attribute in lower case>: <its value or "">}."""
    out: dict[str, dict[str, str]] = {}
    for line in r.headers.get_list("set-cookie"):
        parts = [p.strip() for p in line.split(";")]
        name, _, value = parts[0].partition("=")
        assert name not in out, f"{name} set twice in one answer"
        attrs = {"value": value}
        for p in parts[1:]:
            k, _, v = p.partition("=")
            attrs[k.lower()] = v
        out[name] = attrs
    return out


def host_cookie_shape(c: dict[str, str]) -> None:
    """What a browser requires of a `__Host-` cookie (else it drops it silently, design R7)."""
    assert c["path"] == "/" and "secure" in c and "domain" not in c, c
    assert "httponly" in c and c["samesite"].lower() == "strict", c


# ================================================================ the residents' gate


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def browser(g, phone: str = PHONE_A):
    """A paired browser: (client with an EMPTY jar - each test sends its cookie itself, the cookie name the pairing set, the credential,
    the device id)."""
    cl = g.public()
    g.clock.advance(61)
    r = g.start(phone, cl)
    assert r.status_code == 200, r.text
    v = g.verify(r.json()["attempt"], g.code_for(phone), cl)
    assert v.status_code == 200, v.text
    sc = set_cookies(v)
    name = GATE if GATE in sc else GATE_LEGACY
    cl.cookies.clear()
    return cl, name, sc[name]["value"], v.json()["device_id"], sc


def test_gate_pairing_sets_the_host_prefixed_cookie_at_the_root(g):
    *_, sc = browser(g)
    assert set(sc) == {GATE}, sc
    host_cookie_shape(sc[GATE])
    assert int(sc[GATE]["max-age"]) > 0


def test_gate_legacy_cookie_moves_to_the_new_name_and_the_resident_stays_signed_in(g):
    cl, _name, value, device, _ = browser(g)
    r = cl.post(SESSION, json={}, headers={"cookie": f"{GATE_LEGACY}={value}"})
    assert r.status_code == 200, r.text  # an existing browser keeps working: no new pairing
    assert r.json()["device_id"] == device and r.json()["session"]
    sc = set_cookies(r)
    assert set(sc) == {GATE, GATE_LEGACY}, sc
    new, old = sc[GATE], sc[GATE_LEGACY]
    host_cookie_shape(new)
    assert new["value"] and int(new["max-age"]) > 0
    # the legacy cookie ends where it lives: Max-Age=0 at EXACTLY its old path (another path would leave it in place)
    assert old["value"] == "" and old["max-age"] == "0" and old["path"] == SESSION, old
    assert "secure" in old and "httponly" in old and old["samesite"].lower() == "strict" and "domain" not in old
    # the next visit carries the new name only: it works, and nothing more moves
    again = cl.post(SESSION, json={}, headers={"cookie": f"{GATE}={new['value']}"})
    assert again.status_code == 200 and again.json()["device_id"] == device, again.text
    assert set(set_cookies(again)) == {GATE}


@pytest.mark.parametrize("new_first", [True, False])
def test_gate_both_names_the_new_one_wins_by_name_and_the_legacy_one_is_expired(g, new_first):
    cl, _, a, device_a, _ = browser(g, PHONE_A)
    _, _, b, device_b, _ = browser(g, PHONE_B)
    assert device_a != device_b
    pair = [f"{GATE}={a}", f"{GATE_LEGACY}={b}"]
    r = cl.post(SESSION, json={}, headers={"cookie": "; ".join(pair if new_first else pair[::-1])})
    assert r.status_code == 200 and r.json()["device_id"] == device_a, r.text
    sc = set_cookies(r)
    assert sc[GATE_LEGACY]["max-age"] == "0" and sc[GATE_LEGACY]["path"] == SESSION, sc


def test_gate_two_cookies_of_one_name_are_never_believed(g):
    cl, _, value, _, _ = browser(g)
    for header in (f"{GATE}={value}; {GATE}={value}", f"{GATE_LEGACY}={value}; {GATE_LEGACY}={value}",
                   f"{GATE}={value}; {GATE}=x; {GATE_LEGACY}={value}"):
        r = cl.post(SESSION, json={}, headers={"cookie": header})
        assert r.status_code == 401 and r.json()["code"] == "credential_invalid", (header, r.text)
        assert "set-cookie" not in r.headers


def test_gate_signout_expires_both_names_each_at_its_own_path(g):
    cl, name, value, _, _ = browser(g)
    s = cl.post(SESSION, json={}, headers={"cookie": f"{name}={value}"})
    assert s.status_code == 200, s.text
    cl.cookies.clear()
    r = cl.post(f"/{PREFIX}/api/signout", json={"client_request_id": crid()}, headers={"x-gate-session": s.json()["session"]})
    assert r.status_code == 200, r.text
    sc = set_cookies(r)
    assert set(sc) == {GATE, GATE_LEGACY}, sc
    assert sc[GATE]["value"] == "" and sc[GATE]["max-age"] == "0" and sc[GATE]["path"] == "/"
    assert sc[GATE_LEGACY]["value"] == "" and sc[GATE_LEGACY]["max-age"] == "0" and sc[GATE_LEGACY]["path"] == SESSION


def test_gate_cookie_at_the_root_reaches_other_routes_and_opens_nothing_there(g):
    """With Path=/ the browser sends the cookie to every route of the hostname. A session route still needs X-Gate-Session (the cookie
    is not a session), a read of the building sets nothing, and only the exchange and the sign-out ever read it."""
    cl, _, value, _, _ = browser(g)
    for name in (GATE, GATE_LEGACY):
        me = cl.get(f"/{PREFIX}/api/me", headers={"cookie": f"{name}={value}"})
        assert me.status_code == 401 and me.json()["code"] == "session_required", me.text
        b = cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link(), "cookie": f"{name}={value}"})
        assert b.status_code == 200 and "set-cookie" not in b.headers


# ================================================================ the vendor portal


def portal_session(env, clock: Clock | None = None):
    """A signed-in vendor: (client with an EMPTY jar, the cookie name verify set, the session value, the verify answer's cookies)."""
    portal_on(env)
    assigned(env)
    c, _ = public(env, clock)
    assert start(c).status_code == 202
    r = c.post("/t/api/portal/verify", json={"phone": VENDOR_PHONE, "code": code_of(env)})
    assert r.status_code == 200, r.text
    c.cookies.clear()
    sc = set_cookies(r)
    name = PORTAL if PORTAL in sc else PORTAL_LEGACY
    return c, name, sc[name]["value"], sc


def test_portal_verify_sets_the_host_prefixed_cookie_at_the_root(env):
    *_, sc = portal_session(env)
    assert set(sc) == {PORTAL}, sc
    host_cookie_shape(sc[PORTAL])
    assert sc[PORTAL]["max-age"] == "1800"


def test_portal_legacy_cookie_keeps_the_session_and_moves_it_with_its_remaining_lifetime(env):
    clock = Clock(time.time())
    c, _, value, _ = portal_session(env, clock)
    clock.advance(600)  # ten of the session's thirty minutes are gone; the move never extends it
    r = c.get("/t/api/portal/items", headers={"cookie": f"{PORTAL_LEGACY}={value}"})
    assert r.status_code == 200, r.text  # still signed in
    sc = set_cookies(r)
    assert set(sc) == {PORTAL, PORTAL_LEGACY}, sc
    new, old = sc[PORTAL], sc[PORTAL_LEGACY]
    host_cookie_shape(new)
    assert new["value"] == value, "the same session under the new name, never a new one"
    assert 1190 <= int(new["max-age"]) <= 1200, new
    assert old["value"] == "" and old["max-age"] == "0" and old["path"] == "/t/api/portal", old
    assert "secure" in old and "httponly" in old and old["samesite"].lower() == "strict" and "domain" not in old
    again = c.get("/t/api/portal/items", headers={"cookie": f"{PORTAL}={value}"})
    assert again.status_code == 200 and "set-cookie" not in again.headers


@pytest.mark.parametrize("new_first", [True, False])
def test_portal_both_names_the_new_one_wins_by_name(env, new_first):
    c, _, value, _ = portal_session(env)
    tampered = value[:-1] + ("A" if value[-1] != "A" else "B")

    def both(new: str, legacy: str) -> str:
        pair = [f"{PORTAL}={new}", f"{PORTAL_LEGACY}={legacy}"]
        return "; ".join(pair if new_first else pair[::-1])

    r = c.get("/t/api/portal/items", headers={"cookie": both(value, tampered)})
    assert r.status_code == 200, r.text
    sc = set_cookies(r)
    assert set(sc) == {PORTAL_LEGACY} and sc[PORTAL_LEGACY]["max-age"] == "0", sc  # the new one is already right: only the legacy ends
    bad = c.get("/t/api/portal/items", headers={"cookie": both(tampered, value)})
    uniform_404(bad)  # the new name wins even when it is wrong: a planted legacy cookie never takes over
    assert "set-cookie" not in bad.headers


def test_portal_legacy_cookie_of_a_dead_session_is_the_uniform_404_and_sets_nothing(env):
    c, _, value, _ = portal_session(env)
    assert c.post("/t/api/portal/logout", json={}, headers={"cookie": f"{PORTAL}={value}"}).status_code == 200
    r = c.get("/t/api/portal/items", headers={"cookie": f"{PORTAL_LEGACY}={value}"})
    uniform_404(r)
    assert "set-cookie" not in r.headers


def test_portal_logout_expires_both_names_each_at_its_own_path(env):
    c, name, value, _ = portal_session(env)
    r = c.post("/t/api/portal/logout", json={}, headers={"cookie": f"{name}={value}"})
    assert r.status_code == 200, r.text
    sc = set_cookies(r)
    assert set(sc) == {PORTAL, PORTAL_LEGACY}, sc
    assert sc[PORTAL]["value"] == "" and sc[PORTAL]["max-age"] == "0" and sc[PORTAL]["path"] == "/"
    assert sc[PORTAL_LEGACY]["value"] == "" and sc[PORTAL_LEGACY]["max-age"] == "0" and sc[PORTAL_LEGACY]["path"] == "/t/api/portal"


def test_portal_cookie_moves_only_on_the_portal_session_routes(env):
    """The move is the edge's, on the portal's own session routes: a link-token route, `start` and `config` set nothing for a request
    carrying the legacy cookie, and the tickets pages never receive the header."""
    c, _, value, _ = portal_session(env)
    t = assigned(env, title="נזילה בלובי")
    token = env.s4.token_of(t["id"])
    legacy = {"cookie": f"{PORTAL_LEGACY}={value}"}
    r = c.get("/t/api/ticket", headers={"x-ticket-token": token, **legacy})
    assert r.status_code == 200 and "set-cookie" not in r.headers
    assert "set-cookie" not in c.get("/t/api/portal/config", headers=legacy).headers
    assert "set-cookie" not in c.post("/t/api/portal/start", json={"phone": VENDOR_PHONE}, headers=legacy).headers


# ================================================================ R1: every cookie name the server sets is in the cross-site list


class Unresolved(Exception):
    pass


@dataclasses.dataclass
class Mod:
    name: str
    label: str
    tree: ast.Module
    is_pkg: bool
    consts: dict[str, list[ast.expr]]
    funcs: dict[str, list[ast.AST]]
    aliases: dict[str, tuple[str, str | None]]
    parent_fn: dict[int, ast.AST]
    parents: dict[int, ast.AST]
    calls: list[ast.Call]


_FN = (ast.FunctionDef, ast.AsyncFunctionDef)
_ATTRS = {"max-age", "path", "domain", "expires", "samesite", "secure", "httponly"}


def _module(name: str, label: str, text: str, is_pkg: bool = False) -> Mod:
    tree = ast.parse(text)
    m = Mod(name, label, tree, is_pkg, {}, {}, {}, {}, {}, [])
    for st in tree.body:
        if isinstance(st, ast.Assign) and len(st.targets) == 1 and isinstance(st.targets[0], ast.Name):
            m.consts.setdefault(st.targets[0].id, []).append(st.value)
        elif isinstance(st, ast.AnnAssign) and isinstance(st.target, ast.Name) and st.value is not None:
            m.consts.setdefault(st.target.id, []).append(st.value)

    def visit(node: ast.AST, fn: ast.AST | None) -> None:
        for child in ast.iter_child_nodes(node):
            m.parents[id(child)] = node
            if fn is not None:
                m.parent_fn[id(child)] = fn
            if isinstance(child, _FN):
                m.funcs.setdefault(child.name, []).append(child)
                visit(child, child)
            else:
                visit(child, fn)

    visit(tree, None)
    package = name if is_pkg else name.rpartition(".")[0]
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            m.calls.append(node)
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                parts = package.split(".")
                base = ".".join(parts[: len(parts) - (node.level - 1)])
                base = f"{base}.{node.module}" if node.module else base
            else:
                base = node.module or ""
            for a in node.names:
                m.aliases[a.asname or a.name] = (base, a.name)
        elif isinstance(node, ast.Import):
            for a in node.names:
                m.aliases[a.asname or a.name.split(".")[0]] = (a.name if a.asname else a.name.split(".")[0], None)
    return m


class Index:
    """Module name -> Mod, each module parsed on first use (the server has well over a thousand modules; parsing them all costs
    minutes and about a gigabyte). `having(...)` yields only the modules whose source spells one of the needles: a sound prefilter,
    because a module can neither call a function nor write `set_cookie` / `HttpOnly` / `Set-Cookie` without spelling it (an aliased
    import still spells the original name)."""

    def __init__(self, sources: dict[str, tuple[str, str, bool]]) -> None:
        self._sources = sources
        self._mods: dict[str, Mod] = {}

    def __contains__(self, name: object) -> bool:
        return name in self._sources

    def __getitem__(self, name: str) -> Mod:
        if name not in self._mods:
            label, text, is_pkg = self._sources[name]
            self._mods[name] = _module(name, label, text, is_pkg)
        return self._mods[name]

    def get(self, name: str) -> Mod | None:
        return self[name] if name in self._sources else None

    def having(self, *needles: str, fold: bool = False):
        for name, (_label, text, _pkg) in self._sources.items():
            hay = text.lower() if fold else text
            if any(n in hay for n in needles):
                yield self[name]


def index_sources(sources: dict[str, tuple[str, str, bool]]) -> Index:
    return Index(sources)


def index_backend() -> Index:
    sources: dict[str, tuple[str, str, bool]] = {}
    for path in sorted(SRC.rglob("*.py")):
        rel = path.relative_to(SRC.parent)
        parts = list(rel.with_suffix("").parts)
        is_pkg = parts[-1] == "__init__"
        if is_pkg:
            parts = parts[:-1]
        sources[".".join(parts)] = (rel.as_posix(), path.read_text(encoding="utf-8"), is_pkg)
    return index_sources(sources)


def _module_of(ix: Index, m: Mod, alias: str) -> Mod | None:
    target = m.aliases.get(alias)
    if target is None:
        return None
    base, attr = target
    full = base if attr is None else f"{base}.{attr}"
    return ix.get(full)


def _callee(ix: Index, m: Mod, func: ast.expr) -> tuple[Mod, ast.AST] | None:
    if isinstance(func, ast.Name):
        if func.id in m.funcs:
            return m, m.funcs[func.id][0]
        target = m.aliases.get(func.id)
        if target and target[1] and target[0] in ix and target[1] in ix[target[0]].funcs:
            return ix[target[0]], ix[target[0]].funcs[target[1]][0]
    elif isinstance(func, ast.Attribute) and isinstance(func.value, ast.Name):
        mod = _module_of(ix, m, func.value.id)
        if mod is not None and func.attr in mod.funcs:
            return mod, mod.funcs[func.attr][0]
    return None


def _own(m: Mod, fn: ast.AST, node: ast.AST) -> bool:
    return m.parent_fn.get(id(node)) is fn


def _attr_values(ix: Index, mod: Mod, attr: str, depth: int) -> set[str]:
    if attr in mod.consts:
        return set().union(*(values(ix, mod, e, None, depth + 1) for e in mod.consts[attr]))
    target = mod.aliases.get(attr)
    if target and target[1] and target[0] in ix:  # a re-exported name
        return _attr_values(ix, ix[target[0]], target[1], depth + 1)
    raise Unresolved(f"{mod.label}: {attr}")


def _param_values(ix: Index, m: Mod, fn: ast.AST, pname: str, depth: int) -> set[str]:
    positional = [a.arg for a in fn.args.posonlyargs + fn.args.args]
    found: set[str] = set()
    sites = 0
    for cm in ix.having(fn.name):  # a call site spells the function's name
        for call in cm.calls:
            hit = _callee(ix, cm, call.func)
            if hit is None or hit[1] is not fn:
                continue
            sites += 1
            arg = next((k.value for k in call.keywords if k.arg == pname), None)
            if arg is None and pname in positional and positional.index(pname) < len(call.args):
                arg = call.args[positional.index(pname)]
            if arg is None:
                raise Unresolved(f"{cm.label}:{call.lineno}: {fn.name}() without {pname}")
            found |= values(ix, cm, arg, cm.parent_fn.get(id(call)), depth + 1)
    if not sites:
        raise Unresolved(f"{m.label}: {fn.name}({pname}) is never called")
    return found


def _name_values(ix: Index, m: Mod, name: str, fn: ast.AST | None, depth: int) -> set[str]:
    f = fn
    while f is not None:
        if name in [a.arg for a in f.args.posonlyargs + f.args.args + f.args.kwonlyargs]:
            return _param_values(ix, m, f, name, depth)
        local: list[ast.expr] = []
        for node in ast.walk(f):
            if not _own(m, f, node):
                continue
            if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in node.targets):
                local.append(node.value)
            elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) and node.target.id == name and node.value:
                local.append(node.value)
            elif isinstance(node, (ast.For, ast.AsyncFor)) and isinstance(node.target, ast.Name) and node.target.id == name:
                local.append(node.iter)
        if local:
            return set().union(*(values(ix, m, e, f, depth + 1) for e in local))
        f = m.parent_fn.get(id(f))
    if name in m.consts:
        return set().union(*(values(ix, m, e, None, depth + 1) for e in m.consts[name]))
    target = m.aliases.get(name)
    if target and target[1] and target[0] in ix:
        return _attr_values(ix, ix[target[0]], target[1], depth + 1)
    raise Unresolved(f"{m.label}: {name}")


def values(ix: Index, m: Mod, expr: ast.expr | None, fn: ast.AST | None, depth: int = 0) -> set[str]:
    """Every string `expr` can be, by following constants, imports, locals, loops, parameters (through every call site) and the return
    values of the functions it calls; anything else is Unresolved (the scan then fails: a cookie name must stay traceable)."""
    if depth > 24 or expr is None:
        raise Unresolved(f"{m.label}: {'too deep' if expr is not None else 'no name'}")
    if isinstance(expr, ast.Constant) and isinstance(expr.value, str):
        return {expr.value}
    if isinstance(expr, ast.IfExp):
        return values(ix, m, expr.body, fn, depth + 1) | values(ix, m, expr.orelse, fn, depth + 1)
    if isinstance(expr, (ast.Tuple, ast.List, ast.Set)):
        return set().union(*(values(ix, m, e, fn, depth + 1) for e in expr.elts))
    if isinstance(expr, ast.Name):
        return _name_values(ix, m, expr.id, fn, depth + 1)
    if isinstance(expr, ast.Attribute) and isinstance(expr.value, ast.Name):
        mod = _module_of(ix, m, expr.value.id)
        if mod is not None:
            return _attr_values(ix, mod, expr.attr, depth + 1)
    if isinstance(expr, ast.Call):
        hit = _callee(ix, m, expr.func)
        if hit is not None:
            cm, cf = hit
            returns = [n.value for n in ast.walk(cf) if isinstance(n, ast.Return) and n.value is not None and _own(cm, cf, n)]
            if returns:
                return set().union(*(values(ix, cm, r, cf, depth + 1) for r in returns))
    raise Unresolved(f"{m.label}:{getattr(expr, 'lineno', '?')}: {ast.unparse(expr)}")


def _docstrings(tree: ast.Module) -> set[int]:
    out = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, *_FN)) and node.body and isinstance(node.body[0], ast.Expr) \
                and isinstance(node.body[0].value, ast.Constant) and isinstance(node.body[0].value.value, str):
            out.add(id(node.body[0].value))
    return out


def _literal_name(text: str) -> str | None:
    """`name=...; attributes` written out as a literal: the name, unless it is an attribute (`Max-Age=` of a builder's part)."""
    head, sep, _ = text.partition("=")
    if sep and "; " in text and re.fullmatch(r"[A-Za-z0-9_-]+", head) and head.lower() not in _ATTRS:
        return head
    return None


def cookie_sites(ix: Index):
    """Every place that sets (or expires) a cookie: Starlette's set_cookie / delete_cookie, and every function that writes a cookie
    line by hand (it contains `HttpOnly` - every product cookie is HttpOnly). Yields (module, line, name expression, function)."""
    for m in ix.having("set_cookie", "delete_cookie", "HttpOnly"):
        docs = _docstrings(m.tree)
        builders: dict[int, ast.AST | None] = {}
        for node in ast.walk(m.tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in ("set_cookie", "delete_cookie"):
                expr = node.args[0] if node.args else next((k.value for k in node.keywords if k.arg == "key"), None)
                yield m, node.lineno, expr, m.parent_fn.get(id(node))
            elif isinstance(node, ast.Constant) and isinstance(node.value, str) and "HttpOnly" in node.value and id(node) not in docs:
                fn = m.parent_fn.get(id(node))
                builders[id(fn)] = fn
        for fn in builders.values():
            found = False
            for node in ast.walk(fn if fn is not None else m.tree):
                if fn is not None and not _own(m, fn, node) and node is not fn:
                    continue
                if isinstance(node, ast.JoinedStr) and len(node.values) >= 2 and isinstance(node.values[0], ast.FormattedValue) \
                        and isinstance(node.values[1], ast.Constant) and str(node.values[1].value).startswith("="):
                    found = True
                    yield m, node.lineno, node.values[0].value, m.parent_fn.get(id(node))
                elif isinstance(node, ast.JoinedStr) and node.values and isinstance(node.values[0], ast.Constant):
                    text = "".join(v.value if isinstance(v, ast.Constant) else "{}" for v in node.values)
                    name = _literal_name(str(text))
                    if name:
                        found = True
                        yield m, node.lineno, ast.Constant(name), m.parent_fn.get(id(node))
                elif isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in docs \
                        and not isinstance(m.parents.get(id(node)), ast.JoinedStr):
                    name = _literal_name(node.value)
                    if name:
                        found = True
                        yield m, node.lineno, ast.Constant(name), m.parent_fn.get(id(node))
            if not found:
                yield m, getattr(fn, "lineno", 0), None, fn


def cookie_names_set(ix: Index) -> tuple[dict[str, set[str]], list[str]]:
    """{cookie name: the files that set it}, [the sites whose name could not be traced]."""
    names: dict[str, set[str]] = {}
    unresolved: list[str] = []
    for m, line, expr, fn in cookie_sites(ix):
        try:
            for name in values(ix, m, expr, fn):
                names.setdefault(name, set()).add(m.label)
        except Unresolved as exc:
            unresolved.append(f"{m.label}:{line}: {exc}")
    return names, unresolved


def test_every_cookie_name_the_server_sets_is_in_the_cross_site_list():
    from smplwise import remote_channel

    names, unresolved = cookie_names_set(index_backend())
    assert not unresolved, f"a cookie whose name the scan cannot trace (use a module constant): {unresolved}"
    assert set(EXPECTED_NAMES) <= set(names), f"the scan missed a known cookie: {sorted(set(EXPECTED_NAMES) - set(names))}"
    missing = {n: sorted(files) for n, files in names.items() if n not in remote_channel.SESSION_COOKIES}
    assert not missing, f"set by the server but unknown to the remote channel's cross-site rule (R1): {missing}"


def test_each_cookie_name_belongs_to_one_surface():
    """No two features set a cookie of one name (with Path=/ they would overwrite each other on a shared hostname)."""
    def surface(label: str) -> str:
        if label.startswith("smplwise/services/tenants/"):
            return "gate"
        if label.startswith("smplwise/services/tickets/"):
            return "portal"
        return "operator"

    names, _ = cookie_names_set(index_backend())
    by_surface = {n: {surface(f) for f in files} for n, files in names.items()}
    assert all(len(s) == 1 for s in by_surface.values()), by_surface
    assert by_surface[GATE] == by_surface[GATE_LEGACY] == {"gate"}
    assert by_surface[PORTAL] == by_surface[PORTAL_LEGACY] == {"portal"}


def test_the_scan_traces_a_name_through_constants_builders_and_call_sites():
    """The scan itself: a name behind a module constant, behind a builder's parameter, in a loop, in a literal; an untraceable one is
    reported, never skipped."""
    ix = index_sources({
        "pkg": ("pkg/__init__.py", "", True),
        "pkg.names": ("pkg/names.py", 'A = "zz_a"\nB = "zz_b"\n', False),
        "pkg.build": ("pkg/build.py", 'from . import names\n'
                      'def line(name, value):\n    return "; ".join([f"{name}={value}", "HttpOnly"])\n'
                      'def fixed(v):\n    return f"{names.A}={v}; Path=/; Secure; HttpOnly"\n'
                      'def literal():\n    return "zz_lit=; Max-Age=0; Path=/x; HttpOnly"\n', False),
        "pkg.use": ("pkg/use.py", 'from .build import line\nfrom . import names as n\n'
                    'def pick(secure):\n    return n.B if secure else "zz_plain"\n'
                    'def f(r, req):\n    which = pick(True)\n    r.headers.append("set-cookie", line(which, "v"))\n'
                    '    for k in (n.A, "zz_loop"):\n        r.delete_cookie(k)\n'
                    'def g(r, jar):\n    r.set_cookie(jar[0], "v")\n', False),
        "pkg.other": ("pkg/other.py", "def (:\n", False),  # spells nothing the scan looks for: never parsed (it would not parse)
    })
    names, unresolved = cookie_names_set(ix)
    assert set(names) == {"zz_a", "zz_b", "zz_plain", "zz_lit", "zz_loop"}, names
    assert len(unresolved) == 1 and "jar[0]" in unresolved[0], unresolved


def _remote_post(settings, headers: dict[str, str]) -> int:
    """One POST through the remote channel's middleware (remote access on); the status it answers (200 = it reached the app)."""
    from smplwise.remote_channel import RemoteChannel

    async def inner(scope, receive, send):
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    seen: dict[str, int] = {}

    async def send(message):
        if message["type"] == "http.response.start":
            seen["status"] = message["status"]

    mw = RemoteChannel(inner, dataclasses.replace(settings, remote_access=True))
    raw = [(b"host", b"arx.example.test"), *((k.encode(), v.encode()) for k, v in headers.items())]
    scope = {"type": "http", "method": "POST", "path": "/arx/api/v1/sites", "root_path": "", "query_string": b"", "headers": raw,
             "scheme": "https"}
    asyncio.run(mw(scope, None, send))
    return seen["status"]


@pytest.mark.parametrize("name", EXPECTED_NAMES)
def test_the_remote_channel_asks_a_write_carrying_any_product_cookie_for_its_origin(settings, name):
    assert _remote_post(settings, {"cookie": f"{name}=v"}) == 403, "a cross-site write carrying the cookie is refused (csrf_refused)"
    assert _remote_post(settings, {"cookie": f"{name}=v", "sec-fetch-site": "same-origin"}) == 200
    assert _remote_post(settings, {"cookie": f"other=1; {name}=v", "origin": "https://evil.example.test"}) == 403


def test_the_cookie_names_live_in_one_leaf_module():
    from smplwise import cookie_names, remote_channel

    tree = ast.parse(Path(cookie_names.__file__).read_text(encoding="utf-8"))
    assert not [n for n in ast.walk(tree) if isinstance(n, ast.Import) or (isinstance(n, ast.ImportFrom) and n.module != "__future__")], \
        "a constants-only module: the gate's and the portal's import allow-lists may name it"
    assert set(cookie_names.ALL) == set(EXPECTED_NAMES) and len(cookie_names.ALL) == len(set(cookie_names.ALL))
    assert tuple(remote_channel.SESSION_COOKIES) == tuple(cookie_names.ALL)
    assert remote_channel.SESSION_COOKIES[:2] == ("__Secure-arx_session", "arx_session"), "the Arx session is looked for first"
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", cookie_names.LEGACY_READ_UNTIL)


def test_no_page_script_sets_a_cookie():
    """The other place a cookie could be set: page script. Every product cookie is a server Set-Cookie (HttpOnly)."""
    src = ROOT / "frontend" / "src"
    if not src.is_dir():
        pytest.skip("the frontend sources are not part of this checkout")
    hits = [f"{p.relative_to(ROOT).as_posix()}" for p in src.rglob("*") if p.suffix in (".ts", ".js", ".mjs", ".tsx")
            and re.search(r"document\.cookie|cookieStore\.", p.read_text(encoding="utf-8", errors="replace"))]
    assert not hits, hits


def test_the_set_cookie_header_leaves_only_from_the_known_places():
    """The scan's other half: a file that writes a raw `Set-Cookie` header must be one of these (each either builds its cookie with a
    builder the scan reads, or relays one). A new one fails here until it is reviewed and listed."""
    known = {
        "smplwise/remote_channel.py": "relays the rotated local session cookie (services/local_identity.queue_cookie)",
        "smplwise/routers/app_refresh.py": "the redeem redirect: local_identity.cookie_header",
        "smplwise/routers/local_identity.py": "the local sign-in and its second step: local_identity.cookie_header",
        # RELEASE-2740-TRAIN: AUTH-REPLACE-GAPS-2740 (merged beside this row) ends the open second step when the remote sign-in replaces
        # it - a clearing header built by local_identity.cookie_header, the operator's pending cookie (names unchanged, option C)
        "smplwise/routers/remote.py": "the remote sign-in clears the pending second-step cookie: local_identity.pending_cookie (cookie_header)",
        "smplwise/services/tenants/gate_app.py": "the residents' gate: _cookie / _legacy_clear",
        "smplwise/services/tickets/public_http.py": "the vendor portal's allow-list and the move of its legacy cookie",
        "smplwise/services/tickets/public_portal.py": "the vendor portal's verify and logout",
    }
    emitters: set[str] = set()
    for m in index_backend().having("set-cookie", fold=True):
        for node in ast.walk(m.tree):
            if not (isinstance(node, ast.Constant) and isinstance(node.value, (str, bytes))):
                continue
            text = node.value.decode("latin-1") if isinstance(node.value, bytes) else node.value
            if text.lower() != "set-cookie":
                continue
            parent = m.parents.get(id(node))
            if isinstance(parent, (ast.Compare, ast.Set)) or (isinstance(parent, ast.Call) and isinstance(parent.func, ast.Attribute)
                                                               and parent.func.attr in ("get", "get_list", "getlist")):
                continue  # read, compared or dropped - not written
            emitters.add(m.label)
    assert emitters <= set(known), sorted(emitters - set(known))


def test_the_registry_of_the_design_still_names_the_operator_cookies_unchanged():
    """Option C: the operator's cookies keep their names and their path (a later row decides about them)."""
    from smplwise.services import ha_user_auth as hua, local_identity as li

    assert (hua.COOKIE_SECURE, hua.COOKIE_PLAIN) == ("__Secure-arx_session", "arx_session")
    assert (li.PENDING_COOKIE_SECURE, li.PENDING_COOKIE_PLAIN) == ("__Secure-arx_pending", "arx_pending")
    assert li.cookie_header(hua.COOKIE_SECURE, "v", "/arx/", secure=True, max_age=60).count("Path=/arx/") == 1
