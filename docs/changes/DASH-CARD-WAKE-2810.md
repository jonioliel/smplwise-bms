# DASH-CARD-WAKE-2810 - the dashboard card after the device slept (release 2.81, bridge 0.10.13)

Branch `pilot/DASH-CARD-WAKE-2810`, on top of `pilot/HA-2701-READY-2810` at `c5b7e0233`. No migration, no setting, no route, no Python
behaviour change.

## The fault, reproduced

The Lovelace card `custom:smplwise-card` shows an Arx screen inside a Home Assistant dashboard. The Supervisor ends an ingress session 15
minutes after its last use, and the card renewed it on a four-minute timer only. A sleeping phone runs no timer. In the card test, with a
clock of its own and a session that expires the same way, 20 minutes of sleep on the 0.10.12 card gave:

- after the return, every request of the page inside the frame is refused for up to four more minutes;
- a frame that loads itself in that time shows the refusal of the Supervisor, and still shows it two hours later;
- a dashboard view opened while the connection is still down turns into an error text with an English reason, and stays.

It was reproduced in the card test, not on a real phone.

## What changed (`www/smplwise-card.js`)

- The session is checked at once when the page is visible again, when the network is back and when Home Assistant's own connection is back.
- A session that ended is replaced and the view opens again, at the view of the card's configuration: what the page inside asked meanwhile
  was refused. A place the person had reached inside the frame is not kept. A session that is still good changes nothing on the screen.
- A frame that shows the Supervisor's refusal gets one fresh session per keep-alive period (four minutes). If it is refused again the card
  waits for the next check or return.
- A lost connection is not taken for an ended session.
- Once the view was open, a failure reads "אין חיבור כרגע. התצוגה תחזור לבד." and the card keeps trying. The first opening still names the
  reason, because whoever installs the card needs it.
- A card that left the dashboard listens to nothing.

## Bridge version

0.10.13. The card file is part of the bridge, so its content and its digest change; the version also moves the dashboard resource address
(`?v=`), without which a browser may keep the old file.

| Case | What happens |
|---|---|
| New add-on, Home Assistant not restarted yet | The add-on copies the bridge at its start and the new card file is served from disk. The running bridge code is 0.10.12 and behaves the same. Arx shows that a restart is waiting (a warning, nothing is blocked). A browser may show the old card until the restart |
| New add-on, a bridge that is not copied (manual WisKey owner profile, or no access to the configuration folder) | The old card keeps working with the old fault. Nothing in the add-on needs 0.10.13 |
| Older add-on with bridge 0.10.13 (a rollback) | The older add-on copies its own bridge back at its start. Where it does not copy, the new card works: it uses only Home Assistant's commands and the same page addresses |

One Home Assistant restart is recommended after the update; the upgrade to 2027.1 is one.

## The other pages opened from the dashboard

- The five views of the card (camera, map, events, health, wall) go through the same code: all are fixed and tested.
- The Arx panel in the sidebar is opened by Home Assistant, not by this card. Home Assistant renews it when the page is visible, and from
  2027.1 also after a reconnect ([frontend#57070](https://github.com/home-assistant/frontend/pull/57070)). Not changed here.
- The WisKey panel and the notice board preview do not open an ingress session of their own. Not the same fault, not changed.

## Tests

Run on the workstation:

| Check | Card 0.10.12 (before) | Card 0.10.13 (after) |
|---|---|---|
| `node lovelace_card_behaviour.cjs`, 26 cases, 9 of them new | 17 passed, 9 failed | 26 passed |
| `pytest tests/test_lovelace_card.py` (runs the script above and checks the wiring) | not run | 6 passed |
| `unit-dash-card-wake-2810.spec.ts` in Chromium, no app server, `playwright.unit.config.ts` | 7 failed | 7 passed |

The two copies of the bridge are identical (`diff -r`). Pictures of the message at 1440, 1024 and 390 are in
`docs/design/evidence/DASH-CARD-WAKE-2810/`.

NOT_RUN yet:

- the other 19 backend test files whose pinned bridge version moved to 0.10.13: `pytest -q` on the files of `git show --stat 135fb0b4b`;
- types and lint of the new spec: `npm run typecheck` and `npx eslint tests/unit-dash-card-wake-2810.spec.ts`;
- a real phone, and a real Home Assistant.

## Rollback

Revert the commits, or install the previous add-on: it copies its own bridge back. Nothing is stored.

## Registry lines for the lead (management/*.json not edited)

- task `DASH-CARD-WAKE-2810`: REVIEW, release 2.81, module bridge.
- test catalogue `AT-DASH-CARD-WAKE-2810`: `smplwise_vms/backend/tests/lovelace_card_behaviour.cjs` (run by `test_lovelace_card.py`, 9 new
  cases) and `frontend/tests/unit-dash-card-wake-2810.spec.ts` (7 cases).
- release notes 2.81: the bridge moves to 0.10.13; one Home Assistant restart is recommended.
