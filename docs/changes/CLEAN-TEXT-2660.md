# CLEAN-TEXT-2660 - small text-safety fixes (browser family words, whole secrets out of logs and stored text)

## State and next step

| | |
|---|---|
| Branch | `pilot/CLEAN-TEXT-2660`, from the tag `v2.64.1` (`dbd901388`). For the 2.66 hardening train, never `release/*` |
| Stage | **done**: both fixes, each with tests that failed first on the `v2.64.1` code (the tests alone: `133462bb4`; the fix: `cbe7fcc3e`), and the follow-up the lead asked for 15.12 (section 2a: the same URL rule in the other scrubbers; tests alone `672cedd91`, the fix in the next commit; section 4) |
| Lanes | PC only, 0 failed: first part 506 cases in 13 files; follow-up 379 cases in 12 files (section 4). Runner lanes NOT_RUN |
| Registry | `management/tasks.json` and `management/test_catalog.json` are not edited here; the lead adds the lines from the row report |
| Next step | the lead merges the branch into the 2.66 train; merge notes in section 5 |

Found by internal reviews; two independent low-severity items, plus the same URL rule in three more modules (section 2a).

## 1. The browser family of a User-Agent

`services/ha_user_auth.agent_family` turns a User-Agent into a coarse family ("Chrome · Android"). For an agent that names no known
browser or system it returned the text before the first `/`, up to 40 characters, as sent. Two places used that:

- the service-request links' device key (`tickets/links.ua_family` -> `links.client_key`, "how many devices opened it"): a caller that
  varies the header from one address counted as many devices, and outside text went into the key;
- the signed-in sessions lists (remote, web app and local sign-ins): the user's own text, escaped by the screen, but with control
  characters and invisible direction marks kept.

Changed:

- One list of the known words, in `ha_user_auth`: `AGENT_BROWSERS` (Edge, Samsung Internet, Opera, Firefox, Chrome, Safari) and
  `AGENT_SYSTEMS` (iOS, Android, Windows, macOS, Linux), each with the marks that name it, in the old match order. Known families come
  out exactly as before.
- New `agent_word(ua)`: a known family, else the one fixed word `other` (`AGENT_OTHER`; no User-Agent at all included). Never outside
  text. `links.ua_family` now answers `agent_word`, so every agent outside the known words gives the same device key from one network.
- `agent_family` still shows the first word of an unknown agent (the list is the user's own; "curl" or a tool name helps them recognise
  a sign-in), now through `clean_agent_text`: a line break, tab or other space becomes one plain space, every other character that is
  not printable (control characters, invisible format and direction marks) is dropped, and at most 24 characters (`AGENT_TEXT_MAX`)
  stay. The other callers of `agent_family` (the bearer key use record in `access_tokens`, the new-device notice in `notify_sources`)
  get the cleaned, short text with no code change of their own; both run only after a successful sign-in.

Effect on existing data: the device key of a caller with an unknown or empty User-Agent changes once at the upgrade (an open before and
an open after count as two devices once). Nothing is migrated; the key is a keyed digest and holds no text.

## 2. The log export removes the whole secret

