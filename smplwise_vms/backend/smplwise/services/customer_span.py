"""CUSTOMER-ROLE-2800, stage 2 (docs/changes/CUSTOMER-ROLE-2800.md): the part of the customers that belongs to the buildings one person keeps.

`customers.manage` and `customers.bills` are given for the whole installation, for a site or for a building. An account, a bill and a
customer have no building of their own, so it is worked out here:

* an account belongs where its meters stand, and to nobody who keeps only some of them. A meter without a place counts by the customer,
  when all he has is in one building;
* a bill belongs where its account does;
* a customer is seen where he holds or held a place, has a person, or has an account that is seen; what is seen of him is that part alone;
* what has no building is for whoever holds the whole installation. A customer nobody placed yet is also for whoever opened him.

A block on a building wins over a role for the whole installation. Whoever holds the permission an action always asked for (`energy.manage`
and its like, for the whole installation) is not limited here at all: every set below is None for them.

`permissions`: any one of them is enough, as in the gate of the route that asks."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from functools import cached_property
from typing import Any, Callable, Iterable, Iterator, Mapping, Sequence, TypeVar

from ..errors import ApiError, conflict
from ..i18n import t
from ..rbac import INSTALLATION, Decision, Evaluator, Principal, authorize, require
from . import energy_formula as fx
from .customer_rights import BILLS_ROUTES, INSTEAD
from .meter_places import Places

MEDIA = ("energy", "water")
READS = {m: (f"{m}.view", f"{m}.manage", f"{m}.bills") for m in MEDIA}  # any one of them opens the lists of the accounts
BY_BUILDING = frozenset({"tenants.manage"})  # a permission that is asked of a building; the others are asked of the installation, whatever smaller they were given for
T = TypeVar("T")


class Span:
    """One caller inside one request. What is read of the customers is read again after a write of the same connection. `own` False: only what
    the two permissions open, whatever else he holds (`by_role`)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, own: bool = True) -> None:
        self.conn, self.principal, self._own, self._judge = conn, principal, own, Evaluator(conn, principal)
        self._rights: dict[Any, Any] = {}
        self._read: dict[Any, Any] = {}
        self._at = -1

    def _once(self, key: Any, read: Callable[[], T]) -> T:
        if self._at != self.conn.total_changes:
            self._read, self._at = {}, self.conn.total_changes
        if key not in self._read:
            self._read[key] = read()
        found: T = self._read[key]
        return found

    @cached_property
    def by_role(self) -> Span:
        """The same caller by the two permissions alone: for a read whose own permission has a page, and that page is closed to him."""
        return Span(self.conn, self.principal, own=False)

    # ---------------------------------------------------------------- where

    def _asked(self, permission: str, target: tuple[str, str]) -> Decision:
        key = (permission, target)
        if key not in self._rights:
            self._rights[key] = self._judge.authorize(permission, target)
        return self._rights[key]

    def _allows(self, permission: str, target: tuple[str, str] = INSTALLATION) -> bool:
        return self._own and self._asked(permission, target).allowed

    def _instead(self, permission: str, target: tuple[str, str] = INSTALLATION, pages: bool = True) -> str | None:
        """Which of the two opens what `permission` opens there, while the pages of the bills of that utility are open to this person (`pages`
        False: whatever they are). None while the customers are switched off, and for somebody who was blocked there from the permission itself:
        a block wins over whatever stands instead."""
        from .customers import enabled

        if not self._once("on", lambda: enabled(self.conn)) or self._asked(permission, target).reason == "explicit_deny":
            return None
        other = next((p for p in INSTEAD.get(permission, ()) if self._asked(p, target).allowed), None)
        return other if other is None or not pages or self._page_open(permission) else None

    def _page_open(self, permission: str) -> bool:
        from .page_access import routes_open

        bills = BILLS_ROUTES.get(permission.partition(".")[0])
        return bills is None or self._once(("page", bills), lambda: bool(routes_open(self.conn, self.principal, (bills,))))

    def _live(self) -> frozenset[str]:
        return self._once("live", lambda: frozenset(r[0] for r in self.conn.execute(
            "SELECT b.id FROM buildings b JOIN sites s ON s.id = b.site_id WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL").fetchall()))

    def grant(self, permission: str, target: tuple[str, str] = INSTALLATION, pages: bool = True) -> tuple[str, tuple[str, str]] | None:
        """What stands instead of `permission` and where: for this target, or (the installation) for the most this caller has."""
        for at in [target, *([("building", b) for b in sorted(self._live())] if target == INSTALLATION else [])]:
            p = self._instead(permission, at, pages)
            if p is not None:
                return p, at
        return None

    def buildings(self, *permissions: str) -> frozenset[str] | None:
        """The buildings where this caller may do what one of the permissions opens. None: everywhere, and what has no building too."""
        found: set[str] = set()
        for permission in permissions:
            if self._allows(permission):
                return None
            here = {b for b in self._live() if self._instead(permission, ("building", b)) or permission in BY_BUILDING and self._allows(permission, ("building", b))}
            if here == self._live() and self._instead(permission):
                return None
            found |= here
        return frozenset(found)

    def anywhere(self, *permissions: str) -> bool:
        return self.buildings(*permissions) != frozenset() or self._loose(permissions)

    def at(self, building_id: str | None, *permissions: str) -> bool:
        mine = self.buildings(*permissions)
        return mine is None or (building_id in mine if building_id in self._live() else self._loose(permissions))

    def _loose(self, permissions: Iterable[str]) -> bool:
        """Whether what has no building is this caller's too."""
        return any(self._allows(p) or self._instead(p) for p in permissions)

    # ---------------------------------------------------------------- whose

    def _of_customer(self) -> dict[str, frozenset[str]]:
        """{customer: the buildings of the places he holds or held, and of his people}."""
        def read() -> dict[str, frozenset[str]]:
            out: dict[str, set[str]] = {}
            for sql in ("SELECT h.customer_id, f.building_id FROM customer_holdings h LEFT JOIN tenant_units u ON u.id = h.unit_id "
                        "JOIN floors f ON f.id = COALESCE(h.floor_id, u.floor_id)",
                        "SELECT k.customer_id, f.building_id FROM customer_contacts k JOIN tenant_cards t ON t.id = k.card_id JOIN tenant_units u ON u.id = t.unit_id "
                        "JOIN floors f ON f.id = u.floor_id WHERE t.purged_at IS NULL"):
                for customer, building in self.conn.execute(sql).fetchall():
                    if building in self._live():
                        out.setdefault(customer, set()).add(building)
            return {c: frozenset(b) for c, b in out.items()}
        return self._once("customers", read)

    def _linked(self) -> tuple[dict[str, str], dict[str, str]]:
        """({billing customer: customer}, {customer: billing customer})."""
        def read() -> tuple[dict[str, str], dict[str, str]]:
            rows = self.conn.execute("SELECT id, energy_customer_id FROM customers WHERE energy_customer_id IS NOT NULL").fetchall()
            return {r[1]: r[0] for r in rows}, {r[0]: r[1] for r in rows}
        return self._once("linked", read)

    def _homes(self, medium: str) -> dict[str, tuple[str, frozenset[str | None]]]:
        """{account: (its billing customer, where its meters stand; None among them: nobody knows)}, of the removed ones too, whose bills are kept."""
        def read() -> dict[str, tuple[str, frozenset[str | None]]]:
            places = Places(self.conn)
            stand = {r["id"]: at[0].building_id if (at := places.of(r["floor_id"], r["unit_id"])) else None
                     for r in self.conn.execute(f"SELECT id, floor_id, unit_id FROM {medium}_meters").fetchall()}
            out = {}
            for a in self.conn.execute(f"SELECT id, customer_id, formula_json FROM {medium}_accounts").fetchall():
                homes: set[str | None] = {stand.get(m) for m in fx.meter_ids(json.loads(a["formula_json"]))} or {None}
                his = self._of_customer().get(self._linked()[0].get(a["customer_id"], ""), frozenset())
                if None in homes:  # somewhere in one of his buildings: a block of any of them counts
                    homes = homes - {None} | his if len(his) == 1 else homes | his
                out[a["id"]] = (a["customer_id"], frozenset(homes))
            return out
        return self._once(("homes", medium), read)

    def accounts(self, medium: str, *permissions: str) -> frozenset[str] | None:
        """The accounts that belong to this caller's buildings, each with all of its meters. None: every account."""
        mine = self.buildings(*permissions)
        if mine is None:
            return None
        loose = self._loose(permissions)
        return self._once((medium, permissions), lambda: frozenset(
            a for a, (_, homes) in self._homes(medium).items() if all(b in mine if b else loose for b in homes)))

    def read_accounts(self, medium: str) -> frozenset[str] | None:
        """As `accounts`, for the lists: by any one of the permissions that open them."""
        return self.accounts(medium, *READS[medium])

    def placed(self, medium: str, account_id: str) -> bool:
        """Whether it is known where every meter of an account stands."""
        return None not in self._homes(medium).get(account_id, ("", frozenset({None})))[1]

    def account(self, medium: str, account_id: str, *permissions: str) -> bool:
        mine = self.accounts(medium, *permissions)
        return mine is None or account_id in mine

    def _where(self, cid: str | None, eid: str | None) -> set[str | None]:
        """Every building a customer has something in; None among them: an account nobody can place."""
        by_billing, by_customer = self._linked()
        cid, eid = cid or by_billing.get(eid or ""), eid or by_customer.get(cid or "")

        def read() -> dict[str, set[str | None]]:
            out: dict[str, set[str | None]] = {}
            for medium in MEDIA:
                for customer, homes in self._homes(medium).values():
                    out.setdefault(customer, set()).update(homes)
            return out
        return {*self._of_customer().get(cid or "", ()), *self._once("accounts of", read).get(eid or "", ())}

    def sees(self, cid: str | None, eid: str | None, *permissions: str) -> bool:
        """Whether a customer (`cid`), or a billing customer nobody linked yet (`eid` alone), has a part in this caller's buildings."""
        mine = self.buildings(*permissions)
        if mine is None:
            return True
        where = self._where(cid, eid)
        if where - {None}:
            return bool(where & mine)
        return self._loose(permissions) or bool(mine) and not where and self._opened(cid, eid)

    def all_of(self, cid: str | None, eid: str | None, *permissions: str) -> bool:
        """Whether no part of him is outside this caller's buildings: only then his own details are changed."""
        mine = self.buildings(*permissions)
        return mine is None or self.sees(cid, eid, *permissions) and all(b in mine if b else self._loose(permissions) for b in self._where(cid, eid))

    def _opened(self, cid: str | None, eid: str | None) -> bool:
        """Whoever types a customer goes on with him before he has a place."""
        cid = cid or self._linked()[0].get(eid or "")
        by = self.conn.execute("SELECT created_by FROM customers WHERE id = ?" if cid else "SELECT created_by FROM energy_customers WHERE id = ?", (cid or eid,)).fetchone()
        return bool(by and by[0] and by[0] == self.principal.user_id)

    def billing_customers(self, *permissions: str) -> frozenset[str] | None:
        """The billing customers this caller sees. None: all of them."""
        if self.buildings(*permissions) is None:
            return None
        return self._once(("billing", permissions), lambda: frozenset(
            r[0] for r in self.conn.execute("SELECT id FROM energy_customers").fetchall() if self.sees(None, r[0], *permissions)))

    def read_customers(self) -> frozenset[str] | None:
        """As `billing_customers`, for the electricity's list of them."""
        return self.billing_customers(*READS["energy"])

    # ---------------------------------------------------------------- what an account is made of

    def meters(self, medium: str, *permissions: str) -> frozenset[str] | None:
        mine = self.buildings(*permissions)
        if mine is None:
            return None
        places, loose = Places(self.conn), self._loose(permissions)
        placed = {r["id"]: places.of(r["floor_id"], r["unit_id"]) for r in self.conn.execute(f"SELECT id, floor_id, unit_id FROM {medium}_meters").fetchall()}
        return frozenset(m for m, at in placed.items() if (at[0].building_id in mine if at else loose))

    def readings(self, provider: Any, medium: str, *permissions: str, also: Iterable[str] = ()) -> Any:
        """The readings a formula of this caller is compiled over: a meter of another building is as unknown as one that is nowhere.
        `also`: what the account counts already."""
        mine = self.meters(medium, *permissions)
        return provider if mine is None else _Within(provider, mine | set(also))


