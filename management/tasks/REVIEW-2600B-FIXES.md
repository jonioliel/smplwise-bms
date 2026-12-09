# REVIEW-2600B-FIXES — Three LOW findings of the 2.60.0 review (part b): WebRTC-from-outside verdict, phone sheet Tab order, camera card title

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
- **R-REVIEW-2600B-FIXES-1 / AT-REVIEW-2600B-FIXES-1:** Three LOW findings of the 2.60.0 review (part b): WebRTC-from-outside verdict, phone sheet Tab order, camera card title; merged into the 2.60.0 train (release/2600-all), change note docs/changes/REVIEW-2600B-FIXES.md.

## Deliverables
- Branch pilot/REVIEW-2600B-FIXES, change note docs/changes/REVIEW-2600B-FIXES.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
