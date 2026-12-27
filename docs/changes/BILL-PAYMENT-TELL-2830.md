# BILL-PAYMENT-TELL-2830 - telling the resident that a payment was cancelled

Base: `pilot/BILL-CREDIT-NEXT-2830`. Electricity and water. No migration.
The owner decided on 25.12.2026: after a payment is taken back the resident sees "the payment confirmation was cancelled", and the worker may also send him a message about it.

## 1. What changes

- The window that cancels a payment has a choice, "send the resident a message that the payment confirmation was cancelled". It is **off every time the window opens**.
- It is there only when a message reaches somebody: a resident who receives this bill, and who has the app or may get WhatsApp by the settings and his consent. With more than one the choice says how many.
- It is not there for a refund that is taken back: the resident was never told of it as a payment of his.
- The message: "The payment confirmation of electricity bill 2026-10-1007 was cancelled, and the bill is to pay again. The details are on the bills screen." When the bill is still paid by another payment it says
  only that a confirmation was cancelled. In Hebrew or English, by the language of the card. **Never why, never a sum and never a name.**
- The history of the bill says that it was sent, and to how many people.

## 2. How

- `services/bill_message.py`, over the messages to residents as they are (`services/tenants/messages.py`): one message for each building and language, one card for each person (by his number).
- The message is written in the same write that cancels the payment. WhatsApp is handed over after it is committed; when the write is refused nothing is sent.
- Who receives: exactly whoever the residents' gate shows this bill to (`resident_bills.find` over `gate_bills.stays`).
- `POST .../payments/{pid}/cancel` and `POST .../paid/cancel` take `tell` (boolean, default false). `Bill.payments.tell_to` is how many people it reaches.
- Permission: whoever may cancel the payment. The words are fixed, so it is not a way to write to residents.

## 3. Privacy

The screen of the messages of a building is read also by a committee that may send messages. A neighbour's payment is not theirs, so a message about a bill is not in that list, not open by its id, cannot be withdrawn or
reminded there, and is not in the resident's file. It is known by its send key (`messages.BILL`). The office reads it in the history of the bill.

The message goes with the last of those it was written to: when a resident is erased his line goes, and when nobody is left the message goes too (`messages.drop_unread_bills`).

## 4. Limits

1. A message that was sent is not taken back when the payment is written again.
2. The other bills that ask again for a credit (BILL-CREDIT-NEXT-2830, rule 8) are not named in the message.

## 5. What ran

`BILL-DATES-CHECK-2830.md`, section 6: the whole stack is tested on its top.
