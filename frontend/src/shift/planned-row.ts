/**
 * SHIFT-SCREENS-2820: one line of "מתוכנן למשמרת" - a round or a preventive task of the maintenance (`planned` of GET /shift/now). The row
 * leads to the maintenance's own page, which has its own rights; nothing is done to the task from here.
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

export function plannedRow(t: PlannedTask, zone: string, today: string): TemplateResult {
  // the maintenance keeps a day and no hour: only another day than today is worth a word here
  const day = t.due_day && t.due_day !== today ? dm(t.due_day) : '';
  return html`<div class="item" role="listitem" data-task=${t.id} data-state=${t.state}><time>${t.state === 'planned' ? day : ''}</time>
    <span class="tx"><strong class="cut" dir="auto">${t.title}</strong><small class="cut">${about(t, zone, today)}</small></span>
    <span class="marks">${t.state === 'done' ? html`<span class="tag" data-tone="ok">${tr('בוצע')}</span>` : t.can_do
      ? html`<sw-button size="sm" variant="primary" data-start @click=${() => { window.location.hash = t.link; }}>${t.state === 'started' ? tr('המשך') : tr('התחלה')}</sw-button>`
      : t.state === 'started' ? html`<span class="tag" data-tone="warn">${tr('בביצוע')}</span>` : nothing}</span></div>`;
}
