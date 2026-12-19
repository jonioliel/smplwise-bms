# OPS-GUIDE-UPDATE-2720 — Update the field installation guide to the latest version

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** docs | **Hardware:** False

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
- **R-OPS-GUIDE-UPDATE-2720-1 / AT-OPS-GUIDE-UPDATE-2720-1:** The field installation guide is updated to the current release: steps, versions, settings and known issues checked against the product; the guide is private and carries site details only outside the public repository.

## Deliverables
- A private document

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
