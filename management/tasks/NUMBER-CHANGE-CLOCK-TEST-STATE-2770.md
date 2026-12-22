# NUMBER-CHANGE-CLOCK-TEST-STATE-2770 — The number change clock test gives back the order stamps it moved

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-NUMBER-CHANGE-CLOCK-TEST-STATE-2770-1 / AT-NUMBER-CHANGE-CLOCK-TEST-STATE-2770-1:** The test leaves the order stamps as it found them; the tests after it do not depend on it

## Deliverables
- smplwise_vms/backend/tests/test_tenants_number_change_clock_2750.py
- docs/changes/NUMBER-CHANGE-CLOCK-TEST-STATE-2770.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
