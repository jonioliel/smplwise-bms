import { test, expect, type Page } from '@playwright/test';
import { url } from './tickets-mocks';
import { installRfqMock, type RfqMock, type RfqMockOptions } from './tickets-rfq-mocks';

// @unit-page-spec - RFQ-FIX6-2580 (deep review 2574-R258A): the RFQ list screen DRIVEN in the real build against the fake server
// (tests/tickets-rfq-mocks.ts; fake data only) - what the source-text wiring test of RFQ-SERVER-LIST-2580 could not see:
//   R6RA-03  typing on in a search with no result keeps the search box (and its focus); a filter change during the first read is read again
//   R6RA-09  "load more" while another filter is being read never appends the new filter's page (old cursor) to the old rows
//   R6RA-15  a department without requests reads "no match" + "clear filters", not "no requests at all"
//   R6RA-10  a department in a link that is not an id is never sent to the server
//   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-rfq-list-screen-fix6-2580.spec.ts --workers=1
const S = 'sw-app tickets-rfqs';

async function go(page: Page, hash: string, o: RfqMockOptions = {}): Promise<RfqMock> {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const m = await installRfqMock(page, o);
  await page.goto('about:blank');
  await page.goto(url(hash));
  return m;
}

const listReady = (page: Page) => page.waitForSelector(`${S} [data-rfq-list]`);
const isList = (c: { method: string; path: string }) => c.method === 'GET' && /^tickets\/rfqs\/(\?|$)/.test(c.path);

/** The deepest focused element (through the open shadow roots) is the list's search box. */
const searchFocused = (page: Page) => page.evaluate(() => {
  let a: Element | null = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return !!a && a.matches('input[data-rfq-search]');
});

test.describe('RFQ list screen (RFQ-FIX6-2580)', () => {
  test.beforeEach(async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(info.project.name === 'tablet' || info.project.name === 'mobile', 'behaviour, once on the desktop');
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('R6RA-03: typing on in a search with no result keeps the search box and its focus; no skeleton replaces the screen', async ({ page }) => {
    const m = await go(page, '/tickets/rfqs');
    await listReady(page);
    const box = page.locator(`${S} [data-rfq-search]`);
    await box.click();
    await page.keyboard.type('zzz');
    await expect(page.locator(`${S} [data-rfq-state="no-match"]`)).toBeVisible();
    await expect.poll(() => m.calls.filter((c) => isList(c) && c.path.includes('q=zzz')).length).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    // from here every pause of the typing is a read of the server while the list on screen is EMPTY
    await page.evaluate(() => {
      (window as unknown as { __rfqSkeleton: number }).__rfqSkeleton = 0;
      const deep = (root: Document | ShadowRoot): Element | null => {
        for (const el of Array.from(root.querySelectorAll('*'))) {
          if (el.tagName.toLowerCase() === 'tickets-rfqs') return el;
          const inner = el.shadowRoot ? deep(el.shadowRoot) : null;
          if (inner) return inner;
        }
        return null;
      };
      const host = deep(document);
      if (!host?.shadowRoot) return;
      new MutationObserver(() => {
        if (host.shadowRoot!.querySelector('[data-rfq-state="loading"]')) (window as unknown as { __rfqSkeleton: number }).__rfqSkeleton += 1;
      }).observe(host.shadowRoot, { childList: true, subtree: true });
    });
    await page.keyboard.press('Backspace');
    await expect.poll(() => m.calls.filter((c) => isList(c) && /q=zz(&|$)/.test(c.path)).length).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await page.keyboard.type('q');
    await expect.poll(() => m.calls.filter((c) => isList(c) && c.path.includes('q=zzq')).length).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(page.locator(`${S} [data-rfq-state="no-match"]`)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __rfqSkeleton: number }).__rfqSkeleton), 'the loading skeleton replaced the screen').toBe(0);
    expect(await searchFocused(page), 'the search box keeps its focus').toBe(true);
    await expect(box).toHaveValue('zzq');
    expect(decodeURIComponent(page.url())).toContain('q=zzq');
  });

  test('R6RA-03: a filter change while the first read is on its way is read again (no old list under the new chip)', async ({ page }) => {
    const m = await go(page, '/tickets/rfqs', { slowList: true });
    await page.waitForSelector(`${S} [data-rfq-state="loading"]`);
    await expect.poll(() => m.calls.filter(isList).length).toBeGreaterThan(0);
    expect(m.calls.filter(isList)[0].path).toContain('state=open');
    await page.evaluate(() => { window.location.hash = '#/tickets/rfqs?state=cancelled'; });
    const rows = page.locator(`${S} [data-rfq-row]`);
    await expect(rows).toHaveCount(1, { timeout: 25_000 }); // the open read (4 rows) lands first; the cancelled one follows
    await expect(rows).toHaveAttribute('data-rstate', 'cancelled');
    expect(m.calls.filter(isList).at(-1)!.path).toContain('state=cancelled');
  });

  test('R6RA-09: "load more" waits while another filter is being read - the new filter is never paged with the old cursor', async ({ page }) => {
    const m = await go(page, '/tickets/rfqs', { pageSize: 2 });
    await listReady(page);
    const rows = page.locator(`${S} [data-rfq-row]`);
    await expect(rows).toHaveCount(2); // 4 open requests, pages of 2
    await expect(page.locator(`${S} [data-rfq-more]`)).toBeVisible();
    // the chip changes (its read is on its way), then "load more" is pressed at once
    await page.evaluate(async () => {
      const deep = (root: Document | ShadowRoot): Element | null => {
        for (const el of Array.from(root.querySelectorAll('*'))) {
          if (el.tagName.toLowerCase() === 'tickets-rfqs') return el;
          const inner = el.shadowRoot ? deep(el.shadowRoot) : null;
          if (inner) return inner;
        }
        return null;
      };
      const host = deep(document);
      if (!host?.shadowRoot) throw new Error('no tickets-rfqs');
      window.location.hash = '#/tickets/rfqs?state=cancelled';
      for (let i = 0; i < 400; i += 1) {
        if (host.shadowRoot.querySelector('[data-rfq-strip]')?.getAttribute('value') === 'cancelled') break;
        await new Promise((r) => setTimeout(r, 5));
      }
      (host.shadowRoot.querySelector('[data-rfq-more]') as HTMLButtonElement | null)?.click();
    });
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute('data-rstate', 'cancelled');
    await page.waitForTimeout(600);
    await expect(rows).toHaveCount(1);
    expect(m.calls.filter((c) => isList(c) && c.path.includes('state=cancelled') && c.path.includes('cursor=')), 'a page of the new filter after the old cursor').toEqual([]);
  });

  test('R6RA-15 / R6RA-10: a department without requests reads "no match"; a department in a link that is not an id is not sent', async ({ page }) => {
    await go(page, '/tickets/rfqs?dept=dept-without-requests');
    await expect(page.locator(`${S} [data-rfq-state="no-match"]`)).toBeVisible();
    await expect(page.locator(`${S} [data-rfq-state="empty"]`)).toHaveCount(0);
    await expect(page.locator(`${S} [data-rfq-clear]`)).toBeVisible();
    const m = await go(page, `/tickets/rfqs?dept=${encodeURIComponent('a b')}`);
    await expect(page.locator(`${S} [data-rfq-row]`)).toHaveCount(4, { timeout: 15_000 }); // every department's open requests
    expect(m.calls.filter((c) => c.method === 'GET' && c.path.includes('department_id='))).toEqual([]);
  });
});
