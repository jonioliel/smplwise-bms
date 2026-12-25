import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-toggle';
import { confirmDialog } from '../components/confirm-dialog';
import type { SegmentedChange } from '../components/sw-segmented';
import { switchPress } from '../components/sw-toggle';
import { ApiError } from '../api/client';
import {
  changeDocument, documentPreview, publishDocument, publishVersion, uploadDocumentFile,
  type DocumentAudience, type DocumentCompose, type DocumentFile, type DocumentKind, type DocumentPreview, type DocumentPreviewInput, type TenantDocument, type TenantDocumentDetail,
} from '../api/tenants-documents';
import { tr } from '../i18n/msg/tenants-documents';
import { tmAny } from '../i18n/tenants-messages';
import type { TenantsKind } from '../i18n/tenants';
import { changedFields, rebase, take, type Facts, type Field } from './documents-draft';
import { audienceText, changeRefusal, codeOf, fileProblem, fileRefusal, floorUnits, kindName, notReachedText, num, seesText, sizeText, titleFromFile, toPeople, type Refusal } from './documents-logic';

const PREVIEW_DELAY_MS = 350;
/** A conversion this long gets a second sentence: the person knows that it goes on. */
const SLOW_MS = 6000;
const BUSY_MS = 4000;
const BUSY_TRIES = 15;
const FLOORS_WIDE = 5;
const FLOORS_PHONE = 4;

/** What was filled in for a document that is not published yet. The screen keeps it, so a dialog closed by mistake opens where it was. */
export interface DocumentDraft { file: DocumentFile | null; title: string; kind: DocumentKind; rule: string; floors: string[]; units: string[]; ask: boolean; notify: boolean;
  /** of a new version */
  changed: string; again: boolean }
export const newDraft = (c: DocumentCompose): DocumentDraft => ({ file: null, title: '', kind: c.kinds[0] ?? 'rules', rule: 'all', floors: [], units: [], ask: c.defaults.ask_read, notify: c.defaults.notify, changed: '', again: true });
const draftOf = (d: TenantDocument): DocumentDraft => ({ file: null, title: d.title, kind: d.kind, rule: d.audience.rule, floors: [...d.audience.floors], units: [...d.audience.units], ask: d.ask_read, notify: false, changed: '', again: true });

export interface DocumentSaved { detail: TenantDocumentDetail; mode: 'new' | 'version' | 'edit' }

/**
 * DOCUMENTS-OFFICE-2820: the dialog of a new document, of a new version and of a correction (the approved mockup, pictures 7). The file goes
 * up as soon as it is chosen; the server turns its pages into pictures before it answers, so the row of the file says that this is what
 * is happening, and what is wrong with a file that was not taken. Who sees it is the messages' own rule and floors; the server counts them
 * (the preview), and what is published equals what was shown: a changed audience answers with the new count and asks for another press.
 * A press while a publication is under way does nothing, and one that got no answer may be pressed again: the token is one-time.
 */
@customElement('tenants-document-form')
export class TenantsDocumentForm extends LitElement {
  @property() mode: 'new' | 'version' | 'edit' = 'new';
  @property({ attribute: false }) compose!: DocumentCompose;
  @property({ attribute: false }) doc: TenantDocument | null = null;
  @property({ attribute: false }) draft: DocumentDraft | null = null;
  @property() kind: TenantsKind = 'residential';
  @property({ type: Boolean, reflect: true }) phone = false;
  @state() private d!: DocumentDraft;
  /** what the document was when its correction began (or after another manager's change came in) */
  private base: DocumentDraft | null = null;
  /** this person's values of what both changed */
  private mine: DocumentDraft | null = null;
  @state() private theirs: Field[] = [];
  @state() private both: Field[] = [];
  @state() private stale = false;
  @state() private queued = false;
  @state() private sending: File | null = null;
  @state() private slow = false;
  @state() private refused: (Refusal & { name: string }) | null = null;
  @state() private preview: DocumentPreview | null = null;
  @state() private previewFor = '';
  @state() private previewError = '';
  @state() private busy = false;
  @state() private error = '';
  @state() private floorPage = 1;
  @state() private over = false;
  private lastFile: File | null = null;
  private upload: AbortController | null = null;
  private seq = 0;
  private timer = 0;
  private slowTimer = 0;

