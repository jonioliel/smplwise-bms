import { test, expect } from '@playwright/test';
import { ApiError } from '../src/api/client';

// FE5-2580 (deep review 2.57 FRONTEND-CORE, fifth pass FE5-NN). Node only: the real modules, a stubbed fetch where a request is involved.
// Every module under test is imported INSIDE its test, so a run against the code before the fix fails test by test (a missing export or the old
// behaviour) instead of failing the whole file at load. The page behaviour (usage page, customers form, chart direction) is in
// unit-fe5-2580-ui.spec.ts.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fe5-2580.spec.ts --workers=1

type Call = { url: string; method: string };

async function withFetch<T>(reply: (n: number, c: Call) => { status: number; body?: unknown; headers?: Record<string, string>; text?: string }, run: (saved: string[]) => Promise<T>): Promise<T> {
  const g = globalThis as unknown as Record<string, unknown>;
  const orig = { fetch: globalThis.fetch, document: g.document, window: g.window };
  const saved: string[] = [];
  g.document = {
    baseURI: 'http://h/app/',
    createElement: () => ({ style: {}, click() { saved.push((this as { download?: string }).download ?? ''); }, remove() { /* none */ } }),
    body: { appendChild() { /* none */ } },
  };
  g.window = { setTimeout: () => 0 };
  let n = 0;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const c = { url: String(url), method: init?.method ?? 'GET' };
    const r = reply(++n, c);
    const headers = { 'Content-Type': 'application/json', ...(r.headers ?? {}) };
    return new Response(r.text ?? (r.body === undefined ? null : JSON.stringify(r.body)), { status: r.status, headers });
  }) as typeof fetch;
  try {
    return await run(saved);
  } finally {
    globalThis.fetch = orig.fetch;
    g.document = orig.document;
    g.window = orig.window;
  }
}
const settle = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

// ------------------------------------------------------------------------------------------------ FE5-01: installation-scope tabs

test('FE5-01: the calendar connections and the rules tabs need the permission at installation scope (a floor or building holder is not offered them)', async () => {
  const nav = await import('../src/shell/nav');
  // a holder of the permission BELOW the installation: true for "held anywhere", false for installation scope
  const below: import('../src/shell/nav').Can = (_p, installationOnly) => !installationOnly;
  const atInstallation: import('../src/shell/nav').Can = () => true;
  for (const href of [nav.CALENDAR_SYNC_SETTINGS_HREF, '#/investigate/rules']) {
    expect(nav.INSTALLATION_ONLY_HREFS.has(href), href).toBe(true);
    expect(nav.tabAllowed(href, below), `below ${href}`).toBe(false);
    expect(nav.tabAllowed(href, atInstallation), `installation ${href}`).toBe(true);
  }
});

// ------------------------------------------------------------------------------------------------ FE5-02: the copy plan's `conflict`

test('FE5-02: a conflict row says WHY (the device limit and the count it would hold), in every language; an unknown reason reads as the generic line', async () => {
  const { previewReason, PM_TABLES, PM_KEYS } = await import('../src/i18n/privacy-mask');
  const row = { reason: 'too_many_regions', details: { max_regions: 4, needed: 6, existing: 3, copied: 3 } };
  expect(previewReason(row, 'en')).toBe('The camera would hold 6 regions and the device allows 4.');
  expect(previewReason(row, 'he')).toContain('6');
  expect(previewReason(row, 'he')).toContain('4');
  for (const lang of ['he', 'en', 'ar', 'ru'] as const) {
    expect(PM_TABLES[lang].st_conflict, lang).toBeTruthy();
    expect(PM_TABLES[lang].e_too_many_regions, lang).toContain('{max}');
    expect(PM_KEYS).toContain('st_conflict');
  }
  expect(previewReason({ reason: 'some_new_reason' }, 'en')).toBe(PM_TABLES.en.e_generic);
  // the chip word of the status is not the "skipped" one
  expect(PM_TABLES.en.st_conflict).not.toBe(PM_TABLES.en.st_skipped);
});

// ------------------------------------------------------------------------------------------------ FE5-03: a word for every control

