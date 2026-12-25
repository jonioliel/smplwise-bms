import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-icon';
import '../components/sw-dialog';
import { ApiError, describeError } from '../api/client';
import { conflictBox } from '../components/edit-conflict-box';
import { SharedEdit } from '../components/shared-edit';
import { archiveNotice, audiencePreview, createNotice, deleteNotice, getNotice, patchNotice, publishNotice, resendNotice, type Board, type Severity } from '../api/notices';
import { nt } from '../i18n/notices';
import { tr } from '../i18n/msg/components';
import { audienceBuildings, buildingState, toggleBuilding } from './building-audience';
import { NOTICE_PARTS, SEV_KEY, audienceOf, changesOf, draftOf, inputOf, pushState, validate, type Draft, type NoticePart } from './model';
import { canResendDraft, resendOutcome } from './resend-model';
import { noticesCss } from './styles';
import { dateInputLang } from '../api/day-format';

/** What a finished compose reports to its screen (`notice-saved`): the short confirmation to show; the screen reloads its list. */
export interface NoticeSavedDetail {
  message: string;
}

/**
 * CR-NOTICE106 / NOTICEADD-295: the compose dialog of a notice (title, text, severity, window, audience, TV boards, pinned, the TV
 * dwell), shared by ראשי › לוח הודעות and a board's "הודעות" tab in הגדרות › לוח הודעות. The screen opens it by setting `.draft`
 * (null = closed) and handles `notice-close` / `notice-saved`. A draft is deleted, a published notice is archived; both ask once inside the
 * dialog first. NOTICEDEL-295: with `canDelete` a published notice also offers "מחיקה" (event `notice-delete`, the screen's own confirmation).
 */
@customElement('notice-compose')
export class NoticeCompose extends LitElement {
  static styles = [noticesCss];

