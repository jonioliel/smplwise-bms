# AKUVOX-UNLOCK-2621 — Arx consumer of stations/test_unlock for an Akuvox door release: WisKey's answer and its pre-send refusals

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-AKUVOX-UNLOCK-2621-1 / AT-AKUVOX-UNLOCK-2621-1:** Arx reads WisKey's Akuvox door release answer and its pre-send refusals (stations/test_unlock): a firmware refusal is shown clear, refused, nothing sent and never retried; the historical access log is out of scope and its events stay unknown; code and tests only, no device, lab, WisKey or station contact; target 2.63.0 (first planned as 2.62.1); change note docs/changes/AKUVOX-UNLOCK-2621.md.

## Deliverables
- Branch pilot/AKUVOX-UNLOCK-2621, change note docs/changes/AKUVOX-UNLOCK-2621.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
