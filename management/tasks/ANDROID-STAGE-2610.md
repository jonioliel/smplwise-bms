# ANDROID-STAGE-2610 — Offer the signed Android app 2.1.1 on the sign-in page with the new-signature note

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
- **R-ANDROID-STAGE-2610-1 / AT-ANDROID-STAGE-2610-1:** The sign-in page offers the signed Android app 2.1.1 (ANDROID-211) with the note "חתימה חדשה..." (uninstall the old app first) for 2.1.1 and later; the APK is staged by scripts/stage_apk.py at release time and never committed; merged into the 2.61.0 train (release/2610-all), change note docs/changes/ANDROID-STAGE-2610.md.

## Deliverables
- Branch pilot/ANDROID-STAGE-2610 (with pilot/ANDROID-211 merged in), change note docs/changes/ANDROID-STAGE-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
