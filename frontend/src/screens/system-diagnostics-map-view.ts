/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › מפה - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-map.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import { toggled } from '../components/sw-toggle';
import { isApi } from '../api/session';
import type { ProductSettings } from '../api/media';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';

/** "קומת ברירת מחדל במפה" (owner 2026-09-30, `map.default_floor`): the floor the map's floor tab opens first, chosen
 * from the tree grouped by site and building; "אוטומטי" (empty) = the first floor each user may read. A user who may not
 * read the chosen floor gets their own first floor (the setting never grants access); deleting the floor clears it. */
function renderDefaultFloor(h: SystemDiagnostics, api: boolean) {
  const current = String(h.value('map.default_floor') ?? '');
  const groups = h.floorTree.flatMap((s) => (s.buildings ?? []).map((b) => ({ label: `${s.name} ‹ ${b.name}`, floors: b.floors ?? [] }))).filter((g) => g.floors.length);
  return html`<div class="row"><span class="lbl">${tr('קומת ברירת מחדל במפה')}<span class="muted">${tr('הקומה שנפתחת ראשונה כשנכנסים ללשונית "מפת קומה"; אוטומטי: הקומה הראשונה שהמשתמש רשאי לראות. משתמש שאינו רשאי לראות את הקומה שנבחרה מקבל את הקומה הראשונה שלו')}</span></span>
    <sw-field class="ctl"><select data-set-default-floor ?disabled=${!api || !h.canEdit} @change=${(e: Event) => h.set('map.default_floor', (e.target as HTMLSelectElement).value)}>
      <option value="" ?selected=${current === ''}>${tr('אוטומטי')}</option>
      ${groups.map((g) => html`<optgroup label=${g.label}>${g.floors.map((f) => html`<option value=${f.id} ?selected=${f.id === current}>${f.name}</option>`)}</optgroup>`)}
    </select></sw-field></div>`;
}

/** "מפה" (owner 2026-09-29): how the floor maps open and what the level bar lists. plan.levels also stays on the
 * media tab (the same key, mirrored), so nothing that pointed there moves. */
