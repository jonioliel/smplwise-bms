// TENANTS-PAY-2690: the English of the payments screen of Tenant Relations (the demands, the building picture by payment state, the
// unit's row and the treasurer's marks, the new-demand form): the Hebrew text as written in the template -> its English. Read through
// `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-payments', packTable<typeof import('../lang/en/i18n/msg/tenants-payments').en>('en', 'i18n/msg/tenants-payments', 'en'));
