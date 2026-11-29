// HOME-V3-P3-2432: "מערכות הבית" - the power supply, the generator, the lifts and the temperatures, VIEW ONLY (owner decision 11.11:
// no generator test, no control, no settings here). Sources: GET generator/devices/live through the generator home widget's own
// derivation (genHomeView: the same supply / engine rule as the generator screen), GET infra/elevators, GET infra/temperature. Each
// part appears only when the person may read it and it exists.
import { html, nothing } from 'lit';
import type { P3 } from './home-p3';
import { ELEVATOR_WORD, GEN_WORD, SUPPLY_WORD, TEMP_OK, plural, sysLine } from './home-p3-logic';
import { shownState } from '../elevators/model';
import { gapTicketButton } from './home-gaps'; // HOME-V3-GAPS-2436: "דווח על תקלה"
import { tr } from '../i18n/msg/home';

export function sSystems(p: P3) {
  const h = p.h;
  const s = p.sys;
  if (!p.has('systems')) return p.off(tr('מערכות הבית'));
  if (!s) return html`${h.head(tr('מערכות הבית'), '')}${p.empty('gen', tr('אין מערכות להצגה'), tr('גנרטור, מעליות ומדי טמפרטורה יופיעו כאן כשיחוברו.'))}`;
  const ic = p.icon;
  const { bad, unknown } = p.sysState();
  // FIX-MH4-2572 (MH4-03): a part whose last read failed keeps its rows with a "not updated" mark; with nothing to keep, the screen says
  // the read failed - never "no systems"
  const stale = (k: 'gen' | 'elev' | 'temps') => (s.failed.includes(k) ? html`<span class="muted" data-p3-sys-stale=${k}>${tr('לא עודכן')}</span>` : nothing);
  if (!s.gen && !s.elev.length && !s.temps.length) return html`${h.head(tr('מערכות הבית'), sysLine(bad, unknown))}${p.empty('gen', tr('לא הצלחנו לקרוא את מערכות הבית'), tr('ננסה שוב בעוד רגע. עד אז אין לנו מידע על הגנרטור, המעליות והטמפרטורות.'))}`;
  const panes: unknown[] = [];
  const g = s.gen;
  if (g) {
    const [t, sub, tone] = SUPPLY_WORD[g.supply] ?? SUPPLY_WORD.unknown;
    panes.push(html`<section class="tile pane sys" data-tone=${tone} data-p3-sys="power"><span class="sys-k">${ic('bolt')}${tr('חשמל')}</span><b class="mid clamp2">${t}</b>${p.pill(tone, sub)}${stale('gen')}</section>`);
    const top = g.loudest;
    if (top) {
      const [w, wt] = GEN_WORD[top.state] ?? GEN_WORD.unknown;
      const fuel = top.fuel;
      panes.push(html`<section class="tile pane sys" data-tone=${wt} data-p3-sys="generator"><span class="sys-k">${ic('gen')}${g.total > 1 ? top.name : tr('גנרטור')}</span><b class="mid">${w}</b>
        ${fuel != null ? html`<div class=${'mprog' + (fuel < 20 ? ' low' : '')} aria-hidden="true"><i style=${`transform:scaleX(${Math.max(0, Math.min(100, fuel)) / 100})`}></i></div><span class="muted clamp2">${tr('דלק')} <span class="num">${Math.round(fuel)}%</span>${g.total > 1 ? html` · ${plural(g.total, tr('גנרטור אחד'), tr('גנרטורים'))}` : nothing}</span>` : nothing}</section>`);
    }
  }
  if (s.elev.length) {
    const pe = p.paged('p3sysE', s.elev, h.phone ? 1 : 2);
    panes.push(html`<section class="tile pane sys" data-p3-sys="lifts"><div class="bar"><span class="sys-k">${ic('lift')}${tr('מעליות')}</span>${stale('elev')}${h.pager('p3sysE', pe.pages)}</div>${pe.items.map((e) => {
      const [w, t] = ELEVATOR_WORD[shownState(e)] ?? ELEVATOR_WORD.unknown;
      return html`<div class="sysr"><b class="clamp1">${e.name}</b>${p.pill(t, w)}</div>`;
    })}</section>`);
  }
  if (s.temps.length) {
    const pt = p.paged('p3sysT', s.temps, h.phone ? 1 : 3);
    panes.push(html`<section class="tile pane sys" data-p3-sys="temps"><div class="bar"><span class="sys-k">${ic('thermo')}${tr('טמפרטורות')}</span>${stale('temps')}${h.pager('p3sysT', pt.pages)}</div>${pt.items.map((t) => {
      const v = t.value ?? t.value_last;
      const ok = TEMP_OK.has(t.status);
      return html`<div class="sysr one"><b class="clamp1">${t.name}</b><span class="st" data-tone=${t.stale || t.status === 'offline' || t.status === 'unknown' ? 'neutral' : ok ? 'ok' : 'warn'}><i class="dot"></i><b class="num">${v == null ? '—' : Math.round(v) + '°'}</b></span></div>`;
    })}</section>`);
  }
  return html`${h.head(tr('מערכות הבית'), sysLine(bad, unknown), gapTicketButton(h, 'fault'))}
    <div class=${'sys-grid n' + panes.length} data-p3-systems>${panes}</div><p class="foot-note">${ic('lock')}${tr('המסך הזה לצפייה בלבד. הפעלה והגדרות נעשות בממשק המלא.')}</p>`;
}
