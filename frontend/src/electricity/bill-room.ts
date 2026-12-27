import type { LitElement } from 'lit';
import { scrollParentOf } from '../components/scroll-parent';

export interface BillRoom {
  /** from the top of the first row to where the last one may end, when there is no pager under the list */
  height: number;
  /** what the pager takes of it, with the space over it */
  pager: number;
  first: number;
  drawn: number;
  whole: number;
  /** a pager is under the list now */
  turns: boolean;
}
const PAGER = 34;

/** BILLS-MEASURED-2830: the place of the rows of a list of bills between what is over them and the end of the page area, as they are drawn. */
export async function billRoom(host: LitElement): Promise<BillRoom | null> {
  const table = [...host.renderRoot.querySelectorAll<LitElement>('sw-table')].find((t) => t.offsetParent);
  await table?.updateComplete;
  const rows = [...(table?.shadowRoot?.querySelectorAll('[data-bill-row]') ?? [])].map((r) => r.getBoundingClientRect());
  const page = table?.closest('.page');
  const box = scrollParentOf(host);
  const [first] = rows, last = rows.at(-1);
  if (!first?.height || !last || !page || !box) return null;
  const pager = page.querySelector('[data-bill-pager]')?.getBoundingClientRect().height;
  const gap = parseFloat(getComputedStyle(page).rowGap) || 0;
  let under = page.getBoundingClientRect().bottom - last.bottom - (pager === undefined ? 0 : pager + gap);
  for (let e: Node | null = page; e; e = (e as Element).assignedSlot ?? e.parentNode ?? (e as ShadowRoot).host ?? null) {
    if (!(e instanceof HTMLElement)) continue;
    const s = getComputedStyle(e);
    if (e !== page) under += parseFloat(s.paddingBottom) + (e === box ? 0 : parseFloat(s.borderBottomWidth));
    if (e === box) break;
    under += Math.max(0, parseFloat(s.marginBottom));
  }
  const top = first.top - box.getBoundingClientRect().top - box.clientTop + box.scrollTop;
  const height = box.clientHeight - top - under;
  const taken = pager === undefined ? 0 : pager + gap;
  return { height, pager: (pager || PAGER) + gap, first: first.height, drawn: rows.length, whole: rows.filter((r) => r.bottom - first.top <= height - taken + 1).length, turns: pager !== undefined };
}
