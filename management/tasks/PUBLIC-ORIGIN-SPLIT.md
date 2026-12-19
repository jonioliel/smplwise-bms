# PUBLIC-ORIGIN-SPLIT — A dedicated host name for the public pages, separate from the remote operator interface

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-PUBLIC-ORIGIN-SPLIT-1 / AT-PUBLIC-ORIGIN-SPLIT-1:** The public pages (for example the residents' gate) are served on their own host name, separate from the remote operator interface. A warning appears on the health page when the two names are the same. The tunnel guide is corrected, and an installation guide for the residents' gate is added. Done before the gate is opened at a real site. Tests cover the warning and the settings check.

## Deliverables
- A branch of its own, the health warning, the corrected guide, the new installation guide, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
