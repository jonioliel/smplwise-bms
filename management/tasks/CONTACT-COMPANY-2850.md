# CONTACT-COMPANY-2850 — The company of a person, in the list and for the manager of a department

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
- **R-CONTACT-COMPANY-2850-1 / AT-CONTACT-COMPANY-2850-1:** The list of the contacts names the company of a person, and the manager of a department chooses one of the companies that he reads

## Deliverables
- docs/changes/CONTACT-COMPANY-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
