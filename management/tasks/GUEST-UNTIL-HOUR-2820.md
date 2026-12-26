# GUEST-UNTIL-HOUR-2820 — In the invitation of a guest, each title stays beside its own hour

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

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
- **R-GUEST-UNTIL-HOUR-2820-1 / AT-GUEST-UNTIL-HOUR-2820-1:** Inviting a guest: "until" always stands beside its own hour, also on a phone.

## Deliverables
- docs/changes/GUEST-UNTIL-HOUR-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
