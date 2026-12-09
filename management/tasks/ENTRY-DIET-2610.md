# ENTRY-DIET-2610 — Entry bundle diet: the settings navigation chrome in a lazy chunk (about 28 KB off the entry)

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
- **R-ENTRY-DIET-2610-1 / AT-ENTRY-DIET-2610-1:** The settings navigation column, its index and the bridge-key notice load as one on-demand chunk (shell/settings-chrome*.ts) with a failed state; the entry chunk shrinks by about 28 KB; merged into the 2.61.0 train (release/2610-all), change note docs/changes/ENTRY-DIET-2610.md.

## Deliverables
- Branch pilot/ENTRY-DIET-2610, change note docs/changes/ENTRY-DIET-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
