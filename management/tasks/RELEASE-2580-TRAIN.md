# RELEASE-2580-TRAIN — RELEASE-2580-TRAIN - the 2.58.0 train (carries the never-released 2.57 content)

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
- **R-RELEASE-2580-TRAIN-1 / AT-RELEASE-2580-TRAIN-1:** The 2.58.0 train on release/2580-train (cut from release/2570-train 703b0f898, the 2.57 content never released on its own) passes ONE release gate with targeted re-runs, then is tagged, pushed and installed in the lab only after the owner's approval.

## Deliverables
- Train merges (2.57 train + 11 rows of 2.58 + HA2612-COMPAT-2580), version 2.58.0, bilingual changelog, registry, the UI rebuild, the release gate on the runner; the tag and the publish are the lead's after the owner's approval

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
