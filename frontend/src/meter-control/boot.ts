/**
 * METER-CONTROL-2780: starts the electricity screen on the invented building (building.ts), in the development server and in the tests. Fetched only
 * there and only for an address with `?mockup=` (screens/infra-electricity.ts), so nothing of it is in a build of the product.
 *   ?mockup=meters         the building, on every page of the area
 *   ?mockup=meters-today   the same building in the pages as they were before meter control
 *   &data=worst | one      the names and the loads that break a screen; a building of one meter
 *   &data=mainsilent | nomain  a main meter without a number for today; a building without one
 *   &data=notree           the same building before anybody said which meter feeds which
 *   &data=tower | tower300 | crowd | deep | deeper | mains | names | none | unplaced   METERS-DIAGRAM-ALL-2830: buildings of the sizes the whole tree must show (demo-tower.ts)
 *   &virtual=some | new | twice | off   VIRTUAL-METER-UI-2810: five virtual meters; the same and a shop that was connected since; the same and a board added beside its shops; a
 *                                       server from before them. Without it nobody made one yet.
 *   &sums=dash | building    METER-SUM-SETTINGS-2800: a dash for main meters nobody placed; the numbers of the meters page stay of the whole building
 *   &data=extreme          METERS-A11Y-EXTREME-2790: what real installations have and an invented one forgets (fixtures.ts `extreme`)
 */
import { html, type TemplateResult } from 'lit';
import { INFRA_ELECTRICITY_PAGES } from '../shell/nav';
import { mt } from '../i18n/meter-control';
import { useBuilding, type VirtualCase } from './building';
import { FLOORS, extreme, keepOnly, silenceMain, unitsOnly, worstNames } from './fixtures';
import { tower } from './demo-tower';
import { controlStore } from './store';
import { demoSums } from '../electricity/control-mock';

const FOLDED = 'sw.elec.meters.collapsed';

let started: Promise<TemplateResult> | null = null;
/** Returns the mark of the mockup, for the head of the page. The building starts once: whoever comes back from the settings finds what was changed there. */
export const startMockup = (search: string): Promise<TemplateResult> => (started ??= start(search));

async function start(search: string): Promise<TemplateResult> {
  const q = new URLSearchParams(search);
  const data = q.get('data');
  if (data === 'worst') worstNames();
  if (data === 'one') keepOnly(1);
  if (data === 'mainsilent') silenceMain();
  if (data === 'nomain') unitsOnly();
  if (data === 'extreme') extreme();
  tower(data);
  useBuilding({ placed: data !== 'notree', virtual: q.get('virtual') as VirtualCase, worst: data === 'worst' });
  if (q.get('sums') === 'dash') demoSums({ unplaced_mains: 'dash' });
  if (q.get('sums') === 'building') demoSums({ place_sums: 'building' });
  // twelve floors with a unit for each meter: the tree of the meters page opens folded, as a person who works with it would leave it
  if (localStorage.getItem(FOLDED) === null) localStorage.setItem(FOLDED, JSON.stringify(FLOORS));
  if (q.get('mockup') === 'meters-today') INFRA_ELECTRICITY_PAGES.splice(INFRA_ELECTRICITY_PAGES.findIndex((p) => p.id === 'control'), 1);
  // the lines are read with the first answer, so a picture never catches the page before them
  else await controlStore.load().then(() => controlStore.loadLines());
  return html`<span slot="actions" data-mockup style="padding:0.2rem 0.65rem;border-radius:var(--sw-r-pill);background:var(--sw-warning-soft);color:var(--sw-warning-text);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-semibold);white-space:nowrap">${mt('demo')}</span>`;
}
