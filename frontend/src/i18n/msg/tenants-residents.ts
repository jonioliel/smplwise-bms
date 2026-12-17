// TENANTS-RESIDENTS-2690: the English of the residents screen of Tenant Relations (the residents list, the resident card, its editor,
// the building picture by contact channel): the Hebrew text as written in the template -> its English. Read through `tr()`
// (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-residents', packTable<typeof import('../lang/en/i18n/msg/tenants-residents').en>('en', 'i18n/msg/tenants-residents', 'en'));
