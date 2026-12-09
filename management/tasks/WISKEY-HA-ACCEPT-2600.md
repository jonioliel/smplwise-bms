# WISKEY-HA-ACCEPT-2600 — Vendor HA acceptance runs on the Arx runner instead of GitHub Actions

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
- **R-WISKEY-HA-ACCEPT-2600-1 / AT-WISKEY-HA-ACCEPT-2600-1:** WisKey's Home Assistant acceptance tests run on the Arx runner (tooling, no GitHub Actions); change note docs/changes/WISKEY-HA-ACCEPT-2600.md. Not part of the 2.60 train.

## Deliverables
- Branch pilot/WISKEY-HA-ACCEPT-2600, change note docs/changes/WISKEY-HA-ACCEPT-2600.md, tooling and self-tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
