# TEST-APP-TIMER-LEAK — A finished test's app leaves an automation timer running: it fires later and opens a database whose test folder is gone (backend shard 2 of the 2.70 gate run 1)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** qa | **Hardware:** False

**Dependencies:** None

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TEST-APP-TIMER-LEAK-1 / AT-TEST-APP-TIMER-LEAK-1:** The timers a test app starts (automations._timer_fire) never fire after their test ended: the test fixtures layer, or the app's own shutdown, cancels them (the same layer as DOOR-AUTOMATION-SHARD-DB-FLAKE's pool closing); a test proves that no timer of a finished test fires afterwards; the two 'unable to open database file' warnings of backend shard 2 (tr2700r1) do not recur; no product change unless a real defect is proven (then a regression test first).

## Deliverables
- The test fixtures (and the product only if a real defect is proven), a regression test, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
