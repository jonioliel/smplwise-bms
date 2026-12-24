/**
 * TENANTS-COMMITTEE-MODE-2740: the committee tab's registration in the residents' page (feature `committee`, the gate router module
 * gate_committee; design docs/changes/CR-TENANTS-1B-2740.md section 8). The tab is there only when this phone's `/api/me` carries
 * `committee` (a committee member's phone, in a building whose committee mode is on). Its screens are a part of their own
 * (committee-mode.ts), loaded by a dynamic import the first time the tab is drawn - the main bundle keeps this registration only, so a
 * resident who is not a member never downloads committee mode. Nothing of it is saved for offline use (store.ts drops it).
 */
import { h, ICONS } from './dom';
import { registerSection, type SectionCtx } from './registry';

interface Part { renderCommittee(ctx: SectionCtx): Node; leaveCommittee(ended: boolean): void; committeeHeading(): string | null }

let part: Part | null = null;
let loading = false;
let failed = false;
/** TRUE-RESULTS-2780: whose page waits for the part: the latest drawing of the tab (the person may change while the part is on its way). */
let waits: SectionCtx | null = null;

function load(): void {
  loading = true;
  import('./committee-mode').then((m) => { part = m; }, () => { failed = true; }).finally(() => {
    const ctx = waits;
    loading = false;
    waits = null;
    ctx?.rerender();
  });
}

registerSection({
  id: 'committee',
  order: 40, // home, inquiries, payments, committee, settings: five tabs, the bar's ceiling
  feature: 'committee',
  label: { he: 'ועד', en: 'Committee' },
  icon: ICONS.shield,
  available: (me) => !!me.committee,
  // TENANTS-COMMITTEE-PHOTOS-PHONE-2750 (security review F1): the page left the tab or the person is gone - the part lets go
  leave: (ended) => part?.leaveCommittee(ended),
  // TENANTS-COMMITTEE-BUILDING-PICKER-2750 (security review P1): the page's header names the building the committee screens act in
  heading: () => part?.committeeHeading() ?? null,
  render(ctx) {
    if (part) return part.renderCommittee(ctx);
    if (!failed) {
      waits = ctx;
      if (!loading) load();
    }
    return h('section', { class: 'section', attrs: { 'data-screen': 'committee', 'data-view': 'loading', 'data-key': 'wait' } }, failed
      ? h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => { failed = false; waits = ctx; load(); } } },
        ctx.t({ he: 'לא נטען. לנסות שוב', en: 'Not loaded. Try again' }))
      : h('p', { class: 'hint' }, ctx.t({ he: 'טוען…', en: 'Loading…' })));
  },
});