# the part of a path that names one thing of the customers, and how the same route answers for one that is nowhere
NAMED: dict[str, Callable[[sqlite3.Connection, str], Any]] = {"aid": lambda conn, m: _module(m).get_account(conn, ""), "bid": lambda conn, m: _module(m).get_bill(conn, ""),
                                                              "cid": lambda conn, m: _module("energy").get_customer(conn, "")}


def _module(medium: str) -> Any:
    from . import energy_billing, water_billing

    return water_billing if medium == "water" else energy_billing


def let_in(conn: sqlite3.Connection, principal: Principal, medium: str, named: Mapping[str, str], permissions: tuple[str, ...], alone: tuple[str, ...] = ()) -> None:
    """The gate of a billing route that the two permissions open too: the audited 403 without any of `permissions`, for the installation or
    for one building. `alone`: permissions that open it, and nothing stands instead of them. `named`: the ids of the path. For somebody who
    keeps some of the buildings, a thing of another one and a thing that is nowhere are refused here, both in the same words, before
    anything else of the request is read."""
    if any(authorize(conn, principal, p, INSTALLATION).allowed for p in alone):
        return
    span = Span(conn, principal)
    if not span.anywhere(*permissions):
        require(conn, principal, (*alone, *permissions)[0], INSTALLATION)
    for part, nowhere in NAMED.items():
        if part in named and not _hers(span, medium, part, named[part], permissions):
            nowhere(conn, medium)


