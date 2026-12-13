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
- **R-ALARM-PROCEDURE-2660-1 / AT-ALARM-PROCEDURE-2660-1:** The operator's alarm procedure, stage 1 (idea 4 of the ideas page 12.12), behind the new setting incident.procedures.enabled (OFF by default; while off the live incident page and its closing work exactly as before): a short procedure per incident type (intrusion, fire, door forced, door held open, panic, device offline, general) - built-ins in Hebrew and English that a system.configure holder may edit and reset, plus up to 30 custom procedures, at most 8 ordered steps each (required / optional, call steps with a contact name and number, one of the emergency contacts may be copied in), revision-guarded and audited without phone numbers; on opening, the incident takes its type from the trigger (line / field / tamper and their person / vehicle refinements = intrusion, door = door forced, video lost / storage = device offline, everything else general; or as chosen) and COPIES that procedure (template edits never change it; a merged trigger of a more severe type - fire > panic > intrusion > door forced > door held > device offline > general - raises the type and appends that type's missing required steps, and a fire or panic chosen by hand never merges silently into another type); events.ack holders at the incident's floor tick steps (who and when, UTC, shown in the site zone), assign / reassign / unassign to an active user holding events.ack there, and change the procedure (with a reason while required steps are open, kept in the chain and in the close audit); closing needs a class (real / false alarm / test / technical fault) and a reason, and an override reason while required steps are open; everything is in the chain and the audit; the checklist is never clipped (compact rows, the full text on a tap, paged 'steps 1-n of N' when the panel holds fewer rows, measured after every element inside the panel has drawn and checked against the final layout; when not one full row fits, one-line rows that open the step's sheet, never a cut row or an empty page; the default procedure and the worst case with its note measured at 1366x768, 1440x900, 1024x768, 390x844, 390x664, 375x667, 360x740 and 412x915 plus a sweep of the panel height, Hebrew and English); a per-station switch (off by default) jumps the control-room station to the newest open incident it has not seen (deferred while the operator is on an incident page, typing, in a sheet or dialog, or on an intercom call - tracked by events; meanwhile the pill reads 'new incident - go' and jumps on one tap, and the jump goes within a second of the blocker ending), whose page brings up the nearest cameras within the existing live budget and permissions. Migration 0239 (the lead's plan of 13.12: 0237 RECORDING-CERT-2650, 0238 SELF-HEAL-2660), in db.GUARDED_MIGRATIONS with a start-up check that fails loud when its objects are missing. Change note docs/changes/ALARM-PROCEDURE-2660.md; target 2.64.0 (one combined release, owner decision 13.12).

## Deliverables
- Branch pilot/ALARM-PROCEDURE-2660 (from release/2632-all), migration 0239_incident_procedures.sql, services/incident_procedures.py, routers/incident_procedures.py, the incident page's procedure panel, the settings editor, change note docs/changes/ALARM-PROCEDURE-2660.md, backend and frontend tests, evidence docs/evidence/alarm-procedure-2660/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
