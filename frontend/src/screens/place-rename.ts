import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-field';
import { ToastController } from '../components/toast-controller';
import { liftRef, liftedReset } from '../components/top-layer';
import { describeError } from '../api/client';
import { Latest } from '../api/latest';
import { getPlaceName, givePlaceName, type PlaceKind, type PlaceName } from '../api/place-names';
import { changeSubArea } from '../api/sub-areas';
import { bidi } from '../i18n/bidi';
import { tr } from '../i18n/msg/place-names';

/** What a menu asks a new name for. `name` and `floor`: of a sub-area, which has no name but ours; the server tells the rest of the others. */
interface RenameTarget {
  kind: PlaceKind;
  id: string;
  name?: string;
  floor?: string;
}
type Shown = Pick<PlaceName, 'name' | 'renamed' | 'floor_name' | 'map' | 'source_was'> & { kind: PlaceKind; id: string; source: string | null };

const UNDO_MS = 10_000;

/**
 * RENAME-PLACES-2860 `<place-rename>` (pictures approved by the owner 30.12): the window that gives a floor, a sub-area or a room another name, and the
 * message after it with the way back. The name is ours only; the name of the home system is told beside it, and one press takes it again. The linked
 * floor or room of the map takes the name too when the person leaves the mark, which is on when the two names are one today. `show()` opens it;
 * `place-renamed` says that a name changed. Who may do it is the server's answer (`can_rename`): the menus offer nothing without it.
 */
@customElement('place-rename')
export class PlaceRename extends LitElement {
  @state() private at: Shown | null = null;
  @state() private text = '';
  @state() private withMap = false;
  @state() private busy = false;
  @state() private error = '';
  private back: (() => Promise<unknown>) | null = null;
  private readonly toast = new ToastController<'err'>(this, { ms: UNDO_MS });
  private asked = new Latest();

  static styles = [liftedReset, css`
    form { display: grid; gap: var(--sw-s-4); }
    .src { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 var(--sw-s-3); min-block-size: 2.75rem; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .src b { display: block; overflow-wrap: anywhere; font-weight: var(--sw-fw-medium); color: var(--sw-text); }
    .src .was { grid-column: 1 / -1; margin-block-start: var(--sw-s-1); }
    .map { display: grid; gap: var(--sw-s-1); }
    .map small, p { margin: 0; font-size: var(--sw-fs-sm); line-height: 1.45; color: var(--sw-text-2); overflow-wrap: anywhere; }
    .map small { padding-inline-start: 1.9rem; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .toast { position: fixed; inset-block-end: calc(var(--sw-s-6) + env(safe-area-inset-bottom, 0px)); inset-inline: 0; margin-inline: auto; inline-size: fit-content; z-index: var(--sw-z-toast); display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-4); border-radius: var(--sw-r-md); background: var(--sw-toast-bg); color: var(--sw-toast-text); font-size: var(--sw-fs-sm); box-shadow: var(--sw-shadow-3); max-inline-size: calc(100vw - var(--sw-s-8)); box-sizing: border-box; }
    .toast span { min-inline-size: 0; overflow-wrap: anywhere; }
    .toast button { flex: none; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 3px; min-block-size: var(--sw-s-8); cursor: pointer; }
    .toast button:focus-visible { outline: var(--sw-focus-w) solid currentColor; outline-offset: 2px; }
    @media (max-width: 767px) { .toast { inset-block-end: calc(var(--sw-bottomnav-h) + var(--sw-s-4) + env(safe-area-inset-bottom, 0px)); } .toast button { min-block-size: 2.75rem; } }
  `];

  async show(t: RenameTarget): Promise<void> {
    const newest = this.asked.begin();
    this.toast.clear();
    this.back = null;
    this.error = '';
    try {
      const at: Shown = t.kind === 'sub_area'
        ? { kind: t.kind, id: t.id, name: t.name ?? '', floor_name: t.floor ?? null, source: null, source_was: null, renamed: true, map: null }
        : { ...(await getPlaceName(t.kind, t.id)), kind: t.kind, id: t.id };
      if (!newest()) return;
      this.at = at;
      this.text = at.name;
      this.withMap = !!at.map?.together;
    } catch (err) {
      if (newest()) this.toast.show(describeError(err), { tone: 'err' });
      return;
    }
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLInputElement>('input[data-name]')?.select();
  }

