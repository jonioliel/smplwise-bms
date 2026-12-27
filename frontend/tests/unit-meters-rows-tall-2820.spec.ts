/**
 * METERS-TABLE-FIT-2820: the list of meter control is cut into pages by the height of the rows that are drawn. One row that is taller than the
 * others must not send the list back and forth between two lengths of the page (the change is made right after the drawing, so it can also stop the
 * browser). `@unit-page-spec`: it runs against the development server with the invented building (a build has none, every test is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-rows-tall-2820.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';

const SIZES = { desktop: [1440, 900], tablet: [1024, 768], upright: [768, 1024] } as const;
type Size = keyof typeof SIZES;
/** What people write as a name: as long as a name may be, letters that are higher than ours, letters of every direction, a picture, two lines. */
const NAMES = [
  'חנות התכשיטים והשעונים של משפחת אבולעפיה ובניו בקומת הקרקע ליד הכניסה הראשית לחניון הצפוני, לוח מספר שתיים עשרה',
  'محل المجوهرات والساعات في الطابق الأرضي', 'ร้านกาแฟชั้นหนึ่งที่ปู่ซื้อ', 'कार्यालय ऊर्जा मीटर क्षेत्र', '电表 一楼 商店', '⚡🏢👨‍👩‍👧‍👦 Ẫ́ Ǻ̂', 'Z̧͓̈́ả̴̛l̸̰͒g̵͙̎o̶', 'first line\nsecond line',
];

/** The answer of the page, or `FROZE` when the browser does not answer any more. */
const orFroze = <T>(work: Promise<T>, ms = 15_000): Promise<T | 'FROZE'> => Promise.race([work, new Promise<'FROZE'>((r) => setTimeout(() => r('FROZE'), ms))]);

