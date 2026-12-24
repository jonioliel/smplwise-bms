# PRICE-MOVED-BACK-2810 - a price that is corrected and moved back is replaced

Electricity. One condition in `energy_billing.apply_version_change`. No migration, no setting, no screen. The commit stands alone: it is on the 2.80 train
(`db304a7818`) and can be taken without TURNOVER-HOUR-REST-2810.

A price that no bill used can be corrected and moved, in one step, to a day that was billed already. The corrected price begins after the last bill. It now
replaces the price before the correction, wherever that one began, and there is one price from that day on. A price that a bill used stays, and the corrected one is
added after that bill, as before.

Water has no such plan: a move into days that were billed is refused (`tariff_period_sealed`), and a move to the day after them replaces the price. No change there.

Tests: `tests/test_price_moved_back_2810.py`.

| What | Result |
| --- | --- |
| The plan and its application on a database in memory, before and after the change | before: the old price came back on its own day, or 409 `version_exists` when that is the day after the bill; after: one price |
| `test_price_moved_back_2810.py` on the code before the change (`db304a7818`), a workstation | 2 failed, 2 passed: the old price came back on its own day, and 409 `version_exists` |
| The same with it (`7b77cee4a4`), a workstation | 4 passed |
| Wide rounds and the full gate | NOT_RUN |
