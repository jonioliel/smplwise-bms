-- RECORDING-CERT-2650 (docs/changes/RECORDING-CERT-2650.md): the signed monthly recording certificate (stage 2 of the recording proof).
-- Number 0237 (the coordinator's migration plan of 13.12): 0234 and 0235 are the 2.64 train's (recording proof, equipment register), 0236
-- is SHIFT-HANDOVER in the 2.64 train; 0238 / 0239 are reserved for SELF-HEAL-2660 / ALARM-PROCEDURE-2660. The number is also in
-- db.GUARDED_MIGRATIONS (tests/test_recording_certificate_2650.py checks it against this file's name), so a database that recorded 237 for
-- something else still gets these tables at start-up. The content does not depend on the number.
--
-- recording_certificates: one row per issued certificate (several per month are allowed - a certificate issued again by hand keeps the
-- earlier ones as history). The row is the evidence of the document:
--   model_json      the whole certificate as printed (per camera the days, gaps, days kept; per recorder; the totals), canonical JSON
--   model_sha256    SHA-256 of model_json (it is inside the signed statement)
--   statement       the signed line: SWRC1|id|month|first day|last day|complete|issued at|cameras|camera days|fine days|percent|gaps|
--                   gap seconds|not checked days|unknown days|below days|cameras that left the check|model_sha256 (ASCII, no secret,
--                   no address)
--   signature_json  services/signing.sign_manifest over the statement bytes (Ed25519, key id, public key; never the private key)
--   code            the verification code printed on the document (16 Crockford base-32 characters of SHA-256 of the signature)
-- recording_certificate_files: every PDF file handed out for a certificate (language, SHA-256, size), so an uploaded copy can be checked byte
-- for byte. The files themselves live under /data/recording_certificates (not in the database). signature_json signs the record itself
-- (`SWRCF1|certificate id|lang|sha256|bytes`, the same evidence key): the three tables and the files travel in the project backup, and an
-- archive is not signed - a record a restore brings without this installation's signature is never trusted (the file is made again from
-- the stored model, an uploaded copy reads "unknown file").
-- Every statement is idempotent (review 13.12 L1/L2): CREATE ... IF NOT EXISTS, and `signature_json` of the file records is an
-- `ALTER TABLE ... ADD COLUMN` (db.GUARDED_MIGRATIONS: the runner skips it when the column is there; the start-up guard
-- `ensure_migration_objects` adds it to a database that ran this file before the column existed). At most one automatic certificate per
-- month and kind: one interim (the night's sweep was not over six hours after the check hour) and one final.
-- Rollback: additive only (two new tables); older code ignores them.

CREATE TABLE IF NOT EXISTS recording_certificates (
  id              TEXT PRIMARY KEY,
  month           TEXT NOT NULL,
  first_day       TEXT NOT NULL,
  last_day        TEXT NOT NULL,
  complete        INTEGER NOT NULL DEFAULT 1,
  trigger         TEXT NOT NULL CHECK (trigger IN ('auto', 'manual')),
  issued_at       TEXT NOT NULL,
  issued_by       TEXT,
  code            TEXT NOT NULL UNIQUE,
  kid             TEXT NOT NULL,
  statement       TEXT NOT NULL,
  signature_json  TEXT NOT NULL,
  model_json      TEXT NOT NULL,
  model_sha256    TEXT NOT NULL,
  totals_json     TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_recording_certificates_month ON recording_certificates (month, issued_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_recording_certificates_auto ON recording_certificates (month, complete) WHERE trigger = 'auto';

CREATE TABLE IF NOT EXISTS recording_certificate_files (
  certificate_id  TEXT NOT NULL,
  lang            TEXT NOT NULL CHECK (lang IN ('he', 'en')),
  sha256          TEXT NOT NULL,
  bytes           INTEGER NOT NULL,
  engine          TEXT,
  created_at      TEXT NOT NULL,
  PRIMARY KEY (certificate_id, lang, sha256)
);
CREATE INDEX IF NOT EXISTS idx_recording_certificate_files_sha ON recording_certificate_files (sha256);
ALTER TABLE recording_certificate_files ADD COLUMN signature_json TEXT;