  static styles = css`
    :host { display: contents; }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-5); }
    :host([phone]) .two { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-3); }
    .form { display: grid; gap: var(--sw-s-3); align-content: start; min-inline-size: 0; }
    .form.one { grid-template-columns: minmax(0, 1fr); }
    h4 { margin: 0; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .file { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 4.5rem; box-sizing: border-box; padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2);
      border: thin solid transparent; min-inline-size: 0; }
    .file[data-file='none'] { border: thin dashed var(--sw-border-strong); }
    .file[data-over] { border-color: var(--sw-accent); background: var(--sw-accent-soft); }
    .file[data-file='refused'] { background: var(--sw-danger-soft, var(--sw-surface-2)); }
    .di { flex: none; inline-size: 2.5rem; block-size: 3rem; border-radius: var(--sw-r-sm); display: grid; place-items: center; background: var(--sw-surface); border: thin solid var(--sw-border); color: var(--sw-text-2); box-sizing: border-box; }
    .di.ok { color: var(--sw-success-text); }
    .di.bad { color: var(--sw-danger-text, var(--sw-danger)); }
    .tx { display: grid; gap: calc(var(--sw-s-1) / 2); min-inline-size: 0; flex: 1; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cut[dir='auto'], .fno b { text-align: -webkit-match-parent; text-align: match-parent; }
    small { color: var(--sw-text-2); font-size: var(--sw-fs-sm); line-height: 1.4; }
    .acts { display: flex; gap: var(--sw-s-1); flex: none; }
    .run { block-size: 0.25rem; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); overflow: hidden; margin-block-start: var(--sw-s-1); }
    .run i { display: block; block-size: 100%; inline-size: 40%; border-radius: inherit; background: var(--sw-accent); animation: run 1.1s linear infinite; }
    @keyframes run { from { transform: translateX(-110%); } to { transform: translateX(260%); } }
    @media (prefers-reduced-motion: reduce) { .run i { inline-size: 100%; animation: none; opacity: 0.6; } }
    .well { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 2.75rem; }
    .well span { flex: 1; min-inline-size: 0; }
    .pills { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); }
    button.pill, button.fno { font: inherit; font-size: var(--sw-fs-sm); min-block-size: 2.25rem; padding: 0 var(--sw-s-3); border: thin solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text); cursor: pointer;
      touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; transition: transform var(--sw-t-press) var(--sw-ease-out); }
    button.pill { border-radius: var(--sw-r-pill); }
    button.fno { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); border-radius: var(--sw-r-sm); font-variant-numeric: tabular-nums; min-inline-size: 0; }
    button.fno b, button.fno span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button.fno b { font-weight: var(--sw-fw-semibold); max-inline-size: 60%; }
    button.fno span { color: var(--sw-text-2); }
    button.pill:active, button.fno:active { transform: scale(0.98); }
    button.pill[aria-pressed='true'], button.fno[aria-pressed='true'], button.fno[aria-pressed='true'] span { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    button.pill:focus-visible, button.fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (hover: hover) and (pointer: fine) { button.pill:not([aria-pressed='true']):hover, button.fno:not([aria-pressed='true']):hover { background: var(--sw-surface-2); } }
    .floors { display: grid; gap: var(--sw-s-1); }
    :host([phone]) .floors { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .pg { display: flex; justify-content: center; }
    .sum { padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); color: var(--sw-accent-text); min-block-size: 1.5rem; }
    .sum b { display: block; font-weight: var(--sw-fw-semibold); }
    .sum small { color: inherit; display: block; }
    .diff { display: grid; gap: var(--sw-s-2); margin-block-end: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); }
    .diff .note { color: var(--sw-text); overflow-wrap: anywhere; }
    .pick { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); }
    .pick span { flex: 1 1 100%; }
    .sum[data-audience-change='wider'] { background: var(--sw-warning-soft); color: var(--sw-text); }
    .err { margin: 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    .note { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    @media (pointer: coarse) { button.pill, button.fno { min-block-size: var(--sw-touch); } }
    @media (prefers-reduced-motion: reduce) { button.pill, button.fno { transition: none; } }
  `;