test('FE5-03: every control the server lists has a word (Hebrew and English); an id this build does not know reads as itself, never as an empty item', async () => {
  const { CONTROL_LABEL, controlLabel } = await import('../src/api/media-admin');
  const server = ['power', 'keys', 'sources', 'apps', 'volume', 'mute', 'now_playing', 'sound_mode', 'music', 'group']; // services/media_model.py CONTROLS
  for (const c of server) expect(CONTROL_LABEL[c as keyof typeof CONTROL_LABEL]?.trim(), c).toBeTruthy();
  expect(server.map((c) => controlLabel(c)).join(', ')).not.toMatch(/(^|, ),|, $|^$/);
  expect(controlLabel('future_control')).toBe('future_control');
  const en = (await import('../src/i18n/lang/en/i18n/msg/api-media')).en as Record<string, string>;
  for (const c of ['sound_mode', 'music', 'group']) expect(en[CONTROL_LABEL[c as keyof typeof CONTROL_LABEL]], c).toBeTruthy();
});

// ------------------------------------------------------------------------------------------------ FE5-04: the usage CSV through the request layer

test('FE5-04: a refusal of the usage CSV (429 / 403 / 401) reaches the caller as an ApiError with the server\'s sentence; a good answer is saved under its name', async () => {
  const { water } = await import('../src/api/water');
  const err = await withFetch(() => ({ status: 429, body: { code: 'rate_limited', user_message: 'יותר מדי ייצואים', retryable: true, correlation_id: 'c', details: {} } }),
    () => settle(water.downloadConsumptionCsv('2026-11-01T00:00:00Z', '2026-11-08T00:00:00Z', 'he')));
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(429);
  expect((err as ApiError).body.user_message).toBe('יותר מדי ייצואים');
  const calls: Call[] = [];
  const name = await withFetch((_n, c) => {
    calls.push(c);
    return { status: 200, text: 'a,b\r\n', headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="water-usage.csv"' } };
  }, async (saved) => {
    const n = await water.downloadConsumptionCsv('2026-11-01T00:00:00Z', '2026-11-08T00:00:00Z', 'en');
    expect(saved).toEqual(['water-usage.csv']);
    return n;
  });
  expect(name).toBe('water-usage.csv');
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toContain('consumption.csv');
  expect(calls[0].url).toContain('lang=en');
});

// ------------------------------------------------------------------------------------------------ FE5-05: the late "next customer number"

test('FE5-05: a late next-number answer never overwrites a typed number and never lands in another customer\'s form', async () => {
  const { withNextNumber, blankCustomerForm } = await import('../src/components/customer-form');
  const empty = blankCustomerForm();
  expect(withNextNumber(empty, '1042', true).customer_number).toBe('1042');
  // the person typed a number meanwhile
  const typed = { ...empty, customer_number: '77' };
  expect(withNextNumber(typed, '1042', true)).toBe(typed);
  // the person moved on to an existing customer (the form is not the new one any more)
  const existing = { ...empty, name: 'דנה', customer_number: '' };
  expect(withNextNumber(existing, '1042', false)).toBe(existing);
});

// ------------------------------------------------------------------------------------------------ FE5-06: hours without a reading

test('FE5-06: an hour with no reading is not a zero - it adds nothing, a day with none is a gap, a partial day says so', async () => {
  const { addHour, emptyDay, isGapDay, partialNote } = await import('../src/water/usage-gaps');
  const day = emptyDay();
  for (const l of [null, null, null]) addHour(day, l, false);
  expect(isGapDay(day)).toBe(true);
  expect(day.value).toBe(0);
  const part = emptyDay();
  addHour(part, 2000, false);
  addHour(part, null, false);
  addHour(part, 500, true);
  expect(isGapDay(part)).toBe(false);
  expect(part.value).toBeCloseTo(2.5);
  expect(part.night).toBeCloseTo(0.5);
  expect(part.miss).toBe(1);
  expect(partialNote(part)).toContain('שעה אחת');
  expect(partialNote(emptyDay())).toBe('');
  const full = emptyDay();
  addHour(full, 0, false); // a measured zero is a zero
  expect(isGapDay(full)).toBe(false);
  expect(partialNote(full)).toBe('');
});

// ------------------------------------------------------------------------------------------------ FE5-07: the charts follow the page direction

test('FE5-07: the oldest bar sits at the start side - right in Hebrew (as before), left in the English interface', async () => {
  const { chartBandX } = await import('../src/electricity/chart-dir');
  const W = 640;
  const pad = 26;
  const n = 12;
  const bw = (W - pad * 2) / n;
  // RTL: unchanged geometry
  expect(chartBandX(0, bw, W, pad, false)).toBeCloseTo(W - pad - bw);
  expect(chartBandX(n - 1, bw, W, pad, false)).toBeCloseTo(pad);
  // LTR: the first (oldest) band at the left edge, the newest at the right edge
  expect(chartBandX(0, bw, W, pad, true)).toBeCloseTo(pad);
  expect(chartBandX(n - 1, bw, W, pad, true)).toBeCloseTo(W - pad - bw);
});
