# SEARCH-FILTER-COUNT-2810 - the badge of the filters key showed "-1"

Found while COUNT-BY-TYPE-2810 was photographed. Base: `pilot/TRIAL-2810` at `3eb50b4b86`. Target release: 2.81. No migration, no
new text, no new setting, no change of an answer of the server.

## What was wrong

On the residents screen the filters key carries the number of the filters that are on. `filterCount()` in `residents-logic.ts` counts
the role, the channel, the consent, the status, the floor and the unit, "besides the search text". The screen took one more off
whenever a search text was typed:

| On the screen | The badge before | The badge now |
|---|---|---|
| a search text alone | `-1` | none |
| a search text and one filter | none | `1` |
| a search text and two filters | `1` | `2` |
| filters without a search text | right | the same |

The key's name for a screen reader carries the same number, and is corrected with it. The fault is as old as the screen
(TENANTS-RESIDENTS-2690).

## The change

`frontend/src/tenants/tenants-residents.ts`: the subtraction is gone; the count is used as it is.

## Verification

On the test server.

| What | On | Result |
|---|---|---|
| the test of the badge, three sizes | the code before (`188d84a0f1`) with the test of `5cf14c5b46` | 3 failed, on the number, on the name of the key and on the number with one filter |
| the same, 5 times each | `5cf14c5b46` | 15 passed |
| `evidence-tenants-residents-2690.spec.ts`, the whole file, three sizes | `5cf14c5b46` | 91 passed, none failed |
| `unit-tenants-residents-2690.spec.ts` | `c3c2b90162` | 14 passed |
| types, ESLint of the changed files, the design and the translation ratchets, the build | `c3c2b90162` | clean |

## Found beside it, not changed here

- The list of results holds seven rows whatever its height. On a tablet and a phone the pager lies on the sixth row and the seventh is cut off; it did so before this change. The first form of the new test failed on it, on the code before
  and after alike, so the test now measures the badge only.
- A search text typed before the building was chosen (a slow connection) is cleared by that choice. The new test failed on it once in a busy run, and now waits for the building.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SEARCH-FILTER-COUNT-2810", "title": "The badge of the filters key on the residents screen counts the filters, not the search text", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["TENANTS-RESIDENTS-2690"], "chapters": [], "screens": ["#/tenants/residents"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A search text alone shows no number on the filters key", "A search text and one filter show 1", "The name of the key says the same number"],
 "requirement_ids": ["R-SEARCH-FILTER-COUNT-2810-1"], "test_ids": ["AT-SEARCH-FILTER-COUNT-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/src/tenants/tenants-residents.ts", "docs/changes/SEARCH-FILTER-COUNT-2810.md"],
 "evidence": ["docs/changes/SEARCH-FILTER-COUNT-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SEARCH-FILTER-COUNT-2810-1", "requirement_ids": ["R-SEARCH-FILTER-COUNT-2810-1"], "task_ids": ["SEARCH-FILTER-COUNT-2810"],
 "title": "The number on the filters key with a search text, with a filter, and with both", "kind": "ui",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-tenants-residents-2690.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
