"""CUSTOMER-CARD-2780: one customer behind the bills, the units he holds and the people in them (docs/changes/CUSTOMER-CARD-2780.md;
tables: migration 0263, which says what each column means).

Rules held here, on the caller's write transaction:
* one copy of the details: a customer without an account keeps his own; once he has a billing customer (`energy_customers`) that row
  holds them, whoever edits them and on whichever screen. An issued bill keeps its sealed copy (services/energy_billing.py).
* a place has one customer at a time (a whole floor covers its units), unless somebody confirmed that two share it (`together`, `shares`).
* the same customer is asked about before he is saved twice, and a suggested match links nobody until somebody answers.
* a purged resident leaves his customer; a private customer without bills goes with his last resident.
Who sees and changes what: `Reach`, which asks through `holds` and `keeps`, so that whoever holds the role "customer management" is let in
everywhere alike (services/customer_rights.py), in the buildings he holds it for (services/customer_span.py). The tenants' part follows the
building's `tenants.*` permissions and the billing part the installation's `energy.*` ones, and a page of the bills that is closed to somebody
is closed here too (`BillsViewer`), so a customer card never shows more than the two screens it joins."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
from collections.abc import Callable, Iterable, Iterator, Mapping
from contextlib import contextmanager
from functools import cached_property
from typing import Any

from ..audit import audit
from ..db import get_setting, new_id, now_iso
from ..errors import ApiError, conflict, not_found
from ..i18n import Msg, register, t
from ..rbac import INSTALLATION, Principal, require
from . import customer_left_over as left_over
from . import customer_names
from . import customer_rights as rights
from . import energy_billing as eb
from . import energy_periods as per
from . import page_access, page_routes, water_settings
from .customer_span import Span
from .natural_name import name_key
from .savepoints import release_savepoint, rollback_savepoint, savepoint
from .tenants import settings_doc as tenants_settings
from .tenants.access import Viewer
from .tenants.gate_unit_names import add_names
from .tenants.model import MANAGE as TENANTS_MANAGE
from .tenants.model import VIEW as TENANTS_VIEW
from .tenants.model import FieldInvalid, normalise_phone

SWITCH = "customers.enabled"
DETAILS = ("name", "phone", "email", "tax_id", "address")

register("customers", {
    "not_found": ("הלקוח לא נמצא.", "The customer was not found."),
    "moved": ("הלקוח השתנה בינתיים. יש לרענן ולנסות שוב.", "The customer changed in the meantime. Refresh and try again."),
    "unit_held": ("המקום הזה כבר רשום על לקוח אחר באותה תקופה.", "This place already belongs to another customer in the same period."),
    "same": ("יש כבר לקוח עם אותם פרטים. זה אותו לקוח?", "There is already a customer with the same details. Is it the same customer?"),
    "billing_taken": ("לקוח החשבונות הזה כבר מחובר ללקוח אחר.", "This billing customer is already linked to another customer."),
    "has_billing": ("ללקוח הזה כבר יש מספר לקוח.", "This customer already has a customer number."),
    "period": ("תאריך הסיום מוקדם מתאריך ההתחלה.", "The end date is before the start date."),
    "place_gone": ("המקום הזה הוסר, ולכן אי אפשר לרשום אליו לקוח מהיום והלאה.", "This place was removed, so nobody can be registered in it from today on."),
})


def msg(name: str) -> Msg:
    return t(f"customers.{name}")


def enabled(conn: sqlite3.Connection) -> bool:
    return get_setting(conn, SWITCH, "false") == "true"


def _zone(conn: sqlite3.Connection) -> str:
    from .settings_store import setting_value

    return setting_value(conn, "time.zone")


def _today(conn: sqlite3.Connection) -> str:
    return per.local_date(eb.now_utc(), _zone(conn)).isoformat()


def hours(conn: sqlite3.Connection, h: Mapping[str, Any]) -> dict[str, str]:
    """`starts_time` and `ends_time` (HH:MM, local) of a stay that begins or ends inside a day; every other one has neither."""
    return {f"{side}_time": dt.datetime.fromisoformat(h[f"{side}_at"]).astimezone(per.zone(_zone(conn))).strftime("%H:%M") for side in ("starts", "ends") if h[f"{side}_at"]}


# ---------------------------------------------------------------- comparing what people typed

_LEGAL = re.compile(r"בע[\"״”']?מ|\bltd\.?|\binc\.?", re.I)


def plain_name(raw: str) -> str:
    """The words of a name without the company's legal form, marks and doubled spaces (frontend: customer-card/model.ts plainName)."""
    return " ".join(re.findall(r"[^\W_]+", _LEGAL.sub(" ", raw))).lower()


def phone_digits(raw: str) -> str:
    """The billing customer's number is free text: what is not one number compares with nothing."""
    try:
        return normalise_phone(raw)
    except FieldInvalid:
        return ""


# What two customers are compared by, the strongest first. An empty one equals nothing.
_FACTS: dict[str, Callable[[Mapping[str, Any]], str]] = {
    "tax": lambda r: re.sub(r"\D", "", r.get("tax_id") or ""), "phone": lambda r: phone_digits(r.get("phone") or ""), "name": lambda r: plain_name(r.get("name") or "")}


def facts(r: Mapping[str, Any]) -> dict[str, str]:
    """`_FACTS` of one customer, read once for a comparison with all the others."""
    return {k: of(r) for k, of in _FACTS.items()}


def shared(mine: Mapping[str, str], other: Mapping[str, Any]) -> list[str]:
    """Which of these facts another customer has as well."""
    return [k for k, v in mine.items() if v and v == _FACTS[k](other)]


def _alike(field: str, a: str, b: str) -> bool:
    """The same detail, however it was written."""
    plain = {"tax_id": lambda x: re.sub(r"\D", "", x) or x, "phone": lambda x: phone_digits(x) or x, "name": lambda x: plain_name(x) or x}.get(field, str.casefold)
    return plain(a.strip()) == plain(b.strip())


def joined_details(was: Mapping[str, Any], bills: Mapping[str, Any]) -> tuple[list[str], list[str]]:
    """(what only the residents' side has, what the two write differently) when a customer is matched with a billing customer. The first
    goes over to the bills; of the second the value of the bills stays."""
    known = [k for k in DETAILS if (was[k] or "").strip()]
    return [k for k in known if not bills[k]], [k for k in known if bills[k] and not _alike(k, was[k], bills[k])]


def is_sure(reasons: list[str]) -> bool:
    return "tax" in reasons or len(reasons) >= 2


# ---------------------------------------------------------------- who sees and changes what

_BILLS = rights.BILLS_ROUTES  # the routes of the bills' screens and of the meters', by the module of a permission
_METERS = {"energy": "/energy/meters", "water": "/infra/water/meters"}


class BillsViewer(Viewer):
    """The residents' viewer, who also knows which screens of the bills are open to this person (services/page_access.py). The customers are
    reached from the residents' page too, so the route of the request does not say it."""

    @cached_property
    def _routes(self) -> frozenset[str]:
        return page_access.routes_open(self.conn, self.principal, (*_BILLS.values(), *_METERS.values()))

    def bills_open(self, permission: str) -> bool:
        """Whether what `energy.*` / `water.*` opens of the bills is open to this person by the pages."""
        return _BILLS[permission.partition(".")[0]] in self._routes

    def meters_open(self, module: str) -> bool:
        """The same for the meters and what they counted, which have screens of their own."""
        return _METERS[module] in self._routes


