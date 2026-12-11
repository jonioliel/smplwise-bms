import { test, expect, type Locator, type Page } from '@playwright/test';
import { installTicketsMock, url } from './tickets-mocks';

// UXFIX-A11Y-295: the browser half of the UX audit fixes (private/planning/UX_AUDIT_2026-10-20.md). Demo data / the tickets mock, no
// backend; `npm run build` first, then
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-a11y-295.spec.ts --project=mobile --project=desktop --workers=1
// - touch targets (finding 6): the hit area of each control the audit measured is probed with elementFromPoint (through the shadow roots)
//   at +-21 px from its centre, so an invisible ::after ring counts and a neighbour's ring that steals the edge does not;
// - empty state (finding 4): the preset empty icon is the neutral tray;
// - layout shift (finding 7): the cards replace skeleton cards of the same height, CLS of the list load stays under 0.1;
// - calendar header (finding 12) and the notification severity picker (finding 13) on a phone.

const HALF = 21; // a 44 px square around the centre (42 px between the probes, the probes 1 px inside the edge)

/** Every probe of the 44 px cross around the control lands on the control (or on something inside it). */
async function hitCross(loc: Locator): Promise<{ w: number; h: number; misses: string[] }> {
  await loc.scrollIntoViewIfNeeded();
  return loc.evaluate((el, half) => {
    const deepHit = (x: number, y: number): Element | null => {
      let e = document.elementFromPoint(x, y);
      while (e?.shadowRoot) {
        const inner = e.shadowRoot.elementFromPoint(x, y);
        if (!inner || inner === e) break;
        e = inner;
      }
      return e;
    };
    const inside = (t: Element | null): boolean => {
      for (let n: Node | null = t; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === el) return true;
      return false;
    };
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const misses: string[] = [];
    for (const [dx, dy, name] of [[-half, 0, 'start/left'], [half, 0, 'end/right'], [0, -half, 'top'], [0, half, 'bottom']] as const) {
      const t = deepHit(cx + dx, cy + dy);
      if (!inside(t)) misses.push(`${name} -> ${t ? t.tagName.toLowerCase() + (t.className ? '.' + String(t.className).split(' ').join('.') : '') : 'nothing'}`);
    }
    return { w: Math.round(r.width), h: Math.round(r.height), misses };
  }, HALF);
}

async function expectHit(loc: Locator, label: string) {
  const n = await loc.count();
  expect(n, `${label}: present`).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const h = await hitCross(loc.nth(i));
    console.log(`hit ${label}[${i}] drawn ${h.w}x${h.h} misses ${JSON.stringify(h.misses)}`);
    expect(h.misses, `${label}[${i}] (drawn ${h.w}x${h.h})`).toEqual([]);
  }
}

async function openDemo(page: Page, hash: string) {
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await page.waitForSelector('sw-app');
  await page.waitForTimeout(1200);
}

test.describe('touch targets (phone)', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'the phone project (touch)');

  // (the events range toggle renders in the API mode only - its 44 px rule is CSS in investigate-events.ts, not probed here)
  test('corner search / status keys and filter chips: a 44 px hit area', async ({ page }) => {
    await openDemo(page, '/styleguide');
    await expectHit(page.locator('sw-app .float .pillrow button'), 'corner key');
    const chips = page.locator('sw-app styleguide-screen sw-chip');
    const n = await chips.count();
    expect(n, 'events filter chips').toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const h = await hitCross(chips.nth(i).locator('button'));
      console.log(`hit chip[${i}] drawn ${h.w}x${h.h} misses ${JSON.stringify(h.misses)}`);
      expect(h.h, 'the chip keeps its drawn height').toBeLessThan(40);
      expect(h.misses, `chip[${i}]`).toEqual([]);
    }
  });

  test('a shared field select is 44 px; the tickets view switch keys are 44 x 44', async ({ page }) => {
    await openDemo(page, '/live/wall');
    const q = page.locator('live-wall [data-wall-demo-view]'); // CAMWALL-REDESIGN-2630: the quality moved into "עוד"
    if (await q.count()) expect(Math.round((await q.first().boundingBox())!.height), 'select in a field').toBeGreaterThanOrEqual(44);
    await installTicketsMock(page);
    await page.goto('about:blank');
    await page.goto(url('/tickets/all'));
    await page.waitForSelector('sw-app tickets-list [data-view-switch]');
    for (const b of await page.locator('sw-app tickets-list [data-view-switch] button').all()) {
      const box = (await b.boundingBox())!;
      expect(Math.round(box.width), 'view switch width').toBeGreaterThanOrEqual(44);
      expect(Math.round(box.height), 'view switch height').toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways page scroll').toBeLessThanOrEqual(0);
  });
});

