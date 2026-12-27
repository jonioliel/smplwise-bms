/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › בריאות ועבודות - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-health.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import { demoHealth, demoJobs } from '../fixtures/catalog';
import { can, canNav, isApi } from '../api/session';
import { STATUS_KIND, STATUS_LABEL, fmtUptime, type HealthReport } from '../api/health';
import { pushHelpFailedPanel } from '../components/recorder-push-help-lazy';
import { pushHelpOfCheck } from '../components/recorder-alert-link-logic';
import { timeText } from '../api/day-format';
import { navigate } from '../router';
import { tabAllowed } from '../shell/nav';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';

function renderReport(h: SystemDiagnostics) {
  const r = h.report;
  if (!r) {
    return html`<div class="sections"><sw-card heading=${tr('בריאות המערכת')}>${h.loadFailed.health && !h.reportBusy
      ? html`<sw-state-panel compact state="error" heading=${tr('דוח הבריאות לא נטען')} hint=${h.loadFailed.health} actionLabel=${tr('נסו שוב')} @action=${() => void h.loadReport(true)}></sw-state-panel>`
      : html`<sw-state-panel compact state="loading" heading=${h.reportBusy ? tr('בודק…') : tr('טוען…')}></sw-state-panel>`}</sw-card>${h.loadFailed.health ? renderLogExport(h) : nothing}</div>`;
  }
  const checked = timeText(new Date(r.checked_at), { seconds: true });
  return html`<div class="sections">
    <sw-card heading=${tr('בריאות המערכת')} subheading=${tr('מצב נפרד לכל רכיב, לא נורה אחת')}>
      <div class="hsum"><sw-badge kind=${STATUS_KIND[r.status]} label=${r.status === 'ok' ? tr('הכל תקין') : r.status === 'warn' ? tr('יש מה לבדוק') : tr('יש תקלה')}></sw-badge><span>${tr('גרסה')} <span class="ltr">${r.version}</span> ${tr('· פעיל {fmtUptime} · נבדק', { fmtUptime: fmtUptime(r.uptime_s) })} <span class="ltr" data-health-checked>${checked}</span></span><span class="grow"></span><sw-button size="sm" icon="refresh" ?disabled=${h.reportBusy} @click=${() => h.loadReport(true)}>${h.reportBusy ? tr('בודק…') : tr('בדוק עכשיו')}</sw-button></div>
      ${r.installation && !r.installation.supported ? html`<div class="hcard error" role="alert" data-health-unsupported=${r.installation.reason ?? ""}><div class="hh"><span>${tr('התקנה לא נתמכת')}</span></div><div class="hd">${r.installation.message} ${r.installation.action}</div></div>` : nothing}
      <div class="hgrid">${r.checks.map((c) => html`<div class="hcard ${c.status}" data-health-card=${c.id}><div class="hh"><span>${c.label}</span><sw-badge kind=${STATUS_KIND[c.status]} label=${STATUS_LABEL[c.status]}></sw-badge></div><div class="hd">${c.detail}</div>${renderVideoHints(c)}${renderFeedCounters(c)}${renderPushHelpKey(h, c)}${renderStepUpSettingsKey(c)}${renderMailSettingsKey(c)}${renderBackupKey(c)}</div>`)}</div>
      <div class="muted" style="margin-block-start:10px">${tr('בדיקות המכשירים (NVR, go2rtc) נשמרות {probe_ttl_s} שניות; "בדוק עכשיו" מריץ אותן מחדש. זרמים זרים ב־go2rtc לעולם אינם נוגעים.', { probe_ttl_s: r.probe_ttl_s })}</div>
    </sw-card>
    ${renderModuleHealth(h)}
    ${r.mode !== 'ha_only' ? html`<recorder-health-panel ?manage=${h.canEdit}></recorder-health-panel>` : nothing}
    ${r.mode !== 'ha_only' && h.canEdit ? html`<camera-image-health-settings></camera-image-health-settings>` : nothing}
    ${r.mode !== 'ha_only' && h.canEdit ? html`<recording-proof-settings></recording-proof-settings>` : nothing}
    ${r.mode !== 'ha_only' ? html`<self-heal-panel></self-heal-panel>` : nothing}
    ${renderLogExport(h)}
  </div>`;
}

/** MODULE-HEALTH-2610: health by module, the start-up times and the home system components - for a user who may edit the system
 * settings (the server also checks system.configure); in the static demo too, from its demo answer. */
function renderModuleHealth(h: SystemDiagnostics) {
  return h.canEdit || !isApi() ? html`<module-health-panel></module-health-panel>` : nothing;
}