  protected willUpdate(ch: PropertyValues<this>) {
    if (!this.hasUpdated || ch.has('mode')) {
      const of = this.doc && this.mode !== 'new' ? draftOf(this.doc) : null;
      this.base = of;
      this.d = this.mode !== 'edit' && this.draft ? this.draft : !of ? newDraft(this.compose) : { ...of, notify: this.mode === 'version' && this.compose.defaults.notify };
      if (this.unseen) this.d = { ...this.d, notify: false };
      this.schedule(true);
      return;
    }
    if (ch.has('doc') && this.doc && this.doc.revision !== ch.get('doc')?.revision) this.moved(this.doc);
    if (ch.has('compose') && this.gone.length) this.schedule(true);
  }

  /** The document changed under the form: what this person did not touch follows it, and what both changed is asked about. */
  private moved(doc: TenantDocument) {
    const now = draftOf(doc);
    if (this.mode === 'edit' && this.base) {
      const r = rebase(this.base, this.d, now);
      const mine = r.both.reduce((m, f) => take(f, this.d, m), this.mine ?? this.d);
      this.mine = mine;
      this.both = [...new Set([...this.both, ...r.both])];
      this.theirs = [...new Set([...this.theirs, ...r.theirs])].filter((f) => !this.both.includes(f));
      this.d = r.draft;
    }
    this.base = now;
    if (this.stale) this.error = this.both.length ? tr('המסמך השתנה בינתיים. בחרו מה לשמור.') : changeRefusal(this.staleBy);
    this.stale = false;
    this.schedule(true);
  }
  private staleBy: unknown = null;
  /** the server said that a chosen place is gone, whatever the document says of itself */
  @state() private lost = false;

  private settle(f: Field, whose: 'mine' | 'now') {
    this.both = this.both.filter((x) => x !== f);
    if (!this.both.length) this.error = '';
    if (whose === 'mine' && this.mine) this.set(take(f, this.mine, this.d));
  }

  disconnectedCallback() {
    window.clearTimeout(this.timer);
    window.clearTimeout(this.slowTimer);
    this.upload?.abort();
    super.disconnectedCallback();
  }

