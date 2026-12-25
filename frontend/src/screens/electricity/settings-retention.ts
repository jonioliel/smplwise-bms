import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-button';
import '../../components/sw-field';
import '../../components/sw-icon';
import '../../components/sw-state-panel';
import { describeError } from '../../api/client';
import { confirmDialog } from '../../components/confirm-dialog';
import { estimateBytes, getRetention, putRetention, RETENTION_RANGES, type EnergySettings, type RetentionKey, type RetentionPatch } from '../../api/electricity-meters';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../../electricity/access';
import { fmtDate, fmtMb } from '../../electricity/format';
import { cuts, fullBytes, usedBytes } from '../../electricity/retention-logic';
import { elecCss } from '../../electricity/styles';
import { SkinController } from '../../design/skin';
import { now } from '../../meter-control/time';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { tr } from '../../i18n/msg/screens';

interface RowDef {
  key: RetentionKey;
  label: string;
}

/** METER-SETTINGS-2790: what the meters measure, what was used, and the bills - each kind with how long it is kept. */
const GROUPS: { title: string; rows: RowDef[] }[] = [
  { title: tr('מדידות חשמל'), rows: [
    { key: 'measure_detail_days', label: tr('מדידות, כל 5 דקות') },
    { key: 'measure_summary_months', label: tr('סיכום לכל שעה') },
  ] },
  { title: tr('צריכה'), rows: [
    { key: 'raw_retention_days', label: tr('קריאות גולמיות') },
    { key: 'interval_retention_months', label: tr('נתוני רבע שעה') },
  ] },
  { title: tr('חשבונות'), rows: [
    { key: 'bill_retention_years', label: tr('חשבונות וקבצי PDF') },
    { key: 'draft_retention_days', label: tr('טיוטות שלא הונפקו') },
  ] },
];
const ROWS: RowDef[] = GROUPS.flatMap((g) => g.rows);

/** I18N-EN-SWITCH-2438: the range units (api/electricity-meters.ts writes them in Hebrew) as the interface's language shows them. */
const UNIT_TEXT: Record<string, string> = { 'ימים': tr('ימים'), 'חודשים': tr('חודשים'), 'שנים': tr('שנים') }; // i18n-keep: keys matched against the units the api writes in Hebrew

/** The file of the measurements is not made smaller after a deletion; the file of the counters is, at night (services/energy_sampler.janitor). */
const STAYS: ReadonlySet<RetentionKey> = new Set(['measure_detail_days', 'measure_summary_months']);

/**
 * הגדרות › תשתיות › שמירת נתונים (CR-023 section 15, mockups "שמירת נתונים" and "ערך מחוץ לטווח"): how long raw readings, quarter-hour data and bills with
 * their files are kept, with the size in use per class, an estimate for the value being typed, and the range error. The three retention classes
 * need `system.configure`; the drafts need `energy.manage`. The server checks the ranges again.
 * METER-SETTINGS-2790: the measurements and their hourly summary too, what the state history of the installation keeps (a fixed time), the size when
 * every time is full beside what is free on the disk, and a shorter time says from what date it deletes and asks before it is saved.
 */
