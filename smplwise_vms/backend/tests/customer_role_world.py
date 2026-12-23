"""CUSTOMER-ROLE-2800: every route of the electricity, the water and the customers, asked by people of every kind.

`answers(w, user)` sends one harmless request to each route (`routes(app)`: the application's own list, never a hand-written one) and tells
the status. A read names what is really there; a write names nothing that exists or carries an empty body, so nothing is changed by it.

`before_customer_role_2800.json` is what these people got before the role "customer management" existed; `python customer_role_world.py`
does not write it again (it was recorded on the parent commit)."""
from __future__ import annotations

import json
import re
from pathlib import Path

from conftest import as_user
from test_page_routes_2770 import app_routes

API = "/api/v1"
FAMILIES = ("/energy", "/infra/water", "/customers")
BEFORE = Path(__file__).with_name("before_customer_role_2800.json")
NOTHING = "x-nothing"

# the built-in roles that reach something here, and own roles with one permission each: (role or permissions, sensitive ones, scope)
PEOPLE: dict[str, tuple[str | tuple[str, ...], tuple[str, ...], str]] = {
    "nobody": ((), (), "installation"),
    "viewer": ("viewer", (), "installation"),
    "operator": ("operator", (), "installation"),
    "site_admin": ("site_admin", (), "installation"),
    "system_admin": ("system_admin", (), "installation"),
    "tenants_manager": ("tenants_manager", (), "installation"),
    "tenants_of_one_building": ("tenants_manager", (), "building"),
    "sees_residents": (("tenants.view",), (), "installation"),
    "sees_meters": (("energy.view",), (), "installation"),
    "keeps_meters": (("energy.manage",), (), "installation"),
    "electricity_bills": ((), ("energy.bills",), "installation"),
    "sees_water": (("water.view",), (), "installation"),
    "keeps_water": (("water.manage",), (), "installation"),
    "water_bills": ((), ("water.bills",), "installation"),
}


def routes(app) -> list[tuple[str, str]]:
    return [(m, p) for m, p in app_routes(app) if any(p == f or p.startswith(f + "/") for f in FAMILIES)]


def real(w) -> dict[str, str]:
    """The ids of the world of test_customer_turnover_2780, by the name of the path's part."""
    return {"/energy/customers/{cid}": w.old["billing"]["id"], "/infra/water/customers/{cid}": w.old["billing"]["id"], "{customer_id}": w.old["id"],
            "/energy/accounts/{aid}": w.acc["id"], "/infra/water/accounts/{aid}": getattr(w, "water", w.acc)["id"], "{bid}": w.august["id"], "{unit_id}": w.ids["a5"]}


def path_of(w, method: str, template: str, known: bool = True) -> str:
    """A read of what is there; anything else, and every read with `known` off, names an id nobody has."""
    ids = real(w) if known and method == "GET" else {}
    for part, value in ids.items():
        if part.startswith("/") and template.startswith(part):
            template = template.replace(part, part[:part.index("{")] + value)
        elif part.startswith("{"):
            template = template.replace(part, value)
    return API + re.sub(r"\{[^}]+\}", NOTHING, template)


def ask(w, user: str | None, method: str, template: str, known: bool = True):
    return w.c.request(method, path_of(w, method, template, known), json=None if method in ("GET", "DELETE") else {},
                       params={"base_revision": 1} if method == "DELETE" else None, headers=as_user(user) if user else {})


def answers(w, user: str | None) -> dict[str, int]:
    return {f"{m} {p}": ask(w, user, m, p).status_code for m, p in routes(w.c.app)}


def enter(w, name: str) -> str:
    """The person of PEOPLE with that name, signed in once and bound."""
    role, sensitive, scope = PEOPLE[name]
    where = (scope, w.ids["building"] if scope == "building" else "*")
    w.c.get(f"{API}/me", headers=as_user(name))
    if isinstance(role, str):
        w.g.bind(name, role, *where)
    elif role or sensitive:
        made = w.ask("POST", f"{API}/access/roles", {"name": f"role {name}", "permissions": list(role), "sensitive": list(sensitive)}, expect=201)
        w.g.bind(name, made["id"], *where)
    return name


def before() -> dict[str, dict[str, int]]:
    return json.loads(BEFORE.read_text(encoding="utf-8"))
