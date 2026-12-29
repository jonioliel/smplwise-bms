import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import '../components/sw-sheet';
import { confirmDialog } from '../components/confirm-dialog';
import { describeError } from '../api/client';
import { byRoomNumber, changeSubArea, createSubArea, deleteSubArea, getSubAreas, moveRooms, roomsSeen, type DividedFloor, type FloorSubArea, type SubAreasAdmin } from '../api/sub-areas';
import { bidi } from '../i18n/bidi';
import { tr } from '../i18n/msg/sub-areas';

type Room = DividedFloor['rooms'][number];
/** The sub-area a room was in; null = in none. */
type Where = [string, string | null];

/** Up to this many floors are keys in a row; more of them are a list. */
const FLOOR_KEYS = 4;

/** A search text, or a range of numbers ("12-16"): the rooms whose number is in it. */
function roomMatches(name: string, q: string): boolean {
  const t = q.trim();
  const range = /^(\d+)\s*[-–]\s*(\d+)$/.exec(t);
  if (!range) return !t || name.toLocaleLowerCase().includes(t.toLocaleLowerCase());
  const n = Number(/\d+/.exec(name)?.[0] ?? NaN);
  const [a, b] = [Number(range[1]), Number(range[2])];
  return n >= Math.min(a, b) && n <= Math.max(a, b);
}

/** The floor the editor opens on: one that is divided already, else the one with the most rooms. */
function firstFloor(floors: readonly DividedFloor[]): string {
  return (floors.find((f) => f.sub_areas.length) ?? [...floors].sort((a, b) => b.rooms.length - a.rooms.length)[0])?.floor_id ?? '';
}

/**
 * FLOOR-SUBAREAS-2850 `<sub-areas-editor>` - הגדרות › בניינים ומיפוי (mockup approved by the owner 29.12): a large floor divided into groups of
 * rooms. The sub-areas at the start, the rooms of the floor beside them; mark rooms (or a range of numbers in the search) and move them together.
 * Every change is saved at once, a move in one request, with an undo. On a phone the two sides are two tabs and the destination is a sheet.
 * Only the division is kept, by us; nothing is written to the home system. Rendered only where the caller may configure the site's content.
 */
@customElement('sub-areas-editor')
export class SubAreasEditor extends LitElement {
  @state() private data: SubAreasAdmin | null = null;
  @state() private failed = '';
  @state() private error = '';
  @state() private busy = false;
  @state() private floorId = '';
  /** 'all' | 'none' | a sub-area id: which rooms are listed. */
  @state() private show = 'all';
  @state() private picked: ReadonlySet<string> = new Set();
  @state() private q = '';
  @state() private name = '';
  @state() private renaming: string | null = null;
  @state() private phoneTab: 'subs' | 'rooms' = 'subs';
  @state() private sheet = false;
  @state() private undo: { text: string; from: Where[] } | null = null;
  /** The floor chosen for a sub-area whose own floor is gone. */
  @state() private lostTo: Record<string, string> = {};
  private last = '';

