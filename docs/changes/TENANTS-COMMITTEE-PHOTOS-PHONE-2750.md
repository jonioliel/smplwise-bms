# TENANTS-COMMITTEE-PHOTOS-PHONE-2750 - committee mode shows a committee inquiry's photo in the conversation (Tenant Relations 1B)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-PHOTOS-PHONE-2750`, from `origin/pilot/TENANTS-COMMITTEE-MODE-2740` at `8dfdf414e` |
| Card | `management/tasks/TENANTS-COMMITTEE-PHOTOS-PHONE-2750.md` (registered BACKLOG in `18d6f8662`, branch `pilot/TRAIN-2740-REGISTRY`) |
| Follows | the MODE row's security review, finding T2 (`private/review/REVIEW_TENANTS_COMMITTEE_MODE_2740_2026-12-19.md`): the committee photo route was kept, with a server test, for the screen that shows it - this row is that screen |
| Commits | tests first `1f233dfbf`, `f7bee72d3`, `e32d1fd0a`; code `24bce9bb8`; this note and the evidence images `4ccbedff2` |
| Security review | `private/review/REVIEW_COMMITTEE_PHOTOS_PICKER_2750_2026-12-20.md`: `4ccbedff2` APPROVED, with F1 (Low: an object URL could outlive its screen, its tab and the sign-out) and F2 (the security document's sentence) fixed in this branch (owner's answer 2a): tests first `d4684af1a`, code `23f21e230`, this note in the commit after it |
| Status | REVIEW (branch runs below; the release gate is the proof) |
| Migration | None. No server change: the existing committee photo route only |
| Next step | the 2.75 train (with or after the MODE row, which this branch stands on) |

## What changed

* **The conversation** (`frontend/src/resident/committee-mode.ts`, the committee part). A message with a photo has a 4.5 rem thumbnail
  beside it - a button of its own (`data-photo`), never inside the message's own button. A press shows the photo alone, as wide as the
  column, under a bar with its title and a close button that takes the focus; closing (the button or Escape) returns to the same page
  of the same conversation, the same opened message, with the focus on the same thumbnail. The large photo is a screen of the part
  (`data-view="photo"`), drawn in the flow, not an overlay: the page draws its whole root again on every change, and the screen never
  scrolls (the photo's height leaves room for the header, the bar and the tabs).
* **Loading.** A photo is read only while its message is on the screen, once per conversation (kept in a map by photo id). The
  thumbnail says "loading", then shows the picture; a photo that does not load is a tile that offers to try again.
* **The photos live only while their conversation is on the screen** (security review F1, `23f21e230`). One rule at every drawing of
  the tab (`renderCommittee`): the photos belong to the conversation on the screen; any other screen - back to the list, another
  conversation, the committee not-found that closes the seat, an approval withdrawn (the approval screens), offline - revokes every
  object URL at once and empties the map (the large photo and the conversation's pages keep them). `reset()` (another person, a new
  sign-in) revokes too. Leaving the tab: the page's frame tells the drawn section it was left (`registry.ts` `Section.leave(ended)`,
  `app.ts` - another tab, a screen that is not the app; `ended` for a sign-out or a device the gate ended, through one
  `newGeneration()`), and committee mode revokes its photos (`leaveCommittee(false)`) or forgets everything (`leaveCommittee(true)`).
  Coming back reads the photo again.
* **The address** (`photoPath`, exported for the unit spec): the committee photo route of the conversation on the screen,
  `c/inquiries/{inquiry}/photos/{photo}`, built from the conversation's own ids and only from ids of the gate's shape; any other id gives
  no address at all. The resident's own photo route never appears in the part.
