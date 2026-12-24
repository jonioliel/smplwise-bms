import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { leftText, sup } from '../src/i18n/support-window';
import { en } from '../src/i18n/lang/en/i18n/support-window';
import { Countdown, supportLinkText } from '../src/api/support-window';
import { welcomeToken, welcomeUser } from '../src/arx/local-auth';
import { leavesNoGlobals } from './helpers/page-globals';

// SUPPORT-WINDOW-2670: the pure parts of the support window's screens.
//   npx playwright test -c playwright.unit.config.ts tests/unit-support-window-2670.spec.ts

const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789_-ABC';

test('the time left is never rounded up', () => {
  expect(leftText(7 * 86400, 'en')).toBe('7 days');
  expect(leftText(7 * 86400 - 1, 'en')).toBe('6 days 23 h');
  expect(leftText(86400, 'en')).toBe('1 day');
  expect(leftText(86399, 'en')).toBe('23:59 h');
  expect(leftText(7199, 'en')).toBe('1:59 h');
  expect(leftText(3600, 'en')).toBe('1:00 h');
  expect(leftText(3599, 'en')).toBe('59 minutes');
  expect(leftText(119, 'en')).toBe('1 minute');
  expect(leftText(59, 'en')).toBe('less than a minute');
  expect(leftText(-5, 'en')).toBe('less than a minute');
  expect(leftText(86400 + 7200, 'he')).toBe('יום ושעתיים'); // two hours in the count form (TEXTS-FLAKES-2660's fill)
});

test('every Hebrew text has an English one, with the same places to fill', () => {
  const places = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  for (const [key, text] of Object.entries(en)) {
    const he = sup(key as Parameters<typeof sup>[0], {}, 'he');
    expect(places(text), key).toBe(places(he));
    expect(text, key).not.toMatch(/[֐-׿]/);
  }
});

test('the link carries the user name in its fragment and is still read as a welcome link', () => {
  const link = { path: `/arx/#/welcome?t=${TOKEN}`, url: `https://site.example/arx/#/welcome?t=${TOKEN}`, expires_at: '2026-12-14T20:00:00Z' };
  const text = supportLinkText(link, 'installer-ab12');
  expect(new URL(text).search).toBe(''); // nothing for a server or its log
  const hash = new URL(text).hash;
  expect(welcomeToken(hash)).toBe(TOKEN);
  expect(welcomeUser(hash)).toBe('installer-ab12');
  expect(supportLinkText({ ...link, url: null }, 'installer-ab12')).toBe(`/arx/#/welcome?t=${TOKEN}&u=installer-ab12`);
});

test('a user name in a link is a plain name or nothing', () => {
  expect(welcomeUser(`#/welcome?t=${TOKEN}`)).toBe('');
  expect(welcomeUser(`#/welcome?t=${TOKEN}&u=<img>`)).toBe('');
  expect(welcomeUser(`#/welcome?t=${TOKEN}&u=${'a'.repeat(65)}`)).toBe('');
  expect(welcomeUser('#/system/access?u=installer-ab12')).toBe('');
});

test('the countdown follows the steady clock, not the wall clock', () => {
  const real = Date.now;
  const c = new Countdown();
  c.set(100);
  Date.now = () => real() - 86_400_000;
  try {
    expect(c.seconds).toBeLessThanOrEqual(100);
    expect(c.seconds).toBeGreaterThan(95);
  } finally {
    Date.now = real;
  }
  c.set(0);
  expect(c.seconds).toBe(0);
});

test('the remote channel reads the personal language only after the sign-in, and the support page never does', () => {
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const code = (s: string) => s.replace(/^\s*\/\/.*$/gm, '');
  // main.ts: the early read runs on the local channel only (on /arx/ it would be a refused request of the installer)
  expect(code(src('main.ts'))).toMatch(/if \(REMOTE\) void import\('\.\/arx\/boot'\)\.then\(\(m\) => m\.bootRemote\(\)\);\s*else void syncUiLang\(\);/);
  // boot.ts: the support page is mounted before the application's own start-up (and its language read) would run
  const boot = code(src('arx/boot.ts'));
  const start = boot.slice(boot.indexOf('async function startApp'), boot.indexOf('function showLogin'));
  expect(start.indexOf('startSupport(')).toBeGreaterThan(-1);
  expect(start.indexOf('startSupport(')).toBeLessThan(start.indexOf('syncUiLang()'));
  expect(code(src('arx/arx-support.ts'))).not.toMatch(/me\/prefs|syncUiLang|getMyPrefs/);
});

leavesNoGlobals();
