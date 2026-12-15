# CLEAN-TEXT-2660 - two small text-safety fixes (browser family words, log export secrets)

## State and next step

| | |
|---|---|
| Branch | `pilot/CLEAN-TEXT-2660`, from the tag `v2.64.1` (`dbd901388`). For the 2.66 hardening train, never `release/*` |
| Stage | **done**: both fixes, each with tests that failed first on the `v2.64.1` code (the tests alone: `133462bb4`; the fix in the next commit; section 4) |
| Lanes | PC only: 506 cases in 13 files (the new file with its 64 included) passed, 0 failed (section 4). Runner lanes NOT_RUN |
| Registry | `management/tasks.json` and `management/test_catalog.json` are not edited here; the lead adds the lines from the row report |
| Next step | the lead merges the branch into the 2.66 train; merge notes in section 5 |

Found by internal reviews; two independent low-severity items.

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
line, so removing more would remove ordinary text. Other modules have their own URL user-part patterns with the first-`@` stop
(`services/exports.py`, `services/go2rtc.py`, `services/recorders/frigate_http.py`); they are outside this row's files and are listed
for the lead, not changed.

## 3. Files

- `smplwise_vms/backend/smplwise/services/ha_user_auth.py` - the known-word lists, `_known_family`, `clean_agent_text`, `agent_word`;
  `agent_family` built on them.
- `smplwise_vms/backend/smplwise/services/tickets/links.py` - `ua_family` answers `agent_word`.
- `smplwise_vms/backend/smplwise/services/log_export.py` - `url_credentials` and `secret_value` (shared `_SECRET_VALUE`).
- `smplwise_vms/backend/tests/test_clean_text_2660.py` - new, 64 cases.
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

NOT_RUN: the runner lanes (lint with ruff - not installed in the PC venv; the whole backend suite; the release gate). No frontend file
changed, so no tsc, unit spec or pixel run applies.

## 5. Merge notes

- `pilot/EVIDENCE-LINK-2680` (2.68) has its own `public_evidence.device_word()` with a copy of the known words (`BROWSERS`, `SYSTEMS`,
  `OTHER_DEVICE = "other"`) on top of `links.ua_family`. It keeps working after this row: an unknown agent now reaches it as `other`,
  which is not a known word, so it answers `other` as before. At that merge `device_word` can become `ha_user_auth.agent_word` (or read
  `AGENT_BROWSERS` / `AGENT_SYSTEMS` / `AGENT_OTHER`) so the word list lives in one place. Its only `links.py` change
  (`TOKEN_DOMAINS`) is in another part of the file: no textual conflict.
- `pilot/TEXTS-FLAKES-2660` changes `log_export.py` (an import and the `recommendations` text): other lines than this row's; no textual
  conflict expected.
