# RELEASE-2610-ALL — RELEASE-2610-ALL - the 2.61.0 combined release (2.60.0 plus the 2.61 rows)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

**Owner role:** release | **Hardware:** False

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
- **R-RELEASE-2610-ALL-1 / AT-RELEASE-2610-ALL-1:** The 2.61.0 train on release/2610-all (cut from release/2600-all) passes ONE release gate with targeted re-runs, then is tagged, pushed and installed only after the owner's approval.

## Deliverables
- Train merges, version bump, bilingual changelog, UI rebuild, the release gate on the runner; the tag and the publish are the lead's after the owner's approval

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
