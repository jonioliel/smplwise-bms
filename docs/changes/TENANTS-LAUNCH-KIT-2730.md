# TENANTS-LAUNCH-KIT-2730 - Tenant Relations launch kit: a guide for a management company, a draft residents' privacy notice, a first-site checklist

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-LAUNCH-KIT-2730`, from `origin/release/2720-all` (`8449ef1a9`, version 2.72, not yet released) |
| Kind | **Documents only.** No product code, test, setting, route, migration or registry file changed |
| Status | **Written and pushed.** The facts were read from the base code and from the change notes and code of the 2.73 branches listed under "Sources". Nothing was checked on a real site, phone or WhatsApp number; the server was off and was not contacted |
| Migration | None |
| Next step | 1. the owner reads the guide and answers the open questions below; 2. the kit joins the 2.73 train after the rows it describes (it names their behaviour, not their files); 3. after 2.73 is published, the counsel draft (kept in private planning, not in this repository) goes to counsel through the owner; 4. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## What was written

### In this repository: `docs/guides/tenants/` (new folder)

| File | What |
|---|---|
| `MANAGEMENT_GUIDE_HE.md` | The management company's guide, Hebrew (authoritative). Chapters: what exists and what does not yet; turning on the module and the residents' gate (dedicated public hostname, `tickets_public`, public address, gate switch, WhatsApp, health lines); roles; building structure (incl. the unit area field); import from a file (columns, extra units, extra units created in the same file); invitation and pairing (limits, manual join code, "Approve phone" and "Lift the pause"); messages; inquiries; payments and the three ways to split an amount (same / by unit kind / by area) with the preview and the start-month rule; privacy requests (copy, erasure, a request on a resident's behalf with the week's wait, the watch week after a number change, retention, backups); the privacy notice link; demo mode; a resident who leaves; what the committee sees; a go-live check; common problems |
| `MANAGEMENT_GUIDE_EN.md` | English translation of the guide, with the English interface labels |
| `RESIDENT_PRIVACY_NOTICE_TEMPLATE_HE.md` | Residents' privacy notice template, Hebrew, marked **"a draft for counsel review"** at the top. Built from what the product stores: the card, unit data, consent, devices, messages, inquiries, payments, privacy requests, the activity and view logs; what is not stored; what stays on the phone (30 days); who sees what; where data is kept and the backups; retention; rights (copy, erasure, correction, WhatsApp stop, disconnecting a phone, a request recorded on the resident's behalf, the watch week, after leaving); security; where the notice is shown. Placeholders in `[ ]`, 2.73-only sentences marked `[from 2.73]`, unverified facts marked `[to check]`. An appendix maps every variable sentence to its setting and default |
| `RESIDENT_PRIVACY_NOTICE_TEMPLATE_EN.md` | English translation of the template, same marks |
| `README.md` | Index of the kit, rules for editing it (no site names, addresses, hostnames, phone numbers or personal data; examples use `public.example.com` and `05X-XXXXXXX`) |

`docs/privacy/README.md`: one paragraph pointing to the residents' template.

Marks used across the kit: "from 2.73" / "מ־2.73" for behaviour that is built and tested on its branch but not released; "from 2.72"
for what 2.72 adds; "to check" / "לבדוק" for what the code does not settle or what was not tried on a site. Where 2.72 behaves
differently and a site might start on it, the guide says what to do on 2.72 (fill in "lives here from"; carry out an open erasure before
removing a card; keep "another device waits for approval" off; hand the notice out on paper).

### Outside this repository (private planning material, files only)

The legal part and the site-specific part, per the row's acceptance: a counsel draft of the notice with a note to counsel in every
section, 22 questions for counsel and the list of changes since the 2.71 draft; and the first-site step list for 2.73 with a blank
site sheet, staff-only checks before handover, rollback, and what to do if the site stays on 2.72. The 2.71 files there were kept as
they were (owner rule for lawyer-bound files) and an index names which file replaces which.

## Sources

Base `origin/release/2720-all` @ `8449ef1a9`: `docs/security/TENANTS_RESIDENT_GATE.md`, `docs/changes/CR-TENANTS-2690.md`,
`docs/changes/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md`; code read for the facts: `services/tenants/settings_doc.py` (defaults and
labels), `services/tenants/gate_privacy_data.py` (what a copy holds), `services/tenants/privacy.py` (limits and waits),
`services/tenants/gate_devices.py` (attempts 24 hours, ended devices 30 days, last seen rounded to the hour), `services/backup.py`
(backups kept: 7 daily, 5 before an upgrade, 3 before a restore), `services/demo_mode.py`, `frontend/src/resident/store.ts` (offline
copy 30 days), `frontend/src/resident/api.ts` (device label), and the Hebrew and English interface strings under `frontend/src/i18n/`.

The 2.73 branches (heads read on 2026-12-19; their change notes are on the branches):

| Branch | Head | Change note(s) |
|---|---|---|
| `pilot/TENANTS-PAY-BY-SIZE-2730` | `1daac456c` | TENANTS-PAY-BY-SIZE-2730 |
| `pilot/TENANTS-MOVE-PAY-DATES-2730` | `76d69c3a8` | TENANTS-MOVE-START-DATE-2730, TENANTS-PAY-NO-DATE-START-2730 |
| `pilot/TENANTS-PRIVACY-PHONE-SWAP-2730` | `6b4352632` | TENANTS-PRIVACY-PHONE-SWAP-2730 |
| `pilot/TENANTS-PRIVACY-DEPARTED-2730` | `dd5bf5f7a` | TENANTS-PRIVACY-DEPARTED-2730 |
| `pilot/TENANTS-PRIVACY-NOTICE-LINK-2730` | `4cdd89827` | TENANTS-PRIVACY-NOTICE-LINK-2730 |
| `pilot/TENANTS-DEMO-2730` | `88411e3aa` | TENANTS-DEMO-2730 |
| `pilot/TENANTS-IMPORT-SAME-FILE-UNITS-2730` | `2c4e34a57` | TENANTS-IMPORT-SAME-FILE-UNITS-2730 |
| `pilot/TENANTS-CARD-DEVICE-BUTTONS-2730` | `0cad487cb` | TENANTS-CARD-DEVICE-BUTTONS-2730 |
| `pilot/PUBLIC-ORIGIN-SPLIT-2730` | `9df7e5103` | PUBLIC-ORIGIN-SPLIT-2730, and `docs/ops/TENANTS_GATE_SETUP_HE.md` |
| `pilot/GATE-PUBLIC-HARDEN-2730` | `11a40f87a` | GATE-PUBLIC-HARDEN-2730 |

If one of these rows changes before the train, the guide's matching section is to be re-read against it. The kit refers to
`docs/ops/TENANTS_GATE_SETUP_HE.md`, which reaches the repository with PUBLIC-ORIGIN-SPLIT-2730.

## Checks

Run on 2026-12-19, in the worktree, on the files of this row:

| Check | Result |
|---|---|
| Public files scanned for IPv4 addresses, e-mail addresses, MAC addresses, Israeli phone numbers, hostnames | **PASS.** No match except the format note "+972" in the import column table and `example.com` hostnames; `googleapis.com` in `docs/privacy/README.md` predates this row |
| Public files searched for the names of the owner's sites, lab or tailnet, and for paths under `private/` or `secrets/` | **PASS.** No match |
| Relative Markdown links in `docs/guides/tenants/*.md` and `docs/privacy/README.md` resolve | **PASS.** 0 broken |
| UTF-8 without BOM, LF line ends | **PASS** |
| Backtick paths that exist in the base | Expected gaps only: `docs/ops/TENANTS_GATE_SETUP_HE.md` (from 2.73) and this change note (written in this row) |
| `py -3.12 scripts/docs_he_check.py` (informational, never fails) | exit 0. Both Hebrew files of the kit are reported as "original" (no English source), as intended; the 12 drifted mirrors it lists predate this row and are not touched |

**NOT_RUN:** no product test (none is affected); no check on a site, a phone or a WhatsApp number; nothing on the runner or the test
server (the server is off). The English and Hebrew texts were compared by reading, not by a tool.

## Open questions for the owner

1. Which site is the first, and on which version: 2.73 (recommended) or 2.72.
2. Where the residents' notice is hosted: recommended on the management company's own `https` site.
3. The committee's view of phone numbers (default on): recommended to turn it off on the first site until counsel answers.
4. Handing a copy to a former resident: recommended as in the plan, in person or to an e-mail address given at that moment and not stored.
5. The folder: keep `docs/guides/tenants/` (recommended) or move into `docs/user-guide/`.
6. When to send the counsel draft: recommended after 2.73 is published.

## Registry lines (for `management/*.json`; not edited by this row)

`management/tasks.json`, row `TENANTS-LAUNCH-KIT-2730`:
- `status`: `REVIEW`
- `commit`: the head of `pilot/TENANTS-LAUNCH-KIT-2730` after this commit
- `evidence` (append): `2026-12-19: Documents written on pilot/TENANTS-LAUNCH-KIT-2730 from origin/release/2720-all 8449ef1a9: docs/guides/tenants/ (guide HE+EN, notice template HE+EN marked as a draft for counsel, README) and a pointer in docs/privacy/README.md; the counsel draft and the first-site checklist are kept in private planning, outside the repository. Privacy scan and link check PASS; no product test affected. Change note docs/changes/TENANTS-LAUNCH-KIT-2730.md.`

`management/test_catalog.json`, `AT-TENANTS-LAUNCH-KIT-2730-1`:
- `status`: `PASS` for the document checks above (privacy scan, link check); `notes`: `2026-12-19: privacy scan of the public files and relative link check PASS on the row's commit; the content was not tried on a site (NOT_RUN by nature).`
- `commit`: the same head.
