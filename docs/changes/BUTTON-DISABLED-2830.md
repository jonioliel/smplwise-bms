# BUTTON-DISABLED-2830 - a button that is off takes no press, and a physical action does not depend on the button alone

2.83 row. Branch `local/BUTTON-DISABLED-2830`, base `31eaa88525`. Merged in `1167188b96`.

## 1. Why

A screen listens for the press on `<sw-button>`, the element. The native button is drawn inside it and is what `disabled` turns off. Where a
layout stretches the element (the save row of the settings forms on a phone: `.foot sw-button[variant='primary']` in `styles/settings.ts`), the
drawn button stays as wide as its label. A press on the empty part reached the screen's listener although the button was off: a form that
waited for an answer was saved and closed.

Two physical actions left the screen this way, because neither the function behind the button nor the server stopped them:

- Arming, on a phone, for a person who arms without a code: while a command was on its way, while the state on the screen was not current, or
  while the panel was in that mode already. (A panel that is not available was refused by the server.)
- The one-click emergency announcement, at every width: a second press while the first was being sent said it twice.

## 2. The change

`components/sw-button.ts`: while it is off, the element stops a `click` before any listener of the screen hears it, and nothing around the
element hears it either, as with a native button that is off. This holds for a press on the empty part, on the content, and for `click()` from
the code.

- `pointer-events` did not change: the element still takes the press, so nothing under it is pressed instead.
- Hover and focus events pass as before.
- Keyboard and screen reader: the native button, as before.
- `type="submit"`: as before; nothing is sent while the button is off.
- A press beside a button that is ON still counts as a press on it, as before.
- Nothing is drawn differently.

The second layer, in the functions, with exactly the conditions of their buttons:

- `screens/security-alarm.ts`: `modeOff()` holds the condition once. The arm and disarm buttons are drawn by it and `start()` asks it again.
  `send()` does nothing while another command is on its way, also when the press is Enter in the keypad.
- `screens/devices-announce.ts`: `emergency()` does nothing while the screen is busy.

While the button is on, arming and the emergency announcement leave as before.

## 3. What the screens did about it

The saves that LOST-EDITS-REST-2830 stopped by themselves (off-box target, messaging accounts, remote, announcement templates, ticket
category, presence, insights and home interface) keep their check: it also stops a second press that comes before the button is drawn as off.
Only the comment in `sw-offbox-backup.ts` changed.

## 4. Tests

`tests/unit-button-disabled-2830.spec.ts`: the element alone, pressed by finger on a phone and by mouse on a desk.
`tests/unit-physical-press-2830.spec.ts`: the real alarm and announcement screens on a mocked page. Arming on a phone while the button is off
for each reason, the emergency announcement while it is being sent (phone and desk), and one command while the button is on. A press beside the
button, a press on its label and a call of the screen's own function are separate cases.

Run on the PC on 2026-12-28, before the commit, on the same content:

| Code | Result |
| --- | --- |
| This change | 31 passed |
| The element changed, the two screens as before (second file only) | 13 passed, 6 failed: the six calls of the function |
| Before the change | 12 passed, 19 failed |

- Before the change a press on the label of a button that was off did nothing; only a press beside it, or a call from the code, got through.
- In the two "function" cases of the announcement the old code fails by the time limit: the second announcement was sent and the page waits for
  its answer.
- `tsconfig.json`, `tsconfig.tests.json` and eslint on the changed files: passed. `lint_spec_waits.py --new-since ca6a901159`: 0 findings.
- The other unit specs that name the two screens: 83 passed, 4 skipped.
- NOT_RUN: the browser specs (evidence, layout, pixel), and nothing was tried on a real panel or speaker.
