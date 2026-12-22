/** MOCKUP-2820: invented people and duties. `data=worst`: long names, a person who cannot be reached, nobody on call. `data=empty`: a new site. */
import { tr } from '../i18n/msg/mockup-2820';
import type { Duty, Person, Slot, Step, Swap, Team } from './on-call-model';

export type DataSet = 'demo' | 'worst' | 'empty';
export interface OnCall { people: Person[]; teams: Team[]; duties: Duty[]; swaps: Swap[]; steps: Step[] }

const BOTH: readonly Slot[] = ['main', 'backup'];
const duty = (team: string, slot: Slot, who: string, from: string, to: string, instead?: string): Duty => ({ id: `${team}-${slot}-${from}`, team, slot, who, from: `2026-12-${from}`, to: to.includes('-') ? to : `2026-12-${to}`, ...(instead ? { instead } : {}) });

export function onCallData(set: DataSet): OnCall {
  const hard = set === 'worst';
  const p = (id: string, name: string, long = name): Person => ({ id, name: hard ? long : name, phone: !(hard && id === 'noam'), push: !(id === 'eitan') });
  const people = [
    p('noam', tr('נועם ברק'), 'אלכסנדרה וישנייבסקה־קובלצ׳יק מונטגומרי'), p('hila', tr('הילה שדה'), 'Bartholomew Fitzgerald-Montgomery III'), p('eitan', tr('איתן מור'), 'גו'),
    p('shai', tr('שי כרמל')), p('rotem', tr('רותם לביא')), p('david', tr('דוד אזולאי')), p('lior', tr('ליאור חן')), p('maya', tr('מאיה גולן')), p('tal', tr('טל ניר')),
  ];
  const teams: Team[] = [
    { id: 'care', name: hard ? 'אחזקה, מעליות, מיזוג וגנרטורים, אגף צפון' : tr('אחזקה'), covers: tr('דליפות, מעליות, חשמל'), icon: 'wrench', slots: BOTH },
    { id: 'guard', name: tr('אבטחה'), covers: tr('פריצה, דלתות, מצלמות'), icon: 'shield', slots: BOTH },
    { id: 'systems', name: tr('מערכות'), covers: tr('רשת, מקליטים, בקרה'), icon: 'cpu', slots: ['main'] },
  ];
  const steps: Step[] = [{ after: 0, to: 'on_call' }, { after: 5, to: 'backup' }, { after: 10, to: 'managers' }];
  if (set === 'empty') return { people, teams, duties: [], swaps: [], steps };
  const turns = ['shai', 'rotem', 'david', 'shai', 'david', 'shai', 'rotem'];
  const duties: Duty[] = [
    duty('care', 'main', 'noam', '17T08:00', '23T08:00'), duty('care', 'main', 'hila', '23T08:00', '27T08:00'),
    duty('care', 'backup', 'hila', '17T08:00', '23T08:00'), duty('care', 'backup', 'eitan', '23T08:00', '25T08:00'),
    duty('guard', 'main', 'rotem', '19T07:00', '20T07:00'),
    ...turns.filter((_t, i) => !(hard && i === 2)).map((who, i) => duty('guard', 'main', who, `${20 + (hard && i >= 2 ? i + 1 : i)}T07:00`, `${21 + (hard && i >= 2 ? i + 1 : i)}T07:00`, i === 4 && !hard ? 'rotem' : undefined)),
    duty('guard', 'backup', 'lior', '13T07:00', '2027-01-03T07:00'),
    duty('systems', 'main', 'maya', '20T00:00', '24T08:00'), duty('systems', 'main', 'tal', '24T08:00', '25T08:00', 'maya'), duty('systems', 'main', 'maya', '25T08:00', '27T00:00'),
  ];
  const id = (team: string, who: string, day: string) => duties.find((d) => d.team === team && d.who === who && d.from.includes(`-${day}T`))?.id ?? '';
  const swaps: Swap[] = [
    { id: 's1', duty: id('guard', 'rotem', '26'), from: 'rotem', to: 'shai', state: 'asked' },
    { id: 's2', duty: id('guard', 'david', '24'), from: 'rotem', to: 'david', state: 'agreed' },
    { id: 's3', duty: id('systems', 'tal', '24'), from: 'maya', to: 'tal', state: 'agreed' },
  ];
  return { people, teams, duties, swaps: swaps.filter((s) => s.duty), steps };
}
/** The open alert of the picture: what came, when, and how many minutes ago. */
export const OPEN_ALERT = { team: 'care', title: tr('דליפת מים'), place: tr('חדר משאבות, מרתף'), at: '2026-12-22T14:02' };
