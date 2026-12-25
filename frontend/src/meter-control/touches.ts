/**
 * METER-CONTROL-2780: the drawing of live.ts - what the meters page, the meter's drawer, an account and a customer add about a meter now.
 * The templates are drawn inside those pages, with the pages' own classes.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-icon';
import { STATUS_CLASS, STATUS_LABEL } from '../electricity/meter-card';
import { toneOf } from '../electricity/table-tones';
import { mt } from '../i18n/meter-control';
import type { Control } from './data';
import type { MeterLive } from './live';
import { feederOf, isLate, isLive, isOld, read, stands, type ControlMeter } from './model';
import { alertsText, controlHref, meterHref, readText, unitOf, val } from './parts';

const WARN = 'display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text);font-size:var(--sw-fs-sm);white-space:nowrap;vertical-align:middle;margin-inline-start:0.35em';

export function touches(control: Control): MeterLive {
  const meter = (id: string): ControlMeter | undefined => control.meters.find((m) => m.id === id);
  const alertOf = (id: string): string => alertsText(control.alerts.get(id) ?? []);
  const power = (id: string): TemplateResult | typeof nothing => {
    const m = meter(id);
    // a meter that is not in the answer (another building, just connected): nothing is said about it
    if (!m) return nothing;
    if (!isLive(m)) return html`<span class="mut" title=${mt('noLive')}>–</span>`;
    const r = read(m, 'power');
    return html`<span style="direction:ltr;unicode-bidi:isolate;white-space:nowrap">${val(r, 'power')}${r.value === null && !stands(r) ? nothing : html` <span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-regular)">${unitOf('power')}</span>`}</span>${isLate(m) || isOld(m) ? html` <span class="mut" style="color:var(--sw-text-3);font-size:var(--sw-fs-xs)">${readText(m, m.powerReadAt)}</span>` : nothing}`;
  };
  return {
    powerTitle: mt('loadTitle'),
    feeder: feederOf(control.meters),
    hasPower: (ids) => control.meters.some((m) => isLive(m) && ids.includes(m.id)),
    power,
    mark(id, wrap = false) {
      const text = alertOf(id);
      return text ? html` <span data-meter-alert title=${mt('hasAlert', { name: text })} style=${wrap ? `${WARN};white-space:normal` : WARN}><sw-icon name="warning" size="14" style="flex:none"></sw-icon>${text}</span>` : null;
    },
    silentTile: () => html`<a href=${controlHref({ view: 'alerts', kind: 'silent' })} data-silent-alerts aria-label=${mt('alerts')} title=${mt('alerts')}
      style="position:absolute;inset:0;display:flex;align-items:center;justify-content:flex-end;padding-inline:var(--sw-s-4);border-radius:inherit;color:var(--sw-warning-text)"><sw-icon name="chevron" size="18"></sw-icon></a>`,
    allValues: (id) => html`<a class="btn sm" data-meter-all href=${meterHref(id, 'meters')}><sw-icon name="activity" size="16"></sw-icon>${mt('allValues')}</a>`,
    // the hit area (32 px, 44 for touch) reaches into the padding of the cell, so a desktop row is as high as one without a link
    name: (id, name, accountId) => html`<a class="lnk" data-content data-meter-link=${id} href=${meterHref(id, `account:${accountId}`)} style="color:var(--sw-accent-text);font-weight:var(--sw-fw-semibold);text-decoration:none;margin-block:-0.375rem">${meter(id)?.name ?? name}</a>`,
    customer(customerId) {
      const mine = control.meters.filter((m) => m.customerId === customerId);
      if (!mine.length) return null;
      return html`<b class="h3">${mt('meters')}</b>
        <div class="list" data-customer-meters>${mine.map((m) => html`<a class="li" data-content href=${meterHref(m.id, `customer:${customerId}`)}><div class="grow"><div class="t1">${m.name}</div><div class="t2">${[m.floorName, alertOf(m.id)].filter(Boolean).join(' · ')}</div></div>
          ${m.status === 'reporting' ? (isLive(m) ? html`<b>${power(m.id)}</b>` : nothing) : html`<span class="chip ${STATUS_CLASS[m.status]}" data-tone=${toneOf(STATUS_CLASS[m.status])}>${STATUS_LABEL[m.status]}</span>`}</a>`)}</div>`;
    },
  };
}
