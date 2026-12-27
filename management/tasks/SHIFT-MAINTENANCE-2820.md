# SHIFT-MAINTENANCE-2820 — An hour and a team for the tasks of the maintenance

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** SHIFT-AREA-2820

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
- **R-SHIFT-MAINTENANCE-2820-1 / AT-SHIFT-MAINTENANCE-2820-1:** An hour and a team for maintenance tasks: a round and a preventive task can have an hour, and "the team, whoever is on shift" as the person responsible. When nobody is on shift the task is marked as having nobody.; The worker does it from the shift page: whoever is on shift sees the tasks of the own team and does them, also without a permission for maintenance, and only until the own shift ends. A task that was not done goes on to the next shift with its hour.; Existing maintenance tasks go on exactly as before, without an hour and without a team.; A worker without a permission for maintenance sees the team's tasks on the shift page, but gets no reminder of them on the phone.

## Deliverables
- docs/changes/SHIFT-MAINTENANCE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
