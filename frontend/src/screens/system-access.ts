import '../components/sw-second-factor';
import '../components/sw-user-factors'; // MFA-SCREENS-2510: the user drawer's factors section
import '../components/sw-factor-policy-admin'; // MFA-SCREENS-2510: the tab "אימות דו־שלבי" (policy, compliance, step-up)
import { tr as trm } from '../i18n/msg/mfa';
import { t } from '../i18n/he';
import './system-alarm'; // CR-010: the user's alarm code policy in the user drawer
import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-page';
import '../components/sw-table';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-tabs';
import { ReadBack } from '../components/read-back';
import { LOADING, loadView, readLoad, type Load } from '../components/load-state';
import { joinAudit } from './audit-logic';
import '../components/sw-drawer';
import '../components/sw-field';
import '../components/sw-steps';
import '../components/sw-icon';
import '../components/sw-avatar';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-chip';
import '../components/sw-edit-conflict';
import type { TheirChange } from '../components/sw-edit-conflict';
import { SharedEdit, listChange, type EditFields } from '../components/shared-edit';
import './system-doors'; // CR-033: the door opening grant card (tab "פתיחת דלתות")
import './system-ha-users'; // USR1: home-system users created from Arx (tab "משתמשי מערכת הבית", users.ha_manage)
import { ht } from '../i18n/ha-users';
import './system-local-users'; // USR2: the Arx-only identities (tab "משתמשי Arx")
import { localRoles } from './system-local-users';
import { lit } from '../i18n/local-identity';
import './system-lookup-scope'; // CR-WISKEY-LEASE-REVOCATION-EVENT 5: who may look up an old intercom action (system administrator)
import type { TableColumn } from '../components/sw-table';
import { demoGroups, demoRoles, demoUsers, demoAudit } from '../fixtures/catalog';
import { can, isApi, session } from '../api/session';
import { doorPermissionNote } from './lock-reason';
import { toggled } from '../components/sw-toggle';
import { describeError } from '../api/client';
import { confirmDialog } from '../components/confirm-dialog';
import { TabsModeController } from '../shell/tabs-mode';
import { navigate, parseRoute, replaceRoute } from '../router';
import { settingsStyles } from '../styles/settings';
import { loadTree, type CatalogTree } from '../api/catalog';
import { listPageAccess, type PageAccessMark, type SubjectKind } from '../api/page-access'; // PAGE-ACCESS-2770: which pages a user or a role sees
import { markText } from '../page-access/draft';
import { pt } from '../i18n/page-access';
import {
  ACTION_LABEL,
  SYNC_LABEL,
  createBinding,
  createGroup,
  deleteGroup,
  fmtWhen,
  listAudit,
  listGroups,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
  previewRole,
  changeDelegation,
  renameGroup,
  bindGroup,
  unbindGroup,
  groupImpact,
  type GroupImpact,
  type RoleImpact,
  type RoleInfo,
  listUsers,
  setRemoteAccess,
  previewAccess,
  revokeBinding,
  setGroupMembers,
  syncDirectory,
  type AccessBinding,
  type AccessGroup,
  type AuditRow,
  type DirectoryResponse,
  type DirectoryUser,
  type PreviewResponse,
  type RolesResponse,
} from '../api/access';
import { SkinController } from '../design/skin';
import '../electricity/permission-rows'; // CR-023: the electricity permission rows (roles tab)
import { energyPermissionLabel } from '../electricity/access';
import { generatorPermissionLabel } from '../generator/access'; // CR-031 // CR-023: the one source of the energy permission labels
import { accessControlPermissionLabel } from '../access-control/access'; // CR-036 S3: the access-control permission labels
import { customRoleSensitive, legacyFiltered, permissionNames } from './system-access-logic'; // WXPERM: legacy permission names in the role editor
import { bubbleChrome } from '../styles/bubble-chrome';
import { secondaryIdentity } from './user-identity'; // UXREST2-295: name and username shown once when equal
import '../home/sw-home-admin'; // HOME-SIMPLE-2420: the home interface tab
import { tr } from '../i18n/msg/system-a';
import { forCustomers, keptScope, scopesFor } from '../api/role-scope';
import { errLineStyles, ltrStyles } from '../styles/fragments';
import { ToastController } from '../components/toast-controller';

const TABS = [
  { id: 'users', label: tr('משתמשים'), count: demoUsers.length },
  { id: 'groups', label: tr('קבוצות'), count: demoGroups.length },
  { id: 'roles', label: tr('תפקידים'), count: demoRoles.length },
  { id: 'effective', label: tr('הרשאות אפקטיביות') },
  { id: 'audit', label: tr('אודיט הרשאות') },
];

/** T055 (§15): the permissions a camera-scoped binding actually carries - everything served per camera. The rest of a
 * role (HA entities, WisKey, map editing, ...) needs a floor / site / installation binding and does nothing here. */
const CAMERA_PERMISSIONS = new Set(['map.read', 'video.live', 'video.playback', 'video.export', 'events.read', 'events.ack', 'cases.manage']);

interface ScopeOption {
  type: 'installation' | 'site' | 'building' | 'floor' | 'camera' | 'access_control_station';
  id: string;
  name: string;
}

interface Wizard {
  subjectKind: 'user' | 'group';
  subjectId: string;
  subjectName: string;
  roleId: string;
  scopeKey: string; // `${type}:${id}`
  /** T055: a deny binding blocks exactly the chosen role's permissions in this scope, overriding any allow
   * elsewhere in the chain (rbac.authorize / effective_permissions) - the backend always supported it, the
   * wizard just never offered it. */
  effect: 'allow' | 'deny';
}

/** PAGE-ACCESS-2770: the mark of a choice. Inline: the users' table draws it inside its own shadow root. */
const PAGE_MARK = 'display:inline-flex;align-items:center;gap:var(--sw-s-1);margin-block-start:var(--sw-s-1);padding:calc(var(--sw-s-1) / 4) var(--sw-s-2);border-radius:var(--sw-r-pill);background:var(--sw-accent-soft);color:var(--sw-accent-text);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-semibold)';

/** SC24 — user roles & permissions (board 3 screen 20): identity from HA only; assignments live only inside SMPLWISE. */
/** LOST-EDITS-2820: the members of one group while they are edited, the revision the edit stands on, and what somebody else changed meanwhile. */
interface MemberEdit { group: string; revision: number; form: SharedEdit<{ people: string[] }, 'people'>; news: TheirChange[] }
const MEMBER_FIELDS: EditFields<{ people: string[] }, 'people'> = { people: { of: ['people'], list: true } };

