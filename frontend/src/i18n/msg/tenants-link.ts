// TENANTS-LINK-2690: the English of the residents' app link on the residents screen of Tenant Relations (the link dialog, its printed
// sheet, sending the link to one card or to many): the Hebrew text as written in the template -> its English. Read through `tr()`
// (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-link', packTable<typeof import('../lang/en/i18n/msg/tenants-link').en>('en', 'i18n/msg/tenants-link', 'en'));
