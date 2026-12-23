# SCHED-BAR-FIT-2790 - the schedules are fitted again when the bar over them takes a second row

## 1. What was wrong

At 1366x768 the list of the schedules (`#/devices/schedules`, the rows view) sometimes held one row too many: the screen scrolled by 45 px, and
stayed so until something else on it changed. The gate of 2.79 met it once (`evidence-noscroll-295`, "vertical overflow of schedules-rows at
1366x768", received 45) and it looked like a slow machine.

## 2. The cause

The screen counts the rows that fit after each of its own updates (`measureFit`). The bar over the list holds the tabs of the other kinds
(automations, scenes, scripts). Their counts arrive in an answer of their own. When that answer is the last one:

1. The list was fitted under a bar of one row (42 px): 8 schedules.
2. The answer comes, the screen updates and measures at once. The tabs are an element of their own and have not drawn the new kinds yet, so the bar is
   still 42 px high.
3. The tabs draw, the bar takes a second row (90 px), the list moves down by 48 px, and nobody measures again.

When the answer comes before the list, as it mostly does, nothing is seen. Recorded frame by frame on a loaded server: 6 of 60 openings ended with the extra row.

## 3. The change

`frontend/src/screens/devices-schedules.ts`: the height of the bar is kept with the fit, and a `ResizeObserver` on the bar asks for a new fit when the
height is another one. The observer runs before the frame is painted. It watches the bar and not the list, so a new fit cannot start it again.

No wait time was raised and nothing was quarantined.

## 4. The test

`frontend/tests/evidence-noscroll-295.spec.ts` holds back the answer about the other kinds until the list is drawn, at the four sizes of the file. The
service worker is off in these tests: it answers for the files of the interface, so a held file would not be held.

## 5. What was run

On the test server, 23.12.2026, base `6c7852298`, demo data.

| What | Before | With the change |
| --- | --- | --- |
| the new tests, 1366x768 / 1440x900 / 1180x820 / 390x844 | 1366x768 failed with 45, as in the gate; the other three passed (their bar does not change its rows) | 4 passed |
| the whole of `evidence-noscroll-295`, desktop project | not run again | 29 passed |
| 60 openings at 1366x768, files delayed by chance, half of them at a processor four times slower | 6 ended with the extra row | 0 of 60, and 0 of 60 with the service worker off |
| `evidence-schedules-list`, `layout-schedules-parity` (desktop also `evidence-schedules-editor`) | | desktop 78 passed, 1 skipped; mobile 38 passed, 5 skipped; tablet 38 passed, 5 skipped |
| unit specs of the schedules | | 157 passed, 8 skipped |
| `tsc` of the source and of the tests, eslint, design and i18n ratchets, waits lint | | 0 errors |

NOT_RUN: the full gate; a real installation; Firefox and Safari; that no frame at all is painted with the extra row (it follows from the order of the observer in a frame, and was not recorded).

## 6. The other failures of `evidence-noscroll-295` in the same run

`schedules-cards`, `automations-rows` and `scripts` at 390x844 failed otherwise: "Timeout 5000ms exceeded while waiting on the predicate", without a
value. The page did not answer one question in five seconds. Their neighbours took 10 to 60 seconds then instead of 3. That is a stalled machine;
no overflow was seen in them.
The automations screen was opened 45 times in the same way (1366x768, 1180x820, 390x844): it never ended with an overflow. It was not changed.

## 7. Registry lines

`management/tasks.json`:

```json
{"id": "SCHED-BAR-FIT-2790", "title": "The schedules are fitted again when the bar over them takes a second row", "epic": "UX",
 "phase": "V2", "dependencies": ["FLAKY-LOAD-2790"], "chapters": [], "screens": ["#/devices/schedules"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At 1366x768 the list of the schedules does not scroll when the counts of the other kinds arrive after it", "No wait time raised, nothing quarantined"],
 "requirement_ids": ["R-SCHED-BAR-FIT-2790-1"], "test_ids": ["AT-SCHED-BAR-FIT-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/screens/devices-schedules.ts", "frontend/tests/evidence-noscroll-295.spec.ts", "docs/changes/SCHED-BAR-FIT-2790.md"],
 "evidence": ["docs/changes/SCHED-BAR-FIT-2790.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SCHED-BAR-FIT-2790-1", "requirement_ids": ["R-SCHED-BAR-FIT-2790-1"], "task_ids": ["SCHED-BAR-FIT-2790"],
 "title": "The list of the schedules does not scroll when the bar over it grows after it was fitted", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-noscroll-295.spec.ts --project=desktop"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 8. Line for the add-on's change log (written at the cut)

* Hebrew: "רשימת התזמונים נכנסת במסך בלי גלילה גם כשהמספרים של האוטומציות והסצנות מגיעים אחריה."
* English: "The list of schedules fits the screen without scrolling also when the counts of the automations and scenes arrive after it."
