import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// CONTROLLED-TOGGLES-2540: a source guard next to the behaviour spec (evidence-controlled-toggles-2540.spec.ts). Every switch below saves at
// once when it is pressed; it must be a `controlled` sw-toggle (HONEST-STATES-2540), so a refused or failed save never leaves it on a state
// that was not saved. The guard counts the controlled switches per file: a later edit that drops the attribute (or a copy of the row
// that forgets it) fails here. The number is the switches of that file that save at once - the file's draft switches (edited, then saved
// with a button) stay plain on purpose.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

/** The opening tags of the sw-toggle elements in a file (the tag runs to the first `>` outside a `${...}` expression). */
function toggleTags(file: string): string[] {
  const s = fs.readFileSync(path.join(SRC, file), 'utf8');
  const out: string[] = [];
  let at = s.indexOf('<sw-toggle');
  while (at >= 0) {
    let i = at + '<sw-toggle'.length;
    let depth = 0;
    for (; i < s.length; i += 1) {
      if (s.startsWith('${', i)) { depth += 1; i += 1; continue; }
      const c = s[i];
      if (c === '{' && depth) depth += 1;
      else if (c === '}' && depth) depth -= 1;
      else if (c === '>' && depth === 0 && s[i - 1] !== '=') break;
    }
    out.push(s.slice(at, i + 1));
    at = s.indexOf('<sw-toggle', i);
  }
  return out;
}

/** The tag with every `${...}` expression cut out - what is left are the plain attributes. */
function plainAttrs(tag: string): string {
  let out = '';
  let depth = 0;
  for (let i = 0; i < tag.length; i += 1) {
    if (tag.startsWith('${', i)) { depth += 1; i += 1; continue; }
    const c = tag[i];
    if (depth) {
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      continue;
    }
    out += c;
  }
  return out;
}
/** FIX-FE3-2571 (FE3-15): `controlled` counts wherever it stands among the attributes (it counted only as the FIRST one). */
const isControlled = (tag: string): boolean => /\scontrolled(?=[\s>/]|$)/.test(plainAttrs(tag));

const controlledIn = (file: string) => toggleTags(file).filter(isControlled).length;

function guard(family: string, files: Record<string, number>) {
  test(`${family}: every switch that saves at once is controlled`, () => {
    for (const [file, n] of Object.entries(files)) expect(controlledIn(file), file).toBe(n);
  });
}

guard('schedules', {
  'components/wk-schedule-exec.ts': 1, // the "status in WisKey" switch (PUT schedules/execution/settings)
  'components/device-activity.ts': 1, // a schedule's enable switch in the device sheet
});

guard('tickets settings', {
  'tickets/settings-channel.ts': 5, // the message channel: on, buttons, e-mail fallback, phone check, managers' full numbers
  'tickets/settings-costs.ts': 1,
  'tickets/settings-dept.ts': 9, // active, open to all, member notify, priority active, history, auto close, own links / hours, template active
  'tickets/settings-message-templates.ts': 1,
  'tickets/settings-rules.ts': 1, // the rules' master switch (a rule's own switch is a draft)
  'tickets/settings-visits.ts': 1,
  'tickets/reports-settings.ts': 1,
  'tickets/intake-settings.ts': 3, // toggle(), the stickers' switch, the classifier
  'tickets/notify-matrix.ts': 2,
  'tickets/handlers-members.ts': 3,
  'tickets/staff-mine.ts': 1,
  'screens/system-tickets.ts': 5, // the module switch, urgent is critical, arrival schedule, question badge, vendor uploads
});

guard('module settings', {
  'maintenance/settings.ts': 4, // the module, emergency readiness, reminders, missing insurance
  'temperature/temp-settings.ts': 1, // an alert kind's switch (the rule switches are a draft)
  'screens/insights-settings.ts': 2, // the insight switches, the building report delivery
  'elevators/elevator-alerts.ts': 1,
  'components/frigate-auto-profile.ts': 1, // the auto-apply consent
  'screens/investigate-rules.ts': 1, // a rule's on / off in the list
  'screens/devices-type-admin.ts': 1, // "may be turned on in bulk"
});

guard('system settings', {
  'screens/system-announcements.ts': 9, // quiet, notify, screens, screens default, a screen allowed, translate, a speaker, announcements, pause music
  'screens/system-building-presence.ts': 3,
  'screens/system-calendars.ts': 1, // a calendar's approval (the settings switches save optimistically and put themselves back)
  'calendars/connect-dialogs.ts': 1, // a feed's remote address (on waits for the confirmation)
  'screens/system-cast.ts': 5,
  // SETTINGS-SPLIT-2640: the three switches of screens/system-diagnostics.ts moved with their tabs' rows into the view modules
  'screens/system-diagnostics-backup-view.ts': 2, // the local restore scope, the safety backup
  'screens/system-diagnostics-support-view.ts': 1, // the first-run guide
  'screens/system-fleet-report.ts': 1,
  'screens/system-local-users.ts': 1, // a passkey as the first factor
  'screens/system-multimedia.ts': 2, // a device public, the module
  'screens/system-multimedia-players.ts': 4,
  'screens/media-admin-list.ts': 1, // a device approved
  'screens/system-notices.ts': 5, // the module, remote boards, the places tree, own news, a board on
  'notices/info-sources.ts': 1,
  'screens/system-transit.ts': 3,
  'screens/presence-opt-out.ts': 1,
});

