import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-dropdown';
import type { DropdownChange } from '../components/sw-dropdown';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { ApiError, describeError } from '../api/client';
import { canAnywhere, isApi } from '../api/session';
import {
  actionOutcome,
  createIntercomPerson,
  deleteIntercomPerson,
  generateIntercomPin,
  getIntercomEditorContext,
  getIntercomPersonForEdit,
  updateIntercomPerson,
  type DisplayZone,
  type IntercomCardDraft,
  type IntercomEditorContext,
  type IntercomEditorPerson,
  type IntercomPersonDraft,
} from '../api/intercom';
import './wiskey-card-capture';
import { localInput, resolveLocalInput, syncBadge, t, UTC_ZONE } from './wiskey-format'; // CR-WISKEY-NOTIF-2443: syncBadge moved here from wiskey-people (an import cycle)
import {
  MAX_DATES,
  MAX_PERIODS,
  WEEK_ORDER,
  categoryProblem,
  stateOfReply,
  timingFormOf,
  timingPatch,
  timingProblem,
  type Category,
  type TimingForm,
} from '../access-control/people-writes-logic';
import { wt, type WritesKey } from '../i18n/access-writes';
import { dateInputLang } from '../api/day-format';
import { checkPin } from '../api/station-people';
import { pinWorthChecking } from '../access-control/station-people-logic';
import { st } from '../i18n/station-people';
import { tr } from '../i18n/msg/wiskey';
import { fill } from '../i18n/core';
// STATION-CAPS-2600: users, cards and PIN are offered only on the stations that report them (today's behaviour while not reported)
import { loadStationCaps } from '../api/station-capabilities';
import { blockedText, can, capsNote, capsView, LEGACY_VIEW, type CapsView } from '../access-control/station-caps-logic';

/** The browser's own check of an IANA zone name (the server checks it again with the zone database). */
function validZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** A card row of the draft: a saved card (by `id`, its number masked by WisKey) or a new one typed here. */
interface CardRow {
  key: string;
  id?: string;
  masked_number?: string;
  card_no: string;
  label: string;
  enabled: boolean;
}

interface Assignment {
  enabled: boolean;
  allowed_locks: number[];
  sync_state: string | null;
}

/** WisKey panel.ts `Draft`, reduced to this slice: identity, phone, active, validity, PIN (undefined = unchanged,
 * null = remove, a string = set), cards and station assignments. */
interface Draft {
  employee_no: string;
  display_name: string;
  phone: string;
  active: boolean;
  pin?: string | null;
  confirm_pin: string;
  cards: CardRow[];
  /** The effective state per station as shown (WisKey `refreshDraftPermissions`): the checkbox and its relays. */
  assignments: Record<string, Assignment>;
  /** WisKey `permission_overrides`: the personal allow / deny per station; a station a group grants and the user
   * leaves alone has none. Every toggle here sets one (WisKey `setPersonalPermission`). */
  overrides: Record<string, 'allow' | 'deny'>;
  /** CR-036 S11: the access category; a visitor / contractor needs a responsible person (and an end date). */
  category: Category;
  responsible: string;
  purpose: string;
  /** CR-036 S11: when the person may enter (the proposal or the system-enforced policy; a device-enforced one is shown only). */
  timing: TimingForm;
}

type Busy = '' | 'save' | 'sync' | 'delete' | 'pin';
type Tone = 'err' | 'warn' | 'info';

/** WisKey panel.ts `edit()`: a new person gets a random nine-digit employee number (100000000 + uint32 % 900000000). */
function randomEmployeeNo(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(100000000 + (n[0] % 900000000));
}

let rowSeq = 0;
const rowKey = () => `row-${++rowSeq}`;

/** WisKey phone.ts `mobileDisplay`: an Israeli mobile number typed as digits is shown as 05X-xxx-xxxx; anything else
 * is kept as typed (WisKey's backend normalises on save). */
export function mobileDisplay(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (/^05\d{8}$/.test(digits) && /^[\d\s()-]*$/.test(value)) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return value;
}

/**
 * WisKey tab: the person editor (CR-005 phase 2, slice A1, `access.people.manage`). Ported from the owner's WisKey
 * frontend - panel.ts `editorBody()` (the person, validity, PIN, cards and assignments fieldsets), `edit()` (the draft),
 * `save()` (the validation order and the save payload) and `removeUser()` (the delete confirmation naming the stations)
 * - with `hass.callWS` replaced by the SMPLWISE API (which validates the draft again, audits every save under the
 * SMPLWISE user and classifies WisKey's answer) and WisKey's styles by SMPLWISE's components.
 *
 * What this slice deliberately leaves to the next ones, and says so on the form instead of showing disabled stubs:
 * custom profile fields, groups, onboarding templates and photos (A3), weekly / dates schedules and station-native
 * enforcement (A3; a person who has one keeps it - this editor never sends timing keys) and the USB wedge. The live
 * PIN availability check is not offered (owner decision 8): a taken PIN is reported by WisKey at save time and
 * "generate unique PIN" gives a free one. Card numbers are shown exactly as WisKey returns them - masked - and only a
 * number typed here is ever a full one; it leaves the form only inside the save.
 *
 * Slice A2: "read card from station" (`access.cards.capture` on top of `access.people.manage`) opens the card-capture
 * dialog (wiskey-card-capture.ts) for a saved person whose draft is unmodified, as WisKey's `editorAction` requires; a
 * card the administrator approves there is stored by WisKey (`cards/capture_confirm`) and the editor reloads the record
 * from WisKey's answer - the collected card appears among the saved cards, masked.
 */
@customElement('wiskey-person-editor')
export class WiskeyPersonEditor extends LitElement {
  /** The person to edit; '' for a new person. */
  @property() userId = '';

