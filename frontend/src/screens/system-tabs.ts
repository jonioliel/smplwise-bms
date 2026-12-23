import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-toggle';
import '../components/sw-state-panel';
import { describeError } from '../api/client';
import '../components/sw-tabs';
import './system-tabs-mode';
import { getSettings, patchSettings, type TabsConfig, type TabStyle, type TabStyleDefaults } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { can, isApi } from '../api/session';
import { LOCKED_TABS, TAB_SECTIONS, TAB_STYLE_DEFAULTS, applyTabsConfig, normalizeTabStyles, normalizeTabsConfig, normalizeTicketsSectionRow, type TabSectionDef, type TicketsSectionRow } from '../shell/nav';
import { SkinController } from '../design/skin';
import { tst } from '../i18n/tab-sections';
import { bubbleChrome } from '../styles/bubble-chrome';
import { settingsStyles } from '../styles/settings';
import { tr } from '../i18n/msg/system-b';
import '../components/sw-field';

/** The names of the bar styles (הגדרות › לשוניות › סגנון סרגל). */
const STYLE_LABEL: Record<TabStyle, string> = { pill: tr('כמוסבה'), underline: tr('פס תחתון'), 'underline-compact': tr('פס תחתון קומפקטי') };
/** What each hierarchy level offers as its installation default (the owner's list; a section may still pick any of the three). */
const LEVEL_OPTIONS: Record<1 | 2, TabStyle[]> = { 1: ['pill', 'underline'], 2: ['underline-compact', 'underline', 'pill'] };
const LEVEL_KEY = { 1: 'level1', 2: 'level2' } as const;
const SAMPLE = [{ id: 'a', label: tr('ראשון') }, { id: 'b', label: tr('שני') }, { id: 'c', label: tr('שלישי') }];

/**
 * הגדרות › כללי › לשוניות (owner 2026-09-30, setting `ui.tabs`): one card per navigation section that has tabs - the rail,
 * the security sections and their pages, the map, multimedia, WisKey, infrastructure and its page rows, the tickets area (while it is
 * switched on), the settings (TABSET-293 added the multimedia, infrastructure and tickets cards) - listing that section's tabs from the registry in
 * shell/nav.ts (TAB_SECTIONS: the single source of ids, labels and default order; nothing is duplicated here). Per tab: a
 * switch to show or hide it, a drag handle (pointer events: mouse, touch, pen) and ▲/▼ buttons (the arrow keys on the handle
 * work too) to reorder. Rules the editor enforces: at least one tab per section stays visible (the last visible switch is
 * disabled) and the way back to this editor (הגדרות › כללי) cannot be hidden. "אפס לברירת המחדל" forgets one section.
 * Saved as ONE installation value through PATCH /settings `ui.tabs` (the whole object replaces the stored one); the shell
 * follows at once. Presentation only - hiding a tab removes no permission and closes no address.
 */
