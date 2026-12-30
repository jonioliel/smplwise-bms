/**
 * SETTINGS-SPLIT-2640: the rows of הגדרות › גיבוי ושחזור - moved out of screens/system-diagnostics.ts, whose own chunk the settings screen
 * downloads on every device (phones and tablets too) before its first page is drawn. This module comes with the tab's chunk
 * (screens/system-diagnostics-backup.ts imports it); <system-diagnostics> draws the tab once that chunk landed, so the rows are never
 * drawn without it. The state, the loaders and the save stay on the screen: each function takes the screen (`h`) and reads them there.
 */
import { html, nothing } from 'lit';
import '../components/sw-dialog'; // the restore and remove dialogs
import '../components/sw-backup-left-out';
import '../components/sw-backup-start-here';
import '../components/sw-restore-sign-in';
import { can, isApi } from '../api/session';
import { patchSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { ApiError, describeError } from '../api/client';
import { bpt } from '../i18n/backup-password';
import { obr, obrApiError } from '../i18n/backup-offbox-restore';
import { lit } from '../i18n/local-identity';
import { localSafetyOn, safetyBody, scopeFromSetting } from '../api/backup-offbox';
import { KIND_LABEL, TABLE_LABEL, backupDownloadUrl, checkRestore, createBackup, deleteBackup, fmtBytes, leftOutText, mailLeftText, measuresGap, missingBytes, missingPartsText, paymentsLostText, paymentsWarning, restoreBackup, setMeterBackup, sizeText, uploadBackup, type BackupEntry } from '../api/backup';
import { dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/system-a';
import { SystemDiagnostics } from './system-diagnostics';
import { counted, oneOr } from '../i18n/core';
import { cancelUpload, currentUpload, onUploadChange, runUpload, takeUploadEnd } from '../api/backup-upload';

/** CR-023: "include the meter readings in the backup" (energy.include_history_in_backup) - saved at once, like the other switches. */
async function toggleMeterBackup(h: SystemDiagnostics, on: boolean) {
  const before = h.meterBackup;
  if (!before || h.meterBackupBusy) return;
  h.meterBackupBusy = true;
  h.meterBackupError = '';
  h.meterBackup = { ...before, on };
  try {
    h.meterBackup = (await setMeterBackup(on)) ?? { ...before, on };
  } catch (err) {
    h.meterBackup = before;
    h.meterBackupError = describeError(err);
  } finally {
    h.meterBackupBusy = false;
  }
}

function renderMeterBackup(h: SystemDiagnostics) {
  const m = h.meterBackup;
  if (!m) return nothing;
  const size = m.bytes != null && m.bytes > 0 ? tr(' (כרגע {fmtBytes})', { fmtBytes: fmtBytes(m.bytes) }) : '';
  return html`<div class="row" data-backup-meters><span class="lbl">${tr('נתוני מוני החשמל')}<span class="muted">${m.on ? tr('כל הקריאות נכנסות לגיבוי{size}', { size }) : tr('בלי הקריאות עצמן; מונים, חשבונות וסיכומים יומיים נכנסים תמיד')}</span></span>
      <sw-toggle data-backup-meters-toggle ?checked=${m.on} ?disabled=${!m.editable || h.meterBackupBusy} label=${tr('לכלול את נתוני המונים בגיבוי')} labelHidden
        @change=${(e: CustomEvent<{ checked: boolean }>) => void toggleMeterBackup(h, e.detail.checked)}></sw-toggle></div>
    ${h.meterBackupError ? html`<div class="msg err" role="alert" data-backup-meters-error>${h.meterBackupError}</div>` : nothing}`;
}

async function createBackupNow(h: SystemDiagnostics) {
  h.backupBusy = true;
  h.backupMsg = '';
  h.uploadTooBig = null;
  h.setError('backup', '');
  try {
    const pw = h.backupPassword;
    const e = await createBackup({ note: h.backupNote.trim(), ...(pw ? { backup_password: pw } : {}) });
    h.backupNote = '';
    h.backupPassword = '';
    const sens = e.sensitive?.state === 'encrypted' ? bpt('createdEncrypted') : (e.sensitive?.counts?.password_hashes ?? 0) > 0 ? bpt('createdOmitted') : '';
    h.backupMsg = tr('הגיבוי {name} נוצר ({fmtBytes}){v}', { name: e.name, fmtBytes: fmtBytes(e.bytes), v: [missingPartsText(e), sens].filter(Boolean).map((x) => ` · ${x}`).join('') });
    await h.loadBackups();
  } catch (err) {
    if (err instanceof ApiError && err.code === 'backup_no_space') {
      const d = err.body.details ?? {};
      const num = (v: unknown) => (typeof v === 'number' ? v : null);
      h.backupFailed = { at: new Date().toISOString(), kind: 'manual', reason: 'no_space', needed_bytes: num(d.needed_bytes), free_bytes: num(d.free_bytes) };
    } else h.setError('backup', describeError(err));
  } finally {
    h.backupBusy = false;
  }
}

/** BACKUP-HASH-ENC: the minimum length in force (`backup.password_min`, 8-64, default 12). */
function backupMin(h: SystemDiagnostics): number {
  const n = Number(h.settings?.['backup.password_min'] ?? 12);
  return Number.isFinite(n) ? Math.max(8, Math.min(64, Math.round(n))) : 12;
}

/** Saved at once (like the meter switch); the server refuses a value under 8 or over 64. */
async function saveBackupMin(h: SystemDiagnostics, input: HTMLInputElement) {
  const n = Number(input.value);
  if (!Number.isInteger(n) || n < 8 || n > 64) {
    h.setError('backup', bpt('minRange'));
    input.value = String(backupMin(h));
    return;
  }
  h.backupMinBusy = true;
  h.setError('backup', '');
  try {
    const r = await patchSettings({ 'backup.password_min': n });
    h.settings = r.settings;
    invalidateSettings();
    h.backupMsg = bpt('minSaved');
  } catch (err) {
    h.setError('backup', describeError(err));
    input.value = String(backupMin(h));
  } finally {
    h.backupMinBusy = false;
  }
}

/** BACKUP-START-HERE-2830: how many days the backup from before "start from here" is kept (7-365, default 30). */
const holdDays = (h: SystemDiagnostics): number => Number(h.settings?.['backup.measurements_hold_days'] ?? 30);

async function saveHoldDays(h: SystemDiagnostics, input: HTMLInputElement) {
  const n = Number(input.value);
  h.setError('backup', '');
  h.backupMinBusy = true;
  try {
    if (!Number.isInteger(n) || n < 7 || n > 365) throw new RangeError();
    h.settings = (await patchSettings({ 'backup.measurements_hold_days': n })).settings;
    invalidateSettings();
    h.backupMsg = obr('saved');
  } catch (err) {
    h.setError('backup', err instanceof RangeError ? tr('מספר הימים צריך להיות בין 7 ל־365.') : describeError(err));
    input.value = String(holdDays(h));
  } finally {
    h.backupMinBusy = false;
  }
}

/** Measurements that are missing in the new backup too: their file was not read at all, and starting from here does not mend that. */
async function startedHere(h: SystemDiagnostics, e: BackupEntry) {
  h.backupMsg = '';
  await h.loadBackups();
  if (e.missing_parts?.length) h.setError('backup', tr('נוצר גיבוי, אבל {what}. לפחות אחד מקובצי המדידות לא נקרא, ולכן לא התחלנו מכאן. כדאי לפנות לתמיכה.', { what: missingPartsText(e) }));
  else {
    h.setError('backup', '');
    h.backupMsg = tr('נוצר גיבוי חדש, ומעכשיו משווים אליו.');
  }
}

/** OFFBOX-RESTORE-2300 (owner answer 2026-10-30): `backup.local_restore_scope` (default project+access), saved at once. */
async function toggleLocalScope(h: SystemDiagnostics, on: boolean) {
  h.localSafetyBusy = true;
  h.setError('backup', '');
  try {
    const r = await patchSettings({ 'backup.local_restore_scope': on ? 'project+access' : 'project' });
    h.settings = r.settings;
    invalidateSettings();
    h.backupMsg = obr('saved');
  } catch (err) {
    h.setError('backup', describeError(err));
  } finally {
    h.localSafetyBusy = false;
  }
}

/** OFFBOX-RESTORE-2300: `backup.safety_before_local_restore` (default on), saved at once like the other switches. */
async function toggleLocalSafety(h: SystemDiagnostics, on: boolean) {
  h.localSafetyBusy = true;
  h.setError('backup', '');
  try {
    const r = await patchSettings({ 'backup.safety_before_local_restore': on ? 'on' : 'off' });
    h.settings = r.settings;
    invalidateSettings();
    h.backupMsg = obr('saved');
  } catch (err) {
    h.setError('backup', describeError(err));
  } finally {
    h.localSafetyBusy = false;
  }
}

async function onBackupFile(h: SystemDiagnostics, file: File | undefined) {
  if (!file) return;
  h.backupMsg = '';
  h.setError('backup', '');
  h.uploadTooBig = null;
  if (h.backupMax !== null && file.size > h.backupMax) {
    h.uploadTooBig = { name: file.name, bytes: file.size, max: h.backupMax }; // BACKUP-SIZE-2820: said before anything is sent
    return;
  }
  if (h.backupParts) { // such a file may take long: the rest of the page stays usable, and what it is busy with is left alone
    await runUpload(file).catch(() => null); // how it ended is told by `tellUploadEnd`, on the screen that is open by then
    return;
  }
  h.backupBusy = true;
  try {
    await tellUploaded(h, await uploadBackup(file));
  } catch (err) {
    await tellNotUploaded(h, file, err);
  } finally {
    h.backupBusy = false;
  }
}

async function tellUploaded(h: SystemDiagnostics, e: BackupEntry) {
  h.backupMsg = tr('הקובץ הועלה כ־{name}; עכשיו אפשר לשחזר ממנו', { name: e.name });
  await h.loadBackups();
}

async function tellNotUploaded(h: SystemDiagnostics, file: File, err: unknown) {
  const max = err instanceof ApiError && (err.code === 'backup_too_large' || err.code === 'payload_too_large') ? err.body.details?.max_bytes : null;
  if (err instanceof ApiError && err.code === 'backup_upload_gone') await h.loadBackups(); // the message sends the reader to the list
  if (typeof max === 'number') h.uploadTooBig = { name: file.name, bytes: file.size, max };
  // stopped for want of a connection: the row says it all; for another reason (a confirmation that was not given) the reason is told too
  else h.setError('backup', currentUpload() && !(err instanceof ApiError) ? '' : noSpaceText(err, tr('אין מקום פנוי להעלאת הקובץ.')) ?? describeError(err));
}

/** REVIEW-FIXES-UI-2850: a screen that was closed meanwhile leaves the end of the upload to the next one. */
function tellUploadEnd(h: SystemDiagnostics) {
  const end = h.isConnected ? takeUploadEnd() : null;
  if (end) void (end.entry ? tellUploaded(h, end.entry) : tellNotUploaded(h, end.file, end.error));
}

/** SET-polish: a destructive action asks in the product's own dialog (the native confirm box named no file size and could not be styled). */
async function removeBackup(h: SystemDiagnostics, b: BackupEntry) {
  h.removeTarget = null;
  h.backupBusy = true;
  h.setError('backup', '');
  try {
    await deleteBackup(b.name);
    h.backupMsg = tr('הגיבוי {name} נמחק', { name: b.name });
    await h.loadBackups();
  } catch (err) {
    h.setError('backup', describeError(err));
  } finally {
    h.backupBusy = false;
  }
}

function renderRemoveDialog(h: SystemDiagnostics, b: BackupEntry) {
  return html`<sw-dialog open heading=${tr('למחוק את הגיבוי?')} subheading=${b.name} data-backup-remove-dialog @close=${() => (h.removeTarget = null)}>
    <div class="hint" style="font-size:var(--sw-fs-sm)">${tr('{fmtWhen} · {fmtBytes} · {v}{v2}. הקובץ נמחק מ־/data/backups ואי אפשר לשחזר ממנו אחר כך; עותק שהורד למחשב אינו מושפע.', { fmtWhen: fmtWhen(b.created_at), fmtBytes: fmtBytes(b.bytes), v: KIND_LABEL[b.kind] ?? b.kind, v2: b.note ? ` · ${b.note}` : '' })}</div>
    <div slot="footer"><sw-button variant="danger" icon="trash" ?disabled=${h.backupBusy} data-backup-remove-go @click=${() => void removeBackup(h, b)}>${h.backupBusy ? tr('מוחק…') : tr('מחק')}</sw-button><sw-button variant="ghost" @click=${() => (h.removeTarget = null)}>${tr('ביטול')}</sw-button></div>
  </sw-dialog>`;
}

function openRestore(h: SystemDiagnostics, b: BackupEntry) {
  h.restoreTarget = b;
  h.setError('backup', ''); // the dialog starts without an earlier action's error
  h.restoreMode = 'replace';
  h.restoreAccess = scopeFromSetting(h.settings?.['backup.local_restore_scope']) === 'project+access'; // owner answer 2026-10-30: a setting, default on
  h.restoreConfirm = '';
  h.restorePassword = '';
  h.restoreSkip = false;
  h.restoreCanSkip = false;
  h.restoreSafety = '';
  h.restoreLoss = undefined;
  if (isApi()) void countLoss(h, b);
}

/** BILL-RESTORE-COUNT-2830: how many payments a full restore deletes, before anybody types the word. */
async function countLoss(h: SystemDiagnostics, b: BackupEntry) {
  h.restoreChecking = true;
  const loss = await checkRestore(b.name).then((r) => r.payments_lost, () => null);
  if (h.restoreTarget !== b) return; // another backup was opened meanwhile
  h.restoreLoss = loss;
  h.restoreChecking = false;
}

/** BACKUP-SIZE-2820: `lead` and how much is missing, when the server refused for want of room (else null). */
function noSpaceText(err: unknown, lead: string): string | null {
  if (!(err instanceof ApiError) || !(err.code === 'backup_no_space' || (err.code === 'safety_failed' && err.body.details?.reason === 'no_space'))) return null;
  const missing = missingBytes(err.body.details);
  return lead + (missing === null ? '' : ` ${tr('חסרים {size}.', { size: sizeText(missing) })}`);
}

async function doRestore(h: SystemDiagnostics) {
  const b = h.restoreTarget;
  if (!b || h.restoreConfirm !== 'RESTORE' || h.restoreChecking) return;
  h.backupBusy = true;
  h.setError('backup', '');
  try {
    const pw = h.restorePassword;
    const r = await restoreBackup(b.name, { mode: h.restoreMode, scope: h.restoreAccess ? 'project+access' : 'project', confirm: h.restoreConfirm,
      ...(pw ? { backup_password: pw } : {}), ...(h.restoreSkip ? { skip_sensitive: true } : {}),
      ...(localSafetyOn(h.settings?.['backup.safety_before_local_restore']) ? safetyBody(h.restoreSafety) : {}) });
    h.restorePassword = '';
    h.restoreSafety = '';
    const safety = r.safety_archive ? ` · ${obr('safetyDone', { safety: r.safety_archive.name })}` : '';
    const parts = Object.entries(r.tables).filter(([k]) => TABLE_LABEL[k]).map(([k, n]) => counted(n, TABLE_LABEL[k]));
    const reset = r.passwords?.need_reset_count ? ` · ${bpt('resultNeedReset', { n: r.passwords.need_reset_count })}` : '';
    h.backupMsg = tr('שוחזר מ־{name} ({v}): {join} · {files} קבצים{v2}{reset}{safety}', { name: b.name, v: r.mode === 'replace' ? tr('החלפה') : tr('מיזוג'), join: parts.join(', '), files: r.files, v2: r.files_skipped ? tr(' · {files_skipped} קבצים לא שוחזרו', { files_skipped: r.files_skipped }) : '', reset, safety }) + leftOutText(r.customers_left_out) + mailLeftText(r.mail_recipients) + paymentsLostText(r.payments_lost) + (r.held_admins ? ` · ${lit('saHeldAfterRestore', { n: r.held_admins })}` : '');
    h.restoredWithout = { msg: h.backupMsg, codes: r.not_included, signIn: r.sign_in_to_choose };
    h.restoreTarget = null;
    invalidateSettings();
    await h.loadBackups();
  } catch (err) {
    h.setError('backup', err instanceof ApiError && err.code.startsWith('safety_password_') ? obrApiError(err.code, err.body.details) : noSpaceText(err, err instanceof ApiError && err.code === 'safety_failed' ? tr('השחזור לא התחיל: אין מקום פנוי לגיבוי הביטחון.') : tr('השחזור לא התחיל: אין מקום פנוי.')) ?? describeError(err));
    // BACKUP-HASH-ENC: a missing / wrong password (or a damaged encrypted part) offers "restore without the passwords"
    h.restoreCanSkip = err instanceof ApiError && err.body.details?.can_skip === true;
    h.restorePassword = '';
    h.restoreSafety = '';
    if (err instanceof ApiError && err.code === 'restore_failed') { // RESTORE-SAFE-2820: the safety copy stays, and the page tells of the restore from now on
      const kept = err.body.details?.safety;
      if (typeof kept === 'string') h.setError('backup', `${describeError(err)} ${obr('safetyKept', { safety: kept })}`);
      await h.loadBackups();
      if (!h.restoreTarget) closeRestore(h); // closed before the list was here: the note says it now, once
    }
  } finally {
    h.backupBusy = false;
  }
}

function fmtWhen(iso: string) {
  return dayTimeText(new Date(iso));
}

const helpKey = (h: SystemDiagnostics, name: string) =>
  html`<button type="button" class="lnk" data-backup-size-help @click=${() => (h.sizeHelp = name)}>${tr('איך משחזרים במחשב חדש')}</button>`;

/** The page itself tells of a restore that stopped: its error goes with the dialog, the same thing is not said twice. */
function closeRestore(h: SystemDiagnostics) {
  h.restoreTarget = null;
  if (h.restoreStopped) h.setError('backup', '');
}

/** RESTORE-SAFE-2820: a restore that did not reach its end, and what is not as it was. */
function renderStoppedRestore(h: SystemDiagnostics) {
  const s = h.restoreStopped;
  if (!s) return nothing;
  const more = s.left_count - s.left.length;
  return html`<div class="msg ${s.undone ? '' : 'warn'} note" role=${s.undone ? 'status' : 'alert'} data-restore-stopped=${s.undone ? 'undone' : 'left'}><sw-icon name=${s.undone ? 'history' : 'warning'} size=${13}></sw-icon><span>
      <b>${s.undone ? tr('שחזור הגיבוי נעצר באמצע, והכול הוחזר למצב שלפניו.') : `${tr('שחזור הגיבוי נעצר באמצע.')} ${oneOr(s.left_count, tr('קובץ אחד לא הוחזר.'), tr('קבצים לא הוחזרו.'))}`}</b> <span class="ltr">${s.archive}</span> · ${fmtWhen(s.at)}
      ${s.safety ? html`<span class="muted">${obr('safetyKept', { safety: s.safety })}</span>` : nothing}
      ${s.undone ? nothing : html`<span class="muted">${s.retry ? tr('המערכת תנסה שוב בכל הפעלה להחזיר את הקבצים שאפשר.') : tr('העותק הקודם נשמר, והמערכת לא תחזיר אותו לבד.')}</span>
        ${s.left.length ? html`<details data-restore-left><summary>${tr('אילו קבצים')}</summary>${s.left.map((p) => html`<div class="path" dir="ltr">${p}</div>`)}${more > 0 ? html`<div>${tr('ועוד {n}', { n: more })}</div>` : nothing}</details>` : nothing}`}</span></div>`;
}

/** BACKUP-SIZE-2820: the copy that was not made, and the file that is too large to upload - above the list, each with what to do. */
function renderSizeNotes(h: SystemDiagnostics) {
  const f = h.backupFailed;
  const missing = missingBytes(f);
  const why = !f ? '' : f.reason === 'no_space' ? (f.without_files ? tr('העותק לפני השדרוג נוצר בלי הקבצים, אין מספיק מקום בדיסק.') : tr('לא נוצר עותק, אין מקום פנוי.')) + (missing === null ? '' : ` ${tr('חסרים {size}.', { size: sizeText(missing) })}`)
    : f.reason === 'denied' ? tr('לא נוצר עותק, אי אפשר לכתוב לתיקיית הגיבויים.') : tr('לא נוצר עותק. הסיבה כתובה ביומן המערכת.');
  const big = h.uploadTooBig;
  return html`${f ? html`<div class="msg ${f.without_files ? 'warn' : 'err'} note" role="alert" data-backup-failed=${f.reason}><sw-icon name="warning" size=${13}></sw-icon><span><b>${why}</b> ${KIND_LABEL[f.kind] ?? f.kind} · ${fmtWhen(f.at)}
      ${f.reason === 'no_space' ? html`<span class="muted">${tr('מוחקים כאן גיבויים ישנים או מפנים מקום בדיסק, ואז לוחצים "צור גיבוי".')}</span>` : nothing}</span></div>` : nothing}
    ${big ? html`<div class="msg err note" role="alert" data-backup-upload-too-big><sw-icon name="warning" size=${13}></sw-icon><span><b>${tr('הקובץ גדול מדי להעלאה: {size}. אפשר להעלות עד {max}.', { size: sizeText(big.bytes), max: sizeText(big.max) })}</b>
      ${helpKey(h, big.name)}</span></div>` : nothing}`;
}

/** The way that has no limit of size: the new computer reads the copy from outside by itself. */
function renderSizeHelp(h: SystemDiagnostics, name: string) {
  return html`<sw-dialog open heading=${tr('שחזור גיבוי גדול במחשב חדש')} subheading=${name} data-backup-size-dialog @close=${() => (h.sizeHelp = null)}>
    <div>${tr('את הגיבוי הזה לא מעלים כקובץ. המחשב החדש מוריד אותו בעצמו מעותק מחוץ למכונה:')}</div>
    <ol class="steps">
      <li>${tr('במערכת הקיימת, ב"עותקים מחוץ למכונה", מוסיפים יעד ולוחצים "העלאה עכשיו". הגיבוי האחרון נשלח ליעד.')}</li>
      <li>${tr('מייצאים את מפתח ההצפנה ושומרים אותו מחוץ למכונה. בלי המפתח אי אפשר לפתוח את העותק.')}</li>
      <li>${tr('במחשב החדש מייבאים את המפתח, מוסיפים את אותו יעד ולוחצים "שחזור מעותק".')}</li>
    </ol>
    <div class="muted">${tr('כשהגיבוי כבר ברשימה, לוחצים "שחזר" כרגיל. הגודל לא מפריע.')}</div>
    <div slot="footer"><sw-button variant="primary" @click=${() => (h.sizeHelp = null)}>${tr('הבנתי')}</sw-button></div>
  </sw-dialog>`;
}

/** The upload row: what is up so far and "cancel", or - after the connection was lost - "continue" from the same place. */
function renderUploadRow(h: SystemDiagnostics) {
  onUploadChange(() => {
    h.requestUpdate();
    tellUploadEnd(h);
  });
  queueMicrotask(() => tellUploadEnd(h)); // one that ended while no such screen was open
  const up = currentUpload();
  if (up) {
    const pct = Math.floor((up.received / Math.max(1, up.file.size)) * 100);
    const done = up.received >= up.file.size;
    return html`<div class="row" data-backup-upload=${up.going ? 'going' : 'stopped'}><span class="lbl">${up.going ? tr('מעלים גיבוי') : tr('ההעלאה נעצרה. מה שכבר עלה נשמר.')}
        <span class="muted"><span class="ltr">${up.file.name}</span> · ${done && up.going ? tr('בודקים את הקובץ. בקובץ גדול זה נמשך כמה דקות.') : tr('{pct}% · {done} מתוך {all}', { pct, done: sizeText(up.received), all: sizeText(up.file.size) })}</span>
        <span class="bar ${up.going ? '' : 'fail'}" style="--p:${pct}%" role="progressbar" aria-label=${tr('העלאת גיבוי')} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct}><i></i></span></span>
      <span class="acts">${up.going ? nothing : html`<sw-button size="sm" variant="primary" icon="upload" data-backup-upload-continue @click=${() => void onBackupFile(h, up.file)}>${tr('המשך')}</sw-button> `}${done && up.going ? nothing : html`<sw-button size="sm" variant="ghost" data-backup-upload-cancel @click=${() => void cancelUpload().then(() => h.loadBackups())}>${tr('ביטול')}</sw-button>`}</span></div>`;
  }
  return html`<div class="row"><span class="lbl">${tr('העלאת גיבוי')}<span class="muted">${tr('קובץ zip שהורד מכאן (גם מהתקנה קודמת); אחרי ההעלאה לוחצים "שחזר"')}</span></span>
        <span><input type="file" accept=".zip,application/zip" hidden @change=${(e: Event) => { const inp = e.target as HTMLInputElement; void onBackupFile(h, inp.files?.[0]); inp.value = ''; }} /><sw-button size="sm" icon="upload" ?disabled=${h.backupBusy || !isApi()} @click=${() => (h.renderRoot.querySelector('input[type=file]') as HTMLInputElement | null)?.click()}>${tr('בחר קובץ…')}</sw-button></span></div>`;
}

/** Beside the row's "download", and in the restore dialog: such a copy is no way to another computer. */
function renderWithoutFiles() {
  return html`<div class="sub big" data-backup-without-files><sw-icon name="warning" size=${13}></sw-icon><span>${tr('בלי הקבצים (תוכניות ומסמכים). מחזיר אחורה רק במחשב הזה; במחשב אחר הם יחסרו.')}</span></div>`;
}

/** BACKUP-HONEST-2820: in the same two places - a backup that was made while the measurements could not be read. */
function renderMissingParts(b: BackupEntry, h?: SystemDiagnostics) {
  const text = missingPartsText(b);
  const start = h && measuresGap(h.backups ?? [])?.name === b.name
    ? html` <sw-backup-start-here .backup=${b} .days=${h.settings ? holdDays(h) : null} ?disabled=${h.backupBusy} @started=${(e: CustomEvent<BackupEntry>) => void startedHere(h, e.detail)}></sw-backup-start-here>` : nothing;
  return text ? html`<div class="sub big" data-backup-missing-parts><sw-icon name="warning" size=${13}></sw-icon><span>${text}${start}</span></div>` : nothing;
}

/** How much all the copies take together, and what is left on the disk. */
function renderTotal(h: SystemDiagnostics) {
  const t = h.backupTotal;
  if (!t) return nothing;
  return html`<div class="muted" data-backup-total>${tr('כל הגיבויים יחד: {size}', { size: sizeText(t.all) })}${t.free === null ? nothing : html` · ${tr('פנוי בדיסק: {size}', { size: sizeText(t.free) })}`}</div>`;
}

function renderBackupRow(h: SystemDiagnostics, b: BackupEntry) {
  const big = h.backupMax !== null && b.bytes > h.backupMax;
  const counts = ['sites', 'floors', 'plan_versions', 'map_anchors', 'spatial_zones', 'cameras'].filter((k) => b.tables[k] !== undefined).map((k) => `${b.tables[k]} ${TABLE_LABEL[k]}`).join(' · ');
  return html`<div class="brow" data-backup-row>
    <div>
      <div class="name"><span class="ltr">${b.name}</span><sw-badge kind=${b.kind.startsWith('auto') ? 'neutral' : b.kind === 'upload' ? 'stale' : 'live'} label=${KIND_LABEL[b.kind] ?? b.kind}></sw-badge>${renderSensitiveBadge(b)}${!b.valid ? html`<sw-badge kind="error" label=${tr('קובץ לא תקין')}></sw-badge>` : nothing}</div>
      <div class="sub"><b class="size" data-backup-size>${sizeText(b.bytes)}</b> · ${tr('{fmtWhen} · גרסה {v}{v2}', { fmtWhen: fmtWhen(b.created_at), v: b.app_version ?? '?', v2: b.note ? ` · ${b.note}` : '' })}</div>
      ${big ? html`<div class="sub big" data-backup-too-big><sw-icon name="warning" size=${13}></sw-icon><span>${tr('גדול מדי להעלאה במחשב חדש (עד {max}).', { max: sizeText(h.backupMax ?? 0) })} ${helpKey(h, b.name)}</span></div>` : nothing}
      ${b.without_files ? renderWithoutFiles() : nothing}${renderMissingParts(b, h)}
      ${counts ? html`<div class="sub">${tr('{counts} · {files} קבצי תוכנית', { counts, files: b.files })}</div>` : nothing}
    </div>
    <div class="acts">
      <a href=${backupDownloadUrl(b.name)} download=${b.name} data-backup-download><sw-button size="sm" icon="download">${tr('הורד')}</sw-button></a>
      <sw-button size="sm" icon="history" ?disabled=${!b.valid || h.backupBusy} data-backup-restore @click=${() => openRestore(h, b)}>${tr('שחזר')}</sw-button>
      <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${h.backupBusy} data-backup-remove @click=${() => (h.removeTarget = b)}>${tr('מחק')}</sw-button>
    </div>
  </div>`;
}

function renderSensitiveBadge(b: BackupEntry) {
  const s = b.sensitive;
  if (s?.state === 'encrypted') return html`<sw-badge kind="neutral" data-backup-sensitive="encrypted" label=${bpt('badgeEncrypted')}></sw-badge>`;
  if (s?.state === 'legacy') return html`<sw-badge kind="stale" data-backup-sensitive="legacy" label=${bpt('badgeLegacy')}></sw-badge>`;
  if (s?.state === 'omitted' && (s.counts?.password_hashes ?? 0) > 0) return html`<sw-badge kind="neutral" data-backup-sensitive="omitted" label=${bpt('badgeOmitted')}></sw-badge>`;
  return nothing;
}

/** BACKUP-HASH-ENC: the backup password (encrypted archive), the explicit "without the passwords" choice, or a one-line note. */
function renderRestoreSensitive(h: SystemDiagnostics, b: BackupEntry) {
  const s = b.sensitive;
  if (s?.state === 'encrypted') {
    return html`<div class="row" data-restore-sensitive><span class="lbl">${bpt('restoreLabel')}<span class="muted">${bpt('restoreHint', { n: s.counts?.password_hashes ?? 0 })}</span></span>
        <input class="note-in" type="password" autocomplete="off" data-restore-password ?disabled=${h.restoreSkip} .value=${h.restorePassword} @input=${(e: Event) => (h.restorePassword = (e.target as HTMLInputElement).value)} /></div>
      ${h.restoreCanSkip || h.restoreSkip
        ? html`<div class="row" data-restore-skip-row><span class="lbl">${bpt('restoreSkip')}<span class="muted">${bpt('restoreSkipHint')}</span></span><sw-toggle data-restore-skip ?checked=${h.restoreSkip} label=${bpt('restoreSkip')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => { h.restoreSkip = e.detail.checked; if (h.restoreSkip) h.restorePassword = ''; }}></sw-toggle></div>`
        : nothing}`;
  }
  if (s?.state === 'legacy') return html`<div class="msg err" role="note" data-restore-legacy>${bpt('restoreLegacy')}</div>`;
  if (s?.state === 'omitted' && (s.counts?.password_hashes ?? 0) > 0) return html`<div class="muted" data-restore-omitted>${bpt('restoreOmitted')}</div>`;
  return nothing;
}

/** OFFBOX-RESTORE-2300: the safety backup written before the restore - its optional password, or a one-line note when it is off. */
function renderRestoreSafety(h: SystemDiagnostics) {
  if (!localSafetyOn(h.settings?.['backup.safety_before_local_restore'])) return html`<div class="muted" role="note" data-restore-safety-off>${obr('safetyOff')}</div>`;
  return html`<div class="row" data-restore-safety-row><span class="lbl">${obr('safetyPassword')}<span class="muted">${obr('safetyHint')}</span></span>
    <input class="note-in" type="password" autocomplete="new-password" data-restore-safety placeholder=${obr('safetyPlaceholder', { n: backupMin(h) })}
      .value=${h.restoreSafety} @input=${(e: Event) => (h.restoreSafety = (e.target as HTMLInputElement).value)} /></div>`;
}

function renderRestoreDialog(h: SystemDiagnostics, b: BackupEntry) {
  return html`<sw-dialog open heading=${tr('שחזור גיבוי')} subheading=${b.name} @close=${() => closeRestore(h)}>
    <div class="row"><span class="lbl">${tr('אופן השחזור')}<span class="muted">${h.restoreMode === 'replace' ? tr('הנתונים הנוכחיים של הפרויקט מוחלפים במה שבגיבוי') : tr('רק פריטים שחסרים היום מתווספים; הקיימים נשארים')}</span></span>
      <sw-field><select data-restore-mode @change=${(e: Event) => (h.restoreMode = (e.target as HTMLSelectElement).value as 'replace' | 'merge')}><option value="replace" .selected=${h.restoreMode === 'replace'}>${tr('החלפה')}</option><option value="merge" .selected=${h.restoreMode === 'merge'}>${tr('מיזוג')}</option></select></sw-field></div>
    <div class="row"><span class="lbl">${obr('accessLabel')}<span class="muted">${obr('accessHint')}</span></span><sw-toggle data-restore-access ?checked=${h.restoreAccess} label=${obr('accessLabel')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => (h.restoreAccess = e.detail.checked)}></sw-toggle></div>
    ${b.without_files ? renderWithoutFiles() : nothing}${renderMissingParts(b)}
    <sw-backup-left-out when="archive" .codes=${b.not_included} data-restore-left-out></sw-backup-left-out>
    ${renderRestoreSensitive(h, b)}
    ${renderRestoreSafety(h)}
    ${h.restoreMode === 'replace' && paymentsWarning(h.restoreLoss) ? html`<div class="msg warn" role="alert" data-restore-payments><sw-icon name="warning" size=${13}></sw-icon><span>${paymentsWarning(h.restoreLoss)}</span></div>` : nothing}
    ${h.errorOf('backup') ? html`<div class="msg err" role="alert" data-restore-error><sw-icon name="warning" size=${13}></sw-icon>${h.errorOf('backup')}</div>` : nothing}
    <div class="muted" style="margin-block-start:8px">${tr('הגיבוי מגרסה {v} מ־{fmtWhen}. השחזור נרשם באודיט. לאישור הקלד', { v: b.app_version ?? '?', fmtWhen: fmtWhen(b.created_at) })} <code>RESTORE</code>:</div>
    <input class="confirm-in" data-restore-confirm placeholder="RESTORE" .value=${h.restoreConfirm} @input=${(e: Event) => (h.restoreConfirm = (e.target as HTMLInputElement).value)} />
    <div slot="footer"><sw-button variant="danger" icon="history" ?disabled=${h.restoreConfirm !== 'RESTORE' || h.backupBusy || h.restoreChecking} data-restore-go @click=${() => doRestore(h)}>${h.backupBusy ? tr('משחזר…') : tr('שחזר עכשיו')}</sw-button><sw-button variant="ghost" @click=${() => closeRestore(h)}>${tr('ביטול')}</sw-button></div>
  </sw-dialog>`;
}

function renderBackup(h: SystemDiagnostics) {
  const list = h.backups ?? [];
  return html`<div class="sections">
    <sw-card heading=${tr('גיבויים של הפרויקט')} subheading=${tr('אתרים, קומות, תוכניות, עוגנים, אזורים, מצלמות והגדרות · בלי סודות גלויים ובלי וידאו')}>
      <sw-backup-left-out .codes=${h.backupLeftOut} data-backup-left-out></sw-backup-left-out>
      <div class="row"><span class="lbl">${tr('גיבוי ידני עכשיו')}<span class="muted">${tr('נשמר בתוך התוסף (/data/backups) ואפשר להוריד למחשב')}</span></span>
        <span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input class="note-in" placeholder=${tr('הערה (אופציונלי)')} .value=${h.backupNote} @input=${(e: Event) => (h.backupNote = (e.target as HTMLInputElement).value)} /><sw-button variant="primary" size="sm" icon="download" ?disabled=${h.backupBusy || !isApi()} data-backup-create @click=${() => createBackupNow(h)}>${h.backupBusy ? tr('עובד…') : tr('צור גיבוי')}</sw-button></span></div>
      <div class="row" data-backup-password-row><span class="lbl">${bpt('createLabel')}<span class="muted">${bpt('createHint')}</span></span>
        <input class="note-in" type="password" autocomplete="new-password" data-backup-password placeholder=${bpt('createPlaceholder', { n: backupMin(h) })} .value=${h.backupPassword} @input=${(e: Event) => (h.backupPassword = (e.target as HTMLInputElement).value)} /></div>
      <div class="row" data-backup-min-row><span class="lbl">${bpt('minLabel')}<span class="muted">${bpt('minHint')}</span></span>
        <input class="note-in" type="number" min="8" max="64" data-ltr data-backup-min ?disabled=${!isApi() || !h.canEdit || h.backupMinBusy} .value=${String(backupMin(h))} @change=${(e: Event) => void saveBackupMin(h, e.target as HTMLInputElement)} /></div>
      <div class="row" data-backup-hold-days-row><span class="lbl">${tr('כמה ימים לשמור את הגיבוי הקודם אחרי "להתחיל מכאן"')}<span class="muted">${tr('בין 7 ל־365. אם מקצרים, גיבוי ישן יותר יכול להימחק כבר בניקוי הבא')}</span></span>
        <input class="note-in" type="number" min="7" max="365" data-ltr data-backup-hold-days aria-label=${tr('כמה ימים לשמור את הגיבוי הקודם אחרי "להתחיל מכאן"')} ?disabled=${!isApi() || !h.canEdit || h.backupMinBusy} .value=${String(holdDays(h))} @change=${(e: Event) => void saveHoldDays(h, e.target as HTMLInputElement)} /></div>
      <div class="row" data-backup-local-scope-row><span class="lbl">${obr('localScope')}<span class="muted">${obr('localScopeHint')}</span></span>
        <sw-toggle controlled data-backup-local-scope ?checked=${scopeFromSetting(h.settings?.['backup.local_restore_scope']) === 'project+access'} ?disabled=${!isApi() || !h.canEdit || h.localSafetyBusy}
          label=${obr('localScope')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => void toggleLocalScope(h, e.detail.checked)}></sw-toggle></div>
      <div class="row" data-backup-local-safety-row><span class="lbl">${obr('localSafety')}<span class="muted">${obr('localSafetyHint')}</span></span>
        <sw-toggle controlled data-backup-local-safety ?checked=${localSafetyOn(h.settings?.['backup.safety_before_local_restore'])} ?disabled=${!isApi() || !h.canEdit || h.localSafetyBusy}
          label=${obr('localSafety')} labelHidden @change=${(e: CustomEvent<{ checked: boolean }>) => void toggleLocalSafety(h, e.detail.checked)}></sw-toggle></div>
      ${renderUploadRow(h)}
      ${renderMeterBackup(h)}
      ${renderStoppedRestore(h)}
      ${renderSizeNotes(h)}
      ${h.backupMsg ? html`<div class="msg ok" role="status" data-backup-msg><sw-icon name="check" size=${13}></sw-icon>${h.backupMsg}</div>${h.restoredWithout?.msg === h.backupMsg ? html`<sw-backup-left-out when="restored" .codes=${h.restoredWithout.codes} data-restored-left-out></sw-backup-left-out><sw-restore-sign-in .keys=${h.restoredWithout.signIn}></sw-restore-sign-in>` : nothing}` : nothing}
      ${h.errorOf('backup') && !h.restoreTarget ? html`<div class="msg err" role="alert" data-backup-error><sw-icon name="warning" size=${13}></sw-icon>${h.errorOf('backup')}</div>` : nothing}
      ${!isApi()
        ? html`<div class="muted">${tr('נתוני הדגמה: הגיבויים עובדים מול השרת.')}</div>`
        : h.backups === null
          ? html`<sw-state-panel compact state="loading"></sw-state-panel>`
          : list.length
            ? html`<div class="blist" data-backups>${renderTotal(h)}${list.map((b) => renderBackupRow(h, b))}</div>`
            : h.loadFailed.backup // LOWS-FRONTEND-2550 (review SCR-47): the backup read's own failure - `loadFailed` itself (an object) was always true
              ? html`<sw-state-panel compact state="error" heading=${tr('רשימת הגיבויים לא נטענה')} hint=${h.loadFailed.backup} actionLabel=${tr('נסו שוב')} @action=${() => void h.loadBackups()}></sw-state-panel>`
              : html`<sw-state-panel icon="history" compact state="empty" heading=${tr('עדיין אין גיבויים')} hint=${tr('הראשון ייווצר אוטומטית לפני העדכון הבא, או עכשיו בלחיצה.')}></sw-state-panel>`}
    </sw-card>
    ${isApi() && can('backup.manage') ? html`<sw-offbox-backup data-offbox-section @backups-changed=${() => void h.loadBackups()}></sw-offbox-backup>` : nothing}
    ${isApi() && can('system.configure') ? html`<sw-legacy-import data-legacy-section @backups-changed=${() => void h.loadBackups()}></sw-legacy-import>` : nothing}
    <sw-card heading=${tr('אוטומטי ו־Rollback')}>
      <div class="row"><span class="lbl">${tr('לפני כל עדכון גרסה')}<span class="muted">${tr('עותק של הנתונים נכתב לפני שהגרסה החדשה נוגעת במסד; נשמרים {v} האחרונים', { v: h.backupPolicy['auto-pre-upgrade'] ?? 5 })}</span></span><sw-badge kind="live" label=${tr('פעיל')}></sw-badge></div>
      <div class="row"><span class="lbl">${tr('יומי')}<span class="muted">${tr('עותק אחד ביום, נשמרים {v} האחרונים', { v: h.backupPolicy['auto-daily'] ?? 7 })}</span></span><sw-badge kind="live" label=${tr('פעיל')}></sw-badge></div>
      <div class="row"><span class="lbl">Rollback<span class="muted">${tr('קודם משחזרים כאן את הגיבוי "לפני עדכון" (החלפה), ורק אחר כך מתקינים את הגרסה הקודמת')}</span></span><span class="ltr">${h.version || '…'}</span></div>
      <div class="row"><span class="lbl">${tr('גיבוי Home Assistant')}<span class="muted">${tr('ה־Add-on מוגדר backup: hot, ולכן /data (כולל הגיבויים האלה) נכלל גם בגיבוי המלא של HA')}</span></span></div>
    </sw-card>
  </div>
  ${h.restoreTarget ? renderRestoreDialog(h, h.restoreTarget) : nothing}
  ${h.removeTarget ? renderRemoveDialog(h, h.removeTarget) : nothing}
  ${h.sizeHelp === null ? nothing : renderSizeHelp(h, h.sizeHelp)}`;
}

SystemDiagnostics.tabViews.backup = renderBackup;
