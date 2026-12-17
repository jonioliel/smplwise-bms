# FLAKES-2700 — The 2.67 gate's flaky tests: two backend test bugs with a proven cause, the platform sign-in without the extra /me lookup, the tickets board's no-scroll check hardened (the 2.70 train)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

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
- **R-FLAKES-2700-1 / AT-FLAKES-2700-1:** test_an_origin_not_heard_of_for_too_long_counts_as_unknown no longer sits on the floating-point edge of the uptime (a parametrized test over five uptimes); the recordings report tests never run beside the app's startup work; the platform sign-in (arx-login.ts, boot.ts) mounts the shell without waiting for api/v1/me (unit-arx-platform-signin-2700); layout-noscroll-1366's settle poll waits up to 20 s and measures twice; each proven by 20 runs under load. Change note docs/changes/FLAKES-2700.md.

## Deliverables
- Branch pilot/FLAKES-2700 (cut from release/2670-all at c75a1f33e; code 83f2ad264, head f6e3d3a20), change note docs/changes/FLAKES-2700.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
