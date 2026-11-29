# FIX-CORE3-2571 — Third deep review core / data / release fixes CD3-11..CD3-18: connect snapshot retried and reported, mail live set and digest slots, pinned SMTP address, report-off rows skipped, legacy alias unknown, rewind budget

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-FIX-CORE3-2571-1 / AT-FIX-CORE3-2571-1:** Third deep review core / data / release fixes CD3-11..CD3-18: connect snapshot retried and reported, mail live set and digest slots, pinned SMTP address, report-off rows skipped, legacy alias unknown, rewind budget; merged into the 2.57.0 train, change note docs/changes/FIX-CORE3-2571.md.

## Deliverables
- Branch pilot/FIX-CORE3-2571, change note docs/changes/FIX-CORE3-2571.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
