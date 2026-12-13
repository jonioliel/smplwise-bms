# ALARM-PROCEDURE-2660 — Operator alarm procedure, stage 1: steps per incident type, assignment, classified closing, per-station jump to the incident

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
- **R-ALARM-PROCEDURE-2660-1 / AT-ALARM-PROCEDURE-2660-1:** The operator's alarm procedure, stage 1 (idea 4 of the ideas page 12.12), behind the new setting incident.procedures.enabled (OFF by default; while off the live incident page and its closing work exactly as before): a short procedure per incident type (intrusion, fire, door forced, door held open, panic, device offline, general) - built-ins in Hebrew and English that a system.configure holder may edit and reset, plus up to 30 custom procedures, at most 8 ordered steps each (required / optional, call steps with a contact name and number, one of the emergency contacts may be copied in), revision-guarded and audited without phone numbers; on opening, the incident takes its type from the trigger (or as chosen) and COPIES that procedure (template edits and merged triggers never change it); events.ack holders at the incident's floor tick steps (who and when, UTC, shown in the site zone), assign / reassign / unassign to an active user holding events.ack there, and change the procedure; closing needs a class (real / false alarm / test / technical fault) and a reason, and an override reason while required steps are open; everything is in the chain and the audit; a per-station switch (off by default) jumps the control-room station to a new incident, whose page brings up the nearest cameras within the existing live budget and permissions. Migration 0238 (provisional, after 2.64's 0234-0236 and 2.65's 0237). Change note docs/changes/ALARM-PROCEDURE-2660.md; target 2.66.

## Deliverables
- Branch pilot/ALARM-PROCEDURE-2660 (from release/2632-all), migration 0238_incident_procedures.sql, services/incident_procedures.py, routers/incident_procedures.py, the incident page's procedure panel, the settings editor, change note docs/changes/ALARM-PROCEDURE-2660.md, backend and frontend tests, evidence docs/evidence/alarm-procedure-2660/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
