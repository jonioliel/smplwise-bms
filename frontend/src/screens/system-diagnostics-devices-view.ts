/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › חשמל והתקנים - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-devices.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { t } from '../i18n/he';
import { html, nothing } from 'lit';
import { toggled } from '../components/sw-toggle';
import { isApi } from '../api/session';
import { GLASS_SCHEMES, devicesPrefsOf, type DevicesStyle } from './devices-style';
import type { AreaRowChange } from './area-row-editor';
import type { DevicesPick } from './devices-theme-picker';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';

/** הגדרות › חשמל והתקנים (CR-007 slice 6a): how the device-control screens look for everyone in the installation -
 * the style (with a static preview of each), the building screen's first view, the density, the sensors card and
 * the climate strip. Presentation only; per-area layout editing is slice 6b. */
function renderDevices(h: SystemDiagnostics) {
  const api = isApi();
  const ro = !api || !h.canEdit;
  const keys = ['devices.style', 'devices.default_view', 'devices.density', 'devices.show_sensors', 'devices.area_row', 'devices.floor_row', 'devices.theme', 'devices.scheme', 'devices.glass_scheme', 'devices.area_design', 'devices.phone_cameras_first'] as const;
  const areaDesign = ({ ...(h.settings ?? {}), ...h.draft })['devices.area_design'] === 'sections' ? 'sections' : 'tiles';
  const dirty = keys.some((k) => k in h.draft);
  const p = devicesPrefsOf({ ...(h.settings ?? {}), ...h.draft });
  const pick = (style: DevicesStyle) => h.set('devices.style', style);
  const swatch = (style: DevicesStyle, name: string, hint: string) => html`<button type="button" class="swatch" data-devices-swatch=${style} aria-pressed=${String(p.style === style)} ?disabled=${ro} @click=${() => pick(style)}>
    <span class=${`sw-prev ${style}`} aria-hidden="true"><i class="tree"></i><i class="on"></i><i></i><i></i><i class="on"></i></span>
    <span class="cap">${name}<span class="muted">${hint}</span></span>
  </button>`;
  return html`<div class="sections">
    <system-home-screen></system-home-screen>
    <sw-card data-devices-settings heading=${tr('חשמל והתקנים')} subheading=${tr('המראה של מסכי החשמל וההתקנים לכל המשתמשים במתקן. תצוגה בלבד: כללי הבטיחות של פעולות מרוכזות (חלון אישור, תוקף, בלי מנעולים, אזעקה ושחרור דלתות) אינם הגדרה.')}>
      <div class="row"><span class="lbl">${tr('סגנון')}<span class="muted">${tr('Arx הוא המראה של שאר המערכת; זכוכית היא הסגנון מהמוקאפ שאושר: משטחים שקופים ומטושטשים, אריחים מעוגלים עם אייקון. שניהם מימין לשמאל.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-style ?disabled=${ro} @change=${(e: Event) => pick((e.target as HTMLSelectElement).value === 'glass' ? 'glass' : 'smplwise')}>
          <option value="smplwise" ?selected=${p.style === 'smplwise'}>Arx</option><option value="glass" ?selected=${p.style === 'glass'}>${tr('זכוכית')}</option>
        </select></sw-field></div>
      <div class="swatches" role="group" aria-label=${tr('תצוגה מקדימה של הסגנונות')} data-devices-style-preview>
        ${swatch('smplwise', 'Arx', tr('לבן, קווים דקים'))}
        ${swatch('glass', tr('זכוכית'), tr('שקוף, מעוגל, אייקונים'))}
      </div>
      <devices-theme-picker data-devices-theme-picker .theme=${p.theme} .scheme=${p.scheme} ?disabled=${ro} @devices-pick=${(e: CustomEvent<DevicesPick>) => h.set(e.detail.key, e.detail.value as never)}></devices-theme-picker>
      <div class="row" data-glass-scheme-row><span class="lbl">${t('glassScheme.label')}<span class="muted">${t('glassScheme.hint')}</span></span>
        <sw-field class="ctl"><select data-set-glass-scheme ?disabled=${ro} @change=${(e: Event) => h.set('devices.glass_scheme', (e.target as HTMLSelectElement).value as never)}>
          ${GLASS_SCHEMES.map((g) => html`<option value=${g} ?selected=${p.glassScheme === g}>${t(`glassScheme.${g}`)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('תצוגת הפתיחה של המבנה')}<span class="muted">${tr('מה שמשתמש רואה בפעם הראשונה. מי שבחר בעצמו "כרטיסים" או "אריחים" ממשיך עם הבחירה שלו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-view ?disabled=${ro} @change=${(e: Event) => h.set('devices.default_view', (e.target as HTMLSelectElement).value === 'tiles' ? 'tiles' : 'cards')}>
          <option value="cards" ?selected=${p.defaultView === 'cards'}>${tr('כרטיסים: עץ המבנה וכרטיסי קומה')}</option><option value="tiles" ?selected=${p.defaultView === 'tiles'}>${tr('אריחים: אריח לכל אזור')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('כיוון מסך האזור')}<span class="muted">${tr('אריחים צפופים: כרטיס לכל סוג התקנים, בעמודות. מקטעים ברצף: קטע אחרי קטע עם הכותרת בצד והחיישנים לצידם. משתמש עם ההרשאה "התאמה אישית של מסכי חשמל והתקנים" יכול לבחור אחרת רק לעצמו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-area-design ?disabled=${ro} @change=${(e: Event) => h.set('devices.area_design', (e.target as HTMLSelectElement).value === 'sections' ? 'sections' : 'tiles')}>
          <option value="tiles" ?selected=${areaDesign === 'tiles'}>${tr('אריחים צפופים')}</option><option value="sections" ?selected=${areaDesign === 'sections'}>${tr('מקטעים ברצף')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('צפיפות')}<span class="muted">${tr('דחוסה: אריחים, שורות ורווחים קטנים יותר, יותר אזורים במסך אחד')}</span></span>
        <sw-field class="ctl"><select data-set-devices-density ?disabled=${ro} @change=${(e: Event) => h.set('devices.density', (e.target as HTMLSelectElement).value === 'compact' ? 'compact' : 'comfortable')}>
          <option value="comfortable" ?selected=${p.density === 'comfortable'}>${tr('מרווחת')}</option><option value="compact" ?selected=${p.density === 'compact'}>${tr('דחוסה')}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${tr('חיישנים')}<span class="muted">${tr('כרטיס החיישנים במסך האזור ומונה החיישנים במסך המבנה')}</span></span>
        <sw-field class="ctl"><select data-set-devices-sensors ?disabled=${ro} @change=${(e: Event) => h.set('devices.show_sensors', (e.target as HTMLSelectElement).value === 'false' ? 'false' : 'true')}>
          <option value="true" ?selected=${p.showSensors}>${tr('מוצג')}</option><option value="false" ?selected=${!p.showSensors}>${tr('מוסתר')}</option>
        </select></sw-field></div>
      <div class="row" data-phone-cams-first-row><span class="lbl">${tr('בטלפון: מצלמות לפני שאר הכרטיסים באזור')}<span class="muted">${tr('בסידור האוטומטי של הטלפון כרטיסי המצלמות של אזור באים לפני התאורה ושאר הכרטיסים, כך שבכל עמוד נכנסות יותר מצלמות. כשיש באזור הרבה מצלמות, שאר הכרטיסים מוצגים בעמוד משלהם אחרי המצלמות. פריסת טלפון שסודרה ידנית לא משתנה.')}</span></span>
        <sw-toggle data-set-devices-phone-cams-first ?disabled=${ro} .checked=${p.phoneCamsFirst} label=${tr('בטלפון: מצלמות לפני שאר הכרטיסים באזור')} labelHidden @change=${(e: Event) => h.set('devices.phone_cameras_first', toggled(e) ? 'true' : 'false')}></sw-toggle></div>
      <div data-area-row-setting style="margin-block:12px">
        <div class="lbl" style="margin-block-end:8px"><strong>${tr('מה מוצג ליד שם האזור')}</strong><span class="muted">${tr('בשורת כל אזור ובכותרת הקומה, שורה אחת בלי גלישה. הסדר קובע: בטלפון מוצגים רק הפריטים שמעל הקו, השאר נאספים ל־+N. כל השאר תמיד בתוך האזור. מי שמוגדרת לו התאמה אישית של המסך יכול לבחור אחרת לעצמו.')}</span></div>
        <area-row-editor style="display:block;max-inline-size:460px" data-area-row-editor-settings .area=${p.areaRow} .floor=${p.floorRow} ?disabled=${ro} @area-row-change=${(e: CustomEvent<AreaRowChange>) => { h.set('devices.area_row', e.detail.area); h.set('devices.floor_row', e.detail.floor); }}></area-row-editor>
      </div>
      <div class="muted" data-devices-layout-next style="margin-block-start:8px">${tr('הפריסה עצמה (מיקום וגודל של כרטיסים ואריחים, כותרת, אייקון, גודל טקסט וצבע לפי תפקיד) נערכת במסך המבנה ובמסך האזור, בכפתור "ערוך פריסה".')}</div>
      ${h.canEdit && api
        ? h.renderSaveRow({ tab: 'devices', hook: 'data-save-devices', disabled: !dirty || h.busy, onSave: () => h.save() })
        : html`<div class="muted" data-devices-readonly>${api ? tr('שינוי ההגדרות דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`}
    </sw-card>
    ${api && h.canEdit ? html`<devices-climate-kind-admin data-section="climate-kind"></devices-climate-kind-admin>` : nothing}
    ${api && h.canEdit ? html`<devices-type-admin data-section="device-types"></devices-type-admin>` : nothing}
    ${api && h.canEdit ? html`<devices-protected-switches data-section="protected-switches"></devices-protected-switches>` : nothing}
  </div>`;
}

SystemDiagnostics.tabViews.devices = renderDevices;
