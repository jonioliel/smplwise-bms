// TENANTS-COMMITTEE-SCREEN-2740: the English of the "committee and permissions" tab of Tenant Relations (memberships, phones for
// committee mode, what the committee may do, "recently done"): the Hebrew text as written in the template -> its English. Read through
// `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-committee', packTable<typeof import('../lang/en/i18n/msg/tenants-committee').en>('en', 'i18n/msg/tenants-committee', 'en'));
