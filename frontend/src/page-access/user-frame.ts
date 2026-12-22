import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-icon';
import '../components/sw-scene';
import '../components/sw-button';
import type { SceneKind } from '../components/sw-scene';
import type { IconName } from '../components/sw-icon';
import { pt } from '../i18n/page-access';
import { VIEWS_PAGE, WALL_PAGE, pagesOf, type PageArea, type PageNode } from './model';

/** The drawing's camera tiles: never a real camera. */
const SCENES: readonly SceneKind[] = ['entrance', 'lobby', 'corridor', 'parking', 'hall', 'driveway', 'warehouse', 'building', 'backyard'];
export interface FrameView {
  name: string;
  cameras: number;
}

/**
 * PAGE-ACCESS-2770: "show as the user" - a small drawing of the product as the chosen user would get it: the menu holds only the
 * areas with an open page, the tabs only the open pages of the home page's area, and the home page itself (the camera wall and the saved
 * views drawn with scene tiles, any other page as quiet blocks). One open page means no menu at all. `shape="phone"` puts the menu at the
 * bottom, as on a phone. `shut` draws the page a blocked address opens.
 */
@customElement('page-access-frame')
export class PageAccessFrame extends LitElement {
  /** The areas, each with only its OPEN pages (an area with none is left out by the host). */
  @property({ attribute: false }) areas: readonly PageArea[] = [];
  @property() home = '';
  /** The saved views the user gets, in order. */
  @property({ attribute: false }) views: readonly FrameView[] = [];
  @property({ reflect: true }) shape: 'desk' | 'phone' = 'desk';
  @property({ type: Boolean, reflect: true }) shut = false;
  /** Cameras the user sees in all (the recorder and the place both allow). */
  @property({ type: Number }) cameras = 0;

  static styles = css`
    :host {
      display: flex;
      min-block-size: 0;
      min-inline-size: 0;
      --f-line: var(--sw-border);
      --u: 1px; /* the frame is a miniature: one unit draws what the spacing scale has no step for */
    }
    .frame {
      flex: 1;
      min-block-size: 0;
      min-inline-size: 0;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      border: var(--u) solid var(--sw-border-strong);
      border-radius: var(--sw-r-lg);
      background: var(--sw-bg, var(--sw-surface-2));
      overflow: hidden;
      box-shadow: var(--sw-shadow-1);
    }
    :host([shape='phone']) .frame {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
      border-radius: var(--sw-r-2xl);
      max-inline-size: calc(var(--u) * 300);
      margin-inline: auto;
      inline-size: 100%;
    }
    .frame.bare {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
    }
    nav {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2) calc(var(--u) * 5);
      background: var(--sw-rail-bg, var(--sw-surface));
      border-inline-end: var(--u) solid var(--sw-rail-border, var(--f-line));
      min-block-size: 0;
      overflow: hidden;
    }
    :host([shape='phone']) nav {
      grid-row: 2;
      flex-direction: row;
      justify-content: space-around;
      border-inline-end: 0;
      border-block-start: var(--u) solid var(--f-line);
      padding: var(--sw-s-1h) var(--sw-s-1) var(--sw-s-2);
    }
    .mark {
      inline-size: calc(var(--u) * 22);
      block-size: calc(var(--u) * 22);
      border-radius: calc(var(--u) * 7);
      background: var(--sw-accent);
      margin-block-end: var(--sw-s-1h);
      flex: none;
    }
    :host([shape='phone']) .mark {
      display: none;
    }
    .item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: calc(var(--u) * 2);
      inline-size: calc(var(--u) * 50);
      padding-block: calc(var(--u) * 5);
      border-radius: var(--sw-r-sm);
      color: var(--sw-rail-text, var(--sw-text-2));
      font-size: calc(var(--u) * 9.5);
      line-height: 1.1;
      text-align: center;
      flex: none;
    }
    .item span {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .item.more b {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-6);
      block-size: var(--sw-s-5);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-2xs);
    }
    .item.on {
      background: var(--sw-rail-active-bg, var(--sw-accent-soft));
      color: var(--sw-rail-active, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
    }
    .grow {
      flex: 1;
    }
    :host([shape='phone']) .grow {
      display: none;
    }
    .me {
      inline-size: calc(var(--u) * 22);
      block-size: calc(var(--u) * 22);
      border-radius: 50%;
      background: var(--sw-surface-3);
      flex: none;
    }
    :host([shape='phone']) .me {
      display: none;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding: calc(var(--u) * 10);
      min-block-size: 0;
      min-inline-size: 0;
      overflow: hidden;
    }
    .tabs {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      overflow: hidden;
      flex: none;
    }
    .tab {
      padding: calc(var(--u) * 3) calc(var(--u) * 9);
      border-radius: var(--sw-r-pill);
      font-size: calc(var(--u) * 10.5);
      color: var(--sw-text-2);
      white-space: nowrap;
      flex: none;
    }
    .tab.on {
      background: var(--sw-surface-solid);
      color: var(--sw-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-shadow-1);
    }
    .tab.more {
      color: var(--sw-text-3);
    }
    .title {
      display: flex;
      align-items: baseline;
      gap: var(--sw-s-1h);
      flex: none;
      min-inline-size: 0;
    }
    .title b {
      font-size: var(--sw-fs-base);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .title span {
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .tiles {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: repeat(var(--c, 3), minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: calc(var(--u) * 5);
    }
    .tile {
      position: relative;
      border-radius: var(--sw-r-xs);
      overflow: hidden;
      min-block-size: 0;
      background: var(--sw-video-bg);
    }
    .tile sw-scene {
      position: absolute;
      inset: 0;
    }
    .vname {
      font-size: calc(var(--u) * 10.5);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
      flex: none;
    }
    .blocks {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: 2fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: var(--sw-s-1h);
    }
    .blocks i {
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-solid);
      border: var(--u) solid var(--f-line);
    }
    .blocks i:first-child {
      grid-row: span 2;
    }
    .empty,
    .shutpane {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-2);
      text-align: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-state);
      padding: var(--sw-s-3);
    }
    .shutpane .ic {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      border-radius: 50%;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .shutpane b,
    .empty b {
      font-size: var(--sw-fs-base);
      color: var(--sw-heading, var(--sw-text));
    }
    .shutpane .btn {
      margin-block-start: var(--sw-s-1);
      padding: calc(var(--u) * 5) var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
  `;

