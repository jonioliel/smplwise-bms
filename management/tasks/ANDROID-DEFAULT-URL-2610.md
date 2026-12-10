# ANDROID-DEFAULT-URL-2610 — The sign-in page offers the signed Android app 2.1.2 from the GitHub release by default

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
- **R-ANDROID-DEFAULT-URL-2610-1 / AT-ANDROID-DEFAULT-URL-2610-1:** With no saved download address and no bundled APK, GET /auth/app-download offers the built-in default (the GitHub release asset of app 2.1.2 with version, size and SHA-256, builtin: true); a saved address wins only when its version is not older, and settings say when it is superseded; review 2.61 M1-M3 and H1 folded in; merged into the 2.61.0 train (release/2610-all), change note docs/changes/ANDROID-DEFAULT-URL-2610.md.

## Deliverables
- Branch pilot/ANDROID-DEFAULT-URL-2610 (with pilot/ANDROID-212 merged in), change note docs/changes/ANDROID-DEFAULT-URL-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
