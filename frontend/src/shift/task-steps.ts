import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-pager';
import type { PlannedTask } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';

const PER_PAGE = 6;

/**
 * SHIFT-MAINTENANCE-2820: the checklist of a task that was given to the team, for a person of the shift who has no right to the maintenance.
 * Reading only; a long list turns pages.
 */
@customElement('shift-task-steps')
export class ShiftTaskSteps extends LitElement {
  @property({ attribute: false }) task!: PlannedTask;
  @state() private page = 1;

  static styles = css`
    h3 { margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    ol { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--sw-s-2); }
    li { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); overflow-wrap: anywhere; }
    li > span:first-child { color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    sw-pager { display: block; margin-block-start: var(--sw-s-3); }
    p { margin: var(--sw-s-4) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  `;

  render() {
    const t = this.task;
    const pages = Math.ceil(t.steps.length / PER_PAGE);
    const from = (this.page - 1) * PER_PAGE;
    return html`<sw-dialog open heading=${t.title} subheading=${[t.time, t.place_name].filter(Boolean).join(' · ')} data-task-steps @close=${() => this.dispatchEvent(new CustomEvent('close'))}>
      <h3>${tr('מה בודקים')}</h3>
      <ol start=${from + 1}>${t.steps.slice(from, from + PER_PAGE).map((s, i) => html`<li><span>${from + i + 1}</span><span dir="auto">${s}</span></li>`)}</ol>
      ${pages > 1 ? html`<sw-pager .page=${this.page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
      <p>${tr('מי שיש לו גישה לתחזוקה מסמן שהמשימה בוצעה.')}</p>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-task-steps': ShiftTaskSteps;
  }
}
