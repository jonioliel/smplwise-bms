# SELF-HEAL-2660 — Self-healing cameras: a dropped camera is restarted by the system within the installer's limits, a ticket only if that did not help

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
- **R-SELF-HEAL-2660-1 / AT-SELF-HEAL-2660-1:** Self-healing cameras (ideas page 12.12, idea 3; target 2.66): an installation setting, OFF by default and turned on only with an explicit confirmation (system.configure + nvr.camera.reboot, audited), restarts a camera that the recorder health poller reports disconnected (the recorder reachable, the channel not connected, a fresh reading) for N minutes (default 10) through the vendor adapter (Hikvision per-channel restart; Provision-ISR reported unsupported), waits and checks, at most K restarts per camera in a rolling 24 h (default 2) and a site cap per hour (default 4); never while the recorder is unreachable or rebooting, the camera's NVR writes switch is off, several cameras of one recorder dropped at once, in quiet hours, during a playback or export of that camera, or within a manual restart's window; per-camera opt-out; after failure one notification (camera.self_heal) and one service ticket only while the tickets module is on and a department is chosen, absorbed into an open ticket of the same camera; a persistent per-camera state across restarts (migration 0238, provisional number), one pass at a time, a history (GET /self-heal/history) and a health line; Settings › health card and a camera-drawer line in Hebrew and English. Change note docs/changes/SELF-HEAL-2660.md; target 2.66.

## Deliverables
- Branch pilot/SELF-HEAL-2660 (from release/2632-all), change note docs/changes/SELF-HEAL-2660.md, migration 0238 (provisional), backend and frontend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
