"""CUSTOMER-FIXUPS-2790 (docs/changes/CUSTOMER-FIXUPS-2790.md): putting right what was typed wrong about a customer.

* the days of a stay (`change_stay`): a customer does not leave a place with a meter by hand, because then nobody takes the last reading -
  that is the turnover (services/customer_turnover.py). A wrong first day is corrected while no bill was made for the days it moves, and
  the accounts that began with the stay move with it, or their history would show the days of whoever was there before;
* a wrong "it is the same customer" (`separate`): the places and the people stay on the residents' side, the number, the accounts, the
  bills and the readings on the side of the bills. Nothing is deleted.

Once the installation has billing customers these need both sides from everybody, for every customer: a refusal that came only to whoever
touched a customer with bills would tell him who has them."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from ..db import now_iso
from ..errors import ApiError, conflict, not_found
from ..i18n import register, t
from ..rbac import INSTALLATION, require
from . import account_span, customers
from . import customer_doors as doors
from . import customer_turnover as turnover
from .customers import Reach

DOOR = {"energy": doors.ELECTRICITY, "water": doors.WATER}  # the medium as services/meter_places.py says it

register("customer_corrections", {
    "final_reading": ("יש כאן מונה, ולכן לקוח עוזב דרך החלפת לקוח. כך נרשמת קריאה אחרונה ונוצר חשבון סופי.",
                      "There is a meter here, so a customer leaves through a customer turnover. That takes the last reading and makes the final bill."),
    "by_turnover": ("היום הזה נרשם בהחלפת לקוח. כדי לתקן אותו מבטלים את ההחלפה ורושמים אותה שוב.",
                    "This day was recorded by a customer turnover. To correct it, undo the turnover and record it again."),
    "billed": ("כבר הופק חשבון {number}, לימים {first} עד {last}, ולכן אי אפשר לתקן את תאריך הכניסה. אפשר לבטל את החשבון ולנסות שוב.",
               "Bill {number} was already issued for {first} to {last}, so the first day cannot be corrected. Cancel the bill and try again."),
    "billed_plain": ("כבר הופק חשבון לימים {first} עד {last}, ולכן אי אפשר לתקן את תאריך הכניסה.",
                     "A bill was already issued for {first} to {last}, so the first day cannot be corrected."),
    "draft": ("יש טיוטת חשבון לימים {first} עד {last}. יש למחוק אותה ולתקן שוב.", "There is a draft bill for {first} to {last}. Delete it and correct the day again."),
    "accounts_needed": ("ללקוח יש עוד מקומות. יש לסמן אילו קבוצות מונים שייכות למקום הזה, כי תאריך הכניסה משנה גם אותם.",
                        "The customer holds more places. Mark the accounts that belong to this one, because the first day changes them too."),
    "nothing_to_separate": ("אין מה להפריד: הלקוח רשום רק בצד אחד, בחשבונות או בדיירים.", "There is nothing to separate: the customer is on one side only, the bills or the residents."),
    "separate_turnover": ("הלקוח השתתף בהחלפת לקוח עם חשבונות. מבטלים קודם את ההחלפה, ואז אפשר להפריד.",
                          "This customer was part of a customer turnover with accounts. Undo the turnover first, then separate."),
})


def msg(name: str, **words: Any) -> Any:
    return t(f"customer_corrections.{name}", **words)


# ---------------------------------------------------------------- which accounts belong to a place

@dataclass(eq=False)
class _Account:
    """`mine`: it counts for this stay (True), for another one of his (False), or nobody can tell (None)."""
    medium: Any
    row: sqlite3.Row
    meters: set[str]
    mine: bool | None

    @property
    def key(self) -> tuple[str, str]:
        return self.medium.name, self.row["id"]


def _covers(h: Mapping[str, Any], day: str) -> bool:
    return (h["starts_on"] is None or h["starts_on"] <= day) and (h["ends_on"] is None or h["ends_on"] >= day)


def _standing(conn: sqlite3.Connection, places: Iterable[Mapping[str, Any]]) -> dict[tuple[str, str], Any]:
    """The meters known to stand in these places."""
    return {(m.medium, m.id): m for h in places for m in doors.placed_meters(conn, unit_id=h["unit_id"], floor_id=h["floor_id"])}


def _accounts(reach: Reach, media: Mapping[str, Any], c: Mapping[str, Any], h: Mapping[str, Any]) -> list[_Account]:
    """His accounts and whose stay each of them counts for: where its meters stand, or the only stay he had on its first day. An account
    that a turnover opened is not here: its days are the turnover's."""
    conn, out = reach.conn, []
    others = [o for o in customers.holdings(conn, c["id"]) if o["id"] != h["id"]]
    here, there = set(_standing(conn, [h])), set(_standing(conn, others))
    for m in media.values():
        for row in m.accounts(conn, c["energy_customer_id"]) if c["energy_customer_id"] else []:
            if account_span.of(conn, m.name, row["id"]).first:
                continue
            meters = {(DOOR[m.name], r[0]) for r in conn.execute(f"SELECT meter_id FROM {m.name}_account_meters WHERE account_id = ?", (row["id"],)).fetchall()}
            in_this, in_other = _covers(h, row["first_period_start"]), any(_covers(o, row["first_period_start"]) for o in others)
            if meters and meters <= here or not others:
                mine: bool | None = True
            elif meters & there and not meters & here:
                mine = False
            else:
                mine = in_this if in_this != in_other else None
            out.append(_Account(m, row, {i for _medium, i in meters}, mine))
    return out