@customElement('system-access')
export class SystemAccess extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** 0.1.157: the permissions sub-tabs (5) follow the tabs mode and the dropdown style of the settings group. */
  private tabsMode = new TabsModeController(this, 'settings');
  @state() private tab = 'users';
  @state() private selected: string | null = null;
  @state() private assigning = false;
  @state() private step = 0;
  // api
  @state() private directory: DirectoryResponse | null = null;
  @state() private roles: RolesResponse | null = null;
  @state() private groups: AccessGroup[] | null = null;
  @state() private tree: CatalogTree | null = null;
  @state() private audit: Load<{ rows: AuditRow[]; since: string | null }> = LOADING;
  private auditSeq = 0;
  @state() private selectedGroup: string | null = null;
  @state() private wizard: Wizard | null = null;
  @state() private memberEdit: MemberEdit | null = null;
  @state() private newGroup = '';
  @state() private preview: PreviewResponse | null = null;
  @state() private previewUser = '';
  @state() private previewScope = 'installation:*';
  @state() private busy = false;
  @state() private error = '';
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 3500 });
  private get message(): string {
    return this.toaster.text;
  }
  @state() private forbidden = false;
  @state() private roleEdit: { id: string | null; revision: number; name: string; description: string; permissions: string[]; sensitive: string[]; delegable: boolean; assignMe?: boolean } | null = null;
  @state() private roleImpact: RoleImpact | null = null;
  @state() private roleDelete: RoleInfo | null = null;
  // T082 groups: lifecycle rights, the rename draft and the impact dialog shown before every group change
  @state() private groupsMeta: { can_manage: boolean; delegated: boolean } = { can_manage: false, delegated: false };
  @state() private renameDraft: string | null = null;
  @state() private groupChange: { heading: string; impact: GroupImpact; confirmLabel: string; run: () => Promise<void> } | null = null;
  /** CR-008 P2: turning a user's remote flag off while they have active remote sign-ins - the impact, awaiting a yes. */
  @state() private remoteOff: { userId: string; count: number } | null = null;
  private roleImpactTimer = 0;
  /** ACCESS-POLISH-2331: a phone shows the users list as stacked cards - only name, role and state there; groups, sync and remote access
   * (all of them in the user's drawer) would make every card a screen tall. */
  @state() private narrow = false;
  private narrowMq: MediaQueryList | null = null;
  private onNarrow = () => (this.narrow = !!this.narrowMq?.matches);

  static styles = [settingsStyles, css`
    .notice {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-xs);
    }
    /* ACCESS-POLISH-2331: the user and group drawers are modal (fixed to the viewport, actions always in view), so the stage no longer
       reserves a fixed 420 / 620 px height for an absolutely placed panel - a short list ends where its rows end */
    .stage {
      position: relative;
    }
    .groups-stage {
      margin-block-start: 12px;
    }
    /* a section label inside a drawer, a dialog or a result card (was an inline style repeated a dozen times) */
    .sec {
      margin-block: 12px 4px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .sec:first-child {
      margin-block-start: 0;
    }
    .msg {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
    }
    .msg.ok {
      background: var(--sw-success-soft);
    }
    .msg.err {
      background: var(--sw-danger-soft);
    }
    .who {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .who .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      text-align: start;
    }
    .pillsel {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-xs);
      padding: 3px 8px;
      font-size: var(--sw-fs-xs);
      background: var(--sw-surface);
      color: var(--sw-text);
      white-space: nowrap;
    }
    .pillsel sw-icon {
      color: var(--sw-text-3);
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
    }
    .status i {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--sw-live);
    }
    .status.off i {
      background: var(--sw-offline);
    }
    .perms {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2px 10px;
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
    }
    .chk.sens {
      color: var(--sw-warning-text);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .impact {
      margin-block-start: 8px;
      padding: 8px 10px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    ${errLineStyles}
    .err.banner {
      padding: 8px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-danger-soft);
      border: 1px solid var(--sw-danger);
    }
    .permsrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .permsel {
      display: flex;
      gap: 4px;
    }
    .roles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }
    .role h4 {
      margin: 0 0 6px;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-md);
    }
    .role .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-accent-soft);
      color: var(--sw-accent);
    }
    .role .a {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .role .d {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    /* a custom role's own description is plain text, not a warning (it used the red "not included" style) */
    .role .desc {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      margin-block-end: 4px;
    }
    .role .pol {
      margin-block-start: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .role .acts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 10px;
    }
    .role .a,
    .role .d {
      line-height: 1.5;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 6px 12px;
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
      min-inline-size: 0;
    }
    /* a message about the row above: it takes the drawer's whole width, not what the labels leave */
    dd.wide {
      grid-column: 1 / -1;
    }
    dd .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 2px;
    }
    .remote-off {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-block-start: 6px;
      padding: 8px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-danger-soft);
      font-size: var(--sw-fs-xs);
    }
    .eff {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
    }
    .eff .row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .wiz {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .bind {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .bind .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .members {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-block-size: 260px;
      overflow: auto;
      font-size: var(--sw-fs-sm);
    }
    /* inside a drawer the panel body is the one scroll container: no second, nested scroll for the member list */
    .members.in-drawer {
      max-block-size: none;
      overflow: visible;
    }
    .members label {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 2px;
    }
    .bar {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
    }
    .ok {
      color: var(--sw-success-text);
    }
    .err {
      color: var(--sw-danger-text);
    }
    /* the drawer footer's actions: one row with a gap; a destructive action sits apart at the far end */
    .dfoot {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      inline-size: 100%;
    }
    .dfoot .end {
      margin-inline-start: auto;
    }
    ${ltrStyles}
    .toolbar {
      display: flex;
      gap: 8px;
      align-items: flex-end;
      flex-wrap: wrap;
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.readTab();
    window.addEventListener('hashchange', this.onHash);
    this.narrowMq = window.matchMedia('(max-width: 767px)');
    this.narrowMq.addEventListener('change', this.onNarrow);
    this.onNarrow();
    if (isApi()) void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.onHash);
    this.narrowMq?.removeEventListener('change', this.onNarrow);
  }

  /** SET-polish: the tab is a deep link (`#/system/access?tab=roles`) - read on arrival and on a hash change while mounted, written back
   * (in place, no history entry) when the user switches, so the settings navigation and the address agree. */
  private readTab() {
    const want = parseRoute().params.get('tab') ?? '';
    const known = TABS.some((t) => t.id === want)
      || (want === 'ha-users' && (!isApi() || can('users.ha_manage'))) // USR1: the tab exists only with the permission
      || (want === 'local' && isApi() && can('identity.directory.read')) // USR2: the Arx-only identities tab
      || (want === 'home' && isApi() && can('rbac.assign')) // HOME-SIMPLE-2420: who sees the home or the full interface
      || (want === 'factor' && isApi() && (can('system.configure') || can('rbac.assign'))); // MFA-SCREENS-2510: the second-factor policy tab
    if (known && want !== this.tab) this.setTab(want);
  }

  private onHash = () => {
    if (window.location.hash.startsWith('#/system/access')) this.readTab();
  };

  private setTab(id: string) {
    this.tab = id;
    if (this.tab === 'audit' && isApi()) void this.loadAudit();
    replaceRoute('/system/access', id === 'users' ? undefined : new URLSearchParams({ tab: id }));
  }

  /** PAGE-ACCESS-2770: the marks of the saved page choices, beside the lists; without them the screen works as before. */
  @state() private pageMarks = new Map<string, PageAccessMark>();

  private async loadPageMarks() {
    try {
      const r = await listPageAccess();
      this.pageMarks = new Map(r.subjects.map((m) => [`${m.kind}:${m.id}`, m]));
    } catch {
      /* a delegated administrator, an older server: no marks */
    }
  }

  private pageMark(kind: SubjectKind, id: string) {
    const text = markText(this.pageMarks.get(`${kind}:${id}`));
    return text ? html`<span style=${PAGE_MARK} data-page-mark=${id} title=${`${pt('title')}: ${text}`}><sw-icon name="layers" size=${12}></sw-icon>${text}</span>` : nothing;
  }

  private pageButton(kind: SubjectKind, id: string) {
    return can('identity.directory.read') || !isApi() ? html`<sw-button size="sm" variant="ghost" icon="layers" data-page-access @click=${() => navigate(`/system/access/pages/${kind}/${encodeURIComponent(id)}`)}>${pt('title')}</sw-button>` : nothing;
  }

  /** '' when everything was read, else why not (TRUE-RESULTS-2780: `back` announces a change only with the state that proves it). */
  private async load(): Promise<string> {
    this.error = '';
    void this.loadPageMarks();
    try {
      // the catalogue tree only names scopes for older backends; a delegated administrator's scope picker comes from
      // the directory's assign_scopes, so a tree the caller may not read must not fail the whole screen
      const [dir, roles, groups, tree] = await Promise.all([listUsers(), listRoles(), listGroups(), loadTree().catch(() => null)]);
      this.directory = dir;
      this.roles = roles;
      this.groups = groups.groups;
      this.followMembers();
      this.groupsMeta = { can_manage: !!groups.can_manage, delegated: !!groups.delegated };
      this.tree = tree;
      this.forbidden = false;
      if (!this.previewUser) this.previewUser = session.me?.user.id ?? '';
      // a site admin previews only inside their own scopes: start on the first one they hold
      const opts = this.scopeOptions;
      if (opts.length && !opts.some((s) => `${s.type}:${s.id}` === this.previewScope)) this.previewScope = `${opts[0].type}:${opts[0].id}`;
      this.back.landed();
    } catch (err) {
      const msg = describeError(err);
      this.error = msg;
      this.forbidden = /403|הרשאה|forbidden/i.test(msg) && !this.directory;
    }
    return this.error;
  }

  /** TRUE-RESULTS-2780: "remote access was turned on" is said when the directory shows it; `remoteFor` = whose switch it was. */
  private readonly back = new ReadBack(this, async () => {
    const failed = await this.load();
    this.error = ''; // the row says it
    return failed;
  });
  private remoteFor = '';

  /** SMALL-FINDINGS-2790: after a refusal the screen reads what is true now, and why it was refused stays on it. */
  private async refused(err: unknown) {
    const why = describeError(err);
    this.error = why;
    await this.load(); // it clears the error of the screen
    this.error = why;
  }

  private async loadAudit() {
    const mine = ++this.auditSeq;
    const part = async (prefix: string, limit: number) => ({ rows: (await listAudit({ prefix, limit: limit + 1 })).rows, limit });
    const read = await readLoad(async () => joinAudit(await Promise.all([part('rbac.', 100), part('identity.', 50)])), this.audit);
    if (mine === this.auditSeq) this.audit = read;
  }

  private flash(msg: string) {
    this.toaster.show(msg);
  }

  // ---- helpers ----

  private get scopeOptions(): ScopeOption[] {
    // T082: the server lists exactly the scopes where this user may assign (a site admin: their own subtree only)
    const own = this.directory?.assign_scopes;
    if (own && own.length) return own;
    const out: ScopeOption[] = [{ type: 'installation', id: '*', name: tr('כל ההתקנה') }];
    for (const s of this.tree?.sites ?? []) {
      out.push({ type: 'site', id: s.id, name: `${tr('אתר')} · ${s.name}` });
      for (const b of s.buildings ?? []) {
        out.push({ type: 'building', id: b.id, name: `${s.name} · ${b.name}` });
        for (const f of b.floors ?? []) out.push({ type: 'floor', id: f.id, name: `${s.name} · ${b.name} · ${f.name}` });
      }
    }
    return out;
  }

  private userName(id: string): string {
    return this.directory?.users.find((u) => u.id === id)?.name ?? id;
  }

  /** ACCESS-NAMES-AUTOMATIONS-2780: a permission's name in the reader's language; undefined for one the server does not name. */
  private nameOf = (p: string): string | undefined => this.roles?.labels[p] ?? energyPermissionLabel(p) ?? generatorPermissionLabel(p) ?? accessControlPermissionLabel(p);

  private names(permissions: readonly string[], more: Record<string, string> = {}): string[] {
    return permissionNames(permissions, (p) => more[p] ?? this.nameOf(p));
  }

  private startWizard(kind: 'user' | 'group', id: string, name: string) {
    const roles = this.roles?.roles ?? [];
    const roleId = roles.some((r) => r.id === 'viewer') ? 'viewer' : roles[0]?.id ?? 'viewer';
    const first = this.scopeOptions[0];
    this.wizard = { subjectKind: kind, subjectId: id, subjectName: name, roleId, scopeKey: first ? `${first.type}:${first.id}` : 'installation:*', effect: 'allow' };
  }

  private pickRole(w: Wizard, roleId: string) {
    this.wizard = { ...w, roleId, scopeKey: keptScope(forCustomers(this.roles?.roles.find((r) => r.id === roleId)), w.scopeKey) };
  }

  /** T055: switch the wizard between a place (installation / site / building / floor) and a single camera. */
  private pickScopeKind(w: Wizard, camera: boolean) {
    const opts = this.scopeOptions.filter((s) => (s.type === 'camera') === camera);
    const first = opts[0];
    if (first) this.wizard = { ...w, scopeKey: `${first.type}:${first.id}` };
  }

  /** T082: every group change is previewed first - the server names each affected user and what they gain or lose. */
  private async previewGroupChange(g: AccessGroup, heading: string, confirmLabel: string, body: Parameters<typeof groupImpact>[1], run: (revision: number) => Promise<void>, from?: number) {
    this.busy = true;
    this.error = '';
    try {
      const impact = await groupImpact(g.id, body);
      if (from !== undefined && impact.revision !== from) {
        await this.load();
        this.error = tr('הקבוצה השתנתה בינתיים. בדקו את רשימת החברים ושמרו שוב.');
        return;
      }
      this.groupChange = {
        heading,
        impact,
        confirmLabel,
        run: async () => {
          await run(impact.revision);
        },
      };
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async confirmGroupChange() {
    const c = this.groupChange;
    if (!c) return;
    this.busy = true;
    this.error = '';
    try {
      await c.run();
      this.groupChange = null;
      await this.load();
    } catch (err) {
      this.groupChange = null;
      await this.refused(err);
    } finally {
      this.busy = false;
    }
  }

  private async saveWizard() {
    const w = this.wizard;
    if (!w?.scopeKey) return;
    const [scopeType, scopeId] = w.scopeKey.split(':') as [string, string];
    if (w.subjectKind === 'group') {
      const g = this.groups?.find((x) => x.id === w.subjectId);
      if (!g) return;
      const role = this.roles?.roles.find((r) => r.id === w.roleId);
      const scope = this.scopeOptions.find((s) => `${s.type}:${s.id}` === w.scopeKey);
      await this.previewGroupChange(g, `${tr('{kind} לקבוצה "{name}"', { kind: w.effect === 'deny' ? tr('חסימה') : tr('שיוך'), name: g.name })}: ${role?.name ?? w.roleId} · ${scope?.name ?? scopeId}`, tr('שמור שיוך'), { op: 'bind', role_id: w.roleId, scope_type: scopeType, scope_id: scopeId, effect: w.effect }, async (revision) => {
        await bindGroup(g.id, { role_id: w.roleId, scope_type: scopeType, scope_id: scopeId, effect: w.effect, revision });
        this.wizard = null;
        this.flash(tr('שויך לקבוצה "{name}"', { name: g.name }));
      });
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      const b = await createBinding({ subject_kind: w.subjectKind, subject_id: w.subjectId, role_id: w.roleId, scope_type: scopeType, scope_id: scopeId, effect: w.effect });
      this.flash(w.effect === 'deny' ? `${tr('נחסם:')} ${b.role_name} · ${b.scope_name} (${tr('רוויזיה {n}', { n: b.revision })})` : `${tr('שויך:')} ${b.role_name} · ${b.scope_name} (${tr('רוויזיה {n}', { n: b.revision })})`);
      this.wizard = null;
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async revoke(b: AccessBinding) {
    if (b.subject_kind === 'group' && !b.via_group) {
      const g = this.groups?.find((x) => x.id === b.subject_id);
      if (g) {
        await this.previewGroupChange(g, `${tr('ביטול שיוך של הקבוצה "{name}"', { name: g.name })}: ${b.role_name} · ${b.scope_name}`, tr('בטל שיוך'), { op: 'unbind', binding_id: b.id }, async (revision) => {
          await unbindGroup(g.id, b.id, revision);
          this.flash(`${tr('בוטל:')} ${b.role_name} · ${b.scope_name}`);
        });
        return;
      }
    }
    // LOWS-FRONTEND-2550 (review SCR-49): a user's role is revoked only after a confirmation that names it (a group's binding already
    // passes its preview) - it was one click, one's own binding included; revoking one's own says it may take this screen away
    const own = b.subject_kind === 'user' && b.subject_id === session.me?.user.id;
    const body = own
      ? tr('לבטל את השיוך שלך "{role} · {scope}"? ייתכן שתאבד הרשאות, כולל הגישה למסך הזה.', { role: b.role_name, scope: b.scope_name })
      : tr('לבטל את השיוך "{role} · {scope}" של {name}?', { role: b.role_name, scope: b.scope_name, name: this.userName(b.subject_id) });
    if (!(await confirmDialog({ body, danger: true, confirmLabel: tr('בטל שיוך'), focusCancel: own }))) return;
    this.busy = true;
    this.error = '';
    try {
      await revokeBinding(b.id);
      this.flash(`${tr('בוטל:')} ${b.role_name} · ${b.scope_name}`);
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async sync() {
    this.busy = true;
    this.error = '';
    try {
      const r = await syncDirectory();
      this.flash(r.requested ? tr('רשימת המשתמשים עודכנה ממערכת הבית') : r.note ?? tr('הספרייה מתעדכנת אוטומטית כל דקה'));
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async addGroup() {
    const name = this.newGroup.trim();
    if (!name) return;
    this.busy = true;
    this.error = '';
    try {
      const g = await createGroup(name);
      this.newGroup = '';
      this.flash(tr('נוצרה קבוצה "{name}"', { name: g.name }));
      await this.load();
      this.selectedGroup = g.id;
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async saveMembers(g: AccessGroup) {
    const e = this.memberEdit;
    if (!e?.form.ready) return;
    const ids = e.form.draft.people;
    await this.previewGroupChange(g, tr('חברי הקבוצה "{name}"', { name: g.name }), tr('שמור חברים'), { op: 'members', user_ids: ids }, async () => {
      await setGroupMembers(g.id, ids, e.revision);
      this.memberEdit = null;
      this.flash(tr('חברי הקבוצה עודכנו'));
    }, e.revision);
  }

  private toggleMember(g: AccessGroup, id: string, on: boolean) {
    const e = this.memberEdit ?? { group: g.id, revision: g.revision, form: new SharedEdit(MEMBER_FIELDS, { people: g.members.map((m) => m.id) }), news: [] };
    const people = e.form.draft.people.filter((x) => x !== id);
    e.form.set({ people: on ? [...people, id] : people });
    this.memberEdit = { ...e };
  }

  /** The groups were read again while the members of one are edited: its changes come in under the edit, and are said. */
  private followMembers() {
    const e = this.memberEdit;
    if (!e) return;
    const g = this.groups?.find((x) => x.id === e.group);
    if (!g || g.revision === e.revision) {
      if (!g) this.memberEdit = null;
      return;
    }
    const people = g.members.map((m) => m.id);
    const { add, remove } = listChange(e.form.base.people, people);
    const names = (ids: string[]) => ids.map((id) => g.members.find((m) => m.id === id)?.name ?? this.userName(id)).join(', ');
    e.form.moved({ people });
    const news = [...(add.length ? [{ label: tr('נוספו'), now: names(add) }] : []), ...(remove.length ? [{ label: tr('הוסרו'), now: names(remove) }] : [])];
    this.memberEdit = { ...e, revision: g.revision, news: news.length ? news : e.news };
  }

  private async saveRename(g: AccessGroup) {
    const name = (this.renameDraft ?? '').trim();
    if (!name || name === g.name) {
      this.renameDraft = null;
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      await renameGroup(g.id, name, g.revision);
      this.renameDraft = null;
      this.flash(tr('שם הקבוצה עודכן ל"{name}"', { name }));
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async removeGroup(g: AccessGroup) {
    this.busy = true;
    this.error = '';
    try {
      await deleteGroup(g.id, g.revision);
      this.selectedGroup = null;
      this.flash(tr('הקבוצה "{name}" נמחקה', { name: g.name }));
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async runPreview() {
    if (!this.previewUser) return;
    const [scope_type, scope_id] = this.previewScope.split(':') as [string, string];
    this.busy = true;
    this.error = '';
    try {
      this.preview = await previewAccess({ user_id: this.previewUser, scope_type, scope_id });
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  // ---- API rendering ----

  /** A delegated administrator revokes only allow-listed roles, never their own binding (the server checks it again). */
  private canRevoke(b: AccessBinding, canAssign: boolean): boolean {
    if (!canAssign || b.via_group) return false;
    const d = this.directory;
    if (d?.delegated) {
      if (!(d.assignable_roles ?? []).includes(b.role_id)) return false;
      if (b.subject_kind === 'user' && b.subject_id === session.me?.user.id) return false;
    }
    return true;
  }

  private renderBindingRow(b: AccessBinding, canAssign: boolean) {
    return html`<div class="bind" data-binding=${b.id}>
      <div><strong>${b.role_name}</strong> · ${b.scope_name}${b.effect === 'deny' ? html` <sw-badge kind="forbidden" label=${tr('חסימה')}></sw-badge>` : nothing}<div class="sub">${b.via_group ? `${tr('דרך קבוצה "{name}"', { name: b.via_group })} · ` : ''}${tr('מאז {time}', { time: fmtWhen(b.created_at) })}${b.expires_at ? ` · ${tr('עד {time}', { time: fmtWhen(b.expires_at) })}` : ''} · ${tr('רוויזיה {n}', { n: b.permission_revision })}</div></div>
      ${this.canRevoke(b, canAssign) ? html`<sw-button size="sm" variant="ghost" icon="trash" data-revoke ?disabled=${this.busy} @click=${() => this.revoke(b)}>${tr('ביטול')}</sw-button>` : nothing}
    </div>`;
  }

  private renderWizard() {
    const w = this.wizard;
    if (!w || !this.roles) return nothing;
    const role = this.roles.roles.find((r) => r.id === w.roleId);
    const scope = this.scopeOptions.find((s) => `${s.type}:${s.id}` === w.scopeKey);
    const systemRole = role?.system_role ?? false;
    const deny = w.effect === 'deny';
    // T055: a camera is its own kind of scope - the picker lists only the cameras the server says are in reach
    const assignRole = role?.permissions.includes('rbac.assign') ?? false;
    const customers = forCustomers(role); // CUSTOMER-ROLE-BUILDING-2810: for a building at least
    const placeOpts = scopesFor(customers, this.scopeOptions.filter((s) => s.type !== 'camera'));
    const cameraOpts = this.scopeOptions.filter((s) => s.type === 'camera');
    const onCamera = w.scopeKey.startsWith('camera:');
    return html`<div class="wiz">
      <sw-steps .steps=${[tr('תפקיד'), tr('היקף'), tr('תצוגה מקדימה'), tr('שמירה')]} .current=${2}></sw-steps>
      <div class="hint">${w.subjectKind === 'group' ? tr('שיוך לקבוצה:') : tr('שיוך למשתמש:')} <strong>${w.subjectName}</strong></div>
      ${this.directory?.delegated
        ? nothing /* T082 security review: a deny binding is a system-administrator tool; the server refuses it too */
        : html`<sw-field label=${tr('סוג שיוך')}><select data-wizard-effect @change=${(e: Event) => (this.wizard = { ...w, effect: (e.target as HTMLSelectElement).value as 'allow' | 'deny' })}>
            <option value="allow" ?selected=${!deny}>${tr('הרשאה — מוסיף את הרשאות התפקיד בהיקף')}</option>
            <option value="deny" ?selected=${deny}>${tr('חסימה — מסיר את הרשאות התפקיד בהיקף, גם אם שיוך אחר מרשה')}</option>
          </select></sw-field>`}
      <sw-field label=${tr('תפקיד')}><select data-wizard-role @change=${(e: Event) => this.pickRole(w, (e.target as HTMLSelectElement).value)}>${this.roles.roles.map((r) => html`<option value=${r.id} ?selected=${r.id === w.roleId}>${r.name}</option>`)}</select></sw-field>
      <sw-field label=${tr('סוג היקף')}><select data-wizard-scope-kind @change=${(e: Event) => this.pickScopeKind(w, (e.target as HTMLSelectElement).value === 'camera')}>
        <option value="place" ?selected=${!onCamera}>${tr('התקנה / אתר / מבנה / קומה')}</option>
        <option value="camera" ?selected=${onCamera} ?disabled=${!cameraOpts.length || systemRole || assignRole || customers}>${tr('מצלמה')}</option>
      </select></sw-field>
      ${onCamera
        ? html`<sw-field label=${tr('מצלמה')}><select data-wizard-camera @change=${(e: Event) => (this.wizard = { ...w, scopeKey: (e.target as HTMLSelectElement).value })}>${cameraOpts.map((s) => html`<option value=${`${s.type}:${s.id}`} ?selected=${`${s.type}:${s.id}` === w.scopeKey}>${s.name.replace(/^מצלמה · /, '')}</option>`)}</select></sw-field>`
        : html`<sw-field label=${tr('היקף')}><select data-wizard-scope @change=${(e: Event) => (this.wizard = { ...w, scopeKey: (e.target as HTMLSelectElement).value })}>${w.scopeKey ? nothing : html`<option value="" disabled selected>${tr('יש לבחור היקף')}</option>`}${placeOpts.map((s) => html`<option value=${`${s.type}:${s.id}`} .selected=${live(`${s.type}:${s.id}` === w.scopeKey)} ?disabled=${systemRole && s.type !== 'installation'}>${s.name}</option>`)}</select></sw-field>`}
      ${onCamera ? html`<div class="hint" data-camera-scope-hint>${tr('היקף מצלמה: ההרשאות חלות על המצלמה הזו בלבד — שידור חי, הקלטות, אירועים וייצוא שלה. במפה תוצג תוכנית הקומה שלה עם המצלמה הזו בלבד, בלי התקנים ובלי מצלמות אחרות. חסימה ברמה רחבה יותר (קומה, אתר, התקנה) גוברת גם עליה.')}</div>` : nothing}
      ${this.directory?.delegated ? html`<div class="hint" data-delegated-hint>${tr('כמנהל אתר מוצגים רק התפקידים שמותר לך להאציל וההיקפים שבאחריותך. אינך משנה את השיוכים של עצמך ואינך יוצר חסימות.')}</div>` : nothing}
      ${w.subjectKind === 'group' ? html`<div class="hint">${tr('לפני השמירה תוצג ההשפעה על כל אחד מחברי הקבוצה.')}</div>` : nothing}
      ${role
        ? deny
          ? html`<div class="eff">
              <div><div class="sec">${tr('ייחסמו ב־{scope}', { scope: scope?.name ?? tr('ההיקף') })}</div>${this.names(role.permissions).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div>`)}</div>
              <div class="hint" style="align-self:start">${tr('חסימה פועלת רק על ההרשאות שהתפקיד הזה מקנה, ורק בהיקף שנבחר. היא גוברת על כל שיוך "הרשאה" אחר לאותו משתמש באותה הרשאה ובאותו היקף (או היקף שמכיל אותו) — לא על שיוכים בהיקפים לא קשורים.')}${scope && ['site', 'building', 'floor'].includes(scope.type) ? html`<p data-deny-place-hint>${tr('החסימה חלה על כל מה שנמצא במקום הזה. התקן שלא רשום במערכת איפה הוא נמצא לא ייחסם.')}</p>` : nothing}</div>
            </div>`
          : onCamera
            ? html`<div class="eff" data-camera-effect>
                <div><div class="sec">${tr('מותר ב־{scope}', { scope: scope?.name ?? tr('המצלמה') })}</div>${this.names(role.permissions.filter((p) => CAMERA_PERMISSIONS.has(p))).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div>`)}</div>
                <div><div class="sec">${tr('ללא השפעה בהיקף מצלמה')}</div>${this.names(role.permissions.filter((p) => !CAMERA_PERMISSIONS.has(p))).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="close" size=${14} style="color:var(--sw-text-3)"></sw-icon></div>`)}<div class="row"><span>${tr('כל מצלמה אחרת')}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div></div>
              </div>`
          : html`<div class="eff">
              <div><div class="sec">${tr('מותר ב־{scope}', { scope: scope?.name ?? tr('ההיקף') })}</div>${this.names(role.permissions).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div>`)}</div>
              <div><div class="sec">${tr('לא כלול / מחוץ להיקף')}</div>${this.names(role.sensitive_missing).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div>`)}<div class="row"><span>${tr('כל היקף אחר')}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div></div>
            </div>`
        : nothing}
      ${systemRole ? html`<div class="hint">${tr('תפקיד עם הרשאות מערכת מוקצה רק ברמת ההתקנה כולה.')}</div>` : nothing}
      <div class="hint">${tr('הרשאות בתוך Arx בלבד. שום דבר לא נכתב למערכת הבית. השינוי נרשם באודיט עם diff לפני/אחרי.')}</div>
    </div>`;
  }

  /** CR-008: the per-user remote-access flag (remote.policy = flag). Off ends the user's remote sessions at once - so
   * with active sessions the switch first shows the impact ("N כניסות פעילות ייסגרו") and waits for a confirmation
   * (CR-008 P2). */
  private requestRemote(u: DirectoryUser, enabled: boolean) {
    const active = u.remote_sessions ?? 0;
    if (!enabled && active > 0 && (this.directory?.remote_policy ?? 'flag') === 'flag' && !u.remote_admin_default) {
      this.remoteOff = { userId: u.id, count: active };
      return;
    }
    void this.toggleRemote(u.id, enabled);
  }

  private async toggleRemote(userId: string, enabled: boolean) {
    this.busy = true;
    this.error = '';
    this.remoteOff = null;
    try {
      const r = await setRemoteAccess(userId, enabled);
      const done = enabled ? tr('הגישה מרחוק הופעלה') : r.sessions_ended ? `${tr('הגישה מרחוק כובתה')} · ${tr('{n} כניסות נסגרו', { n: r.sessions_ended })}` : tr('הגישה מרחוק כובתה');
      this.remoteFor = userId;
      await this.back.confirm(() => this.flash(done), () => this.directory?.users.find((u) => u.id === userId)?.remote_access === enabled);
    } catch (err) {
      await this.refused(err);
    } finally {
      this.busy = false;
    }
  }

  /** CR-008 P2: "N כניסות פעילות · אחרונה <when>" - the user's remote sign-ins as the roles screen shows them. */
  private remoteStats(u: DirectoryUser) {
    const n = u.remote_sessions ?? 0;
    const active = n === 0 ? tr('אין כניסות פעילות מרחוק') : n === 1 ? tr('כניסה פעילה אחת') : tr('{n} כניסות פעילות', { n });
    return `${active} · ${u.remote_last_sign_in ? tr('כניסה אחרונה מרחוק {time}', { time: fmtWhen(u.remote_last_sign_in) }) : tr('טרם נכנס מרחוק')}`;
  }

  private renderUsersApi() {
    const dir = this.directory!;
    const canAssign = dir.can_assign;
    const remoteColumn: TableColumn[] = dir.delegated
      ? []
      : [{ key: 'remote_access', label: tr('מרחוק'), render: (r) => { const u = r as unknown as DirectoryUser; const n = u.remote_sessions ?? 0; return html`<span data-remote-col style="font-size:var(--sw-fs-xs)">${u.remote_access_basis === 'admin_default' ? tr('ברירת מחדל (מנהל)') : u.remote_access ? tr('מופעלת') : tr('כבויה')}${n ? html` · <sw-badge kind="live" label=${n === 1 ? tr('מחובר') : tr('{n} חיבורים', { n })}></sw-badge>` : nothing}</span><div style="font-size:var(--sw-fs-xs);color:var(--sw-text-3)">${u.remote_last_sign_in ? tr('אחרונה {time}', { time: fmtWhen(u.remote_last_sign_in) }) : tr('טרם נכנס')}</div>`; } }];
    const allColumns: TableColumn[] = [
      { key: 'name', label: tr('שם'), render: (r) => html`<div style="display:flex;align-items:center;gap:10px"><sw-avatar name=${String(r.name)} size=${30}></sw-avatar><div style="min-inline-size:0;white-space:normal;overflow-wrap:anywhere"><strong>${String(r.name)}</strong>${r.is_admin ? html` <sw-badge kind="neutral" label=${tr('מנהל במערכת הבית · מידע בלבד')}></sw-badge>` : nothing}${r.is_self ? html` <sw-badge kind="recorded" label=${tr('אני')}></sw-badge>` : nothing}${secondaryIdentity(String(r.name), String(r.username ?? ''), String(r.id ?? '')) ? html`<div style="font-size:var(--sw-fs-xs);color:var(--sw-text-3);direction:ltr;text-align:start">${secondaryIdentity(String(r.name), String(r.username ?? ''), String(r.id ?? ''))}</div>` : nothing}${this.pageMark('user', String(r.id))}</div></div>` },
      { key: 'bindings', label: tr('תפקיד · היקף'), render: (r) => { const bs = r.bindings as AccessBinding[]; return bs.length ? html`${bs.slice(0, 2).map((b) => html`<div style="font-size:var(--sw-fs-xs);white-space:normal;overflow-wrap:anywhere;min-inline-size:16ch"><strong>${b.role_name}</strong> · ${b.scope_name}${b.via_group ? ` (${tr('קבוצה')})` : ''}${b.effect === 'deny' ? html` <span data-binding-deny style="color:var(--sw-danger-text);font-weight:var(--sw-fw-semibold)">· ${tr('חסימה')}</span>` : nothing}</div>`)}${bs.length > 2 ? html`<div style="font-size:var(--sw-fs-xs);color:var(--sw-text-3)">+${bs.length - 2}</div>` : nothing}` : html`<span style="font-size:var(--sw-fs-xs);color:var(--sw-text-3)">${tr('ללא שיוך · אין גישה לתוכן')}</span>`; } },
      // BREAKUI-297: a user in many groups with long names kept the cell on one line and pushed the status column out of the card
      // (the table scrolled sideways at 1440 px): at most two lines, the full list as the tooltip
      { key: 'groups', label: tr('קבוצות'), render: (r) => { const t = (r.groups as { name: string }[]).map((g) => g.name).join(', '); return html`<span title=${t} style="font-size:var(--sw-fs-xs);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;white-space:normal;overflow-wrap:anywhere;min-inline-size:12ch;max-inline-size:32ch">${t || '—'}</span>`; } },
      { key: 'active', label: tr('מצב'), render: (r) => html`<span style="display:inline-flex;align-items:center;gap:6px;font-size:var(--sw-fs-xs)"><i style="inline-size:7px;block-size:7px;border-radius:50%;background:${r.active ? 'var(--sw-live)' : 'var(--sw-offline)'}"></i>${r.active ? tr('פעיל') : tr('ללא גישה')}</span>` },
      { key: 'sync_status', label: tr('סנכרון'), render: (r) => html`<span style="font-size:var(--sw-fs-xs)">${SYNC_LABEL[r.sync_status as DirectoryUser['sync_status']]}</span><div style="font-size:var(--sw-fs-xs);color:var(--sw-text-3)">${r.last_seen_at ? tr('נראה {time}', { time: fmtWhen(String(r.last_seen_at)) }) : tr('טרם נכנס')}</div>` },
      ...remoteColumn,
    ];
    const columns = allColumns.filter((col) => !this.narrow || !['groups', 'sync_status', 'remote_access'].includes(col.key));
    const u = dir.users.find((x) => x.id === this.selected) ?? null;
    return html`
      <div class="stage">
        ${dir.users.length
          ? html`<sw-table .columns=${columns} .rows=${dir.users as unknown as Record<string, unknown>[]} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => { this.selected = e.detail.id; this.wizard = null; }}></sw-table>`
          : html`<sw-state-panel icon="users" state="empty" heading=${tr('אין משתמשים עדיין')} hint=${dir.directory.paired ? tr('הספרייה תגיע מהגשר תוך דקה.') : tr('צמד את גשר Arx למערכת הבית כדי לקבל את רשימת המשתמשים.')}></sw-state-panel>`}
        ${u
          ? html`<sw-drawer open modal heading=${u.name} subheading=${`${tr('מערכת הבית')} · ${u.username || u.id} · ${u.active ? tr('פעיל') : tr('ללא גישה')}`} data-user-drawer @close=${() => { this.selected = null; this.wizard = null; }}>
              ${this.wizard && this.wizard.subjectKind === 'user'
                ? this.renderWizard()
                : html`<dl>
                    <dt>${tr('מקור זהות')}</dt><dd>${tr('מערכת הבית')} · <span class="ltr">${u.id}</span></dd>
                    <dt>${tr('סנכרון')}</dt><dd>${SYNC_LABEL[u.sync_status]}${u.synced_at ? ` · ${fmtWhen(u.synced_at)}` : ''}</dd>
                    <dt>${tr('ב־Arx')}</dt><dd>${u.first_seen_at ? `${tr('מאז {time}', { time: fmtWhen(u.first_seen_at) })} · ${tr('לאחרונה {time}', { time: fmtWhen(u.last_seen_at) })}` : tr('טרם נכנס לממשק')}</dd>
                    <dt>${tr('מנהל במערכת הבית')}</dt><dd>${u.is_admin ? tr('כן · מידע בלבד, לא תפקיד במערכת') : tr('לא')}</dd>
                    <dt>${tr('קבוצות')}</dt><dd>${u.groups.map((g) => g.name).join(', ') || '—'}</dd>
                    ${dir.delegated ? nothing : html`<dt>${tr('גישה מרחוק')}</dt><dd data-remote-access>${can('system.configure')
                      ? html`<sw-toggle label="SmplWise Arx" .checked=${live(!!u.remote_access && this.remoteOff?.userId !== u.id)} ?disabled=${this.busy || u.remote_access_basis === 'admin_default'} data-remote-access-toggle @change=${(e: CustomEvent<{ checked: boolean }>) => this.requestRemote(u, e.detail.checked)}></sw-toggle>`
                      : u.remote_access_basis === 'admin_default' ? tr('ברירת מחדל (מנהל)') : u.remote_access ? tr('מופעלת') : tr('כבויה')}
                      ${u.remote_access_basis === 'admin_default' ? html`<div class="sub" data-remote-admin-default>${tr('ברירת מחדל (מנהל) · משתנה בהגדרות ‹ גישה מרחוק')}</div>` : nothing}
                      <div class="sub" data-remote-stats>${this.remoteStats(u)}</div>
                      ${this.remoteOff?.userId === u.id
                        ? html`<div class="remote-off" role="alert" data-remote-off-impact>
                            <span>${this.remoteOff.count === 1 ? tr('כניסה פעילה אחת תיסגר עכשיו') : tr('{n} כניסות פעילות ייסגרו עכשיו', { n: this.remoteOff.count })} (${tr('כולל חיבורי וידאו פתוחים')}).</span>
                            <sw-button size="sm" variant="danger" data-remote-off-confirm ?disabled=${this.busy} @click=${() => void this.toggleRemote(u.id, false)}>${tr('כבה וסגור')}</sw-button>
                            <sw-button size="sm" variant="ghost" @click=${() => (this.remoteOff = null)}>${tr('ביטול')}</sw-button>
                          </div>`
                        : nothing}
                      </dd>${this.remoteFor === u.id && this.back.shown ? html`<dd class="wide">${this.back.note()}</dd>` : nothing}`}
                    ${!dir.delegated && can('system.configure') ? html`<dt>${t('secondFactor.adminLabel')}</dt><dd data-second-factor-user><sw-user-factors .userId=${u.id}></sw-user-factors></dd>` : nothing}
                    ${!dir.delegated && can('system.configure') ? html`<dt>${t('secondFactor.overrideLabel')}</dt><dd data-second-factor-policy-user><sw-second-factor-policy kind="user" .subjectId=${u.id}></sw-second-factor-policy></dd>` : nothing}
                    ${!dir.delegated && can('system.configure') ? html`<dt>${tr('אזעקה')}</dt><dd data-alarm-user-policy><system-alarm-user .userId=${u.id} ?canEdit=${!this.busy}></system-alarm-user></dd>` : nothing}
                  </dl>
                  <div class="sec">${tr('שיוכים')}</div>
                  ${u.bindings.length ? u.bindings.map((b) => this.renderBindingRow(b, canAssign)) : html`<div class="hint">${tr('ללא שיוך: אין גישה לתוכן.')}</div>`}
                  <div class="hint">${tr('אין כאן כפתור לשינוי הסיסמה של מערכת הבית או להפיכה למנהל שלה. מנהל במערכת הבית אינו מקבל תפקיד ב־Arx אוטומטית.')}</div>`}
              <div slot="footer" class="dfoot">
                ${this.wizard
                  ? html`<sw-button variant="primary" size="sm" icon="check" data-wizard-save ?disabled=${this.busy || !this.wizard?.scopeKey} @click=${() => this.saveWizard()}>${tr('שמור שיוך')}</sw-button><sw-button variant="ghost" size="sm" @click=${() => (this.wizard = null)}>${tr('ביטול')}</sw-button>`
                  : html`${canAssign && !(dir.delegated && u.is_self) ? html`<sw-button variant="primary" size="sm" icon="plus" data-assign @click=${() => this.startWizard('user', u.id, u.name)}>${tr('שיוך תפקיד')}</sw-button>` : nothing}
                    <sw-button variant="ghost" size="sm" icon="shield" data-user-effective @click=${() => { this.previewUser = u.id; this.selected = null; this.setTab('effective'); void this.runPreview(); }}>${tr('הרשאות אפקטיביות')}</sw-button>
                    ${this.pageButton('user', u.id)}`}
              </div>
            </sw-drawer>`
          : nothing}
      </div>
    `;
  }

  private renderGroupsApi() {
    const groups = this.groups ?? [];
    const dir = this.directory!;
    const canAssign = dir.can_assign;
    const columns: TableColumn[] = [
      { key: 'name', label: tr('קבוצה'), render: (r) => html`<strong>${String(r.name)}</strong>` },
      { key: 'members', label: tr('חברים'), render: (r) => html`${(r.members as { name: string }[]).length}` },
      { key: 'bindings', label: tr('שיוכים (תפקיד · היקף)'), render: (r) => html`${(r.bindings as AccessBinding[]).map((b) => html`<div style="font-size:var(--sw-fs-xs)">${b.role_name} · ${b.scope_name}${b.effect === 'deny' ? html` <span data-binding-deny style="color:var(--sw-danger-text);font-weight:var(--sw-fw-semibold)">· ${tr('חסימה')}</span>` : nothing}</div>`)}` },
    ];
    const g = groups.find((x) => x.id === this.selectedGroup) ?? null;
    const memberSet = new Set(this.memberEdit?.form.draft.people ?? g?.members.map((m) => m.id) ?? []);
    const canManage = this.groupsMeta.can_manage;
    const delegated = !!dir.delegated;
    const me = session.me?.user.id;
    const inUse = g ? g.members.length > 0 || g.bindings.length > 0 : false;
    // members the list below cannot show (a delegated admin sees active people only) stay checked and untouched
    const known = new Set(dir.users.map((u) => u.id));
    const hidden = g ? g.members.filter((m) => !known.has(m.id)) : [];
    return html`
      <sw-card heading=${tr('קבוצות')} subheading=${delegated ? tr('הקבוצות שכל השיוכים שלהן בתוך ההיקף שלך · חברות ושיוך תפקידים מרשימת ההאצלה') : tr('קבוצה מקבלת תפקיד בהיקף, וכל חבריה יורשים אותו · ההרשאות האפקטיביות = השיוכים האישיים + שיוכי הקבוצות, בכל היקף בנפרד')} data-groups-card>
        ${canManage
          ? html`<div class="toolbar"><sw-field label=${tr('קבוצה חדשה')}><input data-group-new .value=${this.newGroup} placeholder=${tr('למשל: עורכי קומה 2')} @input=${(e: Event) => (this.newGroup = (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.addGroup(); }} /></sw-field><sw-button size="sm" icon="plus" data-group-create ?disabled=${this.busy || !this.newGroup.trim()} @click=${() => this.addGroup()}>${tr('יצירה')}</sw-button></div>`
          : html`<div class="hint">${delegated ? tr('יצירה, שינוי שם ומחיקה של קבוצות — מנהל המערכת בלבד. קבוצה שיש לה שיוך מחוץ להיקף שלך, או שאתה חבר בה, אינה מוצגת כאן.') : tr('יצירה, שינוי שם ומחיקה של קבוצות דורשים ניהול תפקידים (מנהל מערכת).')}</div>`}
      </sw-card>
        <div class="stage groups-stage">
          ${groups.length
            ? html`<sw-table .columns=${columns} .rows=${groups as unknown as Record<string, unknown>[]} .selected=${this.selectedGroup} @row-select=${(e: CustomEvent<{ id: string }>) => { this.selectedGroup = e.detail.id; this.memberEdit = null; this.wizard = null; this.renameDraft = null; }}></sw-table>`
            : html`<sw-state-panel icon="users" state="empty" heading=${tr('אין קבוצות')} hint=${delegated ? tr('אין קבוצה שכל השיוכים שלה בתוך ההיקף שלך.') : tr('קבוצה מקבלת תפקיד בהיקף, וכל חבריה יורשים אותו. קבוצות Arx בלבד, לא קבוצות של מערכת הבית.')}></sw-state-panel>`}
          ${g
            ? html`<sw-drawer open modal heading=${g.name} subheading=${`${tr('{n} חברים', { n: g.members.length })} · ${tr('{n} שיוכים', { n: g.bindings.length })} · ${tr('רוויזיה {n}', { n: g.revision })}`} data-group-drawer @close=${() => { this.selectedGroup = null; this.memberEdit = null; this.wizard = null; this.renameDraft = null; }}>
                ${this.wizard && this.wizard.subjectKind === 'group'
                  ? this.renderWizard()
                  : html`${canManage
                      ? html`<div class="toolbar" style="margin-block-end:8px"><sw-field label=${tr('שם הקבוצה')}><input data-group-rename .value=${this.renameDraft ?? g.name} @input=${(e: Event) => (this.renameDraft = (e.target as HTMLInputElement).value)} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.saveRename(g); }} /></sw-field><sw-button size="sm" data-group-rename-save ?disabled=${this.busy || this.renameDraft === null || !this.renameDraft.trim() || this.renameDraft.trim() === g.name} @click=${() => this.saveRename(g)}>${tr('שינוי שם')}</sw-button></div>`
                      : nothing}
                    <div class="sec">${tr('שיוכים של הקבוצה')}</div>
                    ${g.bindings.length ? g.bindings.map((b) => this.renderBindingRow(b, canAssign)) : html`<div class="hint">${tr('ללא שיוך: החברים אינם מקבלים דבר דרך הקבוצה.')}</div>`}
                    <div class="sec">${tr('חברים')} · ${memberSet.size}</div>
                    <sw-edit-conflict .theirs=${this.memberEdit?.news ?? []}></sw-edit-conflict>
                    <div class="members in-drawer">${dir.users.map((u) => html`<label><input type="checkbox" data-member=${u.id} ?disabled=${!canAssign || (delegated && u.id === me)} .checked=${live(memberSet.has(u.id))} @change=${(e: Event) => this.toggleMember(g, u.id, (e.target as HTMLInputElement).checked)} /> ${u.name}<span class="hint">${u.active ? '' : ' · ' + tr('ללא גישה')}${delegated && u.id === me ? ' · ' + tr('לא ניתן לצרף את עצמך') : ''}</span></label>`)}${hidden.map((m) => html`<label><input type="checkbox" checked disabled /> ${m.name}<span class="hint"> · ${tr('מחוץ לרשימה שלך')}</span></label>`)}</div>
                    <div class="hint">${tr('שינוי חברות ושיוך נבדקים מול כל השיוכים של הקבוצה, מוצגים לפני השמירה עם ההשפעה על כל משתמש, ונרשמים באודיט.')}</div>
                    ${canManage && inUse ? html`<div class="hint" data-group-in-use>${tr('מחיקה אפשרית רק לקבוצה ללא חברים וללא שיוכים — הסר אותם קודם.')}</div>` : nothing}`}
                <div slot="footer" class="dfoot">
                  ${this.wizard
                    ? html`<sw-button variant="primary" size="sm" icon="check" data-wizard-save ?disabled=${this.busy || !this.wizard?.scopeKey} @click=${() => this.saveWizard()}>${tr('שמור שיוך')}</sw-button><sw-button variant="ghost" size="sm" @click=${() => (this.wizard = null)}>${tr('ביטול')}</sw-button>`
                    : html`${canAssign
                        ? html`<sw-button variant="primary" size="sm" icon="check" data-group-save-members ?disabled=${this.busy || !this.memberEdit?.form.ready} @click=${() => this.saveMembers(g)}>${tr('שמור חברים')}</sw-button>
                          <sw-button size="sm" icon="plus" data-group-bind ?disabled=${this.busy} @click=${() => this.startWizard('group', g.id, g.name)}>${tr('שיוך תפקיד')}</sw-button>`
                        : nothing}
                      ${canManage ? html`<sw-button variant="danger" size="sm" icon="trash" class="end" data-group-delete ?disabled=${this.busy || inUse} @click=${() => this.removeGroup(g)}>${tr('מחיקה')}</sw-button>` : nothing}`}
                </div>
                ${this.renderGroupChange() /* the modal drawer makes the page behind inert: its confirmation lives inside it */}
              </sw-drawer>`
            : nothing}
        </div>
      ${g ? nothing : this.renderGroupChange()}
    `;
  }

  private renderGroupChange() {
    const c = this.groupChange;
    if (!c) return nothing;
    const im = c.impact;
    const changeLabel = { member: tr('חבר'), added: tr('מצטרף'), removed: tr('יוצא') } as const;
    return html`<sw-dialog open heading=${tr('השפעת השינוי')} subheading=${c.heading} data-group-impact @close=${() => (this.groupChange = null)}>
      <div class="impact">
        <strong>${tr('{n} משתמשים מושפעים', { n: im.users.length })}</strong>${im.scopes.length ? html` · ${tr('היקפים:')} ${im.scopes.map((s) => s.scope_name).join(', ')}` : html` · ${tr('לקבוצה אין שיוך, ולכן השינוי אינו משנה הרשאות')}`}
      </div>
      ${im.users.length
        ? html`<div class="members" style="margin-block-start:8px">${im.users.map((u) => html`<div class="bind" data-impact-user=${u.id}>
            <div><strong>${u.name}</strong> <sw-badge kind=${u.change === 'removed' ? 'forbidden' : 'recorded'} label=${changeLabel[u.change]}></sw-badge>
              <div class="sub">${u.added.length ? html`<span class="ok">${tr('יתווספו:')} ${this.names(u.added, im.labels).join(', ')}</span>` : tr('ללא הרשאות חדשות')} · ${u.removed.length ? html`<span class="err">${tr('יוסרו:')} ${this.names(u.removed, im.labels).join(', ')}</span>` : tr('ללא הסרות')}</div></div>
          </div>`)}</div>`
        : html`<div class="hint" style="margin-block-start:8px">${tr('אין חברים בקבוצה: אף משתמש אינו מושפע כרגע. מי שיצורף בהמשך יירש את השיוך.')}</div>`}
      <div class="hint" style="margin-block-start:8px">${tr('הרשאות בתוך Arx בלבד. השינוי נרשם באודיט (מזהים בלבד) וחל מהבקשה הבאה של כל משתמש.')}</div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.groupChange = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-group-impact-confirm ?disabled=${this.busy} @click=${() => this.confirmGroupChange()}>${c.confirmLabel}</sw-button>
    </sw-dialog>`;
  }

  private openRole(r?: RoleInfo) {
    this.roleImpact = null;
    const sens = new Set(this.roles?.sensitive ?? []);
    this.roleEdit = r
      ? { id: r.id, revision: r.revision ?? 1, name: r.name, description: r.description ?? '', permissions: r.permissions.filter((p) => !sens.has(p)), sensitive: r.permissions.filter((p) => sens.has(p)), delegable: !!r.delegable }
      : { id: null, revision: 0, name: '', description: '', permissions: ['map.read'], sensitive: [], delegable: false };
    this.scheduleImpact();
  }

  private toggleRolePerm(p: string, sensitive: boolean) {
    const e = this.roleEdit;
    if (!e) return;
    const key = sensitive ? 'sensitive' : 'permissions';
    const list = e[key].includes(p) ? e[key].filter((x) => x !== p) : [...e[key], p];
    this.roleEdit = { ...e, [key]: list };
    this.scheduleImpact();
  }

  private scheduleImpact() {
    window.clearTimeout(this.roleImpactTimer);
    this.roleImpactTimer = window.setTimeout(() => void this.loadImpact(), 300);
  }

  private async loadImpact() {
    const e = this.roleEdit;
    if (!e || (!e.permissions.length && !e.sensitive.length)) {
      this.roleImpact = null;
      return;
    }
    try {
      this.roleImpact = await previewRole({ role_id: e.id, permissions: e.permissions, sensitive: e.sensitive });
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async saveRole() {
    const e = this.roleEdit;
    if (!e || !e.name.trim()) return;
    this.busy = true;
    this.error = '';
    try {
      const body = { name: e.name.trim(), description: e.description, permissions: e.permissions, sensitive: e.sensitive, delegable: e.delegable && !e.sensitive.length && !e.permissions.includes('rbac.assign') };
      if (e.id) {
        await updateRole(e.id, { ...body, revision: e.revision });
        this.roleEdit = null;
        this.roleImpact = null;
        this.toaster.show(tr('התפקיד עודכן; השינוי חל על כל המשויכים ברענון הבא'), { ms: 0 });
        this.roles = await listRoles();
        return;
      }
      const created = await createRole(body);
      // owner round 4 (1.2): the role itself is saved from this point on, whatever happens next - close the
      // dialog and refresh the list right away, so a failure in the *separate* auto-assign call below (it used
      // to be inside the same try/catch) can never again read as "the role did not save".
      this.roleEdit = null;
      this.roleImpact = null;
      this.roles = await listRoles();
      const me = session.me?.user.id;
      if (e.assignMe !== false && me) {
        try {
          await createBinding({ subject_kind: 'user', subject_id: me, role_id: created.id, scope_type: 'installation', scope_id: '*' });
          this.toaster.show(tr('התפקיד "{name}" נוצר ושויך אליך (כל המתקן). ההרשאות החדשות ייכנסו לתוקף ברענון הבא של הדף.', { name: created.name }), { ms: 0 });
        } catch (bindErr) {
          this.toaster.show(tr('התפקיד "{name}" נוצר, אך השיוך האוטומטי אליך נכשל ({error}). שייך אותו ידנית בלשונית "שיוכים".', { name: created.name, error: describeError(bindErr) }), { ms: 0 });
        }
      } else {
        this.toaster.show(tr('התפקיד "{name}" נוצר. שייך אותו למשתמש או לקבוצה בלשונית "שיוכים".', { name: created.name }), { ms: 0 });
      }
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private setAllRolePerms(kind: 'permissions' | 'sensitive', ids: string[], on: boolean) {
    const e = this.roleEdit;
    if (!e) return;
    this.roleEdit = { ...e, [kind]: on ? [...new Set([...e[kind], ...ids])] : e[kind].filter((p) => !ids.includes(p)) };
    this.scheduleImpact();
  }

  private async removeRole(r: RoleInfo) {
    this.busy = true;
    this.error = '';
    try {
      await deleteRole(r.id);
      this.roleDelete = null;
      this.roles = await listRoles();
    } catch (err) {
      this.error = describeError(err);
      this.roleDelete = null;
    } finally {
      this.busy = false;
    }
  }

  private async toggleDelegable(roleId: string) {
    const on = this.roles?.delegable_roles?.includes(roleId) ?? false;
    this.busy = true;
    this.error = '';
    try {
      await changeDelegation(on ? { remove: [roleId] } : { add: [roleId] });
      this.roles = await listRoles();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderRoleDialog() {
    const e = this.roleEdit;
    const roles = this.roles;
    if (!e || !roles) return nothing;
    const sens = new Set(roles.sensitive);
    const sys = new Set(roles.system_permissions ?? []);
    const ordinary = Object.keys(roles.labels).filter((p) => !sens.has(p) && !sys.has(p));
    // WXPERM: a legacy permission name (access.release -> access.doors.open) is offered only to a role that already holds it,
    // so it can be removed; a new grant uses the new name
    const held = new Set(e.id ? roles.roles.find((r) => r.id === e.id)?.permissions ?? [] : []);
    const sensitive = customRoleSensitive(legacyFiltered(roles.sensitive, roles.legacy_permissions, held), roles.system_permissions);
    const im = this.roleImpact;
    return html`<sw-dialog open heading=${e.id ? tr('עריכת תפקיד מותאם') : tr('תפקיד מותאם חדש')} subheading=${tr('הרשאות רגילות + הרשאות רגישות במפורש · ללא הרשאות מערכת · ההשפעה מוצגת לפני השמירה')} data-role-dialog @close=${() => (this.roleEdit = null)}>
      ${this.error ? html`<div class="err banner" data-role-error>${this.error}</div>` : nothing}
      <sw-field label=${tr('שם')}><input data-role-name .value=${e.name} @input=${(ev: Event) => (this.roleEdit = { ...e, name: (ev.target as HTMLInputElement).value })} /></sw-field>
      <sw-field label=${tr('תיאור')}><input .value=${e.description} @input=${(ev: Event) => (this.roleEdit = { ...e, description: (ev.target as HTMLInputElement).value })} /></sw-field>
      <div class="hint permsrow">${tr('הרשאות רגילות')}
        <span class="permsel">
          <sw-button size="sm" variant="ghost" data-role-perm-all @click=${() => this.setAllRolePerms('permissions', ordinary, true)}>${tr('בחר הכל')}</sw-button>
          <sw-button size="sm" variant="ghost" data-role-perm-none @click=${() => this.setAllRolePerms('permissions', ordinary, false)}>${tr('נקה הכל')}</sw-button>
        </span>
      </div>
      <div class="perms">${ordinary.map((p) => html`<label class="chk"><input type="checkbox" data-role-perm=${p} .checked=${e.permissions.includes(p)} @change=${() => this.toggleRolePerm(p, false)} /> ${roles.labels[p]}</label>`)}</div>
      <div class="hint permsrow" style="margin-block-start:6px">${tr('הרשאות רגישות — לעולם לא מרומזות, נדרשות במפורש')}
        <span class="permsel">
          <sw-button size="sm" variant="ghost" data-role-sensitive-all @click=${() => this.setAllRolePerms('sensitive', sensitive, true)}>${tr('בחר הכל')}</sw-button>
          <sw-button size="sm" variant="ghost" data-role-sensitive-none @click=${() => this.setAllRolePerms('sensitive', sensitive, false)}>${tr('נקה הכל')}</sw-button>
        </span>
      </div>
      <div class="perms">${sensitive.map((p) => html`<label class="chk sens"><input type="checkbox" data-role-sensitive=${p} .checked=${e.sensitive.includes(p)} @change=${() => this.toggleRolePerm(p, true)} /> ${this.names([p])}</label>`)}</div>
      ${!e.id ? html`<label class="chk" style="margin-block-start:6px"><sw-toggle size="sm" labelHidden in-label label=${tr('שייך את התפקיד אליי מיד (כל המתקן)')} data-role-assign-me .checked=${e.assignMe !== false} @change=${(ev: Event) => (this.roleEdit = { ...e, assignMe: toggled(ev) })}></sw-toggle> ${tr('שייך את התפקיד אליי מיד (כל המתקן)')}</label>` : nothing}
      <label class="chk" style="margin-block-start:6px"><sw-toggle size="sm" labelHidden in-label label=${tr('מנהל אתר רשאי להקצות תפקיד זה בהיקפו (בכפוף להרשאות שהוא מחזיק)')} data-role-delegable ?disabled=${e.sensitive.length > 0 || e.permissions.includes('rbac.assign')} .checked=${e.delegable && !e.sensitive.length && !e.permissions.includes('rbac.assign')} @change=${(ev: Event) => (this.roleEdit = { ...e, delegable: toggled(ev) })}></sw-toggle> ${tr('מנהל אתר רשאי להקצות תפקיד זה בהיקפו (בכפוף להרשאות שהוא מחזיק)')}${e.sensitive.length || e.permissions.includes('rbac.assign') ? html`<span class="hint"> · ${tr('לא זמין: תפקיד עם הרשאה רגישה או עם שיוך תפקידים אינו ניתן להאצלה')}</span>` : nothing}</label>
      ${im
        ? html`<div class="impact" data-role-impact>
            <strong>${tr('השפעת השינוי:')}</strong> ${tr('{n} שיוכים', { n: im.bindings })} · ${tr('{n} משתמשים', { n: im.users.length })}${im.users.length ? ` (${im.users.map((u) => u.name).join(', ')})` : ''}${im.groups.length ? ` · ${tr('{n} קבוצות', { n: im.groups.length })}` : ''}${im.scopes.length ? ` · ${tr('היקפים:')} ${im.scopes.join(', ')}` : ''}
            <div>${im.added.length ? html`${tr('יתווספו:')} ${this.names(im.added).join(', ')}` : tr('ללא הרשאות חדשות')} · ${im.removed.length ? html`<span class="err">${tr('יוסרו:')} ${this.names(im.removed).join(', ')}</span>` : tr('ללא הסרות')}</div>
          </div>`
        : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => (this.roleEdit = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-role-save ?disabled=${this.busy || !e.name.trim() || (!e.permissions.length && !e.sensitive.length)} @click=${() => this.saveRole()}>${e.id ? tr('שמירה') : tr('צור תפקיד')}</sw-button>
    </sw-dialog>`;
  }

  private renderRolesApi() {
    const roles = this.roles!;
    return html`<div class="roles">${roles.roles.map((r) => html`<sw-card class="role" data-role-card=${r.id}><h4><span class="ic"><sw-icon name=${r.custom ? 'user' : r.id === 'viewer' ? 'eye' : r.id === 'operator' ? 'play' : r.id === 'editor' ? 'edit' : r.id === 'site_admin' ? 'building' : r.id === 'kiosk' ? 'grid' : 'shield'} size=${14}></sw-icon></span>${r.name}${r.custom ? html` <sw-badge kind="recorded" label=${tr('מותאם')}></sw-badge>` : nothing}${r.system_role ? html` <sw-badge kind="neutral" label=${tr('הרשאות מערכת')}></sw-badge>` : nothing}${r.delegable ? html` <sw-badge kind="historic" label=${tr('ניתן להאצלה')}></sw-badge>` : nothing}</h4>${r.description ? html`<div class="desc">${r.description}</div>` : nothing}<div class="a">${tr('מותר:')} ${this.names(r.permissions).join(', ')}</div><div class="d">${tr('לא כלול אוטומטית:')} ${this.names(r.sensitive_missing).join(', ') || '—'}</div>${can('system.configure') ? html`<div class="pol" data-second-factor-policy-role>${t('secondFactor.overrideLabel')}<sw-second-factor-policy kind="role" .subjectId=${r.id}></sw-second-factor-policy></div>` : nothing}${this.pageMark('role', r.id)}<div class="acts">${r.custom && roles.can_manage_roles ? html`<sw-button size="sm" data-role-edit @click=${() => this.openRole(r)}>${tr('עריכה')}</sw-button><sw-button size="sm" variant="ghost" icon="trash" data-role-delete @click=${() => (this.roleDelete = r)}>${tr('מחיקה')}</sw-button>` : nothing}${this.pageButton('role', r.id)}</div></sw-card>`)}</div>
      ${roles.can_manage_roles
        ? html`<div style="margin-block-start:10px"><sw-button variant="primary" icon="plus" data-role-new @click=${() => this.openRole()}>${tr('תפקיד מותאם חדש')}</sw-button></div>
            <sw-card heading=${tr('האצלת שיוך תפקידים למנהלי אתר')} subheading=${tr('מנהל אתר משייך רק תפקידים מהרשימה הזו, רק הרשאות שהוא מחזיק בעצמו, רק בתוך ההיקף שלו, ולעולם לא לעצמו; קבוצה — רק כשכל השיוכים שלה בהיקף שלו')} style="margin-block-start:12px" data-delegation>
              <div class="chips">${roles.roles.filter((r) => !r.delegation_block).map((r) => html`<sw-chip data-delegable=${r.id} ?selected=${(roles.delegable_roles ?? []).includes(r.id)} @click=${() => void this.toggleDelegable(r.id)}>${r.name}</sw-chip>`)}</div>
              <div class="hint" style="margin-block-start:6px" data-delegation-blocked>${tr('לעולם לא ניתנים להאצלה:')} ${roles.roles.filter((r) => r.delegation_block).map((r) => `${r.name} (${r.delegation_block === 'system_role' ? tr('תפקיד ניהול / הרשאות מערכת') : r.delegation_block === 'assign_role' ? tr('כולל שיוך תפקידים') : tr('הרשאה רגישה')})`).join(' · ') || '—'}. ${tr('ברירת המחדל: צופה ומפעיל.')}</div>
            </sw-card>`
        : roles.delegated
          ? html`<div class="hint" style="margin-block-start:10px" data-delegation>${tr('מוצגים רק התפקידים שמותר לך לשייך בהיקף שלך (רשימת ההאצלה של ההתקנה). עריכת תפקידים והרשימה — מנהל המערכת בלבד.')}</div>`
          : nothing}
      <div class="hint">${tr('תפקידים מובנים אינם נערכים; תפקיד מותאם מורכב מהרשאות רגילות ומהרשאות רגישות שניתנות במפורש, ולעולם לא מהרשאות מערכת. התפקידים אינם סולם: עריכת מפה והיסטוריית וידאו הן יכולות נפרדות.')}</div>
      <elec-permission-rows .roles=${roles}></elec-permission-rows>
      ${this.renderRoleDialog()}
      ${this.roleDelete
        ? html`<sw-dialog open heading=${tr('מחיקת תפקיד')} subheading=${this.roleDelete.name} @close=${() => (this.roleDelete = null)}>
            <div class="hint">${tr('תפקיד משויך אינו נמחק: בטל קודם את השיוכים. המחיקה נרשמת באודיט.')}</div>
            <sw-button slot="footer" variant="ghost" @click=${() => (this.roleDelete = null)}>${tr('ביטול')}</sw-button>
            <sw-button slot="footer" variant="danger" icon="trash" data-role-delete-confirm ?disabled=${this.busy} @click=${() => void this.removeRole(this.roleDelete!)}>${tr('מחק')}</sw-button>
          </sw-dialog>`
        : nothing}`;
  }

  /** UNLOCK-REASON-2370: "מותר" for a door permission is not "the door opens" - an intercom door also needs a door mapping. */
  private doorPermissionNote(allowed: readonly string[]) {
    const n = doorPermissionNote(allowed, can('system.configure'));
    if (!n) return nothing;
    return html`<div class="hint" style="margin-block-start:12px" data-effective-door-note>${n.text}${n.link ? html` <a data-effective-door-link href=${n.link.href}>${n.link.label}</a>` : nothing}</div>`;
  }

  private renderEffectiveApi() {
    const dir = this.directory!;
    const p = this.preview;
    return html`
      <div class="toolbar">
        <sw-field label=${tr('משתמש')}><select @change=${(e: Event) => (this.previewUser = (e.target as HTMLSelectElement).value)}>${dir.users.map((u) => html`<option value=${u.id} ?selected=${u.id === this.previewUser}>${u.name}</option>`)}</select></sw-field>
        <sw-field label=${tr('היקף')}><select @change=${(e: Event) => (this.previewScope = (e.target as HTMLSelectElement).value)}>${this.scopeOptions.map((s) => html`<option value=${`${s.type}:${s.id}`} ?selected=${`${s.type}:${s.id}` === this.previewScope}>${s.name}</option>`)}</select></sw-field>
        <sw-button variant="primary" icon="shield" data-effective-run ?disabled=${this.busy || !this.previewUser} @click=${() => this.runPreview()}>${tr('חשב')}</sw-button>
      </div>
      ${p
        ? html`<sw-card heading=${`${this.userName(p.user_id)} · ${p.scope_name}`} subheading=${p.active ? tr('רוויזיה {n}', { n: p.revision }) : tr('המשתמש ללא גישה (מושבת או נמחק במערכת הבית)')}>
            <div class="eff">
              <div><div class="sec">${tr('מותר בהיקף')}</div>${p.allowed.length ? this.names(p.allowed).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div>`) : html`<div class="row"><span>${tr('כלום')}</span></div>`}</div>
              <div><div class="sec">${tr('מחוץ להיקף / לא מוקנה')}</div>${this.names(p.denied).map((n) => html`<div class="row"><span>${n}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div>`)}</div>
            </div>
            ${this.doorPermissionNote(p.allowed)}
            ${p.bindings.length ? html`<div class="sec">${tr('שיוכים שנלקחו בחשבון')}</div>${p.bindings.map((b) => html`<div class="bind"><div>${b.role_name} · ${b.scope_name}${b.via_group ? ` (${tr('קבוצה "{name}"', { name: b.via_group })})` : ''}</div></div>`)}` : nothing}
            <div class="hint" style="margin-block-start:12px">${tr('תצוגה זו אינה מתחזה למשתמש ואינה מאפשרת לעקוף את הגישה שלו; החישוב נעשה בצד השרת.')}</div>
          </sw-card>`
        : html`<sw-state-panel icon="shield" state="empty" heading=${tr('בחר משתמש והיקף')} hint=${tr('החישוב מראה מה מותר ומה לא למשתמש בהיקף שנבחר, לפי השיוכים האישיים ושיוכי הקבוצות.')} data-effective-idle></sw-state-panel>`}
    `;
  }

  private renderAuditApi() {
    if (!this.auditSeq) void this.loadAudit();
    const columns: TableColumn[] = [
      { key: 'at', label: tr('זמן'), render: (r) => html`<span style="font-size:var(--sw-fs-xs)">${fmtWhen(String(r.at))}</span>` },
      { key: 'actor_username', label: tr('מבצע'), render: (r) => html`${String(r.actor_username ?? tr('מערכת'))}` },
      { key: 'action', label: tr('פעולה'), render: (r) => html`${ACTION_LABEL[String(r.action)] ?? String(r.action)}` },
      { key: 'resource_id', label: tr('משאב'), render: (r) => html`${r.resource_type === 'user' ? this.userName(String(r.resource_id)) : r.resource_type === 'group' ? (this.groups?.find((g) => g.id === r.resource_id)?.name ?? String(r.resource_id)) : String(r.resource_id ?? '')}` },
      { key: 'decision', label: tr('החלטה'), render: (r) => html`<sw-badge kind=${r.decision === 'denied' ? 'forbidden' : 'live'} label=${r.decision === 'denied' ? `${tr('נחסם')}${r.reason ? ` · ${String(r.reason)}` : ''}` : tr('הותר')}></sw-badge>` },
      { key: 'details', label: tr('פרטים'), render: (r) => { const d = r.details as Record<string, unknown>; const parts = [d.role_id ? `${String(d.role_id)}` : '', d.scope ? String(d.scope) : '', Array.isArray(d.added) && d.added.length ? `+${(d.added as string[]).length}` : '', Array.isArray(d.removed) && d.removed.length ? `−${(d.removed as string[]).length}` : '', d.revision ? `rev ${String(d.revision)}` : ''].filter(Boolean); return html`<span style="font-size:var(--sw-fs-xs);direction:ltr;unicode-bidi:isolate">${parts.join(' · ')}</span>`; } },
    ];
    return html`<sw-lookup-scope></sw-lookup-scope>${loadView(this.audit, {
      retry: () => this.loadAudit(),
      isEmpty: (a) => !a.rows.length,
      empty: () => html`<sw-state-panel icon="users" state="empty" heading=${tr('אין רשומות אודיט הרשאות')} hint=${tr('כל שיוך, ביטול, קבוצה או שינוי מצב משתמש יופיע כאן.')}></sw-state-panel>`,
      ready: (a) => html`${a.since ? html`<div class="muted" data-audit-cut>${tr('מוצגות {n} הפעולות האחרונות, מ־{when}. פעולות ישנות יותר לא מופיעות כאן.', { n: a.rows.length, when: fmtWhen(a.since) })}</div>` : nothing}
        <sw-table dense .columns=${columns} .rows=${a.rows as unknown as Record<string, unknown>[]} rowKey="at"></sw-table>`,
    })}`;
  }

  private renderApi() {
    if (this.forbidden) return html`<sw-page heading=${tr('משתמשים והרשאות')}><sw-state-panel state="forbidden" hint=${tr('צפייה בספריית המשתמשים דורשת תפקיד מנהל מערכת.')}></sw-state-panel></sw-page>`;
    if (this.error && !this.directory) return html`<sw-page heading=${tr('משתמשים והרשאות')}><sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel></sw-page>`;
    if (!this.directory || !this.roles) return html`<sw-page heading=${tr('משתמשים והרשאות')}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    const dir = this.directory;
    const tabs = [
      { id: 'users', label: tr('משתמשים'), count: dir.users.length },
      { id: 'groups', label: tr('קבוצות'), count: this.groups?.length ?? 0 },
      { id: 'roles', label: tr('תפקידים'), count: this.roles.roles.length },
      { id: 'effective', label: tr('הרשאות אפקטיביות') },
      // CR-033 D3: the one-switch door opening grant (full authority, or a delegated administrator when door_opener is delegable)
      ...(!dir.delegated || (dir as { assignable_roles?: string[] }).assignable_roles?.includes('door_opener') ? [{ id: 'doors', label: tr('פתיחת דלתות') }] : []),
      // a delegated administrator holds no audit.read: the tab would only show a refusal
      ...(dir.delegated && !this.groupsMeta.can_manage ? [] : [{ id: 'audit', label: tr('אודיט הרשאות') }]),
      // USR1: creating / deactivating / deleting home-system users - users.ha_manage (built-in system_admin only)
      ...(can('users.ha_manage') ? [{ id: 'ha-users', label: ht('tab') }] : []),
      // USR2: the Arx-only identities - for holders of identity.directory.read (system administrators)
      ...(can('identity.directory.read') ? [{ id: 'local', label: lit('tab') }] : []),
      // HOME-SIMPLE-2420: the interface each person sees (home / full), the switch, home only, wall panels - the role assigner's own permission
      ...(can('rbac.assign') ? [{ id: 'home', label: tr('ממשק ביתי') }] : []),
      // MFA-SCREENS-2510: the sign-in factor policy with its compliance view, and the step-up settings (readers: the policy route's)
      ...(!dir.delegated && (can('system.configure') || can('rbac.assign')) ? [{ id: 'factor', label: trm('אימות דו־שלבי') }] : []),
    ];
    const sub = dir.delegated && !this.groupsMeta.can_manage
      ? `${tr('מנהל אתר · שיוך תפקידים מרשימת ההאצלה בתוך ההיקף שלך בלבד')} · ${tr('{n} משתמשים פעילים', { n: dir.users.length })} · ${tr('רוויזיית הרשאות {n}', { n: dir.revision })}`
      : dir.directory.paired ?`${tr('זהות ממערכת הבית')} · ${tr('{n} משתמשים בספרייה', { n: dir.directory.users })} · ${tr('עודכן {time}', { time: fmtWhen(dir.directory.last_directory_at) })} · ${tr('רוויזיית הרשאות {n}', { n: dir.revision })}` : tr('זהות ממערכת הבית · הגשר עדיין לא מצומד: מוצגים רק משתמשים שכבר נכנסו ל־Arx');
    return html`
      <sw-page heading=${tr('משתמשים והרשאות')} subheading=${sub}>
        ${dir.delegated ? nothing : html`<sw-button slot="actions" icon="refresh" ?disabled=${this.busy} @click=${() => this.sync()}>${tr('סנכרון משתמשים')}</sw-button>`}
        <sw-tabs data-access-tabs .variant=${this.tabsMode.props('').variant} ?adaptive=${this.tabsMode.props('').adaptive} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} group-label=${tr('הרשאות')} .items=${tabs} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => this.setTab(e.detail.id)}></sw-tabs>
        <div class="notice"><sw-icon name="shield" size=${14}></sw-icon>${tr('שיוך כאן אינו משנה דבר במערכת הבית: לא קבוצות, לא דגל מנהל, לא סיסמאות.')} ${can('users.ha_manage') ? tr('משתמש חדש נוצר בלשונית "משתמשי מערכת הבית" (תמיד כמשתמש רגיל) או במסך של מערכת הבית.') : tr('אין "הוספת משתמש" — משתמשים נוצרים במערכת הבית בלבד.')}</div>
        ${this.message || this.error ? html`<div class="bar">${this.message ? html`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>` : nothing}${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}</div>` : nothing}
        ${this.tab === 'users' && this.selected === this.remoteFor && !this.wizard ? nothing : this.back.note() /* the open person's drawer has it */}
        ${this.tab === 'users' ? this.renderUsersApi() : this.tab === 'groups' ? this.renderGroupsApi() : this.tab === 'roles' ? this.renderRolesApi() : this.tab === 'effective' ? this.renderEffectiveApi() : this.tab === 'doors' ? html`<sw-door-grants data-door-grants></sw-door-grants>` : this.tab === 'ha-users' ? html`<sw-ha-users data-ha-users-tab></sw-ha-users>` : this.tab === 'home' ? html`<sw-home-admin data-home-admin-tab></sw-home-admin>` : this.tab === 'factor' ? html`<sw-factor-policy-admin data-factor-policy-tab ?canEdit=${can('system.configure')}></sw-factor-policy-admin>` : this.tab === 'local' ? html`<system-local-users data-local-users-tab .roles=${localRoles(this.roles.roles)} .scopes=${this.scopeOptions}></system-local-users>` : this.renderAuditApi()}
      </sw-page>
    `;
  }

  // ---- demo (fixtures) ----

  private userColumns: TableColumn[] = [
    { key: 'name', label: tr('שם'), render: (r) => html`<div class="who"><sw-avatar name=${String(r.name)} size=${30}></sw-avatar><div><strong>${String(r.name)}</strong>${r.haAdmin ? html` <sw-badge kind="neutral" label=${tr('מנהל במערכת הבית · מידע בלבד')}></sw-badge>` : ''}<div class="ltr sub">${String(r.haUser)}</div></div></div>` },
    { key: 'role', label: tr('תפקיד'), render: (r) => { const b = (r.bindings as { role: string; scope: string }[])[0]; return b ? html`<span class="pillsel">${b.role}<sw-icon name="chevronDown" size=${11}></sw-icon></span>` : html`<span class="pillsel" style="color:var(--sw-text-3)">${tr('ללא שיוך')}<sw-icon name="chevronDown" size=${11}></sw-icon></span>`; } },
    { key: 'scope', label: tr('היקף גישה'), render: (r) => { const b = (r.bindings as { role: string; scope: string }[])[0]; return b ? html`<span class="pillsel">${b.scope}<sw-icon name="chevronDown" size=${11}></sw-icon></span>` : html`<span class="sub">—</span>`; } },
    { key: 'active', label: tr('מצב'), render: (r) => html`<span class="status ${r.active ? '' : 'off'}"><i></i>${r.active ? tr('פעיל') : tr('מושבת במערכת הבית')}</span>` },
    { key: 'lastSync', label: tr('סנכרון') },
    { key: 'more', label: '', width: '40px', render: () => html`<sw-button variant="ghost" size="sm" iconOnly icon="more" label=${tr('עוד')}></sw-button>` },
  ];

  private renderUsers() {
    const u = demoUsers.find((x) => x.id === this.selected);
    return html`
      <div class="stage">
        <sw-table .columns=${this.userColumns} .rows=${demoUsers} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => { this.selected = e.detail.id; this.assigning = false; }}></sw-table>
        ${u
          ? html`<sw-drawer open heading=${u.name} subheading=${`${tr('מערכת הבית')} · ${u.haUser} · ${u.active ? tr('פעיל') : tr('מושבת')}`} @close=${() => (this.selected = null)}>
              ${this.assigning
                ? html`<div class="wiz">
                    <sw-steps .steps=${[tr('תפקיד'), tr('היקף'), tr('תצוגה מקדימה'), tr('שמירה')]} .current=${this.step}></sw-steps>
                    <sw-field label=${tr('קבוצה או תפקיד')}><select><option>${tr('עורך מפות ותצוגות')}</option><option>${tr('מפעיל')}</option><option>${tr('צופה')}</option><option>${tr('מנהל אתר/מבנה/קומה')}</option></select></sw-field>
                    <sw-field label=${tr('היקף')}><select><option>${tr('מבנה א · קומה 2')}</option><option>${tr('מבנה א')}</option><option>${tr('אתר הדגמה')}</option></select></sw-field>
                    <div class="eff">
                      <div><div class="sec">${tr('מותר בהיקף')}</div><div class="row"><span>${tr('עריכת תוכנית קומה 2')}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div><div class="row"><span>${tr('הצבת ציוד מורשה')}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div></div>
                      <div><div class="sec">${tr('לא ניתן')}</div><div class="row"><span>${tr('עריכת קומה 3')}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div><div class="row"><span>${tr('ניהול משתמשים / NVR')}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div><div class="row"><span>${tr('פתיחת מנעול')}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div></div>
                    </div>
                    <div class="hint">${tr('הרשאות בתוך Arx בלבד. שום דבר לא נכתב למערכת הבית. השינוי ירשם באודיט עם diff לפני/אחרי.')}</div>
                  </div>`
                : html`<dl>
                    <dt>${tr('מקור זהות')}</dt><dd>${tr('מערכת הבית')} · <span class="ltr">${u.haUser}</span></dd>
                    <dt>${tr('סנכרון אחרון')}</dt><dd>${u.lastSync}</dd>
                    <dt>${tr('קבוצות')}</dt><dd>${u.groups.join(', ') || '—'}</dd>
                    <dt>${tr('שיוכים')}</dt><dd>${u.bindings.length ? u.bindings.map((b) => html`<div>${b.role} · ${b.scope}</div>`) : tr('ללא: אין גישה לתוכן')}</dd>
                  </dl>
                  <div class="hint">${tr('אין כאן כפתור לשינוי הסיסמה של מערכת הבית או להפיכה למנהל שלה. מנהל במערכת הבית אינו מקבל תפקיד ב־Arx אוטומטית.')}</div>`}
              <div slot="footer" class="dfoot">
                ${this.assigning
                  ? html`<sw-button variant="primary" size="sm" icon="check">${tr('שמור שיוך')}</sw-button><sw-button variant="ghost" size="sm" @click=${() => (this.assigning = false)}>${tr('ביטול')}</sw-button>`
                  : html`<sw-button variant="primary" size="sm" icon="plus" @click=${() => { this.assigning = true; this.step = 2; }}>${tr('שיוך תפקיד')}</sw-button><sw-button variant="ghost" size="sm" icon="shield">${tr('הרשאות אפקטיביות')}</sw-button>`}
              </div>
            </sw-drawer>`
          : ''}
      </div>
    `;
  }

  private renderGroups() {
    const columns: TableColumn[] = [
      { key: 'name', label: tr('קבוצה'), render: (r) => html`<strong>${String(r.name)}</strong>` },
      { key: 'members', label: tr('חברים') },
      { key: 'bindings', label: tr('שיוכים (תפקיד · היקף)'), render: (r) => html`${(r.bindings as string[]).map((b) => html`<div>${b}</div>`)}` },
      { key: 'more', label: '', width: '40px', render: () => html`<sw-button variant="ghost" size="sm" iconOnly icon="more" label=${tr('עוד')}></sw-button>` },
    ];
    return html`<sw-table .columns=${columns} .rows=${demoGroups}></sw-table><div class="hint">${tr('שיוך חבר לקבוצה מציג את כל ה־bindings שלה: קבוצה בשני אתרים אינה ניתנת לניהול בידי מי שקיבל האצלה לקומה אחת.')}</div>`;
  }

  private renderRoles() {
    return html`<div class="roles">${demoRoles.map((r) => html`<sw-card class="role"><h4><span class="ic"><sw-icon name=${r.id === 'viewer' ? 'eye' : r.id === 'operator' ? 'play' : r.id === 'editor' ? 'edit' : r.id === 'site_admin' ? 'building' : 'shield'} size=${14}></sw-icon></span>${r.name}</h4><div class="a">${tr('מותר:')} ${r.allowed}</div><div class="d">${tr('לא ניתן אוטומטית:')} ${r.denied}</div></sw-card>`)}</div><div class="hint">${tr('תפקידים מובנים בפיילוט; תפקידים מותאמים והאצלה מקומית ב־V1 (T082). התפקידים אינם סולם: עריכת מפה והיסטוריית וידאו הן יכולות נפרדות.')}</div>`;
  }

  private renderEffective() {
    return html`
      <sw-card heading=${tr('דנה · עורכת קומה 2')}>
        <div class="eff">
          <div>
            <div class="sec">${tr('מבנה א · קומה 2')}</div>
            ${[tr('מפה: קריאה'), tr('תוכנית: יבוא/עריכה/פרסום'), tr('מיקומים ותצוגות: עריכה'), tr('שידור חי: מצלמות מורשות')].map((x) => html`<div class="row"><span>${x}</span><sw-icon name="check" size=${14} style="color:var(--sw-live)"></sw-icon></div>`)}
          </div>
          <div>
            <div class="sec">${tr('מחוץ להיקף / לא מוקנה')}</div>
            ${[tr('קומה 3: הכל'), tr('Playback וייצוא'), tr('ניהול משתמשים'), tr('הגדרות NVR / go2rtc'), tr('פתיחת מנעול')].map((x) => html`<div class="row"><span>${x}</span><sw-icon name="close" size=${14} style="color:var(--sw-danger)"></sw-icon></div>`)}
          </div>
        </div>
        <div class="hint" style="margin-block-start:8px">${tr('תצוגה זו אינה מתחזה למשתמש ואינה מאפשרת לעקוף את הגישה שלו. permission_revision: 7.')}</div>
      </sw-card>
    `;
  }

  private renderAudit() {
    const columns: TableColumn[] = [
      { key: 'time', label: tr('זמן') },
      { key: 'user', label: tr('משתמש'), render: (r) => html`<div class="who"><sw-avatar name=${String(r.user)} size=${24}></sw-avatar>${String(r.user)}</div>` },
      { key: 'action', label: tr('פעולה') },
      { key: 'resource', label: tr('משאב') },
      { key: 'decision', label: tr('החלטה'), render: (r) => html`<sw-badge kind=${String(r.decision).startsWith('נחסם') ? 'forbidden' : 'live'} label=${String(r.decision)}></sw-badge>` }, // i18n-keep: compared against the server's Hebrew text
      { key: 'role', label: tr('תפקיד/היקף ששימשו') },
    ];
    return html`<sw-table dense .columns=${columns} .rows=${demoAudit.filter((a) => a.action.includes('תוכנית') || a.action.includes('סנכרון') || a.action.includes('Ingress'))}></sw-table>`; // i18n-keep: matched against the Hebrew demo audit actions
  }

  render() {
    if (isApi()) return this.renderApi();
    return html`
      <sw-page heading=${tr('משתמשים והרשאות')} subheading=${tr('זהות ממערכת הבית · הרשאות בתוך Arx בלבד · נתוני הדגמה')}>
        <sw-button slot="actions" icon="refresh">${tr('סנכרון משתמשים')}</sw-button>
        <sw-tabs data-access-tabs .variant=${this.tabsMode.props('').variant} ?adaptive=${this.tabsMode.props('').adaptive} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} group-label=${tr('הרשאות')} .items=${[...TABS, { id: 'ha-users', label: ht('tab') }]} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => this.setTab(e.detail.id)}></sw-tabs>
        <div class="notice"><sw-icon name="shield" size=${14}></sw-icon>${tr('שיוך כאן אינו משנה דבר במערכת הבית: לא קבוצות, לא דגל מנהל, לא סיסמאות.')} ${can('users.ha_manage') ? tr('משתמש חדש נוצר בלשונית "משתמשי מערכת הבית" (תמיד כמשתמש רגיל) או במסך של מערכת הבית.') : tr('אין "הוספת משתמש" — משתמשים נוצרים במערכת הבית בלבד.')}</div>
        ${this.tab === 'users' ? this.renderUsers() : this.tab === 'groups' ? this.renderGroups() : this.tab === 'roles' ? this.renderRoles() : this.tab === 'effective' ? this.renderEffective() : this.tab === 'ha-users' ? html`<sw-ha-users data-ha-users-tab></sw-ha-users>` : this.renderAudit()}
      </sw-page>
    `;
  }
}
