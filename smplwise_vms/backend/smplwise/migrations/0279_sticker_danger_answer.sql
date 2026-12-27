-- STICKER-DANGER-ASK-2830: what a reporter answered to "is a person in danger now?" on a serious problem of a sticker.
--   in_danger  yes | no | unanswered (the page asked, or should have, and no answer came) | NULL: nobody asked, and every report from before.
-- Not personal by itself; it goes with its row. Rollback: an older version ignores the column.

ALTER TABLE report_sticker_reports ADD COLUMN in_danger TEXT CHECK (in_danger IN ('yes', 'no', 'unanswered'));
