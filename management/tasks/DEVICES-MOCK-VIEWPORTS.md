# DEVICES-MOCK-VIEWPORTS — The mocked devices fixture group runs evidence-devices on the tablet and the phone as well as the desktop

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** qa | **Hardware:** False

**Dependencies:** DEVICES-LIVE-REDS-2670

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
- **R-DEVICES-MOCK-VIEWPORTS-1 / AT-DEVICES-MOCK-VIEWPORTS-1:** frontend/tests/fixtures/fixture_specs.json runs evidence-devices.spec.ts on the desktop, tablet and mobile projects (today desktop only, which is why the tablet / phone reds stayed hidden); the three projects pass on the runner before the change is merged (the lead's decision of 16.12, DEVICES-LIVE-REDS-2670's open question 3).

## Deliverables
- frontend/tests/fixtures/fixture_specs.json (projects of evidence-devices.spec.ts) with a runner proof on three projects; change note docs/changes/DEVICES-MOCK-VIEWPORTS.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
