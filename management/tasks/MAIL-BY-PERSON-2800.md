# MAIL-BY-PERSON-2800 — A mail address of an Arx user gets only the notifications that are open to that user

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CAMERA-DENY-REST-2790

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
- **R-MAIL-BY-PERSON-2800-1 / AT-MAIL-BY-PERSON-2800-1:** An address written on a user is mailed only about notifications in that user's own notification centre, also when the mail waited or is sent again; An address that belongs to nobody is mailed as before; The settings say what each address gets, and a switch turns the rule off; After the upgrade the administrators are told once which addresses get less, and only where something changes; A critical notification that no address may get is in the delivery log and an orange line in system health

## Deliverables
- smplwise_vms/backend/smplwise/services/notify_mail_people.py
- smplwise_vms/backend/smplwise/services/notify_email.py
- frontend/src/screens/system-notifications.ts
- docs/changes/MAIL-BY-PERSON-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
