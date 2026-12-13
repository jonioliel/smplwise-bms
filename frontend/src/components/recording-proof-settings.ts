import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-button';
import './sw-card';
import './sw-field';
import './sw-state-panel';
import './sw-toggle';
import { describeError, get, put } from '../api/client';
import { recordingProofSettings, saveRecordingProofSettings } from '../api/recording-proof';
import type { RecordingProofSettings, RecordingProofSettingsValues as ProofValues } from '../api/generated/wire-recording-proof';
import { RECIPIENT_LABEL, type NotifyPolicy } from '../api/notifications';
import { rpt } from '../i18n/recording-proof';
import { SkinController } from '../design/skin';
import { ltrStyles } from '../styles/fragments';

type NumKey = 'required_days' | 'gap_min' | 'check_hour';
const NUMS: NumKey[] = ['required_days', 'gap_min', 'check_hour'];
const RULES: NotifyPolicy['recipients']['rule'][] = ['managers', 'scope', 'users'];

/**
 * RECORDING-PROOF-2640: הגדרות › בריאות ועבודות - the recording proof: the switch, the required days kept, the gap threshold, the check
 * hour, the excluded cameras, a target per camera, the monthly certificate (automatic on the 1st, its site name; RECORDING-CERT-2650) and
 * the recipients of the `recording.proof` alert (its notification policy - the same
 * one the notifications settings edit; shown only to a user who may manage notifications). Short labels only.
 */
