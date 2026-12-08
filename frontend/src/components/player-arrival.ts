import { tr } from '../i18n/msg/components';

/**
 * PLAYER-HA2612-2590 (owner decision 2, 08.12): the "how the video arrives" badge on the picture says it in PLAIN words ("קו ישיר · איכות
 * גבוהה"); the technical names (WebRTC, MSE, main / sub) appear only inside its explanation panel, an opaque panel opened by a click or a
 * tap (no hover hint). The camera wall shows the short form per tile; a phone tile only the coloured dot.
 *
 *   direct    the video plays over WebRTC (the fast direct line)                      green
 *   server    it plays over MSE through the add-on because that was chosen           amber
 *   switched  it plays over MSE because the direct line could not be used here        amber, with the reason
 *   still     no live video: a picture that refreshes every N seconds                  grey, with a countdown and a thin progress bar
 *   trying    not playing yet (connecting)                                             neutral
 */
export type ArrivalMode = 'direct' | 'server' | 'switched' | 'still' | 'trying';
export type ArrivalTone = 'ok' | 'warn' | 'still' | 'idle';
export type ArrivalWhy = 'network' | 'decode' | 'frozen' | '';
export type ArrivalAction = 'retry-direct' | 'refresh' | 'economy';

export interface ArrivalInput {
  status: string;
  transport: '' | 'webrtc' | 'mse';
  /** the player's viewer-facing transport choice (auto | webrtc | mse) */
  mode: string;
  /** a WebRTC attempt of this player failed or was skipped because the tab knows WebRTC is unreachable */
  directFailed: boolean;
  /** the tile shows a refreshing picture instead of live video */
  still: boolean;
}

export function arrivalMode(i: ArrivalInput): ArrivalMode {
  if (i.still) return 'still';
  if (i.status !== 'playing') return 'trying';
  if (i.transport === 'webrtc') return 'direct';
  return i.mode === 'auto' && i.directFailed ? 'switched' : 'server';
}

export function arrivalTone(m: ArrivalMode): ArrivalTone {
  return m === 'direct' ? 'ok' : m === 'server' || m === 'switched' ? 'warn' : m === 'still' ? 'still' : 'idle';
}

const quality = (profile: string) => (profile === 'main' ? tr('איכות גבוהה') : tr('איכות חסכונית'));

/** The badge's words: `full` on a camera's own screen, `short` on a wall tile. */
export function arrivalLabel(m: ArrivalMode, profile: string, form: 'full' | 'short'): string {
  if (m === 'direct') return form === 'short' ? tr('ישיר') : tr('קו ישיר · {q}', { q: quality(profile) });
  if (m === 'server') return form === 'short' ? tr('דרך השרת') : tr('דרך השרת · {q}', { q: quality(profile) });
  if (m === 'switched') return form === 'short' ? tr('עבר לחלופה') : tr('עבר לערוץ הרגיל');
  if (m === 'still') return tr('תמונה מתרעננת');
  return tr('מתחבר…');
}

/** "in 7 s" beside a refreshing picture's badge. */
export const stillCountdown = (seconds: number): string => tr('עוד {n} שנ׳', { n: Math.max(0, Math.round(seconds)) });

export interface ArrivalFacts {
  mode: ArrivalMode;
  tone: ArrivalTone;
  heading: string;
  lead: string;
  /** the words on the last leg of the route drawing (camera → the system → this screen) */
  link: string;
  quality: string;
  delay: string;
  /** the technical name (WebRTC / MSE / stills), shown only here */
  method: string;
  why: string;
  actions: { action: ArrivalAction; label: string; primary: boolean }[];
}

/** The explanation panel's content. `profile` main | sub; `stillSeconds` the refresh period of a still; `canEconomy` the screen can
 * switch this camera to the economy stream (the camera's own screen). */
export function arrivalFacts(m: ArrivalMode, o: { profile: string; why?: ArrivalWhy; stillSeconds?: number; mode?: string; canEconomy?: boolean }): ArrivalFacts {
  const tech = o.profile === 'main' ? 'main' : 'sub';
  const q = o.profile === 'main' ? tr('גבוהה (הזרם הראשי)') : tr('חסכונית (הזרם המשני)');
  const base = { mode: m, tone: arrivalTone(m), heading: tr('איך הווידאו מגיע'), why: '', actions: [] as ArrivalFacts['actions'] };
  if (m === 'direct') {
    return { ...base, lead: tr('הווידאו מגיע בקו ישיר ומהיר, ישירות משרת הווידאו למסך הזה.'), link: tr('קו ישיר'), quality: q, delay: tr('פחות משנייה'), method: `WebRTC · ${tech}` };
  }
  if (m === 'server' || m === 'switched') {
    const switched = m === 'switched';
    const why = o.why === 'network' ? tr('למה: הקו הישיר לא נפתח ברשת הזו.') : o.why === 'decode' ? tr('למה: הקו הישיר נפתח, אבל הדפדפן לא הצליח להציג ממנו תמונה.') : o.why === 'frozen' ? tr('למה: הווידאו בקו הישיר נעצר שוב ושוב.') : '';
    const actions: ArrivalFacts['actions'] = [];
    if (switched && (o.mode ?? 'auto') === 'auto') actions.push({ action: 'retry-direct', label: tr('נסה שוב קו ישיר'), primary: true });
    if (switched && o.canEconomy && o.profile === 'main') actions.push({ action: 'economy', label: tr('עבור לאיכות חסכונית'), primary: false });
    return {
      ...base,
      lead: switched ? tr('הנגן ניסה קו ישיר, לא הצליח, ועבר לבד לערוץ הרגיל של המערכת.') : tr('הווידאו עובר בערוץ הרגיל של המערכת. יציב, עם עיכוב קל.'),
      link: tr('ערוץ רגיל'),
      quality: q,
      delay: tr('שנייה עד שתיים'),
      method: `MSE · ${tech}`,
      why: switched ? why : '',
      actions,
    };
  }
  if (m === 'still') {
    const n = Math.max(1, Math.round(o.stillSeconds ?? 10));
    return {
      ...base,
      lead: tr('למצלמה הזו אין כרגע וידאו חי, ולכן מוצגת תמונה שמתעדכנת כל {n} שניות. הווידאו החי יופיע כאן מעצמו כשיהיה זמין.', { n }),
      link: tr('תמונות'),
      quality: tr('תמונה בודדת'),
      delay: tr('תמונה כל {n} שניות', { n }),
      method: tr('תמונות'),
      actions: [{ action: 'refresh', label: tr('רענן עכשיו'), primary: true }],
    };
  }
  return { ...base, lead: tr('הנגן מתחבר לשרת הווידאו. התווית תתעדכן כשהווידאו יתחיל.'), link: '…', quality: q, delay: '—', method: '—' };
}
