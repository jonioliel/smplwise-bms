# METERS-CONNECT-MIXED-2800 — Connecting meters: a device that counts electricity and water is two meters, and a device that is not understood does not hide the others

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780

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
- **R-METERS-CONNECT-MIXED-2800-1 / AT-METERS-CONNECT-MIXED-2800-1:** A device with both counters is listed as an electricity meter and a water meter, and each can be connected; A device that cannot be read is left out with one line in the log, and the others are listed; A ratio is refused over readings that carry it, also when the device was left out

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_discovery.py
- docs/changes/METERS-CONNECT-MIXED-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
