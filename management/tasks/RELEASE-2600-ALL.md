# RELEASE-2600-ALL — RELEASE-2600-ALL - the 2.60.0 combined release (2.59.0 plus the 2.60 and 2.61-numbered rows merged into the train)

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
- **R-RELEASE-2600-ALL-1 / AT-RELEASE-2600-ALL-1:** The 2.60.0 train on release/2600-all (cut from release/2590-all; 26 rows merged) passes ONE release gate with targeted re-runs, then is tagged, pushed and installed in the lab only after the owner's approval.

## Deliverables
- Train merges, version bump, bilingual changelog, UI rebuild, the release gate on the runner; the tag and the publish are the lead's after the owner's approval

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