  static styles = css`
    :host { display: block; margin-block-start: var(--sw-s-4); }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-3) var(--sw-s-6); margin-block-end: var(--sw-s-4); }
    .top .t { flex: 1 1 24rem; min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-xl); color: var(--sw-heading); line-height: 1.2; }
    p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); max-inline-size: 70ch; }
    .cols { display: grid; grid-template-columns: minmax(16rem, 19rem) minmax(0, 1fr); gap: var(--sw-s-4); align-items: start; }
    .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(var(--sw-s-1) / 2); }
    .ent { border-radius: var(--sw-r-sm); }
    .ent.on { background: var(--sw-accent-soft); }
    .go { inline-size: 100%; min-block-size: var(--sw-check-touch); display: flex; align-items: center; gap: var(--sw-s-2); padding-inline: var(--sw-s-3); border: 0; border-radius: inherit; background: none; color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); text-align: start; cursor: pointer; }
    .on > .go { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .go:focus-visible, .rm:focus-within, .dest button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(var(--sw-focus-w) * -1); }
    @media (hover: hover) { .ent:not(.on) > .go:hover { background: var(--sw-hover-wash); } .rm:not(.on):hover { background: var(--sw-surface-3); } }
    .nm { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .on .n { color: inherit; }
    .sep { border-block-start: thin solid var(--sw-border); margin-block: var(--sw-s-2); }
    .tools { display: flex; justify-content: flex-end; gap: calc(var(--sw-s-1) / 2); padding: 0 var(--sw-s-2) var(--sw-s-2); }
    form { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; margin-block-start: var(--sw-s-3); }
    form.ren { margin: 0; padding: var(--sw-s-2); }
    form sw-field { flex: 1 1 9rem; min-inline-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-4); margin-block-end: var(--sw-s-3); }
    .bar sw-field { flex: 0 1 18rem; min-inline-size: 11rem; }
    .rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr)); gap: var(--sw-s-2); }
    .rm { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding-inline: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); cursor: pointer; user-select: none; -webkit-user-select: none; }
    .rm.on { background: var(--sw-accent-soft); }
    .two { flex: 1; min-inline-size: 0; display: grid; padding-block: var(--sw-s-1); line-height: 1.3; }
    .in { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .act { position: sticky; inset-block-end: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); margin-block-start: var(--sw-s-3); padding-block: var(--sw-s-3); min-block-size: 2.5rem; border-block-start: thin solid var(--sw-border); background: var(--sw-surface-solid, var(--sw-surface)); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .act b { color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .act .sp { flex: 1; }
    .act .done { flex: 1; color: var(--sw-text); }
    .empty { padding: var(--sw-s-5) var(--sw-s-2); text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .note, .err { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .note > span { flex: 1 1 14rem; min-inline-size: 0; }
    .err { color: var(--sw-danger-text); }
    .phone { display: none; }
    .dest { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); }
    .dest button { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3.25rem; padding-inline: var(--sw-s-4); border: 0; border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); text-align: start; cursor: pointer; }
    .dest button:disabled { opacity: 0.55; cursor: default; }
    @media (max-width: 47.5em) {
      .phone { display: block; margin-block-end: var(--sw-s-3); }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols[data-tab='subs'] .c-rooms, .cols[data-tab='rooms'] .c-subs { display: none; }
      .rooms { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rm { padding-inline: var(--sw-s-2); }
      .act .to, .hint-pc { display: none; }
      .bar sw-field { flex: 1 1 100%; }
    }
    @media (min-width: 47.51em) { .act .ph { display: none; } .act .sp { flex-basis: 100%; } }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    this.failed = '';
    try {
      const d = await getSubAreas();
      const floors = d.floors.filter((f) => f.rooms.length || f.sub_areas.length);
      this.data = { ...d, floors: floors.map((f) => ({ ...f, rooms: [...f.rooms].sort(byRoomNumber) })) };
      if (!floors.some((f) => f.floor_id === this.floorId)) this.floorId = firstFloor(floors);
      if (this.show !== 'all' && this.show !== 'none' && !this.floor?.sub_areas.some((s) => s.sub_area_id === this.show)) this.show = 'all';
      if (!this.floor?.sub_areas.length) this.show = 'all';
      const here = new Set(this.floor?.rooms.map((r) => r.area_id));
      this.picked = new Set([...this.picked].filter((id) => here.has(id)));
    } catch (err) {
      this.data = null; // what was read before may not be what is saved now
      this.failed = describeError(err);
    }
  }

  /** One write at a time. What the server refused is said in its own words, and the screen shows what is saved. */
  private async run(write: () => Promise<unknown>): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    this.error = '';
    let ok = true;
    try {
      await write();
    } catch (err) {
      ok = false;
      this.error = describeError(err);
    }
    await this.load();
    this.busy = false;
    return ok;
  }

  private get floor(): DividedFloor | undefined {
    return this.data?.floors.find((f) => f.floor_id === this.floorId);
  }
  private get subs(): readonly FloorSubArea[] {
    return this.floor?.sub_areas ?? [];
  }
  private subOf(room: string): FloorSubArea | undefined {
    return this.subs.find((s) => s.area_ids.includes(room));
  }
  private roomsIn(show: string): Room[] {
    const rooms = this.floor?.rooms ?? [];
    return show === 'all' ? rooms : rooms.filter((r) => (this.subOf(r.area_id)?.sub_area_id ?? 'none') === show);
  }
  private listed(): Room[] {
    return this.roomsIn(this.show).filter((r) => roomMatches(r.name, this.q));
  }
  private roomsText = (n: number): string => (n ? tr('{n} חדרים', { n }) : tr('אין חדרים'));

  private choose(show: string) {
    this.show = show;
    this.picked = new Set();
    this.q = '';
    this.renaming = null;
  }

  private chooseFloor(id: string) {
    if (id === this.floorId) return;
    this.floorId = id;
    this.choose('all');
    this.undo = null;
    this.error = '';
  }

  private pick(r: Room, on: boolean, range: boolean) {
    const next = new Set(this.picked);
    const list = this.listed().map((x) => x.area_id);
    const [a, b] = [list.indexOf(this.last), list.indexOf(r.area_id)];
    for (const id of range && a >= 0 ? list.slice(Math.min(a, b), Math.max(a, b) + 1) : [r.area_id]) {
      if (on) next.add(id);
      else next.delete(id);
    }
    this.last = r.area_id;
    this.picked = next;
  }

  private async move(to: FloorSubArea | null) {
    const ids = [...this.picked];
    const from: Where[] = ids.map((id) => [id, this.subOf(id)?.sub_area_id ?? null]);
    this.sheet = false;
    this.undo = null;
    if (!ids.length || !(await this.run(() => moveRooms(to?.sub_area_id ?? null, ids)))) return;
    const n = ids.length;
    const text = to
      ? n === 1 ? tr('חדר אחד עבר אל {to}', { to: to.name }) : tr('{n} חדרים עברו אל {to}', { n, to: to.name })
      : n === 1 ? tr('חדר אחד יצא מתת האזור') : tr('{n} חדרים יצאו מתת האזור', { n });
    this.undo = { text, from };
    this.picked = new Set();
    this.q = '';
  }

  /** Every room back to where it was: a request for each place they came from. */
  private async takeBack() {
    const from = this.undo?.from ?? [];
    this.undo = null;
    await this.run(async () => {
      for (const sub of new Set(from.map(([, s]) => s))) await moveRooms(sub, from.filter(([, s]) => s === sub).map(([id]) => id));
    });
  }

  private async add(e: Event) {
    e.preventDefault();
    const name = this.name.trim();
    if (name && (await this.run(() => createSubArea(this.floorId, name)))) this.name = '';
  }

  private async rename(e: Event, id: string) {
    e.preventDefault();
    const name = (this.renderRoot.querySelector<HTMLInputElement>('[data-rename-name]')?.value ?? '').trim();
    if (!name) return;
    if (this.subs.find((s) => s.sub_area_id === id)?.name === name || (await this.run(() => changeSubArea(id, { name })))) this.renaming = null;
  }

  private async startRename(id: string) {
    this.renaming = id;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLInputElement>('[data-rename-name]')?.select();
  }

  private async removeSub(id: string, name: string) {
    const ok = await confirmDialog({ heading: tr('למחוק את {name}?', { name }), body: tr('החדרים שבו לא נמחקים. הם חוזרים ל"בלי תת אזור".'), confirmLabel: tr('מחיקה'), danger: true });
    if (!ok) return;
    this.undo = null; // its rooms may have come from the one that is deleted
    await this.run(() => deleteSubArea(id));
  }

  private entry(id: string, name: string, i = -1) {
    const on = this.show === id;
    const tools = on && i >= 0;
    return html`<div class=${classMap({ ent: true, on })}><button type="button" class="go" data-show=${id} aria-current=${String(on)} @click=${() => this.choose(id)}><span class="nm" title=${name}>${bidi(name)}</span><span class="n">${this.roomsText(this.roomsIn(id).length)}</span></button>
      ${!tools ? nothing : this.renaming === id
        ? html`<form class="ren" @submit=${(e: Event) => void this.rename(e, id)}><sw-field><input data-rename-name maxlength="60" aria-label=${tr('השם החדש')} .value=${name} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') this.renaming = null; }} /></sw-field>
            <sw-button size="sm" variant="primary" data-rename-save ?disabled=${this.busy} @click=${(e: Event) => void this.rename(e, id)}>${tr('שמירה')}</sw-button><sw-button size="sm" variant="ghost" @click=${() => (this.renaming = null)}>${tr('ביטול')}</sw-button></form>`
        : html`<div class="tools"><sw-button size="sm" variant="ghost" icon="edit" data-rename ?disabled=${this.busy} @click=${() => void this.startRename(id)}>${tr('שינוי שם')}</sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowUp" iconOnly data-up label=${tr('להזיז למעלה')} ?disabled=${this.busy || i === 0} @click=${() => void this.run(() => changeSubArea(id, { position: i - 1 }))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowDown" iconOnly data-down label=${tr('להזיז למטה')} ?disabled=${this.busy || i === this.subs.length - 1} @click=${() => void this.run(() => changeSubArea(id, { position: i + 1 }))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" iconOnly data-delete label=${tr('למחוק את תת האזור')} ?disabled=${this.busy} @click=${() => void this.removeSub(id, name)}></sw-button></div>`}</div>`;
  }

  private renderFloors() {
    const floors = this.data!.floors;
    if (floors.length < 2) return nothing;
    if (floors.length <= FLOOR_KEYS) return html`<sw-segmented data-floors label=${tr('קומה')} .value=${this.floorId} .options=${floors.map((f) => ({ value: f.floor_id, label: f.name }))} @change=${(e: CustomEvent<{ value: string }>) => this.chooseFloor(e.detail.value)}></sw-segmented>`;
    return this.floorSelect(this.floorId, (id) => this.chooseFloor(id), tr('קומה'));
  }

  private floorSelect(value: string, set: (id: string) => void, label = '') {
    return html`<sw-field ?data-floors=${!!label} .label=${label}><select aria-label=${tr('קומה')} @change=${(e: Event) => set((e.target as HTMLSelectElement).value)}>${this.data!.floors.map((f) => html`<option value=${f.floor_id} .selected=${live(f.floor_id === value)}>${f.name}</option>`)}</select></sw-field>`;
  }

  /** What the home system changed under the division: rooms that left their floor, sub-areas whose floor is gone. */
  private renderNotes() {
    const { detached, lost_floors, floors } = this.data!;
    const names = detached.map((r) => r.area_name).join(', ');
    return html`${detached.length
      ? html`<div class="note" data-detached><span>${detached.length === 1 ? tr('חדר אחד כבר לא בקומה שלו, ולכן הוא בלי תת אזור: {names}', { names }) : tr('{n} חדרים כבר לא בקומה שלהם, ולכן הם בלי תת אזור: {names}', { n: detached.length, names })}</span>
          <sw-button size="sm" data-detached-ok ?disabled=${this.busy} @click=${() => void this.run(() => roomsSeen(detached.map((r) => r.area_id)))}>${tr('הבנתי')}</sw-button></div>`
      : nothing}${(lost_floors ?? []).flatMap((l) => l.sub_areas).map((s) => {
        const to = this.lostTo[s.sub_area_id] ?? this.floorId;
        return html`<div class="note" data-lost=${s.sub_area_id}><span>${tr('הקומה של {name} כבר לא קיימת במערכת הבית. אפשר להעביר אותו לקומה אחרת או למחוק אותו.', { name: s.name })}</span>
          ${floors.length ? html`${this.floorSelect(to, (id) => (this.lostTo = { ...this.lostTo, [s.sub_area_id]: id }))}<sw-button size="sm" data-lost-move ?disabled=${this.busy} @click=${() => void this.run(() => changeSubArea(s.sub_area_id, { floor_id: to }))}>${tr('העברה')}</sw-button>` : nothing}
          <sw-button size="sm" variant="ghost" data-lost-delete ?disabled=${this.busy} @click=${() => void this.removeSub(s.sub_area_id, s.name)}>${tr('מחיקה')}</sw-button></div>`;
      })}`;
  }

  private renderRooms() {
    const list = this.listed();
    const all = list.length > 0 && list.every((r) => this.picked.has(r.area_id));
    const some = !all && list.some((r) => this.picked.has(r.area_id));
    const heading = this.show === 'all' ? tr('כל החדרים ב{floor}', { floor: this.floor?.name ?? '' }) : this.show === 'none' ? tr('חדרים בלי תת אזור') : (this.subs.find((s) => s.sub_area_id === this.show)?.name ?? '');
    return html`<sw-card class="c-rooms" heading=${heading}>
      <div class="bar"><sw-field><input data-q placeholder=${tr('חיפוש, או טווח כמו 12-16')} aria-label=${tr('חיפוש חדר או טווח מספרים')} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></sw-field>
        ${list.length ? html`<sw-checkbox data-all label=${tr('לבחור את כל הרשימה ({n})', { n: list.length })} .checked=${all} .indeterminate=${some} @change=${() => (this.picked = all ? new Set() : new Set([...this.picked, ...list.map((r) => r.area_id)]))}></sw-checkbox>` : nothing}</div>
      <div class="rooms">${repeat(list, (r) => r.area_id, (r) => {
        const on = this.picked.has(r.area_id);
        return html`<div class=${classMap({ rm: true, on })} data-room=${r.area_id} @click=${(e: MouseEvent) => { if (!(e.target as HTMLElement).closest('sw-checkbox')) this.pick(r, !on, e.shiftKey); }}>
          <sw-checkbox labelHidden label=${r.name} .checked=${on} @change=${() => this.pick(r, !on, false)}></sw-checkbox>
          <span class="two"><span class="nm" title=${r.name}>${bidi(r.name)}</span>${this.show === 'all' && this.subs.length ? html`<span class="in">${this.subOf(r.area_id)?.name ?? tr('בלי תת אזור')}</span>` : nothing}</span></div>`;
      })}</div>
      ${list.length ? nothing : html`<div class="empty">${this.q.trim() ? tr('אין חדרים שמתאימים לחיפוש.') : tr('אין כאן חדרים.')}</div>`}
      ${this.renderAct()}
    </sw-card>`;
  }

  /** The bar under the rooms: where the marked rooms go, else the move that was just made and its undo, else how to mark. */
  private renderAct() {
    const n = this.picked.size;
    const off = (id: string) => this.busy || this.show === id;
    if (n)
      return html`<div class="act" data-act><b>${n === 1 ? tr('נבחר חדר אחד') : tr('נבחרו {n} חדרים', { n })}</b><sw-button size="sm" variant="ghost" @click=${() => (this.picked = new Set())}>${tr('ניקוי')}</sw-button>
        ${this.subs.length
          ? html`<span class="sp"></span><span class="to">${tr('להעביר אל:')}</span>${this.subs.map((s) => html`<sw-button class="to" size="sm" data-to=${s.sub_area_id} ?disabled=${off(s.sub_area_id)} @click=${() => void this.move(s)}>${s.name}</sw-button>`)}
              <sw-button class="to" size="sm" variant="ghost" data-to="none" ?disabled=${off('none')} @click=${() => void this.move(null)}>${tr('בלי תת אזור')}</sw-button>
              <sw-button class="ph" variant="primary" data-move ?disabled=${this.busy} @click=${() => (this.sheet = true)}>${tr('העברה אל…')}</sw-button>`
          : html`<span>${tr('כדי להעביר חדרים מוסיפים קודם תת אזור.')}</span>`}</div>`;
    if (this.undo) return html`<div class="act" data-act><span class="done" role="status">${this.undo.text}</span><sw-button size="sm" data-undo ?disabled=${this.busy} @click=${() => void this.takeBack()}>${tr('ביטול ההעברה')}</sw-button></div>`;
    return html`<div class="act" data-act><span>${tr('סמנו חדרים כדי להעביר אותם יחד.')} <span class="hint-pc">${tr('לסימון רצף: לחיצה על הראשון, ואז Shift ולחיצה על האחרון.')}</span></span></div>`;
  }

  private renderSheet() {
    const row = (sub: FloorSubArea | null) => {
      const id = sub?.sub_area_id ?? 'none';
      return html`<button type="button" data-to-sheet=${id} ?disabled=${this.busy || this.show === id} @click=${() => void this.move(sub)}><span class="nm">${sub?.name ?? tr('בלי תת אזור')}</span><span class="n">${this.roomsText(this.roomsIn(id).length)}</span></button>`;
    };
    return html`<sw-sheet ?open=${this.sheet} heading=${tr('להעביר {rooms} אל', { rooms: this.roomsText(this.picked.size) })} @close=${() => (this.sheet = false)}><div class="dest">${this.subs.map((s) => row(s))}${row(null)}</div></sw-sheet>`;
  }

  render() {
    const intro = html`<div class="top"><div class="t"><h2>${tr('תתי אזורים בקומה')}</h2><p>${tr('מחלקים קומה גדולה לקבוצות של חדרים. החלוקה נראית בעץ המקומות, בסינון וברשימות. במערכת הבית לא משתנה דבר.')}</p></div>${this.data ? this.renderFloors() : nothing}</div>`;
    const error = this.error ? html`<div class="err" role="alert" data-error>${this.error}</div>` : nothing;
    if (this.failed) return html`${intro}${error}<div class="err" role="alert"><span>${tr('לא הצלחנו לטעון את תתי האזורים.')} ${this.failed}</span><sw-button size="sm" data-retry @click=${() => void this.load()}>${tr('לנסות שוב')}</sw-button></div>`;
    if (!this.data) return html`${intro}<p>${tr('טוען…')}</p>`;
    const notes = this.renderNotes();
    if (!this.floor) return html`${intro}${error}${notes}<p>${tr('אין במערכת הבית קומה שיש בה חדרים.')}</p>`;
    const subs = this.subs;
    return html`${intro}${error}${notes}
      <div class="phone"><sw-segmented block label=${tr('מה מציגים')} .value=${this.phoneTab} .options=${[{ value: 'subs', label: tr('תתי אזורים · {n}', { n: subs.length }) }, { value: 'rooms', label: tr('חדרים · {n}', { n: this.floor.rooms.length }) }]} @change=${(e: CustomEvent<{ value: 'subs' | 'rooms' }>) => (this.phoneTab = e.detail.value)}></sw-segmented></div>
      <div class="cols" data-tab=${this.phoneTab}>
        <sw-card class="c-subs" heading=${tr('תתי האזורים')}>
          <div class="list">${this.entry('all', tr('כל החדרים'))}${subs.length ? html`<div class="sep"></div>` : nothing}
            ${repeat(subs, (s) => s.sub_area_id, (s, i) => this.entry(s.sub_area_id, s.name, i))}
            ${subs.length ? html`<div class="sep"></div>${this.entry('none', tr('בלי תת אזור'))}` : html`<div class="empty">${tr('הקומה עוד לא מחולקת.')}<br />${tr('הוסיפו תת אזור ראשון, למשל "אגף צפון".')}</div>`}</div>
          <form @submit=${(e: Event) => void this.add(e)}><sw-field><input data-new-name maxlength="60" placeholder=${tr('שם של תת אזור חדש')} aria-label=${tr('שם של תת אזור חדש')} .value=${this.name} @input=${(e: Event) => (this.name = (e.target as HTMLInputElement).value)} /></sw-field>
            <sw-button icon="plus" data-add ?disabled=${this.busy || !this.name.trim()} @click=${(e: Event) => void this.add(e)}>${tr('הוספה')}</sw-button></form>
        </sw-card>
        ${this.renderRooms()}
      </div>
      ${this.renderSheet()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sub-areas-editor': SubAreasEditor;
  }
}
