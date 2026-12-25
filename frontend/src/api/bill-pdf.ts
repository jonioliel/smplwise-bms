/**
 * BILL-PDF-ENGLISH-2810: the file of an electricity or a water bill. The bill is the Hebrew file; the English one is a translation of it, drawn from
 * the same sealed bill, for whoever may have the bill itself.
 */
export type BillPdfLang = 'he' | 'en';

/** What is added to the address of the file. */
export const pdfQuery = (lang: BillPdfLang = 'he'): string => (lang === 'en' ? '?lang=en' : '');
/** The name it is saved by: the number of the bill, and which of the two it is. */
export const pdfName = (number: string, lang: BillPdfLang = 'he'): string => `${number}${lang === 'en' ? '-en' : ''}.pdf`;
