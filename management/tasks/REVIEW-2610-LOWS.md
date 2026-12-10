# REVIEW-2610-LOWS — The low findings of the 2.61 general review (L1-L6) and the branch review fixes (M1, M2)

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
- **R-REVIEW-2610-LOWS-1 / AT-REVIEW-2610-LOWS-1:** While the settings column chunk loads its place is held (no jump); a failed load offers "Try again" without a page reload, then "Reload the page" after a failed press; the bridge-key notice has its own failed line; the old group's label finds the moved settings rows; the sign-in page shows the reinstall note for an unlabelled administrator download address; the user guide and the operator Android guide are updated; merged into the 2.62.0 train (release/2620-all), change note docs/changes/REVIEW-2610-LOWS.md.

## Deliverables
- Branch pilot/REVIEW-2610-LOWS, change note docs/changes/REVIEW-2610-LOWS.md, unit and evidence specs

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