  private set(part: Partial<DocumentDraft>, count = true) {
    const was = this.d;
    this.d = { ...was, ...part };
    if (this.both.length) this.both = this.both.filter((f) => !changedFields(was, this.d).includes(f)); // set by hand: chosen
    this.error = '';
    if (this.mode !== 'edit') this.dispatchEvent(new CustomEvent<DocumentDraft>('draft', { detail: this.d }));
    if (count) this.schedule();
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  // ---------------------------------------------------------------- the file

  private pick(files: FileList | null | undefined) {
    const f = files?.[0];
    if (f) void this.send(f);
  }

  private async send(file: File) {
    this.upload?.abort();
    this.error = '';
    this.lastFile = file;
    const problem = fileProblem(file, this.compose.limits);
    if (problem) {
      this.set({ file: null }, false);
      this.refused = { text: problem, again: false, name: file.name };
      return;
    }
    const ctl = new AbortController();
    this.upload = ctl;
    this.refused = null;
    this.sending = file;
    this.slow = false;
    this.slowTimer = window.setTimeout(() => { this.slow = true; }, SLOW_MS);
    try {
      const r = await this.uploaded(file, ctl.signal);
      if (this.upload !== ctl) return;
      const title = this.d.title.trim() ? this.d.title : titleFromFile(r.file.name || file.name, this.compose.limits.title);
      this.set({ file: r.file, title });
    } catch (err) {
      if (this.upload !== ctl || ctl.signal.aborted) return;
      this.set({ file: null }, false);
      this.refused = { ...fileRefusal(err, this.compose.limits), name: file.name };
    } finally {
      if (this.upload === ctl) {
        window.clearTimeout(this.slowTimer);
        this.sending = null;
        this.queued = false;
        this.upload = null;
      }
    }
  }

  /** The server reads one file at a time. While it is busy (a file somebody just stopped, or another person's) this one waits its turn. */
  private async uploaded(file: File, signal: AbortSignal) {
    for (let left = BUSY_TRIES; ; left -= 1) {
      try {
        return await uploadDocumentFile(this.compose.building_id ?? '', file, signal);
      } catch (err) {
        if (codeOf(err) !== 'busy' || !left || signal.aborted) throw err;
        this.queued = true;
        await new Promise((go) => { window.setTimeout(go, BUSY_MS); });
        if (signal.aborted) throw err;
        this.queued = false;
      }
    }
  }

  private stop() {
    this.upload?.abort();
    this.upload = null;
    this.sending = null;
    this.queued = false;
    window.clearTimeout(this.slowTimer);
  }

  private choose() {
    this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click();
  }

  private fileRow(): TemplateResult {
    const l = this.compose.limits;
    const f = this.d.file;
    const st = this.sending ? 'sending' : this.refused ? 'refused' : f ? 'ready' : 'none';
    const pick = (label: string) => html`<sw-button size="sm" data-file-choose @click=${() => this.choose()}>${label}</sw-button>`;
    const body = st === 'sending' ? html`<span class="di"><sw-icon name="upload" size="18"></sw-icon></span>
        <span class="tx" role="status"><b class="cut" dir="auto" title=${this.sending!.name}>${this.sending!.name}</b><small>${this.queued ? tr('השרת ממיר קובץ אחר. הקובץ הזה יעלה מיד אחריו.') : this.slow ? tr('עדיין מעלים וממירים. קובץ גדול יכול לקחת יותר מדקה.') : tr('מעלים את הקובץ וממירים את העמודים')}</small><span class="run"><i></i></span></span>
        <span class="acts"><sw-button size="sm" data-file-stop @click=${() => this.stop()}>${tr('עצירה')}</sw-button></span>`
      : st === 'refused' ? html`<span class="di bad"><sw-icon name="warning" size="18"></sw-icon></span>
        <span class="tx" role="alert"><b class="cut" dir="auto" title=${this.refused!.name}>${this.refused!.name}</b><small data-file-why>${this.refused!.text}</small></span>
        <span class="acts">${this.refused!.again && this.lastFile ? html`<sw-button size="sm" data-file-again @click=${() => void this.send(this.lastFile!)}>${tr('ניסיון חוזר')}</sw-button>` : pick(tr('קובץ אחר'))}</span>`
      : f ? html`<span class="di ok"><sw-icon name="check" size="18"></sw-icon></span>
        <span class="tx" role="status"><b class="cut" dir="auto" title=${f.name}>${f.name}</b><small>${tr('{n} עמודים', { n: f.pages })}, ${sizeText(f.bytes)}</small></span><span class="acts">${pick(tr('החלפה'))}</span>`
      : html`<span class="di"><sw-icon name="upload" size="18"></sw-icon></span>
        <span class="tx"><b>${this.phone ? tr('בחרו קובץ') : tr('בחרו קובץ או גררו לכאן')}</b><small>${tr('PDF או תמונה, עד {size} מ״ב', { size: Math.floor(l.max_bytes / 1048576) })}</small></span><span class="acts">${pick(tr('בחירה'))}</span>`;
    return html`<div class="file" data-file=${st} ?data-over=${this.over} @dragover=${(e: DragEvent) => { e.preventDefault(); this.over = true; }} @dragleave=${() => { this.over = false; }}
      @drop=${(e: DragEvent) => { e.preventDefault(); this.over = false; if (!this.busy) this.pick(e.dataTransfer?.files); }}>${body}
      <input type="file" hidden accept=${l.types.join(',')} aria-label=${tr('קובץ')} @change=${(e: Event) => { const i = e.target as HTMLInputElement; this.pick(i.files); i.value = ''; }}></div>`;
  }

  // ---------------------------------------------------------------- who gets it (the server counts)

  private audience(): DocumentAudience {
    return { rule: this.d.rule, floors: [...this.d.floors].sort(), units: [...this.d.units].sort() };
  }

  /** The audience as it is counted: a place that is gone adds nobody, and one with nothing else is not the whole building. */
  private reachable(): DocumentAudience {
    const gone = this.gone;
    const a = this.audience();
    const left = { ...a, floors: a.floors.filter((x) => !gone.includes(x)), units: a.units.filter((x) => !gone.includes(x)) };
    return left.floors.length + left.units.length ? left : a;
  }

  private get nowhere(): boolean {
    const gone = this.gone.length;
    return gone > 0 && gone === this.d.floors.length + this.d.units.length;
  }

  private input(): DocumentPreviewInput {
    return this.mode === 'version' ? { document_id: this.doc!.id, notify: this.d.notify }
      : { building_id: this.compose.building_id ?? '', title: (this.mode === 'edit' ? this.doc!.title : this.d.title.trim()) || tr('ללא שם'), audience: this.reachable(), notify: this.d.notify };
  }

  private schedule(now = false) {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.count(), now ? 0 : PREVIEW_DELAY_MS);
  }

