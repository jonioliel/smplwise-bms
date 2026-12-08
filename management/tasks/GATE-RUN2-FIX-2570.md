# GATE-RUN2-FIX-2570 — Gate run 2 fixes of the 2.57 train: wire ratchet after FIX-TK5-2573 and stale tests after AUTOMATION3 / SA5 / VD4 / CORE3 / TK4 / FE-02 (test only)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-GATE-RUN2-FIX-2570-1 / AT-GATE-RUN2-FIX-2570-1:** Gate run 2 fixes of the 2.57 train: wire ratchet after FIX-TK5-2573 and stale tests after AUTOMATION3 / SA5 / VD4 / CORE3 / TK4 / FE-02 (test only); merged into the 2.58.0 train, change note docs/changes/GATE-RUN2-FIX-2570.md.

## Deliverables
- Branch pilot/GATE-RUN2-FIX-2570, change note docs/changes/GATE-RUN2-FIX-2570.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
