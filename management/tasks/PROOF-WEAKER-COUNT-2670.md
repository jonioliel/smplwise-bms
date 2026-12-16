# PROOF-WEAKER-COUNT-2670 — Recording proof: counts.weaker counts cameras in the weaker state only - explained and pinned by characterization tests (no code change)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-PROOF-WEAKER-COUNT-2670-1 / AT-PROOF-WEAKER-COUNT-2670-1:** counts.weaker counts the cameras in the `weaker` state, one state per camera beside ok / warn / unknown / filling; a camera that is also below its days stays `warn` and carries its own `weaker` mark. No code change; three characterization tests pin the meaning on the lab's shape. Change note docs/changes/PROOF-WEAKER-COUNT-2670.md (open question 1: whether the screen also shows the nights checked only for 'something was recorded' beside a warning).

## Deliverables
- Branch pilot/PROOF-WEAKER-COUNT-2670, tests/test_proof_weaker_count_2670.py (new), change note docs/changes/PROOF-WEAKER-COUNT-2670.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