  private write(p: Shown, name: string | null, withMap: boolean, mapName?: string): Promise<unknown> {
    if (p.kind === 'sub_area') return changeSubArea(p.id, { name: name ?? p.name });
    return givePlaceName(p.kind, p.id, { name, with_map: withMap, ...(withMap && mapName !== undefined ? { map_name: mapName } : {}) });
  }

  private changed() {
    this.dispatchEvent(new CustomEvent('place-renamed', { bubbles: true, composed: true }));
  }

  private async save(e: Event) {
    e.preventDefault();
    const p = this.at;
    const name = this.text.trim();
    if (!p || !name || this.busy) return;
    const withMap = this.withMap && !!p.map;
    if (name === p.name && !(withMap && p.map!.name !== name)) return this.close();
    this.busy = true;
    this.error = '';
    try {
      await this.write(p, name === p.source ? null : name, withMap);
      this.back = () => this.write(p, p.renamed ? p.name : null, withMap, p.map?.name);
      this.at = null;
      this.toast.show(tr('השם שונה ל{name}', { name: bidi(name) }));
      this.changed();
    } catch (err) {
      this.error = describeError(err);
    }
    this.busy = false;
  }

  private async undo() {
    const back = this.back;
    if (!back || this.busy) return;
    this.back = null;
    this.busy = true;
    try {
      await back();
      this.toast.clear();
      this.changed();
    } catch (err) {
      this.back = back; // still there to press again
      this.toast.show(describeError(err), { tone: 'err' });
    }
    this.busy = false;
  }

  private close = () => {
    if (!this.busy) this.at = null;
  };

  private renderForm(p: Shown) {
    const heading = p.kind === 'floor' ? tr('שינוי שם הקומה') : p.kind === 'sub_area' ? tr('שינוי שם תת האזור') : tr('שינוי שם החדר');
    const where = (p.kind === 'floor' ? p.map?.place : p.floor_name) ?? '';
    return html`<sw-dialog open heading=${heading} subheading=${bidi(where)} ?locked=${this.busy} data-place-rename=${p.kind} @close=${this.close}>
      <form @submit=${(e: Event) => void this.save(e)}>
        <sw-field label=${tr('שם')}><input data-name maxlength="60" autocomplete="off" .value=${this.text} @input=${(e: Event) => (this.text = (e.target as HTMLInputElement).value)} /></sw-field>
        ${p.source === null ? nothing : html`<div class="src" data-source><span>${tr('השם במערכת הבית')}<b>${bidi(p.source)}</b></span>
          ${this.text.trim() !== p.source ? html`<sw-button size="sm" data-back @click=${() => (this.text = p.source!)}>${tr('חזרה לשם הזה')}</sw-button>` : nothing}
          ${p.source_was ? html`<p class="was" data-source-was>${tr('בזמן שינוי השם הוא היה {name}. מאז הוא הוחלף במערכת הבית.', { name: bidi(p.source_was) })}</p>` : nothing}</div>`}
        ${p.map ? html`<div class="map"><sw-checkbox data-with-map label=${tr('לשנות גם את השם במפה')} .checked=${this.withMap} @change=${() => (this.withMap = !this.withMap)}></sw-checkbox><small>${tr('במפה כתוב היום: {name}, {place}', { name: bidi(p.map.name || tr('חדר ללא שם')), place: bidi(p.map.place) })}</small></div>` : nothing}
        ${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
        <p>${p.source === null ? tr('השם משתנה בכל המסכים.') : tr('השם משתנה בכל המסכים. במערכת הבית לא משתנה דבר.')}</p>
      </form>
      <sw-button slot="footer" variant="ghost" ?disabled=${this.busy} @click=${this.close}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-save ?disabled=${this.busy || !this.text.trim()} @click=${(e: Event) => void this.save(e)}>${tr('שמירה')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    return html`${this.at ? this.renderForm(this.at) : nothing}
      ${this.toast.text ? html`<div class="toast" role=${this.toast.tone ? 'alert' : 'status'} data-renamed ${liftRef()}><span>${this.toast.text}</span>${this.back ? html`<button type="button" data-undo ?disabled=${this.busy} @click=${() => void this.undo()}>${tr('ביטול השינוי')}</button>` : nothing}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'place-rename': PlaceRename;
  }
}
