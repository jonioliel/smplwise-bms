-- WALL-ALARM-STATE-2870 (docs/changes/WALL-ALARM-STATE-2870.md): how one wall display shows the state of the alarm.
--   alarm_show       'off' (the default), 'chip' (in the top row) or 'bar' (at the bottom)
--   alarm_panel_id   which alarm; kept while the setting is off, so turning it on again needs no new choice
-- Columns and not keys of config_json: an older version falls back to the default configuration of a profile whose config_json has a key that it
-- does not know (see 0204). A column is invisible to it.
-- Rollback: nothing to do. An older version never reads the two columns, and its displays show no state of the alarm.

ALTER TABLE wall_profiles ADD COLUMN alarm_show TEXT NOT NULL DEFAULT 'off';
ALTER TABLE wall_profiles ADD COLUMN alarm_panel_id TEXT;
