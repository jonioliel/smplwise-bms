"""The SQL of payment tracking's shared rules and the residents' payment routes (services/tenants/gate_payments.py; CR-ROUTER-SQL-2450
pattern, the router SQL ratchet tests/test_router_sql_ratchet_2620.py), moved here unchanged: same text, same arguments, same order of
calls; where gate_payments built a statement (an `IN (?,..)` list, the audience filter, the resident's period filter) the builder moved
with it. Each function runs on the connection the caller hands it; nothing here opens, commits or releases a connection.

Named `gate_*` because the gate imports it: it imports nothing of the application (the gate's import allow-list,
tests/test_tenants_gate_attacks_2690.py) - only the gate module of the number watch, for the order stamp of a report."""
from __future__ import annotations

import sqlite3
from typing import Any, Sequence

from . import gate_number_watch

Rows = list[sqlite3.Row]

# TENANTS-PAY-BY-SIZE-2730: `amount_minor` is the row's own amount (a row made before migration 0254 reads its demand's amount)
ROW_SQL = ("SELECT cu.*, c.title, COALESCE(cu.amount_due_minor, c.amount_minor) AS amount_minor, c.currency, c.payee, c.pay_link, c.building_id, "
           "c.state AS charge_state, "
           "u.label AS unit_label, b.name AS building_name FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id "
           "JOIN tenant_units u ON u.id = cu.unit_id JOIN buildings b ON b.id = c.building_id")


# ---------------------------------------------------------------- the audience

def live_floor_count(conn: Any, building_id: str, floor_ids: Sequence[str]) -> int:
    """How many of these floors are live floors of the building (at least one id)."""
    marks = ",".join("?" * len(floor_ids))
    return conn.execute(f"SELECT COUNT(*) FROM floors WHERE building_id = ? AND deleted_at IS NULL AND id IN ({marks})",
                        (building_id, *floor_ids)).fetchone()[0]


def live_unit_count(conn: Any, building_id: str, unit_ids: Sequence[str]) -> int:
    """How many of these units are live units on live floors of the building (at least one id)."""
    marks = ",".join("?" * len(unit_ids))
    return conn.execute(f"SELECT COUNT(*) FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND u.deleted_at IS NULL "
                        f"AND f.deleted_at IS NULL AND u.id IN ({marks})", (building_id, *unit_ids)).fetchone()[0]


def audience_unit_ids(conn: Any, building_id: str, rule: dict[str, Any], default_kinds: Sequence[str]) -> list[str]:
    """The live units of an audience rule now, from the roof down: `units` exactly, else `floors` x `kinds` (`default_kinds` when the
    rule names none)."""
    return [r["id"] for r in audience_unit_rows(conn, building_id, rule, default_kinds)]


def audience_unit_rows(conn: Any, building_id: str, rule: dict[str, Any], default_kinds: Sequence[str]) -> Rows:
    """audience_unit_ids with what prices each unit and what the preview shows (TENANTS-PAY-BY-SIZE-2730): id, label, kind, type_key, area_centi,
    floor_id, floor_name. No kind at all (a demand by kind with no amount) is no unit."""
    if not rule.get("units") and not (rule.get("kinds") or default_kinds):
        return []
    sql = ("SELECT u.id, u.label, u.kind, u.type_key, u.area_centi, u.floor_id, f.name AS floor_name FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
           "WHERE f.building_id = ? AND u.deleted_at IS NULL AND f.deleted_at IS NULL")
    args: list[Any] = [building_id]
    if rule.get("units"):
        sql += f" AND u.id IN ({','.join('?' * len(rule['units']))})"
        args += rule["units"]
    else:
        if rule.get("floors"):
            sql += f" AND u.floor_id IN ({','.join('?' * len(rule['floors']))})"
            args += rule["floors"]
        kinds = rule.get("kinds") or default_kinds
        sql += f" AND u.kind IN ({','.join('?' * len(kinds))})"
        args += list(kinds)
    sql += " ORDER BY f.level DESC, f.sort_order, u.sort_order, u.label"
    return conn.execute(sql, args).fetchall()


# ---------------------------------------------------------------- periods

