// TENANTS-PRIVACY-2690: the English of the privacy tab of Tenant Relations (residents' requests for a copy or erasure, the retention
// values): the Hebrew text as written in the template -> its English. Read through `tr()` (i18n/msg.ts); a text missing here stays
// Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/tenants-privacy', packTable<typeof import('../lang/en/i18n/msg/tenants-privacy').en>('en', 'i18n/msg/tenants-privacy', 'en'));