@customElement('elec-settings-retention')
export class ElecSettingsRetention extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private data: EnergySettings | null = null;
  @state() private phase: 'loading' | 'ready' | 'error' = 'loading';
  @state() private error = '';
  @state() private values: Partial<Record<RetentionKey, string>> = {};
  @state() private saving = false;
  @state() private saveError = '';
  @state() private saved = false;
  @state() private access: EnergyAccess = energyAccess();
  private stop?: () => void;

  static styles = [
    elecCss,
    css`
      :host {
        display: block;
        max-inline-size: 870px;
      }
      /* the two times of a kind stand side by side: the whole page, with its button, is in view on a desktop */
      .list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr));
      }
      .rowx {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 10px 16px;
        padding: 12px 14px;
        /* R5-MEDIA-ENERGY-297: an option row is a well (a tone step, no outlined box inside the card) */
        background: var(--sw-surface-2);
        border: 1px solid transparent;
        border-radius: var(--sw-r-md);
      }
      .rowx .grow {
        flex: 1 1 160px;
        min-inline-size: 0;
      }
      .rowx .fld {
        flex: 0 0 130px;
      }
      .rowx .t1 {
        font-weight: var(--sw-fw-bold);
        font-size: var(--sw-fs-md);
        color: var(--sw-heading);
      }
      .rowx .t2 {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .rowx .t2 .num {
        white-space: nowrap;
      }
      .cut {
        flex: 1 1 100%;
        display: flex;
        gap: var(--sw-s-2);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
      }
      .cut sw-icon {
        flex: none;
      }
      .tiles {
        grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
        margin-block-end: var(--sw-s-4);
      }
      h3 {
        font-size: var(--sw-fs-md);
        margin-block: var(--sw-s-4) var(--sw-s-2);
      }
      .fixed {
        flex: 0 0 auto;
        align-self: center;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
      }
      .foot {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-block-start: 14px;
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      /* POLISH4-WP8 (owner Q7): on a phone the save row stays in view while the long list of data kinds scrolls under it (the settings
         kit's .foot.sticky look, styles/settings.ts); an option row's number field takes its own line */
      @media (max-width: 767px) {
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: 10px var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
        .rowx .fld {
          flex: 1 1 100%;
        }
        .tile:first-child {
          grid-column: 1 / -1;
        }
      }
    `,
    bubbleChrome,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onEnergyAccess((a) => (this.access = a));
    void this.load();
  }

  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private async load() {
    this.phase = 'loading';
    try {
      const d = await getRetention();
      this.data = d;
      this.values = Object.fromEntries(ROWS.map((r) => [r.key, String(d[r.key])]));
      this.phase = 'ready';
    } catch (err) {
      this.error = describeError(err);
      this.phase = 'error';
    }
  }

  private editable(r: RowDef): boolean {
    return !!this.data?.editable[r.key];
  }

  private problem(r: RowDef): string {
    const raw = (this.values[r.key] ?? '').trim();
    const range = this.data?.ranges[r.key] ?? RETENTION_RANGES[r.key];
    const n = Number(raw);
    if (raw === '' || !Number.isInteger(n) || n < range.min || n > range.max) return tr('הערך חייב להיות בין {min} ל-{max}', { min: range.min, max: range.max });
    return '';
  }

  private changed(): RetentionPatch {
    const out: RetentionPatch = {};
    if (!this.data) return out;
    for (const r of ROWS) {
      const n = Number(this.values[r.key]);
      if (this.editable(r) && !this.problem(r) && n !== this.data[r.key]) out[r.key] = n;
    }
    return out;
  }

  private async save() {
    const patch = this.changed();
    if (!this.data || !Object.keys(patch).length || this.saving) return;
    const gone = cuts(this.data, patch, now());
    if (gone.length && !(await confirmDialog({ heading: tr('קיצור התקופה מוחק נתונים'), body: this.goneText(gone), confirmLabel: tr('קיצור ומחיקה'), danger: true }))) return;
    this.saving = true;
    this.saveError = '';
    this.saved = false;
    try {
      this.data = await putRetention(patch);
      this.values = Object.fromEntries(ROWS.map((r) => [r.key, String(this.data![r.key])]));
      this.saved = true;
    } catch (err) {
      this.saveError = describeError(err);
    } finally {
      this.saving = false;
    }
  }

  /** What a shorter time deletes, one kind a line, each with its date. */
  private goneText(gone: ReturnType<typeof cuts>): TemplateResult {
    const label = (k: RetentionKey) => ROWS.find((r) => r.key === k)?.label ?? '';
    return html`<ul style="margin:0 0 var(--sw-s-2);padding-inline-start:1.2em" data-retention-gone>${gone.map((g) => html`<li>${tr('{what}: יימחק מה שלפני {date}', { what: label(g.key), date: fmtDate(new Date(g.before).toISOString()) })}</li>`)}</ul>${tr('אי אפשר לשחזר אחרי המחיקה.')}`;
  }

  private renderRow(r: RowDef, d: EnergySettings, cut: number | undefined): TemplateResult {
    const range = { ...RETENTION_RANGES[r.key], ...d.ranges[r.key] };
    const err = this.editable(r) ? this.problem(r) : '';
    const n = Number(this.values[r.key]);
    const edited = !err && n !== d[r.key];
    return html`<div class="rowx" data-retention=${r.key}>
          <div class="grow"><div class="t1">${r.label}</div>
            <div class="t2">${tr('{min} עד {max}', { min: range.min, max: range.max })} · ${tr('בשימוש')} <span class="num" data-usage>${d.usage[r.key] == null ? '-' : fmtMb(d.usage[r.key]!)}</span>${edited && r.key !== 'draft_retention_days' ? html` · ${tr('הערכה לערך החדש')} <span class="num" data-estimate>${fmtMb(estimateBytes(r.key, n, d.meter_count))}</span>` : nothing}</div></div>
          <sw-field class="fld" unit=${UNIT_TEXT[range.unit] ?? range.unit}><input class="ltr ${err ? 'err' : ''}" inputmode="numeric" data-retention-input=${r.key} aria-label=${r.label} aria-invalid=${err ? 'true' : 'false'} ?disabled=${!this.editable(r)} .value=${this.values[r.key] ?? ''}
            @input=${(e: Event) => { this.saved = false; this.values = { ...this.values, [r.key]: (e.target as HTMLInputElement).value }; }} />
            ${err ? html`<div class="msg" role="alert" slot="message" data-retention-error=${r.key}>${err}</div>` : nothing}</sw-field>
          ${cut === undefined ? nothing : html`<div class="cut" role="status" data-retention-cut><sw-icon name="warning" size="16"></sw-icon><span>${tr('יימחק מה שלפני {date}', { date: fmtDate(new Date(cut).toISOString()) })}${STAYS.has(r.key) ? html`. <span data-retention-space>${tr('המקום בדיסק לא מתפנה, הוא ישמש לקריאות הבאות')}</span>` : nothing}</span></div>`}
        </div>`;
  }

  /** In use now, the most it can be with the times on the screen, and what is free on the disk. */
  private renderTiles(d: EnergySettings, patch: RetentionPatch): TemplateResult {
    const [used, full] = [usedBytes(d), fullBytes(d, patch)];
    const short = d.disk_free_bytes !== null && full - used > d.disk_free_bytes;
    const tile = (key: string, label: string, bytes: number, small: string | typeof nothing = nothing, warn = false) => {
      const [v, u] = fmtMb(bytes).split(' ');
      return html`<div class="tile" ?data-warn=${warn} data-size=${key}><div class="k">${label}</div><div class="v"><span class="num">${v}</span><span class="u">${u}</span></div>${small === nothing ? nothing : html`<div class="mut">${small}</div>`}</div>`;
    };
    return html`<div class="tiles">
      ${tile('used', tr('בשימוש עכשיו'), used, tr('{n} מונים', { n: d.meter_count }))}
      ${tile('full', tr('כשהתקופות יתמלאו, עד'), full)}
      ${d.disk_free_bytes === null ? nothing : tile('free', tr('פנוי בדיסק'), d.disk_free_bytes, short ? tr('לא יספיק לתקופות האלה') : nothing, short)}
    </div>`;
  }

  render() {
    if (!this.access.system && !this.access.manage) return html`<sw-state-panel state="forbidden" data-elec="retention" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'loading') return html`<div data-elec="retention" data-state="loading" aria-busy="true" class="card">${[0, 1, 2, 3].map(() => html`<div class="row" style="padding:12px 0"><div class="skl" style="inline-size:36%"></div><span class="sp"></span><div class="skl" style="inline-size:20%"></div></div>`)}</div>`;
    if (this.phase === 'error' || !this.data) return html`<div data-elec="retention" data-state="error"><sw-state-panel state="error" heading=${tr('לא ניתן לטעון את ההגדרות')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel></div>`;
    const d = this.data;
    const patch = this.changed();
    const hasChange = Object.keys(patch).length > 0;
    const anyProblem = ROWS.some((r) => this.editable(r) && this.problem(r));
    const gone = new Map(cuts(d, patch, now()).map((g) => [g.key, g.before]));
    const h = d.state_history;
    return html`<div data-elec="retention" data-state="ready" class="card">
      ${this.renderTiles(d, patch)}
      ${GROUPS.map((g) => {
        const rows = g.rows.filter((r) => !d.unnamed.includes(r.key));
        return rows.length ? html`<h3>${g.title}</h3><div class="list">${rows.map((r) => this.renderRow(r, d, gone.get(r.key)))}</div>` : nothing;
      })}
      ${h ? html`<h3>${tr('היסטוריה כללית')}</h3><div class="list"><div class="rowx" data-retention-fixed><div class="grow"><div class="t1">${tr('היסטוריית המצבים של המונים')}</div>
        <div class="t2">${tr('{n} חיישנים', { n: h.sensors })} · ${tr('עד')} <span class="num">${fmtMb(h.bytes)}</span> ${tr('ל־{t}', { t: tr('{n} יום', { n: h.days }) })}</div></div><span class="fixed">${tr('{t}, קבוע', { t: tr('{n} יום', { n: h.days }) })}</span></div></div>` : nothing}
      ${this.saveError ? html`<div class="alert err" role="alert" style="margin-block-start:12px" data-save-error>${this.saveError}</div>` : nothing}
      <div class="foot"><span class="mut" data-retention-kept>${d.split_days ? tr('נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים, וגם לא רבעי השעה של יום שהתחלק בין שני לקוחות.') : tr('נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים.')}</span><span class="sp"></span>
        ${this.saved ? html`<span class="ok" role="status" data-saved>${tr('נשמר')}</span>` : nothing}
        <sw-button variant="primary" data-retention-save ?disabled=${!hasChange || anyProblem || this.saving} @click=${() => void this.save()}>${tr('שמירה')}</sw-button></div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-settings-retention': ElecSettingsRetention;
  }
}
