# ANDROID-212 — Android app 2.1.2: phone-key create guard and fingerprint-bound setKeyId (review 2.61 M4, L7-L9)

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
- **R-ANDROID-212-1 / AT-ANDROID-212-1:** The Android app 2.1.2 (versionName 2.1.2, versionCode 6, signed with the same release key as 2.1.1 so 2.1.1 updates in place) runs one phone-key creation at a time and activates only the key the server registered by its fingerprint; the page keeps the old key until the server confirmed the new one; merged into the 2.61.0 train through ANDROID-DEFAULT-URL-2610, change note docs/changes/ANDROID-212.md.

## Deliverables
- Branch pilot/ANDROID-212 (cut from pilot/ANDROID-211), change note docs/changes/ANDROID-212.md, unit tests; the signed APK is a GitHub release asset, never committed

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
