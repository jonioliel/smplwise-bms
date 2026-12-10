import { test, expect } from '@playwright/test';
import { UpdateFlag } from '../src/pwa/update-flag';
import { onLayersChange, pushLayer, removeLayer, syncLayer, topLayer } from '../src/components/modal-stack';

// XBROWSER-FIX-2620 (cross-browser run of 2.61.0, finding D2): the update card's flag for a waiting service worker (src/pwa/update-flag.ts).
// Firefox, at a page's FIRST install, showed a waiting worker and a controller together for a moment; the old rule ("a waiting worker and a
// controller") latched and a fresh load showed "גרסה חדשה של Arx זמינה".
// The last test: the modal stack's change watch that the install cards (arx-pwa-hints, finding D1) use to step aside. Node-only:
//   npx playwright test -c playwright.unit.config.ts tests/unit-xbrowser-fix-2620.spec.ts

const A = { id: 'a' };
const B = { id: 'b' };

test('a fresh install never raises the flag: the page loaded uncontrolled, even when the waiting worker and the controller show together', () => {
  const f = new UpdateFlag(false);
  expect(f.look({ controller: null, waiting: A, active: null })).toBe(false);
  expect(f.look({ controller: A, waiting: A, active: null }), 'the Firefox moment: waiting + controller').toBe(false);
  expect(f.look({ controller: A, waiting: A, active: A })).toBe(false);
  expect(f.raised).toBe(false);
  // the take-over with nothing waiting: still nothing
  expect(f.controllerChanged({ controller: A, waiting: null, active: A })).toBe(false);
  expect(f.raised).toBe(false);
});

test('a real release raises it: a page controlled at load, a new worker waiting behind the active one', () => {
  const f = new UpdateFlag(true);
  expect(f.look({ controller: A, waiting: null, active: A })).toBe(false);
  expect(f.look({ controller: A, waiting: B, active: A })).toBe(true);
  expect(f.raised).toBe(true);
  expect(f.look({ controller: A, waiting: B, active: A }), 'raised once').toBe(false);
});

test('the waiting worker must differ from the active one, and a controller must be there', () => {
  const f = new UpdateFlag(true);
  expect(f.look({ controller: A, waiting: A, active: A })).toBe(false);
  expect(f.look({ controller: null, waiting: B, active: A })).toBe(false);
  expect(f.raised).toBe(false);
});

test('after the first install settled (a take-over with nothing waiting), a later release is flagged on the same page', () => {
  const f = new UpdateFlag(false);
  expect(f.look({ controller: A, waiting: A, active: null })).toBe(false);
  // a take-over while something still waits does not settle the page
  expect(f.controllerChanged({ controller: A, waiting: A, active: A })).toBe(false);
  expect(f.look({ controller: A, waiting: B, active: A }), 'not settled yet').toBe(false);
  expect(f.controllerChanged({ controller: A, waiting: null, active: A })).toBe(false);
  expect(f.look({ controller: A, waiting: B, active: A })).toBe(true);
});

test('a page controlled at load keeps its card on a take-over: another tab applied the release, this page still runs the old bundle', () => {
  const f = new UpdateFlag(true);
  expect(f.look({ controller: A, waiting: B, active: A })).toBe(true);
  expect(f.controllerChanged({ controller: B, waiting: null, active: B })).toBe(false);
  expect(f.raised).toBe(true);
});

test('the modal stack says when a layer opens or closes (and only then); a watcher that throws stops nobody', () => {
  const seen: (object | null)[] = [];
  const stopBad = onLayersChange(() => {
    throw new Error('a faulty watcher');
  });
  const stop = onLayersChange(() => seen.push(topLayer()));
  const sheet = { isConnected: true };
  const menu = { isConnected: true };
  pushLayer(sheet);
  syncLayer(menu, true);
  syncLayer(menu, true); // said again after a render: no change, no call
  syncLayer(menu, false);
  removeLayer(menu); // not in the stack any more: no call
  removeLayer(sheet);
  expect(seen).toEqual([sheet, menu, sheet, null]);
  stop();
  stopBad();
  pushLayer(sheet);
  removeLayer(sheet);
  expect(seen.length, 'stopped').toBe(4);
});
