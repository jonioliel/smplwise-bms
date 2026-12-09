# OPERATOR-GUIDE-2600 - the operator and installer guide by job, brought up to 2.59 (part of T071)

Branch `pilot/OPERATOR-GUIDE-2600`, cut from `origin/release/2590-all` at `65412ec02`. Documents only, plus one line of the guide
builder's operator-page list: no product code, no setting, no API change. `management/tasks.json` is not touched (the lead records
the row).

## Step 0 - what existed

- T071 ("Onboarding, operator guide and support", BACKLOG, P1): the setup wizard is built (0.1.133), NVR-less mode (0.1.138), the
  getting-started list and the support tab (DOCS-ONBOARDING-2530). Its evidence names `docs/operations/OPERATOR_GUIDE_HE.md` (the
  0.1.29 install checklist) and the Hebrew user guide `docs/user-guide/he/`.
- The Hebrew user guide (`docs/user-guide/he/`, 50 pages, index `00-INDEX_HE.md`, one-file build `GUIDE_ALL_HE.html` by
  `scripts/build_guide.py`, branding check on `OPERATOR_PAGES`) is organised by screen, with a "what's new" page per version range.
  The newest one is `19-whats-new-2530-2550_HE.md`; 2.50-2.52 are spread over the topic pages (82 is current to 2.52), and nothing
  covers 2.56-2.59. Two pages have English editions in `docs/user-guide/en/`.
- What the row still needed for this pass: a guide organised by the job to be done, covering what shipped (or is in the gate) in
  2.50-2.59. Still open after this pass (unchanged): screenshots from the build in the guide pages, and the formal acceptance record.

## What changed

- New page `docs/user-guide/he/72-operator-by-job_HE.md` (Hebrew, the guide's own convention: "what it is", "how do I...", "note"):
  1. first install at a site (getting-started list, setup wizard, legacy import, installer branding with the 2.59 "placement" tab,
     hand-over);
  2. adding recorders and cameras: the 2.59 connection test reasons, the Provision vendor-auth box, the TLS compatibility level, the
     push-only Provision recorder with port 18091 and the NVR alarm-server values (the steps of `RELEASE-2590-ALL.md` section 8, read
     against `nvr-push-setup.ts`, `nvr-push-setup-logic.ts`, `provision_isr.py` field catalogue, `config.yaml`), camera discovery
     (2.50);
  3. areas and camera screens: several buildings, the camera wall at scale (CAMWALL-SCALE-2590, labels and defaults from
     `system-diagnostics.ts`), kiosk and saved views, the player (PLAYER-HA2612-2590), "WebRTC outside the site" (WEBRTC-REACH-2590);
  4. users, roles and two-factor: 2.51-2.53 summary, "last used" and the masked network (TOKENS-LASTUSED-2590);
  5. the home interface: favourites, scenes, several buildings, wall rest / night, honest states, shades (SHADES-HOME-2590);
  6. WisKey: 2.52 / 2.56 / 2.58 items and the signed package card, uploaded by hand (WISKEY-PKG-2590, labels from
     `i18n/wiskey-package.ts`);
  7. backups and logs; 8. troubleshooting (screen messages, every NVR test reason from `nvr-connection-test-text.ts`, video and
     events).
  No platform name in the text (the page is added to `OPERATOR_PAGES`, so the build's branding check guards it); no address,
  serial, token or site name.
- New `docs/user-guide/en/72-operator-by-job_EN.md`: an English index of the Hebrew page (section, coverage, versions, full page,
  open items).
- `00-INDEX_HE.md`: row 14ב and 72 in the list of operator chapters. `scripts/build_guide.py`: `"72-"` in `OPERATOR_PAGES`.
  `GUIDE_ALL_HE.html` rebuilt.

## TODO(verify) left in the page

1. The host screen where TCP 18091 is mapped for Arx (the step is checked against `config.yaml`, which publishes `18091/tcp: null`,
   not against the screen).
2. Whether Android app 2.1.1 has shipped (2.58's phone-key page asks for it).
3. The recommended restart path after a WisKey package install (Arx's restarts card or outside Arx).
4. Every 2.59 item until 2.59.0 is released (no tag yet; its pixel / evidence specs are NOT_RUN per `RELEASE-2590-ALL.md` section 9).
5. The camera-wall example values are a release-note recommendation, not a measurement.

## Tests (PC, real runs)

| Command | Result |
|---|---|
| `py -3.12 scripts/build_guide.py` then `--check` | written; "up to date", no platform branding in the operator chapters (72 included); exit 0 |
| `py -3.12 scripts/docs_he_check.py` (informational) | the new page reports "original" |
| pytest (main checkout `.venv`, `-o addopts=""`): `test_tickets_naming.py`, `test_extid_followups.py`, `test_docs_settings_2550.py`, `test_mfa_review_docs_2520.py`, `test_docs_config_consistency.py` | one process, exit 0: 530 passed, 1 skipped |

NOT_RUN: the full backend and frontend suites (no product code changed), the runner, any lab or site check. The page was written from
the change notes and the code at the base, not from a live installation (the page says so).

## Rollback

Revert the commit. Nothing else depends on the new page; the index row and the `OPERATOR_PAGES` entry go with it.
