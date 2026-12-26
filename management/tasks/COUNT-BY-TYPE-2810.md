# COUNT-BY-TYPE-2810 — A count of people says residents or businesses by the type of the units, or one word for everyone (a setting)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** UNIT-TYPES-2780, TENANT-COUNT-2800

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
- **R-COUNT-BY-TYPE-2810-1 / AT-COUNT-BY-TYPE-2810-1:** The line over the results names residents, businesses or both, by the type of the units, in Hebrew and in English, and one reads as one; A unit that does not tell follows the site; The setting count.words puts one word in its place, is stored at once and is on the unit types page; Nothing scrolls on a phone, a tablet and a computer

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/vocabulary.py
- smplwise_vms/backend/smplwise/services/tenants/residents.py
- frontend/src/tenants/people-count.ts
- frontend/src/tenants/system-tenants.ts
- docs/changes/COUNT-BY-TYPE-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
