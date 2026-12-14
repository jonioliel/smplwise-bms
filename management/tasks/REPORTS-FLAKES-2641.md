# REPORTS-FLAKES-2641 — The recording proof can be chosen in the monthly report, an English report on a Hebrew page is English, three tests that failed only in full gates

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** MONTHLY-REPORT-EMAIL-2650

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
- **R-REPORTS-FLAKES-2641-1 / AT-REPORTS-FLAKES-2641-1:** The monthly report's recording proof can be chosen and left out, and is left out like any empty section without a proof; unit-palettes, test_route_cache and unit-mfa-reset-channel-ui-2520 give the same result in any order. An English report on a Hebrew page is written in English. Change note docs/changes/REPORTS-FLAKES-2641.md.

## Deliverables
- Branch pilot/REPORTS-FLAKES-2641, change note docs/changes/REPORTS-FLAKES-2641.md, unit-insights.spec.ts, evidence-insights.spec.ts, unit-localhost-origin-2641.spec.ts, tests/test_route_cache.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
