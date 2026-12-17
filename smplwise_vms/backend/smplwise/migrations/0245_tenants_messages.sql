-- TENANTS-MSG-2690 (docs/changes/TENANTS-MSG-2690.md; design docs/changes/CR-TENANTS-2690.md section 5.3): messages of the management
-- (or of the committee) to the residents of one building - the message, one row per card that was in the audience WHEN THE MESSAGE WAS
-- SENT, and the installation's canned messages.
--
-- NUMBER: 0245, given by the train RELEASE-2690-TRAIN (docs/changes/RELEASE-2690-TRAIN.md): the row branch numbered it 0252 in the
-- block 0250-0259 the change request reserved; the train renumbered the module's migrations to follow 2.67's last (0242), in the
-- block's order. If 2.67 gains a migration before this module ships, they move again. Every statement is IF NOT EXISTS.
--
-- tenant_messages: one message to one building.
--   audience_json   the rule as sent: {"rule", "floors", "units", "roles"} (ids of that building only - checked by the server)
--   channels_json   {"app": true, "board": bool, "whatsapp": bool} - what the sender asked for; the plan per card is on the recipient rows
--   urgency         normal | urgent (urgent: WhatsApp to everybody with consent, outside the share - never outside the number's ceiling)
--   author_kind     management | committee - how the residents' app names the sender (never a person's name)
--   notice_id       the notice-board item the message put on the building's boards (services/notices), NULL without one
--   plan_hash       the plan hash of the preview the sender confirmed: the send is refused when the plan of that moment differs
--   send_key        the preview's whole token (plan hash + nonce): a one-time send key, unique - the same send request again
--                   answers this message and sends nothing more
--   people .. whatsapp_minutes   the preview's figures at the send (the screen's history shows them as they were)
--   state           draft | sent | withdrawn (a withdrawn message leaves the residents' app and its board item is archived)
--   revision        optimistic concurrency of withdraw / remind (a stale revision answers 409)
-- tenant_message_recipients: one row per card in the audience at the send; a later change of the audience rule, of the card's unit or
--   of the building never rewrites who received a sent message. NO number and NO text here.
--   id              the recipient row; the WhatsApp interface's `ref` is `<id>:<wa_requests>` (one reference per request)
--   reach           the plan at the send: app | whatsapp | app_whatsapp | none
--   reason          for no WhatsApp / no reach: a closed word (no_phone, no_consent, marketing_consent, whatsapp_off,
--                   whatsapp_unavailable)
--   app_seen_at     the first time a paired phone of the card fetched the message (delivered); read_at = the resident pressed "read"
--   wa_state        none | queued | sent | refused | not_sent | unknown | undelivered | cancelled (the LATEST WhatsApp request of the
--                   row; a row still `queued` whose request is no longer held by this process reads as interrupted - no janitor edit)
--   wa_requests     how many WhatsApp requests the row was given (1 = the message, 2 = and one reminder; at most 2); only the
--                   outcome of request number `wa_requests` writes `wa_state`
--   reminders, reminded_at   the reminders this row received (in the app, and by WhatsApp where the rules allow)
-- tenant_message_templates: canned messages of the installation (label, title, body, urgency); deleted_at = removed.
-- Additive only: three new tables and their indexes; no row of an existing table is touched. Rollback: older code never reads them.

CREATE TABLE IF NOT EXISTS tenant_messages (
  id               TEXT PRIMARY KEY,
  building_id      TEXT NOT NULL,
  title            TEXT NOT NULL,
  body             TEXT NOT NULL DEFAULT '',
  urgency          TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('normal', 'urgent')),
  publishing       INTEGER NOT NULL DEFAULT 0,
  audience_json    TEXT NOT NULL DEFAULT '{}',
  channels_json    TEXT NOT NULL DEFAULT '{}',
  author_id        TEXT NOT NULL DEFAULT '',
  author_kind      TEXT NOT NULL DEFAULT 'management' CHECK (author_kind IN ('management', 'committee')),
  notice_id        TEXT,
  state            TEXT NOT NULL DEFAULT 'sent' CHECK (state IN ('draft', 'sent', 'withdrawn')),
  plan_hash        TEXT NOT NULL DEFAULT '',
  send_key         TEXT,
  people           INTEGER NOT NULL DEFAULT 0,
  in_app           INTEGER NOT NULL DEFAULT 0,
  by_whatsapp      INTEGER NOT NULL DEFAULT 0,
  on_board         INTEGER NOT NULL DEFAULT 0,
  not_reached_json TEXT NOT NULL DEFAULT '[]',
  whatsapp_minutes INTEGER,
  reminders        INTEGER NOT NULL DEFAULT 0,
  reminded_at      TEXT,
  created_at       TEXT NOT NULL,
  sent_at          TEXT,
  withdrawn_at     TEXT,
  withdrawn_by     TEXT,
  updated_at       TEXT NOT NULL,
  revision         INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_messages_building ON tenant_messages(building_id, sent_at);
CREATE INDEX IF NOT EXISTS idx_tenant_messages_sent ON tenant_messages(state, sent_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_messages_send_key ON tenant_messages(send_key) WHERE send_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS tenant_message_recipients (
  id           TEXT PRIMARY KEY,
  message_id   TEXT NOT NULL REFERENCES tenant_messages(id),
  card_id      TEXT NOT NULL,
  unit_id      TEXT NOT NULL,
  building_id  TEXT NOT NULL,
  reach        TEXT NOT NULL CHECK (reach IN ('app', 'whatsapp', 'app_whatsapp', 'none')),
  reason       TEXT,
  app_seen_at  TEXT,
  read_at      TEXT,
  wa_state     TEXT NOT NULL DEFAULT 'none'
               CHECK (wa_state IN ('none', 'queued', 'sent', 'refused', 'not_sent', 'unknown', 'undelivered', 'cancelled')),
  wa_reason    TEXT,
  wa_at        TEXT,
  wa_requests  INTEGER NOT NULL DEFAULT 0,
  reminders    INTEGER NOT NULL DEFAULT 0,
  reminded_at  TEXT,
  UNIQUE (message_id, card_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_message_recipients_card ON tenant_message_recipients(card_id, message_id);
CREATE INDEX IF NOT EXISTS idx_tenant_message_recipients_unread ON tenant_message_recipients(message_id, read_at);

CREATE TABLE IF NOT EXISTS tenant_message_templates (
  id          TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  urgency     TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('normal', 'urgent')),
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_tenant_message_templates_live ON tenant_message_templates(deleted_at, label);
