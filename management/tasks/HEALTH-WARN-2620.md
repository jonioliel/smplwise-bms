# HEALTH-WARN-2620 — Non-blocking recorder problems: an orange warning level, no permanent top banner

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
- **R-HEALTH-WARN-2620-1 / AT-HEALTH-WARN-2620-1:** Health reports carry level ok / warning / error beside status; a recorder API, alarm channel or discovery problem is a warning when live video of that recorder is not failing (Provision: played or unknown; Hikvision: played within 15 min), else an error; push recorders read "not in use - events by push" or warn when silent; only error items raise the top banner unless the setting health.banner_warnings (default false) is on; "Hide" holds per user until the problems change or 24 h; merged into the 2.62.0 train (release/2620-all), change note docs/changes/HEALTH-WARN-2620.md.

## Deliverables
- Branch pilot/HEALTH-WARN-2620, change note docs/changes/HEALTH-WARN-2620.md, backend test_health_warn_2620, unit and evidence specs, evidence shots docs/evidence/HEALTH-WARN-2620/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
