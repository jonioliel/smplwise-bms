# PAGE-FIT-SETTLES-2871 — The measured pages always come to rest

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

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
- **R-PAGE-FIT-SETTLES-2871-1 / AT-PAGE-FIT-SETTLES-2871-1:** A list with pages whose height follows its own rows always comes to rest; since row 5 the external access screen, with technicians who wait and more than one page of grants, could go on measuring without an end. It was never in a published version, so the release message does not tell of it

## Deliverables
- docs/changes/PAGE-FIT-SETTLES-2871.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