class Reach:
    """One caller inside one request. `bills_view`, `bills_edit`, `bills_contact`: the bills' side is open to him, for all the customers or for
    those of some buildings; which of them is asked about one customer (`reads_bills`, `whole`, `knows`) or one building (`edits_at`). `READS`,
    `EDITS`, `KNOWS`: the permissions these ask for; on one caller, those of them that count for him (a permission whose pages are closed to him
    opens no customer)."""
    READS: tuple[str, ...] = ("energy.view", "energy.bills")
    EDITS: tuple[str, ...] = ("energy.manage",)
    KNOWS: tuple[str, ...] = ("energy.manage", "energy.bills")

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        self.conn, self.principal, self.viewer = conn, principal, BillsViewer(conn, principal)
        self.span = Span(conn, principal)
        self._held: dict[str, bool] = {}
        self.tenants = tenants_settings.module_on(conn)
        self.READS, self.EDITS, self.KNOWS = (tuple(p for p in of if self.holds(p)) for of in (self.READS, self.EDITS, self.KNOWS))
        self.bills_view, self.bills_edit, self.bills_contact = bool(self.READS), bool(self.EDITS), bool(self.KNOWS)
        self._once = False
        self._all: dict[str, list[tuple[Any, str | None]]] | None = None
        self._gone: set[str] | None = None

    def holds(self, permission: str) -> bool:
        """A permission of the bills' side (`energy.*`, `water.*`) for the whole installation, or the one that stands instead of it in one building at
        least, while the pages of the bills are open to this person."""
        if permission not in self._held:
            self._held[permission] = self.viewer.bills_open(permission) and self.span.anywhere(permission)
        return self._held[permission]

    def reads_use(self, module: str) -> bool:
        """The meters and what they counted, which have pages of their own. Whoever keeps the customers has none of those: he reads them with
        the bills, by the pages of the bills."""
        return self._meters_page(module) or self.span.by_role.anywhere(f"{module}.view")

    def _meters_page(self, module: str) -> bool:
        return self.viewer.holds_installation(f"{module}.view") and self.viewer.meters_open(module)

    def used_accounts(self, module: str) -> frozenset[str] | None:
        """The accounts whose meters and consumption this caller reads (`reads_use`); None: every account."""
        return None if self._meters_page(module) else self.span.by_role.accounts(module, f"{module}.view")

    def reads_bills(self, c: Mapping[str, Any]) -> bool:
        """Whether the bills' side of this customer, or a part of it, is this caller's to see."""
        return self.bills_view and self.span.sees(c["id"], None, *self.READS)

    def reads_billing(self, energy_customer_id: str) -> bool:
        """The same of a billing customer nobody linked yet."""
        return self.bills_view and self.span.sees(None, energy_customer_id, *self.READS)

    @cached_property
    def _by_number(self) -> bool:
        return customer_names.limited(self.conn)

    def named(self, c: Mapping[str, Any]) -> dict[str, Any]:
        """A customer with the name this caller is told: the number stands for it when the setting limits whoever only watches
        (services/customer_names.py). The residents' side of a building he had a place in knows him by name."""
        if not self._by_number or customer_names.told(self.span, c["id"], None) or any(self.building(b) for b in self._buildings(c)):
            return dict(c)
        return {**dict(c), "name": customer_names.instead(c["customer_number"])}

    def named_billing(self, e: Mapping[str, Any]) -> dict[str, Any]:
        """The same of a billing customer nobody linked yet."""
        return dict(e) if not self._by_number or customer_names.told(self.span, None, e["id"]) else {**dict(e), "name": customer_names.instead(e["customer_number"])}

    def knows(self, c: Mapping[str, Any]) -> bool:
        """As `reads_bills`, of what is written on his bills."""
        return self.bills_contact and self.span.sees(c["id"], None, *self.KNOWS)

    def edits_part(self, c: Mapping[str, Any]) -> bool:
        """As `reads_bills`, of what only whoever keeps the billing customers reads."""
        return self.bills_edit and self.span.sees(c["id"], None, *self.EDITS)

    def whole(self, c: Mapping[str, Any]) -> bool:
        """Whoever keeps the bills' side of everything this customer has: his details, his days and his match are changed by nobody else there."""
        return self.bills_edit and self.span.all_of(c["id"], None, *self.EDITS)

    def edits_at(self, building_id: str | None) -> bool:
        """Whoever keeps the billing customers of this building."""
        return self.bills_edit and self.span.at(building_id, *self.EDITS)

    def needs_at(self, building_id: str | None, permission: str) -> None:
        """As `needs`, for what stands in this building."""
        self.needs(permission)
        if not self.span.at(building_id, permission):
            require(self.conn, self.principal, permission, INSTALLATION)

    def needs_whole(self, c: Mapping[str, Any]) -> None:
        """As `whole`, with the audited 403."""
        self.needs("energy.manage")
        if not self.whole(c):
            require(self.conn, self.principal, "energy.manage", INSTALLATION)

    def needs(self, permission: str) -> None:
        """As `holds`, with the audited 403: of the permission, or of the closed page."""
        rights.need(self.conn, self.principal, permission)
        if not self.viewer.bills_open(permission):
            page_access.enforce(self.conn, self.principal, page_routes.API_PREFIX + _BILLS[permission.partition(".")[0]])

    def keeps(self, building_id: str) -> bool:
        """The residents' side of a customer in this building: its residents' manager, or whoever keeps the customers and sees its residents."""
        return self.viewer.holds(TENANTS_MANAGE, building_id) or self.building(building_id) and self.span.grant(TENANTS_MANAGE, ("building", building_id)) is not None

    def needs_keeper(self, building_id: str) -> None:
        """As `keeps`, with the audited 403."""
        ask = rights.need if self.keeps(building_id) else require
        ask(self.conn, self.principal, TENANTS_MANAGE, ("building", building_id))

    @contextmanager
    def every_customer(self) -> Iterator[None]:
        """For a read that passes over all the customers: where they hold places is asked once, and not again for each of them
        (CUSTOMERS-SPEED-2790). Only around a read: a place that is written inside it would not be seen."""
        self._once = True
        try:
            yield
        finally:
            self._once, self._all, self._gone = False, None, None

    @cached_property
    def _day(self) -> str:
        return _today(self.conn)

    @cached_property
    def water_on(self) -> bool:
        """The water module, read once and not again for each customer of a list."""
        return water_settings.enabled(self.conn)

    def _stays(self, c: Mapping[str, Any]) -> list[tuple[Any, str | None]]:
        """(the building, the last day) of every stay of his, in the order of `holdings`."""
        if not self._once:
            return [(h["building_id"], h["ends_on"]) for h in holdings(self.conn, c["id"])]
        if self._all is None:
            self._all = {}
            for h in self.conn.execute(f"{_HOLDING_SQL} {_NEWEST_FIRST}").fetchall():
                self._all.setdefault(h["customer_id"], []).append((h["building_id"], h["ends_on"]))
        return self._all.get(c["id"], [])

    def _buildings(self, c: Mapping[str, Any]) -> set[Any]:
        """Where he holds a place, or held one."""
        return {b for b, _ in self._stays(c)}

    def gone(self, c: Mapping[str, Any]) -> bool:
        """Removed with his billing customer, and nothing is left of him but the old card (services/customer_places.billing_removed): he is in no
        list, and nobody is asked whether he is the same."""
        if not c["billing_closed"]:
            return False
        if not self._once:
            return bool(_gone(self.conn, c["id"]))
        if self._gone is None:
            self._gone = _gone(self.conn)
        return c["id"] in self._gone

    def building(self, building_id: str | None) -> bool:
        return self.tenants and building_id is not None and self.viewer.holds(TENANTS_VIEW, building_id)

    def edits(self, building_id: str) -> None:
        """A place or a person in a building: 404 for a building the caller may not read, the audited 403 for a reader."""
        if not self.building(building_id):
            raise not_found(msg("not_found"))
        self.needs_keeper(building_id)

    def place(self, building_id: str) -> None:
        """Who may say that a customer holds a place: the building's tenants manager, or whoever keeps the billing customers there."""
        if not self.edits_at(building_id):
            self.edits(building_id)

    def edits_bills(self) -> None:
        """A billing customer is linked or opened (services/customer_doors.Door: also by whoever keeps the water's customers)."""
        self.needs("energy.manage")

    def customer(self, customer_id: str) -> dict[str, Any]:
        row = self.conn.execute(f"{_SQL} WHERE c.id = ?", (customer_id,)).fetchone()
        c = dict(row) if row else None
        if c is None or not self.sees(c):
            raise not_found(msg("not_found"))
        return c

    def sees(self, c: Mapping[str, Any]) -> bool:
        return self.reads_bills(c) or any(self.building(b) for b in self._buildings(c))

    def keepers(self, c: Mapping[str, Any]) -> set[str]:
        """The buildings that keep his details: where he holds a place, now or later; once he left them all, the last one. A building he left
        keeps his name and the days he was there."""
        held, today = [(b, ends_on) for b, ends_on in self._stays(c) if b], self._day
        return {b for b, ends_on in held if ends_on is None or ends_on >= today} or {b for b, _ in held[:1]}

    def sees_details(self, c: Mapping[str, Any]) -> bool:
        return self.knows(c) or any(self.building(b) and self.viewer.sees_phones(b) for b in self.keepers(c))

    def changes(self, c: Mapping[str, Any]) -> list[str]:
        """The fields of his details this caller may change: all of them from the bills' side, for whoever keeps all of him. The residents' managers
        of all the buildings that keep them have the telephone and the mail, whether or not he has bills; what is written on the bills is theirs
        only while the installation has no billing customer at all. The role "customer management" stands for such a manager only while no part of
        him, a former one included, is in a building it was not given for."""
        if self.whole(c):
            return sorted((*DETAILS, "kind"))
        places = self.keepers(c)
        if not (places and self.tenants and all(self.viewer.holds(TENANTS_MANAGE, b) or self.keeps(b) and self.span.all_of(c["id"], None, TENANTS_MANAGE)
                                                for b in places)):
            return []
        return ["email", "phone"] if bills_in_use(self.conn) else ["email", "kind", "name", "phone"]

    def may_edit_details(self, c: Mapping[str, Any]) -> bool:
        return bool(self.changes(c))

    def edits_details(self, c: Mapping[str, Any], fields: Iterable[str]) -> None:
        """As `changes`, with the audited 403."""
        if self.whole(c):
            return
        places = self.keepers(c)
        for building_id in sorted(places):
            self.needs_keeper(building_id)
        if not places or set(fields) - set(self.changes(c)):
            self.needs_whole(c)

    def gives_bills(self, customer_id: str) -> bool:
        """As `needs_all_bills`, only asked."""
        return all(self.holds(p) and self.span.all_of(customer_id, None, p) for p in bill_permissions(self.conn))

    def needs_all_bills(self, customer_id: str) -> None:
        """The audited 403 for whoever does not see every bill of this customer: nobody opens to a contact what he may not see himself."""
        for permission in bill_permissions(self.conn):
            self.needs(permission)
            if not self.span.all_of(customer_id, None, permission):
                require(self.conn, self.principal, permission, INSTALLATION)


