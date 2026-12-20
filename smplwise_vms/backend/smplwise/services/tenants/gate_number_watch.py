"""TENANTS-PRIVACY-PHONE-SWAP-2730: the watch week after the management writes a card's number (docs/changes/TENANTS-PRIVACY-PHONE-SWAP-2730.md;
docs/security/TENANTS_RESIDENT_GATE.md sections 11 and 14). Named `gate_*` because the residents' gate reads it too (the inquiries a
new number's phone may see); it imports nothing of the operator side.

Why: a copy or erasure request asked from the app right after the management changed a card's number was carried out by one manager
with no wait - also by the person who wrote that number - without the safeguards of a request recorded on the resident's behalf (the
wait, the notice, a second manager); the new number's phone also saw the card's earlier inquiries at once.

The rule (the review's recommendations 1a and 3a; fixed in code, not a setting - like the limits of a request on a resident's behalf):

* `store.update_card` stamps `phone_changed_at` / `phone_changed_by` when the management writes a NEW number on an existing card (a
  change, or a number added to a card that had none). The same number again, a removed number and a new card do not (the residents'
  import never changes an existing card's number: it matches cards by their number).
* A copy or erasure request recorded for the card in the `WATCH_DAYS` that follow (from the app or on the resident's behalf) waits
  until the week ends (`hold_until`), and the person who wrote the number does not carry it out: another manager or the system
  administrator does (services/tenants/privacy.py). The management's list shows that the number was changed, and when.
* The phone of the new number does not see the inquiries opened before the change for that week, unless another manager confirmed
  it is the same person (`same_person_at`; the requests keep their wait). Review fix 2 (19.12): nor the messages sent to the card
  before the change, nor its earlier privacy requests - `hidden_sql` puts the same rule in the reading itself (lists, counts, ids).
* TENANTS-NUMBER-CHANGE-HISTORY-2730: the copy of a request asked inside the week (and not confirmed as the same person) holds only
  what was recorded on the card since the change (`copy_from`) - in the app and in the management's hand-over.

One clock for all of it: the database's (`now_iso`), the clock of `created_at` of every request and inquiry; a request is inside the
watch when it was created inside the week that followed the card's last number change (a change withdraws every open request of
the card - privacy.card_hook - so an open request is never older than the card's last change).

TENANTS-NUMBER-CHANGE-CLOCK-2750: that clock has whole seconds, so a row the previous holder made in the very second of the change was
not "before" it. The change and the holder's own rows the rule compares (privacy requests, inquiries, payment reports) also carry an
order stamp (`order_stamp`; migration 0271, provisional number): inside the change's own second the stamps decide, and a row or a
change without one counts as before the change there (`before`) - the rows of the tables without stamps too (messages, link sends,
the card's marketing answer). Every other second is decided by the whole seconds. The review of 20.12 (F1): a clock stepped back
after the previous holder's rows would date the change before them, so a change is never dated before a row the card already has
(`change_cut`: its time is the newest of now and those rows' times, its stamp above theirs). Such a change may be dated ahead of the
clock; its week runs from the change (`open_now`), and a request after it in the order of the writes is inside it (`in_watch`)."""
from __future__ import annotations

import datetime as dt
import sqlite3
import threading
import time
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from ...db import now_iso

UTC = dt.timezone.utc
WATCH_DAYS = 7


# ---------------------------------------------------------------- the order inside the change's second (NUMBER-CHANGE-CLOCK)

@dataclass(frozen=True)
class Cut:
    """The moment of a card's last number change: its time (`at`, `phone_changed_at` - whole seconds) and its order stamp (`us`,
    `phone_changed_us`; None for a change written before the stamps or filled from the activity log)."""
    at: str
    us: int | None = None


