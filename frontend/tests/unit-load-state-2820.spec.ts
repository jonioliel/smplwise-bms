import { expect, test } from '@playwright/test';
import { LOADING, readLoad, shownOf, valueOf } from '../src/components/load-state-logic';

// LOAD-FAILED-2820: the three ends of a read (components/load-state-logic.ts). "Empty" is said only after a read that came.
//   npx playwright test -c playwright.unit.config.ts tests/unit-load-state-2820.spec.ts --workers=1

const fails = () => Promise.reject(new Error('no answer'));

test('a read that failed is not an empty one', async () => {
  expect(shownOf(await readLoad<string[]>(fails))).toBe('failed');
  expect(shownOf(await readLoad(() => Promise.resolve([] as string[])))).toBe('empty');
  expect(shownOf(await readLoad(() => Promise.resolve(['a'])))).toBe('ready');
  expect(shownOf(LOADING)).toBe('loading');
});

test('a failed read keeps what came before, through a second failure too', async () => {
  const first = await readLoad(() => Promise.resolve(['a']));
  const second = await readLoad<string[]>(fails, first);
  const third = await readLoad<string[]>(fails, second);
  expect(valueOf(third)).toEqual(['a']);
  expect(shownOf(third)).toBe('stale');
  expect(shownOf(await readLoad(() => Promise.resolve([] as string[]), third))).toBe('empty');
});

test('an empty list that came before a failure is not told as empty now', async () => {
  const first = await readLoad(() => Promise.resolve([] as string[]));
  expect(shownOf(await readLoad<string[]>(fails, first))).toBe('failed');
});

test('a value that is not a list says itself when it holds nothing', async () => {
  const page = await readLoad(() => Promise.resolve({ items: [] as string[], total: 0 }));
  expect(shownOf(page)).toBe('ready');
  expect(shownOf(page, (p) => p.total === 0)).toBe('empty');
});
