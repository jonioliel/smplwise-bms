/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › גישה מרחוק - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-remote.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { t } from '../i18n/he';
import { html, nothing } from 'lit';
import { toggled } from '../components/sw-toggle';
import { logoutAfterRevoke } from '../arx/auth';
import { can, isApi } from '../api/session';
import type { AndroidDownloadStatus } from '../api/media';
import { navigate } from '../router';
import { tr } from '../i18n/msg/system-a';
import { tr as trm } from '../i18n/msg/mfa';
import { inAndroidApp, switchServer } from '../arx/android-app';
import { offerSwitchOn, supersededNotice } from '../arx/android-download';
import { SystemDiagnostics } from './system-diagnostics';

/** ANDROID-DEFAULT-URL-2610 (review M2): a saved download address whose version is older or unlabelled is not offered; say so. */
function androidDownloadNote(s: AndroidDownloadStatus | null) {
  const n = supersededNotice(s);
  if (!n) return nothing;
  return html`<div class="row" role="status" data-android-download-superseded><span class="lbl">${n.unlabelled
    ? tr('לכתובת השמורה אין תווית גרסה; מוצעת גרסה {v}', { v: n.version })
    : tr('הכתובת השמורה מציעה גרסה ישנה; מוצעת גרסה {v}', { v: n.version })}</span></div>`;
}

/** MFA-STEPUP-TRAIN-2490 (owner decisions 2026-11-22, Q45/Q46 + note): the step-up switch (off = the code only at sign-in), how long one
 * confirmation counts, and whether the local network asks too; the caller's own confirmation below. Saved with the tab's save row
 * (PATCH settings) - which itself needs a fresh confirmation while step-up is on. */
/** RELEASE-2510-TRAIN (lead decision on MFA-SCREENS-2510 question 1): the step-up settings live in one place, Users & permissions ›
 * Second factor (sw-factor-policy-admin). This tab keeps only a pointer to it: the card's heading and explanation, one line, one button. */
function renderStepUp() {
  return html`<sw-card heading=${t('stepUp.settingsHeading')} subheading=${t('stepUp.settingsSub')} data-card="remote.step-up" data-step-up-settings data-step-up-pointer>
      <div class="row" data-step-up-row="moved"><span class="lbl">${trm('ההגדרות נמצאות במשתמשים והרשאות ‹ אימות דו־שלבי')}</span>
        <sw-button size="sm" data-step-up-open-factor @click=${() => navigate('/system/access', { tab: 'factor' })}>${trm('פתיחה')}</sw-button></div>
    </sw-card>`;
}

/** הגדרות › גישה מרחוק (CR-008 SmplWise Arx, owner decisions D4/D5/D7/D8 of 2026-09-29): who may sign in through
 * `https://<HA hostname>/arx`, how the browser keeps the sign-in, and the remote video policy. The channel itself is the
 * add-on option remote_access; the per-user flag lives in משתמשים והרשאות. system.configure edits. */
