// CUSTOMER-CARD-2780 (MOCKUP): the English of the customer card texts (src/customer-card/*): the Hebrew text as written -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/customer-card', packTable<typeof import('../lang/en/i18n/msg/customer-card').en>('en', 'i18n/msg/customer-card', 'en'));
