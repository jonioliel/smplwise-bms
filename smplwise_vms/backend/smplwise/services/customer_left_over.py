"""CUSTOMER-ERASE-NUMBER-2800: what a customer without bills still says of a resident who was erased, while it is not named after him.

A private customer: the telephone goes when it is his. The mail, the identity number and the address go with it when the log shows that they
were typed before the name was changed. What was typed for whoever is written there today stays, and so does a number that somebody there has as well.
A business is not changed. The log keeps which fields were changed and never a value, and it is kept for a time only: where it does not say
whose a detail is, or a business has his number, the detail stays and the office is asked, on the customer's card and in the answer of the
erasure (`fields`). Saving the detail is the decision: as it is, it is kept; empty or another, the one that was there is cleared.

The question and the decision are one settings row per customer (`customers.left_over.<id>`): for the name of each field `ask`, `kept` or
`cleared`, by the id of the resident card that was erased. A decision outlives the restore of an older backup (`remember`, `put_back`)."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterable, Mapping
from typing import Any, NamedTuple

from ..db import get_setting, set_setting

KEY = "customers.left_over."
TYPED = ("email", "tax_id", "address")  # whose they are only the log can say
FIELDS = ("phone", *TYPED)
ASK, KEPT, CLEARED = "ask", "kept", "cleared"
Mark = dict[str, dict[str, str]]  # the field: {the card of a resident who was erased: ASK, KEPT or CLEARED}


def _read(raw: str | None) -> Mark:
    """A row that the product did not write says nothing."""
    try:
        said = json.loads(raw or "{}")
    except ValueError:
        said = None
    if not isinstance(said, dict):
        return {}
    known = {f: {c: s for c, s in said[f].items() if s in (ASK, KEPT, CLEARED)} for f in FIELDS if isinstance(said.get(f), dict)}
    return {f: cards for f, cards in known.items() if cards}


def _mark(conn: sqlite3.Connection, customer_id: str) -> Mark:
    return _read(get_setting(conn, KEY + customer_id))


def _marks(conn: sqlite3.Connection) -> dict[str, Mark]:
    return {r["key"][len(KEY):]: _read(r["value"])
            for r in conn.execute("SELECT key, value FROM settings WHERE substr(key, 1, ?) = ? ORDER BY key", (len(KEY), KEY)).fetchall()}


def _write(conn: sqlite3.Connection, customer_id: str, mark: Mark) -> None:
    set_setting(conn, KEY + customer_id, json.dumps(mark))


def fields(conn: sqlite3.Connection, customer_id: str) -> list[str]:
    """The details of this customer that the office is asked about."""
    mark = _mark(conn, customer_id)
    return [f for f in FIELDS if ASK in mark.get(f, {}).values()]


def after_erasure(conn: sqlite3.Connection, card_id: str) -> list[str]:
    """The customers that the office is asked about since this resident was erased."""
    return [cid for cid, mark in _marks(conn).items() if any(cards.get(card_id) == ASK for cards in mark.values())]


def ask(conn: sqlite3.Connection, customer_id: str, card_id: str, asked: Iterable[str]) -> None:
    """A detail that the office decided about since this same resident was erased is not asked about again."""
    mark = _mark(conn, customer_id)
    fresh = [f for f in asked if card_id not in mark.get(f, {})]
    for f in fresh:
        mark[f] = {**mark.get(f, {}), card_id: ASK}
    if fresh:
        _write(conn, customer_id, mark)


def decided(conn: sqlite3.Connection, customer: Mapping[str, Any], saved: Mapping[str, Any]) -> None:
    """The office saved these fields of the customer (`customer`: as he was before)."""
    mark = _mark(conn, customer["id"])
    says = {}
    for f, cards in mark.items():
        if saved.get(f) is not None:
            another = saved[f].strip() != (customer[f] or "").strip()
            says[f] = {c: CLEARED if another or said == CLEARED else KEPT for c, said in cards.items()}
    if says:
        _write(conn, customer["id"], {**mark, **says})


def remember(conn: sqlite3.Connection) -> dict[str, Mark]:
    """Before a restore: what was decided until now. The row of a customer who is not here goes, so that the one of the archive comes in with
    him, also in a merge: it says which decisions his details there are from."""
    marks = _marks(conn)
    conn.execute("DELETE FROM settings WHERE substr(key, 1, ?) = ? AND substr(key, ?) NOT IN (SELECT id FROM customers)", (len(KEY), KEY, len(KEY) + 1))
    return marks


def put_back(conn: sqlite3.Connection, before: Mapping[str, Mark]) -> None:
    """After the rows of a restore: a decision that the archive does not know holds, and a detail that was cleared since does not come back. A
    detail that the archive has from after that decision stays."""
    from . import customers

    for cid, mark in before.items():
        there = _mark(conn, cid)
        now, gone = dict(there), []
        for f, cards in mark.items():
            was = there.get(f, {})
            since = {c: said for c, said in cards.items() if said != ASK and was.get(c) not in (said, CLEARED)}
            if CLEARED in since.values():
                gone.append(f)
            if since:
                now[f] = {c: CLEARED if f in gone else said for c, said in {**was, **since}.items()}
        if gone and conn.execute(f"UPDATE customers SET {', '.join(f'{f} = ?' for f in gone)} WHERE id = ? AND energy_customer_id IS NULL",
                                 (*[""] * len(gone), cid)).rowcount:
            customers._told(conn, cid)
        if now != there:
            _write(conn, cid, now)


class Said:
    """What the log says of when each detail was typed. Rows that are newer than the customer's own row are of what a restore undid."""

    def __init__(self, conn: sqlite3.Connection, customer: Mapping[str, Any]) -> None:
        self.made = False
        self.typed: dict[str, int] = {}
        self.names: list[int] = []
        for r in conn.execute(
                "SELECT id, action, details_json FROM audit_log WHERE resource_type = 'customer' AND resource_id = ? AND at <= strftime('%Y-%m-%dT%H:%M:%SZ', ?, '+10 seconds') "
                "AND action IN ('customers.create', 'customers.update', 'customers.separate') ORDER BY id", (customer["id"], customer["updated_at"])).fetchall():
            if r["action"] != "customers.update":  # after a separation the details are the ones from before the match
                self.made, self.typed, self.names = r["action"] == "customers.create", {}, []
                continue
            for field in json.loads(r["details_json"] or "{}").get("fields") or ():
                if field == "name":
                    self.names.append(r["id"])
                else:
                    self.typed[field] = r["id"]

    def since_the_name(self, field: str) -> bool:
        """Typed with the last change of the name, or after it."""
        return bool(self.names) and self.typed.get(field, 0) >= self.names[-1]

    def written_from(self, row: int | None) -> set[str]:
        """The fields that were saved in this row of the log or later."""
        return set() if row is None else {f for f, n in {**self.typed, "name": max(self.names, default=0)}.items() if n >= row}

    def before_the_name(self, field: str) -> bool:
        """Typed before the name was changed for the first time."""
        return self.made and bool(self.names) and self.typed.get(field, 0) < self.names[0]


