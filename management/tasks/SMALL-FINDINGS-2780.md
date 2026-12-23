# SMALL-FINDINGS-2780 — Five small faults: the bridge key's times, save answers on an empty installation, the user list message, a permission that does not exist, the import steps

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** ACCESS-NAMES-AUTOMATIONS-2780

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
- **R-SMALL-FINDINGS-2780-1 / AT-SMALL-FINDINGS-2780-1:** The state of the bridge key answers at every step of a rotation, and after one that stopped before it was published; No write route that declares its answer answers 500 on an empty installation, as installed and with every module on; The user list message names no command and follows the reader's language; Every permission of the page catalogue is one a role can hold; Every step of the file import stands inside its key at 360 px, in Hebrew and in English

## Deliverables
- smplwise_vms/backend/smplwise/wire/bridge_key.py
- smplwise_vms/backend/smplwise/wire/access_control_*.py
- smplwise_vms/backend/smplwise/services/rbac_admin_text.py
- frontend/src/tenants/tenants-import.ts
- docs/changes/SMALL-FINDINGS-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
