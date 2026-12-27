-- STICKER-RING-CAP-2830 (docs/changes/STICKER-RING-CAP-2830.md): the rings that reports of stickers raised in the last hours, for the ring limit.
--   kind       ring: a report rang | many: the staff was told that this sticker is over its limit | full: the same, for all the stickers together
--              wait: a danger came a moment after its sticker rang, and its draft rings when the quarter of an hour is over
--   other      1 for a ring that was kept for somebody else than those who rang at the sticker
--   draft_id   the draft that rang, or waits to
--   phone_key  a keyed hash of the network and the browser string (as ticket_link_access.client_key); net_key: of the network alone. Never the
--              network or the string themselves. NULL: not known
-- A row lives for the window of the limit (report_stickers.NIGHT) and goes with the next hourly step. Apart from the drafts, so a decision about a
-- draft changes nothing here. Never exported. Rollback: an older version ignores the table.

CREATE TABLE report_sticker_rings (
  id         INTEGER PRIMARY KEY,
  sticker_id TEXT NOT NULL,
  draft_id   TEXT,
  phone_key  TEXT,
  net_key    TEXT,
  kind       TEXT NOT NULL CHECK (kind IN ('ring', 'many', 'full', 'wait')),
  other      INTEGER NOT NULL DEFAULT 0 CHECK (other IN (0, 1)),
  at         TEXT NOT NULL
);
CREATE INDEX idx_sticker_rings_at ON report_sticker_rings (at);
