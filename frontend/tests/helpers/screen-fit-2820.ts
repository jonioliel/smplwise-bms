import type { Page } from '@playwright/test';

// METERS-WIDTH-2820: the values that break a screen, put in where its data comes from, and what does not fit on it afterwards.

const LONG = 'מרכז השירות והמחסנים המשותפים של קומת הקרקע';

/** Every amount and quantity a thousand times larger (a customer of a whole building), before the screen writes it: its own number format is what is asked. */
export async function largeNumbers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, 'format') as PropertyDescriptor & { get: () => (v: number) => string };
    Object.defineProperty(Intl.NumberFormat.prototype, 'format', {
      configurable: true,
      get(this: Intl.NumberFormat) {
        const f = own.get.call(this) as (v: number) => string;
        const two = this.resolvedOptions().minimumFractionDigits === 2;
        return (v: number) => f(two && Math.abs(v) >= 1 && Math.abs(v) < 100_000 ? v * 1000 : v);
      },
    });
  });
}

/** Long names in what the server answers (after the mock of the page was installed). */
export async function longNames(page: Page): Promise<void> {
  await page.addInitScript((long) => {
    const KEYS = /^(name|account_name|customer_name|display_name|label|floor_name|building_name|unit_name)$/;
    const walk = (x: unknown): void => {
      if (!x || typeof x !== 'object') return;
      for (const [k, v] of Object.entries(x)) {
        if (typeof v === 'string' && KEYS.test(k) && /[\u05d0-\u05ea]/.test(v)) (x as Record<string, unknown>)[k] = `${v}, ${long}`;
        else walk(v);
      }
    };
    const own = Response.prototype.json;
    Response.prototype.json = async function json(this: Response) {
      const body = (await own.call(this)) as unknown;
      if (/\/api\/v1\/(water|energy|customers|devices)/.test(this.url)) walk(body);
      return body;
    };
  }, LONG);
}

/** The same in the invented accounts of the electricity screens, which answer inside the page. */
export async function longElectricityNames(page: Page): Promise<void> {
  await page.route(/\/src\/api\/electricity-billing-mock\.ts/, async (route) => {
    const r = await route.fetch();
    const body = (await r.text()).replace(/(\bname: ")([^"]*[\u05d0-\u05ea][^"]*)(")/g, `$1$2, ${LONG}$3`);
    await route.fulfill({ response: r, body });
  });
}

export interface Misfit { what: string; where: string; by: number; text: string }

/**
 * What does not fit, through every shadow root: a page wider than the window (`page`), content that sticks out of its box (`out`), text that is cut
 * without dots (`cut`), a number that ends with dots (`dots`), and a shekel sign that stands on another line than its amount (`alone`).
 */
export const misfits = (page: Page): Promise<Misfit[]> =>
  page.evaluate(() => {
    const out: Misfit[] = [];
    interface Misfit { what: string; where: string; by: number; text: string }
    const words = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70);
    const name = (e: Element, host: string) => `${host} ${e.localName}${typeof e.className === 'string' && e.className ? `.${e.className.trim().replace(/\s+/g, '.')}` : ''}`;
    const add = (what: string, where: string, by: number, text: string) => {
      if (!out.some((o) => o.what === what && o.where === where && o.text === text)) out.push({ what, where, by: Math.round(by), text });
    };
    const over = document.documentElement.scrollWidth - window.innerWidth;
    if (over > 1) add('page', 'page', over, '');
    const shows = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const roots: [ParentNode, string][] = [[document, 'page']];
    for (let at = roots.pop(); at; at = roots.pop()) {
      const [root, host] = at;
      for (const e of root.querySelectorAll<HTMLElement>('*')) {
        if (e.shadowRoot) roots.push([e.shadowRoot, e.localName]);
        if (e instanceof SVGElement || !e.clientWidth || !shows(e)) continue;
        const s = getComputedStyle(e);
        const by = e.scrollWidth - e.clientWidth;
        // what is read by a screen reader alone is one pixel large
        if (by <= 1 || e.clientWidth < 4 || /INPUT|TEXTAREA|SELECT/.test(e.tagName)) continue;
        // the deepest box that is too narrow is the one to name
        if ([...e.children].some((c) => c.scrollWidth - c.clientWidth > 1 && c.clientWidth > 4 && getComputedStyle(c).overflowX === 'visible')) continue;
        if (s.textOverflow === 'ellipsis') {
          if (/^[\d.,\s₪%-]+(קוט״ש|kWh|מ״ק|m³)?$/.test(words(e))) add('dots', name(e, host), by, words(e));
        } else if (/auto|scroll/.test(s.overflowX)) add('scroll', name(e, host), by, words(e));
        else if (/hidden|clip/.test(s.overflowX)) add('cut', name(e, host), by, words(e));
        else if (s.display !== 'inline') add('out', name(e, host), by, words(e));
      }
      const texts = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
      let last: { rect: DOMRect; node: Node } | null = null;
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        const text = n.textContent ?? '';
        if (!n.parentElement || /STYLE|SCRIPT/.test(n.parentElement.tagName) || !text.trim() || !shows(n.parentElement)) continue;
        for (let i = 0; i < text.length; i += 1) {
          if (!/[\d₪]/.test(text[i] as string)) continue;
          const range = document.createRange();
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          const rect = range.getBoundingClientRect();
          if (text[i] !== '₪') { last = { rect, node: n }; continue; }
          if (!last || !rect.width) continue;
          const near = last.node === n || last.node.parentElement?.parentElement === n.parentElement?.parentElement || last.node.parentElement?.parentElement === n.parentElement || last.node.parentElement === n.parentElement?.parentElement;
          if (near && rect.top > last.rect.bottom - 2) add('alone', name(n.parentElement, host), rect.top - last.rect.top, text.replace(/\s+/g, ' ').trim().slice(Math.max(0, i - 40), i + 1));
        }
      }
    }
    return out;
  });
