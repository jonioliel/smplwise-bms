# METER-CONTROL-SERVER-2780 — Meter control, the server: every value of a meter, what feeds what, history and alerts

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-METER-CONTROL-SERVER-2780-1 / AT-METER-CONTROL-SERVER-2780-1:** One read answers every meter with its present values, an absent value with its reason and never 0; The meter tree is saved with a revision and refuses a loop; The history is kept in a file of its own for the periods that are set, and a damaged file takes no page and no backup down; An alert is sent only for a kind that was turned on; The arithmetic of the existing meters and bills does not change

## Deliverables
- docs/changes/METER-CONTROL-SERVER-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
