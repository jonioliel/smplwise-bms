# NMC-FIELD-FIXES-2750 — Fixes for what turns up in the first installation at the first field site

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-NMC-FIELD-FIXES-2750-1 / AT-NMC-FIELD-FIXES-2750-1:** A collection row: each defect found during the first field installation is recorded with its evidence (redacted of any site detail), fixed with a test first, and listed in the change note; no site names, addresses or addresses of devices enter the repository.

## Deliverables
- A branch of its own per fix group, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
