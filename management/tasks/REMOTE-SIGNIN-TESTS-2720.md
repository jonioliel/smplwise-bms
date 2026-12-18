# REMOTE-SIGNIN-TESTS-2720 — Remote sign-in test coverage from review F2 of 2.70

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-REMOTE-SIGNIN-TESTS-2720-1 / AT-REMOTE-SIGNIN-TESTS-2720-1:** Tests prove that (a) the sign-in routes of the product and the routes of the home system send the correct flag, (b) the cookie is replaced on the server side and not only cleared in the browser, and (c) a session that was overwritten is revoked; no change of behaviour unless a test shows a defect, in which case it is fixed and described generally.

## Deliverables
- A branch of its own, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
