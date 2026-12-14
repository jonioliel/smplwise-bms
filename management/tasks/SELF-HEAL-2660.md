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
- **R-SELF-HEAL-2660-1 / AT-SELF-HEAL-2660-1:** Self-healing cameras (ideas page 12.12, idea 3; target 2.64.0, the combined release - owner decision 13.12; was 2.66): an installation setting, OFF by default and turned on only with an explicit confirmation (system.configure + nvr.camera.reboot, audited), restarts a camera that the recorder health poller reports disconnected (the recorder reachable, the channel stated not connected) in at least 3 distinct readings by reading time spanning N minutes (default 10), the newest at most 120 s old through the vendor adapter (Hikvision per-channel restart; Provision-ISR reported unsupported), waits and checks, at most K restarts per camera in a rolling 24 h (default 2) and a site cap per hour (default 4); never while the recorder is unreachable or rebooting, the camera's NVR writes switch is off, a mass outage (3+ drops within 3 minutes on the site or one recorder - cameras first seen at turn-on or at a process start not counted in this rule, every camera of a recorder with 2+ down, or 3+ and half of one recorder; handed-over and opted-out cameras not counted; after 30 minutes held: handed over once with ONE camera.self_heal_mass notification per recorder, no restart, no ticket; back to the normal path when the shared fault is over), in quiet hours, during a playback or export of that camera, or within a manual restart's window; the claim re-observes the camera and recomputes the mass outage; a command that never left backs the recorder off (5 min and a newer reading, then 1 h after 3 in a row); waits and caps hold across a wall-clock jump (monotonic clock and boot id stored); per-camera opt-out changed by add/remove ids only; the offline clock restarts after a reading gap for every camera, on a between-pass online reading, and the first pass after a process start holds every stored camera (3 fresh readings needed); a reading in the future of the wall clock is no evidence; the clock check runs first (a held pass prunes nothing; audited) and again in the claim; after failure, at most once per camera in 24 h (a repeat inside the window reopens the one notification quietly; after the 24 h a camera still offline goes back to the normal path), one notification (camera.self_heal) and one service ticket only while the tickets module is on and a department is chosen, absorbed into an open ticket of the same camera; a persistent per-camera state across restarts (migration 0238, provisional number), one pass at a time, a history (GET /self-heal/history) and a health line; Settings › health card and a camera-drawer line in Hebrew and English. Change note docs/changes/SELF-HEAL-2660.md; target 2.64.0 (one combined release, owner decision 13.12).

## Deliverables
- Branch pilot/SELF-HEAL-2660 (from release/2632-all), change note docs/changes/SELF-HEAL-2660.md, migration 0238 (provisional), backend and frontend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
