import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import type { ReportModel, SectionId } from '../api/insights';
import { ix, type IxKey, type IxLang } from '../i18n/insights';
import { counted } from '../i18n/core';
import { deviceLabel, fmtChange, fmtDayText, fmtHM, fmtMoney, fmtNum, fmtPct, fmtWhen, monthLabel, reportFigures, shiftMonth } from './model';

/**
 * CR-INSIGHT215: the in-page preview of the monthly building report - the SAME model the PDF is made from, one section after the other in
 * the report's own language (the preview speaks the language the PDF will). Pure rendering: the screen owns the data and the picks.
 * Counts and names only: no person, no entity id.
 */
interface PreviewOptions {
  /** The sections to draw (picked and not left out by the server), in report order. */
  sections: readonly SectionId[];
  /** Links in the doors / waste headers and the "not configured" row. */
  canDoors: boolean;
  canWaste: boolean;
  canManage: boolean;
}

const th = (lang: IxLang, k: IxKey, cls = '') => html`<th class=${cls}>${ix(k, undefined, lang)}</th>`;

/** MONTHLY-REPORT-EMAIL-2650: the 2.64.0 sections draw the shared table (bare inside the section, read only; a few short columns keep
 * their grid on a phone). `hook` names it for the specs. */
function grid<R extends object>(cols: TableColumn<R>[], rows: readonly R[], hook: string): TemplateResult {
  const keyed = rows.map((r, i) => ({ id: String(i), ...r }));
  return html`<sw-table bare static-rows keep-columns data-preview-table=${hook} .columns=${cols as unknown as TableColumn[]}
    .rows=${keyed as unknown as Record<string, unknown>[]}></sw-table>`;
}
const numCol = <R,>(key: string, label: string, value: (r: R) => string, hideBelow?: 'phone' | 'tablet'): TableColumn<R> => ({ key, label, kind: 'num', render: value, ...(hideBelow ? { hideBelow } : {}) });

function figures(model: ReportModel, lang: IxLang): TemplateResult | typeof nothing {
  const figs = reportFigures(model, lang);
  if (figs.length) {
    return html`<div class="figs">${figs.map(
      (f) => html`<div class="fig" data-fig=${f.id}><div class="l">${ix(f.label, undefined, lang)}</div>
        <div class="v">${f.value}${f.unit ? html` <small>${ix(f.unit, undefined, lang)}</small>` : nothing}</div>
        ${f.note ? html`<div class="d ${f.tone === 'up' ? 'up' : f.tone === 'down' ? 'down' : 'muted'}">${f.note}</div>` : nothing}</div>`,
    )}</div>`;
  }
  const lines = model.data.summary ?? [];
  return lines.length ? html`<div class="tw"><table class="sumtab"><tbody>${lines.map((l) => html`<tr><td>${l.title}</td><td>${l.text}</td></tr>`)}</tbody></table></div>` : nothing;
}

