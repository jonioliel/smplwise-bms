# RESIDENT-SAME-PERSON-2780 - the residents' page: a request and its answer belong to one person

## State and next step

| | |
|---|---|
| Branch | `pilot/RESIDENT-SAME-PERSON-2780`, from `v2.76.0` `1c6492407` |
| Commits | tests first `9a9b70f5c` (red on the base); code `17b92a492`; words `1b61f94c7`; the spec's corrections `78470d5a9`, `fede3b2aa`; this note, the pictures and the rule in `docs/security` in the commit that adds them |
| Status | built and green: the row's spec, every unit spec of the residents' page, the pictures of the page. REVIEW proposed (section "Registry lines") |
| Design | one new full-screen state, `changed`, in the page's existing message pattern (no new style, no motion); pictures: `docs/design/evidence/RESIDENT-SAME-PERSON-2780/` |
| Data | no migration, no gate or server change |
| Next step | the 2.77 train merges it; the owner may answer the questions below |

## The rules

1. **A request goes only with a session of the device it was made for.** Every request names its device; the check is made before every
   sending, so also before the repeat after a renewed session. When the session is another device's by now, nothing is sent: the answer
   is `person_changed` and the page says that there was a new sign-in here.
2. **An answer reaches only the person it was asked for.** After the person on the page changed it is dropped: not drawn, not kept in
   memory, not saved.
3. **What the browser keeps names its device.** It is read, changed and sent only for that device; another person starts with none of it.

## What changed

* **`frontend/src/resident/api.ts`** - `GateClient.authed` is the one place that sends with a session, and it holds rule 1. The device a
  request is for is the one its caller draws for (`get`, `send`, `image` and `signout` take it as an optional last value), else the one
  the gate named last; it is taken before anything is waited for. The session carries the device of the gate's `session` answer. The
  residents' app hands the page a session without its device: `me` names it first (once for a session, shared by the requests that wait).
  `me` itself is the question who is here, so it answers for whoever is. A sign-out ends its own device and no other.
* **`app.ts`** - the sections have one door to the gate (`ask` in `sectionCtx`): it names the device the page is drawn for; once the
  person is gone it neither sends nor answers. `personChanged` takes the person off the page and shows the new screen; its one button
  starts the page again as whoever is signed in now. Every answer the frame itself waits for is checked against the page's generation
  before it is used (three had no check). A sign-out the gate has not heard yet is remembered with its device. The saved record is
  forgotten, changed or read only when it is this page's person's; a new pairing starts with nothing that was saved before.
* **`store.ts`** - two fields: `who`, the device the saved person and parts are of (a record from an earlier version: the saved
  person's), and `signoutOf`, the device of a sign-out not told yet. A saved person of another device starts with no parts.
* **`section-inquiries.ts`, `section-payments.ts`** - their state belongs to the page's generation and the device (it was the device
  only), every answer asks `live(ctx)` first, and the reset covers all of it (the sending flag and the retry timer, the "I paid" note).
* **`text.ts`, `lang-ar.ts`, `lang-ru.ts`** - three words of the new screen in Hebrew, English, Arabic and Russian. The Arabic and the
  Russian are preliminary like the rest of their packs (no native speaker has read them).
* **`docs/security/TENANTS_RESIDENT_GATE.md`** section 1 - the rule, for later rows.

### Every other call of the page

| Where | Rule 1 | Rule 2 |
|---|---|---|
| Home (cards), settings, privacy | through the door | checked by the door; settings and privacy also by their own generation check (as before) |
| Messages (feed, home card) | through the door | through the door; kept by generation and device (as before) |
| Inquiries, payments | through the door | through the door, and by themselves (new) |
| Committee mode, schedules, photos | through the door | through the door, and by their own epoch (as before) |
| The frame: `me`, the building's face, the code, the pairing, the session, the sign-out | `me` asks who is here; the sign-out names its device; the others are asked before anybody is signed in | the generation, after every wait |
| The download page | public requests without a session | no person |

## The new screen

"Someone signed in here again" / "There was a new sign-in here after this page was opened. Anything from this page that was not sent
yet will not be sent." / "Continue". The words stay true when a write had left and only the reading after it was refused. It shows nobody's data, takes the focus on its title (a screen reader hears it at once) and has one button.
The words fit both a second person and the same person who signed in again.

## Tests

`frontend/tests/unit-resident-same-person-2780.spec.ts`:

* the gate client: every method that speaks for the person, with a refused session and with one that ran out; the same device renewed is
  sent again once with the same request id; requests that wait together; a session without its device; the sign-out;
* the real frame with the real client: a write, a read, an inquiry that waits on the phone, a sign-out, a sign-out made offline, a new
  pairing, every tab at once with late answers, the saved record of another tab;
* inquiries and payments by themselves, without a frame that helps them;
* **the general guard**: a new method of the client that is not in the spec's table, a second place that sends with a session, a new
  door of a section, a request of the frame without the generation check, a section that reaches the network by itself, or a section
  that keeps state beside its requests without the generation - each fails until it follows the rules.

