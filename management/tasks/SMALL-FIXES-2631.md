# SMALL-FIXES-2631 — Small fixes after 2.63.0: the automation device test marks a door by its shared level, demo mode seeds the cameras' rooms, the GATE-MEM runner self-test step

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** DOOR-RESULT-2630, WALL-ROOMS-2630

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
- **R-SMALL-FIXES-2631-1 / AT-SMALL-FIXES-2631-1:** The automation / schedule device test (<kav-device-test>) marks a door step by the shared door level (api/door-result.ts): the check mark and success colour only for completed / accepted, `received` neutral (door icon, plain ring), an unknown outcome amber and never done, a failed lock.unlock worded like every door surface; demo mode (services/demo_mode.py) seeds each dataset's rooms (the example's home-platform floors linked to the demo floors, the rooms as its areas, each listed camera's room as a manual camera_rooms row) only on the demo file, idempotent, none in the real database; GATE-MEM-2630 section 7 runs the two self-tests that need the checkout from there; target after 2.63.0; change note docs/changes/SMALL-FIXES-2631.md.

## Deliverables
- Branch pilot/SMALL-FIXES-2631 (from release/2630-all 0c348b87f), change note docs/changes/SMALL-FIXES-2631.md, frontend/tests/unit-small-fixes-2631.spec.ts, frontend/tests/evidence-small-fixes-2631.spec.ts, smplwise_vms/backend/tests/test_demo_rooms_2631.py, docs/design/evidence/SMALL-FIXES-2631/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