  @state() private ctx: IntercomEditorContext | null = null;
  /** STATION-CAPS-2600: the stations' capabilities (today's behaviour until read, and for good with an older WisKey). */
  @state() private caps: CapsView = LEGACY_VIEW;
  @state() private ctxNote = '';
  @state() private original: IntercomEditorPerson | null = null;
  @state() private draft: Draft | null = null;
  @state() private loadError = '';
  @state() private loading = true;
  @state() private timed = false;
  @state() private validityFrom = '';
  @state() private validityUntil = '';
  @state() private busy: Busy = '';
  @state() private error = '';
  @state() private errorCode = '';
  @state() private errorTone: Tone = 'err';
  @state() private outcome: 'refused' | 'unknown' | 'not_sent' | '' = '';
  @state() private pinStatus: '' | 'generated' | 'failed' = '';
  /** A PIN WisKey just generated, shown ONCE in clear for the administrator to hand over (owner decision 2026-09-28,
   * option ב): null as soon as it is copied, hidden, saved or the form closes - Lit then removes it from the DOM, and
   * it stays only in the two password fields for the save. A stored PIN is never shown: WisKey never returns one. */
  @state() private pinReveal: string | null = null;
  @state() private pinCopy: '' | 'copied' | 'manual' = '';
  /** WISKEY-PEOPLE-COMPLETE-2390: whether the typed PIN is free (asked once when the field is left; the value is never kept). */
  @state() private pinCheck: '' | 'checking' | 'free' | 'taken' | 'failed' | 'limited' = '';
  private pinCheckSeq = 0;
  @state() private confirmDelete = false;
  @state() private confirmClose = false;
  @state() private capturing = false;
  @state() private notice = '';
  /** CR-036 S11: the caller's field level on this person (the server's `level`; a new person: the permission anywhere). Below the
   * sensitive level the phone, the PIN, the cards and the responsible person / purpose are not shown and never sent. */
  @state() private sensitive = true;
  /** The person's cards were sent (null = not shown at the caller's level): only then are cards part of a save. */
  private cardsKnown = true;
  private baseline = '';
  private generation = 0;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.generation++;
  }

  private get zone(): DisplayZone {
    return this.ctx?.default_zone ?? UTC_ZONE;
  }

  private get isNew(): boolean {
    return !this.userId;
  }

  // ------------------------------------------------------------------ loading

  /** The editor context (a fresh overview read) and, for an existing person, the record for editing (`users/get`). */
  private async load() {
    const generation = ++this.generation;
    this.loading = true;
    this.loadError = '';
    try {
      void loadStationCaps().then((r) => (this.caps = capsView(r)));
      const [ctx, person] = await Promise.all([getIntercomEditorContext(), this.isNew ? null : getIntercomPersonForEdit(this.userId)]);
      if (generation !== this.generation) return;
      if (ctx.context) this.ctx = ctx.context;
      else this.ctxNote = ctx.state === 'unsupported' ? tr('בקרת הכניסה המותקנת אינה מכירה את הפקודות הנדרשות.') : tr('נתוני התחנות לא נטענו ({reason}).', { reason: ctx.last_error ?? ctx.state });
      if (!this.isNew) {
        if (!person?.person) {
          this.loadError = tr('הרשומה לא נטענה ({reason}).', { reason: person?.last_error ?? person?.state ?? 'error' });
          return;
        }
        this.edit(person.person);
      } else {
        this.edit(null);
      }
    } catch (err) {
      if (generation !== this.generation) return;
      this.loadError = err instanceof ApiError && err.code === 'intercom_person_not_found' ? tr('האדם הזה לא נמצא (ייתכן שנמחק).')
        : err instanceof ApiError && err.code === 'intercom_person_scope' ? wt('err.scope') : describeError(err);
    } finally {
      if (generation === this.generation) this.loading = false;
    }
  }

  /** WisKey `edit(user?)`: build the draft and its baseline (unsaved-change detection). */
  private edit(user: IntercomEditorPerson | null) {
    this.original = user;
    this.pinStatus = '';
    this.hidePin();
    this.notice = '';
    this.error = '';
    this.errorCode = '';
    this.outcome = '';
    const zoneName = this.zone.kind === 'iana' ? this.zone.name : 'UTC';
    if (user) {
      this.sensitive = user.level !== 'names'; // the server's level (absent from an older server: everything it sent is shown)
      this.cardsKnown = user.cards !== null;
      const category = user.access_category === 'visitor' || user.access_category === 'contractor' ? user.access_category : 'staff';
      this.draft = {
        employee_no: user.employee_no ?? '',
        display_name: user.display_name,
        phone: user.phone ?? '',
        active: user.active,
        confirm_pin: '',
        cards: (user.cards ?? []).map((c) => ({ key: c.id, id: c.id, masked_number: c.masked_number, card_no: '', label: c.label, enabled: c.enabled })),
        assignments: Object.fromEntries(user.stations.map((s) => [s.station_id, { enabled: s.enabled, allowed_locks: [...s.doors], sync_state: s.sync_state }])),
        overrides: { ...user.permission_overrides },
        category,
        responsible: user.responsible_person ?? '',
        purpose: user.access_purpose ?? '',
        timing: timingFormOf(user, zoneName),
      };
      this.timed = !!user.valid_from;
      this.validityFrom = localInput(user.valid_from, this.zone);
      this.validityUntil = localInput(user.valid_until, this.zone);
    } else {
      this.sensitive = !isApi() || canAnywhere('access.people.sensitive');
      this.cardsKnown = true;
      this.draft = { employee_no: randomEmployeeNo(), display_name: '', phone: '', active: true, confirm_pin: '', cards: [], assignments: {}, overrides: {},
                     category: 'staff', responsible: '', purpose: '', timing: timingFormOf(null, zoneName) };
      this.timed = false;
      this.validityFrom = '';
      this.validityUntil = '';
    }
    this.baseline = this.snapshot();
  }

  private snapshot(): string {
    return JSON.stringify([this.draft, this.timed, this.validityFrom, this.validityUntil]);
  }

  private get dirty(): boolean {
    return !!this.draft && this.snapshot() !== this.baseline;
  }

  private patch<K extends keyof Draft>(key: K, value: Draft[K]) {
    if (!this.draft) return;
    this.draft = { ...this.draft, [key]: value };
  }

  // ------------------------------------------------------------------ PIN

  /** WisKey `pinBlocked()`: a selected station whose keypad PIN cannot be written blocks PIN edits. STATION-CAPS-2600: so does a selected
   * station that does not report PIN writes as supported (no Hikvision assumption once WisKey reports capabilities). */
  private pinBlocked(): boolean {
    if (!this.draft || !this.ctx) return false;
    return this.ctx.stations.some((s) => this.draft!.assignments[s.id]?.enabled && (s.pin_writable === false || !can(this.caps, s.id, 'writes_pin').allowed));
  }

  private async generatePin() {
    if (!this.draft || this.busy) return;
    this.busy = 'pin';
    this.pinStatus = '';
    this.hidePin();
    this.error = '';
    try {
      const r = await generateIntercomPin(this.userId);
      if (r.pin) {
        this.draft = { ...this.draft, pin: r.pin.pin, confirm_pin: r.pin.pin };
        this.pinStatus = 'generated';
        this.pinCheck = '';
        this.pinReveal = r.pin.pin;
      } else {
        this.pinStatus = 'failed';
        this.setError(r.last_error === 'pin_generation_failed' ? t('pin_generation_failed') : `${t('pin_generation_failed')} (${r.last_error ?? r.state})`, 'err', r.last_error ?? r.state);
      }
    } catch (err) {
      this.pinStatus = 'failed';
      this.setError(describeError(err), 'err', err instanceof ApiError ? err.code : 'error');
    } finally {
      this.busy = '';
    }
  }

  /** Copy the revealed PIN (the Clipboard API - only in a secure context, so HA over plain http has none) and hide it.
   * Without the API, or when the browser refuses, the PIN stays shown with a note to copy it by hand and hide it. */
  private async copyPin() {
    const pin = this.pinReveal;
    if (!pin) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(pin);
      if (this.pinReveal !== pin) return;
      this.pinReveal = null;
      this.pinCopy = 'copied';
    } catch {
      if (this.pinReveal === pin) this.pinCopy = 'manual';
    }
  }

  private hidePin() {
    this.pinReveal = null;
    this.pinCopy = '';
  }

  /** WISKEY-PEOPLE-COMPLETE-2390: a duplicate PIN is caught before the save - asked once when the PIN field is left, for a holder of the
   * sensitive level only (the server checks it too, and limits how often). A failure is only advice: the save still checks. */
  private async checkPinFree() {
    const pin = this.draft?.pin;
    const seq = ++this.pinCheckSeq;
    if (!isApi() || !canAnywhere('access.people.sensitive') || !pinWorthChecking(pin)) {
      this.pinCheck = '';
      return;
    }
    this.pinCheck = 'checking';
    try {
      const r = await checkPin(this.userId, pin as string);
      if (seq !== this.pinCheckSeq) return;
      this.pinCheck = r.available === true ? 'free' : r.available === false ? 'taken' : 'failed';
    } catch (err) {
      if (seq !== this.pinCheckSeq) return;
      this.pinCheck = err instanceof ApiError && err.status === 429 ? 'limited' : 'failed';
    }
  }

  // ------------------------------------------------------------------ validity

  /** WisKey `readValidity()`: the two `datetime-local` inputs in the HA zone as instants; a known instant is kept when
   * its displayed value is unchanged. Throws the i18n key of the clock error. */
  private readValidity(): { from: string; until: string } {
    const from = resolveLocalInput(this.validityFrom, this.zone, this.original?.valid_from ?? undefined);
    const until = resolveLocalInput(this.validityUntil, this.zone, this.original?.valid_until ?? undefined);
    if (!from || !until) throw new Error('invalid_validity');
    return { from, until };
  }

  // ------------------------------------------------------------------ save

  private setError(text: string, tone: Tone, code = '', outcome: '' | 'refused' | 'unknown' | 'not_sent' = '') {
    this.error = text;
    this.errorTone = tone;
    this.errorCode = code;
    this.outcome = outcome;
  }

  /** WisKey `save()`: validation in its order, then the payload as WisKey's own editor builds it (this slice's fields),
   * sent as create or update. */
  private async save(syncNow: boolean) {
    const draft = this.draft;
    if (!draft || this.busy) return;
    this.hidePin(); // saving ends the one-time reveal
    this.error = '';
    this.errorCode = '';
    this.outcome = '';
    let validity: { from: string; until: string } | null = null;
    if (this.timed) {
      try {
        validity = this.readValidity();
      } catch (e) {
        this.setError(t((e as Error).message), 'err', (e as Error).message);
        return;
      }
    }
    if (draft.pin && draft.pin !== draft.confirm_pin) {
      this.setError(t('pin_mismatch'), 'err', 'pin_mismatch');
      return;
    }
    if (validity && Date.parse(validity.from) >= Date.parse(validity.until)) {
      this.setError(t('invalid_validity'), 'err', 'invalid_validity');
      return;
    }
    const form = this.renderRoot.querySelector<HTMLFormElement>('form');
    if (form && !form.reportValidity()) {
      this.setError(t('field_required'), 'err', 'field_required');
      return;
    }
    const zoneName = this.zone.kind === 'iana' ? this.zone.name : 'UTC';
    const timingIssue = timingProblem(draft.timing, validZone);
    if (timingIssue) {
      this.setError(wt(timingIssue), 'err', timingIssue);
      return;
    }
    const categoryIssue = this.sensitive ? categoryProblem(draft.category, draft.responsible, !!validity) : null;
    if (categoryIssue) {
      this.setError(wt(categoryIssue), 'err', categoryIssue);
      return;
    }
    const data: IntercomPersonDraft = {
      display_name: draft.display_name,
      active: draft.active,
      valid_from: validity ? validity.from : null,
      valid_until: validity ? validity.until : null,
      // WisKey panel.ts save(): the personal overrides, the relays of the ENABLED stations, and the policy revision the
      // editor loaded - never the legacy absolute `assignments`, under which WisKey keeps an existing station's previous
      // relays (review B1)
      permission_overrides: { ...draft.overrides },
      door_permissions: Object.fromEntries(
        Object.entries(draft.assignments)
          .filter(([, a]) => a.enabled)
          .map(([id, a]) => [id, [...a.allowed_locks].sort()]),
      ),
      ...timingPatch(draft.timing, this.original, zoneName),
    };
    // CR-036 S11: a field the caller was not shown is never sent (it would overwrite a value they cannot see, and the server
    // refuses a sensitive field below the sensitive level): the employee number when hidden, the phone, cards, PIN, the
    // responsible person and purpose below the sensitive level
    if (this.isNew || this.original?.employee_no !== null) data.employee_no = draft.employee_no;
    if (this.isNew || draft.category !== (this.original?.access_category ?? 'staff')) data.access_category = draft.category;
    if (this.sensitive) {
      data.phone = draft.phone ?? '';
      if (this.isNew || draft.responsible !== (this.original?.responsible_person ?? '')) data.responsible_person = draft.responsible;
      if (this.isNew || draft.purpose !== (this.original?.access_purpose ?? '')) data.access_purpose = draft.purpose;
      if (this.cardsKnown) data.cards = draft.cards.map<IntercomCardDraft>((c) => (c.id ? { id: c.id, label: c.label, enabled: c.enabled } : { card_no: c.card_no, label: c.label, enabled: c.enabled }));
      if (draft.pin !== undefined) data.pin = draft.pin;
    }
    if (typeof this.ctx?.profile_policy?.revision === 'number') data.access_policy_revision = this.ctx.profile_policy.revision;
    this.busy = syncNow ? 'sync' : 'save';
    try {
      const r = this.isNew ? await createIntercomPerson(data, syncNow) : await updateIntercomPerson(this.userId, this.original?.revision ?? 0, data, syncNow);
      if (!r.person) throw new Error('empty reply');
      // the PIN and any typed card number leave memory with the draft: the saved record carries only the masked form
      this.draft = null;
      this.dispatchEvent(new CustomEvent('editor-saved', { detail: { person: r.person, notice: syncNow ? 'saved_sync' : 'saved', note: r.note, pending: stateOfReply(r) === 'pending' }, bubbles: true, composed: true }));
    } catch (err) {
      this.showFailure(err);
    } finally {
      this.busy = '';
    }
  }

  /** How a failed save reads: WisKey's named refusals by their WisKey text; anything not structurally "not sent" or
   * "refused" is "outcome unknown", in amber, with the reload advice (never a reassurance that nothing happened). */
  private showFailure(err: unknown) {
    const outcome = actionOutcome(err);
    const code = err instanceof ApiError ? err.code : 'error';
    if (outcome === 'unknown') {
      this.setError(wt('res.unknown'), 'warn', code, 'unknown');
      return;
    }
    const known: Record<string, WritesKey> = {
      intercom_person_scope: 'err.scope', intercom_field_level: 'err.field', intercom_approval_required: 'err.approval', intercom_person_archived: 'err.archived',
      intercom_responsible_required: 'err.guest', intercom_pin_interactive_only: 'err.pin_interactive', intercom_busy: 'err.busy', intercom_rate_limited: 'err.busy',
      intercom_unavailable: 'err.unavailable', intercom_duplicate_command: 'err.duplicate', expired: 'err.expired',
    };
    if (code === 'intercom_pin_conflict') this.setError(t('pin_conflict'), 'err', code, outcome);
    else if (code === 'intercom_revision_conflict') this.setError(t('revision_conflict'), 'err', code, outcome);
    else if (code === 'intercom_card_conflict') this.setError(t('card_conflict'), 'err', code, outcome);
    else if (code === 'intercom_employee_conflict') this.setError(t('employee_conflict'), 'err', code, outcome);
    else if (known[code]) this.setError(wt(known[code]), 'err', code, outcome);
    else this.setError(describeError(err), 'err', code, outcome);
  }

  /** After a revision conflict or an unknown outcome: the fresh record replaces the draft (the edits are not merged
   * over someone else's - the user types them again against the current revision). */
  private async reload() {
    if (this.isNew) return;
    this.loading = true;
    this.draft = null;
    await this.load();
  }

  // ------------------------------------------------------------------ delete

  /** WisKey `editorAction` + `removeUser`: only an unmodified draft, and only after the confirmation that names the
   * number of stations the removal is scheduled on (the assignments; pending revocations WisKey may add are not served). */
  private askDelete() {
    if (this.dirty) {
      this.setError(t('profile_save_first'), 'err', 'profile_save_first');
      return;
    }
    this.confirmDelete = true;
  }

  private async doDelete() {
    const user = this.original;
    if (!user || this.busy) return;
    this.busy = 'delete';
    this.error = '';
    try {
      const r = await deleteIntercomPerson(user.id, user.revision ?? 0);
      this.confirmDelete = false;
      this.draft = null;
      // an UNKNOWN_EFFECT command: sent, PENDING until the person is gone from the read model (the page checks)
      this.dispatchEvent(new CustomEvent('editor-deleted', { detail: { id: user.id, notice: 'deleted', note: r.note, pending: stateOfReply(r) === 'pending' }, bubbles: true, composed: true }));
    } catch (err) {
      this.confirmDelete = false;
      this.showFailure(err);
    } finally {
      this.busy = '';
    }
  }

  // ------------------------------------------------------------------ close

  private requestClose() {
    if (this.busy) return;
    if (this.dirty) {
      this.confirmClose = true;
      return;
    }
    this.close();
  }

  private close() {
    this.draft = null; // a typed PIN or card number does not outlive the form
    this.hidePin();
    this.dispatchEvent(new CustomEvent('editor-close', { bubbles: true, composed: true }));
  }

  // ------------------------------------------------------------------ assignments

  /** WisKey `setPersonalPermission`: a toggle is a personal allow / deny override, and the shown state follows. */
  private setStation(id: string, enabled: boolean) {
    if (!this.draft) return;
    const current = this.draft.assignments[id];
    const locks = current?.allowed_locks.length ? current.allowed_locks : [1];
    this.draft = {
      ...this.draft,
      assignments: { ...this.draft.assignments, [id]: { enabled, allowed_locks: locks, sync_state: current?.sync_state ?? null } },
      overrides: { ...this.draft.overrides, [id]: enabled ? 'allow' : 'deny' },
    };
  }

  private setLock(id: string, lock: number, on: boolean) {
    if (!this.draft) return;
    const a = this.draft.assignments[id];
    if (!a) return;
    const selected = on ? [...a.allowed_locks, lock].sort() : a.allowed_locks.filter((l) => l !== lock);
    if (!selected.length) this.setStation(id, false); // WisKey: unchecking the last lock denies the station
    else this.patch('assignments', { ...this.draft.assignments, [id]: { ...a, allowed_locks: selected } });
  }

  private setAll(enabled: boolean) {
    if (!this.draft || !this.ctx) return;
    const next = { ...this.draft.assignments };
    const overrides = { ...this.draft.overrides };
    for (const s of this.ctx.stations) {
      if (!s.lock_enabled) continue;
      if (enabled && !next[s.id]?.enabled && !can(this.caps, s.id, 'writes_users').allowed) continue; // STATION-CAPS-2600: not offered there
      const current = next[s.id];
      next[s.id] = { enabled, allowed_locks: current?.allowed_locks.length ? current.allowed_locks : [1], sync_state: current?.sync_state ?? null };
      overrides[s.id] = enabled ? 'allow' : 'deny';
    }
    this.draft = { ...this.draft, assignments: next, overrides };
  }

  // ------------------------------------------------------------------ render

  render() {
    const mode = this.isNew ? 'new' : 'edit';
    // DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the editor is the system's one dialog (sw-dialog xl: the scrim, the opaque box, the
    // title and close button on top, the actions on the bottom, focus trap, focus return). A close request (✕, Escape, the scrim) is
    // cancelled and goes through requestClose(), which asks before discarding unsaved changes.
    return html`<sw-dialog open xl heading=${t(this.isNew ? 'add_user' : 'edit_user')} subheading=${`${this.draft?.display_name || (this.isNew ? t('new_person_heading') : '')} · ${t('editor_intro')}`}
        @beforeclose=${(e: Event) => { e.preventDefault(); this.requestClose(); }}>
        <div class="body" data-wiskey-editor data-wiskey-editor-mode=${mode}>${this.renderBody()}</div>
        ${this.draft ? this.renderFooter() : nothing}
      ${this.confirmDelete ? this.renderDeleteConfirm() : nothing}
      ${this.confirmClose ? this.renderCloseConfirm() : nothing}
      ${this.capturing && this.original && this.ctx
        ? html`<wiskey-card-capture
            .person=${this.original}
            .stations=${this.captureStations()}
            @capture-close=${() => (this.capturing = false)}
            @capture-saved=${(e: CustomEvent<{ person: IntercomEditorPerson; note: string }>) => this.captured(e.detail.person, e.detail.note)}
            @capture-reload=${() => { this.capturing = false; void this.reload(); }}
          ></wiskey-card-capture>`
        : nothing}
    </sw-dialog>`;
  }

  private renderBody() {
    if (this.loading && !this.draft) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (this.loadError || !this.draft) {
      return html`<sw-state-panel data-wiskey-editor-load-error state="error" heading=${tr('לא ניתן לפתוח את העורך')} hint=${this.loadError || tr('הרשומה לא נטענה.')}></sw-state-panel>
        <div class="row"><sw-button size="sm" icon="refresh" data-wiskey-editor-retry ?disabled=${this.loading} @click=${() => void this.load()}>${tr('נסו שוב')}</sw-button></div>`;
    }
    const d = this.draft;
    const ctx = this.ctx;
    const blocked = this.pinBlocked();
    return html`
      ${this.renderContextNotes()}
      ${this.notice ? html`<div class="note info" role="status" data-wiskey-editor-notice><sw-icon name="check" size=${16}></sw-icon><span>${this.notice}</span></div>` : nothing}
      ${this.error ? this.renderError() : nothing}
      <form @submit=${(e: Event) => e.preventDefault()}>
        <p class="hint">${t('save_hint')}</p>
        <div class="columns">
          <div class="column">
            <fieldset data-wiskey-editor-section="person">
              <legend><sw-icon name="user" size=${16}></sw-icon>${t('person_details')}</legend>
              <div class="grid2">
                <sw-field label=${t('name')}>
                  <input required autofocus maxlength="32" data-wiskey-editor-name .value=${live(d.display_name)} @input=${(e: Event) => this.patch('display_name', (e.target as HTMLInputElement).value)} />
                </sw-field>
                <sw-field label=${t('employee_id')} hint=${this.original?.identity_locked ? t('employee_locked') : ''}>
                  <input required pattern="[A-Za-z0-9_-]{1,32}" maxlength="32" data-ltr data-wiskey-editor-employee .value=${live(d.employee_no)} ?disabled=${!!this.original?.identity_locked} @input=${(e: Event) => this.patch('employee_no', (e.target as HTMLInputElement).value)} />
                </sw-field>
              </div>
              ${this.sensitive
                ? html`<sw-field label=${t('phone')}>
                    <input type="tel" autocomplete="tel" maxlength="32" data-ltr placeholder="05X-xxx-xxxx" data-wiskey-editor-phone .value=${live(d.phone)} @input=${(e: Event) => this.patch('phone', mobileDisplay((e.target as HTMLInputElement).value))} />
                  </sw-field>`
                : nothing}
              <label class="check"><sw-toggle size="sm" labelHidden in-label label=${t('active')} data-wiskey-editor-active .checked=${live(d.active)} ?disabled=${!!this.original?.archived} @change=${(e: Event) => this.patch('active', toggled(e))}></sw-toggle>${t('active')}</label>
            </fieldset>
            ${this.renderCategory()}
            ${this.isNew ? nothing : this.renderActions()}
            ${this.renderValidity()}
            ${this.renderTiming()}
            ${this.sensitive ? this.renderPin(blocked) : nothing}
          </div>
          <div class="column">
            ${this.sensitive && this.cardsKnown ? this.renderCards() : nothing}
            ${ctx ? this.renderAssignments(ctx) : html`<fieldset data-wiskey-editor-section="assignments"><legend>${t('assignments')}</legend><p class="muted">${this.ctxNote || tr('רשימת התחנות לא נטענה, ולכן אי אפשר לערוך הרשאות לתחנות כאן.')}</p></fieldset>`}
          </div>
        </div>
      </form>
    `;
  }

  private renderContextNotes() {
    const ctx = this.ctx;
    const notes = [];
    if (ctx && (ctx.writes_listed === false || ctx.users_manage === false)) {
      notes.push(html`<div class="note err" role="alert" data-wiskey-editor-note="no_users_manage">${tr('חשבון המערכת אינו מורשה לנהל אנשים בבקרת הכניסה. שמירה תידחה.')}</div>`);
    } else if (ctx && ctx.writes_listed === null) {
      notes.push(html`<div class="note info" role="note" data-wiskey-editor-note="writes_unverified">${tr('לא ידוע אם חשבון המערכת מורשה לנהל אנשים; דחייה תוצג כאן.')}</div>`);
    }
    if (this.ctxNote) notes.push(html`<div class="note warn" role="status" data-wiskey-editor-note="context">${this.ctxNote}</div>`);
    if (ctx?.profile_policy && (ctx.profile_policy.fields || ctx.profile_policy.groups)) {
      notes.push(html`<div class="note info" role="note" data-wiskey-editor-note="profile">${tr('שדות פרופיל וקבוצות נערכים בחלון האינטרקום. ביטול סימון של תחנה שמגיעה מקבוצה חוסם אותה לאדם הזה.')}</div>`);
    }
    return notes;
  }

  // ------------------------------------------------------------------ CR-036 S11: the access category, the timing

  private renderCategory() {
    const d = this.draft!;
    const guest = d.category !== 'staff';
    return html`<fieldset data-wiskey-editor-section="category">
      <legend><sw-icon name="users" size=${16}></sw-icon>${wt('cat.label')}</legend>
      <sw-field label=${wt('cat.field')}>
        <sw-dropdown block data-wiskey-editor-category label=${wt('cat.field')} .value=${d.category}
          .items=${(['staff', 'visitor', 'contractor'] as const).map((c) => ({ id: c, label: wt(`cat.${c}` as WritesKey) }))}
          @change=${(e: CustomEvent<DropdownChange>) => this.patch('category', e.detail.id as Category)}></sw-dropdown>
      </sw-field>
      ${guest && this.sensitive
        ? html`<div class="grid2">
            <sw-field label=${wt('cat.responsible')}>
              <input maxlength="64" data-wiskey-editor-responsible .value=${live(d.responsible)} @input=${(e: Event) => this.patch('responsible', (e.target as HTMLInputElement).value)} />
            </sw-field>
            <sw-field label=${wt('cat.purpose')}>
              <input maxlength="128" data-wiskey-editor-purpose .value=${live(d.purpose)} @input=${(e: Event) => this.patch('purpose', (e.target as HTMLInputElement).value)} />
            </sw-field>
          </div>`
        : nothing}
    </fieldset>`;
  }

  private setTiming(change: Partial<TimingForm>) {
    if (!this.draft) return;
    this.patch('timing', { ...this.draft.timing, ...change });
  }

  private renderTiming() {
    const f = this.draft!.timing;
    const locked = f.enforce === 'native';
    return html`<fieldset data-wiskey-editor-section="timing" data-wiskey-editor-timing-mode=${f.mode}>
      <legend><sw-icon name="clock" size=${16}></sw-icon>${wt('timing.heading')}</legend>
      ${locked
        ? html`<p class="muted" data-wiskey-editor-timing-native>${wt('timing.native_locked')}</p>`
        : html`<div class="grid2">
            <sw-field label=${wt('timing.mode')}>
              <sw-dropdown block data-wiskey-editor-timing-select label=${wt('timing.mode')} .value=${f.mode}
                .items=${[{ id: 'none', label: wt('timing.none') }, { id: 'weekly', label: wt('timing.weekly') }, { id: 'dates', label: wt('timing.dates') }]}
                @change=${(e: CustomEvent<DropdownChange>) => this.setTiming({ mode: e.detail.id as TimingForm['mode'] })}></sw-dropdown>
            </sw-field>
            ${f.mode === 'none'
              ? nothing
              : html`<sw-field label=${wt('timing.enforce')}>
                  <sw-dropdown block data-wiskey-editor-timing-enforce label=${wt('timing.enforce')} .value=${f.enforce}
                    .items=${[{ id: 'draft', label: wt('timing.enforce_draft') }, { id: 'ha', label: wt('timing.enforce_ha') }]}
                    @change=${(e: CustomEvent<DropdownChange>) => this.setTiming({ enforce: e.detail.id as TimingForm['enforce'] })}></sw-dropdown>
                </sw-field>`}
          </div>
          ${f.mode === 'weekly'
            ? html`<div class="days" role="group" aria-label=${wt('timing.days')} data-wiskey-editor-timing-days>
                ${WEEK_ORDER.map((day) => html`<label class="check day"><input type="checkbox" data-timing-day=${day} .checked=${live(f.days.includes(day))}
                  @change=${(e: Event) => this.setTiming({ days: (e.target as HTMLInputElement).checked ? [...f.days, day] : f.days.filter((x) => x !== day) })} />${wt(`day.${day}` as WritesKey)}</label>`)}
              </div>`
            : nothing}
          ${f.mode === 'dates'
            ? html`<div class="dates" role="group" aria-label=${wt('timing.dates_label')} data-wiskey-editor-timing-dates>
                ${f.dates.map((value, i) => html`<div class="row"><input type="date" lang=${dateInputLang()} data-timing-date=${i} min="2000-01-01" max="2037-12-31" .value=${live(value)}
                    @change=${(e: Event) => this.setTiming({ dates: f.dates.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)) })} />
                  <sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${t('remove')} @click=${() => this.setTiming({ dates: f.dates.filter((_x, j) => j !== i) })}></sw-button></div>`)}
                <sw-button size="sm" icon="plus" data-timing-add-date ?disabled=${f.dates.length >= MAX_DATES} @click=${() => this.setTiming({ dates: [...f.dates, ''] })}>${wt('timing.add_date')}</sw-button>
              </div>`
            : nothing}
          ${f.mode === 'none'
            ? nothing
            : html`<div class="periods" role="group" aria-label=${wt('timing.periods')} data-wiskey-editor-timing-periods>
                ${f.periods.map((p, i) => html`<div class="row period" data-timing-period=${i}>
                  <sw-field label=${wt('timing.from')}><input type="time" lang=${dateInputLang()} data-timing-start .value=${live(p.start)}
                    @change=${(e: Event) => this.setTiming({ periods: f.periods.map((x, j) => (j === i ? { ...x, start: (e.target as HTMLInputElement).value } : x)) })} /></sw-field>
                  <sw-field label=${wt('timing.to')}><input type="time" lang=${dateInputLang()} data-timing-end .value=${live(p.end === '24:00' ? '23:59' : p.end)}
                    @change=${(e: Event) => this.setTiming({ periods: f.periods.map((x, j) => (j === i ? { ...x, end: (e.target as HTMLInputElement).value } : x)) })} /></sw-field>
                  ${f.periods.length > 1 ? html`<sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${t('remove')} @click=${() => this.setTiming({ periods: f.periods.filter((_x, j) => j !== i) })}></sw-button>` : nothing}
                </div>`)}
                <sw-button size="sm" icon="plus" data-timing-add-period ?disabled=${f.periods.length >= MAX_PERIODS} @click=${() => this.setTiming({ periods: [...f.periods, { start: '08:00', end: '17:00' }] })}>${wt('timing.add_period')}</sw-button>
                <sw-field label=${wt('timing.zone')}><input data-ltr data-timing-zone maxlength="128" .value=${live(f.timezone)} @input=${(e: Event) => this.setTiming({ timezone: (e.target as HTMLInputElement).value.trim() })} /></sw-field>
              </div>`}`}
    </fieldset>`;
  }

  private renderActions() {
    return html`<fieldset data-wiskey-editor-section="actions">
      <legend>${t('user_more_actions')}</legend>
      <div class="row">
        <sw-button variant="danger" size="sm" icon="trash" data-wiskey-editor-delete ?disabled=${!!this.busy} @click=${() => this.askDelete()}>${t('delete')}</sw-button>
      </div>
      <p class="muted">${t('profile_save_first')}</p>
    </fieldset>`;
  }

  private renderValidity() {
    return html`<fieldset data-wiskey-editor-section="validity">
      <legend><sw-icon name="calendar" size=${16}></sw-icon>${t('validity')}</legend>
      <sw-field label=${t('user_timing_mode')}>
        <sw-dropdown block data-wiskey-editor-validity-mode label=${t('user_timing_mode')} .value=${this.timed ? 'period' : 'always'}
          .items=${[{ id: 'always', label: t('permanent') }, { id: 'period', label: t('period') }]}
          @change=${(e: CustomEvent<DropdownChange>) => (this.timed = e.detail.id === 'period')}></sw-dropdown>
      </sw-field>
      ${this.timed
        ? html`<div class="grid2">
              <sw-field label=${t('valid_from')}>
                <input required type="datetime-local" lang=${dateInputLang()} data-wiskey-editor-valid-from .value=${live(this.validityFrom)} @input=${(e: Event) => (this.validityFrom = (e.target as HTMLInputElement).value)} />
              </sw-field>
              <sw-field label=${t('valid_until')}>
                <input required type="datetime-local" lang=${dateInputLang()} data-wiskey-editor-valid-until .value=${live(this.validityUntil)} @input=${(e: Event) => (this.validityUntil = (e.target as HTMLInputElement).value)} />
              </sw-field>
            </div>
            <p class="muted">${t('clock_ha_zone')}: <bdi>${this.zone.name}</bdi>. ${t('validity_hint')}</p>`
        : html`<p class="muted">${t('permanent')}</p>`}
    </fieldset>`;
  }

  private renderPin(blocked: boolean) {
    const d = this.draft!;
    const configured = !!this.original?.pin_configured;
    const removing = d.pin === null;
    return html`<fieldset data-wiskey-editor-section="pin" data-wiskey-editor-pin-configured=${String(configured)}>
      <legend><sw-icon name="lock" size=${16}></sw-icon>${t('pin')} · ${t(configured ? 'configured' : 'not_configured')}</legend>
      <p class="muted">${t('pin_private')}</p>
      ${blocked ? html`<p class="danger" data-wiskey-editor-pin-blocked>${t('pin_mode_blocked')}</p>` : nothing}
      <div class="grid2">
        <sw-field label=${t('new_pin')}>
          <input type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]*" maxlength="128" data-ltr data-wiskey-editor-pin .value=${live(d.pin ?? '')} ?disabled=${blocked || removing} @input=${(e: Event) => { this.hidePin(); this.pinCheckSeq++; this.pinCheck = ''; this.patch('pin', (e.target as HTMLInputElement).value || undefined); }} @change=${() => void this.checkPinFree()} />
        </sw-field>
        <sw-field label=${t('confirm_pin')}>
          <input type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]*" maxlength="128" data-ltr data-wiskey-editor-pin-confirm .value=${live(d.confirm_pin)} ?disabled=${blocked || removing} @input=${(e: Event) => { this.hidePin(); this.patch('confirm_pin', (e.target as HTMLInputElement).value); }} />
        </sw-field>
      </div>
      <div aria-live="polite" data-wiskey-editor-pin-status=${this.pinStatus}>
        ${this.pinCheck === 'checking' ? html`<p class="muted" data-wiskey-editor-pin-check="checking">${st('pin_checking')}</p>` : nothing}
        ${this.pinCheck === 'free' ? html`<p class="ok" data-wiskey-editor-pin-check="free">${st('pin_free')}</p>` : nothing}
        ${this.pinCheck === 'taken' ? html`<p class="danger" data-wiskey-editor-pin-check="taken">${st('pin_taken')}</p>` : nothing}
        ${this.pinCheck === 'failed' ? html`<p class="muted" data-wiskey-editor-pin-check="failed">${st('pin_check_failed')}</p>` : nothing}
        ${this.pinCheck === 'limited' ? html`<p class="muted" data-wiskey-editor-pin-check="limited">${st('pin_check_limited')}</p>` : nothing}
        ${this.pinStatus === 'generated' ? html`<p class="ok">${tr('נוצר קוד פנוי ומולא בשני השדות. הוא אינו שמור עדיין - הוא ייבדק שוב בשמירה.')}</p>` : nothing}
        ${this.pinReveal
          ? html`<div class="reveal" data-wiskey-editor-pin-reveal>
              <span>${tr('הקוד שנוצר (מוצג פעם אחת, כדי למסור אותו):')}</span>
              <bdi class="pin" data-ltr data-wiskey-editor-pin-reveal-value>${this.pinReveal}</bdi>
              <sw-button size="sm" icon="check" data-wiskey-editor-pin-copy @click=${() => void this.copyPin()}>${tr('העתק')}</sw-button>
              <sw-button size="sm" variant="ghost" icon="eye" data-wiskey-editor-pin-hide @click=${() => this.hidePin()}>${tr('הסתר')}</sw-button>
            </div>`
          : nothing}
        ${this.pinCopy === 'copied' ? html`<p class="ok" data-wiskey-editor-pin-copied>${tr('הקוד הועתק ללוח והוסתר.')}</p>` : nothing}
        ${this.pinCopy === 'manual' ? html`<p class="danger" data-wiskey-editor-pin-copy-failed>${tr('העתקה אוטומטית אינה זמינה בדפדפן הזה (למשל בחיבור שאינו מאובטח). סמנו את הקוד והעתיקו ידנית, ואז לחצו "הסתר".')}</p>` : nothing}
      </div>
      <div class="row">
        ${this.ctx?.pin_generate === false
          ? nothing
          : html`<sw-button size="sm" data-wiskey-editor-pin-generate ?disabled=${blocked || removing || !!this.busy} @click=${() => void this.generatePin()}>${this.busy === 'pin' ? t('wait') : t('generate_unique_pin')}</sw-button>`}
        ${removing
          ? html`<sw-badge kind="stale" label=${t('remove_pin')}></sw-badge>
              <sw-button size="sm" variant="ghost" data-wiskey-editor-pin-keep @click=${() => { this.draft = { ...d, pin: undefined, confirm_pin: '' }; this.pinStatus = ''; this.hidePin(); }}>${t('keep_pin')}</sw-button>`
          : html`<sw-button size="sm" variant="danger" data-wiskey-editor-pin-remove ?disabled=${blocked || !configured} @click=${() => { this.draft = { ...d, pin: null, confirm_pin: '' }; this.pinStatus = ''; this.hidePin(); }}>${t('remove_pin')}</sw-button>`}
      </div>
      <p class="muted">${t('pin_physical')} ${tr('קוד תפוס יידחה בשמירה.')}</p>
    </fieldset>`;
  }

  private renderCards() {
    const d = this.draft!;
    return html`<fieldset data-wiskey-editor-section="cards">
      <legend><sw-icon name="grid" size=${16}></sw-icon>${t('cards')}</legend>
      ${repeat(
        d.cards,
        (c) => c.key,
        (c) => html`<div class="card-row" data-wiskey-editor-card=${c.id ? 'saved' : 'new'}>
          <div class="grid2">
            <sw-field label=${t('card_label')}>
              <input maxlength="64" data-wiskey-editor-card-label .value=${live(c.label)} @input=${(e: Event) => this.editCard(c.key, { label: (e.target as HTMLInputElement).value })} />
            </sw-field>
            <sw-field label=${t('card_number')} hint=${c.id ? t('masked') : ''}>
              ${c.id
                ? html`<input readonly data-ltr data-wiskey-editor-card-masked .value=${c.masked_number ?? '••••'} aria-label=${t('masked')} />`
                : html`<input required pattern="[A-Za-z0-9_-]+" maxlength="32" autocomplete="off" data-ltr data-wiskey-editor-card-number .value=${live(c.card_no)} @input=${(e: Event) => this.editCard(c.key, { card_no: (e.target as HTMLInputElement).value })} />`}
            </sw-field>
          </div>
          <div class="row between">
            <label class="check"><sw-toggle size="sm" labelHidden in-label label=${`${t('active')} · ${t('normal_card')}`} data-wiskey-editor-card-enabled .checked=${live(c.enabled)} @change=${(e: Event) => this.editCard(c.key, { enabled: toggled(e) })}></sw-toggle>${t('active')} · ${t('normal_card')}</label>
            <sw-button size="sm" variant="ghost" icon="trash" data-wiskey-editor-card-remove @click=${() => this.patch('cards', d.cards.filter((x) => x.key !== c.key))}>${t('remove')}</sw-button>
          </div>
        </div>`,
      )}
      <div class="row">
        <sw-button size="sm" icon="plus" data-wiskey-editor-card-add @click=${() => this.patch('cards', [...d.cards, { key: rowKey(), card_no: '', label: '', enabled: true }])}>${t('add_card')}</sw-button>
      </div>
      ${this.renderCapture()}
      <p class="muted">${tr('מספר כרטיס שמור מוצג ממוסך; המספר המלא אינו זמין לאחר השמירה.')}</p>
    </fieldset>`;
  }

  /** WisKey's "Read card from station" block (panel.ts:4109-4120): for a saved person only, and - WisKey's
   * `editorAction` - only while the draft is unmodified (the capture is approved against the loaded revision). Needs
   * `access.cards.capture` in addition to people management; without it the block says so instead of offering it. */
  private captureStations() {
    const allowed = this.ctx?.capture_stations;
    // STATION-CAPS-2600: a card is read only from a station that reports card writes
    return (this.ctx?.stations ?? []).filter((s) => (allowed === undefined || allowed.includes(s.id)) && can(this.caps, s.id, 'writes_cards').allowed);
  }

  private renderCapture() {
    if (!isApi()) return nothing;
    if (!canAnywhere('access.cards.capture')) return nothing; // a separate permission: absent, never greyed
    const usable = this.captureStations().some((s) => s.lock_enabled && s.online);
    return html`<div class="capture" data-wiskey-editor-capture>
      <sw-button size="sm" icon="wifi" data-wiskey-editor-capture-open ?disabled=${!!this.busy || this.isNew || !this.ctx || !usable} @click=${() => this.openCapture()}>${t('capture_card')}</sw-button>
      <p class="muted">${t(this.isNew ? 'capture_save_user_first' : 'capture_from_editor_hint')}${!this.isNew && this.ctx && !usable ? ` ${tr('אין כרגע אינטרקום מחובר עם מנעול מנוהל.')}` : ''}</p>
    </div>`;
  }

  private openCapture() {
    if (this.busy || this.isNew || !this.original) return;
    if (this.dirty) {
      this.setError(t('profile_save_first'), 'err', 'profile_save_first');
      return;
    }
    this.notice = '';
    this.setError('', 'err');
    this.capturing = true;
  }

  /** The approved card is in WisKey: the saved record (with the new card, masked) replaces the draft, which was
   * unmodified when the capture started. */
  private captured(person: IntercomEditorPerson, _note: string) {
    this.capturing = false;
    // CR-036 S11: the confirm is an UNKNOWN_EFFECT command - sent; the person read again is what says the card is there
    const before = this.original?.cards?.length ?? 0;
    this.edit(person);
    this.notice = wt('res.pending');
    if (!this.userId) return;
    void getIntercomPersonForEdit(this.userId)
      .then((r) => {
        if (!r.person || !this.isConnected) return;
        this.edit(r.person);
        this.notice = (r.person.cards?.length ?? 0) > before ? t('capture_state_confirmed') : wt('res.still_pending');
      })
      .catch(() => undefined);
  }

  private editCard(key: string, change: Partial<CardRow>) {
    if (!this.draft) return;
    this.patch('cards', this.draft.cards.map((c) => (c.key === key ? { ...c, ...change } : c)));
  }

  private renderAssignments(ctx: IntercomEditorContext) {
    const d = this.draft!;
    const count = Object.values(d.assignments).filter((a) => a.enabled).length;
    return html`<fieldset data-wiskey-editor-section="assignments">
      <legend><sw-icon name="door" size=${16}></sw-icon>${t('assignments')}</legend>
      <div class="row">
        <sw-button size="sm" variant="ghost" data-wiskey-editor-stations-all @click=${() => this.setAll(true)}>${t('select_all_stations')}</sw-button>
        <sw-button size="sm" variant="ghost" data-wiskey-editor-stations-clear @click=${() => this.setAll(false)}>${t('clear_stations')}</sw-button>
        <span class="muted" data-wiskey-editor-stations-count=${count}>${t('selected_stations')}: ${count}</span>
      </div>
      ${ctx.stations.length ? nothing : html`<p class="muted">${t('no_stations')}</p>`}
      ${ctx.stations.length && capsNote(this.caps) ? html`<p class="muted" role="note" data-wiskey-editor-caps-unread=${this.caps.fallback ? 'fallback' : 'strict'}>${capsNote(this.caps)}</p>` : nothing}
      ${ctx.stations.map((s) => {
        const a = d.assignments[s.id];
        const enabled = !!a?.enabled;
        const badge = enabled && a ? syncBadge(a.sync_state ?? 'pending') : null;
        // STATION-CAPS-2600: a person is added only to a station that reports user writes (an existing assignment can still be removed)
        const users = can(this.caps, s.id, 'writes_users');
        return html`<div class="station" data-wiskey-editor-station=${s.id} data-wiskey-editor-station-enabled=${String(enabled)}>
          <label class="check">
            <sw-toggle size="sm" labelHidden in-label label=${s.name} data-wiskey-editor-station-toggle .checked=${live(enabled)} ?disabled=${!s.lock_enabled || (!enabled && !users.allowed)} @change=${(e: Event) => this.setStation(s.id, toggled(e))}></sw-toggle>
            <b>${s.name}</b>
          </label>
          <sw-badge kind=${s.online ? 'recorded' : 'offline'} label=${t(s.online ? 'online' : 'offline')}></sw-badge>
          <span class="muted">${s.lock_enabled ? `${t('station_access')}${s.locks.length === 1 && s.locks[0].name ? ` · ${s.locks[0].name}` : ''}` : t('camera_only')}</span>
          ${enabled && s.locks.length > 1
            ? html`<div class="locks">
                ${s.locks.map((l) => html`<label class="check"><input type="checkbox" data-wiskey-editor-lock=${l.physical_index} .checked=${live(a!.allowed_locks.includes(l.physical_index))} @change=${(e: Event) => this.setLock(s.id, l.physical_index, (e.target as HTMLInputElement).checked)} />${l.name || `${t('physical_lock')} ${l.physical_index}`}</label>`)}
              </div>`
            : nothing}
          ${badge ? html`<sw-badge kind=${badge.kind} label=${badge.label}></sw-badge>` : nothing}
          ${users.allowed ? nothing : html`<span class="muted" data-wk-cap-blocked="users" data-reason=${users.reason ?? ''}>${blockedText('users', users)}</span>`}
        </div>`;
      })}
    </fieldset>`;
  }

  private renderError() {
    const unknown = this.outcome === 'unknown';
    const conflict = this.errorCode === 'intercom_revision_conflict';
    return html`<div class="note ${this.errorTone}" role="alert" data-wiskey-editor-error data-wiskey-editor-error-code=${this.errorCode} data-wiskey-editor-outcome=${this.outcome}>
      <sw-icon name=${unknown ? 'warning' : 'info'} size=${16}></sw-icon>
      <span>${this.error}${unknown && !this.isNew ? ` ${tr('טענו מחדש את הרשומה והשוו את הגרסה לפני ניסיון נוסף.')}` : ''}${unknown && this.isNew ? ` ${tr('חפשו את מזהה העובד בספריית האנשים לפני שיוצרים שוב.')}` : ''}${this.errorCode === 'intercom_pin_conflict' ? ` ${tr('אפשר ללחוץ על "{action}".', { action: t('generate_unique_pin') })}` : ''}</span>
      ${(conflict || unknown) && !this.isNew ? html`<sw-button size="sm" variant="ghost" icon="refresh" data-wiskey-editor-reload @click=${() => void this.reload()}>${tr('טען מחדש את הרשומה')}</sw-button>` : nothing}
    </div>`;
  }

  private renderFooter() {
    const busy = !!this.busy;
    const blockedSave = busy || this.ctx?.writes_listed === false || this.ctx?.users_manage === false;
    return html`
      <sw-button slot="footer" variant="ghost" data-wiskey-editor-cancel-footer ?disabled=${busy} @click=${() => this.requestClose()}>${t('cancel')}</sw-button>
      <sw-button slot="footer" data-wiskey-editor-save ?disabled=${blockedSave} @click=${() => void this.save(false)}>${this.busy === 'save' ? t('wait') : t('save')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-wiskey-editor-save-sync ?disabled=${blockedSave} @click=${() => void this.save(true)}>${this.busy === 'sync' ? t('wait') : t('save_sync')}</sw-button>`;
  }

  private renderDeleteConfirm() {
    const user = this.original!;
    const count = Object.keys(this.draft?.assignments ?? {}).length;
    return html`<sw-dialog open heading=${t('delete')} subheading=${user.display_name} data-wiskey-editor-delete-dialog @close=${() => (this.confirmDelete = false)}>
      <p>${fill(t('confirm_delete'), { count })}</p>
      <div slot="footer">
        <sw-button variant="ghost" @click=${() => (this.confirmDelete = false)}>${t('cancel')}</sw-button>
        <sw-button variant="danger" icon="trash" data-wiskey-editor-delete-confirm ?disabled=${!!this.busy} @click=${() => void this.doDelete()}>${this.busy === 'delete' ? t('wait') : t('delete')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  private renderCloseConfirm() {
    return html`<sw-dialog open heading=${tr('שינויים שלא נשמרו')} data-wiskey-editor-close-dialog @close=${() => (this.confirmClose = false)}>
      <p>${tr('יש בטופס שינויים שלא נשמרו. לסגור בלי לשמור?')}</p>
      <div slot="footer">
        <sw-button variant="ghost" @click=${() => (this.confirmClose = false)}>${tr('חזרה לעריכה')}</sw-button>
        <sw-button variant="danger" data-wiskey-editor-close-discard @click=${() => { this.confirmClose = false; this.close(); }}>${tr('סגירה בלי לשמור')}</sw-button>
      </div>
    </sw-dialog>`;
  }

  static styles = css`
    :host {
      display: contents;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: 0;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 860px) {
      .columns {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .column {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    /* R5-SECURITY: each section is a well (a tone step, no edge, radius lg); its legend 14.5/700 in the heading ink */
    fieldset {
      border: 1px solid transparent;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
      padding: 10px 14px 14px;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-inline-size: 0;
    }
    legend {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 6px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    sw-badge {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      line-height: 18px;
      padding-block: 2px;
    }
    .grid2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 10px;
    }
    @media (max-width: 480px) {
      .grid2 {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
    }
    .row.between {
      justify-content: space-between;
    }
    .check {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
    }
    .capture {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding-block-start: 6px;
      border-block-start: 1px solid var(--sw-border);
    }
    .days {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
    }
    .day {
      min-block-size: 44px;
    }
    .dates,
    .periods {
      display: flex;
      flex-direction: column;
      gap: 6px;
      align-items: flex-start;
    }
    .period {
      align-items: flex-end;
    }
    .dates input,
    .periods input,
    [data-wiskey-editor-section='category'] select,
    [data-wiskey-editor-section='timing'] select {
      font: inherit;
    }
    @media (max-width: 1100px) {
      [data-wiskey-editor-section='category'] input,
      [data-wiskey-editor-section='category'] select,
      [data-wiskey-editor-section='timing'] input:not([type='checkbox']),
      [data-wiskey-editor-section='timing'] select {
        min-block-size: 44px;
      }
    }
    .card-row {
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .station {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      padding: 6px 0;
      border-block-start: 1px solid var(--sw-border);
    }
    .locks {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 12px;
      flex-basis: 100%;
      padding-inline-start: 24px;
    }
    .hint,
    .muted {
      margin: 0;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ok {
      margin: 0;
      color: var(--sw-success);
      font-size: var(--sw-fs-xs);
    }
    .reveal {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    .reveal .pin {
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      letter-spacing: 0.12em;
      direction: ltr;
      unicode-bidi: isolate;
    }
    .danger {
      margin: 0;
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    .note {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
    }
    .note > span {
      flex: 1 1 240px;
    }
    .note.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
    }
    .note.warn {
      background: var(--sw-stale-soft);
      color: var(--sw-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'wiskey-person-editor': WiskeyPersonEditor;
  }
}
