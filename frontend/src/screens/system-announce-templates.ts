import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-button';
import { conflictBox } from '../components/edit-conflict-box';
import { noRow } from '../components/edit-words';
import { SharedRows } from '../components/shared-rows';
import { ANNOUNCE_LANGS, announceChangeTemplates, announceTemplates, type AnnounceTemplate, type AnnounceTemplateKind } from '../api/announcements';
import { ApiError, describeError } from '../api/client';
import { blankTemplate, cleanTemplates, NAME_MAX, removeTemplate, setField, setKind, templateName, templatesProblem, TEMPLATES_MAX, TEXT_MAX } from '../announce/model';
import { announceText, announceUiLang } from '../i18n/announce';
import { errLineStyles } from '../styles/fragments';
import '../components/sw-field';

/**
 * ANNOUNCE-295: הגדרות › מולטימדיה › הכרזות קוליות › "תבניות הודעה". The ready-made announcements (routine and emergency; Hebrew, English, Russian) as one list
 * edited here and saved together (`system.configure`; the server validates and audits the change); what somebody else saved meanwhile in other templates stays. An emergency template becomes a one-click button on the
 * announcements screen. Arabic is not a spoken language, so a template has no Arabic text.
 */
@customElement('system-announce-templates')
export class SystemAnnounceTemplates extends LitElement {
  @property({ attribute: false }) templates: AnnounceTemplate[] = [];
  /** LOST-EDITS-REST-B-2830: the open form; each template is one field of it */
  private readonly form = new SharedRows<'templates', AnnounceTemplate>({ key: (t) => t.id, send: (t) => cleanTemplates([t])[0]! }, { templates: [] });
  /** the last save was refused because somebody else saved meanwhile */
  @state() private stale = false;
  @state() private err = '';
  @state() private busy = false;

