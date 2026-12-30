import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-chip-choice';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import '../components/sw-icon';
import type { PlaceRef, TargetChoice, TargetKind, TargetMember, TargetNow, TargetPlaces } from '../api/schedule-targets';
import { apartText, closedKinds, devicesWord, emptiedPlaces, isPlayer, joinedOf, kindWords, leftOnText, missingPlaces, openAtFirst, placeMark, placeTree, pressPlace, type KnownPlace, type PlaceNode } from './schedule-target-logic';
import { tr } from '../i18n/msg/schedule-targets';

/**
 * SCHEDULE-AREA-SCREEN-2850: "a whole area" in the device picker (approved mockup of 29.12): which kinds of devices, in which floors, sub-areas and rooms, and who is
 * in now. The panel is controlled: it fires `target-change` ({ value }) and the host gives back `value` and `now` (the server's answer for it).
 *
 *   members    show who is in instead of the places; `members-close` asks to go back
 *   readonly   the list of who is in without the buttons that leave a device out (a schedule's details)
 */
@customElement('schedule-target-panel')
export class ScheduleTargetPanel extends LitElement {
  @property({ attribute: false }) places: TargetPlaces = { places: [], kinds: [] };
  @property({ attribute: false }) value: TargetChoice = { places: [], kinds: [], excluded: [] };
  /** The places that were chosen before, for one that is not offered any more. */
  @property({ attribute: false }) names: readonly KnownPlace[] = [];
  /** The words of the kinds that were chosen before, for one that is not offered any more. */
  @property({ attribute: false }) kindNames: readonly TargetKind[] = [];
  @property({ attribute: false }) now: TargetNow | null = null;
  @property({ type: Boolean }) members = false;
  @property({ type: Boolean, attribute: 'readonly' }) readOnly = false;
  /** The places above the rooms that are open; null until the tree is here. */
  @state() private openRows: string[] | null = null;
  private tree: PlaceNode[] = [];

