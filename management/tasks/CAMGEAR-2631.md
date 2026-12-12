# CAMGEAR-2631 — CAMGEAR-2631 - the single-camera screen froze on Provision-ISR recorder cameras (gear, quality, day timeline): a recorder clock label is never used as a time zone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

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
- **R-CAMGEAR-2631-1 / AT-CAMGEAR-2631-1:** On the single-camera screen (CAMWALL-REDESIGN-2630) of a camera whose recording search answers a non-IANA zone label (Provision-ISR 'device:<POSIX TZ>'), the day is read and drawn, the gear opens the settings drawer, a dialog inside the drawer closes without closing the drawer (a9ce6df8a), 'More' changes the quality both ways, on desktop / tablet / phone and the 1920 form, for an administrator and a camera-only viewer, with no uncaught page error: knownZone() keeps only a zone Intl accepts (recording search, then the events answer's installation zone, else the screen's current zone).

## Deliverables
- fix/2631-camgear (22b53f16e): frontend/src/api/recordings.ts knownZone(), frontend/src/screens/live-camera.ts loadDay(), frontend/tests/evidence-camgear-2631.spec.ts, docs/changes/CAMGEAR-2631.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
