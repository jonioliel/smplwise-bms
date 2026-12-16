// TENANTS-FILE-2690: the English of the resident file and the apartment file of Tenant Relations (the head, the six parts, the activity
// log's actions, the access part's hidden values, the export): the Hebrew text as written in the template -> its English. Read through
// `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-file', packTable<typeof import('../lang/en/i18n/msg/tenants-file').en>('en', 'i18n/msg/tenants-file', 'en'));
