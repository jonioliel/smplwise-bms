# STATION-AKUVOX-NO-ACCOUNT-2780 — A station's picture without an Arx video account, and only the actions a station supports

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** STATION-LIVE-TOGGLE-2770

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
- **R-STATION-AKUVOX-NO-ACCOUNT-2780-1 / AT-STATION-AKUVOX-NO-ACCOUNT-2780-1:** A station that publishes a host and has no Arx account shows its picture through its camera in the platform; an account of its own changes nothing; A screen offers only what a station supports, and says where the account is set

## Deliverables
- docs/changes/STATION-AKUVOX-NO-ACCOUNT-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