def bills_in_use(conn: sqlite3.Connection) -> bool:
    """Whether the installation has, or had, a billing customer (also one that a restore lost). Before the first one the residents' side
    keeps the customers alone."""
    return conn.execute("SELECT EXISTS (SELECT 1 FROM energy_customers) OR EXISTS (SELECT 1 FROM customers WHERE bills_lost_at IS NOT NULL)").fetchone()[0] == 1


def bill_permissions(conn: sqlite3.Connection) -> tuple[str, ...]:
    """What one needs to see all the bills of a customer."""
    return ("energy.bills", "water.bills") if water_settings.enabled(conn) else ("energy.bills",)


# ---------------------------------------------------------------- reading

# the details of a customer with a billing customer are that row's (also after it was closed: its name stays with the bills)
# (`e.id`, not the column: a billing customer whose row is not there is no billing customer)
_SQL = ("SELECT c.id, c.kind, e.id AS energy_customer_id, c.bills_lost_at, c.revision + COALESCE(e.revision, 0) AS revision, e.customer_number, "
        "e.deleted_at IS NOT NULL AS billing_closed, " + ", ".join(f"COALESCE(e.{k}, c.{k}) AS {k}" for k in DETAILS)
        + " FROM customers c LEFT JOIN energy_customers e ON e.id = c.energy_customer_id")

_HOLDING_SQL = ("SELECT h.*, u.label, u.kind, f.id AS on_floor_id, f.name AS floor_name, f.building_id, b.name AS building_name FROM customer_holdings h "
                "LEFT JOIN tenant_units u ON u.id = h.unit_id LEFT JOIN floors f ON f.id = COALESCE(h.floor_id, u.floor_id) "
                "LEFT JOIN buildings b ON b.id = f.building_id")
_NEWEST_FIRST = "ORDER BY h.ends_on IS NOT NULL, h.ends_on DESC, h.rowid"


NOT_OVER = "(h.ends_on IS NULL OR h.ends_on >= :today) AND (h.ends_at IS NULL OR h.ends_at > :now)"  # a stay of now or later


def today_now(conn: sqlite3.Connection) -> dict[str, Any]:
    """The arguments of `NOT_OVER`."""
    return {"today": _today(conn), "now": eb._iso(eb.now_utc())}


def holdings(conn: sqlite3.Connection, customer_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(f"{_HOLDING_SQL} WHERE h.customer_id = ? {_NEWEST_FIRST}",
                                          (customer_id,)).fetchall()]


def has_people(conn: sqlite3.Connection, customer_id: str) -> bool:
    """Whether somebody of him is registered as a resident today, while the residents are in use."""
    return tenants_settings.module_on(conn) and conn.execute(
        "SELECT 1 FROM customer_contacts k JOIN tenant_cards t ON t.id = k.card_id WHERE k.customer_id = ? AND t.removed_at IS NULL LIMIT 1", (customer_id,)).fetchone() is not None


def _gone(conn: sqlite3.Connection, customer_id: str | None = None) -> set[str]:
    """Whoever holds no place and has no people, of the customers whose billing customer was removed: one of them, or all."""
    people = "AND NOT EXISTS (SELECT 1 FROM customer_contacts k JOIN tenant_cards t ON t.id = k.card_id WHERE k.customer_id = c.id AND t.removed_at IS NULL)"
    return {r[0] for r in conn.execute(
        "SELECT c.id FROM customers c JOIN energy_customers e ON e.id = c.energy_customer_id WHERE e.deleted_at IS NOT NULL AND (:id IS NULL OR c.id = :id) "
        f"AND NOT EXISTS (SELECT 1 FROM customer_holdings h WHERE h.customer_id = c.id AND {NOT_OVER}) "
        + (people if tenants_settings.module_on(conn) else ""), {"id": customer_id, **today_now(conn)}).fetchall()}


