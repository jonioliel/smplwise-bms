"""BILL-FAIL-SHOWN-2820: whoever keeps the bills of one building is told of the bills that were not made in it, and of no other."""
from __future__ import annotations

from test_customer_role_building_2800 import two  # noqa: F401 - the fixture
from test_customer_turnover_2780 import w  # noqa: F401 - `two` stands on it


def test_whoever_keeps_one_building_is_told_of_its_groups_alone(two):  # noqa: F811
    with two.db.connection() as conn:
        for key in ("bina", "both_a", "both_b", "joined"):
            aid = two.accs[key]["id"]
            conn.execute("UPDATE energy_accounts SET auto_mode = 'draft' WHERE id = ?", (aid,))
            conn.execute("INSERT INTO energy_auto_runs(account_id, period_start, period_end, status, bill_id, error_code, attempts, next_attempt_at, created_at, updated_at) "
                         "VALUES (?, '2025-01-01', '2025-02-01', 'failed', NULL, 'tariff_missing', 1, '2026-10-02T15:00:00Z', '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z')", (aid,))
    names = lambda user: {i["account_name"] for i in two.ask("GET", "/api/v1/energy/bills/not-made", user=user)["items"]}  # noqa: E731
    assert names("rona") == {"חשמל שניים א"} and names("tamir") == {"חשמל ב1", "חשמל שניים ב"}
    assert names(None) == {"חשמל ב1", "חשמל שניים א", "חשמל שניים ב", "חשמל משותף"}
