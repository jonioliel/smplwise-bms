# GATE-WINDOWS-V6-48-2750 — Resident gate: the link read, unknown link and page windows count IPv6 by /48 like the join window

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-GATE-WINDOWS-V6-48-2750-1 / AT-GATE-WINDOWS-V6-48-2750-1:** The gate's per-network windows other than the join window group IPv6 by /48 (today /64), so a /48 holder cannot fill the gate's tracking table; IPv4 stays /24; tests; change note

## Deliverables
- the per-network windows in smplwise/services/tenants/gate_app.py and their tests; docs/changes/GATE-WINDOWS-V6-48-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
