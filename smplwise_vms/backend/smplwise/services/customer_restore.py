"""CUSTOMER-CARD-2780: a backup from before the customers is restored over customers that exist by now (services/backup.restore).

The customers stay, because the archive does not know them (tenants/backup_lists.KEEP_WHEN_ABSENT). The billing customers, the units and the
residents are the archive's, and whoever was added after it was made is gone. A customer never points at one of these: the link is taken off,
and his name and details - which lived in the billing customer - stay with him. The card says that his bills are not in the backup that was
restored (`bills_lost_at`), until he is matched again or gets a billing customer of his own (services/customers._link_billing).

The days of each account and the turnovers stay with the customers (`KEPT_SETTINGS`, `_own_days_again`).

A `merge` over customers that exist (`leave_out`) adds what is not here, and nothing that says something else than today. Who was
taken off a customer stays off (`_Merge.removed`), and whoever was erased does not come in (`forget_again`)."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections import Counter
from collections.abc import Callable, Iterable, Mapping
from typing import Any, NamedTuple

from ..audit import audit
from ..db import now_iso, set_setting
from ..i18n import register, t
from . import account_span, bill_gaps, customer_places
from . import energy_periods as per
from .customer_left_over import KEY as LEFT_OVER
from .customer_turnover import KEY as TURNOVERS
from .customers import DETAILS, NOT_OVER, PLACE_GONE, _alike, _today, forget_card, meet, today_now

Archive = dict[str, list[dict[str, Any]]]
TURNED = {"from", "to", "accounts", "new_holding", "contacts", "next_made", "number_made", "moved"}  # what is read of a turnover here
KEPT_SETTINGS = (account_span.KEY, account_span.HOURS, TURNOVERS, LEFT_OVER)  # with the customers, when the archive does not know them (backup.restore)
MEDIA = ("energy", "water")
ROWS_BEFORE = "customers.contacts.replaced"  # in the log, at every restore that replaced the rows: what only the rows of before it said (`end_marks`)

# (the name in the log, the table, the row it points at is gone)
_LINKS = (("holdings", "customer_holdings", "(unit_id IS NOT NULL AND unit_id NOT IN (SELECT id FROM tenant_units)) OR "
                                            "(floor_id IS NOT NULL AND floor_id NOT IN (SELECT id FROM floors))"),
          ("contacts", "customer_contacts", "card_id NOT IN (SELECT id FROM tenant_cards)"),
          ("answers", "customer_not_same", "energy_customer_id NOT IN (SELECT id FROM energy_customers) OR unit_id NOT IN (SELECT id FROM tenant_units)"))


register("customer_restore", {
    "number_taken": ("השחזור במיזוג נדחה, ושום דבר לא נכתב. מספר לקוח {number} שבגיבוי ניתן היום ללקוח אחר, ולכן החשבונות של הלקוח מהגיבוי נשארים בלי לקוח.",
                     "The merge was refused and nothing was written. Customer number {number} of the backup belongs to another customer today, so the accounts of the customer in the backup would belong to nobody."),
})


class MergeRefused(ValueError):
    """The whole merge is refused, with a sentence for the person who asked for it."""

    def __init__(self, user_message: Any) -> None:
        super().__init__(str(user_message))
        self.user_message = user_message


def _rows(data: Archive, table: str) -> list[dict[str, Any]]:
    return [r for r in data.get(table, ()) if isinstance(r, dict)]


def _marks(rows: Iterable[Any], prefix: str) -> dict[str, Any]:
    """{the rest of the key: the value} of the settings rows under a prefix. A row of an archive that is not what the product writes is not here."""
    out = {}
    for r in rows:
        if str(r["key"]).startswith(prefix):
            try:
                value = json.loads(r["value"])
            except (TypeError, ValueError):
                continue
            if (isinstance(value, list) and len(value) == 2) if prefix != TURNOVERS else (isinstance(value, dict) and value.keys() >= TURNED):
                out[str(r["key"])[len(prefix):]] = value
    return out


def _now(conn: sqlite3.Connection, prefix: str) -> dict[str, Any]:
    return _marks(conn.execute("SELECT key, value FROM settings WHERE key LIKE 'customers.%'").fetchall(), prefix)


def _covers(mark: list[str | None], bill: Mapping[str, Any]) -> bool:
    span = account_span.Span(*(dt.date.fromisoformat(d) if d else None for d in mark))
    return span.covers(per.Period(dt.date.fromisoformat(bill["period_start"]), dt.date.fromisoformat(bill["period_end"])))


def _other_hour(mark: list[str | None], hours: list[str | None], bill: Mapping[str, Any]) -> bool:
    """A draft from before the turnover, over all of a day that was split since."""
    period = json.loads(bill["snapshot_json"])["period"]
    return bool(hours[0] and bill["period_start"] == mark[0] and period["start_utc"] != hours[0]
                or hours[1] and mark[1] and period["to"] == mark[1] and period["end_utc"] != hours[1])


def _people_said(conn: sqlite3.Connection) -> dict[tuple[Any, Any], dict[str, Any]]:
    """{(customer, card): the last the log says of him there}: whether he is `in` it, whether he `sees` the bills (None: not said) and when, and
    `until`, his last day, only where something is said of it (None: there is none). (customer, None): the customer was separated from its bills,
    so nobody of then sees them. (None, None): the `customers` and the `cards` that were here when the log was silent of some of them: such a card
    was not marked at such a customer, unless it is said here (`_not_any_more`). `given`: the office marked him after the last restore that replaced the rows.
    (None, card): the `number` that was on that card, by when it was written, and `at`: the restore that said so (`_other_number`)."""
    out: dict[tuple[Any, Any], dict[str, Any]] = {}
    for r in conn.execute("SELECT at, action, resource_id, details_json FROM audit_log WHERE action IN "
                          "('customers.contact.set', 'customers.contact.remove', 'customers.separate', ?) ORDER BY id", (ROWS_BEFORE,)).fetchall():
        said = json.loads(r["details_json"] or "{}")
        if r["action"] == ROWS_BEFORE:
            out = {k: {**v, "given": False} for k, v in out.items()}
            for sees, k in ((True, "marked"), (False, "ended")):
                out |= {(c, card): {**out.get((c, card), {}), "in": True, "sees": sees, "at": r["at"]} for c, card in said[k]}  # a last day that was said stays
            out |= {(None, card): {"number": tuple(n), "at": r["at"]} for card, n in said["numbers"].items()}
            if "cards" in said:
                out[(None, None)] = {"customers": set(said["customers"]), "cards": set(said["cards"]), "at": r["at"]}
            for c, card, day in said["until"]:
                out[(c, card)] = {"in": True, "sees": None, **out.get((c, card), {}), "until": day, "at": r["at"]}
            continue
        if r["action"] == "customers.separate":
            out |= {k: {**v, "sees": False, "at": r["at"]} for k, v in out.items() if k[0] == r["resource_id"]}
            out[(r["resource_id"], None)] = {"in": True, "sees": False, "at": r["at"]}
            continue
        pair, is_in = (r["resource_id"], said.get("card")), r["action"] == "customers.contact.set"
        was, sees = out.get(pair) or out.get((pair[0], None)) or {}, said.get("sees_bills")
        now = {"in": is_in, "sees": False if not is_in else was.get("sees") if sees is None else bool(sees), "at": r["at"],
               "given": is_in and bool(was.get("given") if sees is None else sees)}
        if "bills_until" in said or sees is not None:
            now["until"] = said.get("bills_until")  # whoever is marked again has them without a last day (customers.set_contact)
        elif is_in and "until" in was:
            now["until"] = was["until"]
        out[pair] = now
    return out


def _not_any_more(said: Mapping[tuple[Any, Any], Mapping[str, Any]], r: Mapping[str, Any]) -> bool:
    """`r`: a contact of an archive. The office took the mark "receives bills" from him, or him off the customer, and the log says it (`_people_said`)."""
    pair = (r.get("customer_id"), r.get("card_id"))
    last, there = said.get(pair) or said.get((pair[0], None)), said.get((None, None))
    if (last is None or last["sees"] is None) and there and pair[0] in there["customers"] and pair[1] in there["cards"]:
        return bool(there["at"] >= str(r.get("created_at")))
    return last is not None and last["sees"] is False and last["at"] >= str(r.get("created_at"))


def _number(card: Mapping[str, Any]) -> tuple[str, int]:
    """When the number was written on the card, in the order of gate_bills_store.new_numbers_after_restore."""
    return card.get("phone_changed_at") or "", card.get("phone_changed_us") or 0


def _other_number(said: Mapping[tuple[Any, Any], Mapping[str, Any]], card: Mapping[str, Any]) -> bool:
    """`card` came from an archive, with another number than the last one that a restore replaced here, and not one that was written since: whom the
    marks of that archive were given to is not who had the card after it."""
    last, its = said.get((None, card.get("id"))), _number(card)
    return last is not None and its != last["number"] and its[0] < last["at"]


class _Merge:
    """What a merge does not bring in. Only rows that are not here count: one that is here stays as it is today anyway."""

    def __init__(self, conn: sqlite3.Connection, data: Archive) -> None:
        self.conn, self.data = conn, data
        self.left: Counter[str] = Counter()
        self.customers = self._ids("customers")
        self.turnovers, self.days = _now(conn, TURNOVERS), _now(conn, account_span.KEY)
        said = [{"key": r.get("key"), "value": r.get("value")} for r in _rows(data, "settings")]
        self.their_turnovers, self.their_days = _marks(said, TURNOVERS), _marks(said, account_span.KEY)
        self.hours, self.their_hours = _now(conn, account_span.HOURS), _marks(said, account_span.HOURS)
        for prefix, good in ((TURNOVERS, self.their_turnovers), (account_span.KEY, self.their_days), (account_span.HOURS, self.their_hours)):
            self.drop("settings", lambda r, p=prefix, g=good: str(r.get("key")).startswith(p) and str(r["key"])[len(p):] not in g)  # type: ignore[misc]
        self.drop("settings", lambda r: str(r.get("key")).startswith(LEFT_OVER) and str(r["key"])[len(LEFT_OVER):] in self.customers)  # decided here since

    def _ids(self, table: str) -> set[str]:
        return {r[0] for r in self.conn.execute(f"SELECT id FROM {table}").fetchall()}

    def new(self, table: str) -> list[dict[str, Any]]:
        here = self._ids(table)
        return [r for r in _rows(self.data, table) if r.get("id") not in here]

    def drop(self, table: str, gone: Callable[[dict[str, Any]], bool]) -> None:
        if table in self.data:
            self.data[table] = [r for r in self.data[table] if not (isinstance(r, dict) and gone(r))]

    def _customers(self, ids: set[str]) -> None:
        for table, key in (("customers", "id"), ("customer_holdings", "customer_id"), ("customer_contacts", "customer_id")):
            self.drop(table, lambda r, key=key: r.get(key) in ids)  # type: ignore[misc]

    def _bills(self, medium: str, ids: set[str]) -> None:
        self.drop(f"{medium}_bills", lambda r: r.get("id") in ids)
        for table in (f"{medium}_bill_events", f"{medium}_auto_runs"):
            self.drop(table, lambda r: r.get("bill_id") in ids)
        self.left["drafts"] += len(ids)

    def _rest(self, medium: str, account: dict[str, Any]) -> None:
        """An account whose place is somebody else's today comes in with its bills, and bills nobody by itself."""
        if account.get("status") == "active":
            account["status"] = "paused"
            self.left["accounts"] += 1

    # ------------------------------------------------------------ the parts

    def same_number(self) -> None:
        """A billing customer whose number is somebody else's today does not come in (the number is unique). With accounts, those would point
        at nobody: the merge is refused. Known; a merge that gives him another number is for 2.80. Without accounts the customer comes in
        with the name and the details that were there, as one who has no bills yet."""
        taken = {r[0] for r in self.conn.execute("SELECT customer_number FROM energy_customers").fetchall()}
        out = {c["id"]: c for c in self.new("energy_customers") if c.get("id") and c.get("customer_number") in taken}
        for eid, c in out.items():
            if any(r.get("customer_id") == eid for m in MEDIA for r in _rows(self.data, f"{m}_accounts")):
                raise MergeRefused(t("customer_restore.number_taken", number=c["customer_number"]))
        his = [c for c in _rows(self.data, "customers") if c.get("energy_customer_id") in out]
        for c in his:
            details = out[c["energy_customer_id"]]
            c.update({k: details.get(k) or "" for k in DETAILS}, energy_customer_id=None, before_bills=None)
        self.drop("customer_not_same", lambda r: r.get("energy_customer_id") in out)
        self.left["numbers"] += sum(c.get("id") not in self.customers for c in his)

    def other_billing(self) -> None:
        """One billing customer has one customer, so his row would not come in and theirs would point at nobody - which refuses the restore."""
        now = {r[0]: r[1] for r in self.conn.execute("SELECT energy_customer_id, id FROM customers WHERE energy_customer_id IS NOT NULL").fetchall()}
        out = {c.get("id") for c in _rows(self.data, "customers") if now.get(c.get("energy_customer_id"), c.get("id")) != c.get("id")}
        self._customers(out)
        self.left["customers"] += len(out - self.customers)
        self.out = out

    def undone(self) -> None:
        """A turnover that is not here, of a customer who is: he is in the place as today says. Whatever the turnover made stays out with it,
        as an undo takes it back (customer_turnover._take_back); a bill that was issued is a document and comes in."""
        for tid, turned in self.their_turnovers.items():
            if tid in self.turnovers or not (turned["from"] in self.customers or turned["from"] in self.out):
                continue
            self.left["turnovers"] += 1
            self.drop("settings", lambda r, key=TURNOVERS + tid: r.get("key") == key)  # type: ignore[misc]
            holdings = {h["id"] for h in self.new("customer_holdings") if h["id"] == turned["new_holding"]}
            self.drop("customer_holdings", lambda r, ids=holdings: r.get("id") in ids)  # type: ignore[misc]
            self.left["holdings"] += len(holdings)
            self.drop("customer_contacts", lambda r, x=turned: r.get("customer_id") == x["to"] and r.get("card_id") in x["contacts"])  # type: ignore[misc]
            documents = False
            for a in turned["accounts"]:
                documents |= self._made(a["m"], a)
            cid = turned["to"]
            if turned["next_made"] and not documents and cid not in self.customers and not any(h.get("customer_id") == cid for h in _rows(self.data, "customer_holdings")):
                eid = next((c.get("energy_customer_id") for c in _rows(self.data, "customers") if c.get("id") == cid), None)
                self._customers({cid})
                self.left["customers"] += 1
                if turned["number_made"]:
                    self.drop("energy_customers", lambda r, eid=eid: r.get("id") == eid)  # type: ignore[misc]

    def _made(self, medium: str, a: dict[str, Any]) -> bool:
        """The final draft and the next customer's account. Returns whether that account has a bill with a number."""
        bills = self.new(f"{medium}_bills")
        self._bills(medium, {b["id"] for b in bills if b.get("state") == "draft" and (b["id"] == a["bill"] or b.get("account_id") == a["new"])})
        if not a["new"]:
            return False
        documents = any(b.get("account_id") == a["new"] and b.get("state") != "draft" for b in bills)
        if documents:
            for account in self.new(f"{medium}_accounts"):
                if account["id"] == a["new"]:
                    self._rest(medium, account)
            return True
        self.drop(f"{medium}_accounts", lambda r: r.get("id") == a["new"])
        for table in (f"{medium}_account_meters", f"{medium}_auto_runs"):
            self.drop(table, lambda r: r.get("account_id") == a["new"])
        self.drop("settings", lambda r: r.get("key") in [f"{p}{medium}.{a['new']}" for p in (account_span.KEY, account_span.HOURS)])
        return False

    def place_gone(self) -> None:
        """SITE-DELETE-CUSTOMER-2790: a stay of today or later in a place that was removed. A place that is here is as today says, one that is
        not comes in as the archive says."""
        def live(table: str) -> dict[Any, dict[str, Any]]:
            rows = {r.get("id"): r for r in _rows(self.data, table)} | {r["id"]: dict(r) for r in self.conn.execute(f"SELECT * FROM {table}").fetchall()}
            return {i: r for i, r in rows.items() if not r.get("deleted_at")}

        buildings, units, today = live("buildings"), live("tenant_units"), _today(self.conn)
        floors = {i for i, f in live("floors").items() if f.get("building_id") in buildings}
        out = {h["id"] for h in self.new("customer_holdings") if (not h.get("ends_on") or h["ends_on"] >= today)
               and (units.get(h["unit_id"], {}).get("floor_id") if h.get("unit_id") else h.get("floor_id")) not in floors}
        self.drop("customer_holdings", lambda r: r.get("id") in out)
        self.left["holdings"] += len(out)

    def held(self) -> None:
        """A stay over a stay of today in the same place. `together` was said about the two who were there: it lets nobody in beside another one."""
        said = {h.get("id"): h for h in _rows(self.data, "customer_holdings")}
        now = [dict(r) for r in self.conn.execute("SELECT * FROM customer_holdings").fetchall()]
        floors = {u.get("id"): u.get("floor_id") for u in _rows(self.data, "tenant_units")} | dict(self.conn.execute("SELECT id, floor_id FROM tenant_units").fetchall())

        def beside(h: dict[str, Any], o: dict[str, Any]) -> bool:
            if h.get("unit_id") and o["unit_id"]:
                same = h["unit_id"] == o["unit_id"]
            else:
                same = (h.get("floor_id") or floors.get(h.get("unit_id"))) == (o["floor_id"] or floors.get(o["unit_id"]))
            return same and meet(h, o)

        out, theirs = set(), set()
        for h in self.new("customer_holdings"):
            for o in now:
                if beside(h, o) and (o["customer_id"] == h.get("customer_id") or not (o["id"] in said and (h.get("together") or said[o["id"]].get("together")))):
                    out.add(h["id"])
                    if o["customer_id"] != h.get("customer_id"):
                        theirs.add(h.get("customer_id"))
        self.drop("customer_holdings", lambda r: r.get("id") in out)
        self.left["holdings"] += len(out)
        billing = {c.get("energy_customer_id") for c in _rows(self.data, "customers") if c.get("id") in theirs} - {None}
        for medium in MEDIA if billing else ():
            counted: dict[str, set[str]] = {}
            for account, meter in self.conn.execute(f"SELECT a.customer_id, m.meter_id FROM {medium}_accounts a JOIN {medium}_account_meters m ON m.account_id = a.id "
                                                    "WHERE a.status = 'active' AND a.deleted_at IS NULL").fetchall():
                counted.setdefault(meter, set()).add(account)
            for account in self.new(f"{medium}_accounts"):
                meters = [m.get("meter_id") for m in _rows(self.data, f"{medium}_account_meters") if m.get("account_id") == account["id"]]
                if account.get("customer_id") in billing and any(counted.get(m, set()) - {account["customer_id"]} for m in meters):
                    self._rest(medium, account)

    def own_days(self) -> None:
        """The days of an account that is here are the ones of today. A draft that reaches over them is of days that are on the bills of the
        next customer or of the one before, and one beside the final draft is of days that are in it."""
        for medium in MEDIA:
            here = self._ids(f"{medium}_accounts")
            self.drop("settings", lambda r, m=medium, here=here: str(r.get("key")).startswith((f"{account_span.KEY}{m}.", f"{account_span.HOURS}{m}.")) and str(r["key"]).rsplit(".", 1)[1] in here)  # type: ignore[misc]
            waiting = [dict(r) for r in self.conn.execute(f"SELECT account_id, period_start, period_end FROM {medium}_bills WHERE state = 'draft' AND replaces_bill_id IS NULL").fetchall()]
            out = set()
            for b in self.new(f"{medium}_bills"):
                if b.get("state") != "draft":
                    continue
                aid = b.get("account_id")
                mark = (self.days if aid in here else self.their_days).get(f"{medium}.{aid}")
                if mark is None:
                    continue
                hours = (self.hours if aid in here else self.their_hours).get(f"{medium}.{aid}", [None, None])
                again = mark[1] and not b.get("replaces_bill_id") and any(
                    w["account_id"] == aid and w["period_start"] < b["period_end"] and b["period_start"] < w["period_end"] for w in waiting)
                if again or not _covers(mark, b) or _other_hour(mark, hours, b):
                    out.add(b["id"])
            self._bills(medium, out)

    def given_up(self) -> None:
        """Which days of an account that is here need no bill is what was decided by today: a decision that is not here was taken back. An
        account that is not here comes in with its decisions."""
        now = {r[0] for r in self.conn.execute("SELECT key FROM settings").fetchall()}
        here = {f"{bill_gaps.KEY}{medium}.{aid}" for medium in MEDIA for aid in self._ids(f"{medium}_accounts")} - now
        self.left["given_up"] += sum(str(r.get("key")) in here for r in _rows(self.data, "settings"))
        self.drop("settings", lambda r: str(r.get("key")) in here)

    def moved(self) -> None:
        """A resident who went on to the next customer is not put back on the card of who left."""
        gone = {(x["from"], m["card"]) for x in self.turnovers.values() for m in x["moved"]}
        self.drop("customer_contacts", lambda r: (r.get("customer_id"), r.get("card_id")) in gone)

    def _somebody_else(self) -> set[str]:
        """The customers who are here and are written with another name than in the archive."""
        bills = {c.get("id"): c.get("name") for c in _rows(self.data, "energy_customers")}
        now = dict(self.conn.execute("SELECT c.id, COALESCE(e.name, c.name) FROM customers c LEFT JOIN energy_customers e ON e.id = c.energy_customer_id").fetchall())
        return {c["id"] for c in _rows(self.data, "customers") if c.get("id") in now
                and not _alike("name", now[c["id"]] or "", bills.get(c.get("energy_customer_id")) or c.get("name") or "")}

    def unmarked(self) -> None:
        """RESIDENT-BILLS-2790: whoever is not a contact today is added again without the mark "receives bills". It was given to the person of
        the number that stood on the card then, and the card is the one of today. A card that comes in with the merge brings its own, unless the
        log of here says that he does not see the bills any more, which stays through every restore, or the customer is somebody else today."""
        said = _people_said(self.conn)
        here = {tuple(r) for r in self.conn.execute("SELECT customer_id, card_id FROM customer_contacts").fetchall()}
        others = self._somebody_else()
        erased = {r[0]: r[1] is not None for r in self.conn.execute("SELECT id, purged_at FROM tenant_cards").fetchall()}
        passed_on = {c.get("id") for c in _rows(self.data, "tenant_cards") if _other_number(said, c)}
        for r in _rows(self.data, "customer_contacts"):
            if r.get("sees_bills") and (r.get("customer_id"), r.get("card_id")) not in here and (
                    r.get("card_id") in erased or r.get("card_id") in passed_on or r.get("customer_id") in others or _not_any_more(said, r)):
                r["sees_bills"] = 0
                self.left["marks"] += not erased.get(r.get("card_id"))  # an erased one stays out with his card, and is told with it
            elif r.get("sees_bills"):
                r["bills_until"] = _earlier(r.get("bills_until"), said.get((r.get("customer_id"), r.get("card_id")), {}).get("until"))

    def removed(self) -> None:
        """The people of a customer who is here are the ones of today: a resident who is here and is not on his card was taken off it, and what
        he was let see went with that. A resident or a customer who is not here comes in, and the log of here says who was taken off since that
        row was made: it stays through every restore."""
        now = {tuple(r) for r in self.conn.execute("SELECT customer_id, card_id FROM customer_contacts").fetchall()}
        residents = {r[0] for r in self.conn.execute("SELECT id FROM tenant_cards WHERE purged_at IS NULL").fetchall()}  # an erased one is counted by himself

        said = _people_said(self.conn)

        def off(r: dict[str, Any]) -> bool:
            pair = (r.get("customer_id"), r.get("card_id"))
            if pair in now:
                return False
            last = said.get(pair)
            return (pair[0] in self.customers and pair[1] in residents) or (last is not None and not last["in"] and last["at"] >= str(r.get("created_at")))

        self.left["contacts"] += sum(off(r) for r in _rows(self.data, "customer_contacts"))
        self.drop("customer_contacts", off)