  @property({ attribute: false }) draft: Draft | null = null;
  @property({ attribute: false }) boards: Board[] = [];
  @property({ attribute: false }) floors: { id: string; name: string; building: string }[] = [];
  /** MULTI-BUILDING-HOME-2500 / NEXT-2500: the buildings a board can belong to (GET /notices/boards `buildings`; only on a multi-building
   * site) - a board chip names its building. */
  @property({ attribute: false }) boardBuildings: { id: string; name: string }[] = [];
  @property({ attribute: false }) groups: { id: string; name: string }[] = [];
  @property({ attribute: false }) roles: { id: string; name: string }[] = [];
  /** NOTICEPUSH-295: the writer holds notices.push (the checkbox can be changed) and the installation's "התראה בפרסום" default. */
  @property({ attribute: false }) canPush = false;
  /** NOTICEDEL-295: the writer holds notices.delete - a published notice then offers "מחיקה" (the screen asks once more in its own dialog). */
  @property({ attribute: false }) canDelete = false;
  @property({ attribute: false }) pushDefault: 'by_severity' | 'always' | 'never' = 'by_severity';
  /** LOST-EDITS-2820: the open form, beside what somebody else may save meanwhile. */
  private form: SharedEdit<Draft, NoticePart> | null = null;
  private get d(): Draft | null {
    return this.form?.draft ?? null;
  }
  @state() private err = '';
  /** The server said that somebody saved meanwhile, and nothing was typed or sent since: only then is the person asked to save again. */
  @state() private stale = false;
  @state() private audCount: number | null = null;
  @state() private audScope = true;
  @state() private busy = false;
  @state() private confirming = false;
  /** BOARD-MGMT-2381: the first click of "שמירה ושליחה שוב" turns it into the confirmation (the recipient count on the button). */
  @state() private confirmResend = false;
  private audTimer = 0;

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('draft')) {
      this.form = this.draft ? new SharedEdit(NOTICE_PARTS, this.draft) : null;
      this.err = '';
      this.stale = false;
      this.confirming = false;
      this.confirmResend = false;
      this.audCount = null;
      this.audScope = true;
      if (this.d) this.refreshAudience();
    }
  }

  private close(): void {
    clearTimeout(this.audTimer);
    this.dispatchEvent(new CustomEvent('notice-close', { bubbles: true, composed: true }));
  }

  private done(message: string): void {
    this.dispatchEvent(new CustomEvent<NoticeSavedDetail>('notice-saved', { detail: { message }, bubbles: true, composed: true }));
  }

  private set(p: Partial<Draft>): void {
    if (!this.d) return;
    this.form?.set(p.severity === 'critical' ? { ...p, pinned: true, untilArchived: false } : p);
    this.requestUpdate();
    this.err = '';
    this.stale = false;
    this.confirming = false;
    this.confirmResend = false;
    if ('aud' in p || 'floors' in p || 'groups' in p || 'roles' in p) this.refreshAudience();
  }

  private refreshAudience(): void {
    clearTimeout(this.audTimer);
    const d = this.d;
    if (!d) return;
    // CR-FE-PROMISES-2442: a failed count (any failure) shows no number - the dialog's "audience unknown" state
    this.audTimer = window.setTimeout(() => {
      (async () => {
        const r = await audiencePreview(audienceOf(d));
        this.audCount = r.users;
        this.audScope = r.in_scope;
      })().catch(() => {
        this.audCount = null;
      });
    }, 250);
  }

  private toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  /** Only what this person changed goes to the server, with the revision it was opened on. The answer is what the form stands on from here. */
  private async saveChanges(form: SharedEdit<Draft, NoticePart>): Promise<void> {
    const sent = form.draft;
    const push = (sent.status === 'draft' && this.canPush && sent.push !== null) ? { push: sent.push } : {};
    const body = { ...changesOf(sent, form.changed), ...(form.changed.includes('push') ? push : {}) };
    if (!Object.keys(body).length) return;
    const { notice } = await patchNotice(sent.id, { ...body, ...(sent.revision ? { revision: sent.revision } : {}) });
    form.saved(sent, { ...draftOf(notice), push: sent.push });
  }

  /** A refusal because the notice moved: what is saved now comes in under the open form, and the person looks again before anything is sent. */
  private async refused(form: SharedEdit<Draft, NoticePart>, e: unknown): Promise<void> {
    this.err = describeError(e);
    if (!(e instanceof ApiError) || e.status !== 409 || !form.draft.id) return;
    const r = await getNotice(form.draft.id).catch(() => null);
    if (!r?.notice.audience || this.form !== form) return;
    const now = draftOf(r.notice);
    form.moved(now);
    form.set({ status: now.status, revision: now.revision }); // not fields of the form: they follow what is saved
    this.stale = e.code === 'changed_meanwhile';
    this.audCount = null;
    this.refreshAudience();
  }

  private async save(publish: boolean): Promise<void> {
    const form = this.form;
    const d = this.d;
    if (!form || !d || form.both.length) return;
    const bad = validate(d);
    if (bad) {
      this.err = nt(bad);
      return;
    }
    this.busy = true;
    this.stale = false;
    try {
      // NOTICEPUSH-295: only a writer with notices.push sends the tick; a published notice never pushes again, so nothing is sent for it.
      // Publishing sends the value the checkbox shows (the default included); saving a draft remembers only what the author touched.
      const editable = d.status === 'new' || d.status === 'draft';
      const tick = !this.canPush || !editable ? undefined : publish ? pushState(d, this.pushDefault, true).checked : d.push ?? undefined;
      let sent = 0;
      if (!d.id) sent = (await createNotice({ ...inputOf(d), publish, ...(tick === undefined ? {} : { push: tick }) })).push?.recipients ?? 0;
      else {
        await this.saveChanges(form);
        if (publish && d.status === 'draft') sent = (await publishNotice(d.id, tick, form.draft.revision)).push?.recipients ?? 0;
      }
      // BOARD-MGMT-2381 (owner 03.11, answer 6A): saving a published notice never re-sends it; the message says how to send it again
      this.done(publish ? (sent ? nt('pushDone', { n: sent }) : nt('published')) : d.status === 'published' ? nt(canResendDraft(d, this.canPush) ? 'savedNoResend' : 'saved') : nt('savedDraft'));
    } catch (e) {
      await this.refused(form, e);
    } finally {
      this.busy = false;
    }
  }

  /** BOARD-MGMT-2381: "שמירה ושליחה שוב" on a published notice - the first click asks (the button shows the recipient count), the second
   * saves the edit and then sends the saved notice once more. Never automatic: a plain "שמירה" sends nothing. */
  private async saveAndResend(): Promise<void> {
    const form = this.form;
    const d = this.d;
    if (!form || !d?.id || form.both.length) return;
    const bad = validate(d);
    if (bad) {
      this.err = nt(bad);
      return;
    }
    if (!this.confirmResend) {
      this.confirmResend = true;
      return;
    }
    this.busy = true;
    this.stale = false;
    try {
      await this.saveChanges(form);
      const out = resendOutcome((await resendNotice(d.id, form.draft.revision)).push);
      this.done(nt(out.key, { n: out.n }));
    } catch (e) {
      await this.refused(form, e);
    } finally {
      this.busy = false;
      this.confirmResend = false;
    }
  }

  /** The second click of "מחיקת הטיוטה" / "ארכוב": a draft is deleted, a published notice goes to the archive. */
  private async removeNotice(): Promise<void> {
    const d = this.d;
    if (!d?.id) {
      this.close();
      return;
    }
    if (!this.confirming) {
      this.confirming = true;
      return;
    }
    this.busy = true;
    try {
      if (d.status === 'draft') {
        await deleteNotice(d.id);
        this.done(nt('deleted'));
      } else {
        await archiveNotice(d.id);
        this.done(nt('archived'));
      }
    } catch (e) {
      this.err = describeError(e);
    } finally {
      this.busy = false;
      this.confirming = false;
    }
  }

  /** "שליחת התראה לנמענים בפרסום": once, in the channels each recipient chose. Not offered for a notice that is already published. */
  private pushRow(d: Draft) {
    if (d.status === 'published' || d.status === 'archived') return nothing;
    const p = pushState(d, this.pushDefault, this.canPush);
    return html`<div class="fld" data-push-row><span class="lbl">${nt('pushTick')}</span>
      <label class="ck"><sw-toggle size="sm" labelHidden in-label label=${nt('pushTick')} data-push .checked=${p.checked} ?disabled=${p.disabled}
        @change=${(e: Event) => this.set({ push: toggled(e) })}></sw-toggle>${nt('pushTick')}</label>
      <span class="hint">${d.aud === 'tv' ? nt('pushTv') : !this.canPush ? nt('pushNoPerm') : nt('pushHint')}</span></div>`;
  }

  /** MULTI-BUILDING-NEXT-2500: "כל מגדל א" - one key per building (only when the floors span two or more) that picks or clears all its
   * floors in the "לפי מקום" audience. */
  private buildingKeys(selected: string[]) {
    const names = audienceBuildings(this.floors);
    if (names.length < 2) return nothing;
    return html`<div class="chips" data-aud-buildings>${names.map((b) => {
      const st = buildingState(this.floors, selected, b);
      return html`<button class="pick" aria-pressed=${String(st === 'all')} data-aud-building=${b} data-state=${st}
        @click=${() => this.set({ floors: toggleBuilding(this.floors, this.draft?.floors ?? selected, b) })}><sw-icon name="building" size="12"></sw-icon>${nt('audBuilding', { name: b })}</button>`;
    })}</div>`;
  }

  private meanwhile(form: SharedEdit<Draft, NoticePart>) {
    const label: Record<NoticePart, string> = { title: nt('fTitle'), body: nt('fBody'), severity: nt('fSeverity'), pinned: nt('fPinned'), start: nt('fFrom'), end: nt('fTo'), audience: nt('fAudience'), boards: nt('fBoards'), dwell: nt('fDwell'), when: nt('fWhen'), push: nt('pushTick') };
    const names = (ids: string[], of: readonly { id: string; name: string }[]) => ids.map((id) => of.find((x) => x.id === id)?.name ?? id).join(', ');
    const at = (v: string) => (v ? v.slice(8, 10) + '.' + v.slice(5, 7) + '.' + v.slice(0, 4) + ' ' + v.slice(11, 16) : '');
    const yes = (v: boolean | null) => (v ? tr('כן') : tr('לא'));
    const value = (f: NoticePart, d: Draft): string => {
      if (f === 'severity') return nt(SEV_KEY[d.severity]);
      if (f === 'start') return at(d.from);
      if (f === 'end') return d.untilArchived ? nt('fUntilArchived') : at(d.to);
      if (f === 'boards') return names(d.boards, this.boards);
      if (f === 'pinned' || f === 'push') return yes(d[f]);
      if (f !== 'audience') return d[f];
      if (d.aud === 'place') return names(d.floors, this.floors.map((x) => ({ id: x.id, name: `${x.building} · ${x.name}` })));
      return d.aud === 'group' ? [names(d.groups, this.groups), names(d.roles, this.roles)].filter(Boolean).join(', ') : nt(d.aud === 'all' ? 'audAll' : 'audTv');
    };
    return conflictBox(form, { label: (f) => label[f], value, disabled: this.busy, refused: this.stale, chosen: () => { this.err = ''; this.confirmResend = false; this.refreshAudience(); this.requestUpdate(); } });
  }

  /** " · מגדל א" after a board that belongs to a building (MULTI-BUILDING-HOME-2500, Q68). */
  private boardBuilding(id: string | null | undefined) {
    const name = id ? this.boardBuildings.find((x) => x.id === id)?.name : undefined;
    return name ? html`<span class="bb" data-board-building> · ${name}</span>` : nothing;
  }

  render() {
    const form = this.form;
    const d = this.d;
    if (!form || !d) return html`<sw-dialog></sw-dialog>`;
    const wait = this.busy || form.both.length > 0;
    const sevs: Severity[] = ['info', 'alert', 'critical'];
    const auds: Draft['aud'][] = ['all', 'place', 'group', 'tv'];
    const editable = d.status === 'new' || d.status === 'draft';
    const removeKey = d.status === 'draft' ? 'deleteDraft' : 'archive';
    return html`<sw-dialog open wide data-compose-dialog heading=${d.id ? nt('editTitle') : nt('composeTitle')} subheading=${nt('composeSub')} @close=${() => this.close()}>
      ${this.meanwhile(form)}
      <div class="two">
        <div class="form">
          <div class="fld"><label for="nt-title">${nt('fTitle')}</label><input id="nt-title" class="inp" maxlength="120" .value=${d.title} @input=${(e: Event) => this.set({ title: (e.target as HTMLInputElement).value })}></div>
          <div class="fld"><label for="nt-body">${nt('fBody')}</label><textarea id="nt-body" class="inp" maxlength="2000" .value=${d.body} @input=${(e: Event) => this.set({ body: (e.target as HTMLTextAreaElement).value })}></textarea></div>
          <div class="r">
            <div class="fld"><span class="lbl">${nt('fSeverity')}</span><sw-segmented label=${nt('fSeverity')} data-sev value=${d.severity} @change=${(e: CustomEvent<SegmentedChange>) => this.set({ severity: e.detail.value as typeof d.severity })}
              .options=${sevs.map((s) => ({ value: s, label: nt(SEV_KEY[s]) }))}></sw-segmented></div>
            <div class="fld"><span class="lbl">&nbsp;</span><label class="ck"><sw-toggle size="sm" labelHidden in-label label=${nt('fPinned')} .checked=${d.pinned} @change=${(e: Event) => this.set({ pinned: toggled(e) })}></sw-toggle>${nt('fPinned')}</label></div>
          </div>
          <div class="r">
            <div class="fld"><label for="nt-from">${nt('fFrom')}</label><input id="nt-from" class="inp num" type="datetime-local" lang=${dateInputLang()} .value=${d.from} @input=${(e: Event) => this.set({ from: (e.target as HTMLInputElement).value })}></div>
            <div class="fld"><label for="nt-to">${nt('fTo')}</label><input id="nt-to" class="inp num" type="datetime-local" lang=${dateInputLang()} ?disabled=${d.untilArchived} .value=${d.to} @input=${(e: Event) => this.set({ to: (e.target as HTMLInputElement).value })}>
              ${d.severity === 'critical' ? html`<span class="hint">${nt('criticalNeedsEnd')}</span>`
                : html`<label class="ck"><sw-toggle size="sm" labelHidden in-label label=${nt('fUntilArchived')} .checked=${d.untilArchived} @change=${(e: Event) => this.set({ untilArchived: toggled(e) })}></sw-toggle>${nt('fUntilArchived')}</label>`}</div>
          </div>
          <div class="r">
            <div class="fld"><label for="nt-dwell">${nt('fDwell')}</label><input id="nt-dwell" class="inp short num" type="number" min="3" max="600" .value=${d.dwell} @input=${(e: Event) => this.set({ dwell: (e.target as HTMLInputElement).value })}><span class="hint">${nt('fDwellHint')}</span></div>
            <div class="fld"><label for="nt-when">${nt('fWhen')}</label><input id="nt-when" class="inp" maxlength="60" .value=${d.when} placeholder=${nt('fWhenHint')} @input=${(e: Event) => this.set({ when: (e.target as HTMLInputElement).value })}></div>
          </div>
        </div>
        <div class="form">
          <div class="fld"><span class="lbl">${nt('fAudience')}</span>
            <sw-segmented data-aud value=${d.aud} @change=${(e: CustomEvent<SegmentedChange>) => this.set({ aud: e.detail.value as typeof d.aud })}
              .options=${auds.map((a) => ({ value: a, label: nt(a === 'all' ? 'audAll' : a === 'place' ? 'audPlace' : a === 'group' ? 'audGroup' : 'audTv'), attrs: { 'data-a': a } }))}></sw-segmented>
            ${d.aud === 'place' ? this.buildingKeys(d.floors) : nothing}
            ${d.aud === 'place' ? html`<div class="chips">${this.floors.map((f) => html`<button class="pick" aria-pressed=${String(d.floors.includes(f.id))} @click=${() => this.set({ floors: this.toggle(d.floors, f.id) })}>${f.building} · ${f.name}</button>`)}</div>` : nothing}
            ${d.aud === 'group' ? html`<div class="chips">${this.groups.map((g) => html`<button class="pick" aria-pressed=${String(d.groups.includes(g.id))} @click=${() => this.set({ groups: this.toggle(d.groups, g.id) })}>${g.name}</button>`)}
              ${this.roles.map((r) => html`<button class="pick" aria-pressed=${String(d.roles.includes(r.id))} @click=${() => this.set({ roles: this.toggle(d.roles, r.id) })}>${r.name}</button>`)}</div>` : nothing}
            ${d.aud !== 'tv' && this.audCount !== null ? html`<div class="sum"><sw-icon name="users" size="14"></sw-icon><b class="num">${this.audCount}</b>${nt('audUsers', { n: '' }).trim()}</div>` : nothing}
            ${!this.audScope ? html`<span class="err">${nt('audOutOfScope')}</span>` : nothing}
          </div>
          <div class="fld"><span class="lbl">${nt('fBoards')}</span>
            ${this.boards.length ? html`<div class="chips" data-boards>${this.boards.map((b) => html`<button class="pick" ?disabled=${!b.enabled} aria-pressed=${String(d.boards.includes(b.id))} data-board-pick=${b.id}
              @click=${() => this.set({ boards: this.toggle(d.boards, b.id) })}><sw-icon name="wall" size="12"></sw-icon>${b.enabled ? b.name : nt('boardOff', { name: b.name })}${this.boardBuilding(b.building_id)}</button>`)}</div>`
              : html`<span class="hint">${nt('noBoards')}</span>`}
          </div>
          ${this.pushRow(d)}
        </div>
      </div>
      ${this.err ? html`<p class="err" role="alert" data-compose-error>${this.err}</p>` : nothing}
      ${d.status === 'new' ? html`<sw-button slot="footer" variant="ghost" @click=${() => this.close()}>${nt('cancel')}</sw-button>` : nothing}
      ${d.id && d.status !== 'archived' ? html`<sw-button slot="footer" variant=${this.confirming ? 'danger' : 'ghost'} ?disabled=${this.busy} data-remove-notice @click=${() => this.removeNotice()}>${this.confirming ? nt(d.status === 'draft' ? 'confirmDelete' : 'confirmArchive') : nt(removeKey)}</sw-button>` : nothing}
      ${d.id && d.status === 'published' && this.canDelete ? html`<sw-button slot="footer" variant="ghost" ?disabled=${this.busy} data-delete-notice @click=${() => this.dispatchEvent(new CustomEvent('notice-delete', { detail: { id: d.id }, bubbles: true, composed: true }))}>${nt('delete')}</sw-button>` : nothing}
      ${canResendDraft(d, this.canPush) ? html`<sw-button slot="footer" variant=${this.confirmResend ? 'primary' : 'secondary'} ?disabled=${wait} data-save-resend @click=${() => this.saveAndResend()}>${this.confirmResend
        ? (this.audCount !== null ? nt('resendConfirmN', { n: this.audCount }) : nt('resendConfirm')) : nt('saveResend')}</sw-button>` : nothing}
      ${editable ? html`<sw-button slot="footer" ?disabled=${wait} data-save-draft @click=${() => this.save(false)}>${nt('saveDraft')}</sw-button>` : nothing}
      ${d.status !== 'archived' ? html`<sw-button slot="footer" variant="primary" ?disabled=${wait} data-publish @click=${() => this.save(editable)}>${d.status === 'published' ? nt('save') : nt('publish')}</sw-button>` : nothing}
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'notice-compose': NoticeCompose;
  }
}
