# WISKEY-FEED-2600 — Arx downloads signed WisKey packages from the updates source (ships unconfigured and idle)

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
- **R-WISKEY-FEED-2600-1 / AT-WISKEY-FEED-2600-1:** Arx downloads signed WisKey packages from the updates source (ships unconfigured and idle); merged into the 2.60.0 train (release/2600-all), change note docs/changes/WISKEY-FEED-2600.md.

## Deliverables
- Branch pilot/WISKEY-FEED-2600, change note docs/changes/WISKEY-FEED-2600.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