@customElement('system-tabs-config')
export class SystemTabsConfig extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private saved: TabsConfig = {};
  @state() private draft: TabsConfig = {};
  /** The bar style defaults per hierarchy level (`ui.tabs.styles`), as saved and as edited. */
  @state() private savedStyles: TabStyleDefaults = {};
  @state() private draftStyles: TabStyleDefaults = {};
  /** SERVICEIA1-295: the service-management section row for a user who sees one section only (`ui.tickets_section_row`), as saved and as edited. */
  @state() private savedSectionRow: TicketsSectionRow = 'hide_single';
  @state() private draftSectionRow: TicketsSectionRow = 'hide_single';
  @state() private canEdit = false;
  @state() private loaded = false;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  /** The settings could not be read: the section editor is replaced by an error panel with a retry. */
  @state() private loadError = '';
  @state() private announce = '';
  @state() private dragging: { section: string; id: string } | null = null;

  static styles = [settingsStyles, css`
    /* TABSMODE-POLISH-2331: the page reads as two groups - how tabs look (saved at once) and which tabs each area shows (saved
       with the bar below) - each with its group heading and a line that says how it saves */
    .intro {
      margin: 0;
      max-inline-size: 72ch;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.55;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-block-start: var(--sw-s-2);
    }
    .group .grouplabel {
      margin: 0;
    }
    .group .muted {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .note {
      margin-block-start: var(--sw-s-2);
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 6px;
      min-block-size: 48px;
      padding: 2px 6px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease);
    }
    li.dragging {
      border-color: var(--sw-accent);
      box-shadow: var(--sw-shadow-2);
      transform: scale(1.01);
      position: relative;
      z-index: 1;
    }
    li.off {
      border-style: dashed;
      background: transparent;
    }
    li.off .name {
      color: var(--sw-text-3);
      text-decoration: line-through;
    }
    @media (hover: hover) and (pointer: fine) {
      li:hover:not(.dragging) {
        border-color: var(--sw-border-strong);
      }
    }
    .handle,
    .mv {
      all: unset;
      display: grid;
      place-items: center;
      inline-size: 40px;
      block-size: 40px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-3);
      flex: none;
    }
    .handle {
      cursor: grab;
      touch-action: none;
    }
    .handle:active {
      cursor: grabbing;
    }
    .mv {
      color: var(--sw-text-2);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .mv:active:not([aria-disabled='true']) {
      transform: scale(var(--sw-press-scale));
    }
    @media (hover: hover) and (pointer: fine) {
      .mv:hover:not([aria-disabled='true']) {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    /* a finger gets the full touch target on the reorder keys (TOUCH_TARGET_PX) */
    @media (pointer: coarse) {
      .handle,
      .mv {
        inline-size: 44px;
        block-size: 44px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      li,
      .mv {
        transition-duration: 0ms;
      }
    }
    .mv[aria-disabled='true'] {
      opacity: 0.3;
      cursor: default;
    }
    .handle:focus-visible,
    .mv:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .name {
      flex: 1;
      min-inline-size: 0;
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-md);
      overflow-wrap: anywhere;
    }
    .name .lock {
      color: var(--sw-text-3);
      vertical-align: middle;
      margin-inline-start: 6px;
    }
    /* a setting row of a section card is a well (the settings ladder), like every .row of the settings pages */
    .srow {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-3);
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      margin-block-end: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
    }
    .srow .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .srow + ol {
      margin-block-start: var(--sw-s-3);
    }
    :host([data-skin='bubble']) .srow {
      padding: 8px 0;
      border-radius: 0;
      background: transparent;
      border-block-end: 1px solid var(--sw-border);
    }
    .srow .ctl {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    .srow select {
      min-block-size: 40px;
      max-inline-size: 100%;
      padding: 0 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      cursor: pointer;
    }
    .srow select:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .srow select:disabled {
      opacity: var(--sw-disabled-opacity);
      cursor: default;
    }
    @media (pointer: coarse) {
      .srow select {
        min-block-size: 44px;
      }
    }
    @media (max-width: 767px) {
      .srow {
        flex-direction: column;
        align-items: stretch;
      }
      .srow .ctl {
        align-items: stretch;
      }
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-block-start: 10px;
    }
    .foot .grow {
      flex: 1;
    }
    button.link {
      all: unset;
      box-sizing: border-box;
      min-block-size: 40px;
      padding: 0 4px;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
    }
    button.link:hover {
      text-decoration: underline;
    }
    button.link:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
      border-radius: var(--sw-r-2xs);
    }
    button.link[disabled] {
      opacity: 0.5;
      cursor: default;
      text-decoration: none;
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    this.stopDrag();
    super.disconnectedCallback();
  }

  private async load() {
    if (!isApi()) {
      this.loaded = true;
      return;
    }
    try {
      const r = await getSettings();
      this.saved = normalizeTabsConfig(r.settings['ui.tabs']);
      this.draft = structuredClone(this.saved);
      this.savedStyles = normalizeTabStyles(r.settings['ui.tabs']);
      this.draftStyles = { ...this.savedStyles };
      this.savedSectionRow = normalizeTicketsSectionRow(r.settings['ui.tickets_section_row']);
      this.draftSectionRow = this.savedSectionRow;
      this.canEdit = r.can_edit && can('system.configure');
      this.error = '';
      this.loadError = '';
    } catch (err) {
      // TABSMODE-POLISH-2331: without the stored value the editor would show the defaults as if they were saved - say so instead
      this.loadError = describeError(err);
    } finally {
      this.loaded = true;
    }
  }

  // ---- the model: a section's tabs in the configured order, and what is hidden ----

  /** The registry's ids in the draft's order for this section: the ones the order names first, then the rest by default. */
  private orderedIds(def: TabSectionDef): string[] {
    const reg = def.tabs().map((t) => t.id);
    const named = (this.draft[def.id]?.order ?? []).filter((id, i, a) => reg.includes(id) && a.indexOf(id) === i);
    return [...named, ...reg.filter((id) => !named.includes(id))];
  }

  private hiddenSet(def: TabSectionDef): Set<string> {
    return new Set((this.draft[def.id]?.hidden ?? []).filter((id) => def.tabs().some((t) => t.id === id)));
  }

  private isLocked(def: TabSectionDef, id: string): boolean {
    return (LOCKED_TABS[def.id] ?? []).includes(id);
  }

  /** Write one section's state back into the draft; a section equal to the defaults is dropped, and ids of tabs this
   * browser does not know right now (WisKey's catalog before the panel loaded) keep their stored place. */
  private commit(def: TabSectionDef, ids: string[], hidden: Set<string>) {
    const reg = def.tabs().map((t) => t.id);
    const prev = this.draft[def.id] ?? { order: [], hidden: [] };
    const extraOrder = prev.order.filter((id) => !reg.includes(id));
    const extraHidden = prev.hidden.filter((id) => !reg.includes(id));
    const isDefault = ids.every((id, i) => id === reg[i]);
    const next = { ...this.draft };
    if (isDefault && !hidden.size && !extraOrder.length && !extraHidden.length && !prev.style) delete next[def.id];
    else {
      next[def.id] = { order: isDefault && !extraOrder.length ? [] : [...ids, ...extraOrder], hidden: [...reg.filter((id) => hidden.has(id)), ...extraHidden] };
      if (prev.style) next[def.id].style = prev.style; // the section's own bar style survives an order / visibility edit
    }
    this.draft = next;
    this.message = '';
  }

  /** This section's own bar style (`''` = follow the default of its level). */
  private setSectionStyle(def: TabSectionDef, style: TabStyle | '') {
    const next = { ...this.draft };
    const cur = next[def.id] ?? { order: [], hidden: [] };
    const { style: _old, ...rest } = cur;
    void _old;
    if (style) next[def.id] = { ...rest, style };
    else if (rest.order.length || rest.hidden.length) next[def.id] = rest;
    else delete next[def.id];
    this.draft = next;
    this.message = '';
    this.announce = style ? `${def.label}: ${tr('סגנון {style}', { style: STYLE_LABEL[style] })}` : `${def.label}: ${tr('הסגנון לפי ברירת המחדל של הרמה')}`;
  }

  /** The installation's default style of one hierarchy level; the built-in choice is stored as nothing (easy to flip back). */
  private setLevelStyle(level: 1 | 2, style: TabStyle) {
    const next = { ...this.draftStyles };
    if (style === TAB_STYLE_DEFAULTS[LEVEL_KEY[level]]) delete next[LEVEL_KEY[level]];
    else next[LEVEL_KEY[level]] = style;
    this.draftStyles = next;
    this.message = '';
    this.announce = `${tr('רמה {n}', { n: level })}: ${tr('סגנון {style}', { style: STYLE_LABEL[style] })}`;
  }

  private label(def: TabSectionDef, id: string): string {
    return def.tabs().find((t) => t.id === id)?.label ?? id;
  }

  private move(def: TabSectionDef, id: string, to: number, focus: 'handle' | 'up' | 'down' | null = null) {
    const ids = this.orderedIds(def);
    const from = ids.indexOf(id);
    const target = Math.max(0, Math.min(ids.length - 1, to));
    if (from < 0 || from === target) return;
    const next = [...ids];
    next.splice(from, 1);
    next.splice(target, 0, id);
    this.commit(def, next, this.hiddenSet(def));
    this.announce = tr('{name} הועבר למקום {n} מתוך {total}', { name: this.label(def, id), n: target + 1, total: next.length });
    if (focus) {
      void this.updateComplete.then(() => {
        const row = this.renderRoot.querySelector<HTMLElement>(`li[data-sec="${def.id}"][data-tab="${id}"]`);
        const want = row?.querySelector<HTMLElement>(focus === 'handle' ? '.handle' : `.mv[data-move="${focus}"]`);
        (want && want.getAttribute('aria-disabled') !== 'true' ? want : row?.querySelector<HTMLElement>('.handle'))?.focus();
      });
    }
  }

  private setVisible(def: TabSectionDef, id: string, visible: boolean) {
    const hidden = this.hiddenSet(def);
    if (visible) hidden.delete(id);
    else hidden.add(id);
    this.commit(def, this.orderedIds(def), hidden);
    this.announce = `${this.label(def, id)} ${visible ? tr('מוצגת') : tr('מוסתרת')}`;
  }

  private resetSection(def: TabSectionDef) {
    const next = { ...this.draft };
    delete next[def.id];
    this.draft = next;
    this.message = '';
    this.announce = `${def.label}: ${tr('ברירת המחדל שוחזרה')}`;
  }

  private get dirty(): boolean {
    const canon = (c: TabsConfig, s: TabStyleDefaults) => JSON.stringify([Object.keys(c).sort().map((k) => [k, c[k].order, c[k].hidden, c[k].style ?? null]), s.level1 ?? null, s.level2 ?? null]);
    return canon(this.draft, this.draftStyles) !== canon(this.saved, this.savedStyles) || this.draftSectionRow !== this.savedSectionRow;
  }

  /** The whole `ui.tabs` value as it is sent: the sections, plus the reserved `styles` key when a level default is set. */
  private payload(): Record<string, unknown> {
    const styles = this.draftStyles;
    return styles.level1 || styles.level2 ? { ...this.draft, styles } : { ...this.draft };
  }

  private async save() {
    this.busy = true;
    this.error = '';
    try {
      const r = await patchSettings({ 'ui.tabs': this.payload(), ...(this.draftSectionRow !== this.savedSectionRow ? { 'ui.tickets_section_row': this.draftSectionRow } : {}) });
      invalidateSettings();
      applyTabsConfig(r.settings as unknown as Record<string, unknown>); // the shell follows at once, no reload
      this.saved = normalizeTabsConfig(r.settings['ui.tabs']);
      this.draft = structuredClone(this.saved);
      this.savedStyles = normalizeTabStyles(r.settings['ui.tabs']);
      this.draftStyles = { ...this.savedStyles };
      this.savedSectionRow = normalizeTicketsSectionRow(r.settings['ui.tickets_section_row']);
      this.draftSectionRow = this.savedSectionRow;
      this.message = tr('הלשוניות נשמרו');
      window.setTimeout(() => (this.message = ''), 2500);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private discard() {
    this.draft = structuredClone(this.saved);
    this.draftStyles = { ...this.savedStyles };
    this.draftSectionRow = this.savedSectionRow;
    this.message = '';
    this.error = '';
  }

  // ---- drag (pointer events: mouse, touch and pen alike) ----
  // window listeners, not pointer capture: the dragged row's DOM node moves while it is dragged (keyed repeat)

  private onPointerDown(e: PointerEvent, def: TabSectionDef, id: string) {
    if (e.button !== 0 || !this.canEdit) return;
    e.preventDefault();
    this.dragging = { section: def.id, id };
    window.addEventListener('pointermove', this.onWindowMove);
    window.addEventListener('pointerup', this.onWindowUp);
    window.addEventListener('pointercancel', this.onWindowUp);
  }

  private onWindowMove = (e: PointerEvent) => {
    const d = this.dragging;
    const def = d ? TAB_SECTIONS.find((s) => s.id === d.section) : undefined;
    if (!d || !def) return;
    // the slot whose middle the pointer passed: rows above the pointer's y count, the dragged row itself does not
    let to = 0;
    for (const row of this.renderRoot.querySelectorAll<HTMLElement>(`li[data-sec="${d.section}"]`)) {
      if (row.dataset.tab === d.id) continue;
      const r = row.getBoundingClientRect();
      if (e.clientY > r.top + r.height / 2) to += 1;
    }
    if (to !== this.orderedIds(def).indexOf(d.id)) this.move(def, d.id, to);
  };

  private onWindowUp = () => {
    this.dragging = null;
    this.stopDrag();
  };

  private stopDrag() {
    window.removeEventListener('pointermove', this.onWindowMove);
    window.removeEventListener('pointerup', this.onWindowUp);
    window.removeEventListener('pointercancel', this.onWindowUp);
  }

  private onHandleKey(e: KeyboardEvent, def: TabSectionDef, id: string) {
    const ids = this.orderedIds(def);
    const i = ids.indexOf(id);
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : null;
    if (to === null || !this.canEdit) return;
    e.preventDefault();
    this.move(def, id, to, 'handle');
  }

  // ---- render ----

  /** "סגנון סרגל" (0.1.148): the installation's default look per hierarchy level - level 1 the first bar of an area (home, the
   * security sections, map, WisKey, settings), level 2 the sub-tabs below it (the pages of לייב / חקירה) - with a preview. */
  private renderStyleDefaults() {
    const level = (lv: 1 | 2, title: string, hint: string) => {
      const current = this.draftStyles[LEVEL_KEY[lv]] ?? TAB_STYLE_DEFAULTS[LEVEL_KEY[lv]];
      return html`<div class="srow" data-style-level=${lv}>
        <span class="lbl">${title}<span class="muted">${hint}</span></span>
        <span class="ctl">
          <sw-field><select data-style-default=${lv} aria-label=${title} ?disabled=${!this.canEdit} @change=${(e: Event) => this.setLevelStyle(lv, (e.target as HTMLSelectElement).value as TabStyle)}>
            ${LEVEL_OPTIONS[lv].map((s) => html`<option value=${s} ?selected=${s === current}>${STYLE_LABEL[s]}${s === TAB_STYLE_DEFAULTS[LEVEL_KEY[lv]] ? ` ${tr('(ברירת מחדל)')}` : ''}</option>`)}
          </select></sw-field>
          <sw-tabs class="preview" .items=${SAMPLE} active="a" .variant=${current} data-style-preview=${lv}></sw-tabs>
        </span>
      </div>`;
    };
    return html`<sw-card heading=${tr('סגנון סרגל')} subheading=${tr('איך נראים סרגלי הלשוניות; אפשר לקבוע סגנון אחר לכל מקטע בכרטיס שלו')} data-tabs-styles>
      ${level(1, tr('רמה 1: הסרגל הראשון של האזור'), tst('level1Hint'))}
      ${level(2, tr('רמה 2: תת־לשוניות'), tst('level2Hint'))}
    </sw-card>`;
  }

  /** SERVICEIA1-295 (owner 24.10, item 11): on the service-management card - whether a user who sees ONE section only still gets the
   * section row (default: hidden; the section's own page row is drawn either way). */
  private renderSectionRowSetting() {
    const cur = this.draftSectionRow;
    return html`<div class="srow" data-tickets-section-row>
      <span class="lbl">${tst('ticketsSingleRowLabel')}<span class="muted">${tst('ticketsSingleRowHint')}</span></span>
      <span class="ctl">
        <sw-field><select data-tickets-section-row-select aria-label=${tst('ticketsSingleRowLabel')} ?disabled=${!this.canEdit} @change=${(e: Event) => { this.draftSectionRow = normalizeTicketsSectionRow((e.target as HTMLSelectElement).value); this.message = ''; }}>
          <option value="hide_single" ?selected=${cur === 'hide_single'}>${tst('ticketsSingleRowHide')}</option>
          <option value="always" ?selected=${cur === 'always'}>${tst('ticketsSingleRowShow')}</option>
        </select></sw-field>
      </span>
    </div>`;
  }

  private renderSection(def: TabSectionDef) {
    const ids = this.orderedIds(def);
    const hidden = this.hiddenSet(def);
    const visibleCount = ids.filter((id) => !hidden.has(id)).length;
    const n = ids.length;
    const configured = !!this.draft[def.id];
    const own = this.draft[def.id]?.style ?? '';
    return html`<sw-card heading=${def.label} subheading=${def.where} data-tabs-section=${def.id}>
      ${def.bar === false
        ? nothing
        : html`<div class="srow" data-style-row=${def.id}>
            <span class="lbl">${tr('סגנון סרגל')}<span class="muted">${tr('רמה {n}', { n: def.level })}</span></span>
            <span class="ctl">
              <sw-field><select data-style-section=${def.id} aria-label=${`${tr('סגנון סרגל')}: ${def.label}`} ?disabled=${!this.canEdit} @change=${(e: Event) => this.setSectionStyle(def, (e.target as HTMLSelectElement).value as TabStyle | '')}>
                <option value="" ?selected=${own === ''}>${def.look ? `${STYLE_LABEL[def.look]} ${tr('(ברירת מחדל)')}` : tr('לפי ברירת המחדל של הרמה')}</option>
                ${(['pill', 'underline', 'underline-compact'] as TabStyle[]).filter((s) => s !== def.look).map((s) => html`<option value=${s} ?selected=${own === s}>${STYLE_LABEL[s]}</option>`)}
              </select></sw-field>
            </span>
          </div>`}
      ${def.id === 'tickets' ? this.renderSectionRowSetting() : nothing}
      <ol aria-label=${tr('הלשוניות של {name} לפי הסדר', { name: def.label })}>
        ${repeat(
          ids,
          (id) => id,
          (id, i) => {
            const label = this.label(def, id);
            const off = hidden.has(id);
            const locked = this.isLocked(def, id);
            // the last visible tab cannot be hidden; a locked one is never hidden
            const cannotHide = locked || (!off && visibleCount <= 1);
            return html`<li data-sec=${def.id} data-tab=${id} class=${`${this.dragging?.id === id && this.dragging.section === def.id ? 'dragging' : ''} ${off ? 'off' : ''}`}>
              <button type="button" class="handle" data-drag=${id} ?disabled=${!this.canEdit} aria-label=${tr('גרור את {name}', { name: label })} aria-roledescription=${tr('ידית גרירה')}
                @pointerdown=${(e: PointerEvent) => this.onPointerDown(e, def, id)} @keydown=${(e: KeyboardEvent) => this.onHandleKey(e, def, id)}><sw-icon name="grip" size=${20}></sw-icon></button>
              <span class="name">${label}${locked ? html`<sw-icon class="lock" name="lock" size=${13} title=${def.id === 'system' ? tr('הדרך חזרה לעורך הזה: אי אפשר להסתיר') : tr('המסך לא עובד בלי הלשונית הזו: אי אפשר להסתיר')}></sw-icon>` : nothing}</span>
              <button type="button" class="mv" data-move="up" aria-label=${tr('הזז למעלה: {name}', { name: label })} aria-disabled=${!this.canEdit || i === 0 ? 'true' : 'false'} @click=${() => this.canEdit && i > 0 && this.move(def, id, i - 1, 'up')}><sw-icon name="arrowUp" size=${18}></sw-icon></button>
              <button type="button" class="mv" data-move="down" aria-label=${tr('הזז למטה: {name}', { name: label })} aria-disabled=${!this.canEdit || i === n - 1 ? 'true' : 'false'} @click=${() => this.canEdit && i < n - 1 && this.move(def, id, i + 1, 'down')}><sw-icon name="arrowDown" size=${18}></sw-icon></button>
              <sw-toggle data-visible=${id} .checked=${!off} ?disabled=${!this.canEdit || cannotHide} label=${tr('הצגת {name}', { name: label })} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => this.setVisible(def, id, e.detail.checked)}></sw-toggle>
            </li>`;
          },
        )}
      </ol>
      ${def.id === 'wiskey' ? html`<div class="muted note">${tr('רשימת הלשוניות נלקחת מ־WisKey; לשונית שעוד לא נטענה בדפדפן הזה שומרת את ההגדרה שלה.')}</div>` : nothing}
      ${def.offered ? html`<div class="muted note" data-tabs-offered=${def.id}>${tst('noteOffered')}</div>` : nothing}
      <div class="foot">
        <button type="button" class="link" data-tabs-reset=${def.id} ?disabled=${!this.canEdit || !configured} @click=${() => this.resetSection(def)}>${tr('אפס לברירת המחדל')}</button>
      </div>
    </sw-card>`;
  }

  render() {
    if (!this.loaded) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const api = isApi();
    return html`<div class="sections" data-tabs-config>
      <p class="intro">${tr('בחרו אילו לשוניות מוצגות בכל אזור ובאיזה סדר. השינוי חל על כל המשתמשים והלשונית הראשונה המוצגת היא זו שהאזור נפתח עליה. הסדר של הניווט הראשי הוא ברירת המחדל: כל משתמש יכול לסדר אותו לעצמו. הסתרת לשונית אינה מבטלת הרשאות והכתובת שלה ממשיכה לעבוד למי שמורשה; בכל אזור נשארת לפחות לשונית אחת.')}</p>
      <div class="group" data-tabs-group="display"><h3 class="grouplabel">${tr('תצוגה')}</h3><span class="muted"><sw-icon name="check" size=${13}></sw-icon>${tr('כל בחירה כאן נשמרת מיד')}</span></div>
      <system-tabs-mode></system-tabs-mode>
      <div class="group" data-tabs-group="sections"><h3 class="grouplabel">${tr('הלשוניות של כל אזור')}</h3><span class="muted">${tr('השינויים כאן נשמרים בכפתור "שמור" שבתחתית')}</span></div>
      ${this.loadError
        ? html`<sw-state-panel state="error" heading=${tr('לא ניתן לטעון את הגדרות הלשוניות')} hint=${this.loadError} actionLabel=${tr('נסה שוב')} data-tabs-load-error @action=${() => void this.load()}></sw-state-panel>`
        : html`${this.renderStyleDefaults()}
      ${TAB_SECTIONS.filter((def) => !def.available || def.available()).map((def) => this.renderSection(def))}`}
      ${this.loadError ? nothing : html`<div class="savebar">
        ${this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}
        ${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
        ${!api ? html`<span class="muted">${tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</span>` : !this.canEdit ? html`<span class="muted">${tr('נדרשת הרשאת מנהל מערכת.')}</span>` : !this.message && !this.error ? html`<span class="dirty">${this.dirty ? tr('יש שינויים שלא נשמרו.') : tr('הכול שמור.')}</span>` : nothing}
        <span class="grow"></span>
        <sw-button variant="ghost" data-tabs-discard ?disabled=${!this.dirty || this.busy} @click=${() => this.discard()}>${tr('בטל שינויים')}</sw-button>
        <sw-button variant="primary" icon="check" data-tabs-save ?disabled=${!this.canEdit || !this.dirty || this.busy || !api} @click=${() => void this.save()}>${tr('שמור')}</sw-button>
      </div>`}
      <span class="sr" role="status" aria-live="polite" data-tabs-announce>${this.announce}</span>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-tabs-config': SystemTabsConfig;
  }
}