def insert_period_row(conn: Any, row_id: str, charge_id: str, unit_id: str, period: str, due: str, opened_late: int, stamp: str, *,
                      amount_due_minor: int, area_centi: int | None = None) -> int:
    """One unit's row of a demand's period with what it owes (and the area it was priced by), unless it exists (idempotent); 1 when
    written, else 0."""
    cur = conn.execute("INSERT OR IGNORE INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, opened_late, amount_due_minor, area_centi, "
                       "created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                       (row_id, charge_id, unit_id, period, due, opened_late, amount_due_minor, area_centi, stamp, stamp))
    return cur.rowcount


def open_monthly_charges(conn: Any, charge_id: str | None = None) -> Rows:
    """The open monthly demands (or the one named)."""
    sql = ("SELECT * FROM tenant_charges WHERE state = 'open' AND recurrence = 'monthly'" + (" AND id = ?" if charge_id else ""))
    return conn.execute(sql, (charge_id,) if charge_id else ()).fetchall()


def advance_opened_periods(conn: Any, charge_id: str, k: int) -> None:
    """The demand's next period to open is k + 1 - only if no other pass moved it since it read k."""
    conn.execute("UPDATE tenant_charges SET opened_periods = ? WHERE id = ? AND opened_periods = ?", (k + 1, charge_id, k))


# ---------------------------------------------------------------- the resident's rows and "I paid"

def cards_start(conn: Any, card_ids: Sequence[str]) -> Rows:
    """(id, lives_from, created_at) of these cards (at least one id): what their first period in their home unit is decided by."""
    marks = ",".join("?" * len(card_ids))
    return conn.execute(f"SELECT id, lives_from, created_at FROM tenant_cards WHERE id IN ({marks})", card_ids).fetchall()


def resident_rows(conn: Any, since: dict[str, str], open_max: int, rows_max: int) -> tuple[Rows, Rows]:
    """The open demands' rows of these units from each one's first period (at least one unit): (the open rows - unpaid / reported - the
    oldest first, at most `open_max`; the settled rows - paid / exempt - the newest first, at most `rows_max`)."""
    where = " OR ".join("(cu.unit_id = ? AND cu.period >= ?)" for _ in since)
    args = tuple(x for unit_id, first in since.items() for x in (unit_id, first))
    base = f"{ROW_SQL} WHERE c.state = 'open' AND ({where})"
    todo = conn.execute(f"{base} AND cu.state IN ('unpaid', 'reported') ORDER BY cu.due_date, c.title, cu.id LIMIT {int(open_max)}", args).fetchall()
    done = conn.execute(f"{base} AND cu.state IN ('paid', 'exempt') ORDER BY cu.due_date DESC, c.title, cu.id LIMIT {int(rows_max)}", args).fetchall()
    return todo, done


def open_row(conn: Any, row_id: str) -> sqlite3.Row | None:
    """One row of an open demand, with its demand's and place's fields; None for an unknown row or a closed demand."""
    return conn.execute(f"{ROW_SQL} WHERE cu.id = ? AND c.state = 'open'", (row_id,)).fetchone()


def mark_reported(conn: Any, row_id: str, new: str, paid_via: str | None, means: str | None, stamp: str) -> int:
    """"I paid" moves an unpaid row to `new` (write connection); 1 when the row was still unpaid, else 0."""
    cur = conn.execute("UPDATE tenant_charge_units SET state = ?, paid_via = ?, means = ?, reported_at = ?, updated_at = ?, revision = revision + 1 "
                       "WHERE id = ? AND state = 'unpaid'", (new, paid_via, means, stamp, stamp, row_id))
    return cur.rowcount


def insert_report(conn: Any, report_id: str, row_id: str, card_id: str, means: str | None, stamp: str, note: str) -> None:
    """The resident's "I paid" (write connection). TENANTS-NUMBER-CHANGE-CLOCK-2750: with its order stamp beside the time - the copy
    asked after a number change leaves out the previous holder's reports, in the change's own second too (gate_number_watch)."""
    conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, means, reported_at, reported_us, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
                 (report_id, row_id, card_id, means, stamp, gate_number_watch.order_stamp(), note))
