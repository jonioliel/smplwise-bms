# SEND-ONCE-2820 — A send pressed again after a lost answer leaves once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-SEND-ONCE-2820-1 / AT-SEND-ONCE-2820-1:** A notice, a message to a vendor, a note that is forwarded, an update or a link of a ticket and a message of a price request leave once when the same press comes again after a lost answer

## Deliverables
- docs/changes/SEND-ONCE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