def _earlier(day: str | None, other: str | None) -> str | None:
    return min(day, other) if day and other else day or other


class Today(NamedTuple):
    """Before a restore that replaces the rows: who each resident card says, when it and its number were written, the customers, and of each
    contact whether he receives the bills and until when."""
    cards: dict[str, dict[str, Any]]
    customers: set[str]
    people: dict[tuple[str, str], tuple[int, str | None]]


def today(conn: sqlite3.Connection) -> Today:
    return Today({r["id"]: dict(r) for r in conn.execute("SELECT id, name, phone, updated_at, phone_changed_at, phone_changed_us FROM tenant_cards").fetchall()},
                 {r[0] for r in conn.execute("SELECT id FROM customers").fetchall()},
                 {(r[0], r[1]): (r[2], r[3]) for r in conn.execute("SELECT customer_id, card_id, sees_bills, bills_until FROM customer_contacts").fetchall()})


def end_marks(conn: sqlite3.Connection, before: Today) -> int:
    """RESIDENT-BILLS-2790: after a restore that replaced the rows the mark "receives bills" is only of the person it was given to. It ends
    where the card says somebody else than before (his name or his number, however they are written), and where the office took it since the
    archive was made; a last day that it had holds. The log says it, and where it does not say anything any more, the rows of before do.

    Rows that came from an archive themselves say nothing of what the office decided: after an earlier restore (`ROWS_BEFORE` in the log) only the
    log counts, and a card that was written since. So the first restore keeps in the log what its rows said, also of whoever this archive does
    not have and when a number was written on each card, and another restore neither brings back what ended nor takes what an older backup did
    not know. Returns how many cards lost the mark."""
    said, lost = _people_said(conn), set()
    replaced = conn.execute("SELECT MAX(at) FROM audit_log WHERE action = ?", (ROWS_BEFORE,)).fetchone()[0]

    def silent(pair: tuple[str, str]) -> bool:
        return (said.get(pair) or said.get((pair[0], None)) or {}).get("sees") is None

    given = {p[1] for p, (sees, _) in before.people.items() if sees and said.get(p, {}).get("given")}  # so the card is known since the last restore

    def another(card: Mapping[str, Any]) -> bool:
        was = before.cards.get(card["id"])
        known = was is not None and (replaced is None or was["updated_at"] >= replaced or card["id"] in given)
        if known and not all(_alike(k, card[k], was[k]) for k in ("name", "phone")):
            return True
        return card["id"] not in given and _other_number(said, card)

    others = {r["id"] for r in conn.execute("SELECT id, name, phone, phone_changed_at, phone_changed_us FROM tenant_cards").fetchall() if another(dict(r))}
    own = replaced is None  # the rows of before were made here
    # also a day that the log says today: what is said now is kept longer, and a turnover of before 2.81 wrote the day in the row alone
    until = {p: day for p, (sees, day) in before.people.items() if own and sees and day}
    ended = []
    for r in conn.execute("SELECT customer_id, card_id, created_at, bills_until FROM customer_contacts WHERE sees_bills = 1").fetchall():
        pair = (r["customer_id"], r["card_id"])
        here = pair[0] in before.customers and pair[1] in before.cards
        taken = r["card_id"] in others or (own and here and silent(pair) and not before.people.get(pair, (0, None))[0])
        if taken or _not_any_more(said, dict(r)):
            conn.execute("UPDATE customer_contacts SET sees_bills = 0 WHERE customer_id = ? AND card_id = ?", pair)
            lost.add(r["card_id"])
            ended += [pair] if taken else []
            continue
        day = _earlier(r["bills_until"], until.get(pair) or said.get(pair, {}).get("until"))
        if day != r["bills_until"]:
            conn.execute("UPDATE customer_contacts SET bills_until = ? WHERE customer_id = ? AND card_id = ?", (day, *pair))
    numbers = {i: _number(c) for i, c in before.cards.items() if _number(c)[0] >= (replaced or "0") or (i in given and not own)}
    if before.people or numbers or conn.execute("SELECT 1 FROM customer_contacts LIMIT 1").fetchone():
        marked = [p for p, (sees, _) in before.people.items() if sees]
        audit(conn, actor=None, action=ROWS_BEFORE, decision="allowed", resource_type="customer", resource_id="*",
              details={"marked": sorted(p for p in marked if own and silent(p)), "ended": sorted(p for p in marked if p[1] in others),
                       "until": sorted([*p, day] for p, day in until.items()), "numbers": numbers,
                       **({"customers": sorted(before.customers), "cards": sorted(before.cards)} if own else {})})
    from .tenants.gate_bills_store import say_ended

    for pair in ended:
        say_ended(conn, pair, "restore")
    return len(lost)


