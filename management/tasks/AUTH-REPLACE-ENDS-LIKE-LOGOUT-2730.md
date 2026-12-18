# AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 — A home-system sign-in that replaces an Arx session ends less than a logout does

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730-1 / AT-AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730-1:** When a platform sign-in replaces a live Arx session, the old session's live connections close at once, and the phone app's device token and its own cookie chain are handled the same as a logout; the session row reason becomes 'replaced' with the next migration that touches the table. Red tests first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
