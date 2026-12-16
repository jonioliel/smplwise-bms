/**
 * TENANTS-RESIDENTS-2690: the words of the residents screen for the values the server sends (roles, consent and where it came from,
 * status, channel). Functions, so a table is read in the document's language at the time it is drawn (i18n/msg.ts).
 */
import { tr } from '../i18n/msg/tenants-residents';
import type { Channel, Consent, Role, Status } from './residents-logic';

export const ROLE_TEXT = (): Record<Role, string> => ({
  owner: tr('בעל דירה'), tenant: tr('שוכר'), committee: tr('חבר ועד'), committee_chair: tr('יו״ר ועד'), committee_treasurer: tr('גזבר ועד'),
  business: tr('עסק'), other: tr('אחר'),
});

export const CONSENT_TEXT = (): Record<Consent, string> => ({ unknown: tr('לא ידוע'), yes: tr('הסכים'), no: tr('סירב') });

export const CONSENT_VIA_TEXT = (): Record<'app' | 'import' | 'inbound' | 'management', string> => ({
  app: tr('באפליקציה'), import: tr('בייבוא'), inbound: tr('בהודעה נכנסת'), management: tr('בידי ההנהלה'),
});

export const STATUS_TEXT = (): Record<Status, string> => ({ current: tr('גר כעת'), incoming: tr('נכנס'), leaving: tr('עוזב'), former: tr('דייר לשעבר') });

export const CHANNEL_TEXT = (): Record<Channel, string> => ({ app: tr('אפליקציה'), wa: tr('וואטסאפ'), none: tr('ללא ערוץ') });
