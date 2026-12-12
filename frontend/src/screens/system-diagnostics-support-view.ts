/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › תמיכה - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-support.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import { toggled } from '../components/sw-toggle';
import { isApi } from '../api/session';
import { patchSettings } from '../api/media';
import { describeError } from '../api/client';
import { ONBOARDING_HREF, onboardingDismissed, parseEnabled, restoreOnboarding, setOnboardingEnabled } from '../api/onboarding';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';

/** DOCS-ONBOARDING-2530: the support tab's versions in the static demo (no backend to ask). */
const DEMO_VERSIONS = { server: '2.53.0', bridge: '0.10.9', home: '2026.11.2' } as const;

/** DOCS-ONBOARDING-2530: the installation's getting-started switch, saved at once (system.configure; the server checks it too). */
async function setOnboarding(h: SystemDiagnostics, on: boolean) {
  const tab = h.tab;
  h.busy = true;
  h.setError(tab, '');
  try {
    const r = await patchSettings({ 'onboarding.enabled': on ? 'true' : 'false' });
    h.settings = r.settings;
    setOnboardingEnabled(parseEnabled(r.settings['onboarding.enabled']));
    h.flash(on ? tr('רשימת תחילת העבודה הופעלה') : tr('רשימת תחילת העבודה כובתה'), 3000);
  } catch (err) {
    h.setError(tab, describeError(err));
  } finally {
    h.busy = false;
  }
}

/** DOCS-ONBOARDING-2530 (T071): הגדרות › תמיכה - the getting-started checklist (the installation's switch and this user's own
 * choice), the versions to quote, the redacted log export and how to report a problem. It replaces the placeholder "support bundle"
 * card (its button said "later" and its two switches did nothing): the redacted log export IS that bundle (T033). */
function renderSupport(h: SystemDiagnostics) {
  const api = isApi();
  const on = api ? parseEnabled(h.settings?.['onboarding.enabled']) : true;
  const hidden = onboardingDismissed();
  const sync = h.ha?.sync;
  const bridge = h.ha?.integration?.active_version ?? h.ha?.bridge.integration_version ?? null;
  const unknown = tr('לא ידוע');
  const ui = typeof __ARX_BUILD__ === 'string' && __ARX_BUILD__ ? __ARX_BUILD__ : unknown;
  const err = h.errorOf('support');
  return html`<div class="sections" data-support>
    ${err ? html`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${err}</div>` : nothing}
    <sw-card heading=${tr('תחילת עבודה')} subheading=${tr('רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך')} data-support-onboarding>
      <div class="row"><span class="lbl">${tr('רשימת תחילת העבודה')}<span class="muted">${tr('נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.')}</span></span>
        <sw-toggle controlled data-set-onboarding label=${on ? tr('מופעלת') : tr('כבויה')} ?checked=${on} ?disabled=${!api || !h.canEdit || h.busy} @change=${(e: Event) => void setOnboarding(h, toggled(e))}></sw-toggle></div>
      <div class="row"><span class="lbl">${tr('אצלך')}<span class="muted">${hidden ? tr('הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב.') : tr('הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.')}</span></span>
        <span class="end">${hidden ? html`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${() => void restoreOnboarding().then(() => h.requestUpdate())}>${tr('הצג שוב')}</sw-button>` : nothing}<sw-button size="sm" data-support-onboarding-open @click=${() => (window.location.hash = ONBOARDING_HREF)}>${tr('לרשימה')}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${tr('גרסאות')} subheading=${tr('את הגרסאות האלה מצרפים לכל פנייה לתמיכה')} data-support-versions>
      <div class="row"><span class="lbl">${tr('Arx (השרת)')}<span class="muted">${tr('גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות')}</span></span><span class="ltr" data-version="server">${api ? h.version || unknown : DEMO_VERSIONS.server}</span></div>
      <div class="row"><span class="lbl">${tr('ממשק (הדפדפן)')}<span class="muted">${tr('הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף')}</span></span><span class="ltr" data-version="ui">${api ? ui : DEMO_VERSIONS.server}</span></div>
      <div class="row"><span class="lbl">${tr('גשר Arx')}<span class="muted">${tr('הרכיב שמחבר את Arx למערכת הבית')}</span></span><span class="ltr" data-version="bridge">${api ? bridge ?? unknown : DEMO_VERSIONS.bridge}</span></div>
      <div class="row"><span class="lbl">${tr('מערכת הבית')}<span class="muted">${tr('כפי שדווחה בחיבור האחרון')}</span></span><span class="ltr" data-version="home">${api ? sync?.ha_version ?? unknown : DEMO_VERSIONS.home}</span></div>
    </sw-card>
    ${!api || h.canEdit
      ? html`<health-log-export></health-log-export>`
      : html`<sw-card heading=${tr('יומן מצונזר לתמיכה')}><div class="muted">${tr('רק מי שמגדיר את המערכת יכול להוריד את היומן.')}</div></sw-card>`}
    <sw-card heading=${tr('דיווח על תקלה')} subheading=${tr('מה לשלוח, כדי שאפשר יהיה לבדוק בלי לחזור אליכם עם שאלות')} data-support-report>
      <ol class="steps">
        <li>${tr('כתבו מה קרה, באיזה מסך ובאיזו שעה, ומה ציפיתם שיקרה.')}</li>
        <li>${tr('צלמו את המסך, יחד עם הודעת השגיאה אם הופיעה.')}</li>
        <li>${tr('הורידו יומן מצונזר של השעה האחרונה (הכרטיס למעלה), או של חלון הזמן שבו זה קרה.')}</li>
        <li>${tr('צרפו את הגרסאות מהכרטיס "גרסאות".')}</li>
        <li>${tr('שלחו הכול למי שהתקין את המערכת או לתמיכה של SmplWise.')}</li>
      </ol>
      <div class="muted">${tr('היומן לא כולל וידאו, תמונות, תוכניות, סיסמאות, מפתחות או כתובות: הם מוסתרים לפני ההורדה, וכל הורדה נרשמת באודיט.')}</div>
    </sw-card>
  </div>`;
}

SystemDiagnostics.tabViews.support = renderSupport;