`services/log_export.redact` (the administrator's redacted log file):

- `url_credentials`: the user part of a URL stopped at its first `@`, so in `scheme://user:pa@ss@host` the tail after the first `@`
  stayed in the file; a user name holding an `@` (an e-mail address as the user) left the password after it; an empty user name
  (`scheme://:pass@host`) was not matched at all. The user part now runs to the LAST `@` before the path (`/`), a space or a quote.
  The host after it is handled as before (an address becomes `<ip>`, a host name stays).
- `secret_value` (the same flaw in the other credential rule of the file): a quoted value stopped at its first quote even when that
  quote was escaped (`"pa\"ss"` in JSON, `'ab\'cd'` in a repr), leaving the tail. A quoted value now runs to its closing quote past
  escaped quotes; a quoted value cut short (no closing quote anywhere after it) takes the rest of its line. The plain quoted forms stay
  as a fallback, so nothing the old rule removed is kept.

Known limits (not changed; a different flaw, noted for a later look): a password with a space or a `/` inside a URL, and a bare
(unquoted) value holding `,` `;` `&` `}` or `]`, are still cut at that character - the same characters also end a value in an ordinary
line, so removing more would remove ordinary text.

## 2a. The same URL user-part rule everywhere (follow-up, lead 15.12)

Three more places took a URL's user part out of a text with the same first-`@` stop. They now all use ONE rule,
`services/redact.url_userinfo_re(stop, pair=)` (in the module that already holds the shared redaction helpers): the user part runs to
the LAST `@` before the path (`/`) or a white space; `stop` adds the characters that end a URL in that caller's text, kept exactly as
each caller had them; `pair=True` keeps the "a bare user without a password stays" behaviour where it was. The pattern has no nested
repetition (linear per match).

| Where | Used for | Before | Now |
|---|---|---|---|
| `services/redact.url_userinfo` (= `go2rtc.redact_url`, inside `go2rtc.redact_source`) | the media streams listing and the stream log lines | `rtsp://a:b@c@h` -> `rtsp://***@c@h`; a user holding an `@`, or an empty user, not matched | `rtsp://***@h`; a bare user (also one holding an `@`) still left as it is |
| `services/recorders/frigate_http.URL_USERINFO` (`scrub_text`, `scrub`) | Frigate replies before they leave the adapter | the password tail after its first `@` stayed | the whole user part goes; a quote still ends a URL |
| `services/exports._CRED_URL` (`scrub_credentials`, at every worker start) | stored export requests written before an earlier fix | `rtsp://ss@host` was left in the stored row | `rtsp://host`; idempotent |
| `services/log_export` `url_credentials` | the redacted log export (section 2) | - | now built from the same rule; the pattern is unchanged |

`tests/test_redact_table.py` pinned the old early stop (`rtsp://a:b@c@h/1` -> `rtsp://***@c@h/1`, "pinned as is"); that row now
expects `rtsp://***@h/1`, and three rows are added (a user holding an `@`, an empty user, a bare user holding an `@` left as it is).

Not changed on purpose: `services/go2rtc._USERINFO_RE`. It is not a redaction: `compare_source` uses it to decide whether a stream's
source must be written to go2rtc again, and the lead's limit for this row is redaction for logs and display only - nothing about what
is sent to go2rtc or when. Effect of leaving it: for a source written with a raw `@` inside its password (`go2rtc.rtsp_url` and the
camera-discovery builder percent-encode; so only a camera address typed in by hand, and only for a source go2rtc reports without a host), the comparison may still see a difference and rewrite that stream at a sync. Recommended
as its own small row with a write-decision test, if wanted.

## 3. Files

- `smplwise_vms/backend/smplwise/services/ha_user_auth.py` - the known-word lists, `_known_family`, `clean_agent_text`, `agent_word`;
  `agent_family` built on them.
- `smplwise_vms/backend/smplwise/services/tickets/links.py` - `ua_family` answers `agent_word`.
- `smplwise_vms/backend/smplwise/services/log_export.py` - `url_credentials` and `secret_value` (shared `_SECRET_VALUE`).
- `smplwise_vms/backend/smplwise/services/redact.py` - `url_userinfo_re`; `url_userinfo` built on it (follow-up).
- `smplwise_vms/backend/smplwise/services/recorders/frigate_http.py`, `smplwise_vms/backend/smplwise/services/exports.py` - their
  user-part patterns built from `url_userinfo_re` (follow-up).
- `smplwise_vms/backend/tests/test_clean_text_2660.py` - new, 64 cases, then 81 with the follow-up's section 3 (17 more).
- `smplwise_vms/backend/tests/test_redact_table.py` - the pinned early-stop row corrected, three rows added (follow-up).
- No frontend file, no migration, no wire or API change.

## 4. Tests (PC, `C:\cloude\smplwisebms\.venv` Python 3.12, multi-file runs through `run_heavy.sh`)

Red first: `tests/test_clean_text_2660.py` against the unchanged `v2.64.1` code (committed alone as `133462bb4`, run with the
three source files at the tag): **40 failed, 24 passed**. The 40 failures are the
behaviour this row changes: 13 unknown agents not mapped to `other` for the link key, the 50-agents-one-address case (50 keys, not 1),
9 sessions-list texts too long or with control / direction / format characters, 7 first-word cleaning cases, the one-place word list
(missing), the sessions list end to end (a 40-character text with a tab), and all 8 whole-secret redaction cases (for example
`rtsp://<credentials>@ss-tail@<ip>/...`, `{"password": <redacted>ss-tail", ...}`). The 24 that passed on the old code are the guards
that must not change: 8 known families, short clean names ("curl", "SmplWiseArx"), the empty agent, host names and ordinary URLs kept,
the counts per rule.

After the fix:

| Run | Result |
|---|---|
| `tests/test_clean_text_2660.py` | 64 passed |
| batch 1: `test_clean_text_2660.py test_log_export_t033.py test_live_logs_2610.py test_redact_table.py test_tickets_links.py` | 255 passed, 0 failed |
| batch 2: `test_remote_hardening.py test_local_identity.py test_mfa_tokens_2490.py test_notify_sources.py` | 140 passed, 0 failed |
| batch 3: `test_tickets_s4_public.py test_tickets_s7_codes.py test_tickets_staff_links.py test_tickets_rfq_public.py` | 111 passed, 0 failed |

Follow-up (section 2a). Red first: the new section 3 of `test_clean_text_2660.py` and the four changed or added rows of
`test_redact_table.py`, committed alone as `672cedd91` and run on the code before the fix (the first part already in): the two files
**15 failed, 167 passed**. The 15: 4 shared-helper cases and the media listing (the password tail after its first `@`, a user holding
an `@`, an empty user), 2 Frigate scrub cases, the stored-export scrub (1 row changed instead of 3, `rtsp://ss-tail@...` left), the
one-rule check (the helper did not exist), and 3 table rows x 2 (the owner alias and the shared function). The guards that passed on
both sides: a bare user left as it is (also before a port and holding an `@`), a `@` in the path, quotes ending a URL in JSON text.

| Run (after the follow-up fix) | Result |
|---|---|
| batch A: `test_clean_text_2660.py test_redact_table.py test_log_export_t033.py test_provision_export_credentials.py test_frigate_adapter.py test_media.py` | 265 passed, 0 failed |
| batch B: `test_go2rtc_owned_streams.py test_go2rtc_stream_sync_2436.py test_exports.py test_exports_housekeeping_2440.py test_frigate_perm_restream.py test_live_logs_2610.py` | 114 passed, 0 failed |

NOT_RUN: the runner lanes (lint with ruff - not installed in the PC venv; the whole backend suite; the release gate). No frontend file
changed, so no tsc, unit spec or pixel run applies.

## 5. Merge notes

- `pilot/EVIDENCE-LINK-2680` (2.68) has its own `public_evidence.device_word()` with a copy of the known words (`BROWSERS`, `SYSTEMS`,
  `OTHER_DEVICE = "other"`) on top of `links.ua_family`. It keeps working after this row: an unknown agent now reaches it as `other`,
  which is not a known word, so it answers `other` as before. At that merge `device_word` can become `ha_user_auth.agent_word` (or read
  `AGENT_BROWSERS` / `AGENT_SYSTEMS` / `AGENT_OTHER`) so the word list lives in one place. Its only `links.py` change
  (`TOKEN_DOMAINS`) is in another part of the file: no textual conflict.
- `pilot/TEXTS-FLAKES-2660` changes `log_export.py` (an import and the `recommendations` text): other lines than this row's; no textual
  conflict expected. It also adds an import to `exports.py` a few lines above this row's import (unchanged lines between them), and
  five rows (ALARM-PROCEDURE, MONTHLY-REPORT-EMAIL, RECORDING-CERT, SELF-HEAL, TEXTS-FLAKES) change one `exports.py` line near 915,
  far from `_CRED_URL`: no textual conflict expected.
- No other open 2.65-2.68 row branch touches `redact.py`, `recorders/frigate_http.py` or `tests/test_redact_table.py`.
