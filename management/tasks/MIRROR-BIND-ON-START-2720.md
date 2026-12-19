# MIRROR-BIND-ON-START-2720 — The automations and schedules mirrors bind to the database only on the first request to their routes: after an add-on restart, until someone opens those screens, an armed door automation may ignore automation_triggered

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-MIRROR-BIND-ON-START-2720-1 / AT-MIRROR-BIND-ON-START-2720-1:** Found by reading code in TEST-APP-TIMER-LEAK (not run). Prove it with a red test first: start an app, send no request to the automations or schedules routes, deliver automation_triggered from the fake bridge and check that the armed door automation runs. If confirmed, bind both mirrors at app start-up (main.py) and make sure the full pull at connect time happens; if not confirmed, explain why and keep the test as a guard. Report whether sites on published versions are affected and since which version. Fakes only; no live door or device action. Target version 2.72.

## Deliverables
- A branch of its own cut from TEST-APP-TIMER-LEAK-2720, the red test, the fix, change note with the impact on published versions

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
