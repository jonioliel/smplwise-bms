# SHIFT-AREA-2820 — The "Shift" area: the server contract

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-SHIFT-AREA-2820-1 / AT-SHIFT-AREA-2820-1:** Absences and swaps: record a vacation, a sickness, reserve duty or another reason, and the system proposes replacements. A worker can ask to swap a shift, and the other worker agrees or declines. The team manager sees the swap and does not have to approve it. A placement with fewer than 11 hours of rest gets a warning, and can still be saved. The number of hours is a setting.; Events of a shift: record what happened, where and who handles it, with a picture. An event that was not closed passes to the next shift until somebody closes it.; The end of a shift: whoever is on the shift ends it and leaves words and open events for the next shift of the team, and may still hand it over up to 60 minutes after the shift ended, if nobody did.; An alert to the whole shift: a critical alert, of the kinds and the place that the team takes, rings for everybody on the shift who may see it. The first who takes it handles it, and the others see who did. If nobody took it within 5 minutes the backup is told too, and after 10 minutes the alert managers. If nobody of the shift and the backup can be reached, it rings at once for whoever would get it without a team. These alerts ring in the quiet hours too.; A shift that begins with many open alerts: safety alerts and live events that nobody took always ring, one by one. Only when more than three of one kind wait in one building they are one message, with their number and the place. Of the other critical alerts, the three that wait longest ring one by one. All the rest come in one message, which says how many they are, how many of them are critical and by which rules.; Whoever is not on shift is not woken by the team's alerts: that person sees them in the app without a sound. The backup and the alert managers hear an alert when it passes to them. One alert, or one rule, can be marked to go on ringing for everybody.; Alerts do not change until a team is created. Before a new team is saved, the screen says by name who will stop being woken and who will start.; Shift: there is no pay, time clock, approval of vacations or connection to an outside calendar. Only users of the system can be placed.; The handover of the whole system stays one, as before. What is left at the end of a team's shift is seen only by whoever sees the team.; Whoever has no permission to see an alert does not receive it on shift either. The screen says so before saving.; WhatsApp messages of the shift go only to a worker who confirmed it in the app.; A backup has the teams, the board, the absences and the swaps. Events, pictures and the history of the alerts are not in it, and neither is the kind of an absence.; Before the first team is created: decide who the backup is, and check that every worker has a user and the app with notifications on. A team begins to take alerts at midnight of its first day: until the first shift begins they go to the backup at once, and without a backup to everybody who gets them today.; After a team is created: check on the page of the team how an alert reaches each worker, and what it says about who will stop being woken.

## Deliverables
- docs/changes/SHIFT-AREA-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