  static styles = css`
    :host {
      display: block;
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    h4 {
      margin: 0 0 var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    .note {
      display: flex;
      gap: var(--sw-s-2);
      margin-block: var(--sw-s-2) var(--sw-s-4);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .note sw-icon {
      flex: none;
    }
    .note p {
      margin: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr auto var(--sw-touch-desktop);
      align-items: center;
      min-block-size: var(--sw-touch-desktop);
      border-block-end: 1px solid var(--sw-border);
      padding-inline-start: calc(var(--depth) * var(--sw-s-5));
    }
    /* the whole line is the target of the box */
    .row label {
      display: grid;
      grid-template-columns: var(--sw-s-5) 1fr;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      min-inline-size: 0;
      cursor: pointer;
    }
    .row label.held {
      cursor: default;
    }
    .t {
      overflow-wrap: anywhere;
    }
    .row.floor .t {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
    }
    .row.sub_area .t {
      font-weight: var(--sw-fw-semibold);
    }
    .cnt {
      padding-inline-start: var(--sw-s-2);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .x {
      grid-column: 3;
      display: grid;
      place-items: center;
      inline-size: var(--sw-touch-desktop);
      block-size: var(--sw-touch-desktop);
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    .x sw-icon {
      transition: transform var(--sw-t-hover) var(--sw-ease);
    }
    .x[aria-expanded='true'] sw-icon {
      transform: rotate(-90deg);
    }
    .back {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-block-size: var(--sw-touch-desktop);
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-accent-text);
      font: inherit;
      cursor: pointer;
    }
    .dev {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      border-block-end: 1px solid var(--sw-border);
    }
    .dev > span {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .dev small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .dev small.new {
      color: var(--sw-success-text);
    }
    .dev.out .nm {
      color: var(--sw-text-3);
      text-decoration: line-through;
    }
    .grp {
      display: flex;
      justify-content: space-between;
      margin: var(--sw-s-4) 0 var(--sw-s-1);
    }
    .grp span {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .lost {
      color: var(--sw-warning-text);
    }
    .loud {
      display: flex;
      gap: var(--sw-s-1);
      margin: 0 0 var(--sw-s-1);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .none {
      color: var(--sw-text-3);
    }
    @media (prefers-reduced-motion: reduce) {
      .x sw-icon {
        transition: none;
      }
    }
  `;

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('places') || changed.has('value')) this.tree = placeTree(this.places.places, this.value.kinds);
    if (this.openRows === null && this.tree.length) this.openRows = openAtFirst(this.tree, this.value.places);
  }

  /** After the list of who is in opened or closed: the button that was pressed is gone, so the focus goes to the way back. */
  focusBack() {
    this.renderRoot.querySelector<HTMLElement>('[data-members-back]')?.focus();
  }

  private change(value: Partial<TargetChoice>) {
    this.dispatchEvent(new CustomEvent<{ value: TargetChoice }>('target-change', { detail: { value: { ...this.value, ...value } }, bubbles: true, composed: true }));
  }

  private toggleRow(key: string) {
    const open = this.openRows ?? [];
    this.openRows = open.includes(key) ? open.filter((k) => k !== key) : [...open, key];
  }

  private row(n: PlaceNode, above: PlaceNode[]): TemplateResult {
    const mark = placeMark(n, above, this.value.places);
    const open = !!this.openRows?.includes(n.key);
    return html`<li>
      <div class="row ${n.kind}" style=${`--depth:${above.length}`} data-place=${n.key}>
        <label class=${mark === 'covered' ? 'held' : ''}>
          <sw-checkbox in-label labelHidden label=${n.name} .checked=${live(mark === 'on' || mark === 'covered')} .indeterminate=${live(mark === 'some')} ?disabled=${mark === 'covered'}
            @change=${() => this.change({ places: pressPlace(this.value.places, n, mark !== 'on') })}></sw-checkbox>
          <span class="t">${n.name}</span>
        </label>
        <span class="cnt">${this.value.kinds.length ? devicesWord(n.count) : nothing}</span>
        ${n.children.length
          ? html`<button class="x" type="button" aria-expanded=${open} aria-label=${tr('חדרים של {name}', { name: n.name })} @click=${() => this.toggleRow(n.key)}><sw-icon name="chevron" size="16"></sw-icon></button>`
          : nothing}
      </div>
      ${open && n.children.length ? html`<ul>${n.children.map((c) => this.row(c, [...above, n]))}</ul>` : nothing}
    </li>`;
  }

  /** A chosen place that is not in the list: it is not there any more, or it is and cannot be chosen now. */
  private apart(p: PlaceRef, emptied: boolean) {
    const name = this.names.find((x) => x.kind === p.kind && x.id === p.id)?.name ?? p.id;
    return html`<div class="dev" data-missing=${emptied ? nothing : p.id} data-emptied=${emptied ? p.id : nothing}>
      ${emptied
        ? html`<span>${name} <small>${apartText(p, this.names)}</small></span>`
        : html`<span class="lost"><sw-icon name="warning" size="14"></sw-icon> ${tr('{name}: המקום לא נמצא.', { name })}</span>`}
      <sw-button size="sm" description=${name} @click=${() => this.change({ places: this.value.places.filter((x) => x !== p) })}>${tr('הסרה')}</sw-button></div>`;
  }

  /** A chosen kind that was closed in the settings since: it can only be taken off. */
  private closed(kind: string) {
    const name = this.kindNames.find((k) => k.value === kind)?.label ?? kind;
    return html`<div class="dev" data-kind-closed=${kind}><span class="lost"><sw-icon name="lock" size="14"></sw-icon> ${tr('{name}: הסוג נסגר לתזמונים בהגדרות המערכת.', { name })}</span>
      <sw-button size="sm" description=${name} @click=${() => this.change({ kinds: this.value.kinds.filter((k) => k !== kind) })}>${tr('הסרה')}</sw-button></div>`;
  }

  private renderPlaces() {
    const { kinds } = this.places;
    const words = kindWords(this.value.kinds, kinds);
    const offOnly = leftOnText(this.value.kinds, kinds);
    return html`<h4>${tr('מה מפעילים')}</h4>
      <sw-chip-choice multi label=${tr('סוגי התקנים')} data-kinds .options=${kinds.map((k) => ({ value: k.value, label: k.label, attrs: { 'data-kind': k.value } }))} .values=${this.value.kinds}
        @change=${(e: CustomEvent<ChipChoiceChange>) => this.change({ kinds: e.detail.pressed ? [...this.value.kinds, e.detail.value] : this.value.kinds.filter((k) => k !== e.detail.value) })}></sw-chip-choice>
      ${closedKinds(this.value.kinds, kinds).map((k) => this.closed(k))}
      <div class="note" data-joins-note><sw-icon name="info" size="14"></sw-icon><div>
        <p>${words ? tr('התקן חדש מהסוג הזה ({kinds}) שיתווסף למקום שנבחר יצטרף לתזמון לבד. התקן שיעבור לחדר אחר ייצא.', { kinds: words }) : tr('בוחרים לפחות סוג אחד.')}
          ${tr('מנעולים, דלתות, אזעקה, צופרים והתקנים מוגנים לא מצטרפים אף פעם.')}</p>
        ${offOnly ? html`<p data-off-only>${offOnly}</p>` : nothing}
      </div></div>
      <h4>${tr('איפה')}</h4>
      ${missingPlaces(this.places.places, this.value.places, this.names).map((p) => this.apart(p, false))}
      ${emptiedPlaces(this.places.places, this.value.places, this.names).map((p) => this.apart(p, true))}
      ${this.tree.length ? html`<ul data-places>${this.tree.map((n) => this.row(n, []))}</ul>` : html`<p class="none">${tr('אין מקומות לבחירה.')}</p>`}`;
  }

  private isOut(m: TargetMember): boolean {
    return this.readOnly ? m.excluded : this.value.excluded.includes(m.registry_id);
  }

  private device(m: TargetMember, where = '') {
    const out = this.isOut(m);
    const day = m.joined_at ? new Date(m.joined_at) : null;
    return html`<div class="dev ${out ? 'out' : ''}" data-member=${m.entity_id}>
      <span><span class="nm">${m.name}</span> ${where ? html`<small>${where}</small>` : nothing}
        ${day && !Number.isNaN(day.getTime()) ? html`<small class="new">${tr('הצטרף ב־{date}', { date: `${day.getDate()}.${day.getMonth() + 1}` })}</small>` : nothing}</span>
      ${this.readOnly
        ? out ? html`<small>${tr('הוחרג')}</small>` : nothing
        : html`<sw-button size="sm" data-leave-out description=${m.name}
            @click=${() => this.change({ excluded: out ? this.value.excluded.filter((x) => x !== m.registry_id) : [...this.value.excluded, m.registry_id] })}>${out ? tr('החזרה') : tr('החרגה')}</sw-button>`}
    </div>`;
  }

  private renderMembers() {
    const now = this.now;
    const fresh = now ? joinedOf(now) : [];
    const rooms = new Map<string, TargetMember[]>();
    const players = (now?.members ?? []).filter((m) => isPlayer(m) && !m.joined_at);
    for (const m of now?.members ?? []) if (!m.joined_at && !isPlayer(m)) rooms.set(m.area_name ?? '', [...(rooms.get(m.area_name ?? '') ?? []), m]);
    const count = (list: TargetMember[]) => list.filter((m) => !this.isOut(m)).length; // those left out stay in the list, and are not counted
    const group = (name: string, n: number, body: unknown, hook = '') => html`<section data-group=${hook || name}><h4 class="grp">${name}<span>${n}</span></h4>${body}</section>`;
    return html`${this.readOnly ? nothing : html`<button class="back" type="button" data-members-back @click=${() => this.dispatchEvent(new CustomEvent('members-close', { bubbles: true, composed: true }))}><sw-icon name="chevronBack" size="16"></sw-icon>${tr('חזרה לבחירה')}</button>`}
      ${fresh.length ? group(tr('הצטרפו מאז השמירה'), count(fresh), fresh.map((m) => this.device(m, m.area_name ?? '')), 'joined') : nothing}
      ${players.length ? group(tr('טלוויזיות, מגברים, רמקולים ונגנים'), count(players), html`<p class="loud" data-players-note><sw-icon name="warning" size="14"></sw-icon>${tr('ייכבו בכיבוי, ולא נכללים בהדלקה. אפשר להחריג כל אחד.')}</p>${players.map((m) => this.device(m, m.area_name ?? ''))}`, 'players') : nothing}
      ${now?.left_out.length ? group(tr('לא נכללים'), now.left_out.length, now.left_out.map((x) => html`<div class="dev" data-left-out=${x.entity_id}><span><span class="nm">${x.name}</span> <small>${x.area_name ?? ''}</small></span><small><sw-icon name="lock" size="12"></sw-icon> ${x.reason_label}</small></div>`), 'left-out') : nothing}
      ${[...rooms].map(([name, list]) => group(name || tr('ללא חדר'), count(list), list.map((m) => this.device(m))))}
      ${now && !now.members.length && !now.left_out.length ? html`<p class="none">${tr('אין כרגע מי שנכלל.')}</p>` : nothing}`;
  }

  render() {
    return this.members ? this.renderMembers() : this.renderPlaces();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'schedule-target-panel': ScheduleTargetPanel;
  }
}
