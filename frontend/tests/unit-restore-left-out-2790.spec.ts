import { expect, test } from '@playwright/test';
import { leftOutText } from '../src/api/backup';

// CUSTOMERS-2790: a merge that did not add something says what, so nobody looks for it afterwards; one that added everything says nothing.

test('the message of a merge names what was not added', () => {
  expect(leftOutText()).toBe('');
  expect(leftOutText({})).toBe('');
  expect(leftOutText({ turnovers: 1, customers: 1, holdings: 1, drafts: 2 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: החלפת לקוח אחת, לקוח אחד, שיוך אחד ליחידה, 2 טיוטות');
  expect(leftOutText({ accounts: 1 })).toBe(' · חשבון אחד הוחזר מושהה');
  expect(leftOutText({ numbers: 1 })).toBe(' · לקוח אחד הוחזר בלי מספר לקוח, כי המספר ניתן ללקוח אחר');
  expect(leftOutText({ marks: 1 })).toBe(' · איש קשר אחד הוחזר בלי הסימון ״מקבל חשבונות״');
  expect(leftOutText({ accounts: 1, numbers: 2 })).toBe(' · חשבון אחד הוחזר מושהה · 2 לקוחות הוחזרו בלי מספר לקוח, כי המספר ניתן ללקוח אחר');
  expect(leftOutText({ holdings: 3, accounts: 2 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: 3 שיוכים ליחידה · 2 חשבונות הוחזרו מושהים');
  expect(leftOutText({ contacts: 1 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: איש קשר אחד של לקוח');
  expect(leftOutText({ contacts: 2, drafts: 1 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: 2 אנשי קשר של לקוח, טיוטה אחת');
  expect(leftOutText({ residents: 1 })).toBe(' · כרטיס אחד של דייר שנמחק נשאר בחוץ');
  expect(leftOutText({ customers: 1, residents: 2 })).toBe(' · לא הוחזרו, כי היום רשום אחרת: לקוח אחד · 2 כרטיסים של דיירים שנמחקו נשארו בחוץ');
});