* **The picture door** (`frontend/src/resident/api.ts` `image`, `registry.ts` `SectionApi.image`, one line of `app.ts`). An `<img>`
  cannot carry the session header, so the gate client reads the bytes: the same door as `get` (a plain relative gate path, the session
  header, no cookie, `cache: no-store`, no redirect), the bytes of a 2xx answer, the gate's JSON for a refusal. The part makes the object
  URL itself and draws only a `blob:` address it made (`img-src 'self' blob:` is already in the public listener's CSP).
* **A refusal.** A photo's not-found asks for `me` again, as every committee not-found does: a closed seat takes the tab away; while the
  seat is open the conversation stays and the thumbnail offers to try again.
* **Words** (Hebrew and English): enlarge the photo, the photo is loading, the photo did not load - try again, photo from the inquiry,
  the photo attached to the inquiry (the large photo's description), close.
* `frontend/src/resident/dom.ts`: the logo comment says the logo is the one image loaded by address and the committee photo is an object
  URL (no code change).
* `docs/security/TENANTS_RESIDENT_GATE.md` section 15: a paragraph on the photo (the route, the address, the door, the object URLs,
  nothing kept, the 404). After the review (F2) its sentence on the object URLs says exactly when they are revoked, as above, and names
  the unit spec and the evidence that check it.

## Security

* Only the committee photo route, only for the conversation on the screen: the gate already selects the inquiry inside the seat's
  building and addressed to the committee, then the photo through that inquiry
  (`test_a_photo_only_of_a_committee_inquiry_of_the_members_building`, from the MODE row). The page adds that it never builds another
  address: `photoPath` refuses any id of another shape, and the source guards pin one picture door whose path is the one `photoPath`
  built.
* No address of an answer is ever an image's source: the only `src` the part sets is an object URL it made, and only a `blob:` one.
* Nothing of a photo is kept on the phone: no saved data, no local or session storage, no IndexedDB, no Cache API, no data URL; the
  browser cache is bypassed (`no-store`); the object URLs are revoked as above - after the review, on every screen that is not the
  conversation, when the tab is left and at a sign-out (F1).
* The session header, never a cookie, as every committee request; the request has no body.

## Bundle measurements

Measured with zlib gzip per file, as `frontend/tests/unit-resident-2690.spec.ts` does (`npm run build:resident`):

| | base (`8dfdf414e`, measured in the red run) | this row (`24bce9bb8`) | after the review (`23f21e230`) | ceiling |
|---|---|---|---|---|
| entry (script and style, gzip) | 40,817 B | 40,878 B (+61) | 41,009 B (+131) | 43,008 B (42 KiB); headroom 1,999 B |
| committee part (gzip) | 7,264 B | 8,443 B (+1,179) | 8,487 B (+44) | 12,288 B a part, 16,384 B all parts |

The entry gains only the picture door and, after the review, the frame's `leave` (the section registry's call when a tab is left);
the thumbnail, the large photo, the words and the style rules are in the committee part.

## Tests

All runs on the PC through `run_heavy` (Playwright with `--workers=2`), Node 24, from the branch's own files.

**Red first** (19.12, 22:35-22:39, a copy of the tests-only commit `e32d1fd0a`, the code not yet written):
* `npm run build:resident` passed (the base sizes above).
* Unit `tests/unit-resident-committee-photos-2750.spec.ts`: red - the file cannot load: `committee-mode` does not export `photoPath`
  (no test of it ran).
* Evidence `-g "PHOTOS-PHONE"`: 6 failed of 6 (both tests at 360x640, 412x915, 1024x768): no thumbnail (`[data-photo]`) in the
  conversation.

**Green** (19.12 23:45 - 20.12 00:04, `24bce9bb8`):
* eslint on the five changed sources: exit 0; `tsc --noEmit -p tsconfig.tests.json`: exit 0; `npm run build:resident`: passed.
* Unit: 57 passed - `unit-resident-committee-photos-2750.spec.ts` (4), `unit-resident-committee-2740.spec.ts`,
  `unit-resident-2690.spec.ts` with `SW_RESIDENT_BUNDLE` (the residents' page budget and the bundle guards on the built bundle),
  `unit-resident-answers-a-2690.spec.ts`, `unit-resident-payments-2690.spec.ts`.
* Evidence, the whole committee config (`playwright.resident-committee.config.ts`): 21 passed - the MODE row's 5 tests and this row's
  2, each at 360x640, 412x915 and 1024x768. Every committee screen fits the window without scrolling, every control at least 44 px, no
  CSP refusal, no phone number.

Evidence images (new, 12): `docs/design/evidence/TENANTS-COMMITTEE-PHOTOS-PHONE-2750/` - `p1-conversation-photo`,
`p2-photo-enlarged`, `p3-photo-retry-en` (a photo that did not load, English), `p4-photo-enlarged-en`, each `-phone-360`,
`-phone-412` and `-tablet`. The MODE row's images were not rewritten. The pictures are drawn by the browser for the test.

**After the security review (F1/F2)** - on the test server through `slotb` (Playwright `--workers=4`, Node 24, detached checkouts of
the pushed branch; 20.12, 01:47-01:50 UTC):
* Red at the tests-only commit `d4684af1a` (the code of `4ccbedff2`): `npm run build:resident` passed (entry 40,878 B, part 8,443 B).
  New unit file `tests/unit-resident-committee-photos-revoke-2750.spec.ts`: 4 failed, 1 passed - back to the list still held 1 object
  URL; an approval withdrawn still held 1; `leaveCommittee` not exported; the frame's `leave` not in `registry.ts`. Evidence
  `-g "PHOTOS-PHONE"`: 6 failed of 6 - back to the list held 2 object URLs (expected 0); in English, the photo's not-found that took
  the tab away held 1.
* Green at `23f21e230`: eslint on the four changed sources exit 0; `tsc --noEmit -p tsconfig.tests.json` exit 0; build passed (entry
  41,009 B gzip, headroom 1,999 B; committee part 8,487 B). Unit: 62 passed (the new file's 5 with the 57 above). Evidence, the whole
  committee config: 21 passed.
* The review's page mutations, each on green against the new unit file - all killed: FM2 (`reset` does not revoke) 1 failed; FM7 (the
  seat's not-found does not revoke) 1 failed; FM8 (another conversation or the list does not revoke) 3 failed; and mine: an approval
  withdrawn keeps them 1 failed; leaving the tab keeps them 2 failed; a sign-out keeps committee mode's state 1 failed; the frame does
  not tell the tab it was left 1 failed in unit and 6 failed in the photo evidence on a rebuilt bundle.
* The screens did not change (the fix revokes, it draws nothing new): no evidence image was rewritten.

## Not run

* The server's test files were not run in this row: no server code changed. The photo route's own test is the MODE row's
  (`cd smplwise_vms/backend && python -m pytest tests/test_tenants_committee_mode_2740.py -k photo`).
* The test server's entry check and the full release gate (the test server is not for this row; the 2.73 gate runs there).
* A real phone: the evidence runs Chromium at phone sizes with the built bundle and an in-memory gate.

## Merge notes

* This branch stands on `pilot/TENANTS-COMMITTEE-MODE-2740` (`8dfdf414e`); it merges after it or with it.
* `pilot/TENANTS-COMMITTEE-BUILDING-PICKER-2750` stands on this branch's code head and changes this row's source guard of the picture
  door to pin the picked building too.

## Questions (built on the recommendation, first option)

1. A photo's not-found asks for `me` again (as every committee not-found does).
   a. (built) Yes: a closed seat takes the tab away at once; an open seat keeps the conversation and offers to try again.
   b. No: only the tile says it did not load.
2. The large photo.
   a. (built) A screen of the part in the flow, with a close button and Escape, back to the same place.
   b. A pinch-to-zoom viewer (a later row; the screen does not scroll today).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-PHOTOS-PHONE-2750`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-PHOTOS-PHONE-2750 (from TENANTS-COMMITTEE-MODE-2740 8dfdf414e), tests
  first 1f233dfbf/f7bee72d3/e32d1fd0a, code 24bce9bb8; PC through run_heavy: red at e32d1fd0a - unit file does not load (no photoPath),
  evidence 6 failed of 6; green at 24bce9bb8 - eslint and tsc clean, build passed, unit 57 passed, evidence 21 passed at 360x640,
  412x915 and 1024x768 (--workers=2). Security review APPROVED; F1/F2 fixed: tests first d4684af1a, code 23f21e230; test server through
  slotb: red unit 4 failed of 5, evidence 6 failed of 6; green eslint and tsc clean, unit 62 passed, evidence 21 passed (--workers=4);
  the review's mutations FM2/FM7/FM8 and 4 more killed. Bundle: entry 41,009 B gzip of 43,008 (headroom 1,999), committee part 8,487 B
  gzip. No server change, no migration. Change note docs/changes/TENANTS-COMMITTEE-PHOTOS-PHONE-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-PHOTOS-PHONE-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `23f21e230`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-PHOTOS-PHONE-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-PHOTOS-PHONE-2750/"]`
* test files: `frontend/tests/unit-resident-committee-photos-2750.spec.ts`, `frontend/tests/unit-resident-committee-photos-revoke-2750.spec.ts`,
  `frontend/tests/evidence-resident-committee-2740.spec.ts`
  (the describe `TENANTS-COMMITTEE-PHOTOS-PHONE-2750`; config `frontend/playwright.resident-committee.config.ts`), and the bundle test
  in `frontend/tests/unit-resident-2690.spec.ts`; the server's photo route: `test_a_photo_only_of_a_committee_inquiry_of_the_members_building`
  in `smplwise_vms/backend/tests/test_tenants_committee_mode_2740.py`
