# ANDROID-211 — SmplWise Arx Android app 2.1.1 (the phone key that Arx 2.58 asks for)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** BLOCKED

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
- **R-ANDROID-211-1 / AT-ANDROID-211-1:** The Android app 2.1.1 (phone key kept until the server confirms the new one, PHONE_KEY_APP_VERSION 2.1.1) builds and is signed with the owner's new release key; change note docs/changes/ANDROID-211.md. Target 2.61.

## Deliverables
- Branch pilot/ANDROID-211, change note docs/changes/ANDROID-211.md, Android sources and unit tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.

## Blocker
Waiting for the owner's new Android release signing key; until then no signed release APK can be built.