def leave_out(conn: sqlite3.Connection, data: Archive) -> dict[str, int]:
    """A merge only adds rows, so a row that says something else than today about a place, about the days of an account or about whose a bill
    is stays out: today wins, and no two customers are in one place or pay for one day after it. In place; returns how many there were of
    each (`accounts`: they came in, and rest; `numbers`: customers who came in without their number; `marks`: contacts who came in without
    the mark "receives bills"; `given_up`: accounts whose days need a bill again)."""
    m = _Merge(conn, data)
    m.other_billing()
    m.undone()
    m.same_number()
    m.place_gone()
    m.held()
    m.own_days()
    m.given_up()
    m.moved()
    m.removed()
    m.unmarked()
    return {k: n for k, n in m.left.items() if n}


def remember(conn: sqlite3.Connection, kept: list[str]) -> list[dict[str, Any]] | None:
    """Before the rows are replaced: the details of every customer with a billing customer, and its revision, which was part of his (`seen`:
    a form that was opened before the restore never fits again). None: the archive brings its own customers."""
    if "customers" not in kept:
        return None
    return [dict(r) for r in conn.execute(f"SELECT c.id, e.revision AS seen, {', '.join(f'e.{k}' for k in DETAILS)} FROM customers c JOIN energy_customers e ON e.id = c.energy_customer_id").fetchall()]


