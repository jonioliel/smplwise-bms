/**
 * TENANTS-LINK-2690: the residents' app link on the residents screen (design docs/changes/CR-TENANTS-2690.md 8.1, 13 "App link").
 *
 *  - `<tenants-invite-key>`: the bar key "Link to the app" and its dialog - the building's link (copy, its QR code, a printable sheet
 *    with the same code), the app state of the building's cards, whether the gate offers the app now (version, size, SHA-256 - or why
 *    not), replacing the link (the old one stops at once), and sending it: the audience (the building, a floor or an apartment), the
 *    preview in three groups - who gets it, who got it and did not install, who cannot and why - and one press to send, with a second
 *    confirmation for more than one person. The dialog never scrolls: long groups page inside it.
 *  - `<tenants-invite-card>`: the key in a card's app row - send the link to this card (or send it again), after the same preview.
 *
 * The screen fires nothing new: both elements fire `card-changed` (bubbling, composed) after a send, so the residents screen refreshes
 * the building and the card as it already does after a pairing ends.
 */
import { LitElement, html, css, nothing, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-dropdown';
import type { DropdownItem } from '../components/sw-dropdown';
import { confirmDialog } from '../components/confirm-dialog';
import { copyText } from '../components/architect-request';
import { ApiError, apiBlob, describeError, get, path, post } from '../api/client';
import { dispositionName, saveBlob } from '../api/download';
import type { TenantLinkPoster, TenantLinkPreview, TenantLinkSent, TenantLinkView, TenantLobbyPoster } from '../api/generated/wire-tenants-link';
import type { TenantCardDetail, TenantsStructure } from '../api/generated/wire-tenants';
import { floorsTopDown } from './residents-logic';
import { residentsCss } from './residents-styles';
import { audienceBody, cardBody, formatBytes, pageOf, posterAfterMade, posterNotice, posterPdfName, qrPath, readPreview, shaGroups, type AudienceScope, type PreviewPerson } from './invite-logic';
import { printPoster } from './lobby-poster';
import { uiLocale } from '../i18n/locale';
import { tr } from '../i18n/msg/tenants-link';
import { unitName } from '../i18n/unit-name';

// ------------------------------------------------------------------------------------------------ calls

const buildingLink = (buildingId: string) => get<TenantLinkView>(path`tenants/buildings/${buildingId}/link`);
const replaceLink = (buildingId: string) => post<TenantLinkView>(path`tenants/buildings/${buildingId}/link/replace`);
const previewSend = (body: Record<string, unknown>) => post<TenantLinkPreview>('tenants/link/send/preview', body);
export const sendLink = (body: Record<string, unknown>) => post<TenantLinkSent>('tenants/link/send', body);
// TENANTS-LOBBY-QR-2750: the lobby poster (the print view's model; the same poster as an A4 PDF)
const lobbyPoster = (buildingId: string) => get<TenantLobbyPoster>(path`tenants/buildings/${buildingId}/link/poster`);
const lobbyPosterPdf = (buildingId: string) => apiBlob(path`tenants/buildings/${buildingId}/link/poster.pdf`);
// TENANTS-LOBBY-POSTER-WARNING-2750: a manager marks the posters at every entrance replaced (the code the line shows)
const postersReplaced = (buildingId: string, code: string) =>
  post<TenantLinkPoster>(path`tenants/buildings/${buildingId}/link/posters-replaced`, { code });

// read through tr() when drawn (RELEASE-2690-TRAIN: the texts are source-text keys of msg/tenants-link, not hard-coded Hebrew)
const REASON_TEXT = (): Record<string, string> => ({
  no_phone: tr('אין מספר טלפון בכרטיס'),
  no_consent: tr('אין הסכמה לקבל הודעות בוואטסאפ'),
  marketing_consent: tr('באתר מסחרי או מעורב צריך הסכמה להודעות שיווק, ואין כזו'),
  sent_recently: tr('הקישור כבר נשלח אליו היום כמספר ההזמנות שנקבע בהגדרות'),
  sent_enough: tr('הקישור נשלח אליו כבר שלוש פעמים. אפשר לשלוח שוב רק מהכרטיס שלו'),
});
const BLOCKER_TEXT = (): Record<string, string> => ({
  gate_off: tr('הכניסה של הדיירים כבויה בהגדרות. הקישור לא יפתח דבר עד שתופעל.'),
  no_address: tr('לאתר אין עדיין כתובת ציבורית (https). אפשר להגדיר אותה בהגדרות הדפים הציבוריים.'),
  no_channel: tr('אין מספר וואטסאפ שמשרת את הודעות הדיירים.'),
  no_page: tr('דף ההורדה של הדיירים עוד לא מותקן בגרסה הזו, ולכן הקישור עוד לא נשלח.'),
});
const PROBLEM_TEXT = (): Record<string, string> => ({
  no_folder: tr('תיקיית ההורדות לא נמצאה.'),
  absent: tr('עוד לא הועלתה חבילת אפליקציה לדיירים.'),
  too_large: tr('קובץ החבילה גדול מהמותר.'),
  sidecar_invalid: tr('קובץ הפרטים שליד החבילה חסר או פגום.'),
  wrong_app_id: tr('החבילה אינה אפליקציית הדיירים.'),
  hash_mismatch: tr('החבילה אינה תואמת את קובץ הפרטים שלה.'),
  manifest_mismatch: tr('פרטי הגרסה בחבילה אינם תואמים את קובץ הפרטים.'),
  unsigned: tr('החבילה אינה חתומה.'),
  debug_signed: tr('החבילה חתומה במפתח פיתוח, לא במפתח השחרור.'),
  cert_mismatch: tr('החבילה חתומה במפתח אחר ממפתח השחרור.'),
  not_release: tr('החבילה אינה גרסת שחרור.'),
  no_pin: tr('מפתח השחרור של אפליקציית הדיירים עוד לא נרשם בגרסה הזו, ולכן לא מוצעת חבילה.'),
  signer_mismatch: tr('חתימות החבילה אינן של מפתח אחד: יותר מחותם אחד, החלפת מפתח, או שחסרה חתימה מסוג v2.'),
  min_sdk: tr('החבילה מתאימה גם לגרסאות אנדרואיד ישנות מ־7, ולכן אינה מוצעת.'),
  unreadable: tr('אי אפשר לקרוא את קובץ החבילה.'),
});

const inviteCss = css`
  :host { display: contents; }
  .ivx { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
  .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .link { display: grid; grid-template-columns: auto 1fr; gap: var(--sw-s-3); align-items: center; }
  .qr { inline-size: 8.25rem; block-size: 8.25rem; border-radius: var(--sw-r-md); background: white; padding: var(--sw-s-1); box-sizing: border-box; }
  .url { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-text-2); min-inline-size: 0; }
  .facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sw-s-2); }
  .fact { background: var(--sw-surface-2); border-radius: var(--sw-r-md); padding: var(--sw-s-2); text-align: center; }
  .fact b { display: block; font-size: var(--sw-fs-lg); }
  .fact small { color: var(--sw-text-2); }
  .rel { font-size: var(--sw-fs-sm); }
  .rel .sha { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; color: var(--sw-text-2); user-select: all; }
  .warn { color: var(--sw-warning-text); }
  .err { color: var(--sw-danger-text); }
  .poster { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; font-size: var(--sw-fs-sm); min-inline-size: 0;
    border: thin solid var(--sw-border); border-radius: var(--sw-r-md); padding: var(--sw-s-1) var(--sw-s-2); }
  .poster[data-poster-state='stale'] { border-color: var(--sw-warning-text); }
  .poster .pc { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; letter-spacing: 0.04em; }
  .poster .pt { display: flex; flex-direction: column; min-inline-size: 0; flex: 1 1 14rem; }
  .poster .pt b { font-weight: 600; }
  /* TENANTS-LOBBY-POSTER-WARNING-2750: the "mark replaced" key sits beside the code it confirms, in the title line - no key row of its own */
  .poster .pth { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2); }
  .grp { border: thin solid var(--sw-border); border-radius: var(--sw-r-md); padding: var(--sw-s-2); display: flex; flex-direction: column; gap: var(--sw-s-1); min-inline-size: 0; }
  .grp h4 { margin: 0; font-size: var(--sw-fs-sm); display: flex; justify-content: space-between; gap: var(--sw-s-2); }
  .grp ul { margin: 0; padding: 0; list-style: none; font-size: var(--sw-fs-xs); }
  .grp li { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grp .why { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
  .pg { display: flex; align-items: center; gap: var(--sw-s-1); font-size: var(--sw-fs-xs); }
  .sp { flex: 1; }
  @media (max-width: 56.1875em) {
    [data-invite-open] .lb { display: none; }
  }
  @media (max-width: 45em) {
    .groups, .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    /* TENANTS-LOBBY-QR-2750: minmax(0, 1fr) - a bare 1fr grew to the address's one-line width and clipped the keys and the note */
    .link { grid-template-columns: minmax(0, 1fr); justify-items: center; }
    .link > .ivx { justify-self: stretch; }
  }
`;

const GROUP_PER = 5;
const GROUP_PER_PHONE = 3;
const perGroup = () => (typeof matchMedia === 'function' && matchMedia('(max-width: 45em)').matches ? GROUP_PER_PHONE : GROUP_PER);

abstract class InviteBase extends LitElement {
  @state() protected preview: TenantLinkPreview | null = null;
  @state() protected previewError = '';
  @state() protected busy = false;
  @state() protected done = '';
  @state() protected pages: Record<string, number> = {};

  protected abstract audience(): Record<string, unknown>;

  protected async loadPreview() {
    this.previewError = '';
    this.done = '';
    this.busy = true;
    try {
      this.preview = await previewSend(this.audience());
      this.pages = {};
    } catch (e) {
      this.preview = null;
      this.previewError = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  protected async send() {
    const p = this.preview;
    if (!p) return;
    const read = readPreview(p);
    if (!read.canSend) return;
    if (read.confirm) {
      const ok = await confirmDialog({
        heading: tr('שליחת הקישור לאפליקציה'),
        body: tr('הקישור יישלח בוואטסאפ אל {n} אנשים. ההודעות יוצאות לאט, לפי חלק הדיירים במספר המשותף (כ־{m} דקות).', { n: read.recipients, m: p.whatsapp.minutes ?? '—' }),
        confirmLabel: tr('שליחה'),
      });
      if (!ok) return;
    }
    this.busy = true;
    this.previewError = '';
    try {
      const r = await sendLink({ ...this.audience(), plan: p.plan });
      this.done = tr('הקישור יצא אל {n} אנשים. הכרטיסים יתעדכנו כשההודעות יישלחו.', { n: r.queued });
      this.preview = null;
      this.dispatchEvent(new CustomEvent('card-changed', { bubbles: true, composed: true }));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'plan_changed') {
        this.previewError = tr('רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.');
        await this.loadPreview();
        this.previewError = tr('רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.');
      } else {
        this.previewError = describeError(e);
      }
    } finally {
      this.busy = false;
    }
  }

  private names(key: string, people: readonly PreviewPerson[]) {
    const pg = pageOf(people, this.pages[key] ?? 1, perGroup());
    return html`<ul>${pg.items.map((x) => html`<li title=${`${x.name} · ${unitName(x)}`}>${x.name} · ${unitName(x)}</li>`)}</ul>
      ${pg.pages > 1 ? html`<div class="pg"><sw-pager .page=${pg.page} .pages=${pg.pages}
          @page-change=${(e: CustomEvent<{ page: number }>) => (this.pages = { ...this.pages, [key]: e.detail.page })}></sw-pager></div>` : nothing}`;
  }

  protected previewView() {
    const p = this.preview;
    if (!p) return nothing;
    const read = readPreview(p);
    return html`
      <div class="groups" data-invite-preview>
        <div class="grp" data-group="gets"><h4>${tr('יקבלו את הקישור')}<span class="num">${read.gets}</span></h4>${this.names('gets', p.gets)}</div>
        <div class="grp" data-group="again"><h4>${tr('קיבלו ולא התקינו')}<span class="num">${read.again}</span></h4>
          <span class="why" data-again-sends=${p.again_sends ? 'yes' : 'no'}>${p.again_sends ? tr('יקבלו אותו שוב') : tr('לא יקבלו אותו שוב: השליחה החוזרת כבויה בהגדרות')}</span>${this.names('again', p.again)}</div>
        <div class="grp" data-group="cannot"><h4>${tr('לא יכולים לקבל')}<span class="num">${read.cannot}</span></h4>
          ${read.reasons.map((r) => html`<span class="why" data-reason=${r.reason}>${REASON_TEXT()[r.reason] ?? r.reason} (${r.n})</span>`)}
          ${this.names('cannot', read.reasons.flatMap((r) => r.people))}</div>
      </div>
      ${read.paired ? html`<p class="rel" data-paired>${tr('{n} כבר מחוברים לאפליקציה ולא יקבלו את הקישור.', { n: read.paired })}</p>` : nothing}
      ${p.blockers.map((b) => html`<p class="warn" role="alert" data-blocker=${b}>${BLOCKER_TEXT()[b] ?? b}</p>`)}
      <div class="row"><span class="sp"></span>
        <button type="button" class="pill primary" data-invite-send ?disabled=${!read.canSend || this.busy} @click=${() => void this.send()}>
          <sw-icon name="share" size="16"></sw-icon>${read.recipients ? tr('שליחה אל {n}', { n: read.recipients }) : tr('אין למי לשלוח')}</button></div>`;
  }
}

@customElement('tenants-invite-key')
export class TenantsInviteKey extends InviteBase {
  @property() buildingId = '';
  @property({ attribute: false }) structure: TenantsStructure | null = null;
  /** the apartment chosen on the screen (the "apartment" audience starts with it) */
  @property() unitId = '';
  @state() private open = false;
  @state() private view: TenantLinkView | null = null;
  @state() private error = '';
  @state() private copied = false;
  @state() private scope: AudienceScope = 'building';
  @state() private floorId = '';
  @state() private pickedUnit = '';
  @state() private tab: 'link' | 'send' = 'link';
  @state() private posterBusy = false;
  @state() private posterError = '';

  static styles = [residentsCss, inviteCss];

  protected audience() {
    return audienceBody({ scope: this.scope, buildingId: this.buildingId, floorId: this.floorId, unitId: this.pickedUnit, again: true });
  }

  private async show() {
    this.open = true;
    this.view = null;
    this.error = '';
    this.preview = null;
    this.done = '';
    this.posterError = '';
    const floors = floorsTopDown(this.structure);
    this.pickedUnit = this.unitId || '';
    this.floorId = floors.find((f) => f.units.some((u) => u.id === this.unitId))?.id ?? floors[0]?.id ?? '';
    this.scope = 'building';
    this.tab = 'link';
    try {
      this.view = await buildingLink(this.buildingId);
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async copy() {
    if (!this.view?.url) return;
    this.copied = await copyText(this.view.url);
    if (this.copied) setTimeout(() => (this.copied = false), 2500);
  }

  private async replace() {
    const ok = await confirmDialog({
      heading: tr('החלפת הקישור של הבניין'),
      body: tr('הקישור הנוכחי יפסיק לעבוד מיד: גם הודעות שכבר נשלחו וגם כרזות ודפים מודפסים עם הקוד הישן. הודעות שעוד ממתינות לשליחה מבוטלות. טלפונים שכבר מחוברים ימשיכו לעבוד. אחרי ההחלפה צריך לשלוח מחדש ולהדפיס כרזה חדשה.'),
      confirmLabel: tr('החלפה'),
      danger: true,
    });
    if (!ok) return;
    this.busy = true;
    try {
      this.view = await replaceLink(this.buildingId);
      this.done = tr('הקישור הוחלף. הקישור הישן כבר לא פותח דבר. יש להדפיס כרזה חדשה לכל כניסה.');
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  /** A poster was made (the print view or the PDF): the line's date moves; the warning stays until the posters are marked replaced. */
  private posterMade(at: string) {
    if (this.view) this.view = { ...this.view, poster: posterAfterMade(this.view.poster, at) };
  }

  /** TENANTS-LOBBY-POSTER-WARNING-2750: the manager confirms that a poster with the live code hangs at every entrance; the server records
   * it (audited) and the warning goes for every manager. A refusal (the code changed meanwhile) keeps the warning and says why. */
  private async markPostersReplaced() {
    const code = this.view?.poster.code ?? '';
    if (!code) return;
    const ok = await confirmDialog({
      heading: tr('סימון שהכרזות הוחלפו'),
      body: tr('סמנו רק אחרי שכרזה עם הקוד {code} תלויה בכל כניסה של הבניין. האזהרה תיעלם לכל המנהלים, והסימון יירשם ביומן.', { code }),
      confirmLabel: tr('סימון'),
    });
    if (!ok) return;
    this.posterBusy = true;
    this.posterError = '';
    let marked = false;
    try {
      const poster = await postersReplaced(this.buildingId, code);
      if (this.view) this.view = { ...this.view, poster };
      marked = true;
    } catch (e) {
      this.posterError = describeError(e);
      // security review P-5: a 409 means the live code moved on (the link was replaced meanwhile) - read the link again so the line
      // shows the code to check the posters against; the reason stays beside it
      if (e instanceof ApiError && e.status === 409) {
        try {
          this.view = await buildingLink(this.buildingId);
        } catch {
          /* the reason already shows; the dialog opened again reads the link */
        }
      }
    } finally {
      this.posterBusy = false;
    }
    if (marked) {
      // the mark key is gone with the warning: the focus moves to "print the poster" rather than falling to the page
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLElement>('[data-poster-print]')?.focus();
    }
  }

  private async printLobbyPoster() {
    this.posterBusy = true;
    this.posterError = '';
    try {
      const p = await lobbyPoster(this.buildingId);
      printPoster(p);
      this.posterMade(p.made_at);
    } catch (e) {
      this.posterError = describeError(e);
    } finally {
      this.posterBusy = false;
    }
  }

  private async downloadPoster() {
    const code = this.view?.poster.code ?? '';
    this.posterBusy = true;
    this.posterError = '';
    try {
      const { blob, headers } = await lobbyPosterPdf(this.buildingId);
      saveBlob(blob, dispositionName(headers.get('Content-Disposition'), posterPdfName(code)));
      this.posterMade(new Date().toISOString());
    } catch (e) {
      this.posterError = describeError(e);
    } finally {
      this.posterBusy = false;
    }
  }

  /** The lobby poster line: the live poster code, the print and PDF keys, and - once the link was replaced after posters were made - that
   * the posters with an earlier code open nothing, with the key that marks them replaced (TENANTS-LOBBY-POSTER-WARNING-2750). */
  private posterLine(v: TenantLinkView) {
    const n = posterNotice(v.poster);
    if (n.kind === 'none') return nothing;
    const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
    return html`<div class="poster" data-poster data-poster-state=${n.kind}>
      <sw-icon name=${n.kind === 'stale' ? 'warning' : 'qr'} size="16" class=${n.kind === 'stale' ? 'warn' : ''}></sw-icon>
      <span class="pt"><span class="pth"><span><b>${tr('כרזה ללובי')}</b> · ${tr('קוד')} <span class="pc" data-poster-code>${n.code}</span></span>
        ${n.kind === 'stale'
          ? html`<button type="button" class="pill mini" data-poster-replaced ?disabled=${this.posterBusy} @click=${() => void this.markPostersReplaced()}>
              <sw-icon name="check" size="14"></sw-icon>${tr('סימון שהוחלפו')}</button>`
          : nothing}</span>
        ${n.kind === 'stale'
          ? html`<span class="warn" role="status" data-poster-stale>${tr('הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.')}</span>`
          : html`<span class="muted">${n.lastMade ? tr('כרזה אחרונה הוכנה ב־{d}, עם הקוד הזה.', { d: day(n.lastMade) }) : tr('כרזה בגודל A4 להדפסה, עם קוד ה־QR של הבניין.')}</span>`}</span>
      <button type="button" class="pill" data-poster-print data-invite-print ?disabled=${this.posterBusy} @click=${() => void this.printLobbyPoster()}>
        <sw-icon name="qr" size="15"></sw-icon>${tr('כרזה להדפסה')}</button>
      <button type="button" class="pill" data-poster-pdf ?disabled=${this.posterBusy} @click=${() => void this.downloadPoster()}>
        <sw-icon name="download" size="15"></sw-icon>PDF</button>
    </div>
    ${this.posterError ? html`<p class="err" role="alert" data-invite-error>${this.posterError}</p>` : nothing}`;
  }

  private qr(url: string) {
    const q = qrPath(url);
    return html`<svg class="qr" viewBox="0 0 ${q.size} ${q.size}" shape-rendering="crispEdges" role="img" aria-label=${tr('קוד QR של הקישור')} data-invite-qr>${svg`<path d=${q.d} fill="black"></path>`}</svg>`;
  }

  private body() {
    if (this.error && !this.view) return html`<p class="err" role="alert" data-invite-error>${this.error}</p>`;
    const v = this.view;
    if (!v) return html`<p class="muted">${tr('טוען…')}</p>`;
    const r = v.release;
    const floors = floorsTopDown(this.structure);
    const units = floors.find((f) => f.id === this.floorId)?.units ?? [];
    const tabs = html`<sw-segmented size="sm" block label=${tr('הקישור לאפליקציית הדיירים')} data-invite-tabs .value=${this.tab}
      .options=${[{ value: 'link', label: tr('הקישור') }, { value: 'send', label: tr('שליחה לדיירים') }]}
      @change=${(e: CustomEvent<{ value: string }>) => (this.tab = e.detail.value as 'link' | 'send')}></sw-segmented>`;
    return html`<div class="ivx" data-invite-dialog data-tab=${this.tab}>
      ${tabs}
      ${this.tab === 'link' ? html`
      ${v.url
        ? html`<div class="link">${this.qr(v.url)}<div class="ivx">
            <span class="url" data-invite-url title=${v.url}>${v.url}</span>
            <div class="row">
              <button type="button" class="pill" data-invite-copy @click=${() => void this.copy()}><sw-icon name="copy" size="15"></sw-icon>${this.copied ? tr('הועתק') : tr('העתקה')}</button>
              ${v.can_replace ? html`<button type="button" class="pill danger" data-invite-replace ?disabled=${this.busy} @click=${() => void this.replace()}><sw-icon name="refresh" size="15"></sw-icon>${tr('החלפת הקישור')}</button>` : nothing}
            </div>
            <span class="muted">${tr('קישור אחד לבניין. הוא מציג רק את שם הבניין; כדי להיכנס צריך גם את מספר הטלפון הרשום וקוד חד־פעמי.')}</span></div></div>`
        : html`<p class="warn" role="alert" data-invite-no-address>${BLOCKER_TEXT().no_address}</p>`}
      ${v.url ? this.posterLine(v) : nothing}
      ${v.gate_on ? nothing : html`<p class="warn" role="alert" data-invite-gate-off>${BLOCKER_TEXT().gate_off}</p>`}
      ${v.page_ready ? nothing : html`<p class="warn" role="alert" data-invite-no-page>${BLOCKER_TEXT().no_page}</p>`}
      <div class="facts" data-invite-counts>
        <div class="fact"><b>${v.counts.cards}</b><small>${tr('כרטיסים')}</small></div>
        <div class="fact"><b>${v.counts.paired}</b><small>${tr('מחוברים')}</small></div>
        <div class="fact"><b>${v.counts.sent_not_paired}</b><small>${tr('קישור נשלח')}</small></div>
        <div class="fact"><b>${v.counts.not_sent}</b><small>${tr('קישור לא נשלח')}</small></div>
      </div>
      <div class="rel" data-invite-release=${r.available ? 'available' : r.problem ?? 'none'}>
        ${r.available
          ? html`${tr('האפליקציה זמינה להורדה: גרסה {v} · {s}', { v: r.version_name ?? '', s: formatBytes(r.size ?? 0) })}<br>
              <span class="sha" title="SHA-256">${shaGroups(r.sha256 ?? '')}</span>`
          : html`<span class="warn">${tr('אנדרואיד: האפליקציה לא מוצעת כרגע להורדה.')} ${PROBLEM_TEXT()[r.problem ?? ''] ?? ''}</span>
              <span class="muted">${tr('באייפון ובמחשב הקישור עובד בדפדפן גם בלי החבילה.')}</span>`}
      </div>
      ` : html`
      <div class="row">
        <sw-segmented size="sm" label=${tr('למי לשלוח')} data-invite-scope .value=${this.scope}
          .options=${[{ value: 'building', label: tr('כל הבניין') }, { value: 'floor', label: tr('קומה') }, { value: 'unit', label: tr('יחידה') }]}
          @change=${(e: CustomEvent<{ value: string }>) => { this.scope = e.detail.value as AudienceScope; this.preview = null; }}></sw-segmented>
        ${this.scope !== 'building' ? html`<sw-dropdown dd-size="sm" label=${tr('קומה')} data-invite-floor .value=${this.floorId}
            .items=${floors.map((f): DropdownItem => ({ id: f.id, label: f.name }))}
            @change=${(e: CustomEvent<{ id: string }>) => { this.floorId = e.detail.id; this.pickedUnit = ''; this.preview = null; }}></sw-dropdown>` : nothing}
        ${this.scope === 'unit' ? html`<sw-dropdown dd-size="sm" label=${tr('יחידה')} placeholder=${tr('בחרו יחידה')} data-invite-unit .value=${this.pickedUnit}
            .items=${units.map((u): DropdownItem => ({ id: u.id, label: unitName(u) }))}
            @change=${(e: CustomEvent<{ id: string }>) => { this.pickedUnit = e.detail.id; this.preview = null; }}></sw-dropdown>` : nothing}
        <span class="sp"></span>
        <button type="button" class="pill" data-invite-check ?disabled=${this.busy || (this.scope === 'unit' && !this.pickedUnit)} @click=${() => void this.loadPreview()}>
          <sw-icon name="users" size="15"></sw-icon>${tr('מי יקבל?')}</button>
      </div>
      ${this.previewView()}
      `}
      ${this.previewError ? html`<p class="err" role="alert" data-invite-error>${this.previewError}</p>` : nothing}
      ${this.error && this.view ? html`<p class="err" role="alert">${this.error}</p>` : nothing}
      ${this.done ? html`<p class="rel" role="status" data-invite-done>${this.done}</p>` : nothing}
    </div>`;
  }

  render() {
    return html`<button type="button" class="pill" data-invite-open aria-label=${tr('קישור לאפליקציה')} title=${tr('קישור לאפליקציה')} ?disabled=${!this.buildingId} @click=${() => void this.show()}>
        <sw-icon name="link" size="16"></sw-icon><span class="lb">${tr('קישור לאפליקציה')}</span></button>
      <sw-dialog .open=${this.open} wide heading=${tr('הקישור לאפליקציית הדיירים')} subheading=${this.view?.building.name ?? ''}
        @close=${() => (this.open = false)}>${this.open ? this.body() : nothing}</sw-dialog>`;
  }
}

@customElement('tenants-invite-card')
export class TenantsInviteCard extends InviteBase {
  @property({ attribute: false }) card: TenantCardDetail | null = null;
  @state() private open = false;

  static styles = [residentsCss, inviteCss];

  protected audience() {
    return cardBody(this.card?.id ?? '');
  }

  private show() {
    this.open = true;
    this.preview = null;
    this.done = '';
    void this.loadPreview();
  }

  render() {
    const c = this.card;
    if (!c || c.app.state === 'paired') return html`<span></span>`;
    const again = Boolean(c.app.link_sent_at);
    return html`<button type="button" class="pill mini" data-invite-card=${again ? 'again' : 'send'} @click=${() => this.show()}>
        <sw-icon name="share" size="14"></sw-icon>${again ? tr('שליחה שוב') : tr('שליחת קישור')}</button>
      <sw-dialog .open=${this.open} heading=${tr('שליחת הקישור לאפליקציה')} subheading=${c.name} @close=${() => (this.open = false)}>
        ${this.open ? html`<div class="ivx" data-invite-card-dialog>
          ${this.busy && !this.preview ? html`<p class="muted">${tr('טוען…')}</p>` : nothing}
          ${this.previewView()}
          ${this.previewError ? html`<p class="err" role="alert" data-invite-error>${this.previewError}</p>` : nothing}
          ${this.done ? html`<p class="rel" role="status" data-invite-done>${this.done}</p>` : nothing}</div>` : nothing}
      </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-invite-key': TenantsInviteKey;
    'tenants-invite-card': TenantsInviteCard;
  }
}