@customElement('recording-proof-settings')
export class RecordingProofSettingsCard extends LitElement {
  readonly skin = new SkinController(this);
  @state() private th: RecordingProofSettings | null = null;
  @state() private draft: Partial<ProofValues> = {};
  @state() private error = '';
  @state() private busy = false;
  @state() private msg: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private policy: NotifyPolicy | null = null;
  @state() private users: { id: string; name: string }[] = [];
  @state() private ruleDraft: NotifyPolicy['recipients'] | null = null;
  /** The camera lists are rendered only while open (a long installation has many cameras). */
  @state() private excOpen = false;
  @state() private tgtOpen = false;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      this.th = await recordingProofSettings();
      this.error = '';
    } catch (err) {
      this.error = describeError(err);
      return;
    }
    try {
      this.policy = await get<NotifyPolicy>(`notify/policies/${encodeURIComponent(this.th.source)}`);
      const { listUsers } = await import('../api/access');
      this.users = (await listUsers()).users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name || u.username }));
    } catch {
      this.policy = null; // not a notifications manager: the recipients row is not shown
    }
  }

  private set<K extends keyof ProofValues>(key: K, value: ProofValues[K]) {
    this.draft = { ...this.draft, [key]: value };
    this.msg = null;
  }

  private get dirty() {
    return Object.keys(this.draft).length > 0 || this.ruleDraft !== null;
  }

  private async save() {
    if (!this.dirty || !this.th) return;
    this.busy = true;
    this.msg = null;
    try {
      if (Object.keys(this.draft).length) {
        this.th = await saveRecordingProofSettings(this.draft);
        this.draft = {};
      }
      if (this.ruleDraft && this.policy) {
        this.policy = await put<NotifyPolicy>(`notify/policies/${encodeURIComponent(this.th.source)}`, { recipients: this.ruleDraft, base_revision: this.policy.revision });
        this.ruleDraft = null;
      }
      this.msg = { tone: 'ok', text: rpt('saved') };
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.busy = false;
    }
  }

  static styles = css`
    :host {
      display: block;
    }
    .top {
      margin-block-end: var(--sw-s-3);
    }
    .ths {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 3.5)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    input,
    select {
      inline-size: 100%;
      box-sizing: border-box;
    }
    /* RECORDING-CERT-2650: the monthly certificate - automatic on the 1st, and the site name it prints */
    .cert {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 7)), 1fr));
      align-items: end;
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-touch);
      max-inline-size: 100%;
      padding: 0 var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
    }
    .chk[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: color-mix(in srgb, var(--sw-accent) 10%, var(--sw-surface));
    }
    .chk span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chk:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    details {
      display: block;
      min-inline-size: 0;
      max-inline-size: 100%;
      margin-block-start: var(--sw-s-3);
    }
    details summary {
      cursor: pointer;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      min-block-size: var(--sw-touch);
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
    }
    details summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    details .list {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-1h);
    }
    details .tgts {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 3.5)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-1h);
    }
    .rcp {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-1h) var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .rcp sw-field {
      min-inline-size: calc(var(--sw-s-10) * 4.5);
    }
    .n {
      color: var(--sw-accent);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    ${ltrStyles}
    :host([data-skin='bubble']) .chk,
    :host([data-skin='bubble']) input,
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) details summary {
      min-block-size: var(--sw-touch-desktop);
    }
  `;

  private chip(on: boolean, label: string, attr: string, onClick: () => void) {
    return html`<button type="button" class="chk" data-rps-chip=${attr} aria-pressed=${on ? 'true' : 'false'} @click=${onClick}><span>${label}</span></button>`;
  }

  private recipients() {
    const p = this.policy;
    if (!p) return nothing;
    const r = this.ruleDraft ?? p.recipients;
    const ids = r.user_ids ?? [];
    return html`<div class="rcp" data-rps-recipients>
      <sw-field label=${rpt('recipients')}><select data-rps-rule @change=${(e: Event) => {
        const rule = (e.target as HTMLSelectElement).value as NotifyPolicy['recipients']['rule'];
        this.ruleDraft = rule === 'users' ? { rule, user_ids: ids } : { rule };
        this.msg = null;
      }}>${(RULES.includes(r.rule) ? RULES : [...RULES, r.rule]).map((x) => html`<option value=${x} .selected=${r.rule === x}>${RECIPIENT_LABEL[x]}</option>`)}</select></sw-field>
      ${r.rule === 'users'
        ? this.users.map((u) => this.chip(ids.includes(u.id), u.name, `user:${u.id}`, () => {
            this.ruleDraft = { rule: 'users', user_ids: ids.includes(u.id) ? ids.filter((x) => x !== u.id) : [...ids, u.id] };
            this.msg = null;
          }))
        : nothing}
    </div>`;
  }

  private setTarget(id: string, raw: string, dflt: number) {
    const targets = { ...(this.draft.targets ?? this.th!.values.targets) };
    const n = Number(raw);
    if (raw.trim() === '' || n === dflt) delete targets[id];
    else if (Number.isInteger(n) && n >= 1) targets[id] = n;
    else return;
    this.set('targets', targets);
  }

  render() {
    const head = rpt('settingsTitle');
    if (this.error && !this.th) return html`<sw-card heading=${head}><sw-state-panel compact state="error" heading=${head} hint=${this.error} data-rps-error></sw-state-panel></sw-card>`;
    if (!this.th) return html`<sw-card heading=${head}><sw-state-panel compact state="loading" heading=${rpt('loading')}></sw-state-panel></sw-card>`;
    const v = { ...this.th.values, ...this.draft };
    const excluded = v.excluded ?? [];
    const targets = v.targets ?? {};
    const nTargets = Object.keys(targets).length;
    const invalidUsers = this.ruleDraft?.rule === 'users' && !(this.ruleDraft.user_ids ?? []).length;
    return html`<sw-card heading=${head} subheading=${rpt('sub')} data-rps-settings>
      <div class="top"><sw-toggle data-rps-enabled .checked=${v.enabled} label=${rpt('enabled')} @change=${(e: CustomEvent<{ checked: boolean }>) => this.set('enabled', e.detail.checked)}></sw-toggle></div>
      <div class="ths">
        ${NUMS.map((k) => {
          const rg = this.th!.ranges[k];
          return html`<sw-field label=${rpt(k)}><input class="ltr" data-rps-field=${k} type="number" inputmode="numeric" step="1" min=${rg.min} max=${rg.max} .value=${String(v[k])}
            @input=${(e: Event) => { const n = Number((e.target as HTMLInputElement).value); if (Number.isInteger(n) && n >= rg.min && n <= rg.max) this.set(k, n); }} /></sw-field>`;
        })}
      </div>
      <div class="cert" data-rps-cert>
        <sw-toggle data-rps-cert-auto .checked=${v.cert_auto} label=${rpt('certAuto')} @change=${(e: CustomEvent<{ checked: boolean }>) => this.set('cert_auto', e.detail.checked)}></sw-toggle>
        <sw-field label=${rpt('certSite')}><input type="text" maxlength="80" data-rps-cert-site placeholder=${rpt('certSiteHint')} .value=${v.cert_site_name ?? ''}
          @input=${(e: Event) => this.set('cert_site_name', (e.target as HTMLInputElement).value)} /></sw-field>
      </div>
      ${this.th.cameras.length ? html`
        <details data-rps-excluded ?open=${this.excOpen} @toggle=${(e: Event) => (this.excOpen = (e.target as HTMLDetailsElement).open)}>
          <summary>${rpt('excludedCams')}${excluded.length ? html` <span class="n">(${excluded.length})</span>` : nothing}</summary>
          ${this.excOpen ? html`<div class="list">${this.th.cameras.map((c) => this.chip(excluded.includes(c.id), c.name, `exclude:${c.id}`, () => this.set('excluded', excluded.includes(c.id) ? excluded.filter((x) => x !== c.id) : [...excluded, c.id])))}</div>` : nothing}
        </details>
        <details data-rps-targets ?open=${this.tgtOpen} @toggle=${(e: Event) => (this.tgtOpen = (e.target as HTMLDetailsElement).open)}>
          <summary>${rpt('targets')}${nTargets ? html` <span class="n">(${nTargets})</span>` : nothing}</summary>
          ${this.tgtOpen ? html`<div class="tgts">${this.th.cameras.filter((c) => !excluded.includes(c.id)).map((c) => html`<sw-field label=${c.name}><input class="ltr" type="number" inputmode="numeric" step="1"
            min=${this.th!.ranges.required_days.min} max=${this.th!.ranges.required_days.max} data-rps-target=${c.id} placeholder=${rpt('targetDefault', { n: v.required_days })}
            .value=${targets[c.id] ? String(targets[c.id]) : ''} @change=${(e: Event) => this.setTarget(c.id, (e.target as HTMLInputElement).value, v.required_days)} /></sw-field>`)}</div>` : nothing}
        </details>` : nothing}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rps-save ?disabled=${this.busy || !this.dirty || invalidUsers} @click=${() => this.save()}>${rpt('save')}</sw-button>
        ${this.msg ? html`<span class=${this.msg.tone} role="status" data-rps-msg>${this.msg.text}</span>` : nothing}
      </div>
    </sw-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'recording-proof-settings': RecordingProofSettingsCard;
  }
}