def settle(conn: sqlite3.Connection, before: list[dict[str, Any]] | None) -> dict[str, int]:
    """Once the archive's rows are in: whatever points at a row that is not there any more is taken off, with one line in the log that
    says how many. Returns what `leave_out` does, for a restore that replaced the accounts under the customers of today."""
    if before is None:
        return {}
    gone = {r[0] for r in conn.execute("SELECT id FROM customers WHERE energy_customer_id NOT IN (SELECT id FROM energy_customers)").fetchall()}
    for c in before:
        if c["id"] in gone:
            conn.execute(f"UPDATE customers SET energy_customer_id = NULL, before_bills = NULL, bills_lost_at = :now, updated_at = :now, revision = revision + :seen + 1, "
                         f"{', '.join(f'{k} = :{k}' for k in DETAILS)} WHERE id = :id", {**c, "now": now_iso()})
    counts = {"billing": len(gone), **{name: conn.execute(f"DELETE FROM {table} WHERE {lost}").rowcount for name, table, lost in _LINKS}}
    counts["holdings"] += customer_places._end(conn, conn.execute(f"SELECT h.* FROM customer_holdings h WHERE {NOT_OVER} AND {PLACE_GONE}",
                                                                  today_now(conn)).fetchall())  # the unit or the floor is there, removed
    if any(counts.values()):
        audit(conn, actor=None, action="customers.restore.after", decision="allowed", resource_type="customer", resource_id="*", details=counts)
    return _own_days_again(conn)


