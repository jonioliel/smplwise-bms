# SEC-2590-FIXES — The verified findings 1-6 of the 2.59 security review

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** DONE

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
- **R-SEC-2590-FIXES-1 / AT-SEC-2590-FIXES-1:** The verified findings 1-6 of the 2.59 security review; released in 2.59.0 (release/2590-all, tag v2.59.0 = 34fcb7918), change note docs/changes/SEC-2590-FIXES.md.

## Deliverables
- Branch pilot/SEC-2590-FIXES, change note docs/changes/SEC-2590-FIXES.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
