-- STICKER-RING-CAP-2830 (docs/changes/STICKER-RING-CAP-2830.md): the rings that reports of stickers raised in the last hours, for the ring limit.
--   kind       ring: a report rang | many: the staff was told that this sticker is over its limit | full: the same, for all the stickers together
--   phone_key  a keyed hash of the network and the browser string (as ticket_link_access.client_key), never either of them. NULL: not known
-- A row lives for the window of the limit (report_stickers.NIGHT) and goes with the next hourly step. Apart from the drafts, so a decision about a
-- draft changes nothing here. Never exported. Rollback: an older version ignores the table.

CREATE TABLE report_sticker_rings (
  id         INTEGER PRIMARY KEY,
  sticker_id TEXT NOT NULL,
  phone_key  TEXT,
  kind       TEXT NOT NULL CHECK (kind IN ('ring', 'many', 'full')),
  at         TEXT NOT NULL
);
CREATE INDEX idx_sticker_rings_at ON report_sticker_rings (at);