  private async count() {
    const input = this.input();
    const key = JSON.stringify(input);
    const mine = ++this.seq; // also when nothing is asked: an answer on its way is of what was chosen before
    this.previewError = '';
    if (this.preview && this.previewFor === key) return;
    if (this.nowhere || (this.mode === 'edit' && !this.touched)) { // nobody, or as it is now: nothing to ask
      this.preview = this.nowhere ? { building_id: '', people: 0, units: 0, in_app: 0, message: null, token: '' } : null;
      this.previewFor = key;
      return;
    }
    try {
      const p = await documentPreview(input);
      if (mine !== this.seq) return;
      this.preview = p;
      this.previewFor = key;
    } catch (err) {
      if (mine !== this.seq) return;
      this.previewError = changeRefusal(err);
      if (codeOf(err) === 'tenants_audience_gone') this.placeGone();
    }
  }

  private fresh(): boolean {
    return !!this.preview && this.previewFor === JSON.stringify(this.input());
  }

  /** The places of the audience that the building no longer has: kept as they are until this person takes them away. */
  private get gone(): string[] {
    if (this.mode === 'version' || (this.mode === 'edit' && !this.doc?.audience_gone && !this.lost)) return [];
    const has = new Set(this.compose.floors.flatMap((f) => [f.id, ...f.units.map((x) => x.id)]));
    return [...this.d.floors, ...this.d.units].filter((x) => !has.has(x));
  }

  private get touched(): boolean {
    return this.mode === 'edit' && !!this.base && changedFields(this.base, this.d).includes('audience');
  }

  private whoText(d: Facts): string {
    const names = this.compose.floors.filter((f) => d.floors.includes(f.id)).map((f) => f.name);
    const labels = this.compose.floors.flatMap((f) => f.units).filter((x) => d.units.includes(x.id)).map((x) => x.label);
    return audienceText({ audience: { rule: d.rule, floors: d.floors, units: d.units, roles: [] }, floor_names: names, unit_labels: labels }, this.kind);
  }

  private sum(): TemplateResult {
    const p = this.preview;
    if (this.previewError) return html`<div class="sum" role="alert"><b>${this.previewError}</b><sw-button size="sm" @click=${() => void this.count()}>${tr('ניסיון חוזר')}</sw-button></div>`;
    if (this.mode === 'edit' && !this.touched) return html`<div class="sum" role="status" data-sees=${this.doc!.people}><b>${seesText(this.doc!.people, this.kind)}</b></div>`;
    if (!p) return html`<div class="sum" role="status">${tr('סופרים…')}</div>`;
    if (this.touched && this.fresh()) {
      const doc = this.doc!;
      const wider = p.people > doc.people;
      return html`<div class="sum" role="status" data-audience-change=${wider ? 'wider' : 'other'} data-sees=${p.people}><b>${wider ? tr('אחרי השמירה המסמך ייפתח לעוד אנשים') : seesText(p.people, this.kind)}</b>
        <small>${tr('עכשיו: {who}, {n}', { who: this.whoText(this.base!), n: num(doc.people) })}</small><small>${tr('אחרי השמירה: {who}, {n}', { who: this.whoText(this.d), n: num(p.people) })}</small></div>`;
    }
    const m = p.message;
    const missed = m ? notReachedText(m.not_reached) : '';
    return html`<div class="sum" role="status" data-sees=${p.people}><b>${seesText(p.people, this.kind)}</b>
      ${!p.people ? html`<small>${tr('מי שיצטרף לבניין יראה אותו.')}</small>`
        : p.in_app < p.people ? html`<small>${tr('באפליקציה עכשיו: {k}. השאר יראו אחרי שיתחברו.', { k: num(p.in_app) })}</small>` : nothing}
      ${m && p.people ? html`<small data-tells>${tr('ההודעה: {app} באפליקציה, {wa} בוואטסאפ', { app: num(m.in_app), wa: num(m.by_whatsapp) })}${missed ? html`. ${tr('לא יקבלו: {why}', { why: missed })}` : nothing}</small>` : nothing}</div>`;
  }

