import { LitElement, html, css, nothing, unsafeCSS } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-sheet';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import { ApiError, describeError } from '../api/client';
import { emergencyApi, type Contact } from '../api/emergency';
import {
  createProcedure, listProcedures, removeProcedure, updateProcedure,
  type ProcedureDraft, type ProcedureList, type ProcedureTemplate,
} from '../api/incidents';
import { PHONE_MQ } from '../design/mobile-polish-css';
import { it, itn } from '../i18n/incidents';
import { draftProblem, toDraft } from './procedure-logic';

type DraftStep = ProcedureDraft['steps'][number];

/**
 * ALARM-PROCEDURE-2660: הגדרות › אבטחה › מצב אירוע חי › "נהלי טיפול" - the procedure of each incident type (a built-in the administrator
 * may edit and put back to its default) and the custom procedures the operator chooses by hand. One row per procedure (name, steps, its
 * state); the editor is a sheet: name, note, active, up to 8 ordered steps (required, "call" with who and the number - one of the
 * emergency contacts may be copied in when that module is on). Editing never changes an open incident (it copied its steps).
 * Edit = system.configure (the server checks it again); everyone else reads. Revisions guard against two editors at once.
 */
@customElement('incident-procedures-editor')
export class IncidentProceduresEditor extends LitElement {
  @state() private data: ProcedureList | null = null;
  @state() private error = '';
  @state() private editing: ProcedureTemplate | 'new' | null = null;
  @state() private draft: ProcedureDraft | null = null;
  @state() private saving = false;
  @state() private formError = '';
  @state() private confirm: 'reset' | 'delete' | null = null;
  @state() private contacts: Contact[] | null = null;
  @state() private flashText = '';
  private flashTimer = 0;