guard('security and integration cards', {
  'components/sw-offbox-backup.ts': 2, // a target on / off, the monthly drill (the restore scope saves optimistically; the form is a draft)
  'components/sw-bridge-key-card.ts': 1,
  'components/sw-partner-api-card.ts': 1,
  'screens/messaging-pacing-card.ts': 1,
  'screens/messaging-policy-card.ts': 1,
  'screens/wa-installed-card.ts': 1,
  'components/media-ma-connection.ts': 1,
});

guard('home administration', {
  // FIX-FE-2570 (deep review 2.56 FE-02, 2.57 FE2-17): visitor invitations, wall rest, wall night, and per person: may switch, home only,
  // wall panel mode, guests (the behaviour test is fix-fe-2570.spec.ts: a refused save leaves each on the server's state)
  'home/sw-home-admin.ts': 7,
});

// FIX-FE-2570 (deep review 2.57 FE2-17): the per-file counts above only see the files on the list - sw-home-admin.ts was missing and its
// seven save-at-once switches stayed uncontrolled while the guard passed. This part finds the switches itself: every sw-toggle in src whose
// `@change` expression calls a save / put / post / patch / apply function is a save-at-once switch and must be `controlled`.
// KNOWN_UNCONTROLLED is a ratchet of the ones that matched when the discovery was added (not reviewed one by one here: some save
// optimistically and put themselves back, as generator/gen-routing.ts does with live() + a reload). A count may only go down; a new file
// or a higher count fails. FIX-FE3-2571 (FE3-15): a switch whose handler is a named method of the same file (`this.toggle(...)`) is seen
// too when that method saves, `controlled` counts in any position, and a count that went down must be lowered here (the ratchet tightens).
const SAVES_AT_ONCE = /@change=\$\{[\s\S]*?(\bsave\w*\(|\bput\w*\(|\bpost\w*\(|\bpatch\w*\(|\bset\w*Setting|\bapply\w*\()/;
const SAVE_CALL = /(\bsave\w*\(|\bput\w*\(|\bpost\w*\(|\bpatch\w*\(|\bset\w*Setting|\bapply\w*\()/;

/** The body of the class method / arrow property `name` in `src` (from its head to the matching brace), or '' when there is none. */
function methodBody(src: string, name: string): string {
  // SETTINGS-SPLIT-2640: also a module function (`async function toggleX(h: Host, on: boolean) {`, a settings tab's view module)
  const head = new RegExp(`\\n\\s*(?:(?:private|protected|public|static|readonly|override)\\s+)*(?:async\\s+)?(?:function\\s+)?${name}\\s*(?:=\\s*(?:async\\s*)?\\([^)]*\\)[^=\\n{]*=>\\s*|\\([^)]*\\)[^{\\n;]*)\\{`);
  const m = head.exec(src);
  if (!m) return '';
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}' && --depth === 0) return src.slice(m.index, i + 1);
  }
  return '';
}

/** The `@change=${...}` expression of a tag ('' without one). */
function changeExpr(tag: string): string {
  const at = tag.indexOf('@change=${');
  if (at < 0) return '';
  let depth = 1;
  for (let i = at + '@change=${'.length; i < tag.length; i += 1) {
    if (tag[i] === '{') depth += 1;
    else if (tag[i] === '}' && --depth === 0) return tag.slice(at + '@change=${'.length, i);
  }
  return '';
}

/** FIX-FE3-2571 (FE3-15): a switch saves at once when its `@change` calls a save / put / post / patch / apply function itself, OR calls a
 * method of the same file (`this.toggle(e)`, `this.onSvc`) whose body does - the discovery saw only the first form. */
function savesAtOnce(tag: string, src: string): boolean {
  if (SAVES_AT_ONCE.test(tag)) return true;
  for (const m of changeExpr(tag).matchAll(/\bthis\.(\w+)\b/g)) if (SAVE_CALL.test(methodBody(src, m[1]))) return true;
  // SETTINGS-SPLIT-2640: a view module's function that takes the screen first (`toggleLocalScope(h, e.detail.checked)`)
  for (const m of changeExpr(tag).matchAll(/(?<![.\w])(\w+)\(h\b/g)) if (SAVE_CALL.test(methodBody(src, m[1]))) return true;
  return false;
}
// FIX-FE3-2571 (FE3-15): the named-method discovery added frigate-camera-control (2, an `undo` puts the switch back), frigate-control-
// settings (1, `el.checked = !on` in the catch), nvr-writes-switch (1, shows the server's state until it answers), system-security-privacy-
// masks (1, `switchPress`), system-schedules +2 (mark / disarm, revert - sampled by the review) and wiskey-person-editor +1 (a draft) -
// each read: none leaves a refused save shown as saved.
// ALARM-PROCEDURE-2660 (gate 2640r1): incidents/procedures-editor +1 (a draft, like wiskey-person-editor) - the procedure's "active"
// switch calls this.patch(), which only edits the editor's draft; the separate שמירה button (save(): create / updateProcedure) commits it.
const KNOWN_UNCONTROLLED: Record<string, number> = {
  'components/frigate-camera-control.ts': 2,
  'components/frigate-control-settings.ts': 1,
  'components/notify-whatsapp-section.ts': 1,
  'components/nvr-writes-switch.ts': 1,
  'components/sw-offbox-backup.ts': 1,
  'door-windows/event-rules.ts': 2,
  'generator/gen-routing.ts': 2,
  'incidents/procedures-editor.ts': 1,
  'screens/automation-ext-forms.ts': 1,
  'screens/devices-layout.ts': 2,
  'screens/multimedia-remote-editor.ts': 1,
  'screens/plan-studio-panel.ts': 1,
  'screens/system-call-banner.ts': 1,
  'screens/system-calendars.ts': 3,
  'screens/system-notifications.ts': 1,
  'screens/system-presence.ts': 3,
  'screens/system-schedules.ts': 3,
  'screens/system-security-privacy-masks.ts': 1,
  'screens/wiskey-person-editor.ts': 2,
  'temperature/wizard.ts': 2,
};

function sourceFiles(dir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...sourceFiles(dir, r));
    else if (e.name.endsWith('.ts')) out.push(r);
  }
  return out;
}

test('FE2-17: a switch that saves at once is controlled wherever it is (found, not listed)', () => {
  const found: Record<string, number> = {};
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(path.join(SRC, file), 'utf8');
    if (!src.includes('<sw-toggle')) continue;
    const n = toggleTags(file).filter((t) => !isControlled(t) && savesAtOnce(t, src)).length;
    if (n) found[file] = n;
  }
  expect(found['home/sw-home-admin.ts'] ?? 0, 'home/sw-home-admin.ts (FE-02)').toBe(0);
  const over = Object.entries(found).filter(([f, n]) => n > (KNOWN_UNCONTROLLED[f] ?? 0)).map(([f, n]) => `${f}: ${n} (known ${KNOWN_UNCONTROLLED[f] ?? 0})`);
  expect(over, 'a save-at-once sw-toggle without `controlled`').toEqual([]);
  // FIX-FE3-2571 (FE3-15): the ratchet tightens - a count that went down (a switch made controlled, or removed) must be lowered here
  const under = Object.entries(KNOWN_UNCONTROLLED).filter(([f, n]) => (found[f] ?? 0) < n).map(([f, n]) => `${f}: ${found[f] ?? 0} (known ${n})`);
  expect(under, 'fewer uncontrolled switches than listed: lower KNOWN_UNCONTROLLED').toEqual([]);
});

// FIX-FE3-2571 (FE3-15): the discovery itself, on made-up sources - each shape the third review found invisible must be caught
test('FE3-15: the discovery sees a named-method save and `controlled` in any position, and leaves a draft switch alone', () => {
  const src = [
    'class X {',
    '  private async toggle(e: Event) {',
    '    await this.saveThing((e.target as HTMLInputElement).checked);',
    '  }',
    '  private onDraft = (e: Event) => {',
    '    this.draft = { ...this.draft, on: (e.target as HTMLInputElement).checked };',
    '  };',
    '}',
  ].join('\n');
  expect(savesAtOnce('<sw-toggle .checked=${this.on} @change=${(e: Event) => this.toggle(e)}>', src), 'a named method that saves').toBe(true);
  expect(savesAtOnce('<sw-toggle .checked=${this.on} @change=${this.toggle}>', src), 'the method passed itself').toBe(true);
  expect(savesAtOnce('<sw-toggle .checked=${this.on} @change=${(e: Event) => this.onDraft(e)}>', src), 'a draft-only handler').toBe(false);
  expect(isControlled('<sw-toggle .checked=${this.on} controlled @change=${(e: Event) => this.toggle(e)}>'), '`controlled` after another attribute').toBe(true);
  expect(isControlled('<sw-toggle controlled .checked=${x}>'), 'first').toBe(true);
  expect(isControlled('<sw-toggle .label=${"x controlled y"} @change=${(e: Event) => this.toggle(e)}>'), 'the word inside an expression').toBe(false);
});
