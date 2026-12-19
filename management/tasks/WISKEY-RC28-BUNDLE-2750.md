# WISKEY-RC28-BUNDLE-2750 — Accept the corrected WisKey package and place it in the add-on

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-WISKEY-RC28-BUNDLE-2750-1 / AT-WISKEY-RC28-BUNDLE-2750-1:** The corrected signed WisKey package is verified (signature and checksum) and placed in the add-on bundle; the add-on's WisKey tests pass; the version and checksum are recorded in the change note; the package is not modified by this repository.

## Deliverables
- A branch of its own, the bundle update, verification output, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
