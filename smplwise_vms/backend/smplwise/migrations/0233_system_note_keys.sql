-- I18N-SYSNOTES-2630 (docs/changes/I18N-SYSNOTES-2630.md): system notes in the reader's language.
-- Number 0233: written as a provisional 0232 on the row; RELEASE-2630-ALL renumbered it at integration because WALL-ROOMS-2630
-- (0232_camera_rooms.sql) was merged first. The content does not depend on the number.
--
-- A note the server writes itself keeps its Hebrew text in the column it always used (every reader that treats it as text sees the same
-- bytes) and, beside it, its language-neutral form: the catalogue key and params as JSON (smplwise/sysnote.py `pack`), e.g.
-- {"k":"note.nvr.rollback","p":{"id":"..."}}. NULL = no key: a note a person typed, or a row written before this migration (those are
-- matched against the catalogue when read - sysnote.restore). Ticket notes keep theirs in ticket_events.data_json (no column needed).
ALTER TABLE nvr_changes ADD COLUMN note_i18n TEXT;
ALTER TABLE plan_versions ADD COLUMN notes_i18n TEXT;
ALTER TABLE case_items ADD COLUMN note_i18n TEXT;
-- Rollback: older code never reads the three columns (leave them).
