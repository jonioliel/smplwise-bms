# LOST-EDITS-METERS-CONTACTS-2820 - the forms of a meter, a contact and the business that wiped what somebody else saved

Part of LOST-EDITS-2820 (the shared part: `components/shared-edit.ts`, `components/sw-edit-conflict.ts`, adopted as it is). For 2.82.

## 1. What was wrong

| Form | What happened |
| --- | --- |
| Settings of the bills, "business" (`electricity/elec-settings.ts`) | A new or removed logo took the new revision under the old form. The next save sent the whole form, and the business details, payment terms and delay of somebody else went back to what they were, without a refusal. |
| The place of a meter (`electricity/meter-card.ts`) | After a refusal the meter was read again and the old choice stayed. The second press put back the old place, or took off the "main meter" mark. |
| The place, and the name and kind, of a water meter (`water/meter-card.ts`) | The same as the place of an electricity meter. The name went out with every new kind, so a new kind put back an old name. |
| A contact (`tickets/contacts-directory.ts`) | After a refusal the row was read again and compared with the old form, so the second press sent back the old phone, code, rate, departments and state. |

## 2. What it does now

- The form remembers the settings, the meter or the row it began from, and is sent with the revision of that and not of a later reading.
- Only what this person changed is sent.
- After a refusal, or after a logo was changed, what somebody else saved comes in under the form and is said. The next press saves this person's change beside it.
- After a refusal it is also said that this person's own changes are not saved yet.
- What both changed shows the two values. The saved one stays, and saving waits until one of them is chosen.
- Payment terms are one thing (the kind and the number together); so are a rate and its currency, and so is where to transfer: the payee, the bank, the branch and the account. One person changing the bank while
  another corrects the account number must be asked, because the two together are nobody's account (found in the review).
- The departments of a contact are chosen between and not joined: a contact without departments belongs to all of them, so a joined list could mean what nobody chose.
- A phone or e-mail that is shown masked is still seen to have changed. It is never sent back.
- What is typed while a save is on its way stays when the answer comes, and nothing is asked about it. The place dialog closes with the save, so its two choices are off meanwhile.
- A contact that left the list with the other change (it is not active any more, or the search does not find it) stays open with what was typed; before, the form closed without a word.
- A manager who attached a contact to a department is not told about it as somebody else's change.

Two smaller changes: the dialogs of a meter close without a request when nothing was changed; the words of the choices of the business form moved to `electricity/business-form.ts`, and the form of a contact to `tickets/contact-form.ts`, both plain logic.

The server is not changed: it merged partial bodies already, and refuses an old revision with 409 (`revision_conflict`, `contact_stale`).

## 3. Tests

| What | State |
| --- | --- |
| `tests/unit-lost-edits-forms-2820.spec.ts` (8) and the shared `tests/unit-shared-edit-2820.spec.ts` (11) | Passed when run directly by node on the PC. NOT_RUN in Playwright. |
| `tests/lost-edits-meters-contacts-2820.spec.ts` (the five forms: two people, a refusal, a second press, a choice; three sizes) | NOT_RUN, neither red on the old code nor green on the new. |
| Types, eslint, text checks | NOT_RUN |
| Existing specs of these forms | NOT_RUN |

The name of an electricity meter is not part of this row: its dialog has one field, and after a refusal it asks to check the name.