/** CR-FE-LOGEXPORT-TARIFF-EN-2440 (T033): the redacted log export - for a user who may edit the system settings (the server also
 * checks system.configure); also under a health report that failed to load, when the file is needed most. */
function renderLogExport(h: SystemDiagnostics) {
  return h.canEdit ? html`<health-log-export></health-log-export>` : nothing;
}

/** FIX-CORE-DATA-2570: under the HA sync card, the counters of the state feed (`meta.state_feed`: refused frames, full re-reads, the
 * last state reconcile) and of the rule notifications sent to the home system (`meta.delivery`: queued, waiting, dropped by the bound,
 * skipped as too old). Shown only when the server sends them (an older server: nothing). */
/** HEALTH-WARN-2620 (owner 10.12): the alarm channel of a recorder whose alarms come by push says "not in use - events by push"; when
 * none arrive (or push is not on for it) the card is orange and leads to the push-setup steps (RECORDER-PUSH-HELP-2600). */
function renderPushHelpKey(h: SystemDiagnostics, c: HealthReport['checks'][number]) {
  if (c.id !== 'events_ingest' || c.meta.push_help !== true) return nothing;
  return html`<button type="button" class="linkbtn" data-health-push-help aria-haspopup="dialog" @click=${() => h.openPushHelp(pushHelpOfCheck(c.meta))}>${tr('איך מגדירים?')}</button>${h.pushHelpFailed ? pushHelpFailedPanel() : nothing}`;
}

/** TENANTS-STEPUP-NO-MFA-WARNING-2750: the orange card of the administrators and management users who have no step-up method (the
 * server sends it only while step-up is on; the names to a system administrator only) leads to Users & permissions › Two-step
 * verification - the step-up switch and the compliance view (sw-factor-policy-admin). Independent review N4: only for a reader who can
 * open both - the page as the navigation offers it (shell/nav.ts TAB_PERMISSIONS) and the tab (screens/system-access.ts: system.configure
 * or rbac.assign at the installation). A holder of system.configure alone reads the report but would land on a refused page: no key. */
function canOpenFactorTab(): boolean {
  return tabAllowed('#/system/access', canNav) && (can('system.configure') || can('rbac.assign'));
}

function renderStepUpSettingsKey(c: HealthReport['checks'][number]) {
  if (c.id !== 'step_up_methods' || !canOpenFactorTab()) return nothing;
  return html`<button type="button" class="linkbtn" data-health-step-up-settings @click=${() => navigate('/system/access', { tab: 'factor' })}>${tr('להגדרות האבטחה')}</button>`;
}

/** MAIL-BY-PERSON-2800: critical notifications that no address of the outgoing mail may get: the card leads to the addresses. */
function renderMailSettingsKey(c: HealthReport['checks'][number]) {
  if (c.id !== 'critical_mail' || !tabAllowed('#/system/notifications', canNav)) return nothing;
  return html`<button type="button" class="linkbtn" data-health-mail-settings @click=${() => navigate('/system/notifications', { section: 'mail' })}>${tr('להגדרות ההתראות')}</button>`;
}

/** OFFBOX-OWN-COPIES-2820: the encryption key of the off-box copies was not exported: the card leads to its export. */
function renderBackupKey(c: HealthReport['checks'][number]) {
  if (c.id !== 'offbox_key' || !can('backup.manage')) return nothing;
  return html`<button type="button" class="linkbtn" data-health-offbox-key @click=${() => navigate('/system/diagnostics', { tab: 'backup' })}>${tr('לגיבוי ושחזור')}</button>`;
}

/** The recorder's saved name for the dialog's sub-heading: the link names only the id; the alarm-channel card knows the name. */
function pushHelpNameOf(h: SystemDiagnostics, id: string): string {
  const card = h.report?.checks.find((c) => c.id === 'events_ingest');
  const who = card ? pushHelpOfCheck(card.meta) : null;
  return who && who.id === id ? who.name : '';
}

/** The push-setup dialog of the health tab - outside the report, so the alert's link opens it while the report still loads. */
function renderPushHelpDialog(h: SystemDiagnostics) {
  const t = h.pushHelpTarget;
  if (h.pushHelpOpen) {
    return html`<recorder-push-help open recorder-id=${t?.id ?? nothing} name=${t ? t.name || pushHelpNameOf(h, t.id) : ''} data-health-push-help-for=${t?.id ?? ''}
      @close=${() => { h.pushHelpOpen = false; h.pushHelpTarget = null; }}></recorder-push-help>`;
  }
  // the dialog's chunk did not load after the alert's link, and no alarm-channel card is there to show the failure under
  const card = h.report?.checks.some((c) => c.id === 'events_ingest' && c.meta.push_help === true);
  return h.pushHelpFailed && !card ? pushHelpFailedPanel() : nothing;
}

