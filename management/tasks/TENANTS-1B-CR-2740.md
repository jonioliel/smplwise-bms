# TENANTS-1B-CR-2740 — Tenant Relations phase 1B: change request and security design

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** architecture | **Hardware:** False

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
- **R-TENANTS-1B-CR-2740-1 / AT-TENANTS-1B-CR-2740-1:** A change request and a security design for phase 1B, written before any code of the phase: scope, the permissions model, the data kept, what is exposed on the residents' gate, the open owner questions with a recommendation first, and the review points. The public copy is neutral and general; the detailed threat model stays private.

## Deliverables
- docs/changes/CR-TENANTS-1B-2740.md (public copy) and the private design

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
