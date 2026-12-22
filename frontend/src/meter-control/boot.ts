/**
 * METER-CONTROL-2780 (MOCKUP): starts the owner's mockup inside the real electricity screen. Fetched only by the development server and only for
 * an address with `?mockup=` (screens/infra-electricity.ts), so nothing of it is in a build of the product.
 *   ?mockup=meters         after: the "meter control" tab, the meter's page and the touches in the other pages
 *   ?mockup=meters-today   before: the same building in the pages as they are today
 *   &data=worst | one      the names and the loads that break a screen; a building of one meter
 */
import { html, type TemplateResult } from 'lit';
import { INFRA_ELECTRICITY_PAGES } from '../shell/nav';
import { mt } from '../i18n/meter-control';
import { useBuilding } from './building';
import { controlNow, loadControl } from './data';
import { FLOORS, keepOnly, worstNames } from './fixtures';
import { setMeterLive } from './live';
import { controlHref } from './parts';

const FOLDED = 'sw.elec.meters.collapsed';

/** Returns the mark of the mockup, for the head of the page. */
export async function startMockup(search: string): Promise<TemplateResult> {
  const q = new URLSearchParams(search);
  if (q.get('data') === 'worst') worstNames();
  if (q.get('data') === 'one') keepOnly(1);
  useBuilding();
  // twelve floors with a unit for each meter: the tree of the meters page opens folded, as a person who works with it would leave it
  if (localStorage.getItem(FOLDED) === null) localStorage.setItem(FOLDED, JSON.stringify(FLOORS));
  if (q.get('mockup') === 'meters') {
    INFRA_ELECTRICITY_PAGES.splice(1, 0, { id: 'control', label: mt('tab'), href: controlHref() });
    const [{ touches }] = await Promise.all([import('./touches'), import('./control-page'), loadControl()]);
    setMeterLive(touches(controlNow));
    // a meter that was renamed or paused in its drawer: what the other pages say about it follows
    window.addEventListener('changed', (e) => void ((e.composedPath()[0] as Element).localName?.startsWith('elec-meter-') && loadControl()));
  }
  return html`<span slot="actions" data-mockup style="padding:0.2rem 0.65rem;border-radius:var(--sw-r-pill);background:var(--sw-warning-soft);color:var(--sw-warning-text);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-semibold);white-space:nowrap">${mt('demo')}</span>`;
}
