# GATE-FLAKY-2760 — Gate: the tests that were flaky in the two gate runs of 2.75 pass on the first try

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-GATE-FLAKY-2760-1 / AT-GATE-FLAKY-2760-1:** Every test the two 2.75 gate runs (tr2750r2 at 46908340f, tr2750r3 at f28528167) reported flaky - evidence-tenants-floor-paging-phone-2750.spec.ts (mobile English at 2 sizes, desktop), unit-arx-local-login.spec.ts (desktop) and the three of the second run - has its cause found and fixed in the test or in the gate, not hidden by a retry, a longer wait or a quarantine; no assertion is weakened; each fixed test passes 20 of 20 runs without retries under the gate's worker count; a self-test covers a fix in the gate engine; change note with the cause of each

## Deliverables
- the flaky specs in frontend/tests/ and, where the cause is there, the Playwright configs or scripts/gate/ with its self-test; docs/changes/GATE-FLAKY-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
