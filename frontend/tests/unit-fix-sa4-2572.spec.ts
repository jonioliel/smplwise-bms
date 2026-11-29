import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// FIX-SA4-2572 (fourth deep review SA4-07 items 5 and 7): source guards (node only, no browser) for two screens whose failure paths the
// demo never draws.
//   item 5 - camera health: a failed manual registration writes the dialog's own error (not the page's `error` behind the modal), and
//            saving an empty alias sends it (the alias is cleared) instead of sending nothing.
//   item 7 - building presence: "no permission" is recognised by the answer's status (ApiError 403), never by the words of the message
//            (an English refusal has no "אין הרשאה" in it).
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-sa4-2572.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/screens');
const read = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8');
const body = (src: string, method: string) => {
  const start = src.indexOf(`private async ${method}(`);
  expect(start, method).toBeGreaterThan(0);
  const next = src.indexOf('\n  private ', start + 10);
  return src.slice(start, next > 0 ? next : undefined);
};

test('item 5: the manual registration error belongs to its dialog', () => {
  const src = read('system-devices.ts');
  const register = body(src, 'register');
  expect(register).toContain('this.dialogError = describeError(err)');
  expect(register).not.toContain('this.error = describeError(err)');
  expect(src).toMatch(/\$\{this\.dialogError \? html`<div class="err" role="alert" data-cam-register-error>/);
});

test('item 5: an empty alias is sent, so it can be cleared', () => {
  const save = body(read('system-devices.ts'), 'saveAlias');
  expect(save).not.toMatch(/alias:\s*this\.alias\.trim\(\)\s*\|\|\s*undefined/);
  expect(save).toMatch(/updateCamera\(id, \{ alias \}\)/);
});

test('item 7: building presence knows a refusal by its status, not its text', () => {
  const load = body(read('system-building-presence.ts'), 'load');
  expect(load).not.toMatch(/403\|אין הרשאה/);
  expect(load).toContain('err instanceof ApiError && err.status === 403');
});