def forget_again(conn: sqlite3.Connection, data: Archive) -> dict[str, int]:
    """After a merge: a resident who was erased since the archive was made leaves the customers that came in with him, as he left the ones of
    then (services/customers.forget_card, with the name and the number the archive still has). Returns what went with him, as `leave_out`."""
    def here() -> Counter[str]:
        return Counter({k: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] for k, table in (("customers", "customers"), ("holdings", "customer_holdings"))})

    erased, before = {r[0] for r in conn.execute("SELECT id FROM tenant_cards WHERE purged_at IS NOT NULL").fetchall()}, here()
    for card in _rows(data, "tenant_cards"):
        if card.get("id") in erased and card.get("purged_at") is None:
            forget_card(conn, {"id": card["id"], "name": card.get("name") or "", "phone": card.get("phone") or ""})
    return dict(before - here())


def _own_days_again(conn: sqlite3.Connection) -> dict[str, int]:
    """The stays of today were kept, and the days of each account with them, while the accounts and the bills are the archive's: from before
    the turnover. So an account that passed on is closed again, one that went on begins on its customer's first day, a draft over the days
    of the other customer goes, and a turnover forgets the accounts that are not there any more. An issued bill stays: it is a document."""
    left: Counter[str] = Counter()
    here = {m: {r[0] for r in conn.execute(f"SELECT id FROM {m}_accounts").fetchall()} for m in MEDIA}
    hours = _now(conn, account_span.HOURS)
    for key, mark in _now(conn, account_span.KEY).items():
        medium, _, aid = key.partition(".")
        if aid not in here[medium]:
            conn.execute("DELETE FROM settings WHERE key IN (?, ?)", (account_span.KEY + key, account_span.HOURS + key))
            continue
        if mark[1]:
            left["accounts"] += conn.execute(f"UPDATE {medium}_accounts SET status = 'paused', revision = revision + 1, updated_at = ? WHERE id = ? AND status = 'active'",
                                             (now_iso(), aid)).rowcount
        drafts = conn.execute(f"SELECT id, period_start, period_end, snapshot_json FROM {medium}_bills WHERE account_id = ? AND state = 'draft'", (aid,)).fetchall()
        for b in drafts:
            if not _covers(mark, b) or _other_hour(mark, hours.get(key, [None, None]), b):
                conn.execute(f"DELETE FROM {medium}_bill_events WHERE bill_id = ?", (b["id"],))
                conn.execute(f"DELETE FROM {medium}_auto_runs WHERE bill_id = ?", (b["id"],))
                conn.execute(f"DELETE FROM {medium}_bills WHERE id = ?", (b["id"],))
                left["drafts"] += 1
        if mark[0]:
            conn.execute(f"UPDATE {medium}_accounts SET first_period_start = :first, revision = revision + 1, updated_at = :now WHERE id = :id AND first_period_start < :first "
                         f"AND NOT EXISTS (SELECT 1 FROM {medium}_bills WHERE account_id = :id AND state != 'void')", {"first": mark[0], "now": now_iso(), "id": aid})
    for tid, turned in _now(conn, TURNOVERS).items():
        turned["accounts"] = [a for a in turned["accounts"] if a["id"] in here[a["m"]]]
        for a in turned["accounts"]:
            a["new"] = a["new"] if a["new"] in here[a["m"]] else None
            a["into"] = a["into"] if a["into"] and a["into"]["id"] in here[a["m"]] else None
            if a["bill"] and not conn.execute(f"SELECT 1 FROM {a['m']}_bills WHERE id = ?", (a["bill"],)).fetchone():
                a["bill"] = None
        his = conn.execute("SELECT energy_customer_id FROM customers WHERE id = ?", (turned["to"],)).fetchone()
        turned["number_made"] = bool(turned["number_made"] and his and his[0])
        set_setting(conn, TURNOVERS + tid, json.dumps(turned))
    return {k: n for k, n in left.items() if n}