# ---------------------------------------------------------------- the days of a stay

def change_stay(reach: Reach, settings: Any, c: Mapping[str, Any], holding_id: str, revision: int, patch: Mapping[str, Any]) -> list[str]:
    """Another first or last day, by hand. Returns the accounts that moved with the first day. `accounts` of the patch: which of the accounts
    nobody can place belong here (services/customers.change_holding is the same write without these rules, for the turnover)."""
    conn = reach.conn
    h = next((h for h in customers.holdings(conn, c["id"]) if h["id"] == holding_id), None)
    if h is None:
        raise not_found(customers.msg("not_found"))
    reach.place(h["building_id"])
    in_use = customers.bills_in_use(conn)
    if in_use:
        reach.needs_whole(c)
    customers._fresh(c, revision)
    days = {k: patch[k] for k in ("starts_on", "ends_on") if k in patch and patch[k] != h[k]}
    after = {**h, **days}
    customers._period(after["starts_on"], after["ends_on"])
    for r in turnover._records(conn) if days else []:
        if r["holding"] == h["id"] and "ends_on" in days or r["new_holding"] == h["id"] and "starts_on" in days:
            raise conflict("customer_day_by_turnover", msg("by_turnover"))
    customers._held(reach, after, h["id"])  # somebody else's day is said before his bills are
    moves: list[_Account] = []
    if in_use and days:
        media = turnover._media(conn, settings)
        accounts = _accounts(reach, media, c, h)
        if "ends_on" in days:
            _no_last_reading_by_hand(reach, c, h, accounts)
        if "starts_on" in days:
            moves = _moved_accounts(reach, media, c, h, after["starts_on"], accounts, patch.get("accounts"))
        for a in moves:
            permission = f"{a.medium.name}.manage"
            reach.needs(permission)
            if not reach.span.account(a.medium.name, a.row["id"], permission):
                require(conn, reach.principal, permission, INSTALLATION)
    with customers._whole(conn):
        customers.change_holding(reach, c, holding_id, revision, days)
        for a in moves:
            a.medium.bills.update_account(conn, a.medium.provider, a.row["id"], {"base_revision": a.row["revision"], "first_period_start": after["starts_on"]}, turnover._zone(conn))
    return [a.row["id"] for a in moves]


def _no_last_reading_by_hand(reach: Reach, c: Mapping[str, Any], h: Mapping[str, Any], accounts: list[_Account]) -> None:
    counting = any(m.status != "paused" for m in _standing(reach.conn, [h]).values()) or any(
        a.mine is not False and a.row["status"] == "active" and account_span.of(reach.conn, *a.key).last is None for a in accounts)
    if counting:
        raise conflict("customer_turnover_needed", msg("final_reading"), unit_id=h["unit_id"], floor_id=h["floor_id"],
                       floor_name=h["floor_name"] if h["floor_id"] else None, customer_id=c["id"], holding_id=h["id"], held_by=c["name"])


