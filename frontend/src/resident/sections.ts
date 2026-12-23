// TENANTS-PAGE-2690: the one list of the page's sections. Each row adds ONE line for its own module (it registers itself on import):
// row MSG './section-messages', row INBOX './section-inquiries', row PAY './section-payments', row LINK './section-download'.
import './section-home';
import './section-messages'; // row MSG: the residents' messages feed, a home part (order 10)
import './section-inquiries'; // row INBOX: residents' inquiries
import './section-settings';
import './section-payments';
import './section-bills'; // RESIDENT-BILLS-UI-2800: electricity and water bills; their screens are a part, loaded only for whoever has bills
import './section-download'; // row LINK: the download page, the entry page of /<prefix>/d; a part of its own, loaded only there
import './section-privacy'; // row PRIVACY: "my data" in settings (a copy, erasure)
import './section-committee'; // row COMMITTEE-MODE (2.74): the committee tab; its screens are a separate part loaded only for a member
