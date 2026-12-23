# PRE-UPGRADE-COPY-2800 — The copy before an upgrade: a failure is shown on the health page, the partial file is removed, and the cleaning never deletes the copy just made

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-PRE-UPGRADE-COPY-2800-1 / AT-PRE-UPGRADE-COPY-2800-1:** When the copy before an upgrade cannot be written, the health page says so until there is a good backup; A partial file is removed; The cleaning of old copies never deletes the copy that was just made

## Deliverables
- smplwise_vms/backend/smplwise/services/backup.py
- smplwise_vms/backend/tests/test_pre_upgrade_copy_2800.py
- docs/changes/PRE-UPGRADE-COPY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