def _hers(span: Span, medium: str, part: str, key: str, permissions: tuple[str, ...]) -> bool:
    if part == "cid":
        mine = span.billing_customers(*permissions)
        return mine is None or key in mine
    if part == "bid":
        row = span.conn.execute(f"SELECT account_id FROM {medium}_bills WHERE id = ?", (key,)).fetchone()
        key = row[0] if row else ""
    return span.account(medium, key, *permissions)


def refuse_shared(conn: sqlite3.Connection, principal: Principal, span: Span, eid: str, manage: str) -> None:
    """The details of a customer are one set for all his places: with a part of him outside this caller's buildings they are changed by
    whoever keeps that part too (the audited 403)."""
    if not span.all_of(None, eid, manage):
        require(conn, principal, manage, INSTALLATION)


def as_form(span: Span, out: dict[str, Any], manage: str, *reads: str) -> dict[str, Any]:
    """A billing customer as the form of his details gets him: whether this caller changes them (as `refuse_shared`), and the free text for whoever
    keeps all of him; anybody else is told that there is one."""
    if "notes" in out and not span.all_of(None, out["id"], *reads) and out.pop("notes"):
        out["notes_hidden"] = True
    return {**out, "can_edit": span.all_of(None, out["id"], manage)}


@contextmanager
def unnamed(span: Span, medium: str) -> Iterator[None]:
    """A refusal that names another account of the same customer (services/account_span.refuse_second) names it to whoever sees that account."""
    try:
        yield
    except ApiError as e:
        mine = span.read_accounts(medium)
        if e.code != "account_exists" or mine is None or e.details["account_id"] in mine:
            raise
        raise conflict(e.code, t("account_span.exists_elsewhere"), meter_id=e.details["meter_id"]) from None


