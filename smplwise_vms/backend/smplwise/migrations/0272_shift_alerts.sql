-- SHIFT-ALERT-2820 (docs/changes/SHIFT-AREA-2820.md, section 8): an alert that goes to a whole shift. New tables only; an older version never reads them.

CREATE TABLE IF NOT EXISTS shift_alerts (
  notification_id TEXT PRIMARY KEY REFERENCES notifications(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL,
  teams_json      TEXT NOT NULL,               -- the ids of the teams that receive it together
  began_at        TEXT NOT NULL,               -- the times of the steps count from here; moves when the steps begin again
  after_row       INTEGER NOT NULL DEFAULT 0,  -- the last row of notification_deliveries before that
  take_minutes    INTEGER NOT NULL,            -- until the second step; also the time to open one that was passed on
  plan_json       TEXT NOT NULL,               -- the steps as they were set when it began: {escalate, steps: [{after, to, users}] x 3}
  sends           INTEGER NOT NULL DEFAULT 0,  -- how many times somebody was told
  next_step       TEXT CHECK (next_step IN ('2', '3', 'holder')),  -- 'holder': it was passed on, and the new holder has not opened it yet
  next_at         TEXT,
  backup_told_at  TEXT,
  as_today        INTEGER NOT NULL DEFAULT 0,  -- 1 = neither the shift nor the backup could be reached: everybody is told as without a team
  taken_by        TEXT,
  taken_at        TEXT,
  done_by         TEXT,
  done_at         TEXT
);
CREATE INDEX IF NOT EXISTS idx_shift_alerts_open ON shift_alerts (began_at) WHERE taken_by IS NULL;

CREATE TABLE IF NOT EXISTS shift_alert_people (
  notification_id TEXT NOT NULL REFERENCES shift_alerts(notification_id) ON DELETE CASCADE,
  user_id         TEXT NOT NULL,
  step            TEXT NOT NULL CHECK (step IN ('shift', 'backup', 'managers', 'users')),
  told            INTEGER NOT NULL,            -- 0 = no channel reaches this person
  at              TEXT NOT NULL,
  via             TEXT,                        -- the notification that told it together with other alerts; NULL = the alert's own message
  PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_shift_alert_people_via ON shift_alert_people (via) WHERE via IS NOT NULL;
