# WISKEY-PKG-2590 — Arx distributes and installs WisKey from signed packages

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
- **R-WISKEY-PKG-2590-1 / AT-WISKEY-PKG-2590-1:** Arx distributes and installs WisKey from signed packages; released in 2.59.0 (release/2590-all, tag v2.59.0 = 34fcb7918), change note docs/changes/WISKEY-PKG-2590.md.

## Deliverables
- Branch pilot/WISKEY-PKG-2590, change note docs/changes/WISKEY-PKG-2590.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