def _moved_accounts(reach: Reach, media: Mapping[str, Any], c: Mapping[str, Any], h: Mapping[str, Any], new: str | None, accounts: list[_Account],
                    said: list[dict[str, str]] | None) -> list[_Account]:
    """The accounts that go with the first day. A bill of the days that move stops it and is named, whoever it was made for; so does what
    an account cannot leave behind. Later: every account that began before the new day. Earlier: the one that began with the old day; when
    a bill was issued from it, it stays as it is, and the days that were added are on no bill."""
    conn, old = reach.conn, h["starts_on"]
    later = new is not None and (old is None or new > old)
    first, end = (old, new) if later else (new, old)  # the days that move: from `first` (None: from ever) until the day before `end`
    moves, ask, stop = [], [], []

    def meets(b: Mapping[str, Any]) -> bool:
        return b["period_start"] < end and (first is None or b["period_end"] > first)

    chosen = None if said is None else {(a["medium"], a["id"]) for a in said}
    if chosen and not chosen <= {a.key for a in accounts}:
        raise not_found(customers.msg("not_found"))
    for a in accounts:
        day, bills = a.row["first_period_start"], a.medium.rows(conn, a.row["id"])
        began = day < new if later else new is not None and day == old  # type: ignore[operator]
        issued = any(b["state"] != "draft" for b in bills)
        over = [b for b in bills if meets(b)]
        if later and began:
            over += [b for b in bills if b not in over and (b["period_start"] < new if b["state"] == "draft" else old is None or day >= old)]  # type: ignore[operator]
        elif began and not issued:
            over = bills
        if a.mine is False or not (over or began and not issued):
            continue
        if a.mine is None and chosen is None:
            ask.append(a)
        elif a.mine or a.key in chosen:  # type: ignore[operator]
            stop += [(a.medium, b) for b in over]
            moves += [a] if began and not issued else []
    if ask:
        raise conflict("customer_accounts_needed", msg("accounts_needed"),
                       accounts=[{"medium": a.medium.name, "id": a.row["id"], "name": a.row["name"], "first_day": a.row["first_period_start"]} for a in ask])
    if not later:
        for m in media.values():
            ids = {i for medium, i in _standing(conn, [h]) if medium == DOOR[m.name]} | {i for a in moves if a.medium is m for i in a.meters}
            stop += [(m, b) for b in conn.execute(
                f"SELECT DISTINCT b.* FROM {m.kind.table} b JOIN {m.name}_account_meters k ON k.account_id = b.account_id JOIN {m.kind.accounts_table} a ON a.id = b.account_id "
                f"WHERE k.meter_id IN ({doors._marks(ids)}) AND a.customer_id IS NOT ? AND b.state != 'void'", (*sorted(ids), c["energy_customer_id"])).fetchall() if meets(b)]
    if stop:
        raise _billed(reach, stop)
    return moves


def _billed(reach: Reach, stop: list[tuple[Any, sqlite3.Row]]) -> ApiError:
    """Which bills: those that were issued first. Their number only to whoever may see that bill."""
    bills = []
    for m, b in stop:
        p, bills_of = turnover._period(b), f"{m.name}.bills"
        sees = reach.holds(bills_of) and reach.span.account(m.name, b["account_id"], bills_of)
        bills.append({"medium": m.name, "id": b["id"] if sees else None, "number": b["number"] if sees else None, "starts_on": p.start.isoformat(),
                      "ends_on": p.last_day.isoformat(), "state": b["state"]})
    bills.sort(key=lambda b: (b["state"] == "draft", b["starts_on"], b["medium"]))
    b = bills[0]
    words = {"first": turnover._he(b["starts_on"]), "last": turnover._he(b["ends_on"])}
    text = msg("draft", **words) if b["state"] == "draft" else msg("billed", number=b["number"], **words) if b["number"] else msg("billed_plain", **words)
    return conflict("customer_entry_billed", text, bills=bills)


