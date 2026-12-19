/**
 * TENANTS-COMMITTEE-SCHEDULES-UI-2750: the schedule-values panel's place in the third column of the "committee and permissions" tab
 * (committee-panels.ts, the registry row TENANTS-COMMITTEE-SCREEN-2740 left for it). Only the registration is loaded with the screen; the
 * panel's own module (committee-items-panel.ts) is loaded the first time the column is drawn for a holder of `expose` or `approve` on the
 * shown building. Kept decorator-free: the unit tests run it in Node.
 */
import { registerCommitteePanel } from './committee-panels';

registerCommitteePanel({
  id: 'schedules',
  tag: 'tenants-committee-items',
  order: 10,
  load: () => import('./committee-items-panel'),
  need: ['expose', 'approve'],
});