  static styles = css`
    :host { display: block; margin-block-start: var(--sw-s-4); }
    /* the settings card of the live incident form beside it (settings-form.ts .card): the same surface, border and width */
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4h) var(--sw-s-3h);
      box-shadow: var(--sw-shadow-1); max-inline-size: calc(var(--sw-s-10) * 19); }
    .hd { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .hd h2 { margin: 0; font-size: var(--sw-fs-xl); color: var(--sw-heading); }
    .hd .sp { flex: 1; }
    .sub { margin: var(--sw-s-1) 0 var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .off { margin: 0 0 var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-warning-text); background: var(--sw-warning-soft); border-radius: var(--sw-r-sm); padding: var(--sw-s-2) var(--sw-s-3); }
    .rows { display: grid; gap: var(--sw-s-1); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    .row .grow { flex: 1; min-inline-size: 0; }
    .row .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-md); overflow-wrap: anywhere; }
    .row .t2 { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .grp { margin: var(--sw-s-3) 0 var(--sw-s-1); font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-semibold); }
    .foot { display: flex; gap: var(--sw-s-2); align-items: center; padding-block-start: var(--sw-s-2); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .form { display: grid; gap: var(--sw-s-3); }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); }
    .line .grow { flex: 1; min-inline-size: 0; }
    .steps { display: grid; gap: var(--sw-s-2); }
    .step { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    .step .top { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .step .n { font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--sw-text-3); }
    .step .sp { flex: 1; }
    .contact { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.7fr); gap: var(--sw-s-2); }
    .picks { display: flex; gap: var(--sw-s-1); flex-wrap: wrap; align-items: center; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pick { font: inherit; font-size: var(--sw-fs-xs); border: 0; border-radius: var(--sw-r-pill); padding: var(--sw-s-1) var(--sw-s-2); background: var(--sw-surface-3); color: var(--sw-text-2); cursor: pointer; min-block-size: var(--sw-ctl-h-sm); }
    .pick:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input, textarea { font: inherit; font-size: var(--sw-fs-md); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); margin: 0; }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .acts { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; }
    .acts .sp { flex: 1; }
    .toast { position: fixed; inset-block-end: var(--sw-s-5); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text);
      border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    @media ${unsafeCSS(PHONE_MQ)} { .contact { grid-template-columns: minmax(0, 1fr); } .card { padding-inline: var(--sw-s-3); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.flashTimer);
  }

  private flash(text: string) {
    this.flashText = text;
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => (this.flashText = ''), 2200);
  }

  private async load() {
    try {
      this.data = await listProcedures();
      this.error = '';
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private get limits() {
    return this.data?.limits ?? { max_steps: 8, max_custom: 30, name_max: 60, text_max: 120, hint_max: 200, note_max: 300, contact_name_max: 60, phone_max: 24 };
  }

  private open(p: ProcedureTemplate | 'new') {
    this.editing = p;
    this.draft = p === 'new' ? { name: '', note: '', active: true, steps: [{ kind: 'check', required: true, text: '', hint: '', contact: null }] } : toDraft(p);
    this.formError = '';
    this.confirm = null;
    if (this.contacts === null) void this.loadContacts();
  }

  /** The emergency contacts the administrator may copy into a call step (the emergency module may be off: then no list). */
  private async loadContacts() {
    try {
      this.contacts = (await emergencyApi.contacts()).items.filter((c) => c.phone);
    } catch {
      this.contacts = [];
    }
  }

  private patch(change: Partial<ProcedureDraft>) {
    if (this.draft) this.draft = { ...this.draft, ...change };
  }

  private patchStep(i: number, change: Partial<DraftStep>) {
    if (!this.draft) return;
    const steps = this.draft.steps.map((s, j) => (j === i ? { ...s, ...change } : s));
    this.patch({ steps });
  }

  private moveStep(i: number, by: -1 | 1) {
    if (!this.draft) return;
    const steps = [...this.draft.steps];
    const j = i + by;
    if (j < 0 || j >= steps.length) return;
    [steps[i], steps[j]] = [steps[j], steps[i]];
    this.patch({ steps });
  }

  private async save() {
    const d = this.draft;
    const e = this.editing;
    if (!d || !e || this.saving) return;
    const problem = draftProblem(d, this.limits.max_steps);
    if (problem) {
      this.formError = problem;
      return;
    }
    this.saving = true;
    try {
      const clean: ProcedureDraft = { ...d, name: d.name.trim(), note: d.note.trim(), steps: d.steps.map((s) => ({ ...s, text: s.text.trim(), hint: s.hint.trim(),
        contact: s.kind === 'call' ? { name: s.contact?.name.trim() ?? '', phone: s.contact?.phone.trim() ?? '', ref: s.contact?.ref ?? null } : null })) };
      if (e === 'new') await createProcedure(clean);
      else await updateProcedure(e.id, clean, e.revision);
      this.editing = null;
      this.draft = null;
      this.flash(it('peSaved'));
      await this.load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'revision_conflict') {
        this.editing = null;
        this.draft = null;
        this.flash(it('peChanged'));
        await this.load();
      } else this.formError = describeError(err);
    } finally {
      this.saving = false;
    }
  }

  private async removeOne() {
    const e = this.editing;
    if (!e || e === 'new' || this.saving) return;
    this.saving = true;
    try {
      const r = await removeProcedure(e.id, e.revision);
      this.editing = null;
      this.draft = null;
      this.confirm = null;
      this.flash(r.reset ? it('peResetDone') : it('peDeleted'));
      await this.load();
    } catch (err) {
      this.confirm = null;
      this.formError = describeError(err);
    } finally {
      this.saving = false;
    }
  }

  render() {
    if (this.error && !this.data) return html`<div class="card"><sw-state-panel state="error" compact heading=${it('peError')} hint=${this.error} actionLabel=${it('retry')} @action=${() => void this.load()}></sw-state-panel></div>`;
    if (!this.data) return html`<div class="card"><sw-state-panel state="loading" compact quiet></sw-state-panel></div>`;
    const l = this.data;
    const builtin = l.procedures.filter((p) => p.builtin);
    const custom = l.procedures.filter((p) => !p.builtin);
    return html`<div class="card" data-incident-procedures>
      <div class="hd"><h2>${it('peTitle')}</h2><span class="sp"></span>
        ${l.can_edit && custom.length < l.limits.max_custom ? html`<sw-button size="sm" icon="plus" data-procedure-new @click=${() => this.open('new')}>${it('peNew')}</sw-button>` : nothing}</div>
      <p class="sub">${it('peSub')}</p>
      ${l.enabled ? nothing : html`<p class="off" data-procedures-off>${it('peOff')}</p>`}
      <div class="rows">${builtin.map((p) => this.renderRow(p, l))}</div>
      ${custom.length ? html`<p class="grp">${it('procCustom')}</p><div class="rows">${custom.map((p) => this.renderRow(p, l))}</div>` : nothing}
      ${l.can_edit ? nothing : html`<div class="foot"><span class="msg">${it('peReadOnly')}</span></div>`}
      ${this.renderEditor()}
      ${this.flashText ? html`<div class="toast" role="status">${this.flashText}</div>` : nothing}
    </div>`;
  }

  private renderRow(p: ProcedureTemplate, l: ProcedureList) {
    const req = p.steps.filter((s) => s.required).length;
    const kind = !p.active ? 'offline' : p.customized ? 'recorded' : 'neutral';
    const word = !p.active ? it('peInactive') : p.builtin ? (p.customized ? it('peEdited') : it('peDefault')) : it('peCustomType');
    return html`<div class="row" data-procedure-row=${p.id}>
      <div class="grow"><div class="t1">${p.name}</div><div class="t2">${itn('peSteps', p.steps.length)} · ${itn('peReq', req)}</div></div>
      <sw-badge kind=${kind} label=${word}></sw-badge>
      <sw-button size="sm" variant="ghost" data-procedure-edit=${p.id} @click=${() => this.open(p)}>${l.can_edit ? it('peEdit') : it('peTitle')}</sw-button>
    </div>`;
  }

  private renderEditor() {
    const d = this.draft;
    const e = this.editing;
    const canEdit = !!this.data?.can_edit;
    const lim = this.limits;
    const heading = e === 'new' ? it('peNew') : e ? e.name : '';
    return html`<sw-sheet ?open=${!!d} heading=${heading} solid data-procedure-sheet @close=${() => { this.editing = null; this.draft = null; this.confirm = null; }}>
      ${d && e ? html`<div class="form">
        <sw-field label=${it('peName')}><input maxlength=${lim.name_max} .value=${live(d.name)} ?disabled=${!canEdit} data-procedure-name
          @input=${(ev: Event) => this.patch({ name: (ev.target as HTMLInputElement).value })} /></sw-field>
        <sw-field label=${it('peNote')}><textarea maxlength=${lim.note_max} rows="2" .value=${live(d.note)} ?disabled=${!canEdit} data-procedure-note
          @input=${(ev: Event) => this.patch({ note: (ev.target as HTMLTextAreaElement).value })}></textarea></sw-field>
        <div class="line"><div class="grow"><b>${it('peActive')}</b><div class="mut">${it('peActiveHint')}</div></div>
          <sw-toggle .checked=${live(d.active)} label=${it('peActive')} labelHidden ?disabled=${!canEdit} data-procedure-active
            @change=${switchPress(d.active, () => this.patch({ active: !d.active }))}></sw-toggle></div>
        <div class="steps">${d.steps.map((s, i) => this.renderStepEditor(s, i, d.steps.length, canEdit))}</div>
        ${canEdit && d.steps.length < lim.max_steps ? html`<div><sw-button size="sm" variant="ghost" icon="plus" data-procedure-add-step
            @click=${() => this.patch({ steps: [...d.steps, { kind: 'check', required: true, text: '', hint: '', contact: null }] })}>${it('peAddStep')}</sw-button>
            <span class="mut">${it('peStepsMax', { n: lim.max_steps })}</span></div>` : nothing}
        ${this.formError ? html`<p class="err" role="alert" data-procedure-error>${this.formError}</p>` : nothing}
        ${this.confirm ? html`<div class="off" data-procedure-confirm=${this.confirm}>${this.confirm === 'reset' ? it('peResetConfirm') : it('peDeleteConfirm')}</div>` : nothing}
        <div class="acts">
          ${canEdit && e !== 'new' && (!e.builtin || e.customized) ? (this.confirm
            ? html`<sw-button variant="danger" data-procedure-remove-confirm ?disabled=${this.saving} @click=${() => void this.removeOne()}>${e.builtin ? it('peReset') : it('peDelete')}</sw-button>`
            : html`<sw-button variant="ghost" data-procedure-remove @click=${() => (this.confirm = e.builtin ? 'reset' : 'delete')}>${e.builtin ? it('peReset') : it('peDelete')}</sw-button>`) : nothing}
          <span class="sp"></span>
          <sw-button @click=${() => { this.editing = null; this.draft = null; this.confirm = null; }}>${it('cancel')}</sw-button>
          ${canEdit ? html`<sw-button variant="primary" data-procedure-save ?disabled=${this.saving} @click=${() => void this.save()}>${it('sSave')}</sw-button>` : nothing}
        </div>
      </div>` : nothing}
    </sw-sheet>`;
  }

  private renderStepEditor(s: DraftStep, i: number, n: number, canEdit: boolean) {
    const lim = this.limits;
    const contacts = this.contacts ?? [];
    return html`<div class="step" data-procedure-step=${i}>
      <div class="top"><span class="n">${it('peStepText', { n: i + 1 })}</span>
        <sw-checkbox .checked=${s.required} label=${it('peStepRequired')} ?disabled=${!canEdit} data-step-required
          @change=${(ev: CustomEvent<{ checked: boolean }>) => this.patchStep(i, { required: ev.detail.checked })}></sw-checkbox>
        <sw-checkbox .checked=${s.kind === 'call'} label=${it('peStepCall')} ?disabled=${!canEdit} data-step-call
          @change=${(ev: CustomEvent<{ checked: boolean }>) => this.patchStep(i, { kind: ev.detail.checked ? 'call' : 'check', contact: ev.detail.checked ? s.contact ?? { name: '', phone: '', ref: null } : null })}></sw-checkbox>
        <span class="sp"></span>
        ${canEdit ? html`<sw-button size="sm" variant="ghost" iconOnly icon="chevronUp" label=${it('peUp', { n: i + 1 })} title=${it('peUp', { n: i + 1 })} ?disabled=${i === 0}
            data-step-up @click=${() => this.moveStep(i, -1)}></sw-button>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevronDown" label=${it('peDown', { n: i + 1 })} title=${it('peDown', { n: i + 1 })} ?disabled=${i === n - 1}
            data-step-down @click=${() => this.moveStep(i, 1)}></sw-button>
          <sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${it('peRemoveStep', { n: i + 1 })} title=${it('peRemoveStep', { n: i + 1 })} ?disabled=${n <= 1}
            data-step-remove @click=${() => this.patch({ steps: this.draft!.steps.filter((_, j) => j !== i) })}></sw-button>` : nothing}
      </div>
      <sw-field label=${it('peStepWhat')}><input maxlength=${lim.text_max} .value=${live(s.text)} aria-label=${it('peStepWhatN', { n: i + 1 })} ?disabled=${!canEdit} data-step-text
        @input=${(ev: Event) => this.patchStep(i, { text: (ev.target as HTMLInputElement).value })} /></sw-field>
      ${s.kind === 'call' ? html`<div class="contact">
          <sw-field label=${it('peContactName')}><input maxlength=${lim.contact_name_max} .value=${live(s.contact?.name ?? '')} ?disabled=${!canEdit} data-step-contact-name
            @input=${(ev: Event) => this.patchStep(i, { contact: { name: (ev.target as HTMLInputElement).value, phone: s.contact?.phone ?? '', ref: null } })} /></sw-field>
          <sw-field label=${it('pePhone')}><input type="tel" dir="ltr" maxlength=${lim.phone_max} .value=${live(s.contact?.phone ?? '')} ?disabled=${!canEdit} data-step-contact-phone
            @input=${(ev: Event) => this.patchStep(i, { contact: { name: s.contact?.name ?? '', phone: (ev.target as HTMLInputElement).value, ref: null } })} /></sw-field>
        </div>
        ${canEdit && contacts.length ? html`<div class="picks"><span>${it('peFromContacts')}:</span>${contacts.slice(0, 6).map((c) => html`<button type="button" class="pick"
            data-step-contact-pick=${c.id} @click=${() => this.patchStep(i, { contact: { name: c.display_name, phone: c.phone ?? '', ref: `emergency:${c.id}` } })}>${c.display_name}</button>`)}
            <span data-contact-copy-note>${it('peFromContactsCopy')}</span></div>` : nothing}` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'incident-procedures-editor': IncidentProceduresEditor;
  }
}
