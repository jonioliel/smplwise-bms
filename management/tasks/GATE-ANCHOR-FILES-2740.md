# GATE-ANCHOR-FILES-2740 — The targeted gate's coverage anchor is limited by changed files and age, not by the number of commits

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** devops | **Hardware:** False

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
- **R-GATE-ANCHOR-FILES-2740-1 / AT-GATE-ANCHOR-FILES-2740-1:** The anchor check accepts a covered head when at most 40 files changed and the anchor is at most 36 hours old, whatever the number of commits (the commit limit is removed or raised to 80); a head beyond the file or time limit still falls back to the full tier; tests of the anchor check cover the three limits; change note

## Deliverables
- the gate anchor check in scripts/ and its tests; docs/changes/GATE-ANCHOR-FILES-2740.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
