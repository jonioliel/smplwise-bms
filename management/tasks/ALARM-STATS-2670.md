# ALARM-STATS-2670 — The operator's alarm procedure, stage 2: which detector needs a look, response times, and the queue of open alarms

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** ALARM-PROCEDURE-2660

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
- **R-ALARM-STATS-2670-1 / AT-ALARM-STATS-2670-1:** With the alarm procedure on, the incidents page has statistics for a chosen period and place: which detector needs a look (the most false or unexplained alarms, at most three named), response and closing times by place, over time and by operator, each counted only over incidents the reader may see (GET /incident-stats, 422 period_too_large above 20,000 incidents); and a queue of open alarms in handling order with counts of all of them beside the first 500 listed. The detector of an alarm is now kept on the incident. Everything is off with the procedure. No migration. Change note docs/changes/ALARM-STATS-2670.md.

## Deliverables
- Branch pilot/ALARM-STATS-2670, change note docs/changes/ALARM-STATS-2670.md, services/incident_stats.py, services/incident_queue.py, routers/incident_stats.py, wire/incident_stats.py, services/incidents.py and services/backup.py (restore audit), incidents/incident-stats.ts, incidents/incident-queue.ts, screens/investigate-incidents.ts, tests/test_alarm_stats_2670.py, unit-alarm-stats-2670, layout-alarm-queue-2670, layout-alarm-stats-2670, 8 refreshed incidents-* baselines of pixel-audit30g-video

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
