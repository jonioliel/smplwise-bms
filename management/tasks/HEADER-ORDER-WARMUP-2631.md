# HEADER-ORDER-WARMUP-2631 — HEADER-ORDER-WARMUP-2631 - the header-order wall M3 frame check on the production build; its gate quarantine entry removed once green there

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
- **R-HEADER-ORDER-WARMUP-2631-1 / AT-HEADER-ORDER-WARMUP-2631-1:** evidence-header-order-2620.spec.ts runs in the gate's preview lane on the production build (moved there on the 2.63.0 train, fix/2630r2 ad954a856); when the spec is green there, the gate2_quarantine.json entry 'evidence-header-order-2620.spec.ts:432 [desktop] wall /live/wall 1100 ltr:' (ticket HEADER-ORDER-WARMUP-2631, expires 2026-12-18) is removed with gate_quarantine.py remove (kept in history) in the 2.63.1 train, and the 2.63.1 gate passes without it. The 2-frame title seen only on the Vite dev server stays a product question, not a gate failure.

## Deliverables
- release/2631-all: scripts/gate/gate2_quarantine.json (entry to history), the runner's live list refreshed from the committed file; docs/changes/RELEASE-2631-ALL.md records the evidence

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