async function open(page: Page, query: string, size: Size, lang: string, letters = 100): Promise<void> {
  await page.setViewportSize({ width: SIZES[size][0], height: SIZES[size][1] });
  await page.addInitScript(([l, k]) => {
    if (!location.protocol.startsWith('http')) return;
    localStorage.setItem('sw.ui.lang', l as string);
    if (k !== 100) addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${k}%`));
  }, [lang, letters] as const);
  await page.goto(`/?mockup=meters${query}#/infra/electricity/control`);
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
  await expect(page.locator('mc-overview sw-table tbody tr').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(600);
}
const go = (page: Page, q: string) => page.evaluate((w) => void (location.hash = `#/infra/electricity/control${w}`), q);

/** The rows of the page that is open, once it had half a second to settle; `changes` counts how often their number changed in the second after it. */
const look = (page: Page, no: number) => orFroze(page.evaluate(async (n) => {
  const find = (root: ParentNode, name: string): Element | null => {
    for (const e of root.querySelectorAll('*')) {
      if (e.localName === name) return e;
      const inner = e.shadowRoot && find(e.shadowRoot, name);
      if (inner) return inner;
    }
    return null;
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await wait(500);
  const view = find(document, 'mc-overview') as HTMLElement;
  const table = view.shadowRoot?.querySelector('sw-table')?.shadowRoot as ShadowRoot;
  const trs = () => [...table.querySelectorAll('tbody tr')];
  let changes = 0;
  let last = trs().length;
  const until = performance.now() + 1000;
  while (performance.now() < until) {
    await new Promise(requestAnimationFrame);
    if (trs().length !== last) changes += 1;
    last = trs().length;
  }
  const high = (list: Element[]) => [...new Set(list.map((r) => Math.round(r.getBoundingClientRect().height * 100) / 100))];
  const list = view.shadowRoot?.querySelector('.list') as HTMLElement;
  const end = trs().at(-1)?.getBoundingClientRect().bottom ?? 0;
  return {
    page: n, rows: trs().length, changes, over: Math.round(end - list.getBoundingClientRect().bottom),
    meters: high(trs().filter((r) => !r.classList.contains('group'))), heads: high(trs().filter((r) => r.classList.contains('group'))),
    ids: trs().filter((r) => !r.classList.contains('group')).map((r) => r.getAttribute('data-row-id') ?? ''),
    pages: Number(/(\d+)\D*$/.exec(view.shadowRoot?.querySelector('sw-pager')?.shadowRoot?.textContent?.trim() ?? '')?.[1] ?? 0),
  };
}, no));

/** Gives meters other names, as the next answer of the server would. */
const rename = (page: Page, names: Record<string, string>) => page.evaluate(async (all) => {
  const at = '/src/meter-control/store.ts';
  const { controlStore } = (await import(/* @vite-ignore */ at)) as { controlStore: { data: { meters: { id: string; name: string; customer: string }[] }; tell(): void } };
  controlStore.data = { ...controlStore.data, meters: controlStore.data.meters.map((m) => (all[m.id] ? { ...m, name: all[m.id] as string, customer: all[m.id] as string } : m)) };
  controlStore.tell();
}, names);

const CASES = [
  ['desktop', 'he', 100], ['desktop', 'en', 150], ['tablet', 'he', 100], ['tablet', 'en', 100], ['tablet', 'he', 150], ['upright', 'he', 100], ['upright', 'en', 125],
] as const;
for (const [size, lang, letters] of CASES) {
  for (const data of ['', '&data=worst&virtual=some', '&data=extreme&virtual=some']) {
    test(`every row is as high as the others: ${size}, ${lang}, letters of ${letters}%${data && `, ${data}`}`, async ({ page }) => {
      test.setTimeout(240_000);
      await open(page, data, size, lang, letters);
      const wrong: string[] = [];
      for (const values of ['power', 'phases', 'energy', 'quality']) {
        await go(page, `?values=${values}&page=2`);
        const second = await look(page, 2);
        if (second === 'FROZE') { wrong.push(`${values}: froze`); break; }
        await rename(page, Object.fromEntries(second.ids.map((id, i) => [id, i % 2 ? NAMES[(i >> 1) % NAMES.length] ?? '' : '']).filter(([, n]) => n)));
        for (let n = 1; n <= Math.min(second.pages || 4, 6); n++) {
          await go(page, `?values=${values}&page=${n}`);
          const seen = await look(page, n);
          console.log(`[rows] ${size} ${lang} ${letters} ${data} ${values} ${seen === 'FROZE' ? seen : `p${n}/${seen.pages} n=${seen.rows} meters=${seen.meters} heads=${seen.heads} changes=${seen.changes} over=${seen.over}`}`);
          if (seen === 'FROZE') { wrong.push(`${values} page ${n}: froze`); break; }
          if (Math.max(...seen.meters) - Math.min(...seen.meters) > 0.6) wrong.push(`${values} page ${n}: rows of ${seen.meters.join(', ')}`);
          if (seen.changes) wrong.push(`${values} page ${n}: ${seen.changes} changes`);
          if (seen.over > 1) wrong.push(`${values} page ${n}: ${seen.over}px under the edge`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }
}

/** One row is made taller than its words need, wherever it stands on the second page: the length of the page settles. */
for (const size of ['desktop', 'tablet', 'upright'] as const) {
  for (const place of ['first', 'middle', 'last'] as const) {
    test(`one taller row, ${place} on the second page: ${size}`, async ({ page }) => {
      test.setTimeout(90_000);
      await open(page, '', size, 'he');
      await go(page, '?page=2');
      const second = await look(page, 2);
      if (second === 'FROZE') throw new Error('froze before the taller row');
      const id = second.ids.at(place === 'first' ? 0 : place === 'last' ? -1 : second.ids.length >> 1) as string;
      const forced = await orFroze(page.evaluate((m) => {
        const find = (root: ParentNode): ShadowRoot | null => {
          for (const e of root.querySelectorAll('*')) {
            if (e.localName === 'mc-overview') return e.shadowRoot;
            const inner = e.shadowRoot && find(e.shadowRoot);
            if (inner) return inner;
          }
          return null;
        };
        const root = find(document) as ShadowRoot;
        const table = root.querySelector('sw-table')?.shadowRoot as ShadowRoot;
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(`tr[data-row-id="${m}"] td { block-size: 5.5rem; }`);
        table.adoptedStyleSheets = [...table.adoptedStyleSheets, sheet];
        (root.host as unknown as { requestUpdate(): void }).requestUpdate();
      }, id));
      expect(forced, 'the browser answers').not.toBe('FROZE');
      const seen = await look(page, 2);
      console.log(`[tall] ${size} ${place} ${seen === 'FROZE' ? seen : `n=${second.rows}->${seen.rows} meters=${seen.meters} changes=${seen.changes} over=${seen.over} there=${seen.ids.includes(id)}`}`);
      expect(seen, 'the browser answers').not.toBe('FROZE');
      if (seen === 'FROZE') return;
      expect(seen.changes).toBe(0);
      expect(seen.over).toBeLessThanOrEqual(1);
    });
  }
}
