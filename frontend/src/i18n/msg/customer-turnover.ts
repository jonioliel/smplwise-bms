// CUSTOMER-TURNOVER-UI-2780: the English of the turnover screen (src/customer-card/turnover-*): the Hebrew text as written -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/customer-turnover', packTable<typeof import('../lang/en/i18n/msg/customer-turnover').en>('en', 'i18n/msg/customer-turnover', 'en'));
