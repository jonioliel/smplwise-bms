import type { Page } from '@playwright/test';
import { sidewaysAreas } from './no-sideways-scroll-2820';

// METERS-WIDTH-2820: the values that break a screen, put in where its data comes from, and what does not fit on it afterwards.

export const LONG = 'מרכז השירות והמחסנים המשותפים של קומת הקרקע';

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
    // the client of the app reads the text of an answer (api/client.ts), and other code its JSON
    const mine = /\/api\/v1\/(infra|water|energy|customers|devices|tenants)/;
    const { json, text } = Response.prototype;
    Response.prototype.json = async function longJson(this: Response) {
      const body = (await json.call(this)) as unknown;
      if (mine.test(this.url)) walk(body);
      return body;
    };
    Response.prototype.text = async function longText(this: Response) {
      const said = await text.call(this);
      if (!mine.test(this.url)) return said;
      try {
        const body = JSON.parse(said) as unknown;
        walk(body);
        return JSON.stringify(body);
      } catch {
        return said;
      }
    };
  }, LONG);
}

/** The same in the invented accounts of the electricity screens, which answer inside the page. */
export async function longElectricityNames(page: Page): Promise<void> {
  const source = await (await page.request.get('/src/api/electricity-billing-mock.ts')).text(); // read before the page asks (helpers/one-step-route.ts)
  const body = source.replace(/(\bname: ")([^"]*[\u05d0-\u05ea][^"]*)(")/g, `$1$2, ${LONG}$3`);
  await page.route(/\/src\/api\/electricity-billing-mock\.ts/, (route) => route.fulfill({ contentType: 'text/javascript', body }));
}

export interface Misfit { what: string; where: string; by: number; text: string }

/**
 * What does not fit, through every shadow root: a page or a screen wider than its place (`page`, no-sideways-scroll-2820.ts), content that sticks out of its box
 * (`out`), a box that scrolls sideways (`scroll`) or hides what is too wide without dots (`cut`), a number that ends with dots (`dots`) or goes on in the next
 * line (`broken`), and a shekel sign that stands on another line than its amount (`alone`).
 */
export const misfits = async (page: Page): Promise<Misfit[]> => [
  ...(await sidewaysAreas(page)).filter((a) => a.over > 0).map((a) => ({ what: 'page', where: a.area, by: a.over, text: '' })),
  ...(await inside(page)),
];
/** Whether these words are on the screen, through every shadow root. */
export const says = (page: Page, words: string): Promise<boolean> =>
  page.evaluate((w) => {
    const has = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.shadowRoot ? has(e.shadowRoot) : false) || [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.includes(w) && e.checkVisibility()));
    return has(document);
  }, words);
const inside = (page: Page): Promise<Misfit[]> =>
  page.evaluate(() => {
    const out: Misfit[] = [];
    interface Misfit { what: string; where: string; by: number; text: string }
    const words = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70);
    const name = (e: Element, host: string) => `${host} ${e.localName}${typeof e.className === 'string' && e.className ? `.${e.className.trim().replace(/\s+/g, '.')}` : ''}`;
    const add = (what: string, where: string, by: number, text: string) => {
      if (!out.some((o) => o.what === what && o.where === where && o.text === text)) out.push({ what, where, by: Math.round(by), text });
    };
    const shows = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const within = (r: Element | ShadowRoot): HTMLElement[] => [...(r instanceof Element && r.shadowRoot ? within(r.shadowRoot) : []), ...[...r.querySelectorAll<HTMLElement>('*')].flatMap((c) => [c, ...(c.shadowRoot ? within(c.shadowRoot) : [])])];
    // A tip that is not shown now (`visibility: hidden`, over the screen) is not a part of a box whose content may stand out of it; taking it away for the measure moves nothing.
    // A box that scrolls or cuts is measured with it: such a tip can be scrolled to, or is cut when it is shown. So is a page that it makes wider (`page`).
    const over = (e: Element): number => {
      const by = e.scrollWidth - e.clientWidth;
      if (by <= 1 || getComputedStyle(e).overflowX !== 'visible') return by;
      const away = within(e).filter((c) => {
        const s = getComputedStyle(c);
        return /absolute|fixed/.test(s.position) && s.visibility === 'hidden' && !within(c).some((d) => getComputedStyle(d).visibility === 'visible');
      }).map((c) => [c, c.style.display] as const);
      for (const [c] of away) c.style.display = 'none';
      const left = e.scrollWidth - e.clientWidth;
      for (const [c, was] of away) c.style.display = was;
      return left;
    };
    const roots: [ParentNode, string][] = [[document, 'page']];
    for (let at = roots.pop(); at; at = roots.pop()) {
      const [root, host] = at;
      for (const e of root.querySelectorAll<HTMLElement>('*')) {
        if (e.shadowRoot) roots.push([e.shadowRoot, e.localName]);
        if (e instanceof SVGElement || !e.clientWidth || !shows(e)) continue;
        const s = getComputedStyle(e);
        const by = over(e);
        // what is read by a screen reader alone is one pixel large
        if (by <= 1 || e.clientWidth < 4 || /INPUT|TEXTAREA|SELECT/.test(e.tagName)) continue;
        // the deepest box that is too narrow is the one to name
        if ([...e.children].some((c) => over(c) > 1 && c.clientWidth > 4 && getComputedStyle(c).overflowX === 'visible')) continue;
        if (s.textOverflow === 'ellipsis') {
          if (/^[\d.,\s₪%-]+(קוט״ש|kWh|מ״ק|m³)?$/.test(words(e))) add('dots', name(e, host), by, words(e));
        } else if (/auto|scroll/.test(s.overflowX)) add('scroll', name(e, host), by, words(e));
        else if (/hidden|clip/.test(s.overflowX)) add('cut', name(e, host), by, words(e));
        else if (s.display !== 'inline') add('out', name(e, host), by, words(e));
      }
      const texts = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
      let last = null as { rect: DOMRect; node: Node; at: number } | null;
      for (let n = texts.nextNode(); n; n = texts.nextNode()) {
        const text = n.textContent ?? '';
        if (!n.parentElement || /STYLE|SCRIPT/.test(n.parentElement.tagName) || !text.trim() || !shows(n.parentElement)) continue;
        for (let i = 0; i < text.length; i += 1) {
          if (!/[\d₪]/.test(text[i] as string)) continue;
          const range = document.createRange();
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          const rect = range.getBoundingClientRect();
          // a small sign beside a large number stands on the same line, and its box ends no lower than that of the number; in the next line it does
          const below = (r: DOMRect) => rect.bottom > r.bottom + rect.height / 4;
          if (text[i] !== '₪') {
            if (last?.node === n && rect.width && below(last.rect) && /^[.,]?$/.test(text.slice(last.at + 1, i))) add('broken', name(n.parentElement, host), rect.top - last.rect.top, text.replace(/\s+/g, ' ').trim().slice(0, 40));
            last = { rect, node: n, at: i };
            continue;
          }
          if (!last || !rect.width) continue;
          const near = last.node === n || last.node.parentElement?.parentElement === n.parentElement?.parentElement || last.node.parentElement?.parentElement === n.parentElement || last.node.parentElement === n.parentElement?.parentElement;
          if (near && below(last.rect)) add('alone', name(n.parentElement, host), rect.top - last.rect.top, text.replace(/\s+/g, ' ').trim().slice(Math.max(0, i - 40), i + 1));
        }
      }
    }
    return out;
  });