function sectionBody(s: SectionId, model: ReportModel, lang: IxLang, o: PreviewOptions): { head: string; right?: TemplateResult | string; body: TemplateResult | typeof nothing } {
  const d = model.data;
  const T = (k: IxKey, v?: Record<string, string | number>) => ix(k, v, lang);
  const head = T(`sec_${s}` as IxKey);
  // FIX-UTIL3-2571 (review CU3-06): the doors / waste sections read the 30-day state history - its covered span is stated
  const historyNote = (x: { history_from?: string | null; has_history?: boolean }) =>
    x.has_history === false
      ? html`<div class="muted" data-history="none">${T('noHistory')}</div>`
      : x.history_from
        ? html`<div class="muted" data-history="partial">${T('partialHistory', { d: fmtWhen(x.history_from) })}</div>`
        : nothing;
  switch (s) {
    case 'summary':
      return { head, right: d.energy?.available ? T('vsMonth', { m: monthLabel(shiftMonth(model.month, -1), lang) }) : '', body: figures(model, lang) };
    case 'tickets': {
      const t = d.tickets;
      if (!t) return { head, body: nothing };
      return {
        head,
        right: t.median_close_h !== null ? T('medianClose', { h: fmtNum(t.median_close_h, 1) }) : '',
        body: html`<div class="figs" style="margin-block-end:12px">
            <div class="fig"><div class="l">${T('opened')}</div><div class="v">${fmtNum(t.opened)}</div></div>
            <div class="fig"><div class="l">${T('closed')}</div><div class="v">${fmtNum(t.closed)}</div></div>
            <div class="fig"><div class="l">${T('openAtEnd')}</div><div class="v">${fmtNum(t.open_end)}</div></div>
            <div class="fig"><div class="l">${T('overdue')}</div><div class="v">${fmtNum(t.overdue)}</div></div></div>
          ${t.by_department.length ? html`<div class="tw"><table><thead><tr>${th(lang, 'department')}${th(lang, 'opened', 'n')}${th(lang, 'closed', 'n')}</tr></thead>
            <tbody>${t.by_department.map((r) => html`<tr><td>${r.name}</td><td class="n">${r.opened}</td><td class="n">${r.closed}</td></tr>`)}</tbody></table></div>` : nothing}
          ${t.oldest_open.length ? html`<div class="tw" style="margin-block-start:12px"><table><thead><tr>${th(lang, 'number')}${th(lang, 'department')}${th(lang, 'daysOpen', 'n')}</tr></thead>
            <tbody>${t.oldest_open.map((r) => html`<tr><td class="num">${r.number}</td><td>${r.department}</td><td class="n">${r.age_days}</td></tr>`)}</tbody></table></div>` : nothing}`,
      };
    }
    case 'energy': {
      const e = d.energy;
      if (!e) return { head, body: nothing };
      if (!e.available) return { head, body: html`<div class="muted">${T('noData')}</div>` };
      const ch = e.change_pct;
      const virtual = e.virtual_kwh ?? null;
      const total = virtual === null ? `${fmtNum(e.total_kwh)} ${T('kwh')}` : '–';
      return {
        head,
        right: html`<span class="num">${total}</span>`,
        body: html`<div class="split"><div class="tw"><table><thead><tr>${th(lang, 'meter')}${th(lang, 'kwh', 'n')}${th(lang, 'prevMonthCol', 'n')}${th(lang, 'lastYear', 'n hide-m')}</tr></thead>
            <tbody>${e.meters.map((m) => html`<tr><td>${m.name}</td><td class="n">${fmtNum(m.kwh)}</td><td class="n">${fmtNum(m.prev_kwh)}</td><td class="n hide-m">${fmtNum(m.last_year_kwh)}</td></tr>`)}</tbody></table></div>
          <table class="sumtab"><tbody>
            <tr><td>${T('total')}</td><td class="n">${total}</td></tr>${virtual === null ? nothing : html`
            <tr data-virtual><td>${T('virtualMeter')}</td><td class="n">${fmtNum(virtual)} ${T('kwh')}</td></tr>`}
            <tr><td>${T('prevMonthCol')}</td><td class="n">${(e.prev_virtual_kwh ?? null) === null ? `${fmtNum(e.prev_total_kwh)} ${T('kwh')}` : `– (${T('virtualSum', { n: fmtNum(e.prev_virtual_kwh) })})`}</td></tr>
            <tr><td>${T('change')}</td><td class="n ${ch !== null && ch !== undefined ? (ch > 0 ? 'up' : ch < 0 ? 'down' : '') : ''}">${fmtChange(ch, lang)}</td></tr>
          </tbody></table></div>`,
      };
    }
    case 'elevators': {
      const e = d.elevators;
      if (!e) return { head, body: nothing };
      return {
        head,
        right: html`<span class="num">${fmtHM(e.down_min)}</span>`,
        body: html`<div class="tw"><table><thead><tr>${th(lang, 'elevator')}${th(lang, 'faultCol', 'n')}${th(lang, 'outCol', 'n')}${th(lang, 'fireCol', 'n hide-m')}</tr></thead>
          <tbody>${e.items.map((i) => html`<tr><td>${i.name}${i.history_from ? html` <span class="muted">· ${T('historyFrom', { d: fmtWhen(i.history_from) })}</span>` : nothing}</td>
            <td class="n">${fmtHM(i.fault_min)}</td><td class="n">${fmtHM(i.out_min)}</td><td class="n hide-m">${fmtHM(i.fire_min)}</td></tr>`)}</tbody></table></div>`,
      };
    }
    case 'generator': {
      const g = d.generator;
      if (!g) return { head, body: nothing };
      const runs = g.runs;
      const alerts = g.alerts !== false;
      const runsTable = runs
        ? html`<div class="tw" data-gen-runs><table><thead><tr>${th(lang, 'device')}${th(lang, 'runsCol', 'n')}${th(lang, 'runHoursCol', 'n')}${th(lang, 'longestCol', 'n hide-m')}${th(lang, 'meterCol', 'n hide-m')}</tr></thead>
            <tbody>${runs.devices.map((x) => html`<tr><td>${x.name}</td><td class="n">${x.runs}</td><td class="n">${fmtNum(x.hours, 1)}</td><td class="n hide-m">${x.runs ? x.longest_min : '-'}</td><td class="n hide-m">${x.meter_hours === null ? '-' : fmtNum(x.meter_hours, 1)}</td></tr>`)}</tbody></table></div>`
        : nothing;
      const alertsTable = !alerts
        ? nothing
        : g.devices.length
          ? html`<div class="tw" data-gen-alerts><table><thead><tr>${th(lang, 'device')}${th(lang, 'critical', 'n')}${th(lang, 'alertCol', 'n')}${th(lang, 'info', 'n')}${th(lang, 'total', 'n')}</tr></thead>
            <tbody>${g.devices.map((x) => html`<tr><td>${x.name}</td><td class="n">${x.critical}</td><td class="n">${x.alert}</td><td class="n">${x.info}</td><td class="n">${x.total}</td></tr>`)}</tbody></table></div>`
          : runs ? nothing : html`<div class="muted">${T('none')}</div>`;
      return {
        head,
        right: html`<span class="num">${runs ? `${runs.runs} · ${fmtNum(runs.hours, 1)} ${T('hoursShort')}` : g.total}</span>`,
        body: html`${runsTable}${alertsTable}`,
      };
    }
    case 'temperature': {
      const x = d.temperature;
      if (!x) return { head, body: nothing };
      return {
        head,
        right: html`<span class="num">${x.alarms}</span>`,
        body: x.units.length
          ? html`<div class="tw"><table><thead><tr>${th(lang, 'unit')}${th(lang, 'alarms', 'n')}${th(lang, 'warnings', 'n')}${th(lang, 'outOfRange', 'n hide-m')}${th(lang, 'offline', 'n hide-m')}</tr></thead>
            <tbody>${x.units.map((u) => html`<tr><td>${u.name}</td><td class="n">${u.alarms}</td><td class="n">${u.warnings}</td><td class="n hide-m">${fmtHM(u.out_min)}</td><td class="n hide-m">${u.offline || '-'}</td></tr>`)}</tbody></table></div>`
          : html`<div class="muted">${T('none')}</div>`,
      };
    }
    case 'doors': {
      const x = d.doors;
      if (!x) return { head, body: nothing };
      const link = o.canDoors ? html`<a class="muted" href="#/infra/doors" data-go="doors">${counted(fmtNum(x.total.openings), T('openings'))}</a>` : html`<span class="muted num">${counted(fmtNum(x.total.openings), T('openings'))}</span>`;
      if (x.configured && x.has_history === false) return { head, body: historyNote(x) }; // CU3-06: not "0 of 0"
      return {
        head,
        right: x.configured ? link : '',
        body: x.configured
          ? html`${historyNote(x)}<div class="tw"><table><thead><tr>${th(lang, 'door')}${th(lang, 'openings', 'n')}${th(lang, 'unexplained', 'n')}${th(lang, 'unverifiable', 'n')}</tr></thead>
            <tbody>${x.doors.map((r) => html`<tr><td>${r.name}</td><td class="n">${r.openings}</td>
              <td class="n">${r.unexplained ? html`<span class="state s-bad">${r.unexplained}</span>` : 0}</td>
              <td class="n">${r.unverifiable ? html`<span class="state s-unk">${r.unverifiable}</span>` : 0}</td></tr>`)}</tbody></table></div>`
          : html`<div class="muted">${T('notConfigured')}${o.canManage ? html` · <a href="#/system/infra/insights">${T('toSettings')}</a>` : nothing}</div>`,
      };
    }
    case 'cameras': {
      const c = d.cameras;
      if (!c) return { head, body: nothing };
      return {
        head,
        right: html`<span class="num">${counted(fmtNum(c.events), T('events'))}</span>`,
        // REPORT-MORE-2670: cameras a deny takes away - how many, never which (building_report.section_html, `rec_hidden`)
        body: html`${c.hidden ? html`<div class="muted" data-hidden-note>${T('recHidden', { n: c.hidden })}</div>` : nothing}${c.top.length
          ? html`<div class="tw"><table><thead><tr>${th(lang, 'cameraOrRecorder')}${th(lang, 'events', 'n')}${th(lang, 'minutes', 'n')}</tr></thead>
            <tbody>${c.top.map((r) => html`<tr><td>${r.name ?? T('recorder')}</td><td class="n">${r.count}</td><td class="n">${r.minutes}</td></tr>`)}</tbody></table></div>`
          : html`<div class="muted">${T('none')}</div>`}`,
      };
    }
    // MONTHLY-REPORT-EMAIL-2650: the 2.64.0 sections (each is in the model only when it holds data - an empty one is `no_data`)
    case 'water': {
      const x = d.water;
      if (!x) return { head, body: nothing };
      return {
        head,
        right: x.available ? html`<span class="num">${fmtNum(x.total_m3, 1)} ${T('m3')}</span>` : html`<span class="num">${counted(x.alerts, T('waterAlerts'))}</span>`,
        body: html`${x.available ? grid<(typeof x.meters)[number]>([
            { key: 'name', label: T('waterMeter'), render: (m) => m.name },
            numCol('m3', T('m3'), (m) => fmtNum(m.m3, 1)),
            numCol('prev', T('prevMonthCol'), (m) => fmtNum(m.prev_m3, 1)),
            numCol('ly', T('lastYear'), (m) => fmtNum(m.last_year_m3, 1), 'phone'),
          ], x.meters, 'water') : nothing}
          ${x.alert_kinds.length ? grid<(typeof x.alert_kinds)[number]>([
            { key: 'kind', label: T('waterAlerts'), render: (k) => T(`wk_${k.kind}` as IxKey) },
            numCol('n', T('countCol'), (k) => String(k.count)),
          ], x.alert_kinds, 'water-alerts') : nothing}`,
      };
    }
    case 'incidents': {
      const x = d.incidents;
      if (!x) return { head, body: nothing };
      return {
        head,
        right: x.median_ack_min !== null ? T('medianAck', { t: fmtHM(x.median_ack_min) }) : '',
        body: html`<div class="figs" style="margin-block-end:var(--sw-s-3)">
            <div class="fig"><div class="l">${T('opened')}</div><div class="v">${fmtNum(x.opened)}</div></div>
            <div class="fig"><div class="l">${T('closed')}</div><div class="v">${fmtNum(x.closed)}</div></div>
            <div class="fig"><div class="l">${T('openAtEndInc')}</div><div class="v">${fmtNum(x.open_end)}</div></div>
            <div class="fig"><div class="l">${T('medianCloseInc')}</div><div class="v">${fmtHM(x.median_close_min)}</div></div></div>
          ${x.by_source.length ? grid<(typeof x.by_source)[number]>([
            { key: 'source', label: T('sourceCol'), render: (r) => T(`src_${r.source}` as IxKey) },
            numCol('n', T('countCol'), (r) => String(r.count)),
          ], x.by_source, 'incident-sources') : nothing}
          ${x.by_floor.length ? grid<(typeof x.by_floor)[number]>([
            { key: 'floor', label: T('floorCol'), render: (r) => r.name ?? T('wholeSite') },
            numCol('n', T('countCol'), (r) => String(r.count)),
          ], x.by_floor, 'incident-floors') : nothing}`,
      };
    }
    case 'costs': {
      const x = d.costs;
      if (!x) return { head, body: nothing };
      return {
        head,
        right: html`<span class="num">${counted(x.claims, T('claimsCol'))}</span>`,
        body: html`${grid<(typeof x.totals)[number]>([
            { key: 'cur', label: T('currencyCol'), render: (t) => t.currency },
            numCol('ok', T('approvedCol'), (t) => fmtMoney(t.approved_minor, t.currency)),
            numCol('wait', T('pendingCol'), (t) => fmtMoney(t.pending_minor, t.currency)),
            numCol('n', T('claimsCol'), (t) => String(t.claims), 'phone'),
          ], x.totals, 'costs')}
          ${x.departments.length ? grid<(typeof x.departments)[number]>([
            { key: 'dept', label: T('department'), render: (r) => r.name || '-' },
            numCol('ok', T('approvedCol'), (r) => fmtMoney(r.approved_minor, r.currency)),
            numCol('wait', T('pendingCol'), (r) => fmtMoney(r.pending_minor, r.currency)),
          ], x.departments, 'cost-departments') : nothing}`,
      };
    }
    case 'uptime': {
      const x = d.uptime;
      if (!x) return { head, body: nothing };
      type Up = (typeof x.lowest)[number];
      const upCols = (first: IxKey): TableColumn<Up>[] => [
        { key: 'name', label: T(first), render: (r) => r.name },
        { key: 'pct', label: T('availabilityCol'), kind: 'num', render: (r) => (r.pct < 99 ? html`<span class="chip" data-tone="bad" data-nodot>${fmtPct(r.pct)}</span>` : fmtPct(r.pct)) },
        numCol('n', T('outagesCol'), (r) => String(r.outages)),
        numCol('down', T('downCol'), (r) => fmtHM(r.down_min), 'phone'),
      ];
      const recsDown = x.recorders.filter((r) => r.pct < 100);
      const wait = x.wait_min ?? { camera: 2, recorder: 5 };
      // the day, as the PDF writes it: REPORT-MORE-2670 (review F5) the site's local day the server sends, else (an older model) the UTC text's
      const from = x.measured_from ? fmtDayText(x.measured_from_day ?? x.measured_from.slice(0, 10)) : '';
      // review R1-2: the recorders' alerts off - the line of a month without an outage speaks of the cameras (building_report_extra.all_up_text);
      // REPORT-MORE-2670: with cameras not shown, of the cameras shown
      const fullKey = x.hidden ? 'upAllFullShown' : wait.recorder === null ? 'upAllFullCameras' : 'upAllFull';
      const full = from ? T(`${fullKey}From` as IxKey, { d: from }) : T(fullKey);
      const upgraded = x.spared && x.upgrade_at ? fmtDayText(x.upgrade_day ?? x.upgrade_at.slice(0, 10)) : ''; // review R1-1 (building_report_extra.old_note)
      // review R1-5: the first recorder's own alert can tell it sooner than the others' - a range (building_report_extra.wait_text)
      const recWait = wait.recorder_low !== undefined && wait.recorder_low !== null ? T('upRange', { a: wait.recorder_low, b: String(wait.recorder) }) : String(wait.recorder);
      // review F4: the line of a month without an outage is decided by the count of outages (building_report_extra.all_up), not by a rounded 100 %
      return {
        head,
        right: html`<span class="num">${fmtPct(x.avg_pct)}</span>`,
        body: html`${from ? html`<div class="muted" data-measured="partial">${T('upMeasuredFrom', { d: from })}</div>` : nothing}
          ${x.hidden ? html`<div class="muted" data-hidden-note>${T('recHidden', { n: x.hidden })}</div>` : nothing}
          ${!x.outages && !x.lowest.length && !recsDown.length ? html`<div class="muted" data-uptime-full>${full}</div>` : nothing}
          ${x.lowest.length ? grid(upCols('cameraCol'), x.lowest, 'uptime-cameras') : nothing}
          ${recsDown.length ? grid(upCols('recorder'), recsDown, 'uptime-recorders') : nothing}
          <div class="muted up-note" data-up-note>${T(wait.recorder === null ? 'upNoteCameras' : 'upNote', { c: String(wait.camera), r: recWait })}</div>
          ${upgraded ? html`<div class="muted up-note" data-up-old>${T('upOldNote', { d: upgraded })}</div>` : nothing}`,
      };
    }
    // REPORTS-FLAKES-2641: the recording proof, the PDF's columns (building_report.recording_html); in the model only when a night was checked.
    // PROOF-FIX-2641: and the PDF's remarks, in its own words (tests/test_recording_proof_review_2641.py compares the two packs)
    case 'recording': {
      const x = d.recording;
      if (!x) return { head, body: nothing };
      const t = x.totals;
      type Rec = (typeof x.cameras)[number];
      const bad = (v: string) => html`<span class="chip" data-tone="bad" data-nodot>${v}</span>`;
      const kept = (r: Rec) => (r.days_kept_min === null && r.days_kept_last === null ? '-' : `${fmtNum(r.days_kept_min, 1)} / ${fmtNum(r.days_kept_last, 1)}`);
      return {
        head,
        right: T('recPeriod', { a: fmtDayText(x.first_day), b: fmtDayText(x.last_day) }),
        body: html`<div class="figs" style="margin-block-end:var(--sw-s-3)">
            <div class="fig"><div class="l">${T('recCameras')}</div><div class="v">${fmtNum(t.cameras)}</div></div>
            <div class="fig"><div class="l">${T('recGaps')}</div><div class="v">${fmtNum(t.gaps)}</div></div>
            <div class="fig"><div class="l">${T('recBelow')}</div><div class="v">${fmtNum(t.below)}</div></div>
            <div class="fig"><div class="l">${T('recUnknown')}</div><div class="v">${fmtNum(t.unknown_days)}</div></div></div>
          ${t.hidden ? html`<div class="muted" data-rec-note="hidden">${T('recHidden', { n: t.hidden })}</div>` : nothing}
          ${t.clean ? html`<div class="muted" data-rec-clean>${T(t.hidden ? 'recCleanShown' : 'recClean')}</div>` : nothing}
          ${t.events_days ? html`<div class="muted" data-rec-note="weaker">${T('recEvents', { n: t.events_days })}</div>` : nothing}
          ${t.filling ? html`<div class="muted" data-rec-note="filling">${T('recFilling', { n: t.filling })}</div>` : nothing}
          ${grid<Rec>([
            { key: 'name', label: T('cameraCol'), render: (r) => r.name },
            numCol('nights', T('recNights'), (r) => `${r.days_checked}/${t.days}`, 'phone'),
            numCol('hours', T('recHours'), (r) => fmtNum(r.recorded_s / 3600, 1), 'phone'),
            { key: 'gaps', label: T('recGaps'), kind: 'num', render: (r) => (r.gaps ? bad(String(r.gaps)) : r.events_days ? T('recPartly') : '0') },
            numCol('gap_time', T('recGapTime'), (r) => fmtHM(r.gap_s / 60), 'phone'),
            { key: 'kept', label: T('recKept'), kind: 'num', render: (r) => (r.below_days ? bad(kept(r)) : kept(r)) },
            numCol('target', T('recTarget'), (r) => String(r.target_days), 'phone'),
          ], x.cameras, 'recording')}
          <div class="muted up-note">${T('recNote', { m: x.gap_min })}</div>`,
      };
    }
    case 'waste': {
      const w = d.waste;
      if (!w) return { head, body: nothing };
      const hours = (w.minutes.empty_room + w.minutes.after_hours) / 60;
      const link = o.canWaste ? html`<a class="muted" href="#/infra/waste" data-go="waste">${fmtNum(hours, 0)} ${T('hoursShort')}</a>` : html`<span class="muted num">${fmtNum(hours, 0)}</span>`;
      return {
        head,
        right: w.has_history === false ? '' : link,
        body: html`${historyNote(w)}${w.has_history === false ? nothing : w.top.length
          ? html`<div class="tw"><table><thead><tr>${th(lang, 'place')}${th(lang, 'device', 'hide-m')}${th(lang, 'kind')}${th(lang, 'minutes', 'n')}</tr></thead>
            <tbody>${w.top.map((r) => html`<tr><td>${r.area ?? r.name}</td><td class="hide-m">${r.area ? r.name : ''}</td><td>${T(r.kind === 'empty_room' ? 'kEmpty' : 'kAfter')} · ${T(deviceLabel(r.domain))}</td><td class="n">${fmtHM(r.minutes)}</td></tr>`)}</tbody></table></div>`
          : html`<div class="muted">${T('none')}</div>`}
          ${w.anomalies ? html`<div class="tw" style="margin-block-start:12px"><table><thead><tr>${th(lang, 'meter')}${th(lang, 'kNight')}${th(lang, 'kwh', 'n')}</tr></thead>
            <tbody>${w.anomaly_top.map((r) => html`<tr><td>${r.name}</td><td class="date">${r.night}</td><td class="n">${fmtNum(r.kwh, 1)} / ${fmtNum(r.baseline_kwh, 1)}</td></tr>`)}</tbody></table></div>` : nothing}`,
      };
    }
  }
}

export function renderPreview(model: ReportModel, o: PreviewOptions): TemplateResult {
  const lang = model.lang;
  return html`<div class="doc rep-data" dir=${lang === 'he' ? 'rtl' : 'ltr'} data-report-doc data-lang=${lang}>
    ${o.sections.map((s) => {
      const r = sectionBody(s, model, lang, o);
      return html`<section class="rs" data-sec=${s}><div class="rh"><h2>${r.head}</h2>${r.right ? html`<span class="muted">${r.right}</span>` : nothing}</div>${r.body}</section>`;
    })}
  </div>`;
}