  static styles = css`
    :host { display: block; }
    details { border-block-end: 1px solid var(--sw-border); padding-block: 8px; }
    details:last-of-type { border-block-end: 0; }
    summary { cursor: pointer; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); display: flex; gap: 10px; align-items: center; min-block-size: 44px; border-radius: var(--sw-r-sm); }
    summary:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .muted { font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-regular); }
    .grid { display: grid; grid-template-columns: 90px minmax(0, 1fr); gap: 8px 10px; align-items: center; padding-block: 10px 4px; }
    input, textarea, select { box-sizing: border-box; min-block-size: 36px; padding-inline: 10px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); inline-size: 100%; }
    textarea { padding: 8px 10px; resize: vertical; min-block-size: 56px; }
    /* NATIVE-SELECT-A-2480: the select sits in sw-field; its block padding stays the browser's 0 (the field's 5 px would make it taller) */
    select { padding-block: 0; }
    .bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding-block-start: 10px; }
    ${errLineStyles}
    @media (pointer: coarse) {
      input, select { min-block-size: 44px; }
    }
    /* POLISH4-WP8 (D17): on a phone a template's labels sit above their fields (the 90 px label column squeezed "שם · English"), and the
       add / save row of the list stays in view while the open templates scroll under it (owner Q7, the settings kit's .foot.sticky look) */
    @media (max-width: 767px) {
      .grid { grid-template-columns: minmax(0, 1fr); gap: 4px; }
      .grid > span { margin-block-start: 6px; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
      .bar { position: sticky; inset-block-end: var(--sw-s-2); z-index: 3; padding: 10px var(--sw-s-2); border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg); background: var(--sw-surface-solid); box-shadow: var(--sw-shadow-3); }
    }
  `;

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('templates')) this.form.rowsRead({ templates: this.templates });
  }

  private get draft(): AnnounceTemplate[] {
    return this.form.rows('templates');
  }

  private edit(next: AnnounceTemplate[]) {
    this.form.setRows('templates', next);
    this.stale = false;
    this.err = '';
    this.requestUpdate();
  }

  private async save() {
    if (!this.form.ready || this.busy) return;
    const t = announceText();
    const problem = templatesProblem(this.draft);
    if (problem) {
      this.err = t.tplProblem[problem];
      return;
    }
    const [sent, body] = [this.form.draft, this.form.body()];
    this.busy = true;
    this.stale = false;
    try {
      const answer = await announceChangeTemplates(body.changes, body.was);
      this.form.rowsSaved(sent, answer);
      this.dispatchEvent(new CustomEvent('saved', { detail: { templates: answer.templates }, bubbles: true, composed: true }));
    } catch (err) {
      const moved = err instanceof ApiError && err.code === 'changed_meanwhile';
      // also after "not valid": what somebody else saved meanwhile can be the reason
      const now = moved || (err instanceof ApiError && err.status === 422) ? await announceTemplates().catch(() => null) : null;
      if (now) this.form.rowsRead(now);
      if (now && moved) this.stale = true; // the card says what was changed and what to choose
      else this.err = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private meanwhile() {
    const f = this.form;
    if (!f.theirs.length && !f.both.length && !this.stale) return nothing;
    const t = announceText();
    const name = (id: string) => templateName(f.named(id)!, announceUiLang());
    const words = (id: string, of: typeof f.draft) => {
      const x = f.row(id, of);
      return x ? [x.kind === 'emergency' ? t.kindEmergency : t.kindRoutine, ...ANNOUNCE_LANGS.flatMap((l) => [x.name[l], x.text[l]])].filter(Boolean).join(' · ') : noRow();
    };
    return conflictBox(f, { label: name, value: words, disabled: this.busy, refused: this.stale, chosen: () => this.requestUpdate() });
  }

  render() {
    const t = announceText();
    const ui = announceUiLang();
    return html`<sw-card heading=${t.templates} subheading=${t.templatesHint} data-announce-templates>
      ${this.meanwhile()}
      ${this.draft.map((x) => html`<details data-announce-template=${x.id}>
        <summary>${templateName(x, ui) || x.id} <span class="muted">${x.kind === 'emergency' ? t.kindEmergency : t.kindRoutine}</span></summary>
        <div class="grid">
          <span>${t.kind}</span>
          <sw-field><select data-announce-template-kind aria-label=${t.kind} @change=${(e: Event) => this.edit(setKind(this.draft, x.id, (e.target as HTMLSelectElement).value as AnnounceTemplateKind))}>
            <option value="routine" .selected=${x.kind === 'routine'}>${t.kindRoutine}</option>
            <option value="emergency" .selected=${x.kind === 'emergency'}>${t.kindEmergency}</option></select></sw-field>
          ${ANNOUNCE_LANGS.map((l) => html`
            <span>${t.tplName} · ${t.langName[l]}</span>
            <input type="text" maxlength=${NAME_MAX} data-announce-template-name=${l} dir=${l === 'he' ? 'rtl' : 'ltr'} aria-label=${`${t.tplName} ${t.langName[l]}`} .value=${x.name[l] ?? ''}
              @input=${(e: Event) => this.edit(setField(this.draft, x.id, 'name', l, (e.target as HTMLInputElement).value))} />
            <span>${t.tplText} · ${t.langName[l]}</span>
            <textarea maxlength=${TEXT_MAX} data-announce-template-text=${l} dir=${l === 'he' ? 'rtl' : 'ltr'} aria-label=${`${t.tplText} ${t.langName[l]}`} .value=${x.text[l] ?? ''}
              @input=${(e: Event) => this.edit(setField(this.draft, x.id, 'text', l, (e.target as HTMLTextAreaElement).value))}></textarea>`)}
        </div>
        <sw-button size="sm" variant="ghost" data-announce-template-remove @click=${() => this.edit(removeTemplate(this.draft, x.id))}>${t.removeTemplate}</sw-button>
      </details>`)}
      <div class="bar">
        <sw-button size="sm" data-announce-template-add ?disabled=${this.draft.length >= TEMPLATES_MAX} @click=${() => this.edit([...this.draft, blankTemplate(this.draft)])}>${t.addTemplate}</sw-button>
        <sw-button size="sm" variant="primary" data-announce-template-save ?disabled=${!this.form.ready || this.busy} @click=${() => void this.save()}>${t.saveTemplates}</sw-button>
        ${this.err ? html`<span class="err" role="alert" data-announce-template-error>${this.err}</span>` : nothing}
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-announce-templates': SystemAnnounceTemplates;
  }
}