def of_others(conn: sqlite3.Connection, customer: Mapping[str, Any]) -> list[str]:
    """What was typed in a customer that is named after him before the name became his."""
    said = Said(conn, customer)
    return [f for f in TYPED if customer[f] and said.names and not said.since_the_name(f)]


def somebody_has(conn: sqlite3.Connection, customer_id: str, card_id: str, phone: str) -> bool:
    """Another resident who is one of the customer's people, or lives in a place he holds, has this number."""
    from . import customers

    return bool(phone) and any(customers._alike("phone", phone, r[0]) for r in conn.execute(
        "SELECT t.phone FROM tenant_cards t WHERE t.id != :card AND t.purged_at IS NULL AND t.phone != '' AND ("
        "t.id IN (SELECT card_id FROM customer_contacts WHERE customer_id = :customer) OR (t.removed_at IS NULL AND EXISTS ("
        "SELECT 1 FROM customer_holdings h JOIN tenant_units u ON u.id = h.unit_id OR u.floor_id = h.floor_id "
        "WHERE h.customer_id = :customer AND (h.ends_on IS NULL OR h.ends_on >= :today) "
        "AND (u.id = t.unit_id OR u.id IN (SELECT unit_id FROM tenant_card_units WHERE card_id = t.id)))))",
        {"card": card_id, "customer": customer_id, "today": customers._today(conn)}).fetchall())


def forget(conn: sqlite3.Connection, card: Mapping[str, Any], left: Iterable[str]) -> None:
    """`left`: the private customers he was in until now (services/customers.forget_card, which calls this last)."""
    from . import customers

    here = set(left)
    gone_at, after = customers.erased_at(conn, card["id"])
    was_in = here | customers.taken_off(conn, card["id"])
    for c in conn.execute("SELECT * FROM customers WHERE energy_customer_id IS NULL AND created_at <= COALESCE(?, created_at)",
                          (gone_at,)).fetchall():
        said = Said(conn, c)
        since = said.written_from(after)  # of who is there now: he was erased before it was written, and a restore erases him again
        same = "phone" in customers.shared(customers.facts(dict(c)), {"phone": card["phone"]}) and "phone" not in since
        if not same and (c["id"] not in was_in or c["kind"] != "person"):
            continue
        only_his = same and not somebody_has(conn, c["id"], card["id"], c["phone"])
        if c["kind"] != "person":
            ask(conn, c["id"], card["id"], ["phone"] if only_his else [])
            continue
        of_him = same and c["id"] in was_in

        def of_who_is_there(field: str, said: Said = said, since: set[str] = since, of_him: bool = of_him) -> bool:
            """Without a change of the name: it was somebody else's from the beginning, unless the number is his and he was in it."""
            return field in since or (said.since_the_name(field) if said.names else (said.made or field in said.typed) and not of_him)

        his = only_his and not of_who_is_there("phone")
        goes = {"phone": ""} if his else {}
        unsaid = [f for f in TYPED if c[f] and not of_who_is_there(f)]
        goes.update({f: "" for f in unsaid if his and said.before_the_name(f)})
        if his and c["id"] in here and not said.names:  # the name was never changed, so it may say him in other words
            goes["name"] = customers._who_stays(customers.contacts(conn, c["id"]))["name"]
        if goes:
            conn.execute(f"UPDATE customers SET {', '.join(f'{k} = ?' for k in goes)} WHERE id = ?", (*goes.values(), c["id"]))
            customers._told(conn, c["id"])
        ask(conn, c["id"], card["id"], [f for f in unsaid if f not in goes])
