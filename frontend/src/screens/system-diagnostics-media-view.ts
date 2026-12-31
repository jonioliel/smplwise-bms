/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › וידאו ומדיה - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-media.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import { sa } from '../i18n/search-access';
import { parseSearchRoles, searchModeOf } from '../api/search-access';
import { isApi, nvrLess } from '../api/session';
import { streamStateLabel, syncFailedText, syncStreams, type ProductSettings } from '../api/media';
import { TRANSPORT_DEFAULT, transportLabel } from '../api/prefs';
import { normalizePolicy, type H265Policy } from '../api/h265-support';
import { webrtcAnswerMs } from '../api/video-policy'; // NMC-VIDEO-2632: the answer-wait setting, read like the player reads it
import { describeError } from '../api/client';
import { fmtTime } from '../api/ha-bridge';
import { NOTICE_AFTER_CHOICES, noticeAfterLabel, noticeAfterValue } from '../api/video-services';
import { runSkinsTest } from '../api/skins';
import { tr } from '../i18n/msg/system-a';
import { confirmDialog } from '../components/confirm-dialog';
import { OWN_MODES, QUALITY_MODES, QUALITY_MODE_HINT, QUALITY_MODE_LABEL, modeFromWire, modeToWire, ownModeFromWire, type QualityWire } from '../map/quality-mode';
import { RUNG_HE } from '../map/quality-ladder';
import { saveOwnMode } from '../api/plan-quality';
import { WALL_PHONE_BAR_HINT, WALL_PHONE_BAR_LABEL, WALL_PHONE_BAR_OPTIONS, wallPhoneBarMode, type WallPhoneBarMode } from './wall-phone-bar';
import { KIOSK_ROTATE_STEPS_S, kioskRotateS, pageLiveCap, rotationFits, shortestRotateS, wallFillScreen } from './wall-paging';
import { effectiveLiveCap } from '../api/live-budget';
import { DENSITY_STEPS, eventMarkMinutes, flagSetting, wallModeOf, type WallMode } from './wall-layout';
import { SystemDiagnostics } from './system-diagnostics';

/** LIVE-H265-2341: הגדרות › וידאו ומדיה › "קידוד H.265 בדפדפן" (media.h265_policy). */
const H265_POLICY_OPTIONS: [H265Policy, string][] = [['auto', tr('אוטומטי — ברירת המחדל')], ['sub', tr('תמיד זרם משני')], ['transcode', tr('תמיד המרה')], ['off', tr('כבוי (הזרם כמו שהוא)')]];
/** CAM-H264-VERIFY-2361: הגדרות › וידאו ומדיה › "מצלמה שה־NVR מסרב לשנות" (nvr.batch_on_refusal) - owner 2026-11-02: skip is the default. */
const REFUSAL_OPTIONS: ['skip' | 'stop', string][] = [['skip', tr('לדלג ולהמשיך — ברירת המחדל')], ['stop', tr('לעצור את כל שינוי הקידוד')]];
/** H265-FIRST-2640 (owner 12.12): "המרות במקביל" - the default is 4 (was 2), the server's limit 16. */
const TRANSCODES_DEFAULT = 4;
const TRANSCODE_CHOICES = [0, 1, 2, 3, 4, 6, 8, 12, 16];
const WALL_MODE_OPTIONS: [WallMode, string][] = [['grid', tr('רשת (מומלץ)')], ['focus', tr('מוקד')], ['floors', tr('לפי קומות (חדר בקרה)')]];
/** CAMWALL-REDESIGN-2630: the wall's density keys; a count stored before them (e.g. 16) stays listed as itself (the wall shows the key above it) */
const wallCountSteps = (cur: number): number[] => (cur > 0 && !DENSITY_STEPS.includes(cur) ? [...DENSITY_STEPS, cur].sort((a, b) => a - b) : [...DENSITY_STEPS]);

/** H265-FIRST-2640: "H.265 במכשיר הזה" - what this browser decodes per transport (the player's own probe), the streams remembered
 * as not decoded here (review F1: per stream; the whole transport only after two cameras failed for sure) with the expiry, and the
 * reset (this browser's memory only: no permission, no request; every viewer also has "נסה H.265" on the camera itself). */
function renderH265Device(h: SystemDiagnostics) {
  const d = h.h265Device;
  if (!d) return nothing;
  const day = (ms: number) => {
    const t = new Date(ms);
    return `${String(t.getDate()).padStart(2, '0')}.${String(t.getMonth() + 1).padStart(2, '0')}`;
  };
  const state = (t: 'webrtc' | 'mse') => {
    const m = d.memory[t];
    if (!d.report[t].ok) return tr('לא מפענח');
    // H265-FIRST-2640 check 3 N5: the sizes that decoded here keep playing under the device-wide state - say so
    if (m?.deviceWide && m.stillPlays.length) return tr('לא מפענח, חוץ מזרמים שכבר פוענחו כאן ({sizes}) (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})', { sizes: m.stillPlays.slice(0, 3).join(', ') + (m.stillPlays.length > 3 ? ' …' : ''), until: day(m.until) });
    if (m?.deviceWide) return tr('לא מפענח (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})', { until: day(m.until) });
    if (m) return tr('מפענח; זרמים שלא פוענחו כאן: {n} (ייבדקו שוב ב־{until})', { n: m.shapes, until: day(m.until) });
    return tr('מפענח');
  };
  const ok = { webrtc: d.report.webrtc.ok && !d.memory.webrtc?.deviceWide, mse: d.report.mse.ok && !d.memory.mse?.deviceWide };
  const label = ok.webrtc && ok.mse ? tr('WebRTC ו־MSE') : ok.webrtc ? tr('WebRTC בלבד') : ok.mse ? tr('MSE בלבד') : tr('זרם חלופי');
  const remembered = !!(d.memory.webrtc || d.memory.mse);
  return html`<div class="row" data-h265-device data-h265-webrtc=${ok.webrtc ? 'yes' : 'no'} data-h265-mse=${ok.mse ? 'yes' : 'no'} data-h265-via=${`${d.report.webrtc.via},${d.report.mse.via}`}>
    <span class="lbl">${tr('H.265 במכשיר הזה')}<span class="muted" data-h265-device-line>${tr('WebRTC: {webrtc} · MSE: {mse}. נבדק בדפדפן הזה בלבד; מה שהמכשיר לא מפענח מוצג אוטומטית בזרם חלופי', { webrtc: state('webrtc'), mse: state('mse') })}</span></span>
    <span class="end"><sw-badge kind=${ok.webrtc || ok.mse ? 'live' : 'neutral'} label=${label}></sw-badge>${remembered ? html`<sw-button size="sm" variant="ghost" data-h265-reset @click=${() => h.resetH265Device()}>${tr('איפוס')}</sw-button>` : nothing}</span>
  </div>`;
}

