import { LitElement, html, css, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import './sw-icon';
import './sw-button';
import { t } from '../i18n/he';
import { navigate } from '../router';
import { DD_ROOM_EVENT, actionsPlacement } from './page-actions-fit';

/** Page frame as on the boards: optional breadcrumb, 18px title, grey one-line subtitle, actions on the end side.
 * `backHref` (owner round 4, 1.11/2.6): a drill-down screen reached by clicking into something (a camera, an
 * event, an editor) has no way back except the browser's own back button - invisible in most mobile/kiosk/HA
 * Ingress contexts. Setting it (a bare router path, e.g. "/live/wall", no leading "#") renders an explicit,
 * always-visible back control before the heading.
 *
 * AUDIT30-B2-PAGE-ACTION (design audit round 30, finding 8; owner gate Q5, option א): slot `primary` - the ONE primary action of the
 * screen ("חדש", "קריאה חדשה"). 768 px and up it sits in the header row at the end of the actions; up to 767 px it floats as one
 * action above the bottom navigation (52 px pill with its label, or a 52 px circle for an icon-only button, --sw-shadow-3, a 0.97
 * press in --sw-t-fast, no hover lift). Empty slot = nothing rendered; the `actions` slot is unchanged.
 *   <sw-page heading="יומנים"><sw-button slot="primary" variant="primary" icon="plus" label="חדש"></sw-button> ...</sw-page> */
@customElement('sw-page')
export class SwPage extends LitElement {
  @property() heading = '';
  @property() subheading = '';
  @property() crumbs = '';
  @property() backHref = '';
  @property({ type: Boolean, reflect: true }) wide = false;
  @property({ type: Boolean, reflect: true }) flush = false;
  /** CAMWALL-ONE-ROW-2600 (opt-in, 768 px and up): the actions share the title's row - centred on it, at the end side - whenever all of them
   * fit there (measured: `data-actions="row"`). Otherwise (`data-actions="stack"`) they take the whole next row - the end reserve of the
   * shell's hanging chips (--sw-float-reserve) applies to the title's row only, not to theirs - and wrap among themselves only when even
   * that row is too short. Unset: the header is unchanged. */
  @property({ type: Boolean, reflect: true, attribute: 'actions-inline' }) actionsInline = false;
  /** HEADER-ORDER-2620 (ported from the CAMWALL-R2 mockup, opt-in): with actionsInline, the actions always take their own row under the
   * title, flush at the start edge (`data-actions="stack"`, not measured); the title's row holds the title and the shell's hanging chips
   * only. Unset: measured as above. */
  @property({ type: Boolean, reflect: true, attribute: 'actions-stack' }) actionsStack = false;
  private actionsRo: ResizeObserver | null = null;
  private actionsSeen: Element[] = [];
  /** REVIEW-2600C L1: the frame the next fit runs in (0 = none pending). */
  private fitRaf = 0;
  /** FOLLOWUPS-2610 (L3): the shell's header fit announces a new room for its placement-3 chips (or a fallback): fit again. */
  private onDdRoom = () => this.scheduleFit();

  /** AUDIT30-B2: the host carries `has-primary` while the primary slot holds an element (the phone keeps room for the floating action). */
  private onPrimarySlot = (e: Event) => {
    const has = (e.target as HTMLSlotElement).assignedElements().some((el) => !el.hasAttribute('hidden'));
    this.toggleAttribute('has-primary', has);
  };

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      /* HOME-SCROLL-2-2530: the block spacing is a knob - these defaults are the page's own; only the home screen's last fit step
         (devices-building data-squeeze) sets them, to spacing tokens */
      padding: var(--sw-page-pad-start, 14px) var(--sw-page-pad) var(--sw-page-pad-end, 24px);
      max-inline-size: var(--sw-content-max);
      inline-size: 100%;
      box-sizing: border-box;
      gap: var(--sw-page-gap, 14px);
      /* HEADER-ORDER-2620: the room under the title block for the shell's placement-3 chips - set by the shell's header fit on the ONE page
         whose title they follow (inline style on this host); 0 here, so a page nested in it never inherits it */
      --sw-dd-under-room: 0px;
    }
    :host([wide]) {
      max-inline-size: none;
    }
    :host([flush]) {
      padding: 0;
      gap: 0;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 10px 12px;
      /* the shell's floating search / status corner (sw-app, no top bar) sits over the far end of the first row when
         nothing else is above the page; the shell sets this only then (0 elsewhere) */
      padding-inline-end: var(--sw-float-reserve, 0px);
    }
    :host([flush]) header {
      padding: 12px 16px 0;
      padding-inline-end: calc(16px + var(--sw-float-reserve, 0px));
    }
    /* the title block may shrink below its content: a scrolling chip row in the crumbs slot (the area page on a phone) otherwise
       widened the block to the whole row and dragged the page sideways.
       HEADER-ORDER-2620 (owner 10.12): the START reserve (the shell's start-edge chips of placement 4, the developer / installer logos:
       --sw-lead-reserve) is the title block's, not the header's - when the actions wrap, their row starts at the start edge (RTL: the
       right), under the title, in every mode (CAMWALL-FILL-2620 did it for the stack mode). The block's end padding is the room the shell's
       placement-3 chips take under the title when the title's row has none after it (--sw-dd-under-room, 0 otherwise). */
    .head {
      box-sizing: border-box;
      min-inline-size: 0;
      max-inline-size: 100%;
      /* placement 4: at least as tall as the chips hanging at its start (--sw-dd-lead-h, the shell's; 0 otherwise) */
      min-block-size: var(--sw-dd-lead-h, 0);
      padding-inline-start: var(--sw-lead-reserve, 0px);
      padding-block-end: var(--sw-dd-under-room, 0px);
    }
    .titlebar {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .back {
      flex: none;
      margin-inline-start: -6px;
    }
    .crumbs {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-end: 4px;
    }
    .crumbs sw-icon {
      color: var(--sw-border-strong);
    }
    h1 {
      margin: 0;
      font-family: var(--sw-font-heading, var(--sw-font));
      font-size: var(--sw-h1, var(--sw-fs-2xl));
      font-weight: var(--sw-h1-weight, var(--sw-fw-semibold));
      line-height: 1.2;
      letter-spacing: var(--sw-h1-tracking, -0.01em);
      color: var(--sw-heading, var(--sw-text));
    }
    .sub {
      margin-block-start: 2px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    /* CAMWALL-ONE-ROW-2600: the actions on the title's row (opt-in, see actionsInline; a screen sets it off the phone only) */
    :host([actions-inline]) header {
      align-items: center;
    }
    /* the title's row is at least as tall as the shell's chips hanging on it (--sw-dd-hang-h, 0 when none): nothing of the next row
       starts beside them */
    :host([actions-inline]) .head {
      flex: none;
      min-block-size: var(--sw-dd-hang-h, 0);
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    :host([actions-inline]) .actions {
      flex: 1 1 0;
      min-inline-size: 0;
      justify-content: flex-end;
      gap: var(--sw-page-actions-gap, var(--sw-s-2));
    }
    :host([actions-inline][data-actions='row']) header {
      flex-wrap: nowrap;
    }
    /* FOLLOWUPS-2610 (review 2600c L3): the shell's header dropdown in placement 3 ("after the title") hangs its chips right after the
       title: the row keeps that gap free (--sw-dd-title-room, the chips' measured span and a gap each side; 0 in any other placement) */
    :host([actions-inline][data-actions='row']) .head {
      margin-inline-end: var(--sw-dd-title-room, 0);
    }
    /* stack: the title's row keeps clear of the hanging chips by the title block's own end padding; the actions' row is the full width */
    :host([actions-inline][data-actions='stack']) header {
      padding-inline-end: 0;
      padding-inline-start: 0;
    }
    /* CAMWALL-FILL-2620 (owner 10.12: the controls' row started under the title, a large empty space at its start side): the START reserve
       is the title block's (.head above, every mode since HEADER-ORDER-2620); the stack mode moves the END reserve there too */
    :host([actions-inline][data-actions='stack']) .head {
      padding-inline-end: var(--sw-float-reserve, 0);
    }
    :host([actions-inline][data-actions='stack']) .actions {
      flex-basis: 100%;
      justify-content: flex-start;
    }
    /* ---- AUDIT30-B2-PAGE-ACTION (finding 8, Q5 = א): the primary action ---- */
    .primary {
      display: none;
      align-items: center;
    }
    :host([has-primary]) .primary {
      display: flex;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--sw-page-gap, 14px);
      min-block-size: 0;
      flex: 1;
    }
    @media (max-width: 767px) {
      :host {
        padding: 12px 12px 16px;
      }
      /* the floating action: above the bottom navigation and the home indicator, at the end side, below drawers and dialogs */
      :host([has-primary]) .primary {
        position: fixed;
        inset-block-end: calc(var(--sw-bottomnav-h) + 12px + env(safe-area-inset-bottom));
        inset-inline-end: 14px;
        z-index: calc(var(--sw-z-drawer) - 1);
        border-radius: var(--sw-r-pill);
        box-shadow: var(--sw-shadow-3);
        transition: transform var(--sw-t-fast) var(--sw-ease);
        -webkit-tap-highlight-color: transparent;
      }
      :host([has-primary]) .primary:active {
        transform: scale(0.97);
      }
      /* the slotted key becomes the 52 px pill (or circle when icon-only): its own size / radius tokens, scoped to it */
      ::slotted([slot='primary']) {
        --sw-ctl-h-sm: 52px;
        --sw-ctl-h-md: 52px;
        --sw-ctl-h-lg: 52px;
        --sw-r-xs: var(--sw-r-pill);
        --sw-r-sm: var(--sw-r-pill);
        --sw-fs-sm: var(--sw-fs-md);
        --sw-fs-xs: var(--sw-fs-md);
        --sw-hover-lift: 0px;
      }
      /* the last row of the page stays reachable above the floating action */
      :host([has-primary]) .body {
        padding-block-end: calc(52px + 12px);
      }
      h1 {
        font-size: var(--sw-h1-phone, var(--sw-fs-xl));
      }
    }
  `;

  protected updated(changed: PropertyValues): void {
    if (this.actionsInline) {
      this.watchActions();
      if (changed.has('actionsStack')) this.scheduleFit();
    } else if (this.actionsRo) this.unwatchActions();
  }

  /** REVIEW-2600C L2: a page moved in the document (a re-parent, a screen cache, the development HMR path) watches its actions again -
   * disconnectedCallback dropped the observer and `data-actions`, and updated() runs only when sw-page itself renders again. */
  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated && this.actionsInline) {
      this.actionsSeen = [];
      this.watchActions();
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unwatchActions();
  }

  /** REVIEW-2600C L1: the observer only schedules the fit for the next frame (one per frame): a row / stack flip changes the padding of
   * the very elements it observes, and a layout write inside the observer's own callback fires "ResizeObserver loop completed with
   * undelivered notifications" (the rule of sw-fold-cards.ts: measure in the next frame, never inside the callback). */
  private scheduleFit(): void {
    if (this.fitRaf) return;
    this.fitRaf = requestAnimationFrame(() => {
      this.fitRaf = 0;
      if (this.isConnected && this.actionsRo) this.fitActions();
    });
  }

  /** CAMWALL-ONE-ROW-2600: measure again whenever the header, the title or one of the actions changes size (a label, a filter key that
   * comes and goes, a window resize). */
  private watchActions(): void {
    if (typeof ResizeObserver === 'undefined') return;
    const root = this.renderRoot;
    const slot = root.querySelector<HTMLSlotElement>('slot[name="actions"]');
    const els = [root.querySelector('header'), root.querySelector('.head'), ...(slot?.assignedElements() ?? [])].filter((e): e is Element => !!e);
    if (els.length === this.actionsSeen.length && els.every((e, i) => e === this.actionsSeen[i])) return;
    this.actionsRo ??= new ResizeObserver(() => this.scheduleFit());
    this.actionsRo.disconnect();
    for (const e of els) this.actionsRo.observe(e);
    this.actionsSeen = els;
    if (slot && !slot.dataset.watched) {
      slot.dataset.watched = '1';
      slot.addEventListener('slotchange', () => this.requestUpdate());
    }
    window.addEventListener(DD_ROOM_EVENT, this.onDdRoom);
    this.fitActions();
  }

  private unwatchActions(): void {
    if (this.fitRaf) cancelAnimationFrame(this.fitRaf);
    this.fitRaf = 0;
    this.actionsRo?.disconnect();
    this.actionsRo = null;
    this.actionsSeen = [];
    window.removeEventListener(DD_ROOM_EVENT, this.onDdRoom);
    this.removeAttribute('data-actions');
  }

  /** Row or stack (see actionsInline): the actions at their narrowest (an elastic one - the search - at its minimum width) plus the gaps
   * between them, against the room the title's row leaves: its width less the start padding, the title block and the chips' end reserve.
   * FOLLOWUPS-2610 (review 2600c L3): less the gap the shell's placement-3 chips take after the title too (--sw-dd-title-room, the title
   * block's end margin in the row mode): the row is kept only when the chips fit between the title and the actions. */
  private fitActions(): void {
    const root = this.renderRoot;
    const header = root.querySelector<HTMLElement>('header');
    const head = root.querySelector<HTMLElement>('.head');
    const actions = root.querySelector<HTMLElement>('.actions');
    const slot = root.querySelector<HTMLSlotElement>('slot[name="actions"]');
    if (!header || !head || !actions || !slot) return;
    if (this.actionsStack) {
      if (this.getAttribute('data-actions') !== 'stack') this.setAttribute('data-actions', 'stack');
      return;
    }
    const px = (v: string) => parseFloat(v) || 0;
    const hs = getComputedStyle(header);
    const ds = getComputedStyle(head);
    const stacked = this.getAttribute('data-actions') === 'stack';
    // the reserves: the chips' / logos' at the start edge is the title block's start padding (HEADER-ORDER-2620: in every mode); the
    // floating corner's at the end is the header's end padding in the row mode and the title block's in the stack mode
    const lead = px(ds.paddingInlineStart);
    const reserve = stacked ? px(ds.paddingInlineEnd) : px(hs.paddingInlineEnd);
    const title = head.getBoundingClientRect().width - lead - (stacked ? reserve : 0);
    // the full width (clientWidth includes the paddings); the title's row is that less both reserves, the stack's row is all of it
    const full = header.clientWidth;
    const inner = full - lead - reserve;
    const items = slot.assignedElements().filter((el) => getComputedStyle(el).display !== 'none' && !el.hasAttribute('hidden'));
    // REVIEW-2600C M4: an action is laid out by its margin box (the wall's keys are 44 px hit boxes with a -3 px margin: a 38 px footprint)
    const widths = items.map((el) => {
      const cs = getComputedStyle(el);
      const margins = px(cs.marginInlineStart) + px(cs.marginInlineEnd);
      return (px(cs.flexGrow) > 0 ? px(cs.minInlineSize) || el.getBoundingClientRect().width : el.getBoundingClientRect().width) + margins;
    });
    const chipsRoom = px(getComputedStyle(this).getPropertyValue('--sw-dd-title-room'));
    const mode = actionsPlacement(widths, px(getComputedStyle(actions).columnGap), inner - title - px(hs.columnGap) - chipsRoom, full);
    if (this.getAttribute('data-actions') !== mode) this.setAttribute('data-actions', mode);
  }

  render() {
    const crumbs = this.crumbs ? this.crumbs.split('|').map((c) => c.trim()) : [];
    return html`
      <header>
        <div class="head">
          ${crumbs.length ? html`<div class="crumbs">${crumbs.map((c, i) => html`${i ? html`<sw-icon name="chevron" size=${11}></sw-icon>` : ''}<span>${c}</span>`)}</div>` : ''}
          <slot name="crumbs"></slot>
          ${this.heading || this.backHref
            ? html`<div class="titlebar">
                ${this.backHref ? html`<sw-button class="back" part="back" data-page-back variant="ghost" size="sm" iconOnly icon="chevronBack" label=${t('actions.back')} @click=${() => navigate(this.backHref)}></sw-button>` : ''}
                <h1>${this.heading}</h1>
              </div>`
            : ''}
          ${this.subheading ? html`<div class="sub">${this.subheading}</div>` : ''}
        </div>
        <div class="actions"><slot name="actions"></slot><div class="primary" part="primary" data-page-primary><slot name="primary" @slotchange=${this.onPrimarySlot}></slot></div></div>
      </header>
      <div class="body"><slot></slot></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-page': SwPage;
  }
}
