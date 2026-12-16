# DEVICES-LIVE-REDS-2670 — Live specs red on the tablet / phone: evidence-devices, evidence-plan-studio-4 and the ALLON page of evidence-area-redesign follow the product (test drift; no product change)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

**Dependencies:** GATE-REDS-2660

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
- **R-DEVICES-LIVE-REDS-2670-1 / AT-DEVICES-LIVE-REDS-2670-1:** The live specs that were red on v2.64.1 on the tablet and the phone follow the product: evidence-devices (tablet, phone), evidence-plan-studio-4 (the room point's failure names the click and the quality / preset) and the ALLON page of evidence-area-redesign (tablet). Test changes only, no product file, no pixel baseline; both specs skip without SW_LIVE=1. Open: the frame budgets of plan studio 4 on a GPU (STUDIO-ROOM-OCCLUDE for the tablet room focus; DEVICES-MOCK-VIEWPORTS for the fixture projects). Change note docs/changes/DEVICES-LIVE-REDS-2670.md.

## Deliverables
- Branch pilot/DEVICES-LIVE-REDS-2670 (head 2c492d4a5), frontend/tests/evidence-devices.spec.ts, evidence-plan-studio-4.spec.ts, evidence-area-redesign.spec.ts, change note docs/changes/DEVICES-LIVE-REDS-2670.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
