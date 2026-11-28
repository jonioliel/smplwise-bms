import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Latest, PageCount, postThenReread, readPages } from '../src/tickets/late-answer';

// FIX-TK3-2571 (deep review 2.57.1 TICKETS): TK3-05 (a stored handler message reported "failed" when only the re-read failed) and the
// two 2.57 leftovers - a "load more" in flight dropped by a quiet refresh, and a late answer of ticket A closing the dialog opened on B.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tickets-tk3-2571.spec.ts

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = (f: string) => readFileSync(path.join(SRC, f), 'utf8');

const book = (n: number) => async (cursor: string | null) => {
  const from = cursor ? Number(cursor) : 0;
  return { items: Array.from({ length: 2 }, (_, i) => `r${from + i}`), next_cursor: from + 2 < n ? String(from + 2) : null };
};

test('a quiet refresh that starts while "load more" is on its way reads the new page too (not dropped without a word)', async () => {
  const pages = new PageCount();
  const loads = new Latest();
  pages.settled(1); // page 1 on screen
  // "load more" pressed: its read starts ...
  const moreToken = loads.begin();
  pages.more();
  // ... and a quiet refresh starts before it lands (a session event, a notice): the "load more" answer is now stale
  const refreshToken = loads.begin();
  expect(loads.current(moreToken)).toBe(false);
  expect(pages.refreshPages()).toBe(2); // before FIX-TK3-2571 the refresh re-read only the 1 page on screen
  const got = await readPages(book(10), pages.refreshPages(), () => loads.current(refreshToken));
  pages.settled(got!.pages);
  expect(got!.items).toEqual(['r0', 'r1', 'r2', 'r3']);
  expect(pages.loaded).toBe(2);
});

test('PageCount: a failed "load more" gives its page up; a loud read starts again from one page', () => {
  const pages = new PageCount();
  pages.settled(3);
  pages.more();
  expect(pages.refreshPages()).toBe(4);
  pages.moreFailed();
  expect(pages.refreshPages()).toBe(3);
  pages.settled(1);
  expect(pages.refreshPages()).toBe(1);
  expect(new PageCount().refreshPages()).toBe(1);
});

test('postThenReread (TK3-05): a stored write whose re-read failed is SENT; only a failed write is not', async () => {
  const ok = await postThenReread(async () => 'stored', async () => { throw new Error('network'); });
  expect(ok).toEqual({ sent: true, next: null });
  const both = await postThenReread(async () => 'stored', async () => ({ id: 'A' }));
  expect(both).toEqual({ sent: true, next: { id: 'A' } });
  let reread = false;
  const failed = await postThenReread(async () => { throw new Error('refused'); }, async () => { reread = true; return 1; });
  expect(failed).toEqual({ sent: false, next: null });
  expect(reread).toBe(false);
});

test('the screens use the guards (the wiring)', () => {
  const det = read('tickets/ticket-detail.ts');
  const send = det.slice(det.indexOf('private async sendHandlerMessage'), det.indexOf('private pickedHandler'));
  expect(send).toContain('postThenReread(');
  expect(send).toContain("if (!r.sent)");
  expect(send).not.toContain('catch');
  // every action that closes its dialog after the answer closes it only while that ticket is still on screen
  expect(det).not.toMatch(/this\.run\([^\n]*\)\)\) this\.closeDialog\(\)/);
  expect((det.match(/this\.closeDialogOf\(t\.id\)/g) ?? []).length).toBeGreaterThanOrEqual(7);
  expect(det).toContain("this.dialog?.kind === 'move' && stillOn(asked, this.ticketId)");
  const rfqs = read('screens/tickets-rfqs.ts');
  expect(rfqs).toContain('this.pages.more();');
  expect(rfqs).toContain('quiet ? this.pages.refreshPages() : 1');
  expect(rfqs).toContain('?disabled=${this.moreBusy}');
});
