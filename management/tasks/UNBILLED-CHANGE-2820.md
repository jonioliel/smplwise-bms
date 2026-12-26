# UNBILLED-CHANGE-2820 — What a correction really does to the bill that has hours missing

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-UNBILLED-CHANGE-2820-1 / AT-UNBILLED-CHANGE-2820-1:** Before the first bill of a resident or a customer who moved in, water and electricity: when some consumption is on nobody's bill, the system now says what a correction of the previous bill would really do: add, take off or change nothing. Until now it said that the consumption can be added, also when the meter is subtracted in the calculation. The amounts of the bills did not change.; When there is already a draft correction of that bill, the button "To the draft correction" appears. When the change cannot be computed beforehand, it says that it will be seen in the correction itself.

## Deliverables
- docs/changes/UNBILLED-CHANGE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
