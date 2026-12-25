import { expect, test } from '@playwright/test';
import { askOnce } from '../src/api/ask-once';
import { ApiError } from '../src/api/client';

// ONCE-REST-2830: which presses carry the id of the one before (node only).
//   npx playwright test -c playwright.unit.config.ts tests/unit-once-rest-2830.spec.ts

const answer = (status: number, code = 'x') => new ApiError(status, { code, user_message: '', retryable: false, correlation_id: '', details: {} });

/** The ids that went out, press by press; `ends[i]` is how press i ended (null: answered). */
async function ids(ends: unknown[], bodies: { note: string }[] = []): Promise<string[]> {
  const out: string[] = [];
  const press = askOnce((body: { note: string; request_id: string }) => {
    out.push(body.request_id);
    const end = ends[out.length - 1];
    return end ? Promise.reject(end) : Promise.resolve('done');
  });
  for (let i = 0; i < ends.length; i++) await press(bodies[i] ?? { note: 'a' }).catch(() => undefined);
  return out;
}

test('no answer: the next press is the same request', async () => {
  for (const lost of [new TypeError('Failed to fetch'), answer(502), answer(504)]) {
    const [a, b, c] = await ids([lost, null, null]);
    expect(b, String(lost)).toBe(a);
    expect(c, 'answered: a new press is a new request').not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9-]{16,64}$/);
  }
});

test('still running: the same request is asked about until its answer comes', async () => {
  const out: string[] = [];
  const press = askOnce((body: { request_id: string }) => (out.push(body.request_id) < 4 ? Promise.reject(answer(409, 'backup_running')) : Promise.resolve('done')), 0);
  expect(await press({})).toBe('done');
  expect(out).toHaveLength(4);
  expect(new Set(out).size).toBe(1);
});

test('a refusal is an answer, and a changed request is another one', async () => {
  const [a, b] = await ids([answer(422), null]);
  expect(b).not.toBe(a);
  const [c, d] = await ids([new TypeError('Failed to fetch'), null], [{ note: 'a' }, { note: 'b' }]);
  expect(d).not.toBe(c);
});
