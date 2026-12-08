-- TOKENS-LASTUSED-2590 (docs/changes/TOKENS-LASTUSED-2590.md; owner plan 2026-12-07 item 4, answer 4a "addresses stay masked").
-- PROVISIONAL number 0230: the first free number on release/2580-train (0229 is CAL-BILL-FIX6-2580); a 2.59 row merged earlier may
-- take it - then renumber this file at integration, the content does not depend on the number.
--
-- "Last used" + a MASKED address for every kind of key Arx issues, like the Home Assistant tokens (remote_token_uses.last_address)
-- and the sign-in sessions (ip_masked) already show:
--   * auth_device_keys.last_used_addr          - the phone key, written with the existing last_used_at / sign_count update
--   * auth_webauthn_credentials.last_used_addr - the passkey, written with the existing sign-count update
--   * app_refresh_families.last_used_addr      - the phone app's saved sign-in, written at issue and with every refresh rotation
--   * partner_tokens.last_used_addr            - existed since 0169 but held the FULL caller address; from now on the masked network
-- The value is ALWAYS the network only (redact.ip_network: IPv4 /24, IPv6 /48), never a full address. No extra writes: every column
-- rides on an update the use already made (the partner counters are still flushed at most every UsageMeter.FLUSH_S per token).
ALTER TABLE auth_device_keys ADD COLUMN last_used_addr TEXT;
ALTER TABLE auth_webauthn_credentials ADD COLUMN last_used_addr TEXT;
ALTER TABLE app_refresh_families ADD COLUMN last_used_addr TEXT;

-- The partner tokens' stored full addresses are cut to their network here: a dotted IPv4 to its /24; anything else (an IPv6 address,
-- a value of an unexpected shape) is cleared - the next use writes the masked network. The API masks on read as well
-- (redact.stored_network), so a row this statement missed still never leaves the server whole.
UPDATE partner_tokens
   SET last_used_addr = CASE
         WHEN last_used_addr GLOB '[0-9]*.[0-9]*.[0-9]*.[0-9]*' AND last_used_addr NOT GLOB '*[^0-9.]*'
           THEN rtrim(last_used_addr, '0123456789') || '0/24'
         ELSE NULL
       END
 WHERE last_used_addr IS NOT NULL AND instr(last_used_addr, '/') = 0;
-- Rollback: older code never reads the three new columns (leave them); the partner addresses stay masked (no full address to restore).
