# PRE-UPGRADE-COPY-KEEP-2810 — The copy from before an upgrade is not pushed out by failed starts

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** PRE-UPGRADE-COPY-2800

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
- **R-PRE-UPGRADE-COPY-KEEP-2810-1 / AT-PRE-UPGRADE-COPY-KEEP-2810-1:** The copy stays however many starts of the new version fail, and when the older version is installed again

## Deliverables
- smplwise_vms/backend/smplwise/services/backup.py
- docs/changes/PRE-UPGRADE-COPY-KEEP-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