function renderRemote(h: SystemDiagnostics) {
  const api = isApi();
  const ro = !api || !h.canEdit;
  const keys = ['remote.policy', 'remote.admins_default', 'remote.session', 'remote.idle_lock_minutes', 'remote.default_profile', 'remote.mse_fallback', 'remote.require_mfa_admin', 'security.second_factor_policy', 'remote.max_live_streams', 'remote.wall_profile', 'app.android_offer', 'app.android_url', 'app.android_version', 'app.android_sha256'] as const;
  const dirty = keys.some((k) => k in h.draft);
  const v = <K extends (typeof keys)[number]>(k: K, d: string) => String(h.value(k) ?? d);
  const sel = (key: (typeof keys)[number], d: string, options: [string, string][]) => html`<sw-field class="ctl"><select data-set-remote=${key} ?disabled=${ro} @change=${(e: Event) => h.set(key, (e.target as HTMLSelectElement).value as never)}>
      ${options.map(([val, label]) => html`<option value=${val} ?selected=${v(key, d) === val}>${label}</option>`)}
    </select></sw-field>`;
  const idle = v('remote.session', 'rolling_90d') === 'rolling_90d_idle_lock';
  const offerOn = offerSwitchOn(h.value('app.android_offer'));
  return html`<div class="sections" data-remote-settings>
    ${inAndroidApp()
      ? html`<sw-card heading=${tr('אפליקציית Android')} subheading=${tr('האפליקציה שומרת רשימת שרתים; אפשר לעבור ביניהם בכל רגע.')} data-remote-android-app>
          <div class="row" data-remote-android-switch><span class="lbl">${tr('שרתים באפליקציה')}<span class="muted">${tr('רשימת השרתים של האפליקציה: מעבר לשרת אחר, הוספה ועריכה')}</span></span><sw-button size="sm" icon="list" data-arx-switch-server @click=${() => switchServer()}>${tr('החלף שרת')}</sw-button></div>
        </sw-card>`
      : nothing}
    <sw-card heading=${tr('גישה מרחוק · SmplWise Arx')} subheading=${tr('כניסה דרך https://<שם ה־Home Assistant>/arx עם מסך הכניסה של המערכת (שם משתמש וסיסמה של Home Assistant). הערוץ עצמו מופעל באפשרות ה־add-on remote_access.')}>
      <div class="row"><span class="lbl">${tr('מי רשאי להיכנס מרחוק')}<span class="muted">${tr('דגל אישי: רק משתמשים שהופעלה להם גישה מרחוק במסך משתמשים והרשאות · כל בעל תפקיד: כל משתמש Home Assistant עם תפקיד כלשהו במערכת')}</span></span>
        ${sel('remote.policy', 'flag', [['flag', tr('דגל אישי לכל משתמש')], ['any_role', tr('כל משתמש עם תפקיד')]])}</div>
      <div class="row" data-remote-admins-default-row><span class="lbl">${tr('מנהלים – גישה מרחוק כברירת מחדל')}<span class="muted">${tr('מנהל מערכת נכנס מרחוק בלי דגל אישי · חל על "דגל אישי לכל משתמש"')}</span></span>
        ${sel('remote.admins_default', 'true', [['true', tr('מופעלת')], ['false', tr('כבויה')]])}</div>
      <div class="row"><span class="lbl">${tr('שמירת הכניסה בדפדפן')}<span class="muted">${tr('90 יום מתחדשים: כמו האפליקציה של Home Assistant · עד סגירת הדפדפן: הכניסה נמחקת בסגירה · 90 יום עם נעילה: כניסה חוזרת אחרי זמן ללא פעילות')}</span></span>
        ${sel('remote.session', 'rolling_90d', [['rolling_90d', tr('90 יום מתחדשים')], ['browser_session', tr('עד סגירת הדפדפן')], ['rolling_90d_idle_lock', tr('90 יום עם נעילה בחוסר פעילות')]])}</div>
      <div class="muted" data-remote-shared-login style="margin-block-start:6px">${tr('שימו לב: הכניסה ל־Arx מחברת את אותו דפדפן גם ל־Home Assistant בכתובת')} <span class="ltr">/</span> ${tr('של אותו שם מתחם (כדי ש־WisKey ייפתח מחובר). ב"עד סגירת הדפדפן" החיבור ל־Home Assistant קיים רק כל עוד דף Arx פתוח; בנעילה בחוסר פעילות הוא מבוטל כשהנעילה מופעלת ב־Arx, אבל עד שפותחים את Arx שוב, Home Assistant בכתובת')} <span class="ltr">/</span> ${tr('עדיין פתוח באותו דפדפן. יציאה מ־Arx מנתקת משניהם.')}</div>
      ${idle
        ? html`<div class="row"><span class="lbl">${tr('נעילה אחרי (דקות ללא פעילות)')}<span class="muted">${tr('5 עד 10080 דקות · ברירת מחדל 720 (12 שעות)')}</span></span>
            <sw-field class="ctl"><input type="number" min="5" max="10080" step="5" data-set-remote="remote.idle_lock_minutes" .value=${v('remote.idle_lock_minutes', '720')} ?disabled=${ro} @change=${(e: Event) => h.set('remote.idle_lock_minutes', Number((e.target as HTMLInputElement).value))} /></sw-field></div>`
        : nothing}
      <div class="row"><span class="lbl">${tr('אימות דו־שלבי למנהלים')}<span class="muted">${tr('כשמופעל: משתמש עם הרשאות ניהול נכנס מרחוק רק אם הפעיל MFA בפרופיל ה־Home Assistant שלו')}</span></span>
        ${sel('remote.require_mfa_admin', 'false', [['false', tr('רשות')], ['true', tr('חובה למנהלים')]])}</div>
      <div class="row" data-second-factor-policy-row><span class="lbl">${t('secondFactor.policyLabel')}</span>
        ${sel('security.second_factor_policy', 'optional', [['optional', t('secondFactor.policyOptional')], ['admins', t('secondFactor.policyAdmins')]])}</div>
    </sw-card>
    ${renderStepUp()}
    <sw-card heading=${tr('הורדת אפליקציית Android')} subheading=${tr('מוצגת במסך הכניסה רק למי שנכנס ממכשיר Android. ריק = האפליקציה החתומה מ־GitHub; כתובת עם גרסה ישנה יותר או בלי תווית גרסה לא תוצג.')} data-card="remote.android-download" data-android-download-settings>
      <div class="row" data-android-offer-row><span class="lbl">${tr('הצג הורדת אפליקציה בדף הכניסה')}<span class="muted">${tr('כבוי: דף הכניסה לא מציע את האפליקציה')}</span></span>
        <sw-toggle data-set-remote="app.android_offer" ?disabled=${ro} .checked=${offerOn} label=${tr('הצג הורדת אפליקציה בדף הכניסה')} labelHidden @change=${(e: Event) => h.set('app.android_offer', toggled(e) ? 'true' : 'false')}></sw-toggle></div>
      <div class="row"><span class="lbl">${tr('כתובת הורדה')}<span class="muted">${tr('https בלבד')}</span></span>
        <sw-field class="ctl"><input type="url" inputmode="url" maxlength="2000" placeholder="https://" data-ltr data-set-remote="app.android_url" .value=${v('app.android_url', '')} ?disabled=${ro} @change=${(e: Event) => h.set('app.android_url', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
      <div class="row"><span class="lbl">${tr('תווית גרסה')}<span class="muted">${tr('לא חובה')}</span></span>
        <sw-field class="ctl"><input type="text" maxlength="32" data-ltr data-set-remote="app.android_version" .value=${v('app.android_version', '')} ?disabled=${ro} @change=${(e: Event) => h.set('app.android_version', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
      <div class="row"><span class="lbl">SHA-256<span class="muted">${tr('לא חובה · מוצג לאימות הקובץ')}</span></span>
        <sw-field class="ctl"><input type="text" maxlength="64" spellcheck="false" data-ltr data-set-remote="app.android_sha256" .value=${v('app.android_sha256', '')} ?disabled=${ro} @change=${(e: Event) => h.set('app.android_sha256', (e.target as HTMLInputElement).value.trim() as never)} /></sw-field></div>
      ${offerOn ? androidDownloadNote(h.androidDownload) : nothing}
    </sw-card>
    ${api
      ? html`<sw-card heading=${tr('כניסות פעילות מרחוק')} subheading=${h.canEdit ? tr('כל הכניסות הפעילות של כל המשתמשים: דפדפן או אפליקציה, מאיפה (מדינה או כתובת מוסתרת), מתי. ניתוק סוגר מיד את חיבורי הווידאו והעדכונים שלה, והכניסה הזו לא תוכל לחזור בלי כניסה מחדש.') : tr('הכניסות הפעילות שלך מרחוק.')} data-card="remote.sessions" data-remote-sessions-card>
          <sw-remote-sessions scope=${h.canEdit ? 'all' : 'own'} @remote-signed-out=${(e: CustomEvent<{ everywhere?: boolean; unanswered?: boolean }>) => void logoutAfterRevoke(e.detail)}></sw-remote-sessions>
        </sw-card>`
      : nothing}
    ${api && can('system.configure') ? html`<system-app-signin></system-app-signin>` : nothing}
    ${api && h.canEdit
      ? html`<sw-card heading=${tr('מדיניות אבטחת תוכן (CSP)')} subheading=${tr('מדיניות מחמירה יותר לגישה מרחוק: בלי תגיות עיצוב מוטמעות בדף. היא רצה קודם במצב דיווח בלבד; אחרי שעוברים על הדיווחים כאן אפשר לאכוף אותה.')} data-card="remote.csp" data-csp-card>
          <sw-csp-reports .canEdit=${h.canEdit}></sw-csp-reports>
        </sw-card>`
      : nothing}
    <sw-card heading=${tr('וידאו מרחוק')} subheading=${tr('WebRTC עובר ישירות בין הדפדפן ל־go2rtc; MSE מעביר את הווידאו עצמו דרך המנהרה ולכן הוא רק מוצא אחרון.')}>
      <div class="row"><span class="lbl">${tr('זרם ברירת מחדל')}<span class="muted">${tr('הזרם שצופה מרוחק מקבל ראשון, ב־WebRTC')}</span></span>
        ${sel('remote.default_profile', 'main', [['main', tr('ראשי (main)')], ['sub', tr('משני (sub)')]])}</div>
      <div class="row" data-remote-wall-profile-row><span class="lbl">${tr('איכות בקיר המצלמות מבחוץ')}<span class="muted">${tr('הזרם שכל אריח בקיר "כל המצלמות" מנגן מרחוק; אפשר לשנות גם במכשיר עצמו, בקיר.')}<br /><span data-remote-wall-hint>${tr('זרם ראשי בקיר דורש חיבור מהיר; במכשיר נייד מוצגות רק המצלמות שעל המסך')}</span></span></span>
        ${sel('remote.wall_profile', 'sub', [['sub', tr('רגילה (זרם משני)')], ['main', tr('גבוהה (זרם ראשי)')]])}</div>
      <div class="row"><span class="lbl">${tr('MSE כמוצא אחרון')}<span class="muted">${tr('כש־WebRTC לא מתחבר או לא מפענח (לא כשהתעבורה היא WebRTC בלבד). כבוי: אין וידאו דרך המנהרה בכלל')}</span></span>
        ${sel('remote.mse_fallback', 'true', [['true', tr('מותר (מוצג לצופה)')], ['false', tr('אסור')]])}</div>
      <div class="row"><span class="lbl">${tr('זרמים חיים לכל כניסה')}<span class="muted">${tr('כמה צפיות חיות במקביל מותרות לכל דפדפן או אפליקציה שנכנסו מרחוק (1 עד 128, ברירת מחדל 16); הצפייה הבאה נדחית עם הסבר. המכסה הכללית של המערכת חלה בנוסף')}<br /><span data-remote-cap-hint>${tr('מומלץ: 16 לפחות - כמה אריחים בעמוד של הקיר מנגנים וידאו חי')}</span>${h.health?.remote?.live_streams != null ? html` · <span data-remote-live-now>${tr('פעילים עכשיו: {live_streams}', { live_streams: h.health.remote.live_streams })}</span>` : nothing}</span></span>
        <sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-set-remote="remote.max_live_streams" .value=${v('remote.max_live_streams', '16')} ?disabled=${ro} @change=${(e: Event) => h.set('remote.max_live_streams', Number((e.target as HTMLInputElement).value))} /></sw-field></div>
      ${h.liveCapWarning('remote.max_live_streams') ? html`<div class="err" data-remote-live-warning style="margin-block-start:-4px">${h.liveCapWarning('remote.max_live_streams')}</div>` : nothing}
      ${renderCodecSummary(h)}
      <div class="muted" data-remote-codec-hint style="margin-block-start:8px">${tr('ב־WebRTC מתנגן H.264 ללא B-frames בכל דפדפן, ו־H.265 במכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר מוצג זרם חלופי. אם הזרם הראשי של ה־NVR הוא H.264 עם B-frames, הגדירו בו H.264 ללא B-frames או בחרו כאן בזרם המשני.')}</div>
    </sw-card>
    ${api && can('system.configure') ? html`<system-video-conn-test></system-video-conn-test>` : nothing}
    ${h.canEdit
      ? h.renderSaveRow({ tab: 'remote', hook: 'data-save-remote', disabled: !dirty || h.busy, onSave: () => h.save() })
      : html`<div class="muted">${api ? tr('שינוי ההגדרות דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`}
  </div>`;
}

/** CR-008 D7: the codec check as one read-only line (counts from GET /health; the cameras and the hints are in the
 * health report's "וידאו ב־WebRTC" card). */
function renderCodecSummary(h: SystemDiagnostics) {
  const v = h.health?.video_codecs;
  const open = (e: Event) => {
    e.preventDefault();
    h.openTab('health');
  };
  const link = html`<a href="#/system/diagnostics?tab=health" data-remote-codec-link @click=${open}>${tr('לפירוט בבריאות המערכת')}</a>`;
  let text: string;
  if (!isApi()) text = tr('נתוני הדגמה: קידוד הזרמים נקרא מה־NVR רק מול השרת.');
  else if (!v) text = tr('קידוד הזרמים לא נקרא.');
  else if (!v.checked) text = tr('קידוד הזרמים טרם נקרא מה־NVR (נקרא בגילוי המצלמות הבא).');
  else text = tr('זרם ראשי: {ok} מתוך {checked} מצלמות מתנגנים ב־WebRTC{v}{v2} · זרם משני: {ok2} מתוך {checked}', { ok: v.main.ok, checked: v.checked, v: v.main.no ? tr(' · {no} לא יתנגנו', { no: v.main.no }) : '', v2: v.main.unknown ? tr(' · {unknown} לא ידוע', { unknown: v.main.unknown }) : '', ok2: v.sub.ok });
  return html`<div class="row" data-remote-codec-summary><span class="lbl">${tr('קידוד הזרמים ב־NVR')}<span class="muted">${text}</span></span>${isApi() ? link : nothing}</div>`;
}

SystemDiagnostics.tabViews.remote = renderRemote;
