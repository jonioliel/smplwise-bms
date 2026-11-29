import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKLIST, checklistFromServer, checklistToServer, toggleItem } from '../src/access-control/parity-logic';

// FIX-SA5-2573 / SA5-07 item 4: the side-by-side checklist is kept on the server - the screen turns the server's ticks
// ({screen: {item: {by_name, at}}}) into its state and its state into the PUT body ({screen: [item, ...]}).

test('the server ticks become the checklist state - known screens and items only', () => {
  const at = { by_name: 'דנה', at: '2026-11-03T08:00:00Z' };
  const state = checklistFromServer({ people: { item_sample_person: at, item_unknown: at }, nowhere: { item_x: at } });
  expect(state).toEqual({ people: { item_sample_person: true } });
  expect(checklistFromServer(undefined)).toEqual({});
  expect(checklistFromServer(null)).toEqual({});
});

test('the state becomes the PUT body, and the round trip keeps every tick', () => {
  let s = toggleItem({}, 'people', 'item_sample_person');
  s = toggleItem(s, 'overview', 'item_ringing');
  s = toggleItem(s, 'overview', 'item_stations_count');
  expect(checklistToServer(s)).toEqual({ people: ['item_sample_person'], overview: ['item_ringing', 'item_stations_count'] });
  expect(checklistToServer({})).toEqual({});
  const all = Object.fromEntries(CHECKLIST.map((c) => [c.screen, Object.fromEntries(c.items.map((i) => [i, { by_name: 'x', at: 'y' }]))]));
  const back = checklistFromServer(all);
  expect(Object.values(checklistToServer(back)).flat()).toHaveLength(CHECKLIST.reduce((n, c) => n + c.items.length, 0));
});

// FIX-SA5-2573 / SA5-07 items 2 and 3 - source guards (the visible difference needs a failing request in the middle of a session):
// a refusal is recognised by its status, never by the text of the message (in English the text differs); an old error never stays next
// to a later "saved".
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const body = (file: string, method: string): string => {
  const text = readFileSync(path.join(SRC, file), 'utf8');
  const at = text.indexOf(`  private async ${method}(`);
  expect(at, `${file}: ${method}`).toBeGreaterThan(-1);
  return text.slice(at, text.indexOf('\n  }\n', at));
};

test('the presence settings know "no permission" by the status, not by the message text', () => {
  const text = readFileSync(path.join(SRC, 'screens', 'system-presence.ts'), 'utf8');
  expect(text).not.toMatch(/\/403\|אין הרשאה\//);
  expect(text).toContain('err instanceof ApiError && err.status === 403');
});

test('every write of the multimedia settings clears the old error first', () => {
  for (const m of ['approveAll', 'link', 'saveRemote']) expect(body('screens/system-multimedia.ts', m), m).toContain("this.error = ''");
});