`frontend/tests/evidence-resident-same-person-2780.spec.ts` (`playwright.resident-same-person.config.ts`) - the built page at 360 x 640,
1024 x 768 and 1440 x 900 in the four languages: nothing sent, the screen, its focus, no scrolling, nobody's data, and the way on.

Two neighbour specs pinned the exact text of the old pass-through line (`unit-resident-committee-photos-2750`,
`unit-resident-committee-picker-2750`); they pin the new line, with the picked building passed as before and the device beside it.

**Runs.** "Server" is the test server (its queue, 4 workers), "PC" the workstation (one worker).

| Run | Where | Result |
|---|---|---|
| the row's spec, first version, on the base code (`9a9b70f5c`) | PC | **35 failed**, 13 passed, by assertion; one of them (every tab at once) failed on the spec's own mistake, corrected since |
| the row's spec, final (`fede3b2aa`), on the base code `v2.76.0` | server | **38 failed**, 14 passed |
| the row's spec, final, on this branch | server | **52 passed** |
| every unit spec of the residents' page: `unit-resident*`, `unit-tenants-inbox-2690`, `unit-tenants-messages-2690`, `unit-tenants-multi-unit-2700`, with the built bundle | server | **215 passed** |
| tsc (`tsconfig.json`) | PC at `17b92a492`; server on the final source | passed |
| eslint: `src/resident`, the row's specs, the two neighbours changed | server | passed |
| build (`vite.resident.config.ts`) and the entry's size | PC and server | 44,672 B gzip (js 41,029 + css 3,643) of 45,056: 384 B are left (base 43,935) |
| the row's pictures, 3 sizes x 4 languages | PC and server | **12 passed**, each |
| the neighbours' pictures: frame redraw / languages / inquiries tab / the residents' page | server | 12 / 18 / 12 / 60 passed |
| committee mode's pictures: the mode / its redraw / the schedules / the picked building | server | 39 / 6 / 27 / 12 passed |

**Mutations** (server, each alone, the final spec, on a green start). **28 of 28 caught:** the comparison before sending, whom a request
is for, a session without a device, the sign-out of another device (`api.ts`, M1-M4); the door's device, its two checks, the screen, the
saved record's owner, the sign-out's device, the first screen, `me` over another person's record, a new pairing, a part read, an old
page's sign-out, a door around the door (`app.ts`, M5-M12, M22-M25, M27); the parts and an older record (`store.ts`, M13, M26); each check
and the reset of inquiries and payments (M14-M21); a new method outside the table (M28). A first round ran while one case of the
spec still failed by itself, so it proved nothing for M10 and was run again.

**NOT_RUN**: the full `npm run typecheck` (it adds the specs and the scripts) and `npm run lint`; the release gate; a real phone with the
residents' app.

## Known limits

* **The residents' app** renews a session without naming its device, so the page asks `me` once more for every renewed session (about
  once in 15 minutes of use). Question 1.
* **An answer already on its way** when the person changes was accepted by the gate for the person who asked; the page only drops what
  it says. A write of that kind is stored once, for its own person.

## Questions (built as recommended; the owner may change them)

1. **The app and the session's device.** a) **As built**: the page asks the gate once more for a renewed session. (recommended)
   b) The app hands the page the device with the session, in its next version: one request less.
2. **After a new sign-in.** a) **As built**: a screen that says so, and one press to go on. (recommended) b) Go on at once as the new
   person, with a line on home.

## Registry lines (management/*.json not edited)

`management/tasks.json`, row `RESIDENT-SAME-PERSON-2780`:

* `status`: `REVIEW`
* `branch`: `pilot/RESIDENT-SAME-PERSON-2780`, base `v2.76.0` `1c6492407`
* `evidence` (one line): `2026-12-22: branch pilot/RESIDENT-SAME-PERSON-2780 from v2.76.0; tests first 9a9b70f5c (final spec on the
  base: 38 of 52 failed), code 17b92a492; server: the row's spec 52 passed, every unit spec of the residents' page 215 passed, the row's
  pictures 12 and the neighbours' 186 passed, mutations 28 of 28 caught; entry 44,672 of 45,056 B. Not run: the full typecheck and
  lint, the release gate. docs/changes/RESIDENT-SAME-PERSON-2780.md`

`management/test_catalog.json`, row `AT-RESIDENT-SAME-PERSON-2780-1` (new): a request of the residents' page goes only with a session of
the device it was made for, its answer reaches only the person it was asked for, and a new request without the two rules fails the spec.

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `17b92a492` (code; the final spec at `fede3b2aa`)
* `evidence`: `["docs/changes/RESIDENT-SAME-PERSON-2780.md", "docs/design/evidence/RESIDENT-SAME-PERSON-2780/"]`
* test files: `frontend/tests/unit-resident-same-person-2780.spec.ts`, `frontend/tests/evidence-resident-same-person-2780.spec.ts`
  (config `frontend/playwright.resident-same-person.config.ts`; it needs the built page, `npm run build:resident`)
