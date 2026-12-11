# COLOR-FOLLOWUP-2621 — Follow-ups of COLOR-FLAG-2620: the colour flag fix in exports, an orange health warning, the registry Provision profile and a codec guard

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-COLOR-FOLLOWUP-2621-1 / AT-COLOR-FOLLOWUP-2621-1:** The Provision-ISR colour-flag rewrite also applies to exports, the health report carries the orange warning for it, the registry has the Provision profile and the live colour fix has a codec guard (lead decision 2026-12-11); review follow-ups (export filter retry, go2rtc names, summary cache) are in; target 2.63.0 (first planned as 2.62.1); change note docs/changes/COLOR-FOLLOWUP-2621.md.

## Deliverables
- Branch pilot/COLOR-FOLLOWUP-2621, change note docs/changes/COLOR-FOLLOWUP-2621.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
