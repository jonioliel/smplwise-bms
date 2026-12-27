import { expect, test } from '@playwright/test';
import { boardPrefs, saveBoardPrefs, tableApi, type BoardPrefs } from '../src/api/tickets-table';

// LOAD-FAILED-2820: the stored layout of the tickets table is written as one object, so a change is stored only over an object that was read.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tickets-prefs-2820.spec.ts --workers=1

test.describe.configure({ mode: 'serial' });

let stored: BoardPrefs = { view: 'table', limit: 25 };
let broken = true;
const writes: BoardPrefs[] = [];

test('not read: nothing is written, the change waits and goes with the next save; two saves in a row keep both', async () => {
  const api = tableApi();
  api.prefs = () => (broken ? Promise.reject(new Error('no answer')) : Promise.resolve({ ...stored }));
  api.savePrefs = (p) => { writes.push({ ...p }); stored = { ...p }; return Promise.resolve({ ...p }); };

  expect(await boardPrefs()).toEqual({});
  await saveBoardPrefs({ density: 'compact' });
  expect(writes).toEqual([]);
  expect(await boardPrefs()).toEqual({ density: 'compact' });

  broken = false;
  await Promise.all([saveBoardPrefs({ limit: 50 }), saveBoardPrefs({ view: 'cards' })]);
  expect(stored).toEqual({ view: 'cards', limit: 50, density: 'compact' });

  await saveBoardPrefs({ density: undefined });
  expect(stored).toEqual({ view: 'cards', limit: 50 });
  expect(await boardPrefs()).toEqual(stored);
});
