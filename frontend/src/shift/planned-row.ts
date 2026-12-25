/**
 * SHIFT-SCREENS-2820, SHIFT-MAINTENANCE-2820: one line of "מתוכנן למשמרת" - a round or a preventive task of the maintenance (`planned` of GET
 * /shift/now): its hour, what is late, and a team's task that nobody is on shift for. With a right to the maintenance the row leads to the
 * maintenance's own page; a person of the shift does the task here (`by_shift`), and whoever only sees it (`link` null) opens its checklist.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-button';
import type { PlannedTask } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { clockIn, dm, todayIn } from './area-text';

/** What is known besides the name: who did it and when, or how much waits and where. */
function about(t: PlannedTask, zone: string, today: string): string {
  if (t.state !== 'planned' && t.at) {
    const day = todayIn(zone, Date.parse(t.at));
    const when = day === today ? clockIn(zone, t.at) : `${dm(day)} ${clockIn(zone, t.at)}`;
    const who = t.by_name ?? '';
    return t.state === 'started' ? tr('התחיל ב־{t}. {n}', { t: when, n: who }).trim() : [who, when].filter(Boolean).join(', ');
  }
  return [t.points === 1 ? tr('נקודה אחת') : t.points ? tr('{n} נקודות', { n: t.points }) : '', t.place_name ?? ''].filter(Boolean).join(' · ');
}

/** The first column: the hour; a task of another day shows the day, and its hour goes to the second line. */
function when(t: PlannedTask, today: string): { lead: string; hour: string } {
  const other = t.state === 'planned' && t.due_day && t.due_day !== today;
  return other ? { lead: dm(t.due_day ?? ''), hour: t.time ?? '' } : { lead: t.time ?? '', hour: '' };
}

export function plannedRow(t: PlannedTask, zone: string, today: string, open?: (t: PlannedTask) => void): TemplateResult {
  const { lead, hour } = when(t, today);
  const { link } = t;
  const text = [hour, about(t, zone, today)].filter(Boolean).join(' · ');
  const small = html`<small class="cut">${t.overdue ? html`<span class="late" data-late>${tr('באיחור')}</span>${text || t.unassigned ? ' · ' : ''}` : nothing}${t.unassigned
    ? html`<span class="nobody" data-nobody>${tr('אין אף אחד במשמרת')}</span>${text ? ' · ' : ''}` : nothing}${text}</small>`;
  const name = html`<span class="tx"><strong class="cut" dir="auto">${t.title}</strong>${small}</span>`;
  return html`<div class="item" role="listitem" data-task=${t.id} data-state=${t.state}><time>${lead}</time>
    ${!link && !t.by_shift && t.steps.length && open ? html`<button type="button" class="open" data-steps @click=${() => open(t)}>${name}</button>` : name}
    <span class="marks">${t.state === 'done' ? html`<span class="tag" data-tone="ok">${tr('בוצע')}</span>` : t.can_do && (link || t.by_shift)
      ? html`<sw-button size="sm" variant="primary" data-start @click=${() => { if (t.by_shift) open?.(t); else if (link) window.location.hash = link; }}>${t.state === 'started' ? tr('המשך') : t.kind === 'preventive' && t.by_shift ? tr('לביצוע') : tr('התחלה')}</sw-button>`
      : t.state === 'started' ? html`<span class="tag" data-tone="warn">${tr('בביצוע')}</span>` : nothing}</span></div>`;
}
