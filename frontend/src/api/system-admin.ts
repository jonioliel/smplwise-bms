import type { Me } from './types';

/**
 * MFA-RESET-CHANNEL-UI-2520 (moved here by STATION-CAPS-SETTING-2600, which needs it too): is the signed-in user a system administrator,
 * as rbac.is_system_admin decides it (an installation-wide `system_admin` allow-binding, direct or through a group, and no
 * installation-wide deny of it)? ARX-SYSTEM-ADMIN-2860: of an Arx user too, the server lists the binding only when it counts. Only the
 * screen's hint: the server checks again and refuses (403, audited) anyone else. Without a session (the static preview) - yes.
 */
export function systemAdminOf(me: Pick<Me, 'bindings'> | null): boolean {
  if (!me) return true;
  let admin = false;
  for (const b of me.bindings ?? []) {
    if (b.role_id !== 'system_admin' || b.scope_type !== 'installation' || b.scope_id !== '*') continue;
    if (b.effect === 'deny') return false;
    admin = true;
  }
  return admin;
}
