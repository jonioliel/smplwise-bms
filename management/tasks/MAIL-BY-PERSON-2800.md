# MAIL-BY-PERSON-2800 — A mail address receives only the notifications that are open to its person

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-MAIL-BY-PERSON-2800-1 / AT-MAIL-BY-PERSON-2800-1:** An address that belongs to a person receives only what is open to that person, as on the telephone, in the browser and on WhatsApp; The settings choose between by person and all the notifications of the installation, and say beside each address which one it is; An address that belongs to nobody is said on the screen, with what it receives; The update says what changes for the addresses that exist

## Deliverables
- docs/changes/MAIL-BY-PERSON-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