# ---------------------------------------------------------------- it is not the same customer

def separate(reach: Reach, c: Mapping[str, Any], revision: int, name: str, kind: str | None) -> tuple[dict[str, Any], bool]:
    """One customer becomes two again: he keeps the places and the people, under `name`; the billing customer is by itself, as before the
    match, with its number, accounts, bills and readings. Whoever was given the bills of the wrong customer sees them no more. He gets the
    telephone he had himself, else the one of his resident card, when this caller may see telephones in its building. Returns the billing
    customer, and whether a telephone stays on the card alone for that reason: said also of a card that has none."""
    conn, eid = reach.conn, c["energy_customer_id"]
    reach.needs_whole(c)
    held, people = customers.holdings(conn, c["id"]), customers.contacts(conn, c["id"])
    for building_id in sorted({x["building_id"] for x in (*held, *people) if x["building_id"]}):
        reach.needs_keeper(building_id)
    customers._fresh(c, revision)
    if not eid or c["billing_closed"] or not (held or people):  # a number that was removed is nobody's to give back
        raise conflict("customer_nothing_to_separate", msg("nothing_to_separate"))
    if any(c["id"] in (r["from"], r["to"]) and r["accounts"] for r in turnover._records(conn)):
        raise conflict("customer_separate_turnover", msg("separate_turnover"))
    own = next((p for p in people if customers.plain_name(p["name"]) == customers.plain_name(name)), None)
    sees = own is not None and reach.viewer.sees_phones(own["building_id"])
    phone = conn.execute("SELECT phone FROM tenant_cards WHERE id = ?", (own["card_id"],)).fetchone()["phone"] if own and sees else ""
    row = conn.execute("SELECT before_bills FROM customers WHERE id = ?", (c["id"],)).fetchone()
    before = json.loads(row["before_bills"] or "{}")
    was = {"phone": phone, **before.get("was", {}), "name": name}
    with customers._whole(conn):
        conn.execute(f"UPDATE customers SET energy_customer_id = NULL, before_bills = NULL, kind = ?, {', '.join(f'{k} = ?' for k in customers.DETAILS)} WHERE id = ?",
                     (kind or c["kind"], *(was.get(k) or "" for k in customers.DETAILS), c["id"]))
        _give_back(conn, eid, before)
        conn.execute("UPDATE customer_contacts SET sees_bills = 0 WHERE customer_id = ?", (c["id"],))
        for unit_id in _units(conn, held, people):  # the first matching would propose the same mistake again
            customers._answer_no(conn, eid, unit_id, reach.principal.user_id)
        customers._touch(conn, c["id"])
    return {"id": eid, "customer_number": c["customer_number"], "name": c["name"]}, own is not None and not sees and not was["phone"]


def _give_back(conn: sqlite3.Connection, energy_customer_id: str, before: Mapping[str, Any]) -> None:
    """What the match put on the billing customer was the other one's: a bill must not go to his mail. What was changed since stays."""
    bills = conn.execute("SELECT * FROM energy_customers WHERE id = ?", (energy_customer_id,)).fetchone()
    not_his = [k for k in before.get("filled", []) if bills[k] == before["was"][k].strip()]
    if not_his:
        conn.execute(f"UPDATE energy_customers SET {', '.join(f'{k} = ?' for k in not_his)}, revision = revision + 1, updated_at = ? WHERE id = ?",
                     (*("" for _ in not_his), now_iso(), energy_customer_id))


def _units(conn: sqlite3.Connection, held: Iterable[Mapping[str, Any]], people: Iterable[Mapping[str, Any]]) -> list[str]:
    ids = [p["unit_id"] for p in people]
    for h in held:
        ids += [h["unit_id"]] if h["unit_id"] else [r[0] for r in conn.execute("SELECT id FROM tenant_units WHERE floor_id = ?", (h["floor_id"],)).fetchall()]
    return list(dict.fromkeys(ids))
