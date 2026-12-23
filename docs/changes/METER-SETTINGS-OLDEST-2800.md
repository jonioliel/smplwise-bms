# METER-SETTINGS-OLDEST-2800 - the first hour of each meter is read once

Row `METER-SETTINGS-OLDEST-2800`, version 2.80. Branch `pilot/METER-SETTINGS-OLDEST-2800` on 2.79.0. No migration, no change of an answer, no screen.

The page "Data retention" (`METER-SETTINGS-2790`) says since when the measurements are kept, and how many hours there are. Both need the first hour of every meter. It is at the old end
of the table, which nothing else reads, so on a computer that just started each meter cost reads of the disk, every time the page was opened.

`MeasureStore` now keeps the first hour of each meter in memory (`_first_hours`):

| What happens | What is read again |
|---|---|
| Hours were deleted by the retention time | All the meters |
| A backup was imported | All the meters |
| New hours were summed up | Only a meter whose first hour is not before them |
| A meter that has no hour yet | That meter, until it has one |
| The server started | All the meters, once |

A page that runs together with a deletion does not leave the old answer in memory. The number of the changes is read before the page opens the file, because an open
file goes on showing the hours of before the deletion. What the page says that once can be old, and the next one is right.

The same numbers serve `oldest()`, `held()` (in a big file) and `first_at()` (the page of a meter).

## Tests

`tests/test_meter_oldest_2800.py`. Without the change the old end is read again every time, and that test fails. With the number of the changes read after the
file was opened, three more fail: a deletion in the middle of each of `oldest()`, `held()` and `first_at()`. The others say that the answers are the same, also
after readings, sums, deletions and imports in any order.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-SETTINGS-OLDEST-2800", "title": "The first hour of each meter is read from the disk once", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-SETTINGS-2790"], "chapters": [], "screens": [],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The page of the data retention reads the old end of the hourly table once, and again only after a deletion or an import", "The answers are the same as before"],
 "requirement_ids": ["R-METER-SETTINGS-OLDEST-2800-1"], "test_ids": ["AT-METER-SETTINGS-OLDEST-2800-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P3",
 "deliverables": ["smplwise_vms/backend/smplwise/services/meter_history.py", "docs/changes/METER-SETTINGS-OLDEST-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-SETTINGS-OLDEST-2800-1", "requirement_ids": ["R-METER-SETTINGS-OLDEST-2800-1"], "task_ids": ["METER-SETTINGS-OLDEST-2800"],
 "title": "The first hour of each meter: read once, after a deletion, a new meter, an import, and a deletion in the middle", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_oldest_2800.py tests/test_meter_history_server_2780.py tests/test_meter_settings_2790.py"], "expected": "All tests pass", "status": "NOT_RUN",
 "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