  private homePage(): { area: PageArea; page: PageNode } | null {
    for (const area of this.areas) {
      const page = pagesOf(area).find((p) => p.href === this.home);
      if (page) return { area, page };
    }
    const area = this.areas[0];
    const page = area ? pagesOf(area)[0] : undefined;
    return area && page ? { area, page } : null;
  }

  private tiles(cols: number, n: number): TemplateResult {
    return html`<div class="tiles" style=${`--c: ${cols}`}>${SCENES.slice(0, n).map((k) => html`<div class="tile"><sw-scene kind=${k}></sw-scene></div>`)}</div>`;
  }

  private content(page: PageNode): TemplateResult {
    const phone = this.shape === 'phone';
    if (page.href === WALL_PAGE) return this.tiles(phone ? 2 : 3, Math.min(this.cameras, phone ? 6 : 9));
    if (page.href === VIEWS_PAGE) {
      const first = this.views[0];
      if (!first) return html`<div class="blocks"><i></i><i></i><i></i></div>`;
      return html`<div class="vname">${first.name}${this.views.length > 1 ? html` · ${pt('more', { n: this.views.length - 1 })}` : nothing}</div>${this.tiles(2, Math.min(first.cameras, phone ? 4 : 6))}`;
    }
    return html`<div class="blocks"><i></i><i></i><i></i></div>`;
  }

  private rail(open: { area: PageArea } | null, bare: boolean): TemplateResult | typeof nothing {
    if (bare) return nothing;
    const max = this.shape === 'phone' ? 5 : 6;
    const over = this.areas.length > max;
    const shown = this.areas.slice(0, over ? max - 1 : max);
    return html`<nav aria-label=${pt('pvMenu')}>
      <i class="mark" aria-hidden="true"></i>
      ${shown.map((a) => html`<div class=${a.id === open?.area.id ? 'item on' : 'item'}><sw-icon .name=${a.icon as IconName} size=${15}></sw-icon><span>${a.label}</span></div>`)}
      ${over ? html`<div class="item more"><b>+${this.areas.length - shown.length}</b></div>` : nothing}
      <div class="grow"></div>
      <i class="me" aria-hidden="true"></i>
    </nav>`;
  }

  render() {
    const open = this.homePage();
    const count = this.areas.reduce((n, a) => n + pagesOf(a).length, 0);
    const bare = count <= 1 && !this.shut;
    if (!open && !this.shut) {
      return html`<div class="frame bare"><div class="empty"><b>${pt('pvNone')}</b><span>${pt('pvNoneHint')}</span></div></div>`;
    }
    if (this.shut) {
      return html`<div class=${count <= 1 ? 'frame bare' : 'frame'}>${this.rail(null, count <= 1)}
        <div class="body"><div class="shutpane" data-frame-shut>
          <span class="ic"><sw-icon name="lock" size=${20}></sw-icon></span><b>${pt('shutTitle')}</b><span>${pt('shutHint')}</span><span class="btn">${pt('shutHome')}</span>
        </div></div></div>`;
    }
    const at = open as { area: PageArea; page: PageNode };
    const tabs = pagesOf(at.area);
    const fit = this.shape === 'phone' ? 2 : 3;
    return html`<div class=${bare ? 'frame bare' : 'frame'} data-frame>
      ${this.rail(at, bare)}
      <div class="body">
        ${bare || tabs.length < 2
          ? nothing
          : html`<div class="tabs">${tabs.slice(0, fit).map((p) => html`<span class=${p.href === at.page.href ? 'tab on' : 'tab'}>${p.label}</span>`)}${tabs.length > fit ? html`<span class="tab more">${pt('more', { n: tabs.length - fit })}</span>` : nothing}</div>`}
        <div class="title"><b>${at.page.label}</b>${this.cameras ? html`<span>${pt('pvCams', { n: this.cameras })}</span>` : nothing}</div>
        ${this.content(at.page)}
      </div>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-frame': PageAccessFrame;
  }
}