  private who(): TemplateResult {
    const all = this.compose.floors;
    const per = this.phone ? FLOORS_PHONE : FLOORS_WIDE;
    const pages = Math.max(1, Math.ceil(all.length / per));
    const page = Math.min(this.floorPage, pages);
    const gone = this.gone;
    const units = this.d.units.filter((x) => !gone.includes(x)).length;
    const chosen = this.d.floors.length + this.d.units.length;
    return html`<div class="form"><h4 id="who">${tr('מי רואה')}</h4>
      <div class="pills" role="group" aria-labelledby="who">${this.compose.rules.map((r) => html`<button type="button" class="pill" data-rule=${r} aria-pressed=${String(this.d.rule === r)} @click=${() => this.set({ rule: r })}>${tmAny(`rule.${r}`)}</button>`)}
        ${units ? html`<button type="button" class="pill" aria-pressed="true" data-units-clear title=${tr('ביטול הבחירה')} @click=${() => this.set({ units: this.d.units.filter((x) => gone.includes(x)) })}>${tr('{n} יחידות נבחרו', { n: units })}</button>` : nothing}
        ${gone.length ? html`<button type="button" class="pill" aria-pressed="true" data-gone-clear title=${tr('ביטול הבחירה')} @click=${() => this.set({ floors: this.d.floors.filter((x) => !gone.includes(x)), units: this.d.units.filter((x) => !gone.includes(x)) })}>${tr('{n} מקומות שכבר לא קיימים בבניין', { n: gone.length })}</button>` : nothing}</div>
      ${all.length ? html`<div class="floors" role="group" aria-label=${tr('קומות')}>${all.slice((page - 1) * per, page * per).map((f) => {
        const on = this.d.floors.includes(f.id);
        return html`<button type="button" class="fno" data-floor=${f.id} aria-pressed=${String(on)} title=${f.name} @click=${() => this.set({ floors: on ? this.d.floors.filter((x) => x !== f.id) : [...this.d.floors, f.id] })}><b dir="auto">${tr('קומה {name}', { name: f.name })}</b><span>${floorUnits(f, this.kind)}</span></button>`;
      })}</div>` : nothing}
      ${pages > 1 ? html`<div class="pg"><sw-pager label=${tr('קומות')} .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.floorPage = e.detail.page; }}></sw-pager></div>` : nothing}
      <p class="note">${this.nowhere ? tr('המקום שנבחר כבר לא קיים, ולכן איש לא רואה את המסמך. סמנו קומות אחרות.') : chosen ? tr('רק מי שגר בקומות שסומנו') : tr('בלי לסמן קומות, המסמך לכל הבניין')}</p>
      ${this.sum()}</div>`;
  }

  // ---------------------------------------------------------------- the send

  private ready(): boolean {
    if (this.busy || this.sending || !this.d.title.trim()) return false;
    if (this.mode === 'edit') return !this.both.length && !!this.base && changedFields(this.base, this.d).length > 0 && (!this.touched || this.fresh());
    return !!this.d.file && this.fresh() && !this.gone.length && (this.mode === 'new' || !!this.d.changed.trim());
  }

  private get token(): string {
    return this.preview?.token ?? '';
  }

  private publish(): Promise<TenantDocumentDetail> {
    const d = this.d;
    return publishDocument({ building_id: this.compose.building_id ?? '', file_id: d.file!.id, title: d.title.trim(), kind: d.kind, audience: this.audience(), ask_read: d.ask, notify: d.notify, token: this.token });
  }

  private nextVersion(doc: TenantDocument): Promise<TenantDocumentDetail> {
    const d = this.d;
    return publishVersion(doc.id, { revision: doc.revision, file_id: d.file!.id, what_changed: d.changed.trim(), ask_again: doc.ask_read && d.again, notify: d.notify, token: this.token });
  }

  /** Only what this person changed goes out: the rest is the document's, whoever changed it. Null: the whole building was not agreed to. */
  private async correct(doc: TenantDocument): Promise<TenantDocumentDetail | null> {
    const [d, fields] = [this.d, changedFields(this.base!, this.d)];
    const send = (whole: boolean) => changeDocument(doc.id, { revision: doc.revision, ...(fields.includes('title') ? { title: d.title.trim() } : {}), ...(fields.includes('kind') ? { kind: d.kind } : {}),
      ...(fields.includes('audience') ? { audience: { ...this.audience(), roles: doc.audience.roles ?? [] } } : {}), ...(fields.includes('ask') ? { ask_read: d.ask } : {}), ...(whole ? { whole_building: true as const } : {}) });
    try {
      return await send(false);
    } catch (err) {
      if (codeOf(err) !== 'tenants_audience_widens') throw err; // the server knows of a place that went a moment ago; this screen may not
    }
    const yes = await confirmDialog({ heading: tr('לפתוח את המסמך לכל הבניין?'), body: tr('המסמך היה מיועד למקום שכבר לא קיים בבניין. בלי קומה אחרת הוא ייפתח לכל הבניין: {who}, {n}.', { who: this.whoText(d), n: num(this.preview?.people ?? 0) }), confirmLabel: tr('לפתוח לכל הבניין'), focusCancel: true });
    return yes ? send(true) : null;
  }

  private async save() {
    if (!this.ready()) return;
    this.busy = true;
    this.error = '';
    this.theirs = [];
    const doc = this.doc;
    try {
      const detail = this.mode === 'new' ? await this.publish() : this.mode === 'version' ? await this.nextVersion(doc!) : await this.correct(doc!);
      if (detail) this.dispatchEvent(new CustomEvent<DocumentSaved>('saved', { detail: { detail, mode: this.mode } }));
    } catch (err) {
      this.refuse(err);
    } finally {
      this.busy = false;
    }
  }

  /** The document as it is now did not come: the old one stays in the form, and saving it is refused again until it comes. */
  private unread() {
    if (!this.stale) return;
    this.stale = false;
    this.error = tr('המסמך השתנה בינתיים, והמצב המעודכן לא נטען. בדקו את החיבור ונסו שוב.');
  }

  private placeGone() {
    this.lost = true;
    this.dispatchEvent(new CustomEvent('places'));
  }

  private refuse(err: unknown) {
    this.error = changeRefusal(err);
    const code = codeOf(err);
    if (code === 'tenants_preview_changed') {
      const next = (err as ApiError).body.details['preview'] as DocumentPreview | undefined;
      this.preview = next ?? null;
      this.previewFor = next ? JSON.stringify(this.input()) : '';
      if (!next) this.schedule(true);
    } else if (code === 'document_file_gone') this.set({ file: null }, false);
    else if (code === 'tenants_document_moved' || (err instanceof ApiError && err.status === 404 && this.mode !== 'new')) {
      this.stale = true;
      this.staleBy = err;
      this.error = tr('המסמך השתנה בינתיים. טוענים את המצב המעודכן.');
      this.dispatchEvent(new CustomEvent<() => void>('moved', { detail: () => this.unread() }));
    } else if (code === 'tenants_audience_gone') this.placeGone();
    if (code === 'document_file_gone') this.error = changeRefusal(err); // `set` cleared it
  }

  private toggle(name: string, label: string, on: boolean, set: (v: boolean) => void, hint = ''): TemplateResult {
    return html`<div class="well"><span>${label}${hint ? html`<br><small>${hint}</small>` : nothing}</span><sw-toggle labelHidden label=${label} data-toggle=${name} .checked=${live(on)} @change=${switchPress(on, () => set(!on))}></sw-toggle></div>`;
  }

  /** The next version of a hidden document: nobody is told, and nobody sees it until it is shown. */
  private get unseen(): boolean {
    return this.mode === 'version' && this.doc?.state === 'hidden';
  }

  private notify(): TemplateResult {
    if (this.unseen) return html`<p class="note" data-unseen>${tr('המסמך מוסתר. הדיירים לא יקבלו הודעה, ויראו את הגרסה רק אחרי "הצגה".')}</p>`;
    return this.toggle('notify', tr('לשלוח הודעה לדיירים'), this.d.notify, (notify) => this.set({ notify }));
  }

  private valueText(f: Field, d: Facts): string {
    return f === 'title' ? d.title : f === 'kind' ? kindName(d.kind) : f === 'ask' ? (d.ask ? tr('מבקשים אישור קריאה') : tr('לא מבקשים אישור קריאה')) : this.whoText(d);
  }

  /** What another manager changed meanwhile, and what has to be chosen because both changed it. */
  private meanwhile(): TemplateResult | typeof nothing {
    const label: Record<Field, string> = { title: tr('שם'), kind: tr('סוג'), ask: tr('אישור קריאה'), audience: tr('מי רואה') };
    const [now, mine] = [this.base, this.mine];
    if (!now || (!this.theirs.length && !this.both.length)) return nothing;
    return html`<div class="diff">${this.theirs.length ? html`<p class="note" data-changed-by-other>${tr('מישהו אחר שינה בינתיים:')} ${this.theirs.map((f) => `${label[f]}: ${this.valueText(f, now)}`).join('. ')}</p>` : nothing}
      ${mine ? this.both.map((f) => html`<div class="pick" role="group" aria-label=${label[f]} data-conflict=${f}><span>${tr('גם אתם וגם מישהו אחר שיניתם את "{what}". מה לשמור?', { what: label[f] })}</span>
        <sw-button size="sm" data-take="now" @click=${() => this.settle(f, 'now')}>${tr('מה שנשמר: {value}', { value: this.valueText(f, now) })}</sw-button>
        <sw-button size="sm" data-take="mine" @click=${() => this.settle(f, 'mine')}>${tr('מה שבחרתם: {value}', { value: this.valueText(f, mine) })}</sw-button></div>`) : nothing}</div>`;
  }

  render() {
    const l = this.compose.limits;
    const version = this.mode === 'version';
    const heading = this.mode === 'new' ? tr('מסמך חדש') : version ? tr('גרסה {n}', { n: (this.doc?.version ?? 0) + 1 }) : tr('עריכת פרטי המסמך');
    const n = this.preview?.people ?? 0;
    const go = this.busy ? (this.mode === 'edit' ? tr('שומרים…') : tr('מפרסמים…')) : version ? tr('פרסום הגרסה') : this.mode === 'edit' ? tr('שמירה') : n ? tr('פרסום {to}', { to: toPeople(n, this.kind) }) : tr('פרסום');
    const what = version ? html`<div class="form one">${this.fileRow()}
        <sw-field label=${tr('מה השתנה')} hint=${tr('הדיירים רואים את זה לפני המסמך')}><input data-what-changed maxlength=${l.what_changed} .value=${live(this.d.changed)} @input=${(e: Event) => this.set({ changed: (e.target as HTMLInputElement).value }, false)}></sw-field>
        <div>${this.doc?.ask_read ? this.toggle('again', tr('לבקש מכולם לקרוא שוב'), this.d.again, (again) => this.set({ again }, false), this.d.again ? '' : tr('מי שכבר קרא לא יתבקש שוב, והמסמך יסומן אצלו כחדש')) : html`<p class="note" data-counts-anew>${tr('הספירה של מי שפתח מתחילה מחדש, והמסמך יסומן אצל הדיירים כחדש.')}</p>`}${this.notify()}</div>${this.unseen && !this.previewError ? nothing : this.sum()}</div>`
      : html`<div class="two"><div class="form">${this.mode === 'new' ? this.fileRow() : nothing}
        <sw-field label=${tr('שם')}><input data-title maxlength=${l.title} .value=${live(this.d.title)} @input=${(e: Event) => this.set({ title: (e.target as HTMLInputElement).value })}></sw-field>
        <sw-field label=${tr('סוג')}><sw-segmented block label=${tr('סוג')} value=${this.d.kind} data-kind .options=${this.compose.kinds.map((k) => ({ value: k, label: kindName(k) }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.set({ kind: e.detail.value as DocumentKind }, false)}></sw-segmented></sw-field>
        <div>${this.toggle('ask', tr('לבקש אישור "קראתי"'), this.d.ask, (ask) => this.set({ ask }, false))}${this.mode === 'new' ? this.notify() : html`<p class="note">${tr('על תיקון כזה לא נשלחת הודעה.')}</p>`}</div></div>${this.who()}</div>`;
    return html`<sw-dialog open ?wide=${!version} heading=${heading} subheading=${version ? this.doc?.title ?? '' : ''} .locked=${this.busy} data-document-form=${this.mode} @close=${() => this.close()}>${this.meanwhile()}${what}
      ${this.error ? html`<p class="err" role="alert" data-form-error>${this.error}</p>` : nothing}
      <sw-button slot="footer" ?disabled=${this.busy} @click=${() => this.close()}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-save ?disabled=${!this.ready()} @click=${() => void this.save()}>${go}</sw-button></sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-document-form': TenantsDocumentForm;
  }
}