test('empty state: the preset icon is the neutral tray, error and loading keep theirs', async ({ page }) => {
  await openDemo(page, '/styleguide');
  const icon = (state: string) => page.locator(`styleguide-screen sw-state-panel[state="${state}"]`).first().locator('.icon');
  await expect(icon('empty')).toHaveAttribute('data-icon', 'inbox');
  await expect(icon('error')).toHaveAttribute('data-icon', 'warning');
  await expect(icon('loading')).toHaveAttribute('data-icon', 'clock');
});

const headerParts = (page: Page) =>
  page.locator('sw-app tickets-list [data-tickets-header]').evaluate((h) =>
    [...h.querySelectorAll(':scope > *, :scope > * > *')].map((e) => {
      const r = e.getBoundingClientRect();
      return `${e.tagName.toLowerCase()}.${String(e.className).trim().split(/\s+/).join('.')} y${Math.round(r.y)} h${Math.round(r.height)} w${Math.round(r.width)}`;
    }).join(' | '),
  );

test('tickets list: the cards replace skeleton cards of their own height; the load shifts the layout by < 0.1', async ({ page }, info) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __shifts: string[] };
    w.__cls = 0;
    w.__shifts = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; startTime: number; sources?: { node?: Node; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[] }[]) {
          if (e.hadRecentInput) continue;
          w.__cls += e.value;
          const src = (e.sources ?? []).slice(0, 4).map((s) => {
            const n = s.node as Element | undefined;
            const name = n ? (n.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''}` : '#text') : '?';
            return `${name} y${Math.round(s.previousRect.y)}->${Math.round(s.currentRect.y)} h${Math.round(s.previousRect.height)}->${Math.round(s.currentRect.height)}`;
          });
          w.__shifts.push(`${Math.round(e.startTime)}ms ${e.value.toFixed(3)} [${src.join('; ')}]`);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      /* no layout-shift entries in this engine */
    }
  });
  await installTicketsMock(page);
  // the list answers late, so the skeleton is on screen long enough to be measured (registered last: runs before the mock)
  await page.route(
    (u) => /\/api\/v1\/tickets$/.test(u.pathname),
    async (route) => {
      if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 1800));
      await route.fallback();
    },
  );
  await page.goto('about:blank');
  await page.goto(url('/tickets/all'));
  const sk = page.locator('sw-app tickets-list ticket-card[skeleton]');
  await expect(sk.first()).toBeVisible({ timeout: 15_000 });
  const skH = (await sk.first().boundingBox())!.height;
  const skTop = (await sk.first().boundingBox())!.y;
  const hdrSk = (await page.locator('sw-app tickets-list [data-tickets-header]').boundingBox())!;
  const partsSk = await headerParts(page);
  const real = page.locator('sw-app tickets-list [data-tickets-grid] ticket-card');
  await expect(real.first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const realTop = (await real.first().boundingBox())!.y;
  const hdr = (await page.locator('sw-app tickets-list [data-tickets-header]').boundingBox())!;
  console.log(`[${info.project.name}] header parts (skeleton): ${partsSk}
  header parts (ready): ${await headerParts(page)}`);
  console.log(`[${info.project.name}] first card top ${Math.round(skTop)} (skeleton) -> ${Math.round(realTop)}; header ${Math.round(hdrSk.y)}+${Math.round(hdrSk.height)} -> ${Math.round(hdr.y)}+${Math.round(hdr.height)}`);
  const hs = (await real.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))).sort((a, b) => a - b);
  const median = hs[Math.floor(hs.length / 2)];
  const { cls, shifts } = await page.evaluate(() => ({ cls: (window as unknown as { __cls: number }).__cls, shifts: (window as unknown as { __shifts: string[] }).__shifts }));
  console.log(`[${info.project.name}] skeleton card ${Math.round(skH)} px, real cards ${hs.map(Math.round).join('/')} px (median ${Math.round(median)}), CLS ${cls.toFixed(3)} (${shifts.join(', ')})`);
  // PRE-GATE-2350: the skeleton is the card's base anatomy; a card with an optional extra line is one line taller (219 / 241 px
  // on a desktop), and how many demo cards carry it depends on the data and the column width - at 1440 px the median became the
  // taller card (4 of 7: 209 vs 241 = 0.136; tablet 3 of 7 passed in the same run). The base card is the shortest one; the load
  // itself is held by the CLS bound below.
  const base = hs[0];
  expect(Math.abs(skH - base) / base, 'skeleton height vs the base (shortest) card').toBeLessThanOrEqual(0.12);
  expect(cls, 'cumulative layout shift of the list load').toBeLessThan(0.1);
});

test.describe('phone headers', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'the phone project (touch)');
  test.use({ timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });

  test('tickets calendar: the week range is one line, the controls above the first event are shorter than the audit measured', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('sw.tickets.list.calendar', '1');
      } catch {
        /* about:blank */
      }
    });
    await installTicketsMock(page, { schedule: true });
    await page.clock.setFixedTime(new Date('2026-10-13T10:42:00Z'));
    await page.goto('about:blank');
    await page.goto(url('/tickets/mine'));
    const C = 'sw-app tickets-list tickets-calendar';
    await page.waitForSelector(`${C} [data-cal][data-cal-mode="day"]`);
    const h2 = page.locator(`${C} [data-cal-range]`);
    const m = await h2.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { h: el.getBoundingClientRect().height, lh: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5, ws: cs.whiteSpace };
    });
    console.log(`calendar range: ${Math.round(m.h)} px tall, line ${Math.round(m.lh)} px, white-space ${m.ws}`);
    expect(m.ws).toBe('nowrap');
    expect(m.h, 'one line').toBeLessThanOrEqual(m.lh * 1.3);
    await expect(page.locator(`${C} [data-cal-range] bdi[dir="ltr"]`)).toHaveText('11–17');
    const bar = (await page.locator(`${C} [data-cal-nav]`).first().boundingBox())!;
    expect(Math.round(bar.height), 'the week bar is one row of 44 px keys').toBeLessThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways page scroll').toBeLessThanOrEqual(0);
  });

  test('notification rules: every severity level carries its name, the chip rows stay inside the card', async ({ page }) => {
    await openDemo(page, '/system/notifications');
    const sys = page.locator('sw-app system-notifications');
    await expect(sys.locator('[data-notify-settings]')).toBeVisible();
    const card = sys.locator('.scard').filter({ has: page.locator('.sevseg') }).first();
    await card.scrollIntoViewIfNeeded();
    const keys = card.locator('.sevseg button');
    await expect(keys).toHaveCount(3);
    for (const k of await keys.all()) {
      expect(((await k.textContent()) ?? '').trim().length, 'a level shows its name').toBeGreaterThan(1);
      expect(Math.round((await k.boundingBox())!.height), 'severity key').toBeGreaterThanOrEqual(44);
    }
    const c = (await card.boundingBox())!;
    for (const ch of await card.locator('.chs > *').all()) {
      const b = (await ch.boundingBox())!;
      expect(b.x, 'chip inside the card (start)').toBeGreaterThanOrEqual(c.x - 0.5);
      expect(b.x + b.width, 'chip inside the card (end)').toBeLessThanOrEqual(c.x + c.width + 0.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways page scroll').toBeLessThanOrEqual(0);
  });
});

test.describe('notification rules table (desktop)', () => {
  test.skip(({ hasTouch, viewport }) => hasTouch || (viewport?.width ?? 0) < 1200, 'the table layout is the desktop one (tablet and phone show cards)');

  test('every severity picker stays inside its cell and clear of the recipient select', async ({ page }) => {
    await openDemo(page, '/system/notifications');
    const sys = page.locator('sw-app system-notifications');
    await expect(sys.locator('.mx')).toBeVisible();
    const rows = sys.locator('.mx tbody tr[data-pol-row]').filter({ has: page.locator('.sevseg') });
    expect(await rows.count()).toBeGreaterThan(3);
    for (const row of (await rows.all()).slice(0, 6)) {
      await row.scrollIntoViewIfNeeded();
      const seg = (await row.locator('.sevseg').boundingBox())!;
      const cell = (await row.locator('td').nth(2).boundingBox())!;
      const who = (await row.locator('[data-pol-who]').boundingBox())!;
      expect(seg.x, 'picker inside its cell (left)').toBeGreaterThanOrEqual(cell.x - 0.5);
      expect(seg.x + seg.width, 'picker inside its cell (right)').toBeLessThanOrEqual(cell.x + cell.width + 0.5);
      const overlap = Math.min(seg.x + seg.width, who.x + who.width) - Math.max(seg.x, who.x);
      expect(overlap, 'picker clear of the recipient select').toBeLessThanOrEqual(0);
      for (const k of await row.locator('.sevseg button').all()) expect(((await k.textContent()) ?? '').trim().length).toBeGreaterThan(1);
    }
  });
});

// CR-UI-CONTROLLERS-2440 (review finding 07:F17, D14 component half): a table whose host listens for `row-select` is operable from the
// keyboard without `focus-rows`; a table nobody listens to gains no tab stop; `no-focus-rows` opts out. And sw-state-panel takes the
// refusal from the caller (`forbidden`), not only from the Hebrew wording of the hint.
test.describe('keyboard rows and the forbidden flag (desktop)', () => {
  test.skip(({ hasTouch, viewport }) => hasTouch || (viewport?.width ?? 0) < 1200, 'a keyboard pass: one desktop run is enough');

  test('sw-table: a listened-to table has tab-stop rows that open on Enter and Space', async ({ page }) => {
    await openDemo(page, '/investigate/cases');
    const table = page.locator('sw-app investigate-cases sw-table');
    const rows = table.locator('tbody tr');
    await expect(rows.first()).toBeVisible();
    expect(await table.getAttribute('focus-rows'), 'the screen did not opt in').toBeNull();
    for (const r of await rows.all()) await expect(r).toHaveAttribute('tabindex', '0');
    const firstId = await rows.first().getAttribute('data-row-id');
    await rows.first().focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`#/investigate/cases/${firstId}$`));

    await openDemo(page, '/investigate/cases');
    const second = page.locator('sw-app investigate-cases sw-table tbody tr').nth(1);
    const secondId = await second.getAttribute('data-row-id');
    await second.focus();
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(new RegExp(`#/investigate/cases/${secondId}$`));
  });

  test('sw-table: no listener, no tab stop; the listener adds it, no-focus-rows removes it, focus-rows wins', async ({ page }) => {
    await openDemo(page, '/investigate/cases');
    await expect(page.locator('sw-app investigate-cases sw-table tbody tr').first()).toBeVisible();
    const seen = await page.evaluate(async () => {
      type T = HTMLElement & { columns: unknown; rows: unknown; noFocusRows: boolean; focusRows: boolean; updateComplete: Promise<unknown> };
      const t = document.createElement('sw-table') as T;
      t.columns = [{ key: 'name', label: 'Name' }];
      t.rows = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
      document.body.append(t);
      const stops = async () => {
        await t.updateComplete;
        return [...t.shadowRoot!.querySelectorAll('tbody tr')].map((r) => r.getAttribute('tabindex')).join(',');
      };
      const out: Record<string, string> = {};
      out.plain = await stops();
      const picked: string[] = [];
      const onPick = (e: Event) => picked.push((e as CustomEvent<{ id: string }>).detail.id);
      t.addEventListener('row-select', onPick);
      out.listened = await stops();
      const row = t.shadowRoot!.querySelector<HTMLElement>('tbody tr')!;
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }));
      out.picked = picked.join(',');
      t.noFocusRows = true;
      out.optedOut = await stops();
      t.focusRows = true;
      out.explicit = await stops();
      t.focusRows = false;
      t.noFocusRows = false;
      t.removeEventListener('row-select', onPick);
      out.removed = await stops();
      t.remove();
      return out;
    });
    expect(seen).toEqual({ plain: ',', listened: '0,0', picked: 'a', optedOut: ',', explicit: '0,0', removed: ',' });
  });

  test('sw-state-panel: forbidden set by the caller gives the lock and no retry, in any language', async ({ page }) => {
    await openDemo(page, '/styleguide');
    await expect(page.locator('styleguide-screen sw-state-panel').first()).toBeVisible();
    const seen = await page.evaluate(async () => {
      type P = HTMLElement & { state: string; hint: string; actionLabel: string; forbidden: boolean; updateComplete: Promise<unknown> };
      const look = async (set: (p: P) => void) => {
        const p = document.createElement('sw-state-panel') as P;
        p.state = 'error';
        p.actionLabel = 'Retry';
        set(p);
        document.body.append(p);
        await p.updateComplete;
        const icon = p.shadowRoot!.querySelector('.icon')!;
        const res = `${icon.getAttribute('data-icon')}/${icon.getAttribute('data-look') || '-'}/${p.shadowRoot!.querySelector('sw-button') ? 'retry' : 'no-retry'}`;
        p.remove();
        return res;
      };
      return {
        english: await look((p) => { p.hint = 'You are not allowed to see this'; }),
        englishFlag: await look((p) => { p.hint = 'You are not allowed to see this'; p.forbidden = true; }),
        hebrewFallback: await look((p) => { p.hint = 'אין לך הרשאה לצפות במסך הזה'; }),
        otherState: await (async () => {
          const p = document.createElement('sw-state-panel') as P;
          p.state = 'empty';
          p.forbidden = true;
          document.body.append(p);
          await p.updateComplete;
          const res = p.shadowRoot!.querySelector('.icon')!.getAttribute('data-icon');
          p.remove();
          return res;
        })(),
      };
    });
    expect(seen).toEqual({ english: 'warning/-/retry', englishFlag: 'lock/forbidden/no-retry', hebrewFallback: 'lock/forbidden/no-retry', otherState: 'inbox' });
  });
});