def account_body(conn: sqlite3.Connection, span: Span, body: Mapping[str, Any], manage: str) -> None:
    """The customer an account is opened for or moved to: one of another building is as unknown as one that is nowhere."""
    eid, mine = body.get("customer_id"), span.billing_customers(manage)
    if eid is not None and mine is not None and eid not in mine:
        NAMED["cid"](conn, "energy")


class _Within:
    def __init__(self, provider: Any, meters: frozenset[str]) -> None:
        self._provider, self._meters = provider, meters

    def __getattr__(self, name: str) -> Any:
        return getattr(self._provider, name)

    def list_meters(self, **how: Any) -> list[Any]:
        return [m for m in self._provider.list_meters(**how) if m.id in self._meters]


# where a bill is searched: its number, the account, and the customer as he is called now and as the bill has him
BILL_TEXTS = ("b.number", "a.name", "c.name", "c.customer_number", "json_extract(b.snapshot_json, '$.customer.name')")


def typed(q: str, columns: Sequence[str]) -> tuple[str, list[Any]]:
    """The condition that one of these holds what a person typed in a search; what he typed is only text (WATER-BILLS-200-2820)."""
    text = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return "(" + " OR ".join(f"{c} LIKE ? ESCAPE '\\'" for c in columns) + ")", [f"%{text}%"] * len(columns)


AFTER_BILL = r"^\d{4}-\d{2}-\d{2}~[^~]+~[^~]+$"  # the place of a bill in its list, as `one_answer` writes it
NEWEST = ("b.period_end", "b.created_at", "b.id")


def one_answer(conn: sqlite3.Connection, sql: str, args: Sequence[Any], keys: Sequence[str], after: str | None, limit: int, offset: int,
               order: str = "DESC") -> tuple[list[sqlite3.Row], str | None]:
    """(the rows of one answer of a list, the place where a reading of all of it goes on; None: there are no more). `after` is such a place:
    a row that came or went since the answer before moves no other one, as it does with `offset`. `keys` tell every two rows apart."""
    values = [*args]
    if after:
        sql += f" AND ({', '.join(keys)}) {'<' if order == 'DESC' else '>'} ({', '.join('?' * len(keys))})"
        values += after.split("~")
    rows = conn.execute(f"{sql} ORDER BY {', '.join(f'{k} {order}' for k in keys)} LIMIT ? OFFSET ?", (*values, limit + 1, offset)).fetchall()
    shown = rows[:limit]
    return shown, "~".join(shown[-1][k.rpartition(".")[2]] for k in keys) if len(rows) > limit else None


def among(column: str, ids: Iterable[str] | None) -> tuple[str, list[Any]]:
    """The condition of a query that reads these alone, with its value; nothing for None (all)."""
    return ("", []) if ids is None else (f" AND {column} IN (SELECT value FROM json_each(?))", [json.dumps(sorted(ids))])
