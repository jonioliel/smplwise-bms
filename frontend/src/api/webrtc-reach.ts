/**
 * WEBRTC-REACH-2590: "WebRTC מחוץ לאתר" - can a viewer outside the site network reach the video service over WebRTC?
 * (Settings › וידאו ומדיה › שירות וידאו, administrators, local sessions only.)
 *
 * `GET /api/v1/system/video-services/webrtc-reach[?fresh=true]` (smplwise_vms/backend/smplwise/services/webrtc_reach.py): the classes
 * of the candidates go2rtc advertised in recent live sessions and in its configuration (read only), the players' recent fallbacks to
 * MSE because ICE never connected, the verdict and the next steps. The answer never carries an address - only classes, counts and the
 * WebRTC port. The texts below are pure (unit-tested in Node: tests/unit-webrtc-reach-2590.spec.ts).
 */
import { get } from './client';
import type { VideoServicesRoutes } from './generated/wire-video-services';
import type { WireFit, WireFits } from './wire-fit';
import { tr } from '../i18n/msg/api-video';

type ReachVerdict = 'outside_relay' | 'outside_ok' | 'outside_failing' | 'inside_only' | 'unknown';
type ReachStep = 'forward_port' | 'add_candidate' | 'turn_relay' | 'check_forward' | 'open_live_once';
/** REVIEW-2600B finding 4: misses reported by one viewer only - not enough to call the forward missing (the verdict stays `outside_ok`). */
type ReachNote = 'single_viewer_ice_timeout';
export type CandidateClass = 'private' | 'cgnat_vpn' | 'mdns' | 'relay' | 'public_fixed' | 'public_random';
type ConfigState = 'read' | 'no_file' | 'forbidden' | 'unreachable' | 'not_configured' | 'unknown';

export interface WebrtcReach {
  verdict: ReachVerdict;
  steps: ReachStep[];
  notes: ReachNote[];
  listen_port: number;
  configured_classes: CandidateClass[];
  turn: boolean;
  config: { state: ConfigState; webrtc_section: boolean; candidates: number; ice_servers: number };
  observed: {
    sessions: number;
    last_at: string | null;
    classes: Partial<Record<CandidateClass, number>>;
    ice_timeouts: { local: number; remote: number };
    /** how many different viewers reported those misses (both channels together) */
    ice_timeout_viewers: number;
    last_ice_timeout_at: { local: string | null; remote: string | null };
  };
}

/* RELEASE-2590-ALL (review FE2-14): what the settings section reads from this route, compared at compile time with the backend's answer
 * (./generated/wire-video-services.ts; api/wire-fit.ts). */
export type WireContract = WireFits<[WireFit<VideoServicesRoutes['GET /api/v1/system/video-services/webrtc-reach'], WebrtcReach>]>;

export const webrtcReach = (fresh = false): Promise<WebrtcReach> => get<WebrtcReach>(`system/video-services/webrtc-reach${fresh ? '?fresh=true' : ''}`);

/** The badge state of a verdict (components/sw-badge `StateKind`). */
export function verdictKind(v: ReachVerdict): 'live' | 'stale' | 'error' | 'neutral' {
  if (v === 'outside_ok' || v === 'outside_relay') return 'live';
  if (v === 'outside_failing') return 'error';
  if (v === 'inside_only') return 'stale';
  return 'neutral';
}

/** The short verdict on the badge. */
export function verdictLabel(v: ReachVerdict): string {
  switch (v) {
    case 'outside_relay':
      return tr('נגיש מבחוץ (דרך ממסר)');
    case 'outside_ok':
      return tr('נגיש מבחוץ');
    case 'outside_failing':
      return tr('מבחוץ לא מתחבר');
    case 'inside_only':
      return tr('רק בתוך רשת האתר');
    default:
      return tr('עוד לא ידוע');
  }
}

