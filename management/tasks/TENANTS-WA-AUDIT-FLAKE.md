# TENANTS-WA-AUDIT-FLAKE — test_tenants_wa_2690 met 'database is locked' under the runner's load (full gate run 1 of 2.69): a deterministic wait and a 20-run proof

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** qa | **Hardware:** False

**Dependencies:** TENANTS-WA-2690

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
- **R-TENANTS-WA-AUDIT-FLAKE-1 / AT-TENANTS-WA-AUDIT-FLAKE-1:** The audit / ledger writes of the residents' WhatsApp tests never meet 'database is locked' under load: the test waits for the sender thread deterministically (no sleep), and 20 runs under load pass; no product change unless a real lock defect is found (then a regression test first).

## Deliverables
- The test file (and the product only if a real defect is proven), the 20-run proof, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
