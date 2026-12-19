# AUTH-REPLACE-GAPS-2740 — A sign-in that replaces a live session ends that session whatever its kind, on every sign-in path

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
- **R-AUTH-REPLACE-GAPS-2740-1 / AT-AUTH-REPLACE-GAPS-2740-1:** One helper ends the session that the browser's cookie names, whatever its kind, and every sign-in path calls it (the platform sign-in, the Arx user's password, second step and passkey, and the phone app's redeem), with sockets, push registration and device token ended as a sign-out ends them; a pending second step is dropped and its cookie cleared when another sign-in replaces it; a refused sign-in ends nothing; red tests per path. Target 2.74.

## Deliverables
- A branch on top of AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730, red tests, the change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
