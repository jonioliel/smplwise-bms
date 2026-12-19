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
change without one counts as before the change there (`before`). Every other second is decided by the whole seconds as before."""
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


def order_stamp() -> int:
    """The order stamp of a number change and of a holder's row the hide rule compares with it: microseconds since the epoch, strictly
    increasing within the process (a clock stepped back never orders a later write before an earlier one). Taken on the write
    connection - inside the write lock (db.connection: BEGIN IMMEDIATE) - so the stamps follow the order of the writes."""
    global _last_order
    with _ORDER_LOCK:
        _last_order = max(time.time_ns() // 1000, _last_order + 1)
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


def in_watch(changed_at: Any, at: Any) -> bool:
    """`at` (an ISO time) falls inside the watch week of a change at `changed_at`."""
    start, moment = _parse(changed_at), _parse(at)
    if start is None or moment is None:
        return False
    return start <= moment < start + dt.timedelta(days=WATCH_DAYS)


def open_now(card: Mapping[str, Any]) -> bool:
    """The card's watch week is running now."""
    return in_watch(card.get("phone_changed_at"), now_iso())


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


def _field(row: Any, key: str) -> Any:
    try:
        return row[key]
    except (KeyError, IndexError):
        return None


def hidden(row: Any, since: Mapping[str, Any], order_key: str | None = "created_us") -> bool:
    """An inquiry row (a mapping or a database row) the new number's phone does not see now (`since` from `hidden_since`; a bare time
    works too): opened before the change - by `before`, with the row's order stamp `order_key` (None: a table without stamps - the
    change's own second then counts as after it, the whole-second rule)."""
    cut = cut_of(since.get(str(row["card_id"] or "")))
    if cut is None:
        return False
    if order_key is None:
        return str(row["created_at"] or "") < cut.at
    return before(cut, row["created_at"], _field(row, order_key))


def hidden_sql(since: Mapping[str, Any], card_col: str, at_col: str, order_col: str | None = None) -> tuple[str, list[Any]]:
    """The same rule inside a query (review fix 2, 19.12; TENANTS-NUMBER-CHANGE-HISTORY-2730): " AND NOT (...)" with its arguments,
    leaving out the rows of the cards in `since` (a `Cut` or a bare time per card) dated before the card's change; "" when no card's
    history is hidden. A row without a date is left out too (fails closed). Used where a list is cut or counted, so a hidden row never
    takes a place or a count. TENANTS-NUMBER-CHANGE-CLOCK-2750: `order_col` - the table's order stamp - decides the change's own second
    as `before` does (a row or a change without a stamp is left out there); without it (messages: no stamp) a row of that second is
    kept, the whole-second rule as before."""
    if not since:
        return "", []
    parts: list[str] = []
    args: list[Any] = []
    for card_id, value in sorted(since.items(), key=lambda kv: kv[0]):
        cut = cut_of(value)
        if cut is None:
            continue
        at = f"COALESCE({at_col}, '')"
        if order_col is None:
            parts.append(f"({card_col} = ? AND {at} < ?)")
            args += [card_id, cut.at]
        elif cut.us is None:
            parts.append(f"({card_col} = ? AND {at} <= ?)")
            args += [card_id, cut.at]
        else:
            parts.append(f"({card_col} = ? AND ({at} < ? OR ({at} = ? AND COALESCE({order_col}, -1) <= ?)))")
            args += [card_id, cut.at, cut.at, cut.us]
    if not parts:
        return "", []
    return f" AND NOT ({' OR '.join(parts)})", args


def copy_from(changed_at: Any, same_person_at: Any, asked_at: Any) -> str | None:
    """TENANTS-NUMBER-CHANGE-HISTORY-2730: the time from which the copy of a request asked at `asked_at` holds the card's data - the
    change's time when the request came inside the watch week of the card's last number change and nobody confirmed that the new
    number is the same person (whoever held the number in that week asked; what came before belongs to the previous holder); None -
    the whole copy - otherwise. Decided by the time of the request, not of the download: such a copy waits for the end of the week
    anyway, and a change withdraws every open request, so the card's last change is the one the request came after."""
    if same_person_at or not in_watch(changed_at, asked_at):
        return None
    return str(changed_at)
