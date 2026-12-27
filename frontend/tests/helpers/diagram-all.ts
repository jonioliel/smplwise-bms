import type { Page } from '@playwright/test';

/** METERS-DIAGRAM-ALL-2830: boxes of the whole tree whose content is larger than they are, through every shadow root (3 to 4 px are a focus ring), anything
 * on the screen that scrolls (a closed panel is not on it), a page that does, and anything a board
 * says that is cut or has no room in its line: a part of a number is another number. An empty list = everything is on the screen. */
export const cut = (page: Page): Promise<string[]> => page.evaluate(() => {
  const out: string[] = [];
  const walk = (root: ParentNode, host: string): void => {
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (el.shadowRoot) walk(el.shadowRoot, el.localName);
      const css = getComputedStyle(el);
      if (css.visibility !== 'hidden' && /(auto|scroll)/.test(css.overflowY) && el.scrollHeight > el.clientHeight + 2) out.push(`${host} ${el.localName}.${el.className} scrolls`);
      if (!/^(mc-whole|elec-control)/.test(host) || !el.matches('.top, .stage, .forest, .block, .kids, .cells, .box, .hd, .lf, .n, .rows, .r')) continue;
      if (el.matches('.hd, .lf.board')) {
        const box = el.getBoundingClientRect();
        for (const x of el.querySelectorAll<HTMLElement>('.ln.sub *, .two *')) {
          const [r, l] = [x.getBoundingClientRect(), (x.closest('.ln, .two') as HTMLElement).getBoundingClientRect()];
          const text = x.textContent?.trim() ?? '';
          const why = !r.width ? '' : r.top >= l.bottom - 2 ? (text ? 'left the line' : '') : r.left < Math.max(box.left, l.left) - 0.5 || r.right > Math.min(box.right, l.right) + 0.5 || (x.matches('.cut') && /\d/.test(text) && x.scrollWidth > x.clientWidth + 1) ? 'is cut' : '';
          if (why) out.push(`${el.dataset.leaf ?? el.closest<HTMLElement>('[data-board]')?.dataset.board ?? ''} ${Math.round(box.width)}px: "${text}" ${why}`);
        }
      }
      const name = `${host} ${el.className} ${el.dataset.board ?? el.dataset.leaf ?? ''}`;
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 4) out.push(`${name}: ${el.scrollHeight - el.clientHeight}px too tall`);
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 4) out.push(`${name}: ${el.scrollWidth - el.clientWidth}px too wide`);
    }
  };
  walk(document, '');
  const main = document.scrollingElement as HTMLElement;
  if (main.scrollWidth > window.innerWidth + 1) out.push(`page: ${main.scrollWidth - window.innerWidth}px too wide`);
  if (main.scrollHeight > window.innerHeight + 1) out.push(`page scrolls: ${main.scrollHeight - window.innerHeight}px`);
  return out;
});
