// DOCUMENTS-OFFICE-2820: the English of the documents screen of Tenant Relations (documents for residents): the Hebrew text as written in
// the source -> its English. Read through `tr()` (i18n/msg.ts). Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-documents', packTable<typeof import('../lang/en/i18n/msg/tenants-documents').en>('en', 'i18n/msg/tenants-documents', 'en'));
