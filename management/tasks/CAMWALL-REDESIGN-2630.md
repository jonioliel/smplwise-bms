# CAMWALL-REDESIGN-2630 — The camera wall and the single-camera screen, round-2 redesign

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-CAMWALL-REDESIGN-2630-1 / AT-CAMWALL-REDESIGN-2630-1:** The camera wall (one toolbar row from 1024 px, density keys, side tree, focus / floors / list, event marks, marks on offline tiles) and the single-camera screen follow the round-2 mockup the owner approved on 2026-12-10 (spec private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md), with "add camera" in the user menu; target 2.63.0; change note docs/changes/CAMWALL-REDESIGN-2630.md.

## Deliverables
- Branch pilot/CAMWALL-REDESIGN-2630, change note docs/changes/CAMWALL-REDESIGN-2630.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