def contacts(conn: sqlite3.Connection, customer_id: str) -> list[dict[str, Any]]:
    """The customer's resident cards, also one who left (until his card is purged)."""
    return [dict(r) for r in conn.execute(
        "SELECT k.card_id, k.sees_bills, k.bills_until, t.name, t.role, t.unit_id, t.removed_at, f.building_id FROM customer_contacts k "
        "JOIN tenant_cards t ON t.id = k.card_id JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id "
        "WHERE k.customer_id = ? AND t.purged_at IS NULL ORDER BY k.rowid", (customer_id,)).fetchall()]


def details(reach: Reach, c: Mapping[str, Any]) -> dict[str, Any]:
    """His details beside the name, as far as this caller may see them. Only these are compared with what somebody typed: an answer
    never says that a hidden one fits. Without a part in the bills that is the telephone and the mail of every customer alike: two cards
    do not tell which of them has bills."""
    if not reach.sees_details(c):
        return {}
    if not reach.knows(c):
        return {"phone": c["phone"], "email": c["email"]}
    return {k: c[k] for k in DETAILS if k != "name" and (k != "tax_id" or c["kind"] != "person" or reach.edits_part(c))}


def _head(reach: Reach, c: Mapping[str, Any]) -> dict[str, Any]:
    out = {"id": c["id"], "kind": c["kind"], "name": reach.named(c)["name"], "revision": c["revision"], "billing": None, **details(reach, c)}
    if c["energy_customer_id"] and reach.reads_bills(c):
        out["billing"] = {"id": c["energy_customer_id"], "customer_number": c["customer_number"], "closed": bool(c["billing_closed"])}
    return out


def _holding_view(conn: sqlite3.Connection, h: Mapping[str, Any], today: str) -> dict[str, Any]:
    """`h`: a stay with the name of its unit (`add_names`; None for a whole floor)."""
    return {**{k: h[k] for k in ("id", "unit_id", "floor_id", "label", "kind", "floor_name", "building_id", "building_name", "starts_on", "ends_on")},
            "unit_name": h["unit_name"], "running": running(h, today), "together": bool(h["together"]), **hours(conn, h)}


def view(reach: Reach, customer_id: str) -> dict[str, Any]:
    """The customer card, each part by its own permission; `elsewhere`: he also has a part this caller may not see. `partial` is there for
    everybody without the bills side, about every customer: it says nothing of this one, and neither does a contact (`sees_bills` null: who
    does not see that he has bills is not told who receives them). `may`: which buttons to show."""
    from .customer_turnover import turns

    c = reach.customer(customer_id)
    held, people, today = holdings(reach.conn, customer_id), contacts(reach.conn, customer_id), _today(reach.conn)
    mine = add_names(reach.conn, [h for h in held if reach.edits_at(h["building_id"]) or reach.building(h["building_id"])])
    seen = [p for p in people if reach.building(p["building_id"])]
    bills, whole = reach.reads_bills(c), reach.whole(c)
    told = {p["card_id"] for p in seen if bills and reach.span.at(p["building_id"], *reach.READS)}
    elsewhere = len(mine) < len(held) or len(seen) < len(people) or bills and not reach.span.all_of(customer_id, None, *reach.READS)
    may = {"details": reach.changes(c), "water_details": reach.holds("water.manage") and reach.span.all_of(customer_id, None, "water.manage"), "gives_bills": reach.gives_bills(customer_id),
           "entry_day": bool(mine) and (whole or not bills_in_use(reach.conn) and any(reach.keeps(h["building_id"]) for h in mine)),
           "separate": whole and reach.tenants and bool(c["energy_customer_id"] and not c["billing_closed"] and (held or people))
           and all(reach.keeps(x["building_id"]) for x in (*held, *people)), "turns": turns(reach, c, mine)}
    head = _head(reach, c)
    return {**head, "left_over": [k for k in left_over.fields(reach.conn, customer_id) if head.get(k)],
            "holdings": [_holding_view(reach.conn, h, today) for h in mine],
            "contacts": [{"card_id": p["card_id"], "name": p["name"], "role": p["role"], "unit_id": p["unit_id"], "left": p["removed_at"] is not None,
                          "sees_bills": bool(p["sees_bills"]) if p["card_id"] in told else None,
                          "bills_until": p["bills_until"] if p["sees_bills"] and p["card_id"] in told else None,
                          **({} if reach.viewer.holds(TENANTS_MANAGE, p["building_id"]) else {"read_only": True})} for p in seen],
            "elsewhere": elsewhere, "may": may, **({"partial": True} if elsewhere or not whole else {})}


def asked_after(reach: Reach, card_id: str) -> list[str]:
    """After a resident was erased: the customers of this caller where a detail stayed that may be his (`left_over` of the card)."""
    out = []
    for customer_id in left_over.after_erasure(reach.conn, card_id) if enabled(reach.conn) else ():
        try:
            if view(reach, customer_id)["left_over"]:
                out.append(customer_id)
        except ApiError:  # not a customer of his
            continue
    return out


def listing(reach: Reach, q: str | None = None) -> list[dict[str, Any]]:
    want = plain_name(q or "")
    with reach.every_customer():  # sought and sorted by the name this caller is told: another order, or a find, would tell the other one
        rows = [reach.named(c) for c in reach.conn.execute(_SQL).fetchall() if reach.sees(c) and not reach.gone(c)]
        return [_head(reach, c) for c in sorted(rows, key=lambda r: (name_key(r["name"]), r["id"])) if not want or want in plain_name(c["name"])]


# ---------------------------------------------------------------- the same customer, before he is saved twice

def billing_details(reach: Reach, e: Mapping[str, Any]) -> dict[str, Any]:
    """The same for a billing customer nobody linked yet: whether he is a person is not known, so his number is told as a person's."""
    return {k: e[k] for k in DETAILS if k != "name" and (k != "tax_id" or reach.span.sees(None, e["id"], *reach.EDITS))} if reach.span.sees(None, e["id"], *reach.KNOWS) else {}


