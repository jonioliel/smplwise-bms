# SMALL-FINDINGS-2790 — Four small faults: withheld fields of a person, seven places that said done too early, the words of a refusal, the names in the rollback guide

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SMALL-FINDINGS-2780, TRUE-RESULTS-2780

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
- **R-SMALL-FINDINGS-2790-1 / AT-SMALL-FINDINGS-2790-1:** Every answer that carries a person allows the fields that are withheld; A recorder, a grant and the plan editor announce a result only with the state that proves it; otherwise the screen says it was sent and not confirmed, with a key that reads again; After a refused change its reason stays on the screen, whether or not the next read succeeds; Every page and button the rollback guide names exists on the screen

## Deliverables
- smplwise_vms/backend/smplwise/wire/access_control_*.py
- frontend/src/components/nvr-connection-form.ts
- frontend/src/screens/access-external.ts
- frontend/src/screens/explore-plan-editor.ts
- docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md
- docs/changes/SMALL-FINDINGS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
