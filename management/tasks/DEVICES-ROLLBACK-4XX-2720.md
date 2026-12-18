# DEVICES-ROLLBACK-4XX-2720 — Regression in the devices evidence spec: the test 'REAL action route ... a 4xx answer rolls the control back' fails on all three viewports

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-DEVICES-ROLLBACK-4XX-2720-1 / AT-DEVICES-ROLLBACK-4XX-2720-1:** In evidence-devices.spec.ts (around line 930) the test where a 4xx answer from the real action route rolls the control back now fails on desktop, tablet and phone: after the operator binding is removed the screen shows 'no view permission' and the toggle drops out of the DOM. The test passed in DEVICES-LIVE-REDS-2670 on 15-16.12, so the regression came in between 2.66 and 2.71. Find the root cause (bisect the range) and fix it in the product or in the test, by root cause and not by loosening the assertion, before DEVICES-MOCK-VIEWPORTS merges; target version 2.72. Note: the devices group of the gate needs one worker per backend.

## Deliverables
- A branch of its own, the root-cause note, the fix, the three viewport runs, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
