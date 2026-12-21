# GATE-JOIN-CODE-EXHAUSTED-HINT-2750 — Join code: when the attempts of a code are used up, the card tells the manager to make a new code

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** GATE-JOIN-CODE-EDGES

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
- **R-GATE-JOIN-CODE-EXHAUSTED-HINT-2750-1 / AT-GATE-JOIN-CODE-EXHAUSTED-HINT-2750-1:** When the attempts of a join code are used up (for example by someone who is not the resident), the resident's card shows a plain sentence in Hebrew and English that the attempts were used and a new code is needed, next to the key that makes one; the sentence goes away once a new code is made; backend state in the card model, unit and evidence specs at three sizes without scrolling at 1024x768; change note

## Deliverables
- the join code card model and dialog (services/tenants/, frontend/src/tenants/) and their tests; docs/changes/GATE-JOIN-CODE-EXHAUSTED-HINT-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