def same_as(reach: Reach, typed: Mapping[str, Any], skip: Iterable[str] = ()) -> list[dict[str, Any]]:
    """The customers this caller may see who share a phone, a tax number or a name with what was typed - the surest first."""
    conn, skip, out = reach.conn, set(skip), []
    if reach.bills_view:
        for r in conn.execute("SELECT e.* FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                              "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
            if not reach.reads_billing(r["id"]):
                continue
            out.append((None, r["id"], {"name": reach.named_billing(r)["name"], **(billing_details(reach, r))}))
    with reach.every_customer():
        for r in conn.execute(f"{_SQL} ORDER BY c.rowid").fetchall():
            if reach.sees(r) and not reach.gone(r):
                out.append((r["id"], r["energy_customer_id"], {"name": reach.named(r)["name"], **details(reach, r)}))
    found, mine = [], facts(typed)
    for cid, eid, row in out:
        reasons = shared(mine, row)
        if reasons and not {cid, eid} & skip:
            found.append({"id": cid, "energy_customer_id": eid if cid is None or reach.reads_bills({"id": cid}) else None, "name": row["name"],
                          "reasons": reasons})
    order = {"tax": 4, "phone": 2, "name": 1}
    return sorted(found, key=lambda s: -sum(order[r] for r in s["reasons"]))


# ---------------------------------------------------------------- writing

@contextmanager
def _whole(conn: sqlite3.Connection) -> Iterator[None]:
    """A write of several steps is saved whole or not at all: a refused request commits (auth.get_conn keeps its log), so its half would
    stay. Permissions are asked before it, so that a denial stays in the log."""
    savepoint(conn, "customers")
    try:
        yield
    except BaseException:
        rollback_savepoint(conn, "customers")
        raise
    release_savepoint(conn, "customers")

def _touch(conn: sqlite3.Connection, customer_id: str) -> None:
    conn.execute("UPDATE customers SET revision = revision + 1, updated_at = ? WHERE id = ?", (now_iso(), customer_id))


def _fresh(c: Mapping[str, Any], revision: int) -> None:
    if c["revision"] != revision:
        raise conflict("customer_moved", msg("moved"), current_revision=c["revision"])


def _begins_before_end(h: Mapping[str, Any], o: Mapping[str, Any]) -> bool:
    """Whether stay `h` begins before stay `o` is over. A day that a turnover split is in the dates of both, and their hours decide."""
    if not h.get("starts_on") or not o.get("ends_on") or h["starts_on"] != o["ends_on"]:
        return not h.get("starts_on") or not o.get("ends_on") or h["starts_on"] < o["ends_on"]
    return not (h.get("starts_at") and o.get("ends_at")) or h["starts_at"] < o["ends_at"]


def meet(a: Mapping[str, Any], b: Mapping[str, Any]) -> bool:
    """Whether the two stays have time in common."""
    return _begins_before_end(a, b) and _begins_before_end(b, a)


def left(h: Mapping[str, Any]) -> bool:
    """Whether the hour of a turnover inside his last day is over. His day may still go on."""
    return bool(h["ends_at"]) and h["ends_at"] <= eb._iso(eb.now_utc())


def running(h: Mapping[str, Any], today: str) -> bool:
    return ((h["starts_on"] is None or h["starts_on"] <= today) and (h["ends_on"] is None or h["ends_on"] >= today)
            and not (h["starts_at"] and h["starts_at"] > eb._iso(eb.now_utc())) and not left(h))


def overlapping(conn: sqlite3.Connection, h: Mapping[str, Any], own_id: str = "") -> list[dict[str, Any]]:
    """The other stays in the same place in the same period: of the unit and of its whole floor, or of the floor and its units."""
    unit = conn.execute("SELECT floor_id FROM tenant_units WHERE id = ?", (h["unit_id"],)).fetchone() if h["unit_id"] else None
    where, args = ("(h.unit_id = ? OR h.floor_id = ?)", (h["unit_id"], unit["floor_id"])) if unit else ("f.id = ?", (h["floor_id"],))
    return [o for o in (dict(r) for r in conn.execute(
        f"{_HOLDING_SQL} WHERE {where} AND h.id != ? AND (u.id IS NULL OR u.deleted_at IS NULL) "
        "AND (h.ends_on IS NULL OR ? IS NULL OR h.ends_on >= ?) AND (h.starts_on IS NULL OR ? IS NULL OR h.starts_on <= ?) ORDER BY h.rowid",
        (*args, own_id, h["starts_on"], h["starts_on"], h["ends_on"], h["ends_on"])).fetchall()) if meet(h, o)]


def shares(conn: sqlite3.Connection, h: Mapping[str, Any], other: Mapping[str, Any], own_id: str = "") -> bool:
    """Whether somebody confirmed that these two are in the place at the same time. It was said about the two who are there: after one of
    them left it lets in nobody else, and nobody back. A new stay says it for itself; a saved one (`own_id`) whose days change may go on
    beside whoever it already had days with, when one of the two was marked."""
    if not own_id:
        return bool(h["together"])
    was = dict(conn.execute("SELECT starts_on, ends_on, starts_at, ends_at, together FROM customer_holdings WHERE id = ?", (own_id,)).fetchone())
    return meet(was, other) and bool(was["together"] or other["together"])


# SITE-DELETE-CUSTOMER-2790: of a stay `h`, that its unit, its floor or its building was removed. The days that are over stay as they were.
PLACE_GONE = ("NOT EXISTS (SELECT 1 FROM floors f JOIN buildings b ON b.id = f.building_id LEFT JOIN tenant_units u ON u.id = h.unit_id "
              "WHERE f.id = COALESCE(h.floor_id, u.floor_id) AND f.deleted_at IS NULL AND b.deleted_at IS NULL AND u.deleted_at IS NULL)")


def _held(reach: Reach, h: Mapping[str, Any], own_id: str) -> None:
    """Refuse a holding over another one of the same place and period, or one of today and later in a place that was removed. His own unit does
    not keep a customer from taking its whole floor."""
    if (h["ends_on"] is None or h["ends_on"] >= _today(reach.conn)) and reach.conn.execute(
            f"SELECT {PLACE_GONE} FROM (SELECT ? AS unit_id, ? AS floor_id) h", (h["unit_id"], h["floor_id"])).fetchone()[0]:
        raise conflict("customer_place_gone", msg("place_gone"))
    row = next((o for o in overlapping(reach.conn, h, own_id) if not shares(reach.conn, h, o, own_id)
                and not (h["floor_id"] and o["unit_id"] and o["customer_id"] == h["customer_id"])), None)
    if row is not None:
        other = dict(reach.conn.execute(f"{_SQL} WHERE c.id = ?", (row["customer_id"],)).fetchone())
        raise conflict("customer_unit_held", msg("unit_held"), held_by=reach.named(other)["name"] if reach.sees(other) else None)


def _period(starts_on: str | None, ends_on: str | None) -> None:
    if starts_on and ends_on and ends_on < starts_on:
        raise ApiError(422, "validation", msg("period"), details={"fields": ["ends_on"]})


def _may_hold(reach: Reach, unit_id: str | None, floor_id: str | None) -> None:
    """404 for a place that is not there, and the caller's right to say who holds it."""
    row = reach.conn.execute("SELECT f.building_id FROM floors f JOIN buildings b ON b.id = f.building_id LEFT JOIN tenant_units u ON u.floor_id = f.id AND u.id = ? "
                             "WHERE f.deleted_at IS NULL AND b.deleted_at IS NULL AND ((? IS NOT NULL AND u.id IS NOT NULL AND u.deleted_at IS NULL) OR f.id = ?)",
                             (unit_id, unit_id, floor_id)).fetchone()
    if row is None:
        raise not_found(msg("not_found"))
    reach.place(row["building_id"])


def add_holding(reach: Reach, customer_id: str, *, unit_id: str | None = None, floor_id: str | None = None, starts_on: str | None = None,
                ends_on: str | None = None, together: bool = False, starts_at: str | None = None) -> str:
    """`starts_at`: the instant inside the first day he entered (the turnover)."""
    conn = reach.conn
    _may_hold(reach, unit_id, floor_id)
    _period(starts_on, ends_on)
    h = {"customer_id": customer_id, "unit_id": unit_id, "floor_id": floor_id, "starts_on": starts_on, "ends_on": ends_on, "together": together, "starts_at": starts_at}
    _held(reach, h, "")
    beside = together and any(o["customer_id"] != customer_id for o in overlapping(conn, h))  # said about somebody, not about an empty place
    hid, now = new_id(), now_iso()
    conn.execute("INSERT INTO customer_holdings(id, customer_id, unit_id, floor_id, starts_on, ends_on, together, starts_at, created_at, updated_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (hid, customer_id, unit_id, floor_id, starts_on, ends_on, int(beside), starts_at, now, now))
    _touch(conn, customer_id)
    return hid


def change_holding(reach: Reach, c: Mapping[str, Any], holding_id: str, revision: int, patch: Mapping[str, Any]) -> None:
    """Another start or end day of one stay. Ending it is how a tenant leaves: his accounts and his bills stay his.
    `ends_at` of the patch: the instant inside the last day (the turnover); another day without one is a whole day again."""
    h = next((h for h in holdings(reach.conn, c["id"]) if h["id"] == holding_id), None)
    if h is None:
        raise not_found(msg("not_found"))
    reach.place(h["building_id"])
    _fresh(c, revision)
    after = {**h, **{f"{side}_at": None for side in ("starts", "ends") if f"{side}_on" in patch}, **patch}
    _period(after["starts_on"], after["ends_on"])
    _held(reach, after, holding_id)
    reach.conn.execute("UPDATE customer_holdings SET starts_on = ?, ends_on = ?, starts_at = ?, ends_at = ?, updated_at = ? WHERE id = ?",
                       (after["starts_on"], after["ends_on"], after["starts_at"], after["ends_at"], now_iso(), holding_id))
    _touch(reach.conn, c["id"])


def _card_building(reach: Reach, card_id: str) -> str:
    row = reach.conn.execute("SELECT f.building_id FROM tenant_cards t JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id "
                             "WHERE t.id = ? AND t.removed_at IS NULL", (card_id,)).fetchone()
    if row is None:
        raise not_found(msg("not_found"))
    return row["building_id"]


def set_contact(reach: Reach, customer_id: str, card_id: str, sees_bills: bool | None = None) -> None:
    """A resident card of the customer; again with `sees_bills` to change what he sees, from then on without a last day. RESIDENT-BILLS-2790:
    the mark opens the customer's bills to that person, so turning it on asks for the bills permission too, of the water as well while it is
    on: nobody gives what he may not see himself."""
    reach.edits(_card_building(reach, card_id))
    if sees_bills:
        reach.needs_all_bills(customer_id)
    reach.conn.execute("INSERT INTO customer_contacts(customer_id, card_id, sees_bills, created_at) VALUES (?, ?, ?, ?) "
                       "ON CONFLICT(customer_id, card_id) DO UPDATE SET sees_bills = COALESCE(?, sees_bills), bills_until = CASE WHEN ? THEN bills_until END",
                       (customer_id, card_id, int(bool(sees_bills)), now_iso(), None if sees_bills is None else int(sees_bills), sees_bills is None))
    _touch(reach.conn, customer_id)


def remove_contact(reach: Reach, customer_id: str, card_id: str) -> None:
    row = next((p for p in contacts(reach.conn, customer_id) if p["card_id"] == card_id), None)
    if row is None:
        raise not_found(msg("not_found"))
    reach.edits(row["building_id"])
    reach.conn.execute("DELETE FROM customer_contacts WHERE customer_id = ? AND card_id = ?", (customer_id, card_id))
    _touch(reach.conn, customer_id)


def fill_in(conn: sqlite3.Connection, energy_customer_id: str, details: Mapping[str, Any]) -> list[str]:
    """What a billing customer does not have yet. What he has stays."""
    bills = eb.get_customer(conn, energy_customer_id)
    fresh = {k: v for k, v in details.items() if k in eb.CONTACT_FIELDS and v and not bills[k]}
    return eb.update_customer(conn, energy_customer_id, {**fresh, "base_revision": bills["revision"]}) if fresh else []


def billing_customer(reach: Reach, energy_customer_id: str) -> sqlite3.Row:
    """The billing customer somebody named. One of another building is as unknown as one that is nowhere."""
    return eb.get_customer(reach.conn, energy_customer_id if reach.span.sees(None, energy_customer_id, *reach.EDITS) else "")


def _link_billing(reach: Reach, customer_id: str, energy_customer_id: str) -> None:
    """The billing customer holds the details from now on; the copy here is emptied. Nothing is lost: what the bills did not have goes over
    to them, and where the two differ the bills keep theirs and `before_bills` this one. The log has the names of the fields only."""
    reach.edits_bills()
    bills = billing_customer(reach, energy_customer_id)  # 404 for one that is not there or was closed
    if not reach.span.all_of(customer_id, energy_customer_id, *reach.EDITS):  # two halves are joined by whoever keeps both of them whole
        require(reach.conn, reach.principal, "energy.manage", INSTALLATION)
    if reach.conn.execute("SELECT 1 FROM customers WHERE energy_customer_id = ?", (energy_customer_id,)).fetchone():
        raise conflict("customer_billing_taken", msg("billing_taken"))
    row = reach.conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
    was = {k: row[k] for k in DETAILS if row[k]}
    only_here, differs = joined_details(row, bills)
    filled = fill_in(reach.conn, energy_customer_id, {k: was[k] for k in only_here})
    reach.conn.execute(f"UPDATE customers SET energy_customer_id = ?, bills_lost_at = NULL, before_bills = ?, {', '.join(f'{k} = ?' for k in DETAILS)} WHERE id = ?",
                       (energy_customer_id, json.dumps({"was": was, "filled": filled}, ensure_ascii=False) if filled or differs else None, *("" for _ in DETAILS), customer_id))
    if filled or differs:
        audit(reach.conn, actor=reach.principal, action="customers.details.joined", decision="allowed", resource_type="customer", resource_id=customer_id,
              details={"billing": energy_customer_id, "filled": filled, "differs": differs})


def create(reach: Reach, body: Mapping[str, Any]) -> str:
    """A customer with what is already known of him: his places, his people and, from the bills' side, his billing customer.
    `not_same`: the ids somebody answered "another customer" about."""
    conn, eid = reach.conn, body.get("energy_customer_id")
    places = body.get("holdings") or []
    if not places or eid:
        reach.needs("energy.manage")
    for h in places:
        _may_hold(reach, h.get("unit_id"), h.get("floor_id"))
    for card_id in body.get("contacts") or []:
        reach.edits(_card_building(reach, card_id))
    not_same = body.get("not_same") or []
    same = [] if eid else same_as(reach, body, not_same)
    if same:
        raise conflict("customer_same", msg("same"), same=same)
    with _whole(conn):
        return _create(reach, body, places, eid, not_same)


def _create(reach: Reach, body: Mapping[str, Any], places: list[dict[str, Any]], eid: str | None, not_same: list[str]) -> str:
    conn, cid, now = reach.conn, new_id(), now_iso()
    conn.execute(f"INSERT INTO customers(id, kind, {', '.join(DETAILS)}, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (cid, body.get("kind") or "person", *((body.get(k) or "").strip() for k in DETAILS), reach.principal.user_id, now, now))
    for h in places:
        add_holding(reach, cid, **h)
    for card_id in body.get("contacts") or []:
        set_contact(reach, cid, card_id)
    if eid:
        _link_billing(reach, cid, eid)
    for other in not_same:
        if reach.reads_billing(other) and conn.execute("SELECT 1 FROM energy_customers WHERE id = ?", (other,)).fetchone():
            for h in places:
                if h.get("unit_id"):
                    _answer_no(conn, other, h["unit_id"], reach.principal.user_id)
    return cid


def update(reach: Reach, c: Mapping[str, Any], revision: int, patch: Mapping[str, Any]) -> list[str]:
    """The details, wherever they live. Returns the names of the changed fields."""
    reach.edits_details(c, [k for k, v in patch.items() if v is not None])
    _fresh(c, revision)
    details = {k: v.strip() for k, v in patch.items() if k in DETAILS and v is not None}
    if c["billing_closed"] and details and not set(details) - {"phone", "email"}:  # his number was closed, and he is still reached here
        reach.conn.execute(f"UPDATE energy_customers SET {', '.join(f'{k} = ?' for k in details)}, revision = revision + 1, updated_at = ? WHERE id = ?",
                           (*details.values(), now_iso(), c["energy_customer_id"]))
        details = {}
    if c["energy_customer_id"] and details:
        eb.update_customer(reach.conn, c["energy_customer_id"], {**details, "base_revision": eb.get_customer(reach.conn, c["energy_customer_id"])["revision"]})
        details = {}
    own = {**details, **({"kind": patch["kind"]} if patch.get("kind") else {})}
    if own:
        reach.conn.execute(f"UPDATE customers SET {', '.join(f'{k} = ?' for k in own)} WHERE id = ?", (*own.values(), c["id"]))
    _touch(reach.conn, c["id"])
    saved = sorted(k for k, v in patch.items() if v is not None)
    left_over.decided(reach.conn, c, patch)
    return saved


def reopen_billing(reach: Reach, c: Mapping[str, Any]) -> None:
    """His billing customer was removed while his people live there, and he gets bills again: under the number he had, beside the old ones."""
    reach.edits_bills()
    if not reach.whole(c):  # one number, for all his places
        require(reach.conn, reach.principal, "energy.manage", INSTALLATION)
    reach.conn.execute("UPDATE energy_customers SET deleted_at = NULL, revision = revision + 1, updated_at = ? WHERE id = ?", (now_iso(), c["energy_customer_id"]))


def open_billing(reach: Reach, c: Mapping[str, Any], revision: int) -> None:
    """His first account: a billing customer with a number of its own, made of the details he has."""
    reach.needs_whole(c)
    _fresh(c, revision)
    if c["billing_closed"]:
        reopen_billing(reach, c)
    elif c["energy_customer_id"]:
        raise conflict("customer_has_billing", msg("has_billing"))
    else:
        _link_billing(reach, c["id"], eb.create_customer(reach.conn, reach.principal.user_id, {k: c[k] for k in DETAILS}))
    _touch(reach.conn, c["id"])


# ---------------------------------------------------------------- the first matching of what exists already

def _answer_no(conn: sqlite3.Connection, energy_customer_id: str, unit_id: str, user_id: str | None) -> None:
    conn.execute("INSERT OR IGNORE INTO customer_not_same(energy_customer_id, unit_id, decided_by, decided_at) VALUES (?, ?, ?, ?)",
                 (energy_customer_id, unit_id, user_id, now_iso()))


def suggestions(reach: Reach) -> list[dict[str, Any]]:
    """Billing customers without a customer that look like the people of a unit: by phone, where this caller may see phones, and by name; a
    unit number in the address only makes one of these stronger. Nothing is linked here. The surest first."""
    reach.needs("energy.manage")
    conn = reach.conn
    if not reach.tenants:
        return []
    cards = [dict(r) for r in conn.execute(
        "SELECT t.id, t.name, t.phone, t.unit_id, u.label, u.kind, f.name AS floor_name, f.building_id, b.name AS building_name FROM tenant_cards t "
        "JOIN tenant_units u ON u.id = t.unit_id JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
        "WHERE t.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL ORDER BY b.name, u.sort_order, u.label, t.rowid"
    ).fetchall()]
    cards = add_names(conn, [c for c in cards if reach.keeps(c["building_id"])])
    by_phone: dict[str, list[dict[str, Any]]] = {}
    by_name: dict[str, list[dict[str, Any]]] = {}
    names = {c["id"]: (n, c["name"]) for n, c in enumerate(cards)}
    for c in cards:
        if reach.viewer.sees_phones(c["building_id"]):
            by_phone.setdefault(c["phone"], []).append(c)
        by_name.setdefault(plain_name(c["name"]), []).append(c)
    no = {tuple(r) for r in conn.execute("SELECT energy_customer_id, unit_id FROM customer_not_same").fetchall()}
    waiting, out = _waiting(conn), []
    for e in conn.execute("SELECT e.* FROM energy_customers e WHERE e.deleted_at IS NULL AND NOT EXISTS "
                          "(SELECT 1 FROM customers c WHERE c.energy_customer_id = e.id) ORDER BY e.customer_number").fetchall():
        if not reach.span.all_of(None, e["id"], *reach.EDITS):
            continue
        units: dict[str, dict[str, Any]] = {}
        phone, name = phone_digits(e["phone"]), plain_name(e["name"])
        for why, people in (("phone", by_phone.get(phone, []) if phone else []), ("name", by_name.get(name, []) if name else [])):
            for c in people:
                s = units.setdefault(c["unit_id"], {"card_ids": [], "reasons": [], "card": c})
                s["card_ids"] += [c["id"]] if c["id"] not in s["card_ids"] else []
                s["reasons"] += [why] if why not in s["reasons"] else []
        for unit_id, s in units.items():
            if (e["id"], unit_id) in no:
                continue
            c, holder = s["card"], waiting.get(unit_id)
            only_here, differs = joined_details(holder, e) if holder else ([], [])
            reasons = s["reasons"] + (["unit"] if c["label"].lower() in re.findall(r"[^\W_]+", e["address"].lower()) else [])
            out.append({"energy_customer_id": e["id"], "customer_number": e["customer_number"], "name": e["name"], "unit_id": unit_id, "label": c["label"],
                        "kind": c["kind"], "unit_name": c["unit_name"], "floor_name": c["floor_name"], "building_id": c["building_id"], "building_name": c["building_name"],
                        "card_ids": s["card_ids"], "people": [name for _, name in sorted(names[i] for i in s["card_ids"])], "reasons": reasons,
                        "adds": sorted(only_here), "differs": [{"field": k, "bills": e[k], "residents": holder[k]} for k in differs],
                        "sure": is_sure(reasons) and not set(differs) - {"name"}})
    return sorted(out, key=lambda s: not s["sure"])


def _waiting(conn: sqlite3.Connection, unit_id: str | None = None) -> dict[str, sqlite3.Row]:
    """{unit: its customer who has no billing customer}, of one unit or of all: the one a match with the unit joins, the first when there are more."""
    rows = conn.execute("SELECT h.unit_id, c.* FROM customer_holdings h JOIN customers c ON c.id = h.customer_id WHERE h.unit_id IS NOT NULL AND h.ends_on IS NULL "
                        f"AND c.energy_customer_id IS NULL {'AND h.unit_id = ? ' if unit_id else ''}ORDER BY h.rowid DESC", (unit_id,) if unit_id else ()).fetchall()
    return {r["unit_id"]: r for r in rows}


def answers(reach: Reach, items: list[dict[str, Any]]) -> list[str | None]:
    """The answers to several suggestions: all of them are saved, or none. Returns the customer of each (None: "not the same")."""
    reach.needs("energy.manage")
    for a in items:
        unit = reach.conn.execute("SELECT f.building_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.id = ? AND u.deleted_at IS NULL",
                                  (a["unit_id"],)).fetchone()
        if unit is None:
            raise not_found(msg("not_found"))
        for building_id in {unit["building_id"], *(_card_building(reach, card_id) for card_id in a["card_ids"])}:
            reach.edits(building_id)
    with _whole(reach.conn):
        return [_answer(reach, **a) for a in items]


def _answer(reach: Reach, energy_customer_id: str, unit_id: str, card_ids: list[str], same: bool) -> str | None:
    """One answer. Yes: the unit's customer when there is one without a number, else a new one, gets the billing customer
    and the people. He holds the unit since the first of them came - unknown as long as one of the dates is. Returns the customer."""
    conn = reach.conn
    e = billing_customer(reach, energy_customer_id)
    if not same:
        _answer_no(conn, energy_customer_id, unit_id, reach.principal.user_id)
        return None
    holder = _waiting(conn, unit_id).get(unit_id)
    if holder is not None:
        _link_billing(reach, holder["id"], energy_customer_id)
        for card_id in card_ids:
            set_contact(reach, holder["id"], card_id)
        return str(holder["id"])
    came = [r[0] for r in conn.execute(f"SELECT lives_from FROM tenant_cards WHERE id IN ({','.join('?' * len(card_ids))})", card_ids).fetchall()]
    since = min(came) if came and all(came) else None
    return create(reach, {"name": e["name"], "energy_customer_id": energy_customer_id, "contacts": card_ids,
                          "holdings": [{"unit_id": unit_id, "starts_on": since}]})


# ---------------------------------------------------------------- privacy

def forget_card(conn: sqlite3.Connection, card: Mapping[str, Any]) -> None:
    """A resident card is purged (an erasure, or the retention after he left; services/tenants/privacy.purge_card, before the card's own
    columns are cleared). He leaves his customers. A private customer without bills goes with his last resident; one that was named after
    him takes the name of who stays. The details of a billing customer stay: the bills must be kept by law. The same holds for a
    private customer without bills that was made from his card, or that he was in before (`_former`). One that says another name by now is
    not his any more, and what it still says of him goes (services/customer_left_over.py). Somebody who has another card here, with this name and
    this number, only leaves the customers of this card: what they say is of who is here."""
    lives_here, left = _has_another_card(conn, card), []
    for (cid,) in conn.execute("SELECT customer_id FROM customer_contacts WHERE card_id = ?", (card["id"],)).fetchall():
        conn.execute("DELETE FROM customer_contacts WHERE customer_id = ? AND card_id = ?", (cid, card["id"]))
        c = conn.execute("SELECT * FROM customers WHERE id = ?", (cid,)).fetchone()
        stays = contacts(conn, cid)
        if c["energy_customer_id"] is None and c["kind"] == "person":
            if not stays and not (lives_here and left_over.somebody_has(conn, cid, card["id"], card["phone"])):
                conn.execute("DELETE FROM customers WHERE id = ?", (cid,))
                continue
            left.append(cid)
            if not lives_here and "name" in shared(facts(dict(c)), {"name": card["name"]}):
                _named_after(conn, card, c, _who_stays(stays))
        if c["before_bills"] and not lives_here and ((c["kind"] == "person" and not stays) or shared(facts(json.loads(c["before_bills"])["was"]), {"name": card["name"], "phone": card["phone"]})):
            conn.execute("UPDATE customers SET before_bills = NULL WHERE id = ?", (cid,))
        _told(conn, cid)
    if lives_here:
        return
    for cid, was in conn.execute("SELECT id, before_bills FROM customers WHERE before_bills IS NOT NULL").fetchall():  # he was taken off the customer before
        if "phone" in shared(facts(json.loads(was)["was"]), {"phone": card["phone"]}):
            conn.execute("UPDATE customers SET before_bills = NULL WHERE id = ?", (cid,))
    for c, stays in _former(conn, card):
        if stays:
            _named_after(conn, card, c, _who_stays(stays))
            _told(conn, c["id"])
        else:
            conn.execute("DELETE FROM customers WHERE id = ?", (c["id"],))
    left_over.forget(conn, card, left)


def _told(conn: sqlite3.Connection, customer_id: str) -> None:
    """A form that was opened before is told. Not `_touch`: `updated_at` stays the last word of the office, and the log is read up to it."""
    conn.execute("UPDATE customers SET revision = revision + 1 WHERE id = ?", (customer_id,))


def taken_off(conn: sqlite3.Connection, card_id: str) -> set[str]:
    """The customers this resident was taken off, as far as the log goes back, and the ones he left for the next customer of the unit."""
    from .customer_turnover import moved_from

    return moved_from(conn, card_id) | {r[0] for r in conn.execute(
        "SELECT resource_id FROM audit_log WHERE action = 'customers.contact.remove' AND json_extract(details_json, '$.card') = ?", (card_id,)).fetchall()}


def erased_at(conn: sqlite3.Connection, card_id: str) -> tuple[str | None, int | None]:
    """When this resident was erased before, if he was (the restore of an older backup erases him again), and the first row of the log after it."""
    at = conn.execute("SELECT MIN(at) FROM tenant_activity WHERE card_id = ? AND action = 'card.purged'", (card_id,)).fetchone()[0]
    return at, at and conn.execute("SELECT MIN(id) FROM audit_log WHERE at > ? OR id > (SELECT MIN(id) FROM audit_log WHERE resource_type = 'tenant_card' "
                                   "AND resource_id = ? AND action = 'tenants.privacy.erase')", (at, card_id)).fetchone()[0]


def _has_another_card(conn: sqlite3.Connection, card: Mapping[str, Any]) -> bool:
    """He lives here in another card: he moved, or he came back."""
    return bool(card["phone"]) and any(_alike("name", r[0], card["name"]) for r in conn.execute(
        "SELECT name FROM tenant_cards WHERE phone = ? AND id != ? AND removed_at IS NULL AND purged_at IS NULL", (card["phone"], card["id"])).fetchall())


def _who_stays(people: list[dict[str, Any]]) -> dict[str, Any]:
    """Of the people who are left in a customer: the first who lives here, and only without one, somebody who left."""
    return next((p for p in people if p["removed_at"] is None), people[0])


def _named_after(conn: sqlite3.Connection, card: Mapping[str, Any], c: Mapping[str, Any], who: Mapping[str, Any]) -> None:
    """A customer that said who was erased says who stays in it, and nothing else of him. The office is asked about what was typed for somebody
    else, before the name became his."""
    asked = left_over.of_others(conn, c)
    stays = {"name", *asked, *(["phone"] if left_over.somebody_has(conn, c["id"], card["id"], c["phone"]) else [])}
    goes = [k for k in DETAILS if k not in stays]
    conn.execute(f"UPDATE customers SET name = ?, {', '.join(f'{k} = ?' for k in goes)} WHERE id = ?", (who["name"], *[""] * len(goes), c["id"]))
    left_over.ask(conn, c["id"], card["id"], asked)


def _former(conn: sqlite3.Connection, card: Mapping[str, Any]) -> list[tuple[dict[str, Any], list[dict[str, Any]]]]:
    """The private customers without bills that still say this resident, each with the people in it: his name, with his number or with the log
    saying that he was taken off. The name alone is not enough: one of the same name who stays is meant himself. A customer made after the resident was
    erased, and what was written since, are of somebody who is here now."""
    was_in, (gone_at, after) = taken_off(conn, card["id"]), erased_at(conn, card["id"])
    out = []
    for c in conn.execute("SELECT * FROM customers WHERE kind = 'person' AND energy_customer_id IS NULL AND created_at <= COALESCE(?, created_at)", (gone_at,)).fetchall():
        same = shared(facts(dict(c)), {"name": card["name"], "phone": card["phone"]})
        if after and same:
            same = [k for k in same if k not in left_over.Said(conn, c).written_from(after)]
        if "name" in same and ("phone" in same or c["id"] in was_in):
            stays = contacts(conn, c["id"])
            if "phone" in same or not any(_alike("name", p["name"], card["name"]) for p in stays):
                out.append((dict(c), stays))
    return out