function renderMap(h: SystemDiagnostics) {
  const api = isApi();
  const dirty = Object.keys(h.draft).length > 0;
  const surfaces = (h.value('plan.surfaces') as ('devices' | 'area')[] | undefined) ?? ['devices', 'area'];
  const sel = (key: keyof ProductSettings, dflt: string, attr: string, options: [string, string][]) => html`<sw-field class="ctl"><select data-set=${attr} ?disabled=${!api || !h.canEdit}
      @change=${(e: Event) => h.set(key, (e.target as HTMLSelectElement).value as never)}>${options.map(([v, l]) => html`<option value=${v} ?selected=${String(h.value(key) ?? dflt) === v}>${l}</option>`)}</select></sw-field>`;
  return html`<div class="sections">
    <sw-card heading=${tr('מפה')} subheading=${tr('איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים')} data-settings-map>
      ${renderDefaultFloor(h, api)}
      <div class="row"><span class="lbl">${tr('תצוגת פתיחה של מפה')}<span class="muted">${tr('המפה החיה, המפה ההיסטורית ודף האירוע נפתחים בתצוגה הזו כשלקומה יש מבנה; הכפתור 2D / 3D ממשיך להחליף בכל ביקור')}</span></span>
        ${sel('map.default_view', '2d', 'map-default-view', [['2d', tr('דו-ממד (2D)')], ['3d', tr('תלת-ממד (3D)')]])}</div>
      <div class="row"><span class="lbl">${tr('מפלסים בפתיחת מפה')}<span class="muted">${tr('המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים')}</span></span>
        ${sel('plan.levels', 'all', 'map-plan-levels', [['all', tr('כל המפלסים יחד')], ['default', tr('מפלס ברירת המחדל של הקומה')]])}</div>
      <div class="row"><span class="lbl">${tr('מפלסים של חלל משותף')}<span class="muted">${tr('בעורך של הקומה שמציגה חלל משותף (חלל בגובה כפול שהרצפה שלו בקומה אחרת): להציג בסרגל המפלסים גם את מפלסי הקומה שלו ("מפלס ראשי · קומה -1")')}</span></span>
        ${sel('map.shared_levels', 'show', 'map-shared-levels', [['show', tr('מוצגים')], ['hide', tr('מוסתרים')]])}</div>
      <div class="row" data-plan-surfaces><span class="lbl">${tr('התוכנית החיה מחוץ ללשונית המפה')}<span class="muted">${tr('איפה עוד מוצגת תוכנית הקומה עם מצבי החדרים; כל מקום לחוד')}</span></span>
        <span class="ctl" style="display:flex;flex-direction:column;gap:6px">
          ${([['devices', tr('תצוגת "תוכנית" במסך חשמל והתקנים (העץ נשאר בצד)')], ['area', tr('כרטיס "על התוכנית" בדף האזור')]] as const).map(([v, l]) => html`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${l} data-set-plan-surface=${v} ?disabled=${!api || !h.canEdit} .checked=${surfaces.includes(v)} @change=${(e: Event) => h.set('plan.surfaces', toggled(e) ? [...surfaces.filter((x) => x !== v), v] : surfaces.filter((x) => x !== v))}></sw-toggle> ${l}</label>`)}
        </span></div>
      <div class="row" data-camsuggest-distance><span class="lbl">${tr('הצעת מצלמה לאזור: טווח מרבי')}<span class="muted">${tr('בעורך התוכנית, כפתור "הצע מצלמה קרובה" באזור מציע רק מצלמות שנמצאות בתוך הטווח הזה מקצה האזור, באחוזים מרוחב התוכנית. ההצעה לא נשמרת עד שלוחצים "קבל"')}</span></span>
        ${sel('plan.camsuggest_distance', '35', 'camsuggest-distance', [['10', '10%'], ['20', '20%'], ['35', '35%'], ['50', '50%'], ['75', '75%'], ['100', '100%']])}</div>
      <div class="row" data-camsuggest-fov><span class="lbl">${tr('הצעת מצלמה לאזור: משקל כיוון הצילום')}<span class="muted">${tr('מצלמה עם שדה ראייה ידוע שאינה פונה אל האזור יורדת בדירוג; "מרחק בלבד" מתעלם מהכיוון, "חובה" מסתיר מצלמה שמחטיאה את האזור לגמרי')}</span></span>
        ${sel('plan.camsuggest_fov', '50', 'camsuggest-fov', [['0', tr('מרחק בלבד')], ['25', tr('נמוך')], ['50', tr('בינוני')], ['75', tr('גבוה')], ['100', tr('חובה')]])}</div>
      <div class="row" data-camsuggest-count><span class="lbl">${tr('הצעת מצלמה לאזור: מספר הצעות')}</span>
        ${sel('plan.camsuggest_count', '3', 'camsuggest-count', [['1', tr('אחת')], ['2', tr('שתיים')], ['3', tr('שלוש')]])}</div>
      <!-- PLAN3D-R32-ANSWERS-2438 (owner round 32): the 3D map's rows (room labels, room card, all floors) moved into the one
           "3D map" card below (system-plan-view), with the look dials and the plan wizard's thresholds -->
      ${h.renderSaveRow({ tab: 'map', hook: 'data-save-map', disabled: !dirty || h.busy || !api, onSave: () => h.save() })}
      ${!api ? html`<div class="muted">${tr('נתוני הדגמה: ההגדרות נשמרות רק מול השרת.')}</div>` : nothing}
    </sw-card>
    <system-plan-view data-section="plan-view"></system-plan-view>
    ${api && h.canEdit ? html`<plan-area-links-admin data-section="area-links"></plan-area-links-admin>` : nothing}
  </div>`;
}

SystemDiagnostics.tabViews.map = renderMap;
