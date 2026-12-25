# SMALL-FINDINGS-2810 — A guest is invited to any permitted door, and the invitation says which lock; four small corrections

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** DOOR-NAMES-AND-STALE-2800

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
- **R-SMALL-FINDINGS-2810-1 / AT-SMALL-FINDINGS-2810-1:** A guest can be invited to every door the person may invite to, without scrolling, with a search when there is more than one page; The invitation and the list of the guests say which lock; The open key of a station follows the live connection, also while the copy waits for an announcement to end; a last-known copy opens nothing; Whoever does not live in the building any more is in no total of people; The answer of a unit write and the header of a resident's file count as the editor does; Nothing typed in the name or the area of a unit is lost while it is saved; A small amount of water or electricity is never shown as zero; Every key of the residents' screen has a name at every width, and the numbers in the picture of the building have a contrast of 4.5 at least

## Deliverables
- frontend/src/home/home-intercom.ts
- frontend/src/access-control/door-question.ts
- frontend/src/screens/wiskey-stations.ts
- frontend/src/tenants/tenants-structure.ts
- smplwise_vms/backend/smplwise/services/home_v3.py
- smplwise_vms/backend/smplwise/services/tenants/store.py
- docs/changes/SMALL-FINDINGS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
