# BULK-REBOOT-2631 — Reboot all cameras of a recorder and reboot the recorder (Hikvision; Provision-ISR recorder only)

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
- **R-BULK-REBOOT-2631-1 / AT-BULK-REBOOT-2631-1:** GET /recorders/{id}/reboot reports what may be rebooted and why not; POST /recorders/{id}/reboot-cameras (nvr.camera.reboot, confirm true, the NVR writes switch on, one job per recorder) reboots every camera of a Hikvision recorder staggered on the server (default 4 at a time, 3 s apart) with an honest per-camera result (sent / refused / not sent / timeout / unknown), never retried, audited per request and per camera, stoppable; POST /recorders/{id}/reboot (nvr.system.reboot, typed RESTART, writes switch) reboots a Hikvision or Provision-ISR recorder once and is refused while a camera job runs; Provision camera reboot is reported unsupported (no per-channel command in the vendor API); camera / recorder offline alerts are held back for a bounded reboot window only; the NVR system card offers both buttons with confirmation, progress and results in Hebrew and English. Change note docs/changes/BULK-REBOOT-2631.md; target 2.63.1.

## Deliverables
- Branch pilot/BULK-REBOOT-2631 (from release/2630-all), change note docs/changes/BULK-REBOOT-2631.md, backend and frontend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