def _stamp(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def cut_of(value: Any) -> Cut | None:
    """The change a caller names: a `Cut`, or a bare time (no order stamp); None for nothing."""
    if isinstance(value, Cut):
        return value if value.at else None
    if isinstance(value, str) and value:
        return Cut(value)
    return None


def card_cut(changed_at: Any, changed_us: Any) -> Cut | None:
    """The `Cut` of a card's `phone_changed_at` / `phone_changed_us` (None without a change)."""
    return Cut(changed_at, _stamp(changed_us)) if isinstance(changed_at, str) and changed_at else None


_ORDER_LOCK = threading.Lock()
_last_order = 0


def order_stamp(after: int | None = None) -> int:
    """The order stamp of a number change and of a holder's row the hide rule compares with it: microseconds since the epoch, and above
    every stamp this process gave before and above `after` (a number change passes the highest stamp its card's rows carry). Taken on
    the write connection - inside the write lock (db.connection: BEGIN IMMEDIATE) - so inside the process the stamps follow the order of
    the writes, even when the clock is stepped back. They decide only inside one second: a row dated in an earlier second is before the
    change whatever its stamp, so a clock stepped back by a second or more is answered by the change's date (`change_cut`), not here.
    A restart starts again from the clock (the next number change starts above its card's rows)."""
    global _last_order
    with _ORDER_LOCK:
        _last_order = max(time.time_ns() // 1000, _last_order + 1, (after + 1) if isinstance(after, int) else 0)
        return _last_order


def before(cut: Any, at: Any, us: Any = None) -> bool:
    """A row dated `at` with the order stamp `us` was recorded before the change `cut` (a `Cut` or its bare time): in an earlier second;
    or in the change's own second unless both stamps are known and the row's is the later one - a row or a change without a stamp counts
    as before it there (fails closed: the new number's phone cannot pair, ask or pay in the second of the change). A row without a date is
    before too; nothing is before no change."""
    c = cut_of(cut)
    if c is None:
        return False
    moment = str(at or "")
    if moment != c.at:
        return moment < c.at
    row = _stamp(us)
    return not (row is not None and c.us is not None and row > c.us)


def parse(at: Any) -> dt.datetime | None:
    """An ISO time of the module's clock (None for anything else)."""
    return _parse(at)


def _parse(at: Any) -> dt.datetime | None:
    if not isinstance(at, str) or not at:
        return None
    try:
        t = dt.datetime.fromisoformat(at.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=UTC)


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def until(changed_at: Any) -> str | None:
    """The end of the watch that a number change at `changed_at` opened (None without a change)."""
    t = _parse(changed_at)
    return _iso(t + dt.timedelta(days=WATCH_DAYS)) if t else None


def in_watch(changed_at: Any, at: Any, changed_us: Any = None, at_us: Any = None) -> bool:
    """`at` (an ISO time) falls inside the watch week of a change at `changed_at`. TENANTS-NUMBER-CHANGE-CLOCK-2750 (review F1): a row
    dated before the change is inside it when both order stamps are known and the row's is the later one - it was written after the
    change, whose date `change_cut` may have put ahead of the clock (the week holds more, never less)."""
    start, moment = _parse(changed_at), _parse(at)
    if start is None or moment is None:
        return False
    if moment < start:
        row, change = _stamp(at_us), _stamp(changed_us)
        return row is not None and change is not None and row > change
    return moment < start + dt.timedelta(days=WATCH_DAYS)


def open_now(card: Mapping[str, Any]) -> bool:
    """The card's watch week is running now: from the change until `until`. A change dated ahead of the clock (`change_cut`, review F1:
    the clock was stepped back) has happened all the same - its week runs already."""
    start, now = _parse(card.get("phone_changed_at")), _parse(now_iso())
    return start is not None and now is not None and now < start + dt.timedelta(days=WATCH_DAYS)


def history_hidden(card: Mapping[str, Any]) -> bool:
    """The new number's phone does not see the card's inquiries opened before the change: the week runs and nobody confirmed yet that
    it is the same person."""
    return open_now(card) and not card.get("same_person_at")


def watch_of(conn: sqlite3.Connection, card_id: str) -> dict[str, str] | None:
    """{"from", "until", "by"} while the card's watch week runs now; None otherwise."""
    r = conn.execute("SELECT phone_changed_at, phone_changed_by FROM tenant_cards WHERE id = ?", (card_id,)).fetchone()
    if r is None or not open_now({"phone_changed_at": r[0]}):
        return None
    return {"from": r[0], "until": until(r[0]) or "", "by": r[1] or ""}


def hidden_since(conn: sqlite3.Connection, card_ids: list[str]) -> dict[str, Cut]:
    """{card id: the change (`Cut`: its time and order stamp)} for the cards among these whose history from before the change is hidden
    now."""
    if not card_ids:
        return {}
    rows = conn.execute("SELECT id, phone_changed_at, phone_changed_us, same_person_at FROM tenant_cards "
                        f"WHERE id IN ({','.join('?' * len(card_ids))}) AND phone_changed_at IS NOT NULL", card_ids).fetchall()
    out: dict[str, Cut] = {}
    for r in rows:
        cut = card_cut(r[1], r[2])
        if cut is not None and history_hidden({"phone_changed_at": r[1], "same_person_at": r[3]}):
            out[r[0]] = cut
    return out


# TENANTS-NUMBER-CHANGE-CLOCK-2750 review F1: what a new number's change is dated after - the card's rows the hide rule and the copy's
# limits compare with the change (with their order stamps, then the times of the tables without stamps)
_STAMPED_ROWS: tuple[tuple[str, str, str], ...] = (("tenant_privacy_requests", "created_at", "created_us"),
                                                   ("tenant_inquiries", "created_at", "created_us"),
                                                   ("tenant_payment_reports", "reported_at", "reported_us"))
_UNSTAMPED_TIMES: tuple[str, ...] = (
    "SELECT MAX(COALESCE(m.sent_at, m.created_at)) FROM tenant_message_recipients r JOIN tenant_messages m ON m.id = r.message_id "
    "WHERE r.card_id = ?",
    "SELECT MAX(created_at) FROM tenant_link_sends WHERE card_id = ?",
    "SELECT MAX(at) FROM tenant_activity WHERE card_id = ?",
)


def change_cut(conn: sqlite3.Connection, card_id: str, now: str) -> Cut:
    """The time and order stamp of a new number written on this card now (store.update_card, inside its write lock). Review F1 (20.12):
    never before a row the card already has - the time is the newest of `now`, the card's last change, its marketing answer and link
    send, and the times of its privacy requests, inquiries, payment reports, messages, link sends and activity rows; the stamp is above
    every stamp those rows and the last change carry. So after a clock stepped back every earlier row is at most in the change's second,
    where the stamps (or, without one, the rule "unknown order is before") put it before the change. With the clock running forward
    the time is `now` itself."""
    times: list[Any] = [now]
    stamps: list[Any] = []
    card = conn.execute("SELECT phone_changed_at, phone_changed_us, marketing_consent_at, link_sent_at FROM tenant_cards WHERE id = ?",
                        (card_id,)).fetchone()
    if card is not None:
        times += [card[0], card[2], card[3]]
        stamps.append(card[1])
    for table, at_col, order_col in _STAMPED_ROWS:
        r = conn.execute(f"SELECT MAX({at_col}), MAX(CASE WHEN typeof({order_col}) = 'integer' THEN {order_col} END) FROM {table} "
                         "WHERE card_id = ?", (card_id,)).fetchone()
        times.append(r[0])
        stamps.append(r[1])
    times += [conn.execute(sql, (card_id,)).fetchone()[0] for sql in _UNSTAMPED_TIMES]
    moments = [t for t in (_parse(x) for x in times) if t is not None]
    highest = max((x for x in (_stamp(v) for v in stamps) if x is not None), default=None)
    return Cut(_iso(max(moments)) if moments else now, order_stamp(highest))


def _field(row: Any, key: str) -> Any:
    try:
        return row[key]
    except (KeyError, IndexError):
        return None


def hidden(row: Any, since: Mapping[str, Any], order_key: str | None = "created_us") -> bool:
    """An inquiry row (a mapping or a database row) the new number's phone does not see now (`since` from `hidden_since`; a bare time
    works too): opened before the change - by `before`, with the row's order stamp `order_key` (None: a table without stamps - a row
    of the change's own second counts as before it)."""
    cut = cut_of(since.get(str(row["card_id"] or "")))
    if cut is None:
        return False
    return before(cut, row["created_at"], _field(row, order_key) if order_key else None)


def hidden_sql(since: Mapping[str, Any], card_col: str, at_col: str, order_col: str | None = None) -> tuple[str, list[Any]]:
    """The same rule inside a query (review fix 2, 19.12; TENANTS-NUMBER-CHANGE-HISTORY-2730): " AND NOT (...)" with its arguments,
    leaving out the rows of the cards in `since` (a `Cut` or a bare time per card) dated before the card's change; "" when no card's
    history is hidden. A row without a date is left out too (fails closed). Used where a list is cut or counted, so a hidden row never
    takes a place or a count. TENANTS-NUMBER-CHANGE-CLOCK-2750: `order_col` - the table's order stamp - decides the change's own second
    as `before` does (a row or a change without a stamp is left out there; review F2: a stamp that is not an integer counts as none,
    as in Python); without it (messages: no stamp) every row of that second is left out (its order is not known - review F4)."""
    if not since:
        return "", []
    parts: list[str] = []
    args: list[Any] = []
    for card_id, value in sorted(since.items(), key=lambda kv: kv[0]):
        cut = cut_of(value)
        if cut is None:
            continue
        at = f"COALESCE({at_col}, '')"
        if order_col is None or cut.us is None:
            parts.append(f"({card_col} = ? AND {at} <= ?)")
            args += [card_id, cut.at]
        else:
            stamp = f"CASE WHEN typeof({order_col}) = 'integer' THEN {order_col} ELSE -1 END"
            parts.append(f"({card_col} = ? AND ({at} < ? OR ({at} = ? AND {stamp} <= ?)))")
            args += [card_id, cut.at, cut.at, cut.us]
    if not parts:
        return "", []
    return f" AND NOT ({' OR '.join(parts)})", args


def copy_from(changed_at: Any, same_person_at: Any, asked_at: Any, changed_us: Any = None, asked_us: Any = None) -> str | None:
    """TENANTS-NUMBER-CHANGE-HISTORY-2730: the time from which the copy of a request asked at `asked_at` holds the card's data - the
    change's time when the request came inside the watch week of the card's last number change and nobody confirmed that the new
    number is the same person (whoever held the number in that week asked; what came before belongs to the previous holder); None -
    the whole copy - otherwise. Decided by the time of the request, not of the download: such a copy waits for the end of the week
    anyway, and a change withdraws every open request, so the card's last change is the one the request came after.
    TENANTS-NUMBER-CHANGE-CLOCK-2750: with the order stamps of the change and of the request (`in_watch`)."""
    if same_person_at or not in_watch(changed_at, asked_at, changed_us, asked_us):
        return None
    return str(changed_at)
