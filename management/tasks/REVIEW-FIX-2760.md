# REVIEW-FIX-2760 — Committee schedules: the findings of the review of what 2.76 adds on 2.75 (a waiting request that could not be closed, a bound written over a moved item, the diagnostics file's status, the new value alone as proof, the value on the phone's screen)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-REVIEW-FIX-2760-1 / AT-REVIEW-FIX-2760-1:** A request that waits for a manager ends expired with its reason when its item is paused or stops or when the approval finds something changed; a bound is never written over an item another administrator changed or withdrew during the fresh read (409 tenants_committee_item_moved), and the relay confirmation is judged on the item as it is now; the support window's diagnostics file counts in its overall status only the checks it lists; the read that settles a change takes the new value as done only in the schedule that was handed over, anything else changed beside it is changed_outside and the item stops; the phone's screen knows its value by its id; red tests first.

## Deliverables
- services/committee_schedules.py, services/tenants/committee_items.py, services/support_technical.py, the committee schedules part of the residents' page and the operator's panel, with their tests; docs/changes/REVIEW-FIX-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
