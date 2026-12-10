# ANDROID-OFFER-SWITCH-2610 — A switch to offer the Android app download on the sign-in page (on by default)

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
- **R-ANDROID-OFFER-SWITCH-2610-1 / AT-ANDROID-OFFER-SWITCH-2610-1:** Settings > Remote access has the switch "Offer the app download on the sign-in page" (setting app.android_offer, default true, audited); off: GET /auth/app-download answers {"android": null}, the bundled file route 404 and settings android_download.source "off", so the sign-in page offers no app at all; merged into the 2.61.0 train (release/2610-all), change note docs/changes/ANDROID-OFFER-SWITCH-2610.md.

## Deliverables
- Branch pilot/ANDROID-OFFER-SWITCH-2610, change note docs/changes/ANDROID-OFFER-SWITCH-2610.md, backend test_app_download and unit-android-offer-switch-2610

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