function renderMedia(h: SystemDiagnostics) {
  const api = isApi();
  const dirty = Object.keys(h.draft).length > 0;
  const NVR = nvrLess(); // NVR-less mode: only the map, display and retention settings stay
  // CR-013: "ראשי" (the device overview) is the default start screen
  const starts = NVR ? [['devices', tr('ראשי (ברירת מחדל)')], ['explore', tr('מפת קומה')]] : [['devices', tr('ראשי (ברירת מחדל)')], ['explore', tr('מפת קומה')], ['live', tr('סקירה (לייב)')], ['wall', tr('כל המצלמות')], ['events', tr('מרכז אירועים')], ['playback', tr('הקלטות')]];
  return html`<div class="sections">
    ${NVR ? h.renderNvrLessNotice(tr('הגדרות הווידאו וההקלטות אינן בשימוש')) : nothing}
    <sw-card heading=${NVR ? tr('תצוגה ומפה') : tr('תעבורת וידאו')} subheading=${NVR ? tr('מסך הפתיחה, המפה והתלת-ממד') : tr('ברירת המחדל לכל הנגנים; כל נגן יכול לעקוף אותה לדפדפן הנוכחי')}>
      ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('תעבורה ברירת מחדל')}<span class="muted">${tr('אוטומטי (ברירת המחדל): WebRTC תחילה (השהיה נמוכה), ו־MSE רק כש־WebRTC אינו זמין · WebRTC בלבד: לעולם לא MSE · MSE בלבד: בחירה מכוונת ללקוח שאצלו WebRTC בלתי אפשרי (אין UDP ישיר ל־go2rtc: Ingress, Cloudflare, CGNAT)')}</span></span>
        <sw-field class="ctl"><select data-set-transport-default ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.transport_default', (e.target as HTMLSelectElement).value as ProductSettings['media.transport_default'])}>
          ${(['auto', 'webrtc', 'mse'] as const).map((t) => html`<option value=${t} ?selected=${(h.value('media.transport_default') ?? TRANSPORT_DEFAULT) === t}>${t === TRANSPORT_DEFAULT ? tr('{transportLabel} — ברירת המחדל', { transportLabel: transportLabel(t) }) : transportLabel(t)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('הודעות על אופן ההזרמה')}<span class="muted">${tr('הודעה על הנגן כשהווידאו עובר ב־MSE במקום WebRTC, ושורות ההסבר מתחת למצלמה. כבוי (ברירת מחדל): המסך נקי, והתג על הנגן ממשיך להראות מה מתנגן ומסביר בריחוף. הפעלה מתאימה למי שבודק בעיית תעבורה')}</span></span>
        <sw-field class="ctl"><select data-set-video-notices ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.video_notices', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="false" ?selected=${String(h.value('media.video_notices') ?? 'false') !== 'true'}>${tr('מוסתרות')}</option><option value="true" ?selected=${String(h.value('media.video_notices') ?? 'false') === 'true'}>${tr('מוצגות')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('קידוד H.265 בדפדפן')}<span class="muted">${tr('H.265 (וגם H.265+) מוצג כמו שהוא בכל מכשיר שמפענח אותו; הנגן בודק את המכשיר עצמו. ההגדרה קובעת מה יוצג במכשיר שלא מפענח: אוטומטי (ברירת מחדל): הזרם האחר של המצלמה כשהוא H.264, אחרת המרה ל־H.264 בשרת הווידאו, אחרת תמונה מתעדכנת או הודעה על האריח · תמיד זרם משני: רק הזרם האחר · תמיד המרה: רק המרה · כבוי: הזרם כמו שהוא. קידוד ה־NVR לא משתנה')}</span></span>
        <sw-field class="ctl"><select data-set-h265-policy ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.h265_policy', (e.target as HTMLSelectElement).value as H265Policy)}>
          ${H265_POLICY_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${normalizePolicy(h.value('media.h265_policy')) === v}>${l}</option>`)}
        </select></sw-field></div>
      ${renderH265Device(h)}
      <div class="row"><span class="lbl">${tr('המרות במקביל')}<span class="muted">${tr('כמה מצלמות שונות מומרות ל־H.264 בו־זמנית. ההמרה רצה בשרת הווידאו (go2rtc), לא ב־Arx, וכבדה על המעבד שלו. מעבר למכסה האריח מציג תמונה מתעדכנת עם הודעה. 0 = בלי המרה')}</span></span>
        <sw-field class="ctl"><select data-set-h265-transcodes ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.h265_max_transcodes', Number((e.target as HTMLSelectElement).value))}>
          ${TRANSCODE_CHOICES.map((n) => html`<option value=${n} ?selected=${Number(h.value('media.h265_max_transcodes') ?? TRANSCODES_DEFAULT) === n}>${n === TRANSCODES_DEFAULT ? tr('{n} — ברירת המחדל', { n }) : n === 0 ? tr('0 — בלי המרה') : n}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('האצת חומרה בהמרה')}<span class="muted">${tr('כבוי (ברירת מחדל): ההמרה ל־H.264 רצה במעבד של שרת הווידאו (go2rtc). אוטומטי: go2rtc בודק פעם אחת, כשהוא עולה, אם יש במחשב שלו מאיץ וידאו, ומשתמש בו. להפעיל רק אחרי בדיקה במחשב הזה: מאיצים שונים מוגבלים ברזולוציה או במספר ההמרות, ואם המאיץ נכשל באמצע אין חזרה אוטומטית למעבד. חל רק על ההמרות של Arx')}</span></span>
        <sw-field class="ctl"><select data-set-h265-hw ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.h265_transcode_hw', (e.target as HTMLSelectElement).value as 'auto' | 'off')}>
          <option value="off" ?selected=${h.value('media.h265_transcode_hw') !== 'auto'}>${tr('כבוי (במעבד) — ברירת המחדל')}</option><option value="auto" ?selected=${h.value('media.h265_transcode_hw') === 'auto'}>${tr('אוטומטי (מאיץ וידאו)')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מצלמה שה־NVR מסרב לשנות')}<span class="muted">${tr('בשינוי הקידוד במקליט לכמה מצלמות (למשל הכל ל־H.264). לדלג ולהמשיך (ברירת מחדל): המצלמה נשארת כמו שהיא, נרשמת בדוח הבדיקה, ושינוי הקידוד ממשיך · לעצור: שינוי הקידוד נעצר במצלמה הראשונה שנדחתה. אפשר לשנות גם לפני כל שינוי קידוד')}</span></span>
        <sw-field class="ctl"><select data-set-batch-refusal ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('nvr.batch_on_refusal', (e.target as HTMLSelectElement).value as 'skip' | 'stop')}>
          ${REFUSAL_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${(h.value('nvr.batch_on_refusal') === 'stop' ? 'stop' : 'skip') === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('פרופיל לקיר המצלמות')}<span class="muted">${tr('משני חוסך CPU ורוחב פס; ראשי לתצוגה בודדת. עמוד של יותר מ־16 אריחים מנגן תמיד משני')}</span></span>
        <sw-field class="ctl"><select ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.wall_profile', (e.target as HTMLSelectElement).value as 'sub' | 'main')}>
          <option value="sub" ?selected=${(h.value('media.wall_profile') ?? 'sub') === 'sub'}>${tr('משני')}</option><option value="main" ?selected=${h.value('media.wall_profile') === 'main'}>${tr('ראשי')}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fit-row><span class="lbl">${tr('מילוי האריח בקיר ובקיוסק')}<span class="muted">${tr('ממלא: התמונה מכסה את כל האריח והשוליים שלה נחתכים מעט (זרם משני של 4:3 לא משאיר פסים כהים). כל התמונה: בלי חיתוך, עם פסים כשצורת הזרם שונה מהאריח')}</span></span>
        <sw-field class="ctl"><select data-set-wall-fit ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.wall_fit', (e.target as HTMLSelectElement).value as 'cover' | 'contain')}>
          <option value="cover" ?selected=${h.value('media.wall_fit') !== 'contain'}>${tr('ממלא את האריח (מומלץ)')}</option><option value="contain" ?selected=${h.value('media.wall_fit') === 'contain'}>${tr('כל התמונה, עם פסים')}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fill-screen-row><span class="lbl">${tr('מילוי המסך באריחים')}<span class="muted">${tr('בקיר המצלמות במחשב ובטאבלט: כל אריח ממלא את התא שלו (מצורה של 4:3 ועד 21:9), ולא נשאר שטח ריק בצדי המסך; שולי התמונה נחתכים מעט. הצג את כל התמונה: אריחים של 16:9, עם שטח ריק בצדדים במסך רחב. הטלפון והקיוסק לא משתנים')}</span></span>
        <sw-field class="ctl"><select data-set-wall-fill-screen ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_fill_screen', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="true" ?selected=${wallFillScreen(h.value('ui.wall_fill_screen'))}>${tr('מילוי המסך באריחים (מומלץ)')}</option><option value="false" ?selected=${!wallFillScreen(h.value('ui.wall_fill_screen'))}>${tr('הצג את כל התמונה')}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-mse-row><span class="lbl">${tr('קיר: מעבר אוטומטי ל־MSE')}<span class="muted">${tr('גם כשנבחר WebRTC בלבד: אריח בקיר או בקיוסק שלא מקבל וידאו ב־WebRTC תוך כמה שניות עובר ל־MSE, והדפדפן זוכר זאת לעשר דקות (אין אריחים תקועים על "מתחבר"). במסך של מצלמה אחת הבחירה נשמרת כמו שהיא')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mse-fallback ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.wall_mse_fallback', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="true" ?selected=${String(h.value('media.wall_mse_fallback') ?? 'true') !== 'false'}>${tr('פעיל (מומלץ)')}</option><option value="false" ?selected=${String(h.value('media.wall_mse_fallback') ?? 'true') === 'false'}>${tr('כבוי')}</option>
        </select></sw-field></div>
      <div class="row" data-set-webrtc-answer-row><span class="lbl">${tr('המתנה לתשובת שרת הווידאו (WebRTC)')}<span class="muted">${tr('כמה שניות נגן ממתין שהשרת יתחיל את הזרם ויענה לפני שהוא עובר ל־MSE. זמן החיבור עצמו נספר רק אחרי התשובה. מומלץ: 10')}</span></span>
        <sw-field class="ctl"><select data-set-webrtc-answer ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.webrtc_answer_s', Number((e.target as HTMLSelectElement).value))}>
          ${[5, 8, 10, 15, 20, 30].map((n) => html`<option value=${n} ?selected=${webrtcAnswerMs(h.value('media.webrtc_answer_s')) === n * 1000}>${n === 10 ? tr('{n} שניות (מומלץ)', { n }) : tr('{n} שניות', { n })}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מצלמות בקיר כברירת מחדל')}<span class="muted">${tr('כל דפדפן זוכר את הבחירה האחרונה שלו; זו נקודת הפתיחה. לפי גודל המסך: 42 במסך גדול, 30 במחשב נייד ובטאבלט, 12 בטלפון. מעל מכסת הזרמים החיים האריחים מציגים תמונה מתרעננת')}</span></span>
        <sw-field class="ctl"><select data-set-wall-count ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_count', Number((e.target as HTMLSelectElement).value))}>
          <option value="0" ?selected=${Number(h.value('ui.wall_count') ?? 0) === 0}>${tr('לפי גודל המסך (מומלץ)')}</option>
          ${wallCountSteps(Number(h.value('ui.wall_count') ?? 0)).map((n) => html`<option value=${n} ?selected=${Number(h.value('ui.wall_count') ?? 0) === n}>${n}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-mode-row><span class="lbl">${tr('מצב הקיר בפתיחה')}<span class="muted">${tr('רשת: הקיר הרגיל. מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד. לפי קומות: קיר לחדר בקרה, האריחים בפס לכל קומה. כל מכשיר זוכר את המצב שבחר בתפריט "עוד" של הקיר')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mode ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_mode', wallModeOf((e.target as HTMLSelectElement).value))}>
          ${WALL_MODE_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${wallModeOf(h.value('ui.wall_mode')) === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-tree-row><span class="lbl">${tr('עץ האזורים בצד הקיר')}<span class="muted">${tr('במסך רחב (1600 פיקסלים ומעלה) עץ הקומות והמקליטים פתוח בצד הקיר, וכל מכשיר יכול לקפל אותו. במחשב נייד ובטלפון יש תמיד רשימה נפתחת. כבוי: רק הרשימה הנפתחת')}</span></span>
        <sw-field class="ctl"><select data-set-wall-tree ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_tree', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="true" ?selected=${flagSetting(h.value('ui.wall_tree'), true)}>${tr('פתוח במסך רחב (מומלץ)')}</option><option value="false" ?selected=${!flagSetting(h.value('ui.wall_tree'), true)}>${tr('רק רשימה נפתחת')}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-marks-row><span class="lbl">${tr('סימון אירועים על אריחי הקיר')}<span class="muted">${tr('אירוע של מצלמה (תנועה, חציית קו, אדם, רכב) מסמן את האריח שלה במסגרת כתומה ובתגית קטנה למשך הזמן הזה. תלוי באירועים שהמקליטים שולחים')}</span></span>
        <sw-field class="ctl"><select data-set-wall-marks ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_event_marks', Number((e.target as HTMLSelectElement).value))}>
          ${[0, 5, 15, 30, 60].map((n) => html`<option value=${n} ?selected=${eventMarkMinutes(h.value('ui.wall_event_marks')) === n}>${n === 0 ? tr('בלי סימון') : n === 15 ? tr('{n} דקות (מומלץ)', { n }) : tr('{n} דקות', { n })}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-arrival-row><span class="lbl">${tr('סמל "איך הווידאו מגיע" באריחי הקיר')}<span class="muted">${tr('רק כשיש בעיה: האריח מציג את הסמל רק כשהווידאו לא מגיע בדרך הרגילה (תמונה מתרעננת, מעבר דרך השרת). תמיד: בכל אריח, כמו קודם')}</span></span>
        <sw-field class="ctl"><select data-set-wall-arrival ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_arrival_badge', (e.target as HTMLSelectElement).value === 'always' ? 'always' : 'issue')}>
          <option value="issue" ?selected=${h.value('ui.wall_arrival_badge') !== 'always'}>${tr('רק כשיש בעיה (מומלץ)')}</option><option value="always" ?selected=${h.value('ui.wall_arrival_badge') === 'always'}>${tr('תמיד')}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-layout-max-row><span class="lbl">${tr('מקסימום אריחים בעמוד של הקיר')}<span class="muted">${tr('כשיש יותר מצלמות, הקיר מתחלק לעמודים (חיצים, החלקה, מקשי המקלדת) - גם בבחירה "הכול". וידאו חי לפי מכסת הזרמים, ושאר האריחים תמונה מתרעננת. מומלץ: 100')}</span></span>
        <sw-field class="ctl"><select data-set-wall-layout-max ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_layout_max', Number((e.target as HTMLSelectElement).value))}>
          ${[16, 20, 25, 30, 32, 40, 42, 48, 56, 64, 80, 100].map((n) => html`<option value=${n} ?selected=${Number(h.value('ui.wall_layout_max') ?? 100) === n}>${n === 100 ? tr('{n} (מומלץ)', { n }) : n}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-live-page-row><span class="lbl">${tr('וידאו חי בעמוד')}<span class="muted">${tr('כמה אריחים בעמוד אחד של הקיר או הקיוסק מנגנים וידאו חי; שאר האריחים מציגים תמונה שמתרעננת. ברירת המחדל: לפי המקסימום של ההתקנה כולה (למטה), שחל תמיד. מספר כאן מגביל עמוד אחד עוד יותר')}</span></span>
        <sw-field class="ctl"><select data-set-wall-live-page ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.wall_live_per_page', Number((e.target as HTMLSelectElement).value))}>
          ${[0, 4, 6, 8, 9, 12, 16, 20, 25, 32, 48, 56, 64].map((n) => html`<option value=${n} ?selected=${Number(h.value('media.wall_live_per_page') ?? 0) === n}>${n === 0 ? tr('לפי המקסימום של ההתקנה (מומלץ)') : n}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-stills-row><span class="lbl">${tr('עמוד גדול: תמונות בלבד')}<span class="muted">${tr('עמוד שיש בו יותר אריחים מהמספר הזה מציג רק תמונות מתרעננות, בלי וידאו חי (לחיצה על אריח פותחת את המצלמה). מומלץ: אף פעם - כל עמוד מנגן וידאו חי לפי המכסה')}</span></span>
        <sw-field class="ctl"><select data-set-wall-stills-above ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.wall_stills_above', Number((e.target as HTMLSelectElement).value))}>
          ${[0, 16, 25, 32, 36, 48, 56, 64, 80].map((n) => html`<option value=${n} ?selected=${Number(h.value('media.wall_stills_above') ?? 0) === n}>${n === 0 ? tr('אף פעם (מומלץ)') : tr('מעל {n}', { n })}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('פריסת קיוסק כברירת מחדל')}<span class="muted">${tr('עמודות × שורות בעמוד; קישור קיוסק עם cols/rows גובר')}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-layout ?disabled=${!api || !h.canEdit} @change=${(e: Event) => { const [c, r] = (e.target as HTMLSelectElement).value.split('x').map(Number); h.set('ui.kiosk_cols', c); h.set('ui.kiosk_rows', r); }}>
          ${[[2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [7, 5], [8, 5], [8, 6]].map(([c, r]) => html`<option value=${`${c}x${r}`} ?selected=${Number(h.value('ui.kiosk_cols') ?? 3) === c && Number(h.value('ui.kiosk_rows') ?? 2) === r}>${tr('{c}×{r} · {v} מצלמות', { c, r, v: c * r })}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-kiosk-rotate-row><span class="lbl">${tr('החלפת עמוד אוטומטית בקיוסק')}<span class="muted">${tr('כמה שניות כל עמוד מוצג לפני הבא, כשקישור הקיוסק לא קובע זאת. מומלץ: 20 למסך שאיש אינו מפעיל, בלי החלפה לעמדה מאוישת')}</span>${kioskRotateHint(h)}</span>
        <sw-field class="ctl"><select data-set-kiosk-rotate ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.kiosk_rotate_s', Number((e.target as HTMLSelectElement).value))}>
          ${[0, ...KIOSK_ROTATE_STEPS_S].map((n) => html`<option value=${n} ?selected=${Number(h.value('ui.kiosk_rotate_s') ?? 0) === n}>${n === 0 ? tr('בלי החלפה') : n === 20 ? tr('{n} שניות (מומלץ למסך לא מאויש)', { n }) : tr('{n} שניות', { n })}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-phone-bar-row><span class="lbl">${WALL_PHONE_BAR_LABEL}<span class="muted">${WALL_PHONE_BAR_HINT}</span></span>
        <sw-field class="ctl"><select data-set-wall-phone-bar ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wall_phone_bar', wallPhoneBarMode((e.target as HTMLSelectElement).value))}>
          ${WALL_PHONE_BAR_OPTIONS.map(([v, l]) => html`<option value=${v} ?selected=${wallPhoneBarMode(h.value('ui.wall_phone_bar')) === (v as WallPhoneBarMode)}>${l}</option>`)}
        </select></sw-field></div>`}
      <div class="row"><span class="lbl">${tr('מסך פתיחה')}<span class="muted">${tr('המסך שהמערכת נפתחת עליו כשהכתובת לא מציינת מסך (ריענון של הכתובת הראשית)')}</span></span>
        <sw-field class="ctl"><select data-set-start-route ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.start_route', (e.target as HTMLSelectElement).value)}>
          ${starts.map(([v, l]) => html`<option value=${v} ?selected=${String(h.value('ui.start_route') ?? 'devices') === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('הסתרת המפה')}<span class="muted">${tr('מסיר את אזור המפה מהניווט לכל המשתמשים; למשתמש בודד: תפקיד בלי ההרשאה map.read')}</span></span>
        <sw-field class="ctl"><select data-set-hide-map ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.hide_map', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('ui.hide_map') ?? 'false') !== 'true'}>${tr('מוצגת')}</option><option value="true" ?selected=${String(h.value('ui.hide_map') ?? 'false') === 'true'}>${tr('מוסתרת')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('גודל תצוגת WisKey')}<span class="muted">${tr('רגיל: ממלא את אזור התוכן. מותאם: WisKey מוצג בגודל וירטואלי גדול יותר ומוקטן, כך שנכנסים בו יותר כרטיסים ואריחים. מסך מלא: מכסה את כל החלון (יציאה: כפתור קטן בפינה, Esc או חזרה)')}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-size ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wiskey_size', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_size'])}>
          ${([['normal', tr('רגיל')], ['fit', tr('מותאם')], ['full', tr('מסך מלא')]] as const).map(([v, l]) => html`<option value=${v} ?selected=${(h.value('ui.wiskey_size') ?? 'normal') === v}>${l}</option>`)}
        </select></sw-field></div>
      ${(h.value('ui.wiskey_size') ?? 'normal') === 'fit'
        ? html`<div class="row"><span class="lbl">${tr('קנה מידה במצב מותאם')}<span class="muted">${tr('100% זהה לרגיל; ככל שהמספר נמוך יותר WisKey מציג יותר, בכתב קטן יותר')}</span></span>
            <sw-field class="ctl"><select data-set-wiskey-scale ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wiskey_scale', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_scale'])}>
              ${(['100', '90', '80', '70'] as const).map((v) => html`<option value=${v} ?selected=${String(h.value('ui.wiskey_scale') ?? '90') === v}>${v}%</option>`)}
            </select></sw-field></div>`
        : nothing}
      <div class="row"><span class="lbl">${tr('מספר כרטיסים בסקירת WisKey')}<span class="muted">${tr('נקודת הפתיחה בכל טעינה; משתמש יכול לבחור אחרת בחשבון שלו. שינוי בתוך WisKey אינו נשמר. אוטומטי: WisKey מחליט לפי הגודל הפנוי')}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-density ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wiskey_density', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_density'])}>
          ${(['auto', '4', '6', '8', '9', '12'] as const).map((v) => html`<option value=${v} ?selected=${String(h.value('ui.wiskey_density') ?? 'auto') === v}>${v === 'auto' ? tr('אוטומטי') : v}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מספר מצלמות בקיר WisKey')}<span class="muted">${tr('נקודת הפתיחה של קיר המצלמות; משתמש יכול לבחור אחרת בחשבון שלו. ברירת מחדל: 4 (12 דורש מספיק מצלמות פעילות ורוחב פס)')}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-wall ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.wiskey_wall', (e.target as HTMLSelectElement).value as ProductSettings['ui.wiskey_wall'])}>
          ${(['auto', '4', '9', '12'] as const).map((v) => html`<option value=${v} ?selected=${String(h.value('ui.wiskey_wall') ?? 'auto') === v}>${v === 'auto' ? tr('ברירת מחדל') : v}</option>`)}
        </select></sw-field></div>
      ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('HA recorder כמקור משני להיסטוריה')}<span class="muted">${tr('במפה ההיסטורית: כשההיסטוריה המקומית לא יודעת מצב של ישות, הוא נקרא מה־recorder של Home Assistant ומסומן כמקור משני')}</span></span>
        <sw-field class="ctl"><select data-set-ha-secondary ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('history.ha_secondary', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('history.ha_secondary') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(h.value('history.ha_secondary') ?? 'false') === 'true'}>${tr('פעיל')}</option>
        </select></sw-field></div>`}
      ${NVR ? nothing : html`<div class="row" data-set-timescrub-row><span class="lbl">${tr('ציר זמן במפה ההיסטורית')}<span class="muted">${tr('שכבות, ניגון תקופה ופסי שינויים לכל שכבה במפה ההיסטורית')}</span></span>
        <sw-field class="ctl"><select data-set-timescrub ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('history.timescrub', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('history.timescrub') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(h.value('history.timescrub') ?? 'false') === 'true'}>${tr('פעיל')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('טווח ניגון מרבי (ימים)')}<span class="muted">${tr('החלון הארוך ביותר שבקשת ניגון אחת יכולה לכסות')}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-range-max-days ?disabled=${!api || !h.canEdit} .value=${String(h.value('history.range_max_days') ?? 7)} @change=${(e: Event) => h.set('history.range_max_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('נוכחות בהיסטוריה - ימי שמירה')}<span class="muted">${tr('מצבי חיישני תנועה ונוכחות ישנים יותר נמחקים מההיסטוריה המקומית')}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-presence-retention ?disabled=${!api || !h.canEdit} .value=${String(h.value('history.presence_retention_days') ?? 7)} @change=${(e: Event) => h.set('history.presence_retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${tr('מידות לפני כיול')}<span class="muted">${tr('בעורך התוכנית, כשגרסת התוכנית עדיין לא כוילה: להציג אורכים ושטחים משוערים עם ≈, או להסתיר מטרים עד הכיול')}</span></span>
        <sw-field class="ctl"><select data-set-plan-estimates ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('plan.estimates', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="true" ?selected=${String(h.value('plan.estimates') ?? 'true') !== 'false'}>${tr('משוערות עם ≈')}</option><option value="false" ?selected=${String(h.value('plan.estimates') ?? 'true') === 'false'}>${tr('מוסתרות עד כיול')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מפלסים בפתיחת מפה')}<span class="muted">${tr('המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים')}</span></span>
        <sw-field class="ctl"><select data-set-plan-levels ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('plan.levels', (e.target as HTMLSelectElement).value as 'all' | 'default')}>
          <option value="all" ?selected=${String(h.value('plan.levels') ?? 'all') !== 'default'}>${tr('כל המפלסים יחד')}</option><option value="default" ?selected=${String(h.value('plan.levels') ?? 'all') === 'default'}>${tr('מפלס ברירת המחדל של הקומה')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מצב תצוגה ברירת מחדל')}<span class="muted">${tr('מצב התלת-ממד במפה לכל המשתמשים. רק במצב אוטומטי התצוגה יורדת לבד לסכמטי; בחירה ידנית נשארת')}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('plan.quality', (e.target as HTMLSelectElement).value as QualityWire)}>
          ${QUALITY_MODES.map((m) => html`<option value=${modeToWire(m)} ?selected=${(modeFromWire(h.value('plan.quality')) ?? 'auto') === m}>${QUALITY_MODE_LABEL[m]} — ${QUALITY_MODE_HINT[m]}</option>`)}
        </select></sw-field></div>
      <div class="row" data-plan-quality-own-row><span class="lbl">${tr('מצב התצוגה שלי')}<span class="muted">${tr('גובר על ברירת המחדל, רק עבורך; גם הבחירה בסרגל התלת-ממד נשמרת כאן')}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality-own ?disabled=${h.ownQuality === undefined} @change=${(e: Event) => void saveOwnQuality(h, (e.target as HTMLSelectElement).value)}>
          <option value="" ?selected=${!h.ownQuality}>${tr('לפי ברירת המחדל')}</option>
          ${OWN_MODES.map((m) => html`<option value=${m} ?selected=${h.ownQuality === m}>${RUNG_HE[m]}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('דעיכת סימון תנועה במפה')}<span class="muted">${tr('חדר שזוהתה בו תנועה נצבע בכחול; הצבע דוהה במשך הזמן הזה אחרי שהתנועה פסקה (כבוי: רק בזמן התנועה)')}</span></span>
        <sw-field class="ctl"><select data-set-plan-presence-fade ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('plan.presence_fade', (e.target as HTMLSelectElement).value)}>
          ${[['off', tr('כבוי — רק בזמן תנועה')], ['1', tr('דקה')], ['2', tr('2 דקות')], ['3', tr('3 דקות')], ['5', tr('5 דקות')], ['10', tr('10 דקות')], ['15', tr('15 דקות')], ['30', tr('30 דקות')], ['60', tr('שעה')]].map(([v, l]) => html`<option value=${v} ?selected=${String(h.value('plan.presence_fade') ?? '3') === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-stills-row><span class="lbl">${tr('מסך קיר — תצוגת התוכנית')}<span class="muted">${tr('מסך קיר מציג תלת־ממד חי; תמונות מוכנות חוסכות חום וסוללה. קומה בלי תמונות מוכנות נשארת בתלת־ממד חי')}</span></span>
        <sw-field class="ctl"><select data-set-wall-display ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setView({ wall_display: (e.target as HTMLSelectElement).value as 'live' | 'stills' })}>
          <option value="live" ?selected=${h.viewValue('wall_display', 'live') !== 'stills'}>${tr('תלת־ממד חי')}</option><option value="stills" ?selected=${h.viewValue('wall_display', 'live') === 'stills'}>${tr('תמונות מוכנות')}</option>
        </select></sw-field></div>
      <div class="row" data-set-kiosk-idle-row><span class="lbl">${tr('מסך קיר — מעבר לתמונה מוכנה')}<span class="muted">${tr('אחרי הזמן הזה בלי נגיעה ובלי שינוי בתוכנית, מסך קיר עובר לתמונה המוכנה ומפסיק לצייר פריימים; נגיעה או שינוי מחזירים את התלת־ממד. כל מסך קיר יכול לקבוע זאת בעצמו (הגדרות ‹ מסכי קיר)')}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-idle ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setView({ kiosk_idle_s: Number((e.target as HTMLSelectElement).value) as 0 | 10 | 30 | 120 | 600 })}>
          ${([[0, tr('לעולם לא')], [10, tr('10 שניות')], [30, tr('30 שניות')], [120, tr('2 דקות')], [600, tr('10 דקות')]] as const).map(([v, l]) => html`<option value=${v} ?selected=${h.viewValue('kiosk_idle_s', 30) === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('תמונות מוכנות — סגנונות ושעות')}<span class="muted">${tr('מה „הכן תמונות ותאורה” מצייר לכל קומה: יותר סגנונות ושעות = יותר תמונות ואחסון')}</span></span>
        <sw-field class="ctl"><select data-set-bake-styles ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ styles: (e.target as HTMLSelectElement).value.split(',') as ('light' | 'dark')[] })}>
          ${[['light,dark', tr('שני הסגנונות')], ['light', tr('אדריכלי בהיר')], ['dark', tr('תאום דיגיטלי כהה')]].map(([v, l]) => html`<option value=${v} ?selected=${h.bakeValue('styles', ['light', 'dark']).join(',') === v}>${l}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-bands ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ bands: (e.target as HTMLSelectElement).value.split(',') as ('day' | 'sunset' | 'night')[] })}>
          ${[['day,sunset,night', tr('יום, שקיעה ולילה')], ['day,night', tr('יום ולילה')], ['day', tr('יום בלבד')]].map(([v, l]) => html`<option value=${v} ?selected=${h.bakeValue('bands', ['day', 'sunset', 'night']).join(',') === v}>${l}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('תמונות מוכנות — הפעלה ומבטים')}<span class="muted">${tr('ידני: העורך לוחץ „הכן תמונות ותאורה”. אוטומטי: ההכנה מתחילה לבד כשעורך פותח קומה שתמונותיה חסרות או אינן מעודכנות (בדפדפן שלו)')}</span></span>
        <sw-field class="ctl"><select data-set-bake-trigger ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ bake_trigger: (e.target as HTMLSelectElement).value as 'manual' | 'auto' })}>
          <option value="manual" ?selected=${h.bakeValue('bake_trigger', 'manual') !== 'auto'}>${tr('ידני — בלחיצה')}</option><option value="auto" ?selected=${h.bakeValue('bake_trigger', 'manual') === 'auto'}>${tr('אוטומטי — בפתיחת קומה')}</option>
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-views ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ bake_views: (e.target as HTMLSelectElement).value as 'iso' | 'iso_top' })}>
          <option value="iso" ?selected=${h.bakeValue('bake_views', 'iso') !== 'iso_top'}>${tr('מבט איזומטרי בלבד')}</option><option value="iso_top" ?selected=${h.bakeValue('bake_views', 'iso') === 'iso_top'}>${tr('איזומטרי ומבט מלמעלה')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('תמונות מוכנות — גודל ומפת תאורה')}<span class="muted">${tr('מפת התאורה מוסיפה הצללה רכה ואור מנורות לתצוגה הריאליסטית')}</span></span>
        <sw-field class="ctl"><select data-set-bake-size ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ size: (e.target as HTMLSelectElement).value })}>
          ${['1280x800', '1600x1000', '1920x1200'].map((v) => html`<option value=${v} ?selected=${h.bakeValue('size', '1600x1000') === v}>${v.replace('x', '×')}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-lightmap ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ lightmap: (e.target as HTMLSelectElement).value === 'true' })}>
          <option value="true" ?selected=${h.bakeValue('lightmap', true) !== false}>${tr('עם מפת תאורה')}</option><option value="false" ?selected=${h.bakeValue('lightmap', true) === false}>${tr('בלי מפת תאורה')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('אחסון לתמונות מוכנות')}<span class="muted">${tr('לכל קומה / לכל המערכת. כשנגמר המקום נמחקות קודם תמונות שאינן מעודכנות; תמונות מעודכנות לא נמחקות לבד')}</span></span>
        <sw-field class="ctl"><select data-set-bake-floor-cap ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ floor_cap_mb: Number((e.target as HTMLSelectElement).value) })}>
          ${[16, 32, 64, 128, 256].map((v) => html`<option value=${v} ?selected=${h.bakeValue('floor_cap_mb', 64) === v}>${tr('{v} MB לקומה', { v })}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-total-cap ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.setBakes({ total_cap_mb: Number((e.target as HTMLSelectElement).value) })}>
          ${[128, 256, 512, 1024, 2048].map((v) => html`<option value=${v} ?selected=${h.bakeValue('total_cap_mb', 512) === v}>${tr('{v} בסך הכול', { v: v >= 1024 ? `${v / 1024} GB` : `${v} MB` })}</option>`)}
        </select></sw-field></div>
      ${api && h.canEdit ? renderSiteLocation(h, api) : nothing}
      <div class="row" data-global-search-row><span class="lbl">${sa('label')}<span class="muted">${sa('hint')}</span></span>
        <sw-search-access .mode=${searchModeOf(h.value('ui.global_search'))} .roles=${String(h.value('ui.global_search_roles') ?? '')} ?disabled=${!api || !h.canEdit}
          @sw-search-access-change=${(e: CustomEvent<{ mode: 'off' | 'admins' | 'roles' | 'all'; roles: string }>) => { h.set('ui.global_search', e.detail.mode); h.set('ui.global_search_roles', parseSearchRoles(e.detail.roles).join(',')); }}></sw-search-access></div>
      ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('הסתרת חיפוש AI')}<span class="muted">${tr('מסיר את הלשונית מהניווט; המסך עצמו נשאר זמין בכתובת')}</span></span>
        <sw-field class="ctl"><select data-set-hide-search ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.hide_search', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('ui.hide_search') ?? 'false') !== 'true'}>${tr('מוצג')}</option><option value="true" ?selected=${String(h.value('ui.hide_search') ?? 'false') === 'true'}>${tr('מוסתר')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('תמונת מצב באבטחה')}<span class="muted">${tr('העמוד הראשון בלייב; כשהוא מוסתר, לייב נפתח על כל המצלמות והכתובת הישנה מפנה אליהן')}</span></span>
        <sw-field class="ctl"><select data-set-security-snapshot ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.security_snapshot', (e.target as HTMLSelectElement).value)}>
          <option value="true" ?selected=${String(h.value('ui.security_snapshot') ?? 'true') !== 'false'}>${tr('מוצגת')}</option><option value="false" ?selected=${String(h.value('ui.security_snapshot') ?? 'true') === 'false'}>${tr('מוסתרת')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('מקסימום זרמים חיים במקביל')}<span class="muted">${tr('לכל ההתקנה יחד - כל המסכים וכל המשתמשים. מגן על המקליטים ועל שרת הווידאו; מעבר למכסה מוצג צילום מתרענן. מומלץ: 16 לכל מסך קיר שפתוח בו־זמנית ועוד כ־10% מרווח לצפייה במצלמה בודדת ולהשמעה (למשל 36 לשני מסכים), בגבול מה שהמקליטים מחזיקים')}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-live-max-sessions ?disabled=${!api || !h.canEdit} .value=${String(h.value('media.max_live_sessions') ?? 16)} @change=${(e: Event) => h.set('media.max_live_sessions', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      ${h.liveCapWarning('media.max_live_sessions') ? html`<div class="err" data-live-warning style="margin-block-start:-4px">${h.liveCapWarning('media.max_live_sessions')}</div>` : nothing}
      <div class="row"><span class="lbl">${tr('רעננות צילום (שניות)')}<span class="muted">${tr('snapshot מה־NVR לאריחים; cache בשרת')}</span></span><sw-field class="ctl"><input type="number" min="5" max="3600" data-ltr ?disabled=${!api || !h.canEdit} .value=${String(h.value('snapshots.max_age_s') ?? 60)} @change=${(e: Event) => h.set('snapshots.max_age_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('סשני ניגון במקביל')}<span class="muted">${tr('כל ניגון = זרם playback אחד מה־NVR דרך go2rtc')}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-playback-max-sessions ?disabled=${!api || !h.canEdit} .value=${String(h.value('playback.max_sessions') ?? 4)} @change=${(e: Event) => h.set('playback.max_sessions', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      ${playbackWarning(h) ? html`<div class="err" data-playback-warning style="margin-block-start:-4px">${playbackWarning(h)}</div>` : nothing}
      <div class="row" data-set-cross-sync-row><span class="lbl">${tr('ניגון מסונכרן בין מקליטים (ניסיוני)')}<span class="muted">${tr('לא הוכח על שני מקליטים אמיתיים. כבוי: ניגון מסונכרן רק למצלמות של אותו NVR. פעיל: כל מצלמה מנוגנת לפי אזור הזמן וסטיית השעון של המקליט שלה')}</span></span>
        <sw-field class="ctl"><select data-set-cross-sync ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('playback.cross_recorder_sync', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('playback.cross_recorder_sync') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(h.value('playback.cross_recorder_sync') ?? 'false') === 'true'}>${tr('פעיל (ניסיוני)')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('פקיעת סשן ניגון ללא פעילות (שניות)')}<span class="muted">${tr('אחרי הזמן הזה הזרם נמחק מ־go2rtc אוטומטית')}</span></span><sw-field class="ctl"><input type="number" min="60" max="3600" data-ltr ?disabled=${!api || !h.canEdit} .value=${String(h.value('playback.lease_s') ?? 600)} @change=${(e: Event) => h.set('playback.lease_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row" data-set-stall-row><span class="lbl">${tr('זיהוי תקיעה בניגון (שניות)')}<span class="muted">${tr('ללא התקדמות בזמן הזה הנגן מציג "מתחבר מחדש" וממשיך מאותה נקודה')}</span></span><sw-field class="ctl"><input type="number" min="2" max="30" data-ltr data-set-stall-s ?disabled=${!api || !h.canEdit} .value=${String(h.value('playback.stall_s') ?? 5)} @change=${(e: Event) => h.set('playback.stall_s', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row" data-set-stall-attempts-row><span class="lbl">${tr('ניסיונות חיבור מחדש אוטומטיים')}<span class="muted">${tr('אחריהם: "הניגון נעצר" עם כפתור נסה שוב. 0 = בלי ניסיון אוטומטי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="5" data-ltr data-set-stall-attempts ?disabled=${!api || !h.canEdit} .value=${String(h.value('playback.auto_resume_attempts') ?? 3)} @change=${(e: Event) => h.set('playback.auto_resume_attempts', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('גודל ייצוא מקסימלי (MB)')}<span class="muted">${tr('לפי הנפח המשוער של קבצי ה־NVR בטווח')}</span></span><sw-field class="ctl"><input type="number" min="50" max="20480" data-ltr ?disabled=${!api || !h.canEdit} .value=${String(h.value('exports.max_mb') ?? 2048)} @change=${(e: Event) => h.set('exports.max_mb', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('שמירת קבצי ייצוא (ימים)')}<span class="muted">${tr('אחרי התקופה הקבצים נמחקים מ־/data/exports')}</span></span><sw-field class="ctl"><input type="number" min="1" max="365" data-ltr ?disabled=${!api || !h.canEdit} .value=${String(h.value('exports.retention_days') ?? 7)} @change=${(e: Event) => h.set('exports.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${tr('שמירת אירועים (ימים)')}<span class="muted">${tr('אירועים ישנים יותר נמחקים מהמאגר המקומי')}</span></span><sw-field class="ctl"><input type="number" min="1" max="3650" data-ltr data-set-events-retention ?disabled=${!api || !h.canEdit} .value=${String(h.value('events.retention_days') ?? 30)} @change=${(e: Event) => h.set('events.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('שמירת היסטוריית פעילות (ימים)')}<span class="muted">${tr('מי הדליק, כיבה או שינה התקן; שורות ישנות יותר נמחקות')}</span></span><sw-field class="ctl"><input type="number" min="7" max="365" data-ltr data-set-activity-retention ?disabled=${!api || !h.canEdit} .value=${String(h.value('device_activity.retention_days') ?? 90)} @change=${(e: Event) => h.set('device_activity.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('שמירת אודיט (ימים)')}<span class="muted">${tr('מי עשה מה ומתי — כתיבות ל־NVR, שינויי הרשאות, ייצוא; שורות ישנות יותר נמחקות')}</span></span><sw-field class="ctl"><input type="number" min="30" max="3650" data-ltr data-set-audit-retention ?disabled=${!api || !h.canEdit} .value=${String(h.value('audit.retention_days') ?? 365)} @change=${(e: Event) => h.set('audit.retention_days', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      ${NVR ? nothing : html`<div class="row"><span class="lbl">${tr('גודל מרבי לחבילת ראיות (MB)')}<span class="muted">${tr('אימות וייבוא של חבילה מהתקנה אחרת; הקובץ נכתב לקובץ זמני ונמחק')}</span></span><sw-field class="ctl"><input type="number" min="16" max="4096" data-ltr data-set-import-max ?disabled=${!api || !h.canEdit} .value=${String(h.value('cases.import_max_mb') ?? 512)} @change=${(e: Event) => h.set('cases.import_max_mb', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${tr('אזור זמן של האתר וה־NVR')}<span class="muted">${tr('IANA · חיפוש והקלטות מתורגמים לשעון הקיר של ה־NVR לפי הכלל הזה (כולל שעון קיץ)')}</span></span><sw-field class="ctl"><input type="text" data-ltr ?disabled=${!api || !h.canEdit} .value=${String(h.value('time.zone') ?? 'Asia/Jerusalem')} @change=${(e: Event) => h.set('time.zone', (e.target as HTMLInputElement).value.trim())} /></sw-field></div>
      <div class="row" data-set-fast-network-row><span class="lbl">${tr('שרת: רכיב תקשורת מהיר')}<span class="muted">${tr('לולאת האירועים המהירה (uvloop) במקום הרגילה. מנתח ה־HTTP נשאר תמיד הרגיל. כבוי (ברירת המחדל) יציב יותר. השינוי חל אחרי הפעלה מחדש של התוסף')}</span></span>
        <sw-field class="ctl"><select data-set-fast-network ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('server.fast_network', (e.target as HTMLSelectElement).value)}>
          <option value="false" ?selected=${String(h.value('server.fast_network') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(h.value('server.fast_network') ?? 'false') === 'true'}>${tr('פעיל')}</option>
        </select></sw-field></div>
      <div class="row" data-set-video-notice-row><span class="lbl">${tr('התראה על שירות וידאו לא זמין')}<span class="muted">${tr('כמה זמן שירות הווידאו לא עונה לפני שמנהלי המערכת מקבלים התראה. הפסקה קצרה (הפעלה מחדש של השירות) לא שולחת התראה')}</span></span>
        <sw-field class="ctl"><select data-set-video-notice-after ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('media.video_notice_after_min', Number((e.target as HTMLSelectElement).value))}>
          ${NOTICE_AFTER_CHOICES.map((m) => html`<option value=${m} ?selected=${noticeAfterValue(h.value('media.video_notice_after_min')) === m}>${tr('אחרי {noticeAfterLabel}', { noticeAfterLabel: noticeAfterLabel(m) })}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-banner-warnings-row><span class="lbl">${tr('הצג אזהרות לא משביתות בראש המסך')}<span class="muted">${tr('כבוי (ברירת מחדל): רק תקלה משביתה (וידאו, הקלטות, מאגר או אחסון) מוצגת בפס האדום בראש המסך. אזהרה (כתום) - למשל מקליט שלא עונה לשאילתות בזמן שהווידאו עובד - מוצגת בבריאות המערכת, בפעמון ובנקודת המצב. פעיל: גם האזהרות מוצגות בפס, בכתום')}</span></span>
        <sw-field class="ctl"><select data-set-banner-warnings ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('health.banner_warnings', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
          <option value="false" ?selected=${String(h.value('health.banner_warnings') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" ?selected=${String(h.value('health.banner_warnings') ?? 'false') === 'true'}>${tr('פעיל')}</option>
        </select></sw-field></div>
      ${h.renderSaveRow({ tab: 'media', disabled: !dirty || h.busy || !api, onSave: () => h.save() })}
      ${!api ? html`<div class="muted">${tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>` : nothing}
    </sw-card>
    ${NVR ? nothing : html`<system-timeline-colors></system-timeline-colors>`}
    ${renderSkins(h)}
    <sw-card heading=${tr('שירות וידאו')} subheading=${tr('שירותי הווידאו שנמצאו בהתקנה, מצבם, ובאיזה מהם המערכת משתמשת')} data-video-services-card>
      ${!api || !h.canEdit
        ? html`<div class="muted">${api ? tr('נדרשת הרשאת מנהל מערכת.') : tr('נתוני הדגמה.')}</div>`
        : html`<sw-video-service-picker @video-service-changed=${() => h.loadMedia()}></sw-video-service-picker><sw-webrtc-reach></sw-webrtc-reach>`}
    </sw-card>
    <sw-card heading="go2rtc" subheading=${tr('זרמים של המוצר בשרת החיצוני (קריאה); זרמים זרים אינם מוצגים ואינם משתנים')}>
      ${!api || !h.canEdit
        ? html`<div class="muted">${api ? tr('נדרשת הרשאת מנהל מערכת.') : tr('נתוני הדגמה.')}</div>`
        : html`<div class="row"><span class="lbl">${tr('שרת')}<span class="muted">${h.go2rtc ? tr('גרסה {v}', { v: String((h.go2rtc as { version?: string }).version ?? '?') }) : tr('לא נבדק')}</span></span><span class="end"><sw-button size="sm" icon="refresh" ?disabled=${h.busy} @click=${() => h.loadMedia()}>${tr('בדיקה')}</sw-button><sw-button size="sm" variant="primary" icon="link" ?disabled=${h.busy} @click=${() => sync(h)}>${tr('סנכרון זרמים')}</sw-button><sw-button size="sm" icon="refresh" data-sync-force ?disabled=${h.busy} title=${tr('כותב מחדש כל זרם בשרת הווידאו, גם אם נראה שלא השתנה. לשימוש אחרי שחזור או החלפה של שרת הווידאו')} @click=${() => sync(h, true)}>${tr('כתיבה מחדש של כל הזרמים')}</sw-button></span></div>
            ${h.streams === null ? nothing : h.streams.length ? h.streams.map((st) => { const l = streamStateLabel(st); return html`<div class="stream" data-stream-state=${l.state}><span>${st.name}</span><span>${l.text}</span></div>`; }) : html`<div class="muted">${tr('אין עדיין זרמים של המוצר — לחץ "סנכרון זרמים".')}</div>`}
            ${h.streams !== null ? html`<div class="muted" style="margin-block-start:6px">${tr('בשרת יש {foreign} זרמים זרים (אינטרקום, מצלמות אחרות); לא נגענו בשום זרם זר.', { foreign: h.foreign })}</div>` : nothing}`}
    </sw-card>
    ${api && h.canEdit
      ? html`<sw-card heading=${tr('זרמים חיים כרגע')} subheading=${tr('sessions דרך ה־relay של ה־Add-on')}>
          ${h.sessions.length ? h.sessions.map((x) => html`<div class="row"><span class="lbl">${x.stream}<span class="muted">${tr('{username} · {seconds} שנ׳ · {v} MB', { username: x.username, seconds: x.seconds, v: (x.bytes_down / 1024 / 1024).toFixed(1) })}</span></span></div>`) : html`<div class="muted">${tr('אין זרמים פתוחים.')}</div>`}
        </sw-card>`
      : nothing}
  </div>`;
}

/** The site-location rows (Plan Studio 6 sun): the home's location by default, an explicit manual override on request.
 * Shown to system.configure holders only (SEC247 I3: the server sends the override values to them only). */
function renderSiteLocation(h: SystemDiagnostics, api: boolean) {
  const ro = !api || !h.canEdit;
  const mode = h.value('site.location_source') === 'manual' ? 'manual' : 'home';
  const home = h.siteLoc?.home ?? null;
  // CR-HA-WORDING-2443 (lead decision 3a of CR-UI-POLISH-2443): these rows read their text through msg/system-a; the Hebrew is
  // unchanged. A settings screen, so "Home Assistant" stays where the Hebrew says it (owner Q-DES-10).
  const homeLine = home
    ? `${tr('מיקום הבית בהגדרות Home Assistant: {lat}, {lon}', { lat: home.latitude.toFixed(2), lon: home.longitude.toFixed(2) })}${home.time_zone ? ` · ${home.time_zone}` : ''}`
    : tr('מיקום הבית עדיין לא נקרא מ־Home Assistant; עד אז השמש מחושבת למרכז הארץ');
  const coord = (key: 'site.latitude' | 'site.longitude', attr: string, label: string) => html`<sw-field class="ctl"><input type="text" inputmode="decimal" data-ltr
      aria-label=${label} placeholder=${label} data-set-site=${attr} ?disabled=${ro} .value=${String(h.value(key) ?? '')}
      @change=${(e: Event) => h.set(key, (e.target as HTMLInputElement).value.trim())} /></sw-field>`;
  return html`<div class="row" data-set-site-location-row><span class="lbl">${tr('מיקום האתר לשמש בתלת־ממד')}<span class="muted">${homeLine}</span></span>
      <sw-field class="ctl"><select data-set-site-location ?disabled=${ro} @change=${(e: Event) => h.set('site.location_source', (e.target as HTMLSelectElement).value === 'manual' ? 'manual' : 'home')}>
        <option value="home" ?selected=${mode === 'home'}>${tr('לפי מיקום הבית (ברירת מחדל)')}</option><option value="manual" ?selected=${mode === 'manual'}>${tr('ידני')}</option>
      </select></sw-field></div>
    ${mode === 'manual'
      ? html`<div class="row" data-set-site-manual-row><span class="lbl">${tr('מיקום ידני')}<span class="muted">${tr('קו רוחב וקו אורך במעלות (צפון ומזרח חיוביים); בלי שניהם — מיקום הבית')}</span></span>
          ${coord('site.latitude', 'lat', tr('קו רוחב'))}${coord('site.longitude', 'lon', tr('קו אורך'))}</div>`
      : nothing}`;
}

/** מצב התצוגה שלי: the viewer's own 3D mode ('' = back to the installation default), the same key the 3D toolbar writes. */
async function saveOwnQuality(h: SystemDiagnostics, value: string) {
  const mode = value === '' ? null : ownModeFromWire(value);
  if (value !== '' && mode === null) return;
  h.ownQuality = mode;
  await saveOwnMode(mode);
}

/** WALL-FOLLOWUPS-2660, advisory only (never blocks the save): the kiosk's default page holds more live streams than its rotation time can
 * start, show and weigh. The live streams are what the kiosk would hold on this network: its layout within the live budget. */
function kioskRotateHint(h: SystemDiagnostics) {
  const s = kioskRotateS(null, h.value('ui.kiosk_rotate_s'));
  const page = Number(h.value('ui.kiosk_cols') ?? 3) * Number(h.value('ui.kiosk_rows') ?? 2);
  const tiles = Math.min(page, pageLiveCap(effectiveLiveCap(Number(h.value('media.max_live_sessions') ?? 16), null), h.value('media.wall_live_per_page'), page, h.value('media.wall_stills_above')));
  if (!s || rotationFits(tiles, s)) return nothing;
  return html`<span class="muted" role="status" data-kiosk-rotate-hint style="color:var(--sw-warning-text)">${tr('{s} שניות הן מעט מדי לעמוד של {tiles} זרמים חיים: הם עולים בזה אחר זה, והעמוד עלול להתחלף לפני שכל התמונות הופיעו ולפני שנבדק אם המכשיר עומד בהן. הזמן הקצר ביותר שמתאים: {fit} שניות', { s, tiles, fit: shortestRotateS(tiles) })}</span>`;
}

/** Advisory only (never blocks the save): more playback sessions than half of the recorder's channels. Unknown capacity = no warning. */
function playbackWarning(h: SystemDiagnostics): string {
  const channels = h.nvrChannels;
  const v = Number(h.value('playback.max_sessions') ?? 0);
  if (!channels || !v || v * 2 <= channels) return '';
  return tr('{v} סשני ניגון במקביל זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה ובצפייה החיה. השמירה אפשרית.', { v, channels });
}

/** FIX-2632-REVIEW: `force` writes every recorder-channel stream again (asked first: everyone watching is reconnected). */
async function sync(h: SystemDiagnostics, force = false) {
  if (force && !(await confirmDialog({ heading: tr('כתיבה מחדש של כל הזרמים'), body: tr('כל זרמי הווידאו של המצלמות ייכתבו מחדש בשרת הווידאו, גם אם נראה שלא השתנו. כל מי שצופה כעת יתנתק לרגע ויתחבר מחדש. להמשיך?'), confirmLabel: tr('כתיבה מחדש'), focusCancel: true }))) return;
  h.busy = true;
  h.setError('media', '');
  try {
    const r = await syncStreams(force);
    const summary = tr('זרמים: {created} נוצרו, {updated} עודכנו, {unchanged} ללא שינוי · {foreign_streams_untouched} זרמים זרים לא נגעו', { created: r.created, updated: r.updated, unchanged: r.unchanged, foreign_streams_untouched: r.foreign_streams_untouched });
    const failed = syncFailedText(r); // the run is a success since NMC-VIDEO-2632 even when a recorder's streams were not built: say so
    h.toaster.show(failed ? tr('{summary} · לא עודכנו: {failed}', { summary, failed }) : summary, { ms: 0 });
    await h.loadMedia();
    if (failed) h.setError('media', tr('הסנכרון לא עדכן את כל הזרמים — {failed}. בדקו את חיבור המקליט. הכתובות הקיימות נשארו כפי שהן.', { failed })); // after the reload (it clears the tab's message)
  } catch (err) {
    h.setError('media', describeError(err));
  } finally {
    h.busy = false;
  }
}

/** CR-006 phase 2 (slice 2a): AI-rendered floor skins - the provider, exactly what leaves the premises, the privacy
 * acknowledgement, the budgets and the owner's connection test (one synthetic 64x64 pattern, never a plan). */
function renderSkins(h: SystemDiagnostics) {
  const api = isApi();
  const st = h.skins;
  const keys = ['skins.model', 'skins.privacy_ack', 'skins.budget_renders_per_floor', 'skins.budget_monthly'] as const;
  const dirty = keys.some((k) => k in h.draft);
  const ack = String(h.value('skins.privacy_ack') ?? 'false') === 'true';
  const t = h.skinsTest;
  return html`<sw-card data-skins heading=${tr('סקינים מרונדרים (AI)')} subheading=${tr('תמונה פוטוריאליסטית של קומה מספק רינדור חיצוני — נשלחת רק אחרי אישור, פעם אחת לקומה, ונשמרת לשימוש חוזר')}>
    <div class="row"><span class="lbl">${tr('ספק ומודל')}<span class="muted">${tr('OpenAI (עריכת תמונה לפי תמונת בקרה). המודל ניתן לשינוי כשיוצא מודל חדש')}</span></span>
      <sw-field class="ctl"><input type="text" data-ltr data-set-skins-model ?disabled=${!api || !h.canEdit} .value=${String(h.value('skins.model') ?? 'gpt-image-1.5')} @change=${(e: Event) => h.set('skins.model', (e.target as HTMLInputElement).value.trim())} /></sw-field></div>
    <div class="row" data-skins-key><span class="lbl">${tr('מפתח API')}<span class="muted">${tr('מוזן בהגדרות ‹ חיבורים ‹ סודות ונשמר מוצפן; לא ביומנים, והמסך יודע רק אם הוגדר')}</span></span>
      <sw-badge kind=${st?.key_configured ? 'live' : 'unknown'} label=${!st ? '—' : st.key_configured ? tr('מוגדר') : tr('לא מוגדר')}></sw-badge></div>
    <div class="row" data-skins-leaves style="flex-direction:column;align-items:stretch"><span class="lbl">${tr('מה יוצא מהמתקן לספק כשנשלח רינדור')}</span>
      <ul class="steps">${(st?.leaves ?? []).map((x) => html`<li>${x}</li>`)}</ul>
      <span class="lbl">${tr('מה לעולם לא נשלח')}</span>
      <ul class="steps">${(st?.never_leaves ?? []).map((x) => html`<li>${x}</li>`)}</ul></div>
    <div class="row"><span class="lbl">${tr('אישור פרטיות')}<span class="muted">${tr('כל עוד לא אושר, שום דבר לא נשלח — גם לא בדיקת החיבור')}</span></span>
      <sw-field class="ctl"><select data-set-skins-ack ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('skins.privacy_ack', (e.target as HTMLSelectElement).value as 'true' | 'false')}>
        <option value="false" ?selected=${!ack}>${tr('לא אושר — לא נשלח דבר')}</option><option value="true" ?selected=${ack}>${tr('אושר — מותר לשלוח את המתואר למעלה')}</option>
      </select></sw-field></div>
    <div class="row"><span class="lbl">${tr('רינדורים לקומה')}<span class="muted">${tr('לכל קומה ולכל גרסת מבנה (ברירת מחדל 4)')}</span></span><sw-field class="ctl"><input type="number" min="0" max="6" data-ltr data-set-skins-per-floor ?disabled=${!api || !h.canEdit} .value=${String(h.value('skins.budget_renders_per_floor') ?? 4)} @change=${(e: Event) => h.set('skins.budget_renders_per_floor', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
    <div class="row"><span class="lbl">${tr('רינדורים בחודש')}<span class="muted">${st ? tr('נוצלו החודש {used_month} מתוך {monthly_cap} (כולל בדיקות חיבור)', { used_month: st.budget.used_month, monthly_cap: st.budget.monthly_cap }) : tr('לכל ההתקנה, לחודש קלנדרי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="500" data-ltr data-set-skins-monthly ?disabled=${!api || !h.canEdit} .value=${String(h.value('skins.budget_monthly') ?? 20)} @change=${(e: Event) => h.set('skins.budget_monthly', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
    ${st ? html`<div class="muted" data-skins-estimate>${tr('הערכת עלות לרינדור של קומה ({estimateCount}, {quality}): כ־${cost_estimate_usd} — הערכה בלבד, לא מחירון מאומת; העלות בפועל מופיעה בחשבון OpenAI.', { estimateCount: st.estimate.size, quality: st.estimate.quality, cost_estimate_usd: st.estimate.cost_estimate_usd })}</div>` : nothing}
    ${h.canEdit && api
      ? html`<div class="foot">
          <sw-button variant="primary" icon="check" data-save-skins ?disabled=${!dirty || h.busy} @click=${() => h.save().then(() => h.loadSkins())}>${tr('שמור')}</sw-button>
          <sw-button icon="send" data-skins-test ?disabled=${h.skinsBusy || dirty} @click=${() => runSkinsTestNow(h)}>${tr('בדיקת חיבור לספק הרינדור')}</sw-button>
          ${dirty ? html`<span class="muted" style="align-self:center">${tr('שמור קודם — הבדיקה משתמשת בהגדרות השמורות')}</span>` : nothing}
        </div>
        <div class="muted">${tr('הבדיקה שולחת תמונת ניסיון סינתטית אחת בגודל 64×64 (פסי צבע ולוח שחמט — לא תוכנית ולא תמונה מהמתקן) עם הנחיה קבועה, נרשמת ביומן, ונספרת בתקציב החודשי.')}</div>`
      : nothing}
    ${h.skinsBusy ? html`<div class="muted" data-skins-test-busy>${tr('שולח בקשת בדיקה…')}</div>` : nothing}
    ${h.skinsError ? html`<div class="err" data-skins-test-error>${h.skinsError}</div>` : nothing}
    ${t
      ? html`<div class="row" data-skins-test-result data-ok=${t.ok ? 'true' : 'false'}><span class="lbl">${t.ok ? tr('הספק ענה: HTTP {http_status}', { http_status: t.http_status }) : t.http_status ? tr('הספק סירב: HTTP {http_status}', { http_status: t.http_status }) : tr('הספק לא ענה')}<span class="muted">${t.model}${t.message ? ` · ${t.message}` : ''}${t.request_id ? ` · ${t.request_id}` : ''}${t.ok && !t.image ? tr(' · התשובה לא כללה תמונה') : ''}</span></span>
          ${t.image ? html`<img data-skins-test-image src=${t.image} alt=${tr('תשובת הספק לבדיקה')} style="inline-size:96px;block-size:96px;object-fit:cover;border-radius:var(--sw-r-xs);border:1px solid var(--sw-border)" />` : nothing}</div>`
      : st?.last_test
        ? html`<div class="muted" data-skins-last-test>${tr('בדיקה אחרונה: {fmtTime} · {v}', { fmtTime: fmtTime(st.last_test.created_at), v: st.last_test.status === 'ok' ? tr('הצליחה') : tr('נכשלה ({v})', { v: st.last_test.error_code ?? st.last_test.http_status ?? '' }) })}</div>`
        : nothing}
  </sw-card>`;
}

async function runSkinsTestNow(h: SystemDiagnostics) {
  h.skinsBusy = true;
  h.skinsError = '';
  h.skinsTest = null;
  try {
    h.skinsTest = await runSkinsTest();
  } catch (err) {
    h.skinsError = describeError(err);
  } finally {
    h.skinsBusy = false;
    void h.loadSkins();
  }
}

SystemDiagnostics.tabViews.media = renderMedia;
