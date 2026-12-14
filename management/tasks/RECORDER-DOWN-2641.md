# RECORDER-DOWN-2641 — A recorder that is down is said to be down, by name: one verdict, checked live video, one alert, cameras not left online

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-RECORDER-DOWN-2641-1 / AT-RECORDER-DOWN-2641-1:** A recorder that does not answer for the grace period (default 5 minutes and three failed checks) is named, in the health summary, the report, the recorder card and one notification; 'no live video' is said only on proof and no text claims that recordings work; its cameras become unknown and come back; a restart of Arx ends no open alert; a check that was not made is 'not known', not a warning. Change note docs/changes/RECORDER-DOWN-2641.md.

## Deliverables
- Branch pilot/RECORDER-DOWN-2641, change note docs/changes/RECORDER-DOWN-2641.md, tests/test_recorder_down_2641.py, evidence-recorder-down-2641.spec.ts, pictures docs/evidence/RECORDER-DOWN-2641/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
