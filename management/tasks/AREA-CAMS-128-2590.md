# AREA-CAMS-128-2590 — Up to 128 camera cards per area (owner 09.12, was 12)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** DONE

**Owner role:** engineering | **Hardware:** False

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
- **R-AREA-CAMS-128-2590-1 / AT-AREA-CAMS-128-2590-1:** Up to 128 camera cards per area (owner 09.12, was 12); released in 2.59.0 (release/2590-all, tag v2.59.0 = 34fcb7918), change note docs/changes/RELEASE-2590-ALL.md (merge log; no separate change note).

## Deliverables
- Branch pilot/AREA-CAMS-128-2590, change note docs/changes/RELEASE-2590-ALL.md (merge log; no separate change note), tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
