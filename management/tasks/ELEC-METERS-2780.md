# ELEC-METERS-2780 — The new meter screens join the electricity screens that are there (the meters part of ELEC-ONE-PLACE-2780)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780, METER-CONTROL-SERVER-2780, METER-CONTROL-2780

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
- **R-ELEC-METERS-2780-1 / AT-ELEC-METERS-2780-1:** The 123 abilities of the electricity and water screens of 2.77 are all found on a desktop, a tablet and a phone; The migrations 0261 and 0262 follow 0260 without a gap; A bill that was issued is the same before and after the upgrade

## Deliverables
- docs/changes/ELEC-ONE-PLACE-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
