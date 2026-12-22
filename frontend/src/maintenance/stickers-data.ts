/** MOCKUP-2820: invented stickers. `scan`: who may open the address - the signed-in team (today's tags), or everyone, only to report a fault. */
import { tr } from '../i18n/msg/mockup-2820';
import type { IconName } from '../components/sw-icon';

export interface Sticker { id: string; name: string; place: string; icon: IconName; scan: 'team' | 'all'; last: string; reports: number; blocked: number; token: string }
export function stickers(set: string): Sticker[] {
  if (set === 'empty') return [];
  const hard = set === 'worst';
  const s = (id: string, name: string, place: string, icon: IconName, scan: Sticker['scan'], last: string, reports = 0, blocked = 0): Sticker => ({ id, name, place, icon, scan, last, reports, blocked, token: `${id}Q7mZr2LkT9vXc4NbW8sHd3Fj`.padEnd(32, 'x').slice(0, 32) });
  return [
    s('a1', hard ? 'מעלית משא ומעלית שבת, אגף צפון, כניסה אחורית ליד מחסן הדיירים' : tr('מעלית 1'), hard ? 'Building A, northern wing, basement level 3, technical corridor 14' : tr('בניין א׳, לובי'), 'elevator', 'all', tr('היום 11:20'), hard ? 1284 : 1),
    s('a2', tr('מעלית 2'), tr('בניין א׳, קומה 3'), 'elevator', 'all', tr('היום 13:52'), 3, hard ? 212 : 0),
    s('g1', tr('שער החניון'), tr('כניסה מרחוב האלון'), 'doorOpen', 'all', tr('אתמול 18:05'), 2),
    s('c1', tr('ארון חשמל ראשי'), tr('מרתף, חדר חשמל'), 'bolt', 'team', tr('19.12 09:10')),
    s('w1', tr('חדר משאבות'), tr('מרתף'), 'drop', 'team', tr('היום 08:15')),
    s('n1', tr('גנרטור'), tr('חצר אחורית'), 'bolt', 'team', tr('17.12 10:00')),
    s('l1', tr('תאורת לובי'), tr('בניין ב׳, לובי'), 'light', 'all', '', 0),
    s('t1', tr('חדר אשפה'), tr('בניין ב׳, מרתף'), 'trash', 'all', tr('20.12 07:40'), 1),
    s('r1', tr('מזגן גג 3'), tr('בניין ב׳, גג'), 'fan', 'team', tr('12.12 12:30')),
    s('e3', tr('מעלית 3'), tr('בניין ב׳, לובי'), 'elevator', 'all', tr('21.12 20:12')),
    s('k1', tr('שער הולכי רגל'), tr('כניסה מרחוב הדקל'), 'doorOpen', 'all', ''),
  ];
}
