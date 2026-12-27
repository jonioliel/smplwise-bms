import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import '../components/sw-state-panel';
import { documentPage, downloadDocument, type TenantDocument, type TenantDocumentVersion } from '../api/tenants-documents';
import { tr } from '../i18n/msg/tenants-documents';
import { changeRefusal, codeOf, isGone } from './documents-logic';

/**
 * DOCUMENTS-OFFICE-2820: a version of a document as the residents see it - the pictures of its pages, one at a time (the original is only
 * ever downloaded, never opened in the browser). A page that is on its way keeps the place of the one before it.
 */
@customElement('tenants-document-viewer')
export class TenantsDocumentViewer extends LitElement {
  @property({ attribute: false }) doc!: TenantDocument;
  @property({ attribute: false }) version!: TenantDocumentVersion;
  @state() private page = 1;
  @state() private src = '';
  @state() private shown = 0;
  @state() private error = '';
  @state() private wait = false;
  /** the file cannot be shown at all: asking again cannot help */
  @state() private dead = false;
  @state() private saving = false;
  @state() private saveError = '';
  private seq = 0;

  static styles = css`
    :host { display: contents; }
    .page { block-size: min(68dvh, 52rem); display: grid; place-items: center; background: var(--sw-surface-3); border-radius: var(--sw-r-md); overflow: hidden; }
    img { max-inline-size: 100%; max-block-size: 100%; min-block-size: 0; object-fit: contain; }
    img[data-old] { opacity: 0.45; }
    .bar { display: flex; justify-content: center; min-block-size: var(--sw-ctl-h-md); }
    .err { margin: 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
  `;

  protected willUpdate(ch: PropertyValues<this>) {
    if (ch.has('version')) {
      this.page = 1;
      void this.load();
    }
  }

  disconnectedCallback() {
    this.seq += 1;
    if (this.src) URL.revokeObjectURL(this.src);
    this.src = '';
    super.disconnectedCallback();
  }

  private async load() {
    const mine = ++this.seq;
    this.error = '';
    this.wait = false;
    this.dead = false;
    try {
      const blob = await documentPage(this.doc.id, this.version.n, this.page);
      if (mine !== this.seq) return;
      if (this.src) URL.revokeObjectURL(this.src);
      this.src = URL.createObjectURL(blob);
      this.shown = this.page;
    } catch (err) {
      if (mine !== this.seq) return;
      this.error = changeRefusal(err);
      this.wait = codeOf(err) === 'document_preparing';
      this.dead = codeOf(err) === 'document_unreadable';
      if (isGone(err)) this.dispatchEvent(new CustomEvent('moved'));
    }
  }

  private async save() {
    this.saving = true;
    this.saveError = '';
    try {
      await downloadDocument(this.doc.id, this.version.n, this.version.file_name);
    } catch (err) {
      this.saveError = changeRefusal(err);
    }
    this.saving = false;
  }

  render() {
    const v = this.version;
    const name = tr('עמוד {n} מתוך {all}', { n: this.page, all: v.pages });
    return html`<sw-dialog open xl heading=${this.doc.title} subheading=${tr('גרסה {n}', { n: v.n })} data-document-viewer @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <div class="page" aria-busy=${String(!this.error && this.shown !== this.page)}>${this.error
        ? html`<sw-state-panel bare state=${this.wait ? 'stale' : 'error'} heading=${this.wait ? tr('העמודים עוד לא מוכנים') : tr('אי אפשר להציג את העמוד')} hint=${this.error} actionLabel=${this.dead ? '' : tr('ניסיון חוזר')} @action=${() => void this.load()}></sw-state-panel>`
        : this.src ? html`<img src=${this.src} alt=${name} ?data-old=${this.shown !== this.page} data-page=${this.shown}>` : html`<sw-state-panel bare state="loading"></sw-state-panel>`}</div>
      <div class="bar"><sw-pager label=${tr('עמודים')} .page=${this.page} .pages=${v.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; void this.load(); }}></sw-pager></div>
      ${this.saveError ? html`<p class="err" role="alert">${this.saveError}</p>` : nothing}
      <sw-button slot="footer" icon="download" ?disabled=${this.saving} data-download @click=${() => void this.save()}>${tr('הורדת הקובץ המקורי')}</sw-button></sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-document-viewer': TenantsDocumentViewer;
  }
}
