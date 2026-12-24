import { expect, test } from '@playwright/test';
import { blankHow, paperPay } from '../src/electricity/how-to-pay';

// BILL-PAPER-HOW-TO-PAY-2800: what a bill says about how to pay, from what was sealed into it - plain logic, no DOM.
const PAY = { ...blankHow(), payee: 'נכסי הדוגמה בע״מ', bank: 'בנק הדוגמה', branch: '000', account: '12-0000000', link: 'https://pay.example.org/ela', phone: '03-0000000', text: 'אפשר גם בצ׳ק.' };

test('where to transfer in one line, the site and whom to ask in the next, the free words last', () => {
  expect(paperPay(PAY)).toEqual({ rows: [[['payee', PAY.payee], ['bank', PAY.bank], ['branch', '000'], ['account', '12-0000000']], [['link', PAY.link], ['phone', '03-0000000']]], text: PAY.text });
});

test('an empty field is not named, and a line without fields is left out', () => {
  expect(paperPay({ ...blankHow(), account: '12-0000000' })).toEqual({ rows: [[['account', '12-0000000']]], text: '' });
  expect(paperPay({ ...blankHow(), text: 'במזומן במשרד' })).toEqual({ rows: [], text: 'במזומן במשרד' });
});

test('a bill that was issued without it, or with a section of another shape, says nothing', () => {
  for (const none of [undefined, null, blankHow(), {}, [], 'x', { account: 5 }]) expect(paperPay(none as never), JSON.stringify(none)).toBeNull();
});