function renderFeedCounters(c: HealthReport['checks'][number]) {
  if (c.id !== 'ha_sync') return nothing;
  const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
  const n = (o: Record<string, unknown>, k: string): number => (typeof o[k] === 'number' ? (o[k] as number) : 0);
  const delivery = obj(c.meta.delivery);
  const feed = obj(c.meta.state_feed);
  if (!delivery && !feed) return nothing;
  const lines: ReturnType<typeof html>[] = [];
  if (feed) {
    lines.push(html`<li data-ha-feed-state>${tr('עדכוני מצב: {overflows} לא נכנסו לתור · {resyncs} קריאות מחדש מלאות · {dropped} לא הגיעו למסכים פתוחים', { overflows: n(feed, 'state_overflows'), resyncs: n(feed, 'state_resyncs'), dropped: n(feed, 'dropped_frames') })}</li>`);
    const last = obj(feed.last_reconcile);
    const at = last && typeof last.at === 'string' ? timeText(new Date(last.at)) : '';
    lines.push(!last
      ? html`<li data-ha-feed-reconcile="none">${tr('השוואת מצבים תקופתית: עוד לא רצה')}</li>`
      : typeof last.skipped === 'string'
        ? html`<li data-ha-feed-reconcile="skipped">${tr('השוואת מצבים אחרונה ({at}): דולגה', { at })}</li>`
        : html`<li data-ha-feed-reconcile="done">${tr('השוואת מצבים אחרונה ({at}): {read} נקראו · {repaired} תוקנו · {older} חדשים יותר נשמרו · {live} עודכנו בזמן אמת · {failed} לא נכתבו', { at, read: n(last, 'read'), repaired: n(last, 'repaired'), older: n(last, 'older'), live: n(last, 'live'), failed: n(last, 'failed') })}</li>`);
  }
  if (delivery) {
    lines.push(html`<li data-ha-feed-delivery>${tr('התראות של כללים · נשלחו לתור: {queued} · ממתינות: {waiting} · נזרקו כשהתור היה מלא: {dropped} · דולגו כי התיישנו: {skipped}', { queued: n(delivery, 'queued'), waiting: n(delivery, 'waiting'), dropped: n(delivery, 'dropped_full'), skipped: n(delivery, 'skipped_old') })}</li>`);
  }
  return html`<ul class="hd" data-ha-feed-counters style="margin:calc(var(--sw-s-1) * 1.5) 0 0;padding-inline-start:calc(var(--sw-s-3) * 1.5)">${lines}</ul>`;
}

/** CR-008 D7: under the "וידאו ב־WebRTC" card, the settings hint of each camera whose main stream will not play there. */
function renderVideoHints(c: HealthReport['checks'][number]) {
  const items = c.id === 'video_webrtc' ? ((c.meta.main_not_webrtc as { camera_id: string; hint: string }[] | undefined) ?? []) : [];
  if (!items.length) return nothing;
  return html`<ul class="hd" data-video-hints style="margin:6px 0 0;padding-inline-start:18px">${items.map((it) => html`<li data-video-hint=${it.camera_id}>${it.hint}</li>`)}</ul>`;
}

function renderHealth(h: SystemDiagnostics) {
  if (isApi()) return html`${renderReport(h)}${renderPushHelpDialog(h)}`;
  return html`<div class="sections">
    <sw-card heading=${tr('מצבים נפרדים, לא נורה אחת')}>${demoHealth.map((h) => html`<div class="row"><span class="lbl">${h.name}<span class="muted">${h.detail}</span></span><sw-badge kind=${h.state}></sw-badge></div>`)}
      <div class="row"><span class="lbl">${tr('הקלטה ב־NVR')}<span class="muted">${tr('5/10 ערוצים מקליטים כרגע (לפי תצורה)')}</span></span><sw-badge kind="live"></sw-badge></div>
      <div class="row"><span class="lbl">${tr('זרמים פעילים')}<span class="muted">${tr('4 חיים · 1 ניגון · 0 יתומים')}</span></span><sw-badge kind="live"></sw-badge></div>
    </sw-card>
    ${renderModuleHealth(h)}
    <sw-card heading=${tr('תור עבודות')}>${demoJobs.map((j) => html`<div class="row"><span class="lbl">${j.title}<span class="muted">${j.status}</span></span><span style="display:flex;align-items:center;gap:10px"><span class="bar ${j.status.startsWith('נכשל' /* i18n-keep: compared against the server's Hebrew status text */) ? 'fail' : ''}"><i style="--p:${j.progress}%"></i></span><span class="ltr">${j.progress}%</span></span></div>`)}</sw-card>
  </div>`;
}

SystemDiagnostics.tabViews.health = renderHealth;
