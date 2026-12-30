/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › מתגי מסכי כניסה (and layout b's "הכרזות וקול") - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-access.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import { can, canAnywhere, isApi, session } from '../api/session';
import type { WiskeyScreen } from '../shell/nav';
import type { FoldCard } from '../components/sw-fold-cards';
import {
  ACCESS_CARDS,
  ACCESS_LAYOUT_DEFAULT,
  ACCESS_LAYOUT_KEY,
  ACCESS_LAYOUTS,
  ACCESS_TAB,
  VOICE_TAB,
  isCardsLayout,
  areaSummary,
  browserStorage,
  callsLine,
  loadOpenCard,
  parseAccessLayout,
  parseCard,
  pickOpenCard,
  saveOpenCard,
  screensSummary,
  toggleCard,
  withUnsaved,
  type AccessCardId,
  type AccessLayout,
  type CallScreensState,
} from '../access-control/settings-cards-logic';
import { sct } from '../i18n/settings-cards';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';

/** הגדרות › מתגי מסכי כניסה: the SMPLWISE WisKey screens that can show either WisKey's own panel or the screen built here. */
const ACCESS_SCREENS: { screen: WiskeyScreen; label: string; href: string; detail: string }[] = [
  { screen: 'overview', label: tr('מרכז הכניסה'), href: '#/wiskey/overview', detail: tr('עמדות, צלצולים, פתיחת דלת ושיחה') },
  { screen: 'events', label: tr('פעילות'), href: '#/wiskey/events', detail: tr('יומן הכניסות והאירועים') },
  { screen: 'people', label: tr('אנשים'), href: '#/wiskey/people', detail: tr('כולל עורך האדם וקליטת כרטיס שנפתחים ממנו') },
  { screen: 'stations', label: tr('תחנות ודלתות'), href: '#/wiskey/devices', detail: tr('התחנות, פתיחת דלת, מענה לשיחה והכרזה; לשונית "עמדות" של WisKey') },
  { screen: 'schedules', label: tr('לוחות זמנים'), href: '#/wiskey/schedules', detail: tr('תוכניות הדלתות, ספריית לוחות הזמנים והצעות הפריסה, לצפייה בלבד; ב־WisKey הם בכלי הניהול, ולכן בבחירת WisKey אין לשונית נפרדת') },
];

/** הגדרות › מתגי מסכי כניסה (CR-005 recorded decision 2026-09-28, embedded panel): per screen, WisKey's own Home Assistant
 * panel embedded as-is (the default) or the SMPLWISE screen; WisKey's other screens are always embedded.
 * SETTINGS-INTERCOM-CARDS-2401 (owner 04.11, round 19 Q6 = a): the tab is drawn in the layout the installation chose
 * (`access.settings_layout`): collapsible cards (a, default), two tabs (b: this one and "הכרזות וקול") or the 2.40.0 list (c). The rows
 * below are shared by the three; every control keeps its data attribute. */
function renderAccessControl(h: SystemDiagnostics) {
  if (!h.layoutKnown()) return html`<div class="sections"><sw-state-panel compact state="loading"></sw-state-panel></div>`;
  const layout = h.accessLayout();
  return isCardsLayout(layout) ? renderAccessCards(h, layout === 'accordion') : renderAccessList(h, layout);
}

/** The keys of the access-control rows this page saves itself (the other cards save their own). */
function accessDirty(h: SystemDiagnostics, keys: 'screens' | 'area' | 'all' = 'all'): boolean {
  const screens = ACCESS_SCREENS.some((a) => `access.ui.${a.screen}` in h.draft);
  const area = 'ui.hide_wiskey' in h.draft || 'access.phone_embed' in h.draft || ACCESS_LAYOUT_KEY in h.draft;
  return keys === 'screens' ? screens : keys === 'area' ? area : screens || area;
}

function accessChoice(h: SystemDiagnostics, s: WiskeyScreen, saved = false): 'wiskey' | 'smplwise' {
  const v = saved ? h.settings?.[`access.ui.${s}`] : h.value(`access.ui.${s}`);
  return String(v ?? 'wiskey') === 'smplwise' ? 'smplwise' : 'wiskey';
}

function rowHideWiskey(h: SystemDiagnostics, api: boolean) {
  return html`<div class="row"><span class="lbl">${tr('הצג את WisKey במערכת')}<span class="muted">${tr('הסתרה מסירה את כל אזור WisKey מהניווט לכל המשתמשים, ללא תלות בתפקיד; הבחירות למסכים הבודדים למטה חלות רק כשהאזור מוצג')}</span></span>
        <sw-field class="ctl"><select data-set-hide-wiskey ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('ui.hide_wiskey', (e.target as HTMLSelectElement).value)}>
          <option value="false" .selected=${String(h.value('ui.hide_wiskey') ?? 'false') !== 'true'}>${tr('מוצג')}</option><option value="true" .selected=${String(h.value('ui.hide_wiskey') ?? 'false') === 'true'}>${tr('מוסתר')}</option>
        </select></sw-field></div>`;
}

function rowsScreens(h: SystemDiagnostics, api: boolean) {
  return ACCESS_SCREENS.map(
    (a) => html`<div class="row"><span class="lbl">${a.label}<span class="muted">${a.detail} · <span class="ltr">${a.href}</span></span></span>
          <sw-field class="ctl"><select data-set-access-ui=${a.screen} ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set(`access.ui.${a.screen}`, (e.target as HTMLSelectElement).value as 'wiskey' | 'smplwise')}>
            <option value="wiskey" .selected=${accessChoice(h, a.screen) === 'wiskey'}>${tr('WisKey (מוטמע)')}</option>
            <option value="smplwise" .selected=${accessChoice(h, a.screen) === 'smplwise'}>Arx</option>
          </select></sw-field></div>`,
  );
}

function rowPhoneEmbed(h: SystemDiagnostics, api: boolean) {
  return html`<div class="row"><span class="lbl">${tr('הטמעה גם באפליקציית הטלפון (ניסיוני)')}<span class="muted">${tr('כבוי: באפליקציית הטלפון WisKey לא מוטמע - מוצג המסך של Arx או הערה, עם "פתח ב-WisKey". מופעל: Arx מעביר את ההזדהות של האפליקציה לתשתית המערכת שבתוך המסגרת. אם ההזדהות לא מצליחה, המסך חוזר לבד להתנהגות הרגילה.')}</span></span>
        <sw-field class="ctl"><select data-set-phone-embed ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('access.phone_embed', (e.target as HTMLSelectElement).value)}>
          <option value="false" .selected=${String(h.value('access.phone_embed') ?? 'false') !== 'true'}>${tr('כבוי')}</option><option value="true" .selected=${String(h.value('access.phone_embed') ?? 'false') === 'true'}>${tr('מופעל')}</option>
        </select></sw-field></div>`;
}

/** SETTINGS-INTERCOM-CARDS-2401: the layout of this tab (a / b / c), saved with the card's button like the other rows. */
function rowLayout(h: SystemDiagnostics, api: boolean) {
  const t = sct().layout;
  const v = parseAccessLayout(h.value(ACCESS_LAYOUT_KEY));
  return html`<div class="row" data-access-layout-row><span class="lbl">${t.label}<span class="muted">${t.text}</span></span>
        <sw-field class="ctl"><select data-set-access-layout aria-label=${t.label} ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set(ACCESS_LAYOUT_KEY, parseAccessLayout((e.target as HTMLSelectElement).value))}>
          ${ACCESS_LAYOUTS.map((l) => html`<option value=${l} .selected=${v === l}>${l === ACCESS_LAYOUT_DEFAULT ? `${t[l]} ${t.defaultMark}` : t[l]}</option>`)}
        </select></sw-field></div>`;
}

function rowFixed() {
  return html`<div class="row" data-access-ui-fixed><span class="lbl">${tr('שאר מסכי WisKey (סנכרון, בריאות, יומן שינויים, ניהול)')}<span class="muted">${tr('קיימים רק ב־WisKey, ולכן תמיד מוטמעים')}</span></span><sw-field class="ctl"><select disabled><option selected>${tr('WisKey (מוטמע) · קבוע')}</option></select></sw-field></div>`;
}

function accessNotes() {
  return html`<div class="muted" style="margin-block-start:8px">${tr('במסך מוטמע הדפדפן מריץ את הממשק של WisKey עצמו בתוך תשתית המערכת, עם החיבור של המשתמש אליה: ההרשאות, האישורים והאודיט שם הם של WisKey, לא של Arx. "פתח בחלון מלא" פותח את אותו לוח בלשונית נפרדת.')}</div>
      <div class="muted" data-access-ui-embed-api style="margin-block-start:6px">${tr('ההטמעה משתמשת בממשק ההטמעה של WisKey (WisKey 2.0.0-rc.19 ומעלה): הלשוניות נבנות מהמסכים ש־WisKey מתיר למשתמש והמעבר ביניהן נעשה בהודעות; בגרסאות WisKey ישנות יותר ההטמעה עוברת אוטומטית לשיטה הקודמת.')}</div>
      <div class="muted" data-access-ui-warning style="margin-block-start:6px;color:var(--sw-text)"><b>${tr('שים לב:')}</b> ${tr('משתמש שחשבון תשתית המערכת שלו מחזיק ב־WisKey הרשאת ניהול (manage), או שהוא מנהל תשתית המערכת, יכול בתוך WisKey המוטמע לפתוח דלתות ולערוך אנשים (PIN, כרטיסים, תוקף) — בלי שלב האישור של Arx ובלי רישום באודיט של Arx. התיעוד של הפעולות האלה נמצא רק ביומן של WisKey.')}</div>`;
}

function accessSave(h: SystemDiagnostics, api: boolean, hook: string, dirty: boolean) {
  return h.canEdit
    ? h.renderSaveRow({ tab: 'access-control', hook, disabled: !dirty || h.busy || !api, onSave: () => h.save() })
    : html`<div class="muted">${api ? tr('שינוי הבחירה דורש הרשאת מנהל מערכת.') : tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>`;
}

/** Layouts c and b: the 2.40.0 single list (+ the layout row); b moves the announcements and the call banner to "הכרזות וקול". */
function renderAccessList(h: SystemDiagnostics, layout: AccessLayout) {
  const api = isApi();
  return html`<div class="sections" data-access-layout=${layout}>
    <sw-card heading=${tr('מתגי מסכי כניסה')} subheading=${tr('לכל מסך: הממשק המקורי של WisKey מוטמע כמו שהוא, או המסך שנבנה ב־Arx. הלשונית נשארת באותו מקום ובאותו שם.')}>
      ${rowHideWiskey(h, api)}
      ${rowsScreens(h, api)}
      ${rowPhoneEmbed(h, api)}
      ${rowLayout(h, api)}
      ${rowFixed()}
      ${accessNotes()}
      ${accessSave(h, api, 'data-save-access-ui', accessDirty(h))}
    </sw-card>
    ${layout === 'tabs' ? html`<system-access-display show="display"></system-access-display>` : html`<system-access-display></system-access-display><system-call-banner></system-call-banner><system-call-screens></system-call-screens>`}
    ${!api || can('access.admin.read') ? html`<system-access-parity></system-access-parity>` : nothing}
    <system-wiskey-pairing></system-wiskey-pairing>
    <system-wiskey-diagnostics></system-wiskey-diagnostics>
    <system-wiskey-validation-card></system-wiskey-validation-card>
  </div>`;
}

/** Layout b's second tab, "הכרזות וקול": the announcements (targets, the fixed engine, the quick phrases) and the incoming-call banner. */
function renderAccessVoice() {
  return html`<div class="sections" data-access-layout="tabs" data-access-voice>
    <system-access-display show="announce"></system-access-display>
    <system-call-banner></system-call-banner><system-call-screens></system-call-screens>
  </div>`;
}

/** Layout a: whether a card is drawn for this viewer before its component says otherwise (the same gates the components use). */
function cardPresent(h: SystemDiagnostics, id: AccessCardId): boolean {
  const reported = h.foldPresent[id];
  if (reported !== undefined) return reported;
  const api = isApi();
  switch (id) {
    case 'parity':
    case 'checklist':
      return !api || can('access.admin.read');
    case 'calls':
    case 'pairing':
    case 'diagnostics':
      return api && can('system.configure');
    case 'validation':
      return api && canAnywhere('access.stations.manage');
    default:
      return true;
  }
}

/** Layout a: the summary line of a card - this page's own two from the SAVED settings, the others as their components report them. */
function cardSummary(h: SystemDiagnostics, id: AccessCardId): string {
  if (id === 'screens') return withUnsaved(screensSummary(ACCESS_SCREENS.map((a) => ({ label: a.label, choice: accessChoice(h, a.screen, true) }))), accessDirty(h, 'screens'));
  if (id === 'area') {
    const s = h.settings;
    return withUnsaved(areaSummary(String(s?.['ui.hide_wiskey'] ?? 'false') === 'true', String(s?.['access.phone_embed'] ?? 'false') === 'true', parseAccessLayout(s?.[ACCESS_LAYOUT_KEY])), accessDirty(h, 'area'));
  }
  const said = h.foldSummary[id] ?? sct().sum.loading;
  return id === 'calls' ? callsLine(said, h.callScreens) : said;
}

/** Layout a: a header was pressed - open that card (the open one folds on a narrow list) and remember it for this user. */
function pressCard(h: SystemDiagnostics, id: string, current: AccessCardId | '', wide: boolean): void {
  const card = parseCard(id);
  if (!card) return;
  const next = toggleCard(current, card, wide);
  h.accessOpen = next;
  saveOpenCard(browserStorage(), session.me?.user.id, next);
}

/** Layout a (the default): the tab's sections as collapsible cards, one open at a time (components/sw-fold-cards.ts). */
function renderAccessCards(h: SystemDiagnostics, inplace = false) {
  const api = isApi();
  const t = sct();
  const cards: FoldCard[] = ACCESS_CARDS.map((id) => ({ id, title: t.title[id], summary: cardSummary(h, id), hidden: !cardPresent(h, id) }));
  const shown = cards.filter((c) => !c.hidden).map((c) => c.id as AccessCardId);
  const wanted = h.accessOpen ?? loadOpenCard(browserStorage(), session.me?.user.id);
  // SETTINGS-CARDS-ACCORDION-2402: in place (the accordion) the open card can always be folded, as on a phone
  const wide = !inplace && h.accessWide;
  const open = pickOpenCard(wanted, shown, wide);
  const parity = !api || can('access.admin.read');
  const body = (id: AccessCardId, content: unknown) =>
    html`<div class="afold-body" slot=${`b-${id}`} role="region" aria-label=${t.title[id]} data-access-fold=${id} ?hidden=${id !== open}>${content}</div>`;
  return html`<sw-fold-cards class="afolds" data-access-layout=${inplace ? 'accordion' : 'cards'} ?inplace=${inplace} label=${t.cardsLabel} .cards=${cards} .open=${open}
      @fold-toggle=${(e: CustomEvent<{ id: string }>) => pressCard(h, e.detail.id, open, wide)} @fold-wide=${(e: CustomEvent<{ wide: boolean }>) => (h.accessWide = e.detail.wide)}>
    ${body('screens', html`<sw-card data-access-ui-card="screens">${rowsScreens(h, api)}${rowFixed()}${accessSave(h, api, 'data-save-access-ui', accessDirty(h))}</sw-card>`)}
    ${body('area', html`<sw-card data-access-ui-card="area">${rowHideWiskey(h, api)}${rowPhoneEmbed(h, api)}${rowLayout(h, api)}${accessNotes()}${accessSave(h, api, 'data-save-access-area', accessDirty(h))}</sw-card>`)}
    ${body('display', html`<system-access-display show="display" bare></system-access-display>`)}
    ${body('announce', html`<system-access-display show="announce" bare></system-access-display>`)}
    ${body('calls', html`<system-call-banner bare></system-call-banner><system-call-screens @call-screens-state=${(e: CustomEvent<CallScreensState>) => (h.callScreens = e.detail)}></system-call-screens>`)}
    ${body('parity', parity ? html`<system-access-parity show="report" bare></system-access-parity>` : nothing)}
    ${body('checklist', parity ? html`<system-access-parity show="checklist" bare></system-access-parity>` : nothing)}
    ${body('pairing', html`<system-wiskey-pairing bare></system-wiskey-pairing>`)}
    ${body('diagnostics', html`<system-wiskey-diagnostics bare></system-wiskey-diagnostics>`)}
    ${body('validation', html`<system-wiskey-validation-card bare></system-wiskey-validation-card>`)}
  </sw-fold-cards>`;
}

SystemDiagnostics.tabViews[ACCESS_TAB] = renderAccessControl;
SystemDiagnostics.tabViews[VOICE_TAB] = renderAccessVoice; // layout b's second tab: the same chunk