/** The verdict in one plain sentence. */
export function verdictText(r: WebrtcReach): string {
  const port = String(r.listen_port);
  switch (r.verdict) {
    case 'outside_relay':
      return tr('וידאו חי ב־WebRTC מגיע גם לצופים מחוץ לאתר דרך שרת ממסר (TURN), בלי הפניית שער בנתב.');
    case 'outside_ok':
      return tr('שירות הווידאו מפרסם כתובת ציבורית בשער {port}, כך ש־WebRTC אמור לעבוד גם מחוץ לאתר - בתנאי שהשער הזה מופנה בנתב.', { port });
    case 'outside_failing':
      return tr('שירות הווידאו מפרסם כתובת ציבורית בשער {port}, אבל צופים מחוץ לאתר לא הצליחו להתחבר ב־WebRTC ועברו ל־MSE. כנראה השער לא מופנה בנתב.', { port });
    case 'inside_only':
      return tr('WebRTC עובד רק בתוך רשת האתר. צופים מחוץ לאתר מקבלים את הווידאו ב־MSE - הוא עובד, עם השהיה מעט גדולה יותר.');
    default:
      return tr('עוד אין מספיק מידע. פתחו מצלמה אחת בשידור חי ובדקו שוב.');
  }
}

/** One next step in words. */
export function stepText(s: ReachStep, port: number): string {
  const p = String(port);
  switch (s) {
    case 'forward_port':
      return tr('להפנות בנתב את שער {port} (TCP וגם UDP) לשרת שעליו המערכת רצה.', { port: p });
    case 'add_candidate':
      return tr('להוסיף לתצורת go2rtc, בסעיף webrtc, את השורה candidates: [stun:{port}] - כך go2rtc מפרסם את הכתובת הציבורית בשער הקבוע.', { port: p });
    case 'turn_relay':
      return tr('או: להשתמש בשרת ממסר (TURN) - אז אין צורך בהפניית שער.');
    case 'check_forward':
      return tr('לוודא שבנתב שער {port} (TCP וגם UDP) מופנה לשרת שעליו המערכת רצה.', { port: p });
    default:
      return tr('לפתוח מצלמה בשידור חי ולבדוק שוב.');
  }
}

/** A candidate class in words (what kind of address, never the address). */
export function classLabel(c: CandidateClass, port: number): string {
  switch (c) {
    case 'private':
      return tr('כתובות ברשת המקומית');
    case 'cgnat_vpn':
      return tr('כתובות VPN או רשת ספק משותפת');
    case 'mdns':
      return tr('שמות מקומיים');
    case 'relay':
      return tr('שרת ממסר (TURN)');
    case 'public_fixed':
      return tr('כתובת ציבורית בשער {port}', { port: String(port) });
    default:
      return tr('כתובת ציבורית בשער אקראי (לא נגישה מבחוץ)');
  }
}

/** Which classes a viewer outside can use: a public address on the WebRTC port, or a relay. */
export function reachableOutside(c: CandidateClass): boolean {
  return c === 'public_fixed' || c === 'relay';
}

/** What Arx read of go2rtc's configuration, in one line. */
export function configText(r: WebrtcReach): string {
  switch (r.config.state) {
    case 'read':
      return r.config.webrtc_section
        ? tr('תצורת go2rtc נקראה (קריאה בלבד): {candidates} כתובות מוגדרות לפרסום, {servers} שרתי ICE.', { candidates: String(r.config.candidates), servers: String(r.config.ice_servers) })
        : tr('תצורת go2rtc נקראה (קריאה בלבד): אין בה סעיף webrtc - go2rtc מפרסם רק את הכתובות שהוא מוצא בעצמו.');
    case 'no_file':
      return tr('ל־go2rtc אין קובץ תצורה שאפשר לקרוא; הבדיקה נשענת על החיבורים האחרונים בלבד.');
    case 'forbidden':
      return tr('go2rtc סירב לקריאת התצורה; הבדיקה נשענת על החיבורים האחרונים בלבד.');
    case 'not_configured':
      return tr('כתובת שירות הווידאו לא הוגדרה.');
    default:
      return tr('לא ניתן היה לקרוא את תצורת go2rtc כרגע.');
  }
}

/** The players' recent fallbacks to MSE because WebRTC never connected (the last 24 hours), or '' when there were none. When they all
 * came from one viewer the line says so: a single report does not turn the verdict (REVIEW-2600B finding 4). */
export function fallbackText(r: WebrtcReach): string {
  const { remote, local } = r.observed.ice_timeouts;
  if (!remote && !local) return '';
  const line = tr('ב־24 השעות האחרונות נגנים עברו ל־MSE כי WebRTC לא התחבר: {remote} פעמים בגישה מרחוק, {local} פעמים בממשק הרגיל.', { remote: String(remote), local: String(local) });
  if (!r.notes.includes('single_viewer_ice_timeout')) return line;
  return `${line} ${tr('הדיווח הגיע מצופה אחד בלבד - זה לא מספיק כדי לקבוע שהשער לא מופנה.')}`;
}
